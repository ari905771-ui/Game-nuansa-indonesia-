import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildMonsterTruck,
  buildCityCar,
  buildMotorcycle,
  buildSpeedboat,
  buildHelicopter,
  buildWeaponMesh,
  buildFallbackHumanoid,
  buildNpc,
  buildPoliceNpc,
  buildMilitaryNpc,
} from "./game/models.js";
import {
  buildFallbackWorld,
  buildSkyDome,
  getTerrainHeight,
  getZoneAt,
  getZoneLabel,
  WATER_LEVEL,
  WEATHER_PRESETS,
} from "./game/world.js";
import { createCharacterRig, normalizeMapModel, applyAnimeShader } from "./game/rig.js";
import { createAudioEngine } from "./game/audio.js";
import {
  saveGlbAsset,
  loadGlbAsset,
  getGlbMeta,
  deleteGlbAsset,
  loadAllSaves,
  writeSaveSlot,
  readSaveSlot,
  deleteSaveSlot,
  saveSettings,
  loadSettings,
  formatSaveDate,
  formatBytes,
} from "./game/storage.js";
import {
  DEFAULT_MANIFEST,
  loadManifest,
  findFirstExistingUrl,
  loadModelAssetFromUrl,
  loadModelAssetFromBlob,
  normalizePropModel,
  applyCustomWorldTextures,
} from "./game/archive.js";
import { createPhysicsWorld, createFixedStepper } from "./game/physics.js";
import { optimizeModelForMobile, createDistanceLodManager, isMobileGpu } from "./game/optimize.js";

// Bundled GTA-style Indonesian artworks for Menu, Load & Loading screens (zero 404s!)
import artDesa from "./assets/images/menu_desa_artwork_1798647515842.jpg";
import artJakarta from "./assets/images/menu_jakarta_artwork_1798647516521.jpg";
import artPantai from "./assets/images/menu_pantai_artwork_1798647515764.jpg";

const ARTWORKS = [artDesa, artJakarta, artPantai];
const LOADING_HINTS = [
  "Seberangi Jembatan Desa untuk menuju Kota Jakarta lengkap dengan Monas & Bundaran HI.",
  "Polisi (POLRI) & Tentara (TNI) tetap tenang sampai kamu memulai misi atau membuat onar.",
  "Pergi ke Pantai selatan untuk menaiki Speedboat di laut 3D, atau ke Helipad Jakarta untuk menerbangkan Helikopter!",
  "Sekali upload carter.glb atau map.glb, file otomatis tersimpan permanen di perangkatmu.",
  "Tekan tombol Pause untuk menyimpan manual ke Slot 1, mengatur skala GLB, atau memulai misi aksi.",
];

// Inject artwork sources cleanly
document.querySelectorAll("img.art-slide[data-art]").forEach((img) => {
  const idx = Number(img.dataset.art) % ARTWORKS.length;
  img.src = ARTWORKS[idx];
});

// Detect software WebGL strictly for rendering cost (never alter scene content or UI)
const isSoftwareGl = (() => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

// Audio engine (Web Audio procedural SFX + ambient Desa/Jakarta/Pantai + Loading screen groove!)
const savedPrefs = loadSettings();
const audio = createAudioEngine();
if (savedPrefs.soundEnabled === false) audio.setEnabled(false);

const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.12, 720);

const isMobile = isMobileGpu();
const renderer = new THREE.WebGLRenderer({
  antialias: !isSoftwareGl && !isMobile,
  powerPreference: "high-performance",
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = WEATHER_PRESETS[0].exposure;
container.appendChild(renderer.domElement);

const maxAniso = isSoftwareGl ? 1 : Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

// PBR Studio Environment Map for crisp metal/glass/water reflections
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
pmremGenerator.dispose();

// Atmospheric sky dome
const sky = buildSkyDome();
scene.add(sky.dome);

// Balanced lighting
const hemi = new THREE.HemisphereLight(
  WEATHER_PRESETS[0].hemiSky,
  WEATHER_PRESETS[0].hemiGround,
  WEATHER_PRESETS[0].hemiIntensity
);
scene.add(hemi);

const sun = new THREE.DirectionalLight(WEATHER_PRESETS[0].sunColor, WEATHER_PRESETS[0].sunIntensity);
sun.position.set(...WEATHER_PRESETS[0].sunPos);
sun.castShadow = !isSoftwareGl;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 220;
sun.shadow.camera.left = -70;
sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70;
sun.shadow.camera.bottom = -70;
sun.shadow.bias = -0.00045;
sun.shadow.normalBias = 0.03;
scene.add(sun);
scene.add(sun.target);

scene.fog = new THREE.Fog(
  WEATHER_PRESETS[0].fogColor,
  WEATHER_PRESETS[0].fogNear,
  WEATHER_PRESETS[0].fogFar
);

function applyWeather(index) {
  const w = WEATHER_PRESETS[index];
  sky.material.uniforms.topColor.value.setHex(w.skyTop);
  sky.material.uniforms.horizonColor.value.setHex(w.skyHorizon);
  sky.material.uniforms.bottomColor.value.setHex(w.skyBottom);
  sky.material.uniforms.sunColor.value.setHex(w.sunColor);
  sky.material.uniforms.sunDir.value.set(...w.sunPos).normalize();
  scene.fog.color.setHex(w.fogColor);
  scene.fog.near = w.fogNear;
  scene.fog.far = w.fogFar;
  sun.color.setHex(w.sunColor);
  sun.intensity = w.sunIntensity;
  sun.position.set(...w.sunPos);
  hemi.color.setHex(w.hemiSky);
  hemi.groundColor.setHex(w.hemiGround);
  hemi.intensity = w.hemiIntensity;
  renderer.toneMappingExposure = w.exposure;

  const btn = document.getElementById("btn-weather");
  if (btn) btn.textContent = "Cuaca: " + w.name;
}

// World, actor, NPC, and vehicle groups
const loader = new GLTFLoader();
const mapGroup = new THREE.Group();
const player = new THREE.Group();
const npcGroup = new THREE.Group();
const vehicleGroup = new THREE.Group();
scene.add(mapGroup, vehicleGroup, player, npcGroup);

// Physics (spatial-hash OBB/cylinder shape colliders + walkable decks) & Android LOD manager
const physics = createPhysicsWorld(18);
const lodManager = createDistanceLodManager();
const fixedStepper = createFixedStepper(1 / 60, 3);

let worldRefs = buildFallbackWorld(mapGroup, maxAniso, physics, lodManager);
let usingCustomMap = false;
const worldAssetGroup = new THREE.Group();
worldAssetGroup.name = "BundledIndonesianWorldAssets";
let worldAssetLoadToken = 0;
let customMapBaseScale = 1;
let customMapModel = null;
let carterScaleMult = Number(savedPrefs.carterScaleMult) || 1.0;
let mapScaleMult = Number(savedPrefs.mapScaleMult) || 1.0;
let gameManifest = DEFAULT_MANIFEST;
let activeMapId = "desa_jakarta";

// Cached ground raycaster for uploaded map.glb
const _raycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3(0, -1, 0);
const _normalMat = new THREE.Matrix3();
const _hitNormal = new THREE.Vector3();
const _groundCache = new Map();

function isUpwardFace(hit) {
  if (!hit.face) return true;
  _normalMat.getNormalMatrix(hit.object.matrixWorld);
  _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMat).normalize();
  return _hitNormal.y > 0.62;
}

// Finds the lowest walkable street-level horizontal surface (never skyscraper roofs!)
function findStreetY(x, z) {
  if (!usingCustomMap) return getTerrainHeight(x, z);
  _rayOrigin.set(x, 180, z);
  _raycaster.set(_rayOrigin, _rayDir);
  _raycaster.far = 260;
  const hits = _raycaster.intersectObject(mapGroup, true);
  let lowest = null;
  for (let i = 0; i < hits.length; i++) {
    if (!isUpwardFace(hits[i])) continue;
    const py = hits[i].point.y;
    if (py > -3 && py < 12 && (lowest === null || py < lowest)) {
      lowest = py;
    }
  }
  if (lowest !== null) return lowest;
  for (let i = hits.length - 1; i >= 0; i--) {
    if (isUpwardFace(hits[i])) return hits[i].point.y;
  }
  return 0;
}

function getGroundY(x, z, refY = 0) {
  if (!usingCustomMap) return getTerrainHeight(x, z);
  const key = `${Math.round(x * 1.5)}_${Math.round(z * 1.5)}_${Math.round(refY * 0.5)}`;
  if (_groundCache.has(key)) return _groundCache.get(key);

  // Cast from slightly above current actor height so building roofs/overhangs NEVER yank Carter skyward!
  _rayOrigin.set(x, refY + 4.2, z);
  _raycaster.set(_rayOrigin, _rayDir);
  _raycaster.far = 24;
  const hits = _raycaster.intersectObject(mapGroup, true);
  let result = refY;
  let bestDiff = Infinity;
  for (let i = 0; i < hits.length; i++) {
    if (!isUpwardFace(hits[i])) continue;
    const py = hits[i].point.y;
    const diff = Math.abs(py - refY);
    if (py <= refY + 2.4 && diff < bestDiff) {
      bestDiff = diff;
      result = py;
    }
  }
  if (bestDiff === Infinity) result = refY;
  if (_groundCache.size > 4000) _groundCache.clear();
  _groundCache.set(key, result);
  return result;
}


function getSurface(x, z, refY = 0) {
  const base = getGroundY(x, z, refY);
  return physics.getSurfaceInfo(x, z, refY, base, WATER_LEVEL, usingCustomMap);
}

// Carefully aligned, non-overlapping bundled GLB props (relative paths for GitHub Pages & Android APK!)
const DEFAULT_WORLD_PROP_SPECS = [
  { file: "barco_pesca.glb", x: -0.8, z: 52, size: 5.2, water: true, rotY: Math.PI / 2, collider: "none" },
  { file: "canoa.glb", x: -130, z: 6, size: 4.2, water: true, rotY: 0.45, collider: "none" },
  { file: "trapiche.glb", x: -13.2, z: 62, size: 7.8, rotY: Math.PI / 2, collider: "walkable", deckTopY: 0.55 },
  { file: "boia_rio.glb", x: 3.4, z: -48, size: 1.6, water: true, collider: "none" },
  { file: "capivara.glb", x: -118, z: -22, size: 1.85, rotY: 0.8, collider: "none" },
  { file: "garca.glb", x: -138, z: -46, size: 1.85, rotY: -0.4, collider: "none" },
  { file: "casa_simples.glb", x: -174, z: -43, size: 10, rotY: 0, collider: "building" },
  { file: "casa_madeira_sul.glb", x: -164, z: 24, size: 11, rotY: Math.PI * 0.5, collider: "building" },
  { file: "sede_sitio.glb", x: -194, z: -10, size: 13, rotY: Math.PI * 0.5, collider: "building" },
  { file: "loja_sederhana.glb", x: -104, z: -62, size: 8.5, rotY: 0, collider: "building" },
  { file: "buriti.glb", x: -147, z: -60, size: 7.5, collider: "tree" },
  { file: "buriti.glb", x: -126, z: 48, size: 7.5, collider: "tree" },
  { file: "pedras.glb", x: -127, z: -12, size: 4.0, collider: "rock" },
  { file: "arbustos.glb", x: -119, z: 60, size: 3.6, collider: "none" },
  { file: "horta.glb", x: -94, z: 54, size: 5.4, collider: "none" },
  { file: "margem_reta.glb", x: -125, z: -32, size: 5.2, rotY: Math.PI / 2, yOffset: -0.1, collider: "none" },
  { file: "margem_canto.glb", x: -140, z: -10, size: 5.2, rotY: 0.5, yOffset: -0.1, collider: "none" },
  { file: "areia.glb", x: -17, z: 108, size: 9.2, yOffset: -0.06, collider: "none" },
  { file: "vehicles/carro.glb", x: 315, z: -82, size: 4.5, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/taxi.glb", x: 315, z: -58, size: 4.5, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/carro_eletrico.glb", x: 315, z: -34, size: 4.5, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/ambulancia.glb", x: 315, z: -10, size: 4.8, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/onibus.glb", x: 315, z: 16, size: 6.8, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/caminhao.glb", x: 315, z: 42, size: 6.0, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/caminhao_bombeiros.glb", x: 315, z: 68, size: 6.2, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/caminhao_lixo.glb", x: 315, z: 94, size: 5.8, rotY: -Math.PI / 2, collider: "vehicle" },
  { file: "vehicles/caminhao_pipa.glb", x: 288, z: 104, size: 6.0, rotY: 0, collider: "vehicle" },
  { file: "vehicles/bicicleta.glb", x: -96.5, z: -59, size: 2.1, rotY: 0.4, collider: "vehicle" },
];

const worldAssetCache = new Map();
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();
const _tmpCenter = new THREE.Vector3();

async function loadBundledWorldAssets() {
  const token = ++worldAssetLoadToken;
  worldAssetGroup.clear();
  physics.clear("worldAsset");
  if (usingCustomMap) return;
  if (worldAssetGroup.parent !== mapGroup) mapGroup.add(worldAssetGroup);

  const specs = Array.isArray(gameManifest?.worldProps) && gameManifest.worldProps.length
    ? gameManifest.worldProps
    : DEFAULT_WORLD_PROP_SPECS;

  // Batched loading (4 concurrent GLBs) to keep Android WebView memory spikes low!
  const batchSize = isMobile ? 3 : 5;
  for (let i = 0; i < specs.length; i += batchSize) {
    if (token !== worldAssetLoadToken || usingCustomMap) return;
    const chunk = specs.slice(i, i + batchSize);
    await Promise.all(chunk.map(async (spec) => {
      try {
        const cleanFile = String(spec.file || "").replace(/^\.?\//, "");
        const url = cleanFile.startsWith("models/") ? `./${cleanFile}` : `./models/world/${cleanFile}`;
        if (!worldAssetCache.has(url)) {
          worldAssetCache.set(url, loader.loadAsync(url).then((gltf) => {
            optimizeModelForMobile(gltf.scene, { maxAniso, isSoftwareGl });
            return gltf.scene;
          }));
        }
        const base = await worldAssetCache.get(url);
        if (token !== worldAssetLoadToken || usingCustomMap) return;

        const prop = normalizePropModel(base.clone(true), spec.size || 4.0);
        const groundY = spec.water ? WATER_LEVEL + 0.08 : getTerrainHeight(spec.x, spec.z);
        prop.position.set(spec.x, groundY + (spec.yOffset || 0), spec.z);
        prop.rotation.y = spec.rotY || 0;
        applyAnimeShader(prop);
        optimizeModelForMobile(prop, {
          maxAniso,
          isSoftwareGl,
          castShadow: spec.collider !== "none",
          receiveShadow: true,
        });
        worldAssetGroup.add(prop);

        // Register exact shape-following colliders or walkable deck!
        const cType = spec.collider || (spec.solid ? "building" : "none");
        if (cType === "walkable") {
          prop.updateMatrixWorld(true);
          _tmpBox.setFromObject(prop);
          _tmpBox.getSize(_tmpSize);
          _tmpBox.getCenter(_tmpCenter);
          physics.addWalkableDeck({
            cx: _tmpCenter.x,
            cz: _tmpCenter.z,
            width: _tmpSize.x,
            depth: _tmpSize.z,
            rotY: spec.rotY || 0,
            topY: _tmpBox.min.y + (spec.deckTopY || Math.min(0.65, _tmpSize.y * 0.45)),
            surface: "dermaga",
            speedMult: 1.0,
            grip: 0.96,
            tag: "worldAsset",
          });
        } else if (cType === "building" || cType === "tree" || cType === "rock" || cType === "vehicle") {
          physics.addCollidersFromObject(prop, {
            tag: "worldAsset",
            mode: cType === "tree" ? "tree" : cType === "vehicle" ? "vehicle" : "prop",
            kind: cType,
            rotY: spec.rotY || 0,
          });
        }

        lodManager.register(prop, {
          hideDist: cType === "building" ? 260 : cType === "vehicle" ? 210 : 175,
          shadowDist: isMobile ? 55 : 85,
        });
      } catch (err) {
        console.warn(`World GLB gagal dimuat: ${spec.file}`, err);
      }
    }));
  }
  if (token === worldAssetLoadToken) {
    worldAssetGroup.visible = !usingCustomMap;
    lodManager.update(camera.position, 0, true);
  }
}

void loadBundledWorldAssets();

// Weapons (zero TDZ: game state declared before rig & HUD setup!)
const WEAPONS = [
  { key: "rifle", label: "Senapan serbu", range: 38, damage: 2, cooldown: 0.14, usesAmmo: true },
  { key: "pistol", label: "Pistol", range: 28, damage: 1, cooldown: 0.28, usesAmmo: true },
  { key: "knife", label: "Pisau", range: 3.4, damage: 2, cooldown: 0.42, usesAmmo: false },
];

// Default spawn in Desa Sukamaju overlooking Masjid, Road, Monster Truck, Motorcycle & Bridge to Jakarta!
const SPAWN_X = -34;
const SPAWN_Z = 10;

// Game state (strictly peaceful open world at start: wanted = 0, ZERO coins!)
let inGameplay = false;
let money = 50;
let health = 100;
let wanted = 0;
let missionActive = false;
let missionTargetsLeft = 0;
let ammoMag = 200;
let ammoReserve = 50;
let attackCooldown = 0;
let activeVehicle = null;
let vehicleSpeed = 0;
let vehicleSteer = 0;
let heliVertSpeed = 0;
let paused = false;
let weatherIdx = 0;
let currentZone = "desa";
let weaponIdx = 0;
let activeWeaponMesh = null;
let muzzleFlashTimer = 0;
let autoSaveTimer = 0;
let wantedCooldownTimer = 0;
let heliUpHeld = false;
let heliDownHeld = false;

// 24-hour Indonesia clock (WIB) & Azan schedule (12:00 Dzuhur, 15:00 Ashar, 18:00 Maghrib, 19:00 Isya)
let MOSQUE_POS = { x: -48, z: -28 };
let AZAN_SCHEDULE = {
  12: { label: "Dzuhur", weatherIdx: 0 },
  15: { label: "Ashar", weatherIdx: 0 },
  18: { label: "Maghrib", weatherIdx: 1 },
  19: { label: "Isya", weatherIdx: 2 },
};
let gameMinutes = 11 * 60 + 55; // Start at 11:55 WIB so Dzuhur plays naturally soon after start
let clockDisplayMin = -1;
let lastAzanKey = "";
let lastRealAzanKey = "";
let realClockCheckTimer = 0;

function formatGameClock(mins) {
  const mTotal = ((Math.floor(mins) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(mTotal / 60)).padStart(2, "0");
  const mm = String(mTotal % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function updateClockHud(force = false) {
  const wholeMin = Math.floor(gameMinutes) % 1440;
  if (!force && wholeMin === clockDisplayMin) return;
  clockDisplayMin = wholeMin;
  const clockEl = document.getElementById("game-clock");
  if (clockEl) clockEl.textContent = formatGameClock(wholeMin);
}

function triggerAzan(label, timeStr, weatherTarget) {
  if (gameManifest?.azan?.enabled === false) return;
  if (!usingCustomMap && typeof weatherTarget === "number" && weatherIdx !== weatherTarget) {
    weatherIdx = weatherTarget % WEATHER_PRESETS.length;
    applyWeather(weatherIdx);
  }
  audio.playAzan(0.95);
  toast(`Waktu ${label} (${timeStr} WIB) — Azan berkumandang dari Masjid Al-Ikhlas`);
}

player.position.set(SPAWN_X, getGroundY(SPAWN_X, SPAWN_Z, 0), SPAWN_Z);
player.rotation.y = Math.PI * 0.52;

// Full Indonesian Open-World Vehicle Fleet (all enterable/stealable!)
const vehicles = [];
function registerVehicle(def) {
  const { id, type, label, x, z, rotY, obj, owned = false, isBoat = false, isHeli = false } = def;
  const startY = isBoat ? WATER_LEVEL + 0.35 : getGroundY(x, z, 2);
  obj.group.position.set(x, startY, z);
  obj.group.rotation.y = rotY;
  vehicleGroup.add(obj.group);
  const entry = {
    id,
    type,
    label,
    obj,
    group: obj.group,
    home: new THREE.Vector3(x, startY, z),
    homeRotY: rotY,
    owned,
    isBoat,
    isHeli,
    maxSpeed: type === "motorcycle" ? 27 : type === "helicopter" ? 28 : type === "boat" ? 22 : type === "truck" ? 21 : 24,
  };
  vehicles.push(entry);
  return entry;
}

registerVehicle({ id: "drake", type: "truck", label: "Monster Truck DRAKE", x: -42, z: 7.5, rotY: 1.45, obj: buildMonsterTruck(maxAniso), owned: true });
registerVehicle({ id: "motor_desa", type: "motorcycle", label: "Motor Sport Desa", x: -27, z: 7.5, rotY: 1.55, obj: buildMotorcycle(0xdc2626), owned: false });
registerVehicle({ id: "taxi_jkt", type: "car", label: "Taksi Jakarta", x: 42, z: -7.5, rotY: -Math.PI / 2, obj: buildCityCar({ isTaxi: true }), owned: false });
registerVehicle({ id: "sedan_jkt", type: "car", label: "Mobil Kota", x: 112, z: -8, rotY: Math.PI / 2, obj: buildCityCar({ colorHex: 0x2563eb }), owned: false });
registerVehicle({ id: "motor_jkt", type: "motorcycle", label: "Motor Balap Jakarta", x: 82, z: -16, rotY: 0.4, obj: buildMotorcycle(0x16a34a), owned: false });
registerVehicle({ id: "motor_scooter", type: "motorcycle", label: "Skuter Kampung", x: -130, z: 7.2, rotY: 1.55, obj: buildMotorcycle(0xf59e0b, "scooter"), owned: false });
registerVehicle({ id: "motor_trail", type: "motorcycle", label: "Motor Trail Sawah", x: -150, z: -7.2, rotY: 1.55, obj: buildMotorcycle(0x16a34a, "dirt"), owned: false });
registerVehicle({ id: "police_jkt", type: "police", label: "Mobil Patroli POLRI", x: 68, z: 12, rotY: Math.PI / 2, obj: buildCityCar({ isPolice: true }), owned: false });
registerVehicle({ id: "boat_pantai", type: "boat", label: "Speedboat Pantai", x: -34, z: 132, rotY: Math.PI, obj: buildSpeedboat(maxAniso), owned: false, isBoat: true });
registerVehicle({ id: "heli_jkt", type: "helicopter", label: "Helikopter Indonesia", x: 122, z: 36, rotY: -Math.PI / 2, obj: buildHelicopter(maxAniso), owned: false, isHeli: true });

// Player Rig
let playerRig = null;
function attachFallbackPlayer() {
  player.clear();
  const built = buildFallbackHumanoid();
  built.root.userData.bones = built.bones;
  playerRig = createCharacterRig(built.root, [], 1.78, false);
  playerRig.setScaleMultiplier(carterScaleMult);
  applyAnimeShader(playerRig.modelRoot);
  player.add(playerRig.wrapper);
  equipWeaponMesh();
}

function equipWeaponMesh() {
  if (!playerRig) return;
  if (activeWeaponMesh && activeWeaponMesh.parent) {
    activeWeaponMesh.parent.remove(activeWeaponMesh);
  }
  activeWeaponMesh = buildWeaponMesh(WEAPONS[weaponIdx].key);
  playerRig.weaponAnchor.add(activeWeaponMesh);
  updateWeaponHud();
}

attachFallbackPlayer();

// NPCs: Warga Desa, Warga Kota, Polisi (POLRI), & Tentara (TNI) — 100% PEACEFUL until provoked or mission started!
const npcs = [];
const npcSpecs = [
  { role: "villager", x: -50, z: -14, color: 0x16a34a, hp: 3 },
  { role: "villager", x: -40, z: 22, color: 0xd97706, hp: 3 },
  { role: "villager", x: -72, z: -10, color: 0x0284c7, hp: 3 },
  { role: "citizen", x: 48, z: -12, color: 0x7c3aed, hp: 3 },
  { role: "citizen", x: 74, z: -12, color: 0xec4899, hp: 3 },
  { role: "citizen", x: 102, z: 12, color: 0x0d9488, hp: 3 },
  { role: "police", x: 64, z: 17, hp: 5 },
  { role: "police", x: 86, z: 10, hp: 5 },
  { role: "military", x: -16, z: 9, hp: 7 },
  { role: "military", x: 136, z: -36, hp: 7 },
];

// Random civilian population across the larger Indonesian village and city.
const npcShirtPalette = [0x0f766e, 0x2563eb, 0xdc6b20, 0x9333ea, 0x15803d, 0xbe123c, 0x475569, 0x0891b2];
for (let i = 0; i < 18; i++) {
  const inCity = i % 2 === 0;
  const x = inCity ? 42 + ((i * 29) % 205) : -48 - ((i * 17) % 150);
  const z = -68 + ((i * 31) % 137);
  npcSpecs.push({ role: inCity ? "citizen" : "villager", x, z, color: npcShirtPalette[i % npcShirtPalette.length], hp: 3 });
}

for (let i = 0; i < npcSpecs.length; i++) {
  const s = npcSpecs[i];
  const mesh =
    s.role === "police"
      ? buildPoliceNpc()
      : s.role === "military"
      ? buildMilitaryNpc(maxAniso)
      : buildNpc(s.color);
  applyAnimeShader(mesh);
  const ny = getGroundY(s.x, s.z, 0);
  const safeNpc = physics.resolveCircle(s.x, s.z, ny, 0.52, 1.75);
  mesh.position.set(safeNpc.x, getGroundY(safeNpc.x, safeNpc.z, ny), safeNpc.z);
  mesh.userData = {
    role: s.role,
    home: new THREE.Vector3(safeNpc.x, mesh.position.y, safeNpc.z),
    phase: i * 1.4,
    animTime: i * 0.73,
    hp: s.hp,
    maxHp: s.hp,
    shootTimer: 1.5 + Math.random() * 1.5,
  };
  npcGroup.add(mesh);
  npcs.push(mesh);
}

// Tracers (player + enemy)
const tracerGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
tracerGeo.rotateX(Math.PI / 2);
const tracer = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.9 }));
tracer.visible = false;
scene.add(tracer);
let tracerTimer = 0;

const enemyTracer = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.9 }));
enemyTracer.visible = false;
scene.add(enemyTracer);
let enemyTracerTimer = 0;

// Camera & Input state
let yaw = -Math.PI * 0.45;
let pitch = 0.09;
let zoom = 5.4;
let aiming = false;
let sprinting = false;
let velY = 0;
let grounded = true;
let joyX = 0;
let joyY = 0;
const keys = {};

function regroundAllEntities() {
  const py = findStreetY(player.position.x, player.position.z);
  player.position.y = py;

  if (usingCustomMap) {
    // Spread vehicles & NPCs spaciously along the street so nothing bunches around Carter or spawns on roofs!
    const customVehOffsets = [
      [-6.5, -12], [6.5, -18], [-7.5, -32], [7.5, -42],
      [-6, -54], [6.5, -64], [0, -82], [0, -104],
    ];
    vehicles.forEach((v, idx) => {
      const [ox, oz] = customVehOffsets[idx % customVehOffsets.length];
      const vx = player.position.x + ox;
      const vz = player.position.z + oz;
      v.group.position.set(vx, findStreetY(vx, vz), vz);
    });
    npcs.forEach((npc, i) => {
      const s = npcSpecs[i];
      const isLaw = s.role === "police" || s.role === "military";
      const dist = isLaw ? 42 + (i % 3) * 14 : 18 + (i % 4) * 10;
      const ang = (i / npcs.length) * Math.PI * 2;
      const nx = player.position.x + Math.sin(ang) * (isLaw ? 14 : 8);
      const nz = player.position.z - dist;
      const ny = findStreetY(nx, nz);
      npc.position.set(nx, ny, nz);
      npc.userData.home.set(nx, ny, nz);
    });
    return;
  }

  for (const v of vehicles) {
    if (v.isBoat) {
      v.group.position.set(v.home.x, WATER_LEVEL + 0.35, v.home.z);
    } else {
      v.group.position.set(v.home.x, getTerrainHeight(v.home.x, v.home.z), v.home.z);
    }
  }
  for (let i = 0; i < npcs.length; i++) {
    const s = npcSpecs[i];
    const ny = getTerrainHeight(s.x, s.z);
    npcs[i].position.set(s.x, ny, s.z);
    npcs[i].userData.home.set(s.x, ny, s.z);
  }
}

// Toast & Save indicator helpers
let toastTimer = 0;
function toast(msg) {
  const el = document.getElementById("status-toast");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.style.display = "none"), 2600);
}

let saveIndTimer = 0;
function flashSavedIndicator(text = "● Auto-Saved") {
  const el = document.getElementById("save-indicator");
  if (!el) return;
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(saveIndTimer);
  saveIndTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

// HUD updates
function updateWeaponHud() {
  const w = WEAPONS[weaponIdx];
  const ammoEl = document.getElementById("ammo-mag");
  const resEl = document.getElementById("ammo-reserve");
  const nameEl = document.getElementById("weapon-name");
  if (ammoEl) ammoEl.textContent = w.usesAmmo ? String(ammoMag) : "∞";
  if (resEl) resEl.textContent = w.usesAmmo ? String(ammoReserve) : "";
  if (nameEl) nameEl.textContent = w.label;
  document.querySelectorAll(".weapon-slot").forEach((el, idx) => {
    el.classList.toggle("active", idx === weaponIdx);
  });
}

function updateStatsHud() {
  const cashEl = document.getElementById("cash");
  if (cashEl) cashEl.textContent = "$" + money;
  const hpEl = document.getElementById("health-text");
  const hpBar = document.getElementById("hp-bar");
  const clampedHp = Math.max(0, Math.round(health));
  if (hpEl) hpEl.textContent = String(clampedHp);
  if (hpBar) {
    hpBar.style.width = `${clampedHp}%`;
    hpBar.style.background = clampedHp > 50 ? "#4ade80" : clampedHp > 25 ? "#facc15" : "#ef4444";
  }
  const zoneEl = document.getElementById("zone-name");
  if (zoneEl) {
    const customLabel = gameManifest?.zones?.[currentZone]?.label;
    zoneEl.textContent = usingCustomMap ? "MAP CUSTOM GLB/FBX" : (customLabel || getZoneLabel(currentZone));
  }
  updateClockHud(true);
  document.querySelectorAll(".wanted-star").forEach((el, idx) => {
    el.classList.toggle("active", idx < wanted);
  });
}

function updateAudioButtons() {
  const on = audio.isEnabled();
  const label = on ? "♪ Musik: ON" : "♪ Musik: OFF";
  const m1 = document.getElementById("btn-menu-music");
  if (m1) {
    m1.textContent = label;
    m1.classList.toggle("active", on);
  }
  const m2 = document.getElementById("loading-music-btn");
  if (m2) m2.textContent = label;
  const sBtn = document.getElementById("btn-sound");
  if (sBtn) sBtn.textContent = on ? "Suara: ON" : "Suara: OFF";
}

updateWeaponHud();
updateStatsHud();
updateAudioButtons();

// Save / Auto-Save Snapshot
function captureSaveData(label = "Auto-Save") {
  const actor = activeVehicle ? activeVehicle.group : player;
  return {
    name: label,
    x: Number(actor.position.x.toFixed(2)),
    y: Number(actor.position.y.toFixed(2)),
    z: Number(actor.position.z.toFixed(2)),
    rotY: Number(actor.rotation.y.toFixed(3)),
    yaw: Number(yaw.toFixed(3)),
    pitch: Number(pitch.toFixed(3)),
    zone: usingCustomMap ? "Map Custom GLB" : getZoneLabel(getZoneAt(actor.position.x, actor.position.z)),
    money,
    health: Math.round(health),
    weaponIdx,
    ammoMag,
    ammoReserve,
    weatherIdx,
    carterScaleMult,
    mapScaleMult,
    gameMinutes: Math.floor(gameMinutes) % 1440,
  };
}

function performAutoSave(slotId = "auto", label = "Auto-Save", quiet = true) {
  writeSaveSlot(slotId, captureSaveData(label));
  refreshSaveBadges();
  if (inGameplay) flashSavedIndicator(slotId === "auto" ? "● Auto-Saved" : "● Tersimpan!");
  if (!quiet) toast(`Game disimpan (${label})`);
}

function applySaveData(save) {
  if (!save) return;
  activeVehicle = null;
  player.visible = true;
  vehicleSpeed = 0;
  heliVertSpeed = 0;
  wanted = 0;
  missionActive = false;

  const saveMatchesDesaDefault = typeof save.x === "number" && Math.abs(save.x - SPAWN_X) < 3 && Math.abs((save.z ?? 0) - SPAWN_Z) < 3;
  const sx = usingCustomMap && saveMatchesDesaDefault ? 0 : (typeof save.x === "number" ? save.x : (usingCustomMap ? 0 : SPAWN_X));
  const sz = usingCustomMap && saveMatchesDesaDefault ? 0 : (typeof save.z === "number" ? save.z : (usingCustomMap ? 0 : SPAWN_Z));
  const sy = usingCustomMap ? findStreetY(sx, sz) : getTerrainHeight(sx, sz);
  player.position.set(sx, sy, sz);
  player.rotation.y = save.rotY ?? (usingCustomMap ? Math.PI : Math.PI * 0.52);
  yaw = save.yaw ?? (usingCustomMap ? 0.0 : -Math.PI * 0.45);
  pitch = THREE.MathUtils.clamp(save.pitch ?? 0.08, -0.1, 0.42);
  zoom = 5.4;
  money = typeof save.money === "number" ? save.money : 50;
  health = typeof save.health === "number" ? Math.max(40, save.health) : 100;
  weaponIdx = typeof save.weaponIdx === "number" ? Math.min(WEAPONS.length - 1, Math.max(0, save.weaponIdx)) : 0;
  ammoMag = typeof save.ammoMag === "number" ? save.ammoMag : 200;
  ammoReserve = typeof save.ammoReserve === "number" ? save.ammoReserve : 50;
  weatherIdx = typeof save.weatherIdx === "number" ? save.weatherIdx % WEATHER_PRESETS.length : 0;
  carterScaleMult = typeof save.carterScaleMult === "number" ? save.carterScaleMult : 1.0;
  mapScaleMult = typeof save.mapScaleMult === "number" ? save.mapScaleMult : 1.0;
  if (typeof save.gameMinutes === "number" && Number.isFinite(save.gameMinutes)) {
    gameMinutes = ((save.gameMinutes % 1440) + 1440) % 1440;
    clockDisplayMin = -1;
  }

  if (playerRig) playerRig.setScaleMultiplier(carterScaleMult);
  if (usingCustomMap && customMapModel) {
    customMapModel.scale.setScalar(customMapBaseScale * mapScaleMult);
    _groundCache.clear();
  }
  const cSlider = document.getElementById("carter-scale");
  const cVal = document.getElementById("carter-scale-val");
  if (cSlider) cSlider.value = String(carterScaleMult);
  if (cVal) cVal.textContent = `${carterScaleMult.toFixed(2)}x`;
  const mSlider = document.getElementById("map-scale");
  const mVal = document.getElementById("map-scale-val");
  if (mSlider) mSlider.value = String(mapScaleMult);
  if (mVal) mVal.textContent = `${mapScaleMult.toFixed(2)}x`;

  applyWeather(weatherIdx);
  equipWeaponMesh();
  updateStatsHud();
}

// Persistent GLB loading (IndexedDB -> ./carter.glb / ./map.glb fallback -> default)
async function refreshGlbChips() {
  const cMeta = await getGlbMeta("carter");
  const mMeta = await getGlbMeta("map");
  const cChip = document.getElementById("saved-carter-chip");
  const cReset = document.getElementById("btn-reset-carter");
  if (cChip) cChip.style.display = cMeta ? "inline-block" : "none";
  if (cReset) cReset.classList.toggle("visible", Boolean(cMeta));

  const mChip = document.getElementById("saved-map-chip");
  const mReset = document.getElementById("btn-reset-map");
  if (mChip) mChip.style.display = mMeta ? "inline-block" : "none";
  if (mReset) mReset.classList.toggle("visible", Boolean(mMeta));

  const summary = document.getElementById("load-glb-summary");
  if (summary) {
    const parts = [];
    parts.push(cMeta ? `Carter: ${cMeta.name} (${formatBytes(cMeta.size)})` : "Carter: Default");
    parts.push(mMeta ? `Map: ${mMeta.name} (${formatBytes(mMeta.size)})` : "Map: Desa & Jakarta");
    summary.textContent = parts.join(" • ");
  }
}

function applyLoadedCarter(gltf, label) {
  player.clear();
  optimizeModelForMobile(gltf.scene, { maxAniso, isSoftwareGl });
  playerRig = createCharacterRig(gltf.scene, gltf.animations || [], 1.78, true);
  playerRig.setScaleMultiplier(carterScaleMult);
  applyAnimeShader(playerRig.modelRoot);
  player.add(playerRig.wrapper);
  equipWeaponMesh();
  if (inGameplay) {
    toast(playerRig.tPoseFixed ? `${label} aktif (T-pose & senjata diperbaiki)` : `${label} aktif`);
  }
}

function applyLoadedMap(gltf, label, targetSize = 420, spawn = null) {
  worldAssetLoadToken++;
  physics.clear();
  lodManager.clear();
  mapGroup.clear();
  optimizeModelForMobile(gltf.scene, { maxAniso, isSoftwareGl, receiveShadow: true, castShadow: !isMobile });
  const res = normalizeMapModel(gltf, targetSize);
  customMapBaseScale = res.baseScale;
  customMapModel = res.model;
  customMapModel.scale.setScalar(customMapBaseScale * mapScaleMult);
  mapGroup.add(res.model);
  // Extract shape-following solid wall/building colliders from the imported custom map!
  physics.addCollidersFromObject(res.model, { tag: "customMap", mode: "customMap", kind: "building" });
  worldRefs = { waterTex: null, wavingFlags: [] };
  usingCustomMap = true;
  _groundCache.clear();
  player.position.set(spawn?.x ?? 0, 0, spawn?.z ?? 0);
  if (typeof spawn?.rotY === "number") player.rotation.y = spawn.rotY;
  regroundAllEntities();
  if (inGameplay) toast(`${label} aktif & tersimpan (${physics.getColliderCount()} collider)`);
}

function populateMapSelectors() {
  const maps = gameManifest?.maps || DEFAULT_MANIFEST.maps;
  const ids = ["load-map-selector", "pause-map-selector"];
  for (const elId of ids) {
    const sel = document.getElementById(elId);
    if (!sel) continue;
    sel.innerHTML = "";
    for (const m of maps) {
      if (m.enabled === false) continue;
      const opt = document.createElement("option");
      opt.value = m.id;
      opt.textContent = m.name || m.id;
      opt.selected = m.id === activeMapId;
      sel.appendChild(opt);
    }
    sel.onchange = () => switchArchiveMap(sel.value);
  }
}

async function switchArchiveMap(mapId) {
  const maps = gameManifest?.maps || DEFAULT_MANIFEST.maps;
  const entry = maps.find((m) => m.id === mapId);
  if (!entry) return;
  activeMapId = entry.id;
  populateMapSelectors();

  if (entry.type === "builtin") {
    usingCustomMap = false;
    customMapModel = null;
    lodManager.clear();
    physics.clear();
    mapGroup.clear();
    worldRefs = buildFallbackWorld(mapGroup, maxAniso, physics, lodManager);
    void loadBundledWorldAssets();
    await applyCustomWorldTextures(mapGroup, gameManifest.textures, maxAniso);
    _groundCache.clear();
    const sx = entry.spawn?.x ?? SPAWN_X;
    const sz = entry.spawn?.z ?? SPAWN_Z;
    player.position.set(sx, getGroundY(sx, sz, 0), sz);
    player.rotation.y = entry.spawn?.rotY ?? Math.PI * 0.52;
    regroundAllEntities();
    toast(`Map aktif: ${entry.name}`);
    updateStatsHud();
    return;
  }

  // File-based map (.glb / .gltf / .fbx)
  const candidates = [];
  if (entry.model) candidates.push(entry.model);
  if (Array.isArray(entry.fallbackCandidates)) candidates.push(...entry.fallbackCandidates);
  const foundUrl = await findFirstExistingUrl(candidates);
  if (foundUrl) {
    try {
      toast(`Memuat ${entry.name}...`);
      const modelAsset = await loadModelAssetFromUrl(foundUrl);
      applyLoadedMap(modelAsset, entry.name, entry.targetSize || 420, entry.spawn);
      updateStatsHud();
      return;
    } catch {
      toast(`Gagal memuat ${foundUrl}`);
      return;
    }
  }
  toast("File map (.glb/.fbx) belum ada di public/models/maps/. Upload atau commit ke GitHub.");
}

async function applyArchiveVehicleOverrides(manifest) {
  if (!Array.isArray(manifest?.vehicles)) return;
  for (const spec of manifest.vehicles) {
    const v = vehicles.find((item) => item.id === spec.id);
    if (!v) continue;
    if (typeof spec.label === "string" && spec.label.trim()) v.label = spec.label;
    if (typeof spec.owned === "boolean") v.owned = spec.owned;
    if (typeof spec.x === "number" && typeof spec.z === "number") {
      v.home.x = spec.x;
      v.home.z = spec.z;
      const ny = v.isBoat ? WATER_LEVEL + 0.35 : getGroundY(spec.x, spec.z, 2);
      v.home.y = ny;
      v.group.position.set(spec.x, ny, spec.z);
    }
    if (typeof spec.rotY === "number") {
      v.homeRotY = spec.rotY;
      v.group.rotation.y = spec.rotY;
    }
    if (spec.enabled === false) {
      v.group.visible = false;
      continue;
    }
    v.group.visible = true;
    if (spec.model && (await findFirstExistingUrl([spec.model]))) {
      try {
        const asset = await loadModelAssetFromUrl(spec.model);
        const norm = normalizePropModel(asset.scene, spec.targetSize || 4.2, "longest");
        v.group.clear();
        v.group.add(norm);
        if (v.obj) v.obj.customModel = true;
      } catch {
        // Keep built-in procedural vehicle if custom model fails
      }
    }
  }
}

async function applyArchiveNpcOverrides(manifest) {
  const npcCfg = manifest?.npcs;
  if (!npcCfg) return;
  const allowPolice = npcCfg.allowPolice !== false;
  const allowMilitary = npcCfg.allowMilitary !== false;
  const modelCache = {};

  for (const role of ["villager", "citizen", "police", "military"]) {
    const url = npcCfg.models?.[role];
    if (url && (await findFirstExistingUrl([url]))) {
      try {
        modelCache[role] = await loadModelAssetFromUrl(url);
      } catch {
        modelCache[role] = null;
      }
    }
  }

  npcs.forEach((npc) => {
    const role = npc.userData.role;
    if (role === "police" && !allowPolice) npc.visible = false;
    if (role === "military" && !allowMilitary) npc.visible = false;
    const cached = modelCache[role];
    if (cached && npc.visible) {
      const clone = cached.scene.clone(true);
      const norm = normalizePropModel(clone, 1.72, "height");
      npc.clear();
      npc.add(norm);
    }
  });
}

async function loadModelFromBlob(blob, type, label, filename = "") {
  try {
    const asset = await loadModelAssetFromBlob(blob, filename || label || "model.glb");
    if (type === "carter") applyLoadedCarter(asset, label);
    else applyLoadedMap(asset, label);
    return true;
  } catch {
    return false;
  }
}

async function bootSavedAssets() {
  // 1. Load GitHub-friendly manifest.json first
  gameManifest = await loadManifest();
  if (gameManifest.zones?.desa?.mosque) {
    MOSQUE_POS = gameManifest.zones.desa.mosque;
  }
  if (Array.isArray(gameManifest.azan?.schedule) && gameManifest.azan.schedule.length) {
    AZAN_SCHEDULE = {};
    for (const s of gameManifest.azan.schedule) {
      if (typeof s.hour === "number") {
        AZAN_SCHEDULE[s.hour] = { label: s.label || `Jam ${s.hour}:00`, weatherIdx: s.weatherIdx };
      }
    }
  }
  if (typeof gameManifest.azan?.startTimeMinutes === "number") {
    gameMinutes = gameManifest.azan.startTimeMinutes;
    clockDisplayMin = -1;
    updateClockHud(true);
  }

  // 2. Load optional custom audio overrides (azan.mp3, musik_loading.mp3, SFX)
  audio.loadCustomAudioOverrides(gameManifest.audio);

  // 3. Apply optional custom textures to built-in world
  applyCustomWorldTextures(mapGroup, gameManifest.textures, maxAniso);

  // 4. Load character (IndexedDB -> manifest.character.model -> fallback GLB/FBX paths)
  const savedCarter = await loadGlbAsset("carter");
  if (savedCarter?.blob) {
    await loadModelFromBlob(savedCarter.blob, "carter", savedCarter.name, savedCarter.name);
  } else {
    const cands = [];
    if (gameManifest.character?.model) cands.push(gameManifest.character.model);
    if (Array.isArray(gameManifest.character?.fallbackCandidates)) cands.push(...gameManifest.character.fallbackCandidates);
    const charUrl = await findFirstExistingUrl(cands);
    if (charUrl) {
      try {
        const asset = await loadModelAssetFromUrl(charUrl);
        applyLoadedCarter(asset, gameManifest.character?.name || "Carter");
      } catch {
        // Keep fallback humanoid
      }
    }
  }

  // 5. Load map (IndexedDB -> defaultMapId / custom GLB/FBX auto-detect)
  const savedMap = await loadGlbAsset("map");
  if (savedMap?.blob) {
    activeMapId = "custom_github_map";
    await loadModelFromBlob(savedMap.blob, "map", savedMap.name, savedMap.name);
  } else {
    const defMap = gameManifest.maps.find((m) => m.id === gameManifest.defaultMapId);
    if (defMap && defMap.type === "file") {
      await switchArchiveMap(defMap.id);
    } else {
      const autoMap = gameManifest.maps.find((m) => m.id === "custom_github_map");
      if (autoMap && autoMap.enabled !== false) {
        const cands = [];
        if (autoMap.model) cands.push(autoMap.model);
        if (Array.isArray(autoMap.fallbackCandidates)) cands.push(...autoMap.fallbackCandidates);
        const found = await findFirstExistingUrl(cands);
        if (found) {
          try {
            const asset = await loadModelAssetFromUrl(found);
            activeMapId = autoMap.id;
            applyLoadedMap(asset, autoMap.name || "Map Custom", autoMap.targetSize || 420, autoMap.spawn);
          } catch {
            // Keep built-in world
          }
        }
      }
    }
  }

  // 6. Apply optional custom vehicle & NPC models/access from manifest.json
  await applyArchiveVehicleOverrides(gameManifest);
  await applyArchiveNpcOverrides(gameManifest);

  // Refresh bundled GLB props if manifest.json defines custom worldProps
  if (!usingCustomMap && Array.isArray(gameManifest.worldProps) && gameManifest.worldProps.length) {
    void loadBundledWorldAssets();
  }

  populateMapSelectors();
  await refreshGlbChips();
  updateStatsHud();
}
bootSavedAssets();

async function handleUpload(file, type) {
  if (!file) return;
  toast(`Menyimpan ${file.name}...`);
  await saveGlbAsset(type, file, file.name);
  const ok = await loadModelFromBlob(file, type, type === "carter" ? "Carter" : "Map", file.name);
  if (ok && type === "map") {
    activeMapId = "custom_github_map";
    populateMapSelectors();
  }
  await refreshGlbChips();
  if (ok) {
    toast(`${file.name} dimuat & tersimpan permanen!`);
  } else {
    toast("File GLB/FBX gagal dibaca. Periksa format file.");
  }
}

// Vehicle Enter / Steal / Exit (unified for Truck, Car, Police, Motor, Boat, Helicopter!)
function getNearestVehicle(maxDist = 6.2) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    const d = player.position.distanceTo(v.group.position);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

function toggleVehicle() {
  if (!inGameplay) return;
  if (!activeVehicle) {
    const near = getNearestVehicle(6.8);
    if (!near) {
      toast("Dekati kendaraan (Truk / Motor / Mobil / Perahu / Helikopter)");
      return;
    }
    activeVehicle = near;
    player.visible = false;
    aiming = false;
    vehicleSpeed = 0;
    heliVertSpeed = 0;
    document.getElementById("crosshair").style.display = "none";
    document.getElementById("heli-controls").style.display = near.isHeli ? "flex" : "none";
    audio.playVehicleDoor();

    // Stealing non-owned vehicles in front of police/TNI raises wanted level!
    if (!near.owned) {
      const policeNear = npcs.some(
        (n) => n.visible && (n.userData.role === "police" || n.userData.role === "military") && n.position.distanceTo(near.group.position) < 38
      );
      if (near.type === "police" || policeNear) {
        wanted = Math.min(6, Math.max(wanted, near.type === "police" ? 2 : 1));
        updateStatsHud();
        toast(`Mencuri ${near.label}! Polisi siaga`);
      } else {
        toast(`Mengendarai ${near.label}`);
      }
    } else {
      toast(`Mengendarai ${near.label}`);
    }
    performAutoSave("auto", "Auto-Save", true);
  } else {
    const v = activeVehicle;
    activeVehicle = null;
    player.visible = true;
    document.getElementById("heli-controls").style.display = "none";
    const exitX = v.group.position.x + Math.cos(v.group.rotation.y) * 2.8;
    const exitZ = v.group.position.z - Math.sin(v.group.rotation.y) * 2.8;
    const rawSurf = getSurface(exitX, exitZ, v.group.position.y);
    const safeExit = physics.resolveCircle(exitX, exitZ, rawSurf.y, 0.5, 1.78);
    const exitSurf = getSurface(safeExit.x, safeExit.z, v.group.position.y);
    const exitY = v.isBoat ? Math.max(WATER_LEVEL + 0.25, exitSurf.y) : exitSurf.y;
    player.position.set(safeExit.x, exitY, safeExit.z);
    vehicleSpeed = 0;
    heliVertSpeed = 0;
    audio.playVehicleDoor();
    toast("Keluar dari " + v.label);
    performAutoSave("auto", "Auto-Save", true);
  }
}

function reloadWeapon() {
  if (!WEAPONS[weaponIdx].usesAmmo) return;
  ammoMag = 200;
  ammoReserve = 50;
  updateWeaponHud();
  toast("Peluru diisi ulang");
}

function fireAttack() {
  if (!inGameplay || activeVehicle || attackCooldown > 0) return;
  const w = WEAPONS[weaponIdx];
  if (w.usesAmmo && ammoMag <= 0) {
    toast("Peluru habis! Tekan isi peluru");
    return;
  }
  attackCooldown = w.cooldown;

  if (w.usesAmmo) {
    ammoMag--;
    updateWeaponHud();
    if (playerRig) playerRig.triggerRecoil(false);
    audio.playGunshot(w.key);
    if (activeWeaponMesh) {
      const flash = activeWeaponMesh.getObjectByName("muzzleFlash");
      if (flash) {
        flash.visible = true;
        flash.rotation.z = Math.random() * Math.PI;
        muzzleFlashTimer = 0.06;
      }
    }
  } else {
    if (playerRig) playerRig.triggerRecoil(true);
    audio.playSlash();
  }

  const shootDir = new THREE.Vector3(Math.sin(player.rotation.y), 0, Math.cos(player.rotation.y)).normalize();
  if (aiming) {
    shootDir.set(-Math.sin(yaw), -pitch * 0.4, -Math.cos(yaw)).normalize();
    player.rotation.y = Math.atan2(shootDir.x, shootDir.z);
  }

  let bestNpc = null;
  let bestDist = w.range;
  for (const npc of npcs) {
    if (!npc.visible || npc.userData.hp <= 0) continue;
    const d = npc.position.distanceTo(player.position);
    if (d < bestDist) {
      const toNpc = new THREE.Vector3().subVectors(npc.position, player.position).normalize();
      if (toNpc.dot(shootDir) > (aiming ? 0.85 : 0.45) || d < 3.0) {
        bestDist = d;
        bestNpc = npc;
      }
    }
  }

  if (w.usesAmmo && activeWeaponMesh) {
    const start = new THREE.Vector3();
    activeWeaponMesh.getWorldPosition(start);
    start.y += 0.05;
    const end = bestNpc
      ? bestNpc.position.clone().add(new THREE.Vector3(0, 1.25, 0))
      : start.clone().addScaledVector(shootDir, Math.min(w.range, 30));
    const len = start.distanceTo(end);
    tracer.scale.set(1, 1, len);
    tracer.position.copy(start).lerp(end, 0.5);
    tracer.lookAt(end);
    tracer.visible = true;
    tracerTimer = 0.05;
  }

  if (bestNpc) {
    bestNpc.userData.hp -= w.damage;
    bestNpc.position.addScaledVector(shootDir, 0.35);
    wanted = Math.min(6, Math.max(wanted, bestNpc.userData.role === "military" ? 3 : bestNpc.userData.role === "police" ? 2 : 1));
    if (bestNpc.userData.hp <= 0) {
      bestNpc.visible = false;
      const reward = bestNpc.userData.role === "military" ? 40 : bestNpc.userData.role === "police" ? 25 : 15;
      money += reward;
      wanted = Math.min(6, wanted + 1);
      if (missionActive) {
        missionTargetsLeft = Math.max(0, missionTargetsLeft - 1);
        if (missionTargetsLeft === 0) {
          missionActive = false;
          money += 100;
          wanted = 0;
          toast("MISI SELESAI! Bonus +$100 • Status aman");
          performAutoSave("auto", "Auto-Save", true);
        } else {
          toast(`Target tumbang +$${reward} • Sisa misi: ${missionTargetsLeft}`);
        }
      } else {
        toast(`Target tumbang • +$${reward}`);
      }
      // Respawn defeated NPC calmly after 22s so the open world stays alive
      setTimeout(() => {
        bestNpc.userData.hp = bestNpc.userData.maxHp;
        bestNpc.position.copy(bestNpc.userData.home);
        bestNpc.visible = true;
      }, 22000);
    }
    updateStatsHud();
  }
}

// Rotating Ken Burns Background Slideshow Controller
let menuSlideIdx = Math.floor(Math.random() * ARTWORKS.length);
let loadingSlideIdx = Math.floor(Math.random() * ARTWORKS.length);
function setStageActive(stageId, idx) {
  const stage = document.getElementById(stageId);
  if (!stage) return;
  stage.querySelectorAll(".art-slide").forEach((el, i) => {
    el.classList.toggle("active", i === idx % ARTWORKS.length);
  });
}
setStageActive("menu-art-stage", menuSlideIdx);
setStageActive("loading-art-stage", loadingSlideIdx);

setInterval(() => {
  if (!inGameplay) {
    menuSlideIdx = (menuSlideIdx + 1) % ARTWORKS.length;
    setStageActive("menu-art-stage", menuSlideIdx);
  }
}, 6500);

// GTA SA–style Loading Screen with Rotating Artwork + Progress Bar + Music
const menu = document.getElementById("menu-overlay");
const loadOverlay = document.getElementById("load-overlay");
const loadingScreen = document.getElementById("loading-screen");
const hud = document.getElementById("hud");
const pauseScreen = document.getElementById("pause-screen");
const vehiclePrompt = document.getElementById("vehicle-prompt");
const crosshair = document.getElementById("crosshair");

let loadingInterval = null;
function launchWithLoadingScreen(modeTitle, onReady) {
  menu.style.display = "none";
  loadOverlay.style.display = "none";
  hud.style.display = "none";
  loadingScreen.style.display = "flex";

  loadingSlideIdx = Math.floor(Math.random() * ARTWORKS.length);
  setStageActive("loading-art-stage", loadingSlideIdx);
  document.getElementById("loading-title").textContent = modeTitle;
  document.getElementById("loading-hint").textContent = LOADING_HINTS[Math.floor(Math.random() * LOADING_HINTS.length)];

  // Start procedural GTA-style loading music!
  audio.startLoadingMusic();
  updateAudioButtons();

  let pct = 0;
  let slideTick = 0;
  const bar = document.getElementById("loading-bar-fill");
  const pctEl = document.getElementById("loading-pct");
  bar.style.width = "0%";
  pctEl.textContent = "0%";

  if (loadingInterval) clearInterval(loadingInterval);
  loadingInterval = setInterval(() => {
    pct = Math.min(100, pct + 4 + Math.random() * 5.5);
    slideTick++;
    if (slideTick % 14 === 0) {
      loadingSlideIdx = (loadingSlideIdx + 1) % ARTWORKS.length;
      setStageActive("loading-art-stage", loadingSlideIdx);
      document.getElementById("loading-hint").textContent = LOADING_HINTS[Math.floor(Math.random() * LOADING_HINTS.length)];
    }
    bar.style.width = `${Math.round(pct)}%`;
    pctEl.textContent = `${Math.round(pct)}%`;

    if (pct >= 100) {
      clearInterval(loadingInterval);
      loadingInterval = null;
      setTimeout(() => {
        onReady?.();
        audio.stopLoadingMusic(0.75);
        loadingScreen.style.display = "none";
        hud.style.display = "block";
        inGameplay = true;
        paused = false;
        performAutoSave("auto", "Auto-Save", true);
        toast("Selamat datang di Indonesia Open World!");
      }, 280);
    }
  }, 115);
}

// Save Slot UI Renderer
function refreshSaveBadges() {
  const all = loadAllSaves();
  const count = Object.keys(all).length;
  const badge = document.getElementById("load-count-badge");
  if (badge) {
    badge.textContent = String(count);
    badge.style.display = count > 0 ? "inline-block" : "none";
  }
}

function renderLoadSlots() {
  const list = document.getElementById("slot-list");
  if (!list) return;
  list.innerHTML = "";
  const slots = [
    { id: "auto", label: "AUTO-SAVE (TERAKHIR)" },
    { id: "slot1", label: "SLOT SIMPANAN 1" },
    { id: "slot2", label: "SLOT SIMPANAN 2" },
  ];
  for (const s of slots) {
    const data = readSaveSlot(s.id);
    const row = document.createElement("div");
    row.className = "slot-item" + (data ? "" : " empty");

    const meta = document.createElement("div");
    meta.className = "slot-meta";
    const t = document.createElement("div");
    t.className = "slot-title";
    t.textContent = s.label;
    const d = document.createElement("div");
    d.className = "slot-desc";
    d.textContent = data
      ? `${data.zone || "Desa"} • $${data.money ?? 50} • HP ${data.health ?? 100} • ${formatSaveDate(data.savedAt)}`
      : "Kosong — belum ada data tersimpan";
    meta.append(t, d);
    row.appendChild(meta);

    if (data) {
      const acts = document.createElement("div");
      acts.className = "slot-actions";
      const loadBtn = document.createElement("button");
      loadBtn.className = "slot-btn load";
      loadBtn.textContent = "MUAT";
      loadBtn.onclick = () => {
        launchWithLoadingScreen(`MEMUAT ${s.label}...`, () => applySaveData(data));
      };
      const delBtn = document.createElement("button");
      delBtn.className = "slot-btn del";
      delBtn.textContent = "HAPUS";
      delBtn.onclick = () => {
        deleteSaveSlot(s.id);
        renderLoadSlots();
        refreshSaveBadges();
      };
      acts.append(loadBtn, delBtn);
      row.appendChild(acts);
    }
    list.appendChild(row);
  }
}

refreshSaveBadges();

// Start music gently on first menu interaction (browser autoplay safe)
menu.addEventListener("pointerdown", () => {
  if (!inGameplay && audio.isEnabled()) audio.startLoadingMusic();
}, { once: true });

// Menu Button Bindings
document.getElementById("btn-play").onclick = () => {
  launchWithLoadingScreen("MEMUAT PERMAINAN BARU...", () => {
    const startX = usingCustomMap ? 0 : SPAWN_X;
    const startZ = usingCustomMap ? 0 : SPAWN_Z;
    applySaveData({
      x: startX,
      z: startZ,
      rotY: usingCustomMap ? Math.PI : Math.PI * 0.52,
      yaw: usingCustomMap ? 0.0 : -Math.PI * 0.45,
      pitch: 0.08,
      money: 50,
      health: 100,
      weaponIdx: 0,
      ammoMag: 200,
      ammoReserve: 50,
      weatherIdx: 0,
      carterScaleMult,
      mapScaleMult,
    });
    regroundAllEntities();
  });
};

document.getElementById("btn-load-menu").onclick = async () => {
  await refreshGlbChips();
  renderLoadSlots();
  loadOverlay.style.display = "flex";
};
document.getElementById("btn-load-back").onclick = () => {
  loadOverlay.style.display = "none";
};

document.getElementById("btn-upload-carter").onclick = () => document.getElementById("file-carter").click();
document.getElementById("btn-upload-map").onclick = () => document.getElementById("file-map").click();
document.getElementById("file-carter").onchange = (e) => {
  handleUpload(e.target.files[0], "carter");
  e.target.value = "";
};
document.getElementById("file-map").onchange = (e) => {
  handleUpload(e.target.files[0], "map");
  e.target.value = "";
};

document.getElementById("btn-reset-carter").onclick = async () => {
  await deleteGlbAsset("carter");
  attachFallbackPlayer();
  await refreshGlbChips();
  toast("Carter GLB tersimpan dihapus (kembali default)");
};
document.getElementById("btn-reset-map").onclick = async () => {
  await deleteGlbAsset("map");
  usingCustomMap = false;
  customMapModel = null;
  lodManager.clear();
  physics.clear();
  worldRefs = buildFallbackWorld(mapGroup, maxAniso, physics, lodManager);
  void loadBundledWorldAssets();
  _groundCache.clear();
  regroundAllEntities();
  await refreshGlbChips();
  toast("Map GLB tersimpan dihapus (kembali Desa & Jakarta)");
};

function toggleSound() {
  audio.init();
  audio.setEnabled(!audio.isEnabled());
  saveSettings({ soundEnabled: audio.isEnabled() });
  updateAudioButtons();
}
document.getElementById("btn-menu-music").onclick = toggleSound;
document.getElementById("loading-music-btn").onclick = toggleSound;
document.getElementById("btn-sound").onclick = toggleSound;
document.getElementById("btn-next-art").onclick = () => {
  menuSlideIdx = (menuSlideIdx + 1) % ARTWORKS.length;
  setStageActive("menu-art-stage", menuSlideIdx);
};

// Pause controls
function setPaused(v) {
  paused = v;
  pauseScreen.style.display = v ? "flex" : "none";
  if (v) {
    resetJoy();
    if (inGameplay) performAutoSave("auto", "Auto-Save", true);
  }
}
document.getElementById("btn-pause").onclick = () => setPaused(true);
document.getElementById("btn-resume").onclick = () => setPaused(false);
document.getElementById("btn-save-now").onclick = () => performAutoSave("slot1", "Slot Simpanan 1", false);
document.getElementById("btn-weather").onclick = () => {
  weatherIdx = (weatherIdx + 1) % WEATHER_PRESETS.length;
  applyWeather(weatherIdx);
  performAutoSave("auto", "Auto-Save", true);
};
document.getElementById("btn-mission").onclick = () => {
  missionActive = true;
  missionTargetsLeft = 3;
  wanted = Math.max(wanted, 2);
  setPaused(false);
  updateStatsHud();
  toast("MISI DIMULAI! Kalahkan 3 aparat/target (+$100)");
};
const testAzanBtn = document.getElementById("btn-test-azan");
if (testAzanBtn) {
  testAzanBtn.onclick = () => {
    setPaused(false);
    audio.playAzan(0.95);
    toast("Azan berkumandang dari Masjid Al-Ikhlas");
  };
}
document.getElementById("btn-restart").onclick = () => {
  activeVehicle = null;
  player.visible = true;
  document.getElementById("heli-controls").style.display = "none";
  const sx = usingCustomMap ? 0 : SPAWN_X;
  const sz = usingCustomMap ? 0 : SPAWN_Z;
  player.position.set(sx, findStreetY(sx, sz), sz);
  player.rotation.y = usingCustomMap ? Math.PI : Math.PI * 0.52;
  yaw = usingCustomMap ? 0.0 : -Math.PI * 0.45;
  pitch = 0.08;
  zoom = 5.4;
  health = 100;
  wanted = 0;
  wantedCooldownTimer = 0;
  missionActive = false;
  setPaused(false);
  updateStatsHud();
  toast("Posisi diulang • Status aman");
};
document.getElementById("btn-exit").onclick = () => {
  audio.stopAzan();
  performAutoSave("auto", "Auto-Save", true);
  setPaused(false);
  inGameplay = false;
  hud.style.display = "none";
  menu.style.display = "flex";
  menu.style.opacity = "1";
  refreshSaveBadges();
  if (audio.isEnabled()) audio.startLoadingMusic();
};

// Scale sliders
document.getElementById("carter-scale").oninput = (e) => {
  carterScaleMult = Number(e.target.value);
  document.getElementById("carter-scale-val").textContent = `${carterScaleMult.toFixed(2)}x`;
  if (playerRig) playerRig.setScaleMultiplier(carterScaleMult);
  saveSettings({ carterScaleMult });
};
document.getElementById("map-scale").oninput = (e) => {
  mapScaleMult = Number(e.target.value);
  document.getElementById("map-scale-val").textContent = `${mapScaleMult.toFixed(2)}x`;
  if (usingCustomMap && customMapModel) {
    customMapModel.scale.setScalar(customMapBaseScale * mapScaleMult);
    customMapModel.updateMatrixWorld(true);
    physics.clear("customMap");
    physics.addCollidersFromObject(customMapModel, { tag: "customMap", mode: "customMap", kind: "building" });
    _groundCache.clear();
    regroundAllEntities();
  }
  saveSettings({ mapScaleMult });
};

// Weapon slots & Action buttons
document.querySelectorAll(".weapon-slot").forEach((btn, idx) => {
  btn.onclick = () => {
    weaponIdx = idx;
    equipWeaponMesh();
  };
});
vehiclePrompt.onclick = toggleVehicle;

document.getElementById("btn-attack").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  fireAttack();
});
document.getElementById("btn-jump").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  if (!activeVehicle && grounded) {
    velY = 6.2;
    grounded = false;
  }
});
document.getElementById("aim-btn").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  if (activeVehicle) return;
  aiming = !aiming;
  crosshair.style.display = aiming ? "block" : "none";
  e.currentTarget.classList.toggle("active", aiming);
});
document.getElementById("btn-sprint").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  sprinting = !sprinting;
  e.currentTarget.classList.toggle("active", sprinting);
});
document.getElementById("btn-weapon").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  weaponIdx = (weaponIdx + 1) % WEAPONS.length;
  equipWeaponMesh();
});
document.getElementById("btn-reload").addEventListener("pointerdown", (e) => {
  e.stopPropagation();
  reloadWeapon();
});

// Helicopter altitude hold buttons
const btnHeliUp = document.getElementById("btn-heli-up");
const btnHeliDown = document.getElementById("btn-heli-down");
btnHeliUp.addEventListener("pointerdown", (e) => { e.stopPropagation(); heliUpHeld = true; });
btnHeliUp.addEventListener("pointerup", () => { heliUpHeld = false; });
btnHeliUp.addEventListener("pointerleave", () => { heliUpHeld = false; });
btnHeliDown.addEventListener("pointerdown", (e) => { e.stopPropagation(); heliDownHeld = true; });
btnHeliDown.addEventListener("pointerup", () => { heliDownHeld = false; });
btnHeliDown.addEventListener("pointerleave", () => { heliDownHeld = false; });

// Keyboard controls
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") e.preventDefault();
  if (e.code === "KeyE" || e.code === "KeyF") toggleVehicle();
  if (e.code === "KeyR") reloadWeapon();
  if (e.code === "Digit1") { weaponIdx = 0; equipWeaponMesh(); }
  if (e.code === "Digit2") { weaponIdx = 1; equipWeaponMesh(); }
  if (e.code === "Digit3") { weaponIdx = 2; equipWeaponMesh(); }
  if (e.code === "Escape" && inGameplay) setPaused(!paused);
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

// Virtual joystick
const zone = document.getElementById("joystick-zone");
const knob = document.getElementById("joystick-knob");
function handleJoy(e) {
  const rect = zone.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width / 2);
  const dy = e.clientY - (rect.top + rect.height / 2);
  const maxR = rect.width * 0.36;
  const dist = Math.min(maxR, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  joyX = (Math.cos(ang) * dist) / maxR;
  joyY = (Math.sin(ang) * dist) / maxR;
  knob.style.transform = `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px)`;
}
function resetJoy() {
  joyX = 0;
  joyY = 0;
  knob.style.transform = "translate(0px, 0px)";
}
zone.addEventListener("pointerdown", (e) => {
  zone.setPointerCapture(e.pointerId);
  zone.classList.add("dragging");
  handleJoy(e);
});
zone.addEventListener("pointermove", (e) => { if (e.buttons) handleJoy(e); });
zone.addEventListener("pointerup", () => { zone.classList.remove("dragging"); resetJoy(); });
zone.addEventListener("pointercancel", () => { zone.classList.remove("dragging"); resetJoy(); });

// Touch/mouse orbit camera drag
let dragPointerId = null;
let lastX = 0;
let lastY = 0;
renderer.domElement.addEventListener("pointerdown", (e) => {
  if (e.clientX > window.innerWidth * 0.25 || !zone.contains(e.target)) {
    dragPointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
  }
});
renderer.domElement.addEventListener("pointermove", (e) => {
  if (dragPointerId !== e.pointerId) return;
  yaw -= (e.clientX - lastX) * 0.0058;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * 0.0042, -0.12, 0.46);
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener("pointerup", (e) => { if (e.pointerId === dragPointerId) dragPointerId = null; });
renderer.domElement.addEventListener("wheel", (e) => {
  zoom = THREE.MathUtils.clamp(zoom + e.deltaY * 0.006, 3.0, 14.0);
}, { passive: true });

// Radar Minimap (River, Bridge, Jakarta, Monas, Masjid, Vehicles, Polisi, TNI!)
const mini = document.getElementById("minimap");
const mctx = mini.getContext("2d");
function drawMinimap() {
  const w = mini.width;
  const h = mini.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2 - 2;
  const scale = 1.15;
  const actor = activeVehicle ? activeVehicle.group : player;

  mctx.clearRect(0, 0, w, h);
  mctx.save();
  mctx.beginPath();
  mctx.arc(cx, cy, r, 0, Math.PI * 2);
  mctx.clip();

  mctx.fillStyle = "#1f241f";
  mctx.fillRect(0, 0, w, h);

  mctx.save();
  mctx.translate(cx, cy);
  mctx.rotate(yaw);

  if (!usingCustomMap) {
    // Ocean south
    mctx.fillStyle = "#1d6f8a";
    mctx.fillRect((-actor.position.x - 320) * scale, (112 - actor.position.z) * scale, 640 * scale, 220 * scale);
    // River center
    mctx.fillStyle = "#2285a6";
    mctx.fillRect((-12 - actor.position.x) * scale, (-140 - actor.position.z) * scale, 24 * scale, 260 * scale);
    // Roads
    mctx.fillStyle = "rgba(148, 163, 184, 0.45)";
    mctx.fillRect((-165 - actor.position.x) * scale, (-8 - actor.position.z) * scale, 410 * scale, 16 * scale);
    mctx.fillRect((84 - actor.position.x) * scale, (-85 - actor.position.z) * scale, 16 * scale, 190 * scale);
    mctx.fillRect((-39 - actor.position.x) * scale, (-actor.position.z) * scale, 10 * scale, 130 * scale);
    // Mosque & Monas landmarks
    mctx.fillStyle = "#22c55e";
    mctx.fillRect((-52 - actor.position.x) * scale, (-32 - actor.position.z) * scale, 8, 8);
    mctx.fillStyle = "#facc15";
    mctx.beginPath();
    mctx.arc((148 - actor.position.x) * scale, (-48 - actor.position.z) * scale, 6, 0, Math.PI * 2);
    mctx.fill();
  }

  // Vehicle blips
  for (const v of vehicles) {
    if (v === activeVehicle) continue;
    const vx = (v.group.position.x - actor.position.x) * scale;
    const vz = (v.group.position.z - actor.position.z) * scale;
    mctx.fillStyle =
      v.isHeli ? "#facc15" : v.isBoat ? "#38bdf8" : v.type === "police" ? "#60a5fa" : v.type === "truck" ? "#4ade80" : "#fb923c";
    mctx.fillRect(vx - 3.5, vz - 3.5, 7, 7);
  }

  // NPC blips (Polisi blue, TNI olive, Civilians calm gray or red when fleeing)
  for (const n of npcs) {
    if (!n.visible) continue;
    const nx = (n.position.x - actor.position.x) * scale;
    const nz = (n.position.z - actor.position.z) * scale;
    const role = n.userData.role;
    mctx.fillStyle =
      role === "police" ? "#3b82f6" : role === "military" ? "#84cc16" : wanted > 0 ? "#ef4444" : "#cbd5e1";
    mctx.beginPath();
    mctx.arc(nx, nz, role === "police" || role === "military" ? 4.2 : 3, 0, Math.PI * 2);
    mctx.fill();
  }
  mctx.restore();

  // Center directional arrow
  mctx.fillStyle = "#ffffff";
  mctx.beginPath();
  mctx.moveTo(cx, cy - 13);
  mctx.lineTo(cx - 8, cy + 9);
  mctx.lineTo(cx, cy + 4);
  mctx.lineTo(cx + 8, cy + 9);
  mctx.closePath();
  mctx.fill();
  mctx.restore();

  const compassEl = document.getElementById("minimap-n");
  if (compassEl) {
    const ang = -yaw - Math.PI / 2;
    compassEl.style.left = `${50 + Math.cos(ang) * 50}%`;
    compassEl.style.top = `${50 + Math.sin(ang) * 50}%`;
  }
}

// Reusable vectors
const _vel = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _tmpFogCol = new THREE.Color();

const clock = new THREE.Clock();
let elapsedTime = 0;
let frameId = 0;
let prevHorizSpeed = 0;
let prevPlayerRotY = player.rotation.y;

function resolveActorOverlaps(actor, radius = 0.48, height = 1.78, ignoreKind = "") {
  const pushFrom = (other, otherRadius) => {
    if (!other || other === actor || other.visible === false) return;
    const dx = actor.position.x - other.position.x;
    const dz = actor.position.z - other.position.z;
    const minDist = radius + otherRadius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist) return;
    const d = Math.sqrt(Math.max(d2, 0.0001));
    const push = minDist - d;
    actor.position.x += (dx / d) * push;
    actor.position.z += (dz / d) * push;
  };
  for (const npc of npcs) pushFrom(npc, 0.48);
  for (const vehicle of vehicles) {
    if (vehicle.group !== actor && vehicle.group.visible) {
      pushFrom(vehicle.group, vehicle.type === "motorcycle" ? 0.72 : vehicle.isBoat ? 1.65 : 1.32);
    }
  }
  if (actor !== player && player.visible && !activeVehicle) pushFrom(player, 0.5);

  // Shape-following spatial-hash collision against ALL buildings, houses, fences, trees, bridge rails & GLB props!
  const hitRes = physics.resolveCircle(actor.position.x, actor.position.z, actor.position.y, radius, height, ignoreKind);
  actor.position.x = hitRes.x;
  actor.position.z = hitRes.z;
  return hitRes;
}

function afterDraw(cb) {
  const gl = renderer.getContext();
  if (!gl || !gl.fenceSync) {
    frameId = window.setTimeout(cb, 80);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
    else {
      gl.deleteSync(sync);
      frameId = window.setTimeout(cb, 80);
    }
  };
  frameId = window.setTimeout(poll, 5);
}

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsedTime += dt;

  // Animate 3D water UVs & waving Indonesian flags continuously
  if (worldRefs.waterTex) {
    worldRefs.waterTex.offset.x += dt * 0.12;
    worldRefs.waterTex.offset.y += dt * 0.24;
  }
  if (worldRefs.waterUniforms) worldRefs.waterUniforms.time.value = elapsedTime;
  if (worldRefs.shoreFoam) worldRefs.shoreFoam.position.z = Math.sin(elapsedTime * 0.55) * 0.32;
  if (worldRefs.wavingFlags) {
    for (let i = 0; i < worldRefs.wavingFlags.length; i++) {
      worldRefs.wavingFlags[i].rotation.y = Math.sin(elapsedTime * 3.8 + i * 1.3) * 0.18;
    }
  }

  // Spin police siren lights when wanted > 0
  for (const v of vehicles) {
    if (v.type === "police" && v.obj.sirenLeft && v.obj.sirenRight) {
      const active = wanted > 0 || v === activeVehicle;
      const blink = Math.sin(elapsedTime * 16) > 0;
      v.obj.sirenLeft.material.emissiveIntensity = active ? (blink ? 2.4 : 0.2) : 0.25;
      v.obj.sirenRight.material.emissiveIntensity = active ? (!blink ? 2.4 : 0.2) : 0.25;
    }
  }

  if (inGameplay && !paused) {
    autoSaveTimer += dt;
    if (autoSaveTimer >= 14) {
      autoSaveTimer = 0;
      performAutoSave("auto", "Auto-Save", true);
    }

    const moveFwd = (keys.KeyW || keys.ArrowUp ? -1 : 0) + (keys.KeyS || keys.ArrowDown ? 1 : 0) + joyY;
    const moveSide = (keys.KeyD || keys.ArrowRight ? 1 : 0) + (keys.KeyA || keys.ArrowLeft ? -1 : 0) + joyX;
    const inputMag = Math.min(1, Math.hypot(moveSide, moveFwd));
    const moving = inputMag > 0.08;
    const isSprinting = sprinting || keys.ShiftLeft || keys.ShiftRight;

    attackCooldown = Math.max(0, attackCooldown - dt);
    if (muzzleFlashTimer > 0) {
      muzzleFlashTimer -= dt;
      if (muzzleFlashTimer <= 0 && activeWeaponMesh) {
        const flash = activeWeaponMesh.getObjectByName("muzzleFlash");
        if (flash) flash.visible = false;
      }
    }
    if (tracerTimer > 0) {
      tracerTimer -= dt;
      if (tracerTimer <= 0) tracer.visible = false;
    }
    if (enemyTracerTimer > 0) {
      enemyTracerTimer -= dt;
      if (enemyTracerTimer <= 0) enemyTracer.visible = false;
    }

    if (activeVehicle) {
      const v = activeVehicle;
      const throttle = -moveFwd;
      const surf = getSurface(v.group.position.x, v.group.position.z, v.group.position.y);
      const speedCap = v.isBoat || v.isHeli ? v.maxSpeed : v.maxSpeed * surf.speedMult;
      const targetSpeed = throttle * (isSprinting ? speedCap : speedCap * 0.65);

      fixedStepper.step(dt, (stepDt) => {
        vehicleSpeed = THREE.MathUtils.damp(vehicleSpeed, targetSpeed, 3.0 * surf.grip, stepDt);
        vehicleSteer = THREE.MathUtils.damp(vehicleSteer, -moveSide * 0.45, 9, stepDt);

        if (v.isHeli) {
          const climb = (keys.Space || heliUpHeld ? 1 : 0) - (keys.ControlLeft || keys.KeyC || heliDownHeld ? 1 : 0);
          heliVertSpeed = THREE.MathUtils.damp(heliVertSpeed, climb * 12, 3.6, stepDt);
          v.obj.mainRotor.rotation.y += stepDt * 26;
          v.obj.tailRotor.rotation.x += stepDt * 34;

          v.group.rotation.y += -moveSide * stepDt * 1.4;
          v.group.position.x += Math.sin(v.group.rotation.y) * vehicleSpeed * stepDt;
          v.group.position.z += Math.cos(v.group.rotation.y) * vehicleSpeed * stepDt;
          const minY = getSurface(v.group.position.x, v.group.position.z, v.group.position.y).y;
          v.group.position.y = Math.max(minY, Math.min(95, v.group.position.y + heliVertSpeed * stepDt));
          v.obj.chassis.rotation.x = THREE.MathUtils.damp(v.obj.chassis.rotation.x, THREE.MathUtils.clamp(vehicleSpeed * 0.012, -0.22, 0.22), 5, stepDt);
          v.obj.chassis.rotation.z = THREE.MathUtils.damp(v.obj.chassis.rotation.z, moveSide * 0.2, 5, stepDt);
        } else if (v.isBoat) {
          if (Math.abs(vehicleSpeed) > 0.15) {
            v.group.rotation.y += -moveSide * stepDt * 1.35 * (vehicleSpeed >= 0 ? 1 : -1);
            const nx = v.group.position.x + Math.sin(v.group.rotation.y) * vehicleSpeed * stepDt;
            const nz = v.group.position.z + Math.cos(v.group.rotation.y) * vehicleSpeed * stepDt;
            if (nz > 115 || Math.abs(nx) < 10) {
              v.group.position.x = nx;
              v.group.position.z = nz;
            } else {
              vehicleSpeed *= 0.4;
            }
            if (v.obj.prop) v.obj.prop.rotation.z += stepDt * vehicleSpeed * 2.5;
          }
          v.group.position.y = WATER_LEVEL + 0.35 + Math.sin(elapsedTime * 2.6) * 0.14;
          v.obj.chassis.rotation.z = Math.sin(elapsedTime * 1.9) * 0.05 + moveSide * 0.08;
        } else {
          for (const fg of v.obj.frontSteerGroups || []) fg.rotation.y = vehicleSteer;
          if (Math.abs(vehicleSpeed) > 0.15) {
            const dirSign = vehicleSpeed >= 0 ? 1 : -1;
            const turnRate = (v.type === "motorcycle" ? 1.85 : 1.45) * Math.max(0.7, surf.grip);
            v.group.rotation.y += -moveSide * stepDt * turnRate * dirSign;
            v.group.position.x += Math.sin(v.group.rotation.y) * vehicleSpeed * stepDt;
            v.group.position.z += Math.cos(v.group.rotation.y) * vehicleSpeed * stepDt;
            for (const wg of v.obj.wheelGroups || []) {
              wg.rotation.x += vehicleSpeed * stepDt * (v.type === "truck" ? 1.05 : 2.1);
            }
          }
          const gSurf = getSurface(v.group.position.x, v.group.position.z, v.group.position.y);
          v.group.position.y = THREE.MathUtils.damp(v.group.position.y, Math.max(WATER_LEVEL - 0.1, gSurf.y), 14, stepDt);
          v.obj.chassis.position.y = Math.sin(elapsedTime * 11) * Math.min(0.05, Math.abs(vehicleSpeed) * 0.003);
          if (v.type === "motorcycle") {
            v.obj.chassis.rotation.z = THREE.MathUtils.damp(v.obj.chassis.rotation.z, -moveSide * 0.28 * Math.min(1, Math.abs(vehicleSpeed) / 10), 8, stepDt);
          }
        }

        const vRad = v.isBoat ? 1.5 : v.type === "motorcycle" ? 0.78 : v.isHeli ? 2.4 : 1.42;
        const vH = v.isHeli ? 3.2 : 2.1;
        const hit = resolveActorOverlaps(v.group, vRad, vH, v.isBoat ? "water" : "");
        if (hit && hit.hit) {
          // Damp speed realistically on wall/tree/rail impact so vehicles slide cleanly without clipping!
          const fx = Math.sin(v.group.rotation.y);
          const fz = Math.cos(v.group.rotation.y);
          const headOn = Math.abs(fx * hit.nx + fz * hit.nz);
          vehicleSpeed *= Math.max(0.18, 1.0 - headOn * 0.78);
        }
      });

      yaw = THREE.MathUtils.damp(yaw, v.group.rotation.y + Math.PI, Math.abs(vehicleSpeed) > 1 ? 2.4 : 0.4, dt);
      player.position.copy(v.group.position);
      vehiclePrompt.style.display = "flex";
      document.getElementById("vp-title").textContent = "Keluar dari";
      document.getElementById("vp-sub").textContent = v.label;
    } else {
      // On-foot third-person GTA-style locomotion with surface physics & fixed-step solid collisions
      let landImpact = 0;
      const pSurf = getSurface(player.position.x, player.position.z, player.position.y);

      fixedStepper.step(dt, (stepDt) => {
        if (moving) {
          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightZ = -Math.sin(yaw);
          const wx = fwdX * (-moveFwd) + rightX * moveSide;
          const wz = fwdZ * (-moveFwd) + rightZ * moveSide;
          const speed = (isSprinting ? 8.8 : 4.9) * inputMag * pSurf.speedMult;
          const norm = Math.hypot(wx, wz) || 1;
          _desired.set((wx / norm) * speed, 0, (wz / norm) * speed);
          _vel.lerp(_desired, 1 - Math.exp(-11.0 * pSurf.grip * stepDt));
          player.position.x += _vel.x * stepDt;
          player.position.z += _vel.z * stepDt;
          const hit = resolveActorOverlaps(player, 0.48, 1.78);
          if (hit && hit.hit) {
            const vn = _vel.x * hit.nx + _vel.z * hit.nz;
            if (vn < 0) {
              _vel.x -= vn * hit.nx;
              _vel.z -= vn * hit.nz;
            }
          }

          const targetAngle = aiming ? yaw + Math.PI : Math.atan2(_vel.x, _vel.z);
          let diff = targetAngle - player.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          player.rotation.y += diff * (1 - Math.exp(-14 * stepDt));
        } else {
          _vel.multiplyScalar(Math.exp(-9.0 * stepDt));
          if (aiming) {
            let diff = yaw + Math.PI - player.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            player.rotation.y += diff * (1 - Math.exp(-14 * stepDt));
          }
        }

        const groundY = Math.max(WATER_LEVEL + 0.05, getSurface(player.position.x, player.position.z, player.position.y).y);
        if (keys.Space && grounded) {
          velY = 6.2;
          grounded = false;
        }
        if (!grounded) {
          velY -= 16.5 * stepDt;
          player.position.y += velY * stepDt;
          if (player.position.y <= groundY) {
            landImpact = velY;
            player.position.y = groundY;
            velY = 0;
            grounded = true;
          }
        } else {
          player.position.y = THREE.MathUtils.damp(player.position.y, groundY, 18, stepDt);
        }
      });

      const nearVeh = getNearestVehicle(6.8);
      if (nearVeh) {
        vehiclePrompt.style.display = "flex";
        document.getElementById("vp-title").textContent = nearVeh.owned ? "Naik ke" : "Naik / Curi";
        document.getElementById("vp-sub").textContent = nearVeh.label;
      } else {
        vehiclePrompt.style.display = "none";
      }

      const horizSpeed = Math.hypot(_vel.x, _vel.z);
      const accel = dt > 0.001 ? (horizSpeed - prevHorizSpeed) / dt : 0;
      let rotDelta = player.rotation.y - prevPlayerRotY;
      while (rotDelta > Math.PI) rotDelta -= Math.PI * 2;
      while (rotDelta < -Math.PI) rotDelta += Math.PI * 2;
      const turnRate = dt > 0.001 ? rotDelta / dt : 0;
      prevHorizSpeed = horizSpeed;
      prevPlayerRotY = player.rotation.y;

      if (playerRig) {
        playerRig.update({
          dt,
          speed: horizSpeed,
          sprinting: isSprinting,
          grounded,
          aiming,
          weaponKey: WEAPONS[weaponIdx].key,
          time: elapsedTime,
          turnRate,
          accel,
          velY,
          landImpact,
        });
      }
    }

    // Gentle HP regen when calm + automatic wanted star cooldown when escaping
    if (wanted === 0 && health < 100) {
      health = Math.min(100, health + dt * 4.5);
      if (Math.random() < 0.08) updateStatsHud();
    } else if (wanted > 0 && !missionActive) {
      wantedCooldownTimer += dt;
      if (wantedCooldownTimer >= 18) {
        wantedCooldownTimer = 0;
        wanted = Math.max(0, wanted - 1);
        updateStatsHud();
        if (wanted === 0) toast("Situasi kembali aman!");
      }
    }

    // Update NPCs: 100% calm patrolling when wanted === 0!
    const followActor = activeVehicle ? activeVehicle.group : player;
    for (const npc of npcs) {
      if (!npc.visible) continue;
      const role = npc.userData.role;
      npc.userData.animTime = (npc.userData.animTime || 0) + dt * (wanted > 0 && (role === "police" || role === "military") ? 7.2 : 3.6);
      const parts = npc.userData.animationParts;
      if (parts) {
        const gait = Math.sin(npc.userData.animTime);
        parts.legs[0].rotation.x = gait * 0.28;
        parts.legs[1].rotation.x = -gait * 0.28;
        parts.arms[0].rotation.x = -gait * 0.18;
        parts.arms[1].rotation.x = gait * 0.18;
        parts.body.position.y = 1.18 + Math.abs(gait) * 0.018;
      } else {
        npc.rotation.z = Math.sin(npc.userData.animTime * 1.7) * 0.012;
      }
      const isLaw = role === "police" || (role === "military" && wanted >= 2);

      if (wanted > 0 && isLaw) {
        // Chase & fire balanced tracer shots at Carter only when wanted!
        const dx = followActor.position.x - npc.position.x;
        const dz = followActor.position.z - npc.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        npc.rotation.y = Math.atan2(dx, dz);
        if (dist > 16 && dist < 72) {
          const step = (role === "military" ? 3.5 : 3.0) * dt;
          npc.position.x += (dx / dist) * step;
          npc.position.z += (dz / dist) * step;
          resolveActorOverlaps(npc, 0.46);
          npc.position.y = getGroundY(npc.position.x, npc.position.z, npc.position.y);
        }
        npc.userData.shootTimer -= dt;
        if (dist < 30 && npc.userData.shootTimer <= 0) {
          npc.userData.shootTimer = 2.4 + Math.random() * 1.4;
          audio.playGunshot("pistol");
          const sPos = npc.position.clone().add(new THREE.Vector3(0, 1.25, 0));
          const ePos = followActor.position.clone().add(new THREE.Vector3(0, 1.2, 0));
          enemyTracer.scale.set(1, 1, sPos.distanceTo(ePos));
          enemyTracer.position.copy(sPos).lerp(ePos, 0.5);
          enemyTracer.lookAt(ePos);
          enemyTracer.visible = true;
          enemyTracerTimer = 0.08;
          if (!activeVehicle || Math.random() > 0.65) {
            health = Math.max(0, health - (role === "military" ? 3 : 2));
            updateStatsHud();
            if (health <= 0) {
              toast("Carter tumbang! Posisi diulang & status aman");
              health = 100;
              wanted = 0;
              wantedCooldownTimer = 0;
              missionActive = false;
              activeVehicle = null;
              player.visible = true;
              const rx = usingCustomMap ? 0 : SPAWN_X;
              const rz = usingCustomMap ? 0 : SPAWN_Z;
              player.position.set(rx, findStreetY(rx, rz), rz);
              updateStatsHud();
            }
          }
        }
      } else {
        // Calm idle wandering near home (villagers flee slowly if wanted > 0)
        npc.userData.phase += dt * 0.65;
        const speedMul = wanted > 0 ? 1.8 : 1.0;
        const nx = npc.userData.home.x + Math.sin(npc.userData.phase * speedMul) * 3.0;
        const nz = npc.userData.home.z + Math.cos(npc.userData.phase * 0.78 * speedMul) * 2.2;
        npc.position.set(nx, getGroundY(nx, nz, npc.position.y), nz);
        resolveActorOverlaps(npc, 0.46);
        npc.rotation.y = Math.atan2(Math.cos(npc.userData.phase * speedMul), -Math.sin(npc.userData.phase * 0.78 * speedMul));
      }
    }

    // Zone atmosphere crossfade (Desa vs Jakarta vs Pantai!)
    if (!usingCustomMap) {
      const nextZone = getZoneAt(followActor.position.x, followActor.position.z);
      if (nextZone !== currentZone) {
        currentZone = nextZone;
        updateStatsHud();
        toast(getZoneLabel(currentZone));
      }
      const wBase = WEATHER_PRESETS[weatherIdx];
      _tmpFogCol.setHex(
        currentZone === "kota" && weatherIdx === 0
          ? 0xbcc7d4
          : currentZone === "pantai" && weatherIdx === 0
          ? 0xbfe3f2
          : wBase.fogColor
      );
      scene.fog.color.lerp(_tmpFogCol, dt * 1.6);
    }

    // Advance 24-hour Indonesia clock & trigger echoing Azan at 12:00, 15:00, 18:00 (Maghrib), 19:00 (Isya)
    const secPerMin = Math.max(0.15, Number(gameManifest?.azan?.secondsPerGameMinute) || 0.65);
    gameMinutes = (gameMinutes + dt / secPerMin) % 1440;
    const wholeMin = Math.floor(gameMinutes);
    if (wholeMin !== clockDisplayMin) {
      updateClockHud(false);
      const hh = Math.floor(wholeMin / 60);
      const mm = wholeMin % 60;
      const sched = AZAN_SCHEDULE[hh];
      const key = `${hh}:${mm}`;
      if (sched && mm === 0 && lastAzanKey !== key) {
        lastAzanKey = key;
        triggerAzan(sched.label, formatGameClock(wholeMin), sched.weatherIdx);
      }
    }

    // Also follow real device clock once per second so real-world 12/15/18/19:00 plays Azan
    if (gameManifest?.azan?.followRealClock !== false) {
      realClockCheckTimer += dt;
      if (realClockCheckTimer >= 5.0) {
        realClockCheckTimer = 0;
        const now = new Date();
        const rh = now.getHours();
        const rm = now.getMinutes();
        const rSched = AZAN_SCHEDULE[rh];
        const rKey = `${now.toDateString()}-${rh}:${rm}`;
        if (rSched && rm === 0 && lastRealAzanKey !== rKey) {
          lastRealAzanKey = rKey;
          triggerAzan(rSched.label, `${String(rh).padStart(2, "0")}:00`, rSched.weatherIdx);
        }
      }
    }

    // Mosque loudspeaker distance attenuation for Azan
    if (audio.isAzanPlaying()) {
      const distMosque = usingCustomMap
        ? 45
        : Math.hypot(followActor.position.x - MOSQUE_POS.x, followActor.position.z - MOSQUE_POS.z);
      audio.setAzanDistanceGain(distMosque);
    }

    // Update ambient audio (rural birds/wind ↔ Jakarta hum/horns ↔ beach waves + engine/heli/siren)
    audio.update({
      dt,
      zone: currentZone,
      vehicleType: activeVehicle ? activeVehicle.type : null,
      vehicleSpeed,
      wanted,
      time: elapsedTime,
    });

    // Follow camera & sun shadow frustum
    sun.target.position.copy(followActor.position);
    sun.position.set(
      followActor.position.x + WEATHER_PRESETS[weatherIdx].sunPos[0] * 0.6,
      followActor.position.y + WEATHER_PRESETS[weatherIdx].sunPos[1] * 0.75,
      followActor.position.z + WEATHER_PRESETS[weatherIdx].sunPos[2] * 0.6
    );
    sky.dome.position.copy(followActor.position);

    const dist = activeVehicle ? (activeVehicle.isHeli ? 14.5 : activeVehicle.type === "motorcycle" ? 6.4 : 9.8) : aiming ? 2.9 : zoom;
    const heightOff = activeVehicle ? (activeVehicle.isHeli ? 5.2 : 3.6) : aiming ? 1.62 : 1.78;
    const shoulderRight = !activeVehicle && aiming ? 0.68 : 0.0;
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // Clamp camera safely near eye/shoulder level (NEVER catapult onto skyscraper roofs behind Carter!)
    const desiredCamY = followActor.position.y + heightOff + Math.sin(pitch) * dist * 0.65;
    const terrainClampY = usingCustomMap
      ? followActor.position.y + 0.65
      : getTerrainHeight(followActor.position.x + backX * dist, followActor.position.z + backZ * dist) + 0.55;
    _camTarget.set(
      followActor.position.x + backX * dist * Math.cos(pitch) + rightX * shoulderRight,
      Math.max(terrainClampY, desiredCamY),
      followActor.position.z + backZ * dist * Math.cos(pitch) + rightZ * shoulderRight
    );
    camera.position.lerp(_camTarget, 1 - Math.exp(-9.5 * dt));

    const targetFov = activeVehicle ? (activeVehicle.isHeli ? 68 : 64) : aiming ? 45 : 58;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, dt);
      camera.updateProjectionMatrix();
    }
    _lookAt.set(
      followActor.position.x + rightX * shoulderRight - backX * (aiming ? 6 : 0.6),
      followActor.position.y + (activeVehicle ? 2.0 : 1.24),
      followActor.position.z + rightZ * shoulderRight - backZ * (aiming ? 6 : 0.6)
    );
    camera.lookAt(_lookAt);

    drawMinimap();
  }

  // Distance-based LOD & shadow culling for smooth Android framerate
  lodManager.update(camera.position, dt);

  renderer.render(scene, camera);
  if (isSoftwareGl) afterDraw(tick);
  else frameId = requestAnimationFrame(tick);
}

// Crisp initial camera view showing Desa Sukamaju, Monster Truck & Masjid behind Carter
camera.position.set(SPAWN_X + Math.sin(yaw) * zoom, player.position.y + 2.0, SPAWN_Z + Math.cos(yaw) * zoom);
camera.lookAt(SPAWN_X, player.position.y + 1.2, SPAWN_Z);

if (!isSoftwareGl) renderer.compile(scene, camera);
tick();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("beforeunload", () => {
  if (inGameplay) performAutoSave("auto", "Auto-Save", true);
  audio.stopAzan();
  audio.stopLoadingMusic(0.1);
  cancelAnimationFrame(frameId);
  clearTimeout(frameId);
  renderer.dispose();
});
