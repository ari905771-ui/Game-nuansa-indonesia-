import * as THREE from "three";

export function isMobileGpu() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

const _resizedTextures = new WeakSet();

function clampTextureResolution(tex, maxDim) {
  if (!tex || _resizedTextures.has(tex) || !tex.image) return;
  const img = tex.image;
  const w = img.naturalWidth || img.videoWidth || img.width || 0;
  const h = img.naturalHeight || img.videoHeight || img.height || 0;
  if (!w || !h || (w <= maxDim && h <= maxDim)) return;

  try {
    const scale = maxDim / Math.max(w, h);
    const nw = Math.max(16, Math.round(w * scale));
    const nh = Math.max(16, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, nw, nh);
    tex.image = canvas;
    tex.needsUpdate = true;
    _resizedTextures.add(tex);
  } catch {
    // Skip tainted or non-drawable images safely
  }
}

// Optimize loaded GLB/FBX textures, shadow flags, and bounds for smooth Android WebGL performance
export function optimizeModelForMobile(root, options = {}) {
  if (!root) return root;
  const {
    maxAniso = 4,
    isSoftwareGl = false,
    castShadow = true,
    receiveShadow = true,
    maxTextureSize = isSoftwareGl ? 256 : isMobileGpu() ? 512 : 1024,
  } = options;

  const aniso = isSoftwareGl ? 1 : isMobileGpu() ? Math.min(2, maxAniso) : Math.min(6, maxAniso);

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = !isSoftwareGl && castShadow;
    obj.receiveShadow = receiveShadow;
    if (obj.geometry && !obj.geometry.boundingSphere) {
      obj.geometry.computeBoundingSphere();
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.anisotropy = aniso;
        clampTextureResolution(m.map, maxTextureSize);
      }
      if (m.emissiveMap) {
        m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        clampTextureResolution(m.emissiveMap, maxTextureSize);
      }
      if (m.normalMap) {
        m.normalMap.anisotropy = aniso;
        clampTextureResolution(m.normalMap, maxTextureSize);
      }
      if (m.roughnessMap) clampTextureResolution(m.roughnessMap, maxTextureSize);
      if (m.metalnessMap) clampTextureResolution(m.metalnessMap, maxTextureSize);
      if (m.alphaTest > 0) m.side = THREE.DoubleSide;
    }
  });
  return root;
}

// Lightweight distance-based LOD & shadow culling manager (zero GC per frame)
export function createDistanceLodManager() {
  const entries = [];
  let timer = 0;

  function register(obj, { hideDist = 210, shadowDist = 75 } = {}) {
    if (!obj) return;
    entries.push({
      obj,
      hideDistSq: hideDist * hideDist,
      shadowDistSq: shadowDist * shadowDist,
      lastShadow: true,
    });
  }

  function clear() {
    entries.length = 0;
  }

  function update(camPos, dt, force = false) {
    timer += dt;
    if (!force && timer < 0.16) return;
    timer = 0;

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const p = e.obj.position;
      const dx = p.x - camPos.x;
      const dz = p.z - camPos.z;
      const d2 = dx * dx + dz * dz;
      const vis = d2 <= e.hideDistSq;
      if (e.obj.visible !== vis) e.obj.visible = vis;
      if (vis) {
        const wantShadow = d2 <= e.shadowDistSq;
        if (wantShadow !== e.lastShadow) {
          e.lastShadow = wantShadow;
          e.obj.traverse((c) => {
            if (c.isMesh) c.castShadow = wantShadow;
          });
        }
      }
    }
  }

  return { register, clear, update, count: () => entries.length };
}
