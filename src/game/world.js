import * as THREE from "three";
import {
  createTerrainTexture,
  createRoadTexture,
  createBarkTexture,
  createFoliageTexture,
  createBuildingFacadeTexture,
  createGrassTuftTexture,
  createSkyDomeMaterial,
  createIndonesiaFlagTexture,
  createIndonesiaEmblemTexture,
  createSignTexture,
  createWaterTexture,
} from "./textures.js";

// Region constants for the 960m x 960m Indonesian Open World
// West (x < -12): DESA INDONESIA (Sawah, Masjid, Rumah Kampung, Pohon Kelapa/Oak)
// River corridor (-12 <= x <= 12): SUNGAI 3D + JEMBATAN DESA (at z ≈ 0)
// East (x > 12): KOTA JAKARTA (Monas, Bundaran HI, Toko Baju, Minimarket, Skyscrapers, Helipad)
// South (z > 105): PANTAI & LAUT 3D (Dermaga + Perahu)
export const WATER_LEVEL = -0.35;

const VILLAGE_STREAM_POINTS = [
  [-158, -76], [-140, -60], [-132, -38], [-140, -16],
  [-132, 8], [-116, 28], [-94, 46], [-66, 58], [-38, 70], [-18, 78],
];

function distanceToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / len2, 0, 1);
    const px = ax + dx * t;
    const pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

export function getZoneAt(x, z) {
  if (z > 145) return "laut";
  if (z > 102) return "pantai";
  if (Math.abs(x) <= 18 && Math.abs(z) <= 16) return "jembatan";
  if (x > 14) return "kota";
  return "desa";
}

export function getZoneLabel(zone) {
  if (zone === "kota") return "KOTA JAKARTA";
  if (zone === "jembatan") return "JEMBATAN DESA";
  if (zone === "pantai") return "PANTAI INDONESIA";
  if (zone === "laut") return "LAUT SELATAN";
  return "DESA SUKAMAJU";
}

export function getTerrainHeight(x, z) {
  // Arched village bridge deck across the 3D river
  if (Math.abs(z) < 9.5 && Math.abs(x) < 20) {
    const t = Math.abs(x) / 20;
    return Math.max(0, (1 - t * t) * 2.25);
  }

  // Deep animated 3D river separating Desa (west) and Jakarta (east)
  if (Math.abs(x) < 12 && z < 118) {
    const bank = THREE.MathUtils.smoothstep(Math.abs(x), 8, 12);
    return THREE.MathUtils.lerp(-2.2, 0.0, bank);
  }

  // Small winding irrigation stream through the village and rice fields.
  const streamDistance = distanceToPolyline(x, z, VILLAGE_STREAM_POINTS);
  if (streamDistance < 2.6) {
    return THREE.MathUtils.lerp(-0.58, -0.35, streamDistance / 2.6);
  }
  if (streamDistance < 5.8) {
    return THREE.MathUtils.lerp(-0.35, 0, THREE.MathUtils.smoothstep(streamDistance, 2.6, 5.8));
  }

  // Southern sandy beach & ocean drop-off
  if (z > 112) {
    const seaBlend = THREE.MathUtils.smoothstep(z, 112, 138);
    return THREE.MathUtils.lerp(0.15, -3.4, seaBlend);
  }

  // Flat Jakarta metropolitan district & main avenues
  const inJakarta = x >= 12 && x <= 340 && z >= -180 && z <= 118;
  if (inJakarta) return 0;

  // Flat village road, mosque courtyard & spawn area
  if (Math.abs(z) < 12 && x > -200 && x < 16) return 0;
  if (x > -95 && x < -14 && z > -75 && z < 75) return 0;

  // Gentle lush rural hills in far background (never steep walls blocking camera)
  const distEdge = Math.max(0, Math.hypot(x * 0.85, z) - 210);
  const hill =
    Math.pow(THREE.MathUtils.clamp(distEdge / 140, 0, 1.4), 1.45) * 26 +
    (Math.sin(x * 0.022) * Math.cos(z * 0.02) * 2.2) *
      THREE.MathUtils.smoothstep(Math.hypot(x + 90, z), 65, 135);
  return Math.max(0, hill);
}

export const WEATHER_PRESETS = [
  {
    name: "Cerah",
    skyTop: 0x3b82d6,
    skyHorizon: 0xdbe8f2,
    skyBottom: 0x7b8c6a,
    fogColor: 0xc8d9e6,
    fogNear: 115,
    fogFar: 440,
    sunColor: 0xfff5dc,
    sunIntensity: 2.55,
    sunPos: [75, 95, -55],
    hemiSky: 0xbfd9f5,
    hemiGround: 0x5c6642,
    hemiIntensity: 1.25,
    exposure: 1.08,
  },
  {
    name: "Senja",
    skyTop: 0x2f4375,
    skyHorizon: 0xf4a261,
    skyBottom: 0x5a4636,
    fogColor: 0xdca072,
    fogNear: 95,
    fogFar: 380,
    sunColor: 0xffb36b,
    sunIntensity: 1.95,
    sunPos: [-95, 30, -60],
    hemiSky: 0xf7b281,
    hemiGround: 0x3d382c,
    hemiIntensity: 0.95,
    exposure: 1.0,
  },
  {
    name: "Malam",
    skyTop: 0x090f24,
    skyHorizon: 0x1e2b4d,
    skyBottom: 0x0b111c,
    fogColor: 0x16203a,
    fogNear: 80,
    fogFar: 310,
    sunColor: 0x9cb8f0,
    sunIntensity: 0.72,
    sunPos: [40, 72, 40],
    hemiSky: 0x3b5280,
    hemiGround: 0x141a24,
    hemiIntensity: 0.65,
    exposure: 0.95,
  },
];

export function buildSkyDome() {
  const mat = createSkyDomeMaterial(
    WEATHER_PRESETS[0].skyTop,
    WEATHER_PRESETS[0].skyHorizon,
    WEATHER_PRESETS[0].skyBottom
  );
  const dome = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 20), mat);
  dome.frustumCulled = false;
  return { dome, material: mat };
}

// Solid connected organic tree (zero floating trunk gap!)
function buildOrganicTree(barkMat, foliageMat, scale = 1, seedOffset = 0) {
  const tree = new THREE.Group();
  let seed = 1000 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const trunkH = (4.2 + rand() * 1.4) * scale;
  const baseR = (0.34 + rand() * 0.12) * scale;
  const leanX = (rand() - 0.5) * 0.1;
  const leanZ = (rand() - 0.5) * 0.1;

  // Single continuous tapered trunk pivot rooted firmly at y = 0
  const trunkPivot = new THREE.Group();
  trunkPivot.rotation.set(leanZ, 0, leanX);
  tree.add(trunkPivot);

  const lowerTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(baseR * 0.62, baseR * 1.25, trunkH * 0.62, 9),
    barkMat
  );
  lowerTrunk.position.y = trunkH * 0.31 - 0.15;
  lowerTrunk.castShadow = true;
  lowerTrunk.receiveShadow = true;
  trunkPivot.add(lowerTrunk);

  const upperTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(baseR * 0.36, baseR * 0.66, trunkH * 0.52, 8),
    barkMat
  );
  // Overlaps smoothly inside top of lowerTrunk so it NEVER disconnects!
  upperTrunk.position.y = trunkH * 0.72 - 0.15;
  upperTrunk.castShadow = true;
  trunkPivot.add(upperTrunk);

  // Connected branches starting right from upperTrunk center
  const branchCount = 4;
  for (let i = 0; i < branchCount; i++) {
    const a = (i / branchCount) * Math.PI * 2 + rand() * 0.5;
    const len = (2.1 + rand() * 0.9) * scale;
    const bp = new THREE.Group();
    bp.position.y = trunkH * (0.76 + rand() * 0.16);
    bp.rotation.set(Math.sin(a) * 0.75, a, Math.cos(a) * 0.75);
    trunkPivot.add(bp);

    const bMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.14 * scale, len, 6), barkMat);
    bMesh.position.y = len * 0.45;
    bMesh.castShadow = true;
    bp.add(bMesh);

    const cluster = new THREE.Group();
    cluster.position.y = len * 0.9;
    const cSize = (2.9 + rand() * 1.1) * scale;
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(cSize, cSize * 0.82), foliageMat);
      card.rotation.set((rand() - 0.5) * 0.5, (k * Math.PI) / 3, 0);
      card.castShadow = true;
      cluster.add(card);
    }
    bp.add(cluster);
  }

  const crown = new THREE.Group();
  crown.position.y = trunkH * 1.02;
  const crownSize = (3.5 + rand() * 1.2) * scale;
  for (let k = 0; k < 3; k++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(crownSize, crownSize * 0.82), foliageMat);
    card.rotation.set((rand() - 0.5) * 0.6, (k * Math.PI) / 3, 0);
    card.castShadow = true;
    crown.add(card);
  }
  trunkPivot.add(crown);
  return tree;
}

function buildPalmTree(barkMat, leafMat, scale = 1) {
  const g = new THREE.Group();
  const h = 7.2 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.34 * scale, h, 8), barkMat);
  trunk.position.y = h * 0.5 - 0.15;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.55 * scale, 0.08 * scale, 3.2 * scale), leafMat);
    frond.position.set(Math.sin(a) * 1.45 * scale, h - 0.1, Math.cos(a) * 1.45 * scale);
    frond.rotation.y = a;
    frond.rotation.x = 0.35;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildIndonesianFlagPole(flagTex, height = 9) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, height, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.25 })
  );
  pole.position.y = height / 2;
  pole.castShadow = true;
  g.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
  );
  finial.position.y = height + 0.08;
  g.add(finial);

  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.65, 8, 1),
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 })
  );
  flag.position.set(1.32, height - 0.95, 0);
  flag.name = "wavingFlag";
  g.add(flag);
  return { group: g, flag };
}

// Indonesian Village Mosque (Masjid Desa with green dome, crescent, veranda, minaret!)
function buildMosque(emblemTex, maxAniso) {
  const g = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xf5f0e1, roughness: 0.85 });
  const greenDome = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.32, metalness: 0.22 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.22 });
  const tile = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.72 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });

  // Raised tiled courtyard
  const base = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 18), tile);
  base.position.y = 0.2;
  base.receiveShadow = true;
  g.add(base);

  // Main prayer hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(13, 5.6, 12), cream);
  hall.position.set(0, 3.2, -1);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Decorative green cornice band
  const band = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.65, 12.6), greenDome);
  band.position.set(0, 6.0, -1);
  g.add(band);

  // Large iconic dome + gold crescent finial
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), greenDome);
  dome.position.set(0, 6.2, -1);
  dome.castShadow = true;
  g.add(dome);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.8, 8), gold);
  spire.position.set(0, 10.9, -1);
  g.add(spire);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 16, Math.PI * 1.4), gold);
  crescent.position.set(0, 11.95, -1);
  crescent.rotation.z = 0.4;
  g.add(crescent);

  // 4-column front veranda (serambi)
  for (const px of [-5.2, -1.8, 1.8, 5.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.8, 10), cream);
    col.position.set(px, 2.8, 6.4);
    col.castShadow = true;
    g.add(col);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.35, 3.6), greenDome);
  awning.position.set(0, 5.3, 6.2);
  g.add(awning);

  // Arched wooden entrance door
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.2), wood);
  door.position.set(0, 2.1, 5.02);
  g.add(door);

  // Sign plaque
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 1.8),
    new THREE.MeshBasicMaterial({ map: createSignTexture("MASJID AL-IKHLAS", "DESA SUKAMAJU", "#14532d", "#fef08a", maxAniso) })
  );
  sign.position.set(0, 6.0, 5.35);
  g.add(sign);

  // Tall Minaret tower beside mosque
  const minBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13, 2.6), cream);
  minBase.position.set(8.2, 6.9, 4.5);
  minBase.castShadow = true;
  g.add(minBase);

  const balcony = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.45, 3.5), greenDome);
  balcony.position.set(8.2, 13.4, 4.5);
  g.add(balcony);

  const minDome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), greenDome);
  minDome.position.set(8.2, 14.3, 4.5);
  g.add(minDome);

  // Indonesian emblem plaque on veranda
  const emb = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true })
  );
  emb.position.set(-4.6, 3.9, 5.08);
  g.add(emb);

  return g;
}

// Monas (Monumen Nasional Jakarta landmark!)
function buildMonas(emblemTex) {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.12 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.18, emissive: 0x854d0e, emissiveIntensity: 0.25 });
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });

  // Medan Merdeka square plaza
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 0.4, 24), plazaMat);
  plaza.position.y = 0.2;
  plaza.receiveShadow = true;
  g.add(plaza);

  // Iconic Monas pedestal cup
  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 4.5, 16), marble);
  base.position.y = 2.6;
  base.castShadow = true;
  g.add(base);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 5.2, 6.5, 4), marble);
  cup.rotation.y = Math.PI / 4;
  cup.position.y = 7.4;
  cup.castShadow = true;
  g.add(cup);

  // Tall tapered obelisk shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.7, 36, 4), marble);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 28;
  shaft.castShadow = true;
  g.add(shaft);

  // Observation deck + blazing golden flame tip
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 4.4), marble);
  deck.position.y = 46.5;
  g.add(deck);

  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.45, 5.8, 12), gold);
  flame.position.y = 50.6;
  g.add(flame);

  // Indonesian emblem on front pedestal
  const emb = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.8),
    new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true })
  );
  emb.position.set(0, 2.8, 8.08);
  g.add(emb);

  return g;
}

export function buildFallbackWorld(mapGroup, maxAniso = 4, physics = null, lodManager = null) {
  mapGroup.clear();
  if (physics) physics.clear("builtin");

  const terrainTex = createTerrainTexture(maxAniso);
  const roadTex = createRoadTexture(maxAniso);
  const barkTex = createBarkTexture(maxAniso);
  const foliageTex = createFoliageTexture(maxAniso);
  const grassTuftTex = createGrassTuftTexture(maxAniso);
  const flagTex = createIndonesiaFlagTexture(maxAniso);
  const emblemTex = createIndonesiaEmblemTexture(maxAniso);
  const waterTex = createWaterTexture(maxAniso);
  const wavingFlags = [];

  // 1. Massive 640x520 terrain mesh (Desa West, River Center, Jakarta East, Beach South)
  const terrainGeo = new THREE.PlaneGeometry(960, 760, 384, 304);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const h = getTerrainHeight(vx, vz);
    pos.setY(i, h);

    if (vz > 98 && vz < 140) {
      // Golden beach sand
      cTmp.setHex(0xdfd0a1);
    } else if (vx > 12 && vz <= 104) {
      // Jakarta urban concrete/asphalt tint
      cTmp.setHex(0x9ca3af);
    } else if (Math.abs(vx) < 13 && vz < 118) {
      // Riverbank mud/sand
      cTmp.setHex(0x9a8f6f);
    } else if (distanceToPolyline(vx, vz, VILLAGE_STREAM_POINTS) < 5.8) {
      // Damp earth around the village irrigation stream
      cTmp.setHex(0x857b5c);
    } else if (h > 10) {
      cTmp.setHex(0xa8a484);
    } else {
      cTmp.setHex(0xa4bd78);
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.94,
    vertexColors: true,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  mapGroup.add(terrain);

  // 2. Animated 3D water: central river, winding village stream, shallow coast and deep ocean.
  const waterUniforms = { time: { value: 0 } };
  const attachWaveShader = (material, amplitude = 0.045, axis = "z") => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterUniforms.time;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nuniform float uWaterTime;"
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
`#include <begin_vertex>
         transformed.${axis} += sin(position.x * 0.42 + uWaterTime * 1.55) * ${amplitude.toFixed(3)};
         transformed.${axis} += cos(position.y * 0.31 - uWaterTime * 1.12) * ${(amplitude * 0.55).toFixed(3)};`
      );
    };
    material.customProgramCacheKey = () => "indonesia-ripple-water-v1-" + axis + "-" + amplitude.toFixed(3);
  };

  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0x167f9e,
    roughness: 0.18,
    metalness: 0.32,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });
  attachWaveShader(waterMat, 0.055);
  const shallowWaterMat = waterMat.clone();
  shallowWaterMat.color.setHex(0x55c4ce);
  shallowWaterMat.roughness = 0.28;
  shallowWaterMat.metalness = 0.12;
  attachWaveShader(shallowWaterMat, 0.025);
  const streamWaterMat = shallowWaterMat.clone();
  attachWaveShader(streamWaterMat, 0.035, "y");

  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 240, 48, 192), waterMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(0, WATER_LEVEL, -2);
  riverMesh.receiveShadow = true;
  mapGroup.add(riverMesh);

  const streamCurve = new THREE.CatmullRomCurve3(
    VILLAGE_STREAM_POINTS.map(([x, z]) => new THREE.Vector3(x, WATER_LEVEL + 0.025, z)),
    false, "catmullrom", 0.22
  );
  const streamSamples = streamCurve.getPoints(180);
  const streamPositions = [];
  const streamUvs = [];
  const streamIndices = [];
  for (let i = 0; i < streamSamples.length; i++) {
    const t = i / (streamSamples.length - 1);
    const tangent = streamCurve.getTangentAt(t).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const width = 1.72 + Math.sin(t * Math.PI * 7) * 0.16;
    const p = streamSamples[i];
    streamPositions.push(p.x + side.x * width, p.y, p.z + side.z * width);
    streamPositions.push(p.x - side.x * width, p.y, p.z - side.z * width);
    streamUvs.push(0, t * 18, 1, t * 18);
    if (i < streamSamples.length - 1) {
      const n = i * 2;
      streamIndices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const streamGeometry = new THREE.BufferGeometry();
  streamGeometry.setAttribute("position", new THREE.Float32BufferAttribute(streamPositions, 3));
  streamGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(streamUvs, 2));
  streamGeometry.setIndex(streamIndices);
  streamGeometry.computeVertexNormals();
  const villageStream = new THREE.Mesh(streamGeometry, streamWaterMat);
  villageStream.name = "VillageIrrigationStream";
  villageStream.receiveShadow = true;
  mapGroup.add(villageStream);

  const bankMat = new THREE.MeshStandardMaterial({ color: 0x75664d, roughness: 0.96 });
  for (const sideSign of [-1, 1]) {
    const bankPoints = streamSamples.map((p, i) => {
      const tangent = streamCurve.getTangentAt(i / (streamSamples.length - 1)).normalize();
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      return p.clone().addScaledVector(side, sideSign * 2.25).setY(-0.02);
    });
    const bankCurve = new THREE.CatmullRomCurve3(bankPoints);
    const bank = new THREE.Mesh(new THREE.TubeGeometry(bankCurve, 180, 0.18, 6, false), bankMat);
    bank.receiveShadow = true;
    mapGroup.add(bank);
  }

  const shallowCoast = new THREE.Mesh(new THREE.PlaneGeometry(660, 40, 80, 16), shallowWaterMat);
  shallowCoast.rotation.x = -Math.PI / 2;
  shallowCoast.position.set(0, WATER_LEVEL + 0.015, 130);
  shallowCoast.receiveShadow = true;
  mapGroup.add(shallowCoast);

  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(660, 208, 80, 52), waterMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, WATER_LEVEL, 254);
  oceanMesh.receiveShadow = true;
  mapGroup.add(oceanMesh);

  const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.7 });
  const shoreFoam = new THREE.Group();
  for (let band = 0; band < 3; band++) {
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const x = -320 + (i / 48) * 640;
      const z = 119.5 + band * 1.35 + Math.sin(x * 0.035 + band) * (0.65 + band * 0.12);
      points.push(new THREE.Vector3(x, WATER_LEVEL + 0.075 + band * 0.008, z));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    shoreFoam.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.075, 5, false), foamMat));
  }
  mapGroup.add(shoreFoam);

  // 3. Roads (Main Desa↔Jakarta Highway + Jakarta Sudirman/Thamrin Boulevard)
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mainHighway = new THREE.Mesh(new THREE.PlaneGeometry(14, 150), roadMat);
  mainHighway.rotation.x = -Math.PI / 2;
  mainHighway.rotation.z = Math.PI / 2;
  mainHighway.position.set(-88, 0.075, 0);
  mainHighway.receiveShadow = true;
  mapGroup.add(mainHighway);

  const jakartaMain = new THREE.Mesh(new THREE.PlaneGeometry(18, 220), roadMat);
  jakartaMain.rotation.x = -Math.PI / 2;
  jakartaMain.rotation.z = Math.PI / 2;
  jakartaMain.position.set(128, 0.075, 0);
  jakartaMain.receiveShadow = true;
  mapGroup.add(jakartaMain);

  const jakartaCross = new THREE.Mesh(new THREE.PlaneGeometry(16, 190), roadMat);
  jakartaCross.rotation.x = -Math.PI / 2;
  jakartaCross.position.set(92, 0.055, 10);
  jakartaCross.receiveShadow = true;
  mapGroup.add(jakartaCross);

  const beachRoad = new THREE.Mesh(new THREE.PlaneGeometry(11, 210), roadMat);
  beachRoad.rotation.x = -Math.PI / 2;
  beachRoad.position.set(-34, 0.05, 56);
  beachRoad.receiveShadow = true;
  mapGroup.add(beachRoad);

  // 4. Jembatan Desa (Arched Bridge with red-white Indonesian flags!)
  const bridgeGroup = new THREE.Group();
  const concMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const redRail = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const segCount = 12;
  for (let i = 0; i < segCount; i++) {
    const x0 = -20 + (i / segCount) * 40;
    const xMid = x0 + 40 / segCount / 2;
    const yMid = getTerrainHeight(xMid, 0);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.45, 14), concMat);
    slab.position.set(xMid, yMid - 0.16, 0);
    slab.receiveShadow = true;
    bridgeGroup.add(slab);

    for (const rz of [-6.8, 6.8]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.28), i % 2 === 0 ? redRail : concMat);
      rail.position.set(xMid, yMid + 0.55, rz);
      rail.castShadow = true;
      bridgeGroup.add(rail);
    }
  }
  const bf1 = buildIndonesianFlagPole(flagTex, 7.5);
  bf1.group.position.set(-16, getTerrainHeight(-16, -7.2), -7.2);
  bridgeGroup.add(bf1.group);
  wavingFlags.push(bf1.flag);
  const bf2 = buildIndonesianFlagPole(flagTex, 7.5);
  bf2.group.position.set(16, getTerrainHeight(16, 7.2), 7.2);
  bridgeGroup.add(bf2.group);
  wavingFlags.push(bf2.flag);
  mapGroup.add(bridgeGroup);

  if (physics) {
    // Solid bridge guardrails so actors & vehicles stay on the bridge deck over the river!
    for (const rz of [-6.95, 6.95]) {
      physics.addOBB({ cx: 0, cz: rz, width: 40, depth: 0.45, minY: -0.5, maxY: 4.5, tag: "builtin", kind: "fence" });
    }
    physics.addCylinder({ cx: -16, cz: -7.2, radius: 0.2, minY: 0, maxY: 8, tag: "builtin", kind: "pole" });
    physics.addCylinder({ cx: 16, cz: 7.2, radius: 0.2, minY: 0, maxY: 8, tag: "builtin", kind: "pole" });
  }

  // 5. DESA INDONESIA: Masjid, Sawah Padi, Rumah Kampung, Gapura Merah Putih
  const mosque = buildMosque(emblemTex, maxAniso);
  mosque.position.set(-48, 0, -28);
  mapGroup.add(mosque);
  if (physics) {
    // Raised tiled Mosque courtyard walkable deck (halaman)
    physics.addWalkableDeck({ cx: -48, cz: -28, width: 20.2, depth: 18.2, topY: 0.4, surface: "halaman", speedMult: 1.0, grip: 1.0, tag: "builtin" });
    // Solid Mosque prayer hall, minaret tower & veranda columns
    physics.addOBB({ cx: -48, cz: -29, width: 13.2, depth: 12.2, minY: 0, maxY: 13, tag: "builtin", kind: "building" });
    physics.addOBB({ cx: -39.8, cz: -23.5, width: 2.8, depth: 2.8, minY: 0, maxY: 16, tag: "builtin", kind: "building" });
    for (const px of [-5.2, -1.8, 1.8, 5.2]) {
      physics.addCylinder({ cx: -48 + px, cz: -21.6, radius: 0.38, minY: 0, maxY: 5.8, tag: "builtin", kind: "pillar" });
    }
  }

  const fDesa = buildIndonesianFlagPole(flagTex, 9.5);
  fDesa.group.position.set(-34, 0, -14);
  mapGroup.add(fDesa.group);
  wavingFlags.push(fDesa.flag);
  if (physics) physics.addCylinder({ cx: -34, cz: -14, radius: 0.18, minY: 0, maxY: 10, tag: "builtin", kind: "pole" });

  // Sawah padi berundak (lush green rice paddies beside the village!)
  const riceWaterMat = new THREE.MeshStandardMaterial({ color: 0x4b9aa3, roughness: 0.18, metalness: 0.35 });
  const riceMat = new THREE.MeshStandardMaterial({ color: 0x84a836, roughness: 0.9 });
  const riceGeo = new THREE.ConeGeometry(0.14, 0.92, 5);
  const riceMatrices = [];
  const dummy = new THREE.Object3D();
  for (let px = -92; px <= -44; px += 15) {
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(12, 24), riceWaterMat);
    plot.rotation.x = -Math.PI / 2;
    plot.position.set(px, 0.08, 30);
    mapGroup.add(plot);
    for (let xx = px - 4.4; xx <= px + 4.4; xx += 2.1) {
      for (let zz = 20; zz <= 40; zz += 2.3) {
        dummy.position.set(xx, 0.5, zz);
        dummy.rotation.set(0, xx + zz, 0);
        dummy.scale.set(1, 0.8 + Math.abs(Math.sin(xx * 0.5 + zz)) * 0.35, 1);
        dummy.updateMatrix();
        riceMatrices.push(dummy.matrix.clone());
      }
    }
  }
  const riceInst = new THREE.InstancedMesh(riceGeo, riceMat, riceMatrices.length);
  riceMatrices.forEach((m, i) => riceInst.setMatrixAt(i, m));
  riceInst.computeBoundingSphere();
  mapGroup.add(riceInst);

  // Traditional Village Houses & Warung Kopi
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6d2ad, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa04735, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2b, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x4e738c, roughness: 0.25, metalness: 0.4 });
  const houseSpots = [
    [-26, -24], [-74, -26], [-88, -22], [-66, -46], [-28, 22], [-96, 18],
  ];
  for (const [hx, hz] of houseSpots) {
    const h = new THREE.Group();
    h.position.set(hx, 0, hz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 3.4, 6.8), wallMat);
    body.position.y = 1.7;
    body.castShadow = true;
    h.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.6, 4), roofMat);
    roof.position.y = 4.65;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    h.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.14), woodMat);
    door.position.set(0, 1.1, 3.42);
    h.add(door);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 0.14), glassMat);
    win.position.set(-2.2, 1.9, 3.42);
    h.add(win);
    mapGroup.add(h);
    if (physics) {
      physics.addOBB({ cx: hx, cz: hz, width: 8.1, depth: 6.9, minY: -0.2, maxY: 7.5, tag: "builtin", kind: "building" });
    }
    if (lodManager) lodManager.register(h, { hideDist: 230, shadowDist: 95 });
  }

  // 6. KOTA JAKARTA: Monas, Bundaran HI, Toko Baju, Minimarket, Warung Padang, Kantor Polisi, Helipad, Skyscrapers!
  const monas = buildMonas(emblemTex);
  monas.position.set(148, 0, -48);
  mapGroup.add(monas);
  if (physics) {
    physics.addWalkableDeck({ cx: 148, cz: -48, width: 46, depth: 46, topY: 0.4, surface: "halaman", speedMult: 1.02, grip: 1.0, tag: "builtin" });
    physics.addOBB({ cx: 148, cz: -48, width: 16.4, depth: 16.4, minY: 0, maxY: 54, tag: "builtin", kind: "building" });
  }

  const fMonas = buildIndonesianFlagPole(flagTex, 14);
  fMonas.group.position.set(126, 0, -30);
  mapGroup.add(fMonas.group);
  wavingFlags.push(fMonas.flag);
  if (physics) physics.addCylinder({ cx: 126, cz: -30, radius: 0.2, minY: 0, maxY: 14, tag: "builtin", kind: "pole" });

  // Bundaran HI roundabout fountain
  const hiGroup = new THREE.Group();
  hiGroup.position.set(92, 0, 0);
  const hiRing = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.6, 24), concMat);
  hiRing.position.y = 0.3;
  hiGroup.add(hiRing);
  const hiWater = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 0.65, 24), waterMat);
  hiWater.position.y = 0.34;
  hiGroup.add(hiWater);
  const hiPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.35, 8.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 })
  );
  hiPillar.position.y = 4.2;
  hiGroup.add(hiPillar);
  mapGroup.add(hiGroup);
  if (physics) {
    physics.addCylinder({ cx: 92, cz: 0, radius: 12.25, minY: -0.2, maxY: 9.0, tag: "builtin", kind: "building" });
  }

  // Helper for labeled Jakarta shops (Toko Baju, Minimarket, Warung Padang, Kantor Polisi)
  function buildCityShop(x, z, w, h, d, wallHex, title, subtitle, bg, fg, rotY = 0) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72 })
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    sg.add(body);

    const storefront = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.82, Math.min(3.1, h * 0.55), 0.16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.5 })
    );
    storefront.position.set(0, 1.6, d / 2 + 0.08);
    sg.add(storefront);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.94, 2.2),
      new THREE.MeshBasicMaterial({ map: createSignTexture(title, subtitle, bg, fg, maxAniso) })
    );
    sign.position.set(0, h - 1.3, d / 2 + 0.16);
    sg.add(sign);
    mapGroup.add(sg);
    if (physics) {
      physics.addOBB({ cx: x, cz: z, width: w + 0.15, depth: d + 0.15, rotY, minY: -0.2, maxY: h + 0.5, tag: "builtin", kind: "building" });
    }
    if (lodManager) lodManager.register(sg, { hideDist: 260, shadowDist: 105 });
    return sg;
  }

  buildCityShop(48, -24, 15, 7.2, 11, 0xf8fafc, "TOKO BAJU", "DISTRO & FASHION JAKARTA", "#be123c", "#fde047", 0);
  buildCityShop(68, -24, 14, 6.2, 11, 0xe2e8f0, "MINIMARKET", "BUKA 24 JAM", "#1d4ed8", "#facc15", 0);
  buildCityShop(48, 24, 14, 5.8, 10, 0xfef3c7, "WARUNG PADANG", "MASAKAN MINANG", "#b45309", "#ffffff", Math.PI);
  buildCityShop(68, 25, 16, 7.8, 12, 0xe5e7eb, "KANTOR POLISI", "POLRI • INDONESIA", "#0f172a", "#38bdf8", Math.PI);

  const fPol = buildIndonesianFlagPole(flagTex, 10);
  fPol.group.position.set(78, 0, 18);
  mapGroup.add(fPol.group);
  wavingFlags.push(fPol.flag);

  // Jakarta Helipad (for the drivable helicopter!)
  const heliPad = new THREE.Group();
  heliPad.position.set(122, 0.08, 36);
  const padSlab = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 0.25, 24), concMat);
  padSlab.receiveShadow = true;
  heliPad.add(padSlab);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(6.2, 7.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.14;
  heliPad.add(padRing);
  const padH = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 5.5),
    new THREE.MeshBasicMaterial({ map: createSignTexture("H", "HELIPAD JAKARTA", "#374151", "#facc15", maxAniso) })
  );
  padH.rotation.x = -Math.PI / 2;
  padH.position.y = 0.15;
  heliPad.add(padH);
  mapGroup.add(heliPad);

  // Jakarta skyscrapers along Sudirman/Thamrin
  const facadeMats = [
    new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture("#6e8499", maxAniso), roughness: 0.38, metalness: 0.45 }),
    new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture("#8f9ba6", maxAniso), roughness: 0.65, metalness: 0.2 }),
    new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture("#4f6b82", maxAniso), roughness: 0.32, metalness: 0.55 }),
    new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture("#b5ad9c", maxAniso), roughness: 0.72, metalness: 0.15 }),
  ];
  const towerSpots = [
    [118, -58, 16, 42, 16], [186, -54, 18, 56, 18], [192, -22, 16, 48, 15],
    [192, 24, 17, 52, 17], [166, 30, 15, 36, 15], [148, 60, 18, 44, 16],
    [118, 66, 16, 34, 15], [64, -56, 15, 28, 14], [42, -56, 14, 24, 14],
    [220, -40, 20, 62, 18], [220, 10, 20, 58, 18], [214, 52, 18, 48, 16],
  ];
  towerSpots.forEach(([tx, tz, tw, th, td], i) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), facadeMats[i % facadeMats.length]);
    t.position.set(tx, th / 2, tz);
    t.castShadow = true;
    t.receiveShadow = true;
    mapGroup.add(t);
    if (physics) {
      physics.addOBB({ cx: tx, cz: tz, width: tw + 0.15, depth: td + 0.15, minY: -0.2, maxY: th + 1, tag: "builtin", kind: "building" });
    }
    if (lodManager) lodManager.register(t, { hideDist: 360, shadowDist: 110 });
  });

  // Expanded eastern Jakarta district: low-rise offices, apartments and shop blocks.
  const outerRoofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = 246 + col * 19;
      const bz = -88 + row * 62;
      const width = 11 + ((row + col) % 3) * 2;
      const depth = 13 + ((row * 2 + col) % 3) * 2;
      const height = 12 + ((row * 5 + col * 7) % 4) * 4;
      const building = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), facadeMats[(row * 4 + col) % facadeMats.length]);
      building.position.set(bx, height / 2, bz);
      building.castShadow = true;
      building.receiveShadow = true;
      mapGroup.add(building);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.55, depth + 0.5), outerRoofMat);
      roof.position.set(bx, height + 0.25, bz);
      roof.castShadow = true;
      mapGroup.add(roof);
      if (physics) {
        physics.addOBB({ cx: bx, cz: bz, width: width + 0.2, depth: depth + 0.2, minY: -0.2, maxY: height + 1, tag: "builtin", kind: "building" });
      }
      if (lodManager) {
        lodManager.register(building, { hideDist: 340, shadowDist: 95 });
        lodManager.register(roof, { hideDist: 340, shadowDist: 95 });
      }
    }
  }
  const outerRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 220), roadMat);
  outerRoad.rotation.x = -Math.PI / 2;
  outerRoad.rotation.z = Math.PI / 2;
  outerRoad.position.set(270, 0.06, 8);
  outerRoad.receiveShadow = true;
  mapGroup.add(outerRoad);

  // 7. PANTAI & DERMAGA (wooden pier into the 3D ocean for the speedboat!)
  const pier = new THREE.Group();
  pier.position.set(-34, 0, 118);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.45, 32), woodMat);
  deck.position.set(0, 0.9, 6);
  deck.castShadow = true;
  pier.add(deck);
  for (let pz = -6; pz <= 20; pz += 6) {
    for (const px of [-2.5, 2.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 4.5, 8), woodMat);
      post.position.set(px, -0.6, pz);
      pier.add(post);
    }
  }
  const fPier = buildIndonesianFlagPole(flagTex, 6.5);
  fPier.group.position.set(2.5, 1.1, 20);
  pier.add(fPier.group);
  wavingFlags.push(fPier.flag);
  mapGroup.add(pier);
  if (physics) {
    // Walkable wooden pier deck (dermaga) leading cleanly from beach road out to the Speedboat!
    physics.addWalkableDeck({ cx: -34, cz: 124, width: 6.2, depth: 32.4, topY: 1.125, surface: "dermaga", speedMult: 1.0, grip: 0.96, tag: "builtin" });
    physics.addCylinder({ cx: -31.5, cz: 138, radius: 0.2, minY: 0.8, maxY: 7.5, tag: "builtin", kind: "pole" });
  }

  // 8. Trees (Connected trunks in Desa + Palm trees along Pantai!)
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94 });
  const foliageMat = new THREE.MeshStandardMaterial({ map: foliageTex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x3a7d32, roughness: 0.82 });

  const oakSpots = [
    [-22, -16, 1.25], [-44, 14, 1.3], [-64, -14, 1.15], [-84, -40, 1.35],
    [-112, -18, 1.2], [-108, 28, 1.3], [-58, 52, 1.25], [-20, 44, 1.2],
    [-18, -44, 1.25], [-42, -52, 1.3], [-128, 10, 1.35], [-134, -36, 1.3],
    [24, -14, 1.0], [24, 14, 1.0], [116, -24, 1.1], [170, -28, 1.1],
  ];
  oakSpots.forEach(([tx, tz, ts], i) => {
    const t = buildOrganicTree(barkMat, foliageMat, ts, i + 10);
    const ty = getTerrainHeight(tx, tz);
    t.position.set(tx, ty, tz);
    t.rotation.y = (i * 1.9) % (Math.PI * 2);
    mapGroup.add(t);
    if (physics) {
      physics.addCylinder({ cx: tx, cz: tz, radius: 0.46 * ts, minY: ty - 0.5, maxY: ty + 8 * ts, tag: "builtin", kind: "tree" });
    }
    if (lodManager) lodManager.register(t, { hideDist: 205, shadowDist: 70 });
  });

  // Palm trees along the beach shoreline
  for (let px = -120; px <= 120; px += 22) {
    if (Math.abs(px + 34) < 12) continue;
    const sc = 0.9 + (Math.abs(px) % 3) * 0.14;
    const pz = 108 + ((px * 7) % 6);
    const py = getTerrainHeight(px, pz);
    const p = buildPalmTree(barkMat, palmLeafMat, sc);
    p.position.set(px, py, pz);
    mapGroup.add(p);
    if (physics) {
      physics.addCylinder({ cx: px, cz: pz, radius: 0.34 * sc, minY: py - 0.5, maxY: py + 8 * sc, tag: "builtin", kind: "tree" });
    }
    if (lodManager) lodManager.register(p, { hideDist: 210, shadowDist: 70 });
  }

  // Instanced grass tufts in Desa meadow
  const tuftMat = new THREE.MeshStandardMaterial({ map: grassTuftTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
  const tuftGeo = new THREE.PlaneGeometry(0.9, 0.68);
  tuftGeo.translate(0, 0.32, 0);
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, 220);
  let tIdx = 0;
  for (let i = 0; i < 220; i++) {
    const gx = -120 + ((i * 37.3) % 102);
    const gz = -65 + ((i * 53.7) % 150);
    if (Math.abs(gz) < 10 || (gx > -62 && gx < -34 && gz > -40 && gz < -16)) continue;
    dummy.position.set(gx, getTerrainHeight(gx, gz) - 0.04, gz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(0.8 + (i % 5) * 0.12);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(tIdx++, dummy.matrix);
  }
  tuftInst.count = tIdx;
  tuftInst.instanceMatrix.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  mapGroup.add(tuftInst);

  return { waterTex, waterUniforms, shoreFoam, wavingFlags, flagTex, emblemTex };
}
