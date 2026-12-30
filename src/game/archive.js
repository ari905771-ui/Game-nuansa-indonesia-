import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();
const texLoader = new THREE.TextureLoader();

export const DEFAULT_MANIFEST = {
  version: "1.0.0",
  title: "Desa Life to City 3D",
  character: {
    name: "Carter",
    model: "",
    fallbackCandidates: [
      "./models/character/carter.glb",
      "./models/character/carter.fbx",
      "./carter.glb",
      "./carter.fbx",
    ],
    height: 1.78,
    scale: 1.0,
  },
  defaultMapId: "desa_jakarta",
  maps: [
    {
      id: "desa_jakarta",
      name: "Desa Sukamaju & Jakarta",
      type: "builtin",
      model: "",
      scale: 1.0,
      spawn: { x: -34, z: 10, rotY: 1.63 },
    },
    {
      id: "custom_github_map",
      name: "Map Custom (GLB/FBX)",
      type: "file",
      model: "",
      fallbackCandidates: [
        "./models/maps/map.glb",
        "./models/maps/map.fbx",
        "./map.glb",
        "./map.fbx",
      ],
      targetSize: 420,
      scale: 1.0,
      spawn: { x: 0, z: 0, rotY: 3.14 },
      enabled: true,
    },
  ],
  zones: {
    desa: { enabled: true, label: "DESA SUKAMAJU", mosque: { x: -48, z: -28 } },
    jembatan: { enabled: true, label: "JEMBATAN DESA" },
    kota: { enabled: true, label: "KOTA JAKARTA" },
    pantai: { enabled: true, label: "PANTAI & LAUT 3D" },
  },
  vehicles: [
    { id: "drake", type: "truck", label: "Monster Truck DRAKE", enabled: true, owned: true, model: "", x: -42, z: 7.5, rotY: 1.45, targetSize: 5.2 },
    { id: "motor_desa", type: "motorcycle", label: "Motor Sport Desa", enabled: true, owned: false, model: "", x: -27, z: 7.5, rotY: 1.55, targetSize: 2.2 },
    { id: "taxi_jkt", type: "car", label: "Taksi Jakarta", enabled: true, owned: false, model: "", x: 42, z: -7.5, rotY: -Math.PI / 2, isTaxi: true, targetSize: 4.2 },
    { id: "sedan_jkt", type: "car", label: "Mobil Kota", enabled: true, owned: false, model: "", x: 112, z: -8, rotY: Math.PI / 2, color: "#2563eb", targetSize: 4.2 },
    { id: "motor_jkt", type: "motorcycle", label: "Motor Balap Jakarta", enabled: true, owned: false, model: "", x: 82, z: -16, rotY: 0.4, color: "#16a34a", targetSize: 2.2 },
    { id: "police_jkt", type: "police", label: "Mobil Patroli POLRI", enabled: true, owned: false, model: "", x: 68, z: 12, rotY: Math.PI / 2, isPolice: true, targetSize: 4.4 },
    { id: "boat_pantai", type: "boat", label: "Speedboat Pantai", enabled: true, owned: false, model: "", x: -34, z: 132, rotY: Math.PI, isBoat: true, targetSize: 5.5 },
    { id: "heli_jkt", type: "helicopter", label: "Helikopter Indonesia", enabled: true, owned: false, model: "", x: 122, z: 36, rotY: -Math.PI / 2, isHeli: true, targetSize: 7.8 },
  ],
  npcs: {
    peacefulStart: true,
    allowPolice: true,
    allowMilitary: true,
    models: { villager: "", citizen: "", police: "", military: "" },
    spawns: [
      { role: "villager", x: -50, z: -14, color: "#16a34a", hp: 3 },
      { role: "villager", x: -40, z: 22, color: "#d97706", hp: 3 },
      { role: "villager", x: -72, z: -10, color: "#0284c7", hp: 3 },
      { role: "citizen", x: 48, z: -12, color: "#7c3aed", hp: 3 },
      { role: "citizen", x: 74, z: -12, color: "#ec4899", hp: 3 },
      { role: "citizen", x: 102, z: 12, color: "#0d9488", hp: 3 },
      { role: "police", x: 64, z: 17, hp: 5 },
      { role: "police", x: 86, z: 10, hp: 5 },
      { role: "military", x: -16, z: 9, hp: 7 },
      { role: "military", x: 136, z: -36, hp: 7 },
    ],
  },
  textures: { road: "", ground: "", water: "" },
  audio: { azan: "", loadingMusic: "", gunshot: "", slash: "", vehicleDoor: "" },
  azan: {
    enabled: true,
    startTimeMinutes: 715,
    secondsPerGameMinute: 0.65,
    followRealClock: true,
    schedule: [
      { hour: 12, label: "Dzuhur", weatherIdx: 0 },
      { hour: 15, label: "Ashar", weatherIdx: 0 },
      { hour: 18, label: "Maghrib", weatherIdx: 1 },
      { hour: 19, label: "Isya", weatherIdx: 2 },
    ],
  },
};

export async function fileExistsAt(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const res = await fetch(url, { method: "HEAD" });
    if (!res.ok) return false;
    const ct = res.headers.get("content-type") || "";
    return !ct.includes("text/html");
  } catch {
    return false;
  }
}

export function detectModelFormat(nameOrUrl = "") {
  const clean = String(nameOrUrl).split("?")[0].toLowerCase();
  if (clean.endsWith(".fbx")) return "fbx";
  return "glb";
}

export function parseColorHex(hexOrNum, fallback = 0x2563eb) {
  if (typeof hexOrNum === "number" && Number.isFinite(hexOrNum)) return hexOrNum;
  if (typeof hexOrNum === "string" && hexOrNum.trim()) {
    const s = hexOrNum.trim().replace(/^#/, "");
    const n = parseInt(s, 16);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export async function loadManifest() {
  try {
    const res = await fetch("./manifest.json", { cache: "no-store" });
    if (!res.ok) return DEFAULT_MANIFEST;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("text/html")) return DEFAULT_MANIFEST;
    const data = await res.json();
    return {
      ...DEFAULT_MANIFEST,
      ...data,
      character: { ...DEFAULT_MANIFEST.character, ...(data.character || {}) },
      zones: { ...DEFAULT_MANIFEST.zones, ...(data.zones || {}) },
      npcs: {
        ...DEFAULT_MANIFEST.npcs,
        ...(data.npcs || {}),
        models: { ...DEFAULT_MANIFEST.npcs.models, ...(data.npcs?.models || {}) },
        spawns: Array.isArray(data.npcs?.spawns) ? data.npcs.spawns : DEFAULT_MANIFEST.npcs.spawns,
      },
      vehicles: Array.isArray(data.vehicles) ? data.vehicles : DEFAULT_MANIFEST.vehicles,
      maps: Array.isArray(data.maps) ? data.maps : DEFAULT_MANIFEST.maps,
      textures: { ...DEFAULT_MANIFEST.textures, ...(data.textures || {}) },
      audio: { ...DEFAULT_MANIFEST.audio, ...(data.audio || {}) },
      azan: {
        ...DEFAULT_MANIFEST.azan,
        ...(data.azan || {}),
        schedule: Array.isArray(data.azan?.schedule) ? data.azan.schedule : DEFAULT_MANIFEST.azan.schedule,
      },
    };
  } catch {
    return DEFAULT_MANIFEST;
  }
}

export async function findFirstExistingUrl(candidates = []) {
  for (const url of candidates) {
    if (!url) continue;
    if (await fileExistsAt(url)) return url;
  }
  return null;
}

function enableShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      // Ensure FBX/GLB materials show correctly from double-sided foliage/thin walls if needed
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && "envMapIntensity" in m) m.envMapIntensity = 0.85;
        }
      }
    }
  });
}

// Loads either GLB/GLTF or FBX from a URL and returns a GLTF-like { scene, animations, format } object
export function loadModelAssetFromUrl(url, formatHint = "") {
  const fmt = formatHint || detectModelFormat(url);
  return new Promise((resolve, reject) => {
    if (fmt === "fbx") {
      fbxLoader.load(
        url,
        (fbx) => {
          enableShadows(fbx);
          resolve({ scene: fbx, animations: fbx.animations || [], format: "fbx" });
        },
        undefined,
        reject
      );
    } else {
      gltfLoader.load(
        url,
        (gltf) => {
          enableShadows(gltf.scene);
          resolve({ scene: gltf.scene, animations: gltf.animations || [], format: "glb" });
        },
        undefined,
        reject
      );
    }
  });
}

// Loads either GLB/GLTF or FBX from a File/Blob (for in-game upload & IndexedDB saved assets)
export function loadModelAssetFromBlob(blob, filename = "model.glb") {
  const fmt = detectModelFormat(filename);
  const url = URL.createObjectURL(blob);
  return loadModelAssetFromUrl(url, fmt)
    .then((res) => {
      URL.revokeObjectURL(url);
      return res;
    })
    .catch((err) => {
      URL.revokeObjectURL(url);
      throw err;
    });
}

// Scales & grounds any arbitrary custom vehicle/NPC GLB or FBX to fit targetSize cleanly on y = 0
export function normalizePropModel(root, targetSize = 4.2, mode = "longest") {
  const wrapper = new THREE.Group();
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const metric =
    mode === "height"
      ? Math.max(0.01, size.y)
      : Math.max(0.01, size.x, size.z, size.y * 0.5);
  const s = targetSize / metric;
  root.scale.multiplyScalar(s);
  root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  wrapper.add(root);
  return wrapper;
}

export async function applyCustomWorldTextures(mapGroup, texturesCfg, maxAniso = 4) {
  if (!texturesCfg) return;
  const applyTex = async (url, matchFn, repeatX = 16, repeatY = 16) => {
    if (!url || !(await fileExistsAt(url))) return false;
    return new Promise((resolve) => {
      texLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeatX, repeatY);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, maxAniso);
          mapGroup.traverse((obj) => {
            if (!obj.isMesh || !obj.material) return;
            if (matchFn(obj)) {
              obj.material = obj.material.clone();
              obj.material.map = tex;
              obj.material.needsUpdate = true;
            }
          });
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    });
  };

  await Promise.all([
    applyTex(
      texturesCfg.ground,
      (obj) => obj.geometry?.type === "PlaneGeometry" && obj.position.y <= 0.02 && obj.rotation.x < -1.0,
      24,
      24
    ),
    applyTex(
      texturesCfg.road,
      (obj) => {
        const mat = obj.material;
        const c = mat?.color;
        const isRoadHeight = obj.position.y >= 0.04 && obj.position.y <= 0.09;
        const isDark = c && c.r < 0.36 && c.g < 0.36 && c.b < 0.38;
        return Boolean(isRoadHeight && isDark);
      },
      12,
      2
    ),
    applyTex(
      texturesCfg.water,
      (obj) => obj.material?.transparent && obj.position.y < 0.0,
      10,
      10
    ),
  ]);
}
