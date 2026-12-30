import "./style.css";
import {
  Engine, Scene, Vector3, HemisphericLight, DirectionalLight, Color4,
  Color3, MeshBuilder, StandardMaterial, FollowCamera, TransformNode
} from "@babylonjs/core";

const canvas = document.getElementById("game");
const engine = new Engine(canvas, true, { adaptToDeviceRatio: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0.52, 0.78, 0.91, 1);
new HemisphericLight("ambient", new Vector3(0, 1, 0), scene).intensity = 0.85;
const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.35), scene);
sun.position = new Vector3(25, 45, -20);
sun.intensity = 0.9;

function material(name, hex) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  return m;
}
const grass = material("grass", "#70a94f");
const asphalt = material("asphalt", "#343b42");
const marking = material("marking", "#f3e4a0");
const water = material("water", "#64b8c5");
const rice = material("rice", "#9bc95a");
const wall = material("wall", "#e4c99b");
const roof = material("roof", "#a94e3b");
const concrete = material("concrete", "#a7aaa5");
const glass = material("glass", "#72a8bf");
const wood = material("wood", "#76503a");
const leaves = material("leaves", "#347c45");

function block(name, x, y, z, w, h, d, mat) {
  const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  m.position.set(x, y, z);
  m.material = mat;
  return m;
}
function field(x, z, w, d, mat) { block("terrain", x, -0.12, z, w, 0.2, d, mat); }
field(0, -28, 230, 94, grass);
field(0, 28, 230, 94, grass);
field(0, 0, 230, 16, asphalt);
for (let x = -108; x < 112; x += 12) block("road dash", x, 0.02, 0, 6, 0.035, 0.18, marking);

// Paddy plots and irrigation.
for (let x = -100; x <= -54; x += 14) {
  field(x, -29, 11, 23, water);
  for (let z = -38; z <= -20; z += 3) {
    for (let px = x - 4; px <= x + 4; px += 2) {
      const stem = MeshBuilder.CreateCylinder("rice plant", { height: 0.8, diameter: 0.07 }, scene);
      stem.position.set(px, 0.38, z);
      stem.material = rice;
    }
  }
}
block("irrigation channel", -78, 0, -45, 62, 0.12, 1.4, water);

// Houses and village shops.
function house(x, z, shop = false) {
  block("village house", x, 1.45, z, 7, 2.9, 6, wall);
  const r = MeshBuilder.CreateCylinder("roof", { diameterTop: 0, diameterBottom: 9, height: 2.2, tessellation: 4 }, scene);
  r.position.set(x, 4, z);
  r.rotation.y = Math.PI / 4;
  r.material = roof;
  block("door", x, 0.85, z - 3.04, 1.1, 1.7, 0.08, wood);
  block("window", x - 2, 1.8, z - 3.05, 1.2, 0.85, 0.08, glass);
  if (shop) block("shop awning", x, 2.45, z - 3.7, 7.8, 0.22, 1.6, roof);
}
house(-34, -24); house(-20, -35); house(-7, -25, true);
house(12, -32); house(27, -23, true);

// Simple stylized coconut trees.
function tree(x, z, s = 1) {
  const trunk = MeshBuilder.CreateCylinder("palm trunk", { height: 5 * s, diameter: 0.42 * s }, scene);
  trunk.position.set(x, 2.5 * s, z);
  trunk.material = wood;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const frond = MeshBuilder.CreateCylinder("palm frond", { height: 3 * s, diameterTop: 0.025, diameterBottom: 0.24 * s }, scene);
    frond.position.set(x + Math.cos(a) * s, 5 * s, z + Math.sin(a) * s);
    frond.rotation.z = -0.85;
    frond.rotation.y = a;
    frond.material = leaves;
  }
}
for (let x = -105; x <= 105; x += 15) { tree(x, -44, 0.9); tree(x, 44, 1); }

// Village bus terminal and parked bus.
block("terminal building", 42, 1.8, -28, 13, 3.6, 7, concrete);
block("terminal roof", 42, 3.8, -28, 16, 0.35, 9, roof);
block("bus bay", 42, 0, -17, 22, 0.18, 10, asphalt);
const busMat = material("bus yellow", "#e5b849");
block("village bus", 48, 1.35, -17, 8, 2.5, 3.2, busMat);
for (const x of [45, 48, 51]) block("bus window", x, 1.9, -18.63, 1.25, 0.7, 0.05, glass);

// Bridge and distant city.
block("bridge deck", 67, 0.05, 0, 22, 0.35, 18, concrete);
for (const z of [-8, 8]) block("bridge railing", 67, 0.9, z, 22, 1.4, 0.28, asphalt);
for (let i = 0; i < 12; i++) {
  const x = 78 + (i % 4) * 12;
  const z = -32 + Math.floor(i / 4) * 30;
  const h = 10 + (i % 5) * 3.2;
  block("city tower", x, h / 2, z, 8, h, 9, i % 2 ? concrete : glass);
  for (let y = 2; y < h - 1; y += 2.4) block("tower window", x, y, z - 4.56, 5.4, 0.8, 0.06, glass);
}
for (let x = 76; x < 112; x += 10) {
  block("city shop", x, 2, 21, 7, 4, 7, wall);
  block("shop glass", x, 1.7, 17.42, 4.8, 2.1, 0.07, glass);
}

// Low-poly player character with a follow camera.

const player = new (class {
  constructor() {
    this.root = new BABYLON.TransformNode("player", scene);
    this.body = MeshBuilder.CreateCapsule("player body", { height: 1.7, radius: 0.38 }, scene);
    this.body.parent = this.root;
    this.body.position.y = 1.05;
    this.body.material = material("player shirt", "#e9edf4");
    this.head = MeshBuilder.CreateSphere("player head", { diameter: 0.62 }, scene);
    this.head.parent = this.root;
    this.head.position.y = 2.15;
    this.head.material = material("player skin", "#d89b72");
    this.root.position.set(-48, 0, 0);
  }
})();
const camera = new FollowCamera("follow camera", new Vector3(0, 4, -8), scene);
camera.lockedTarget = player.root;
camera.radius = 9;
camera.heightOffset = 3.2;
camera.rotationOffset = 180;
camera.cameraAcceleration = 0.06;
camera.maxCameraSpeed = 10;
camera.attachControl(canvas, true);
scene.activeCamera = camera;

const held = new Set();
window.addEventListener("keydown", e => { held.add(e.key.toLowerCase()); if (e.key === " ") e.preventDefault(); });
window.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
document.querySelectorAll("[data-key]").forEach(btn => {
  const key = btn.dataset.key;
  const down = e => { e.preventDefault(); held.add(key); };
  const up = e => { e.preventDefault(); held.delete(key); };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointerleave", up);
  btn.addEventListener("pointercancel", up);
});
let verticalSpeed = 0;
let grounded = true;
scene.onBeforeRenderObservable.add(() => {
  const forward = (held.has("w") || held.has("arrowup") ? 1 : 0) - (held.has("s") || held.has("arrowdown") ? 1 : 0);
  const side = (held.has("d") || held.has("arrowright") ? 1 : 0) - (held.has("a") || held.has("arrowleft") ? 1 : 0);
  const running = held.has("shift");
  const speed = running ? 0.19 : 0.11;
  const move = new Vector3(side, 0, forward);
  if (move.lengthSquared() > 0) {
    move.normalize().scaleInPlace(speed);
    player.root.position.addInPlace(move);
    player.root.rotation.y = Math.atan2(move.x, move.z);
  }
  if ((held.has(" ") || held.has("space")) && grounded) { verticalSpeed = 0.22; grounded = false; }
  verticalSpeed -= 0.012;
  player.root.position.y += verticalSpeed;
  if (player.root.position.y <= 0) { player.root.position.y = 0; verticalSpeed = 0; grounded = true; }
  const x = player.root.position.x;
  document.getElementById("zone").textContent =
    x < -48 ? "SAWAH DESA" : x < 38 ? "PERMUKIMAN DESA" : x < 72 ? "TERMINAL & JALAN" : "KOTA";
});
engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());

