import * as THREE from "three";
import { getTerrainHeight } from "./world.js";

const makeMat = (color, roughness = 0.86, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function addBox(parent, name, size, material, position, castShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildVillageHouse(kind, x, z, seed) {
  const group = new THREE.Group();
  group.name = `desa_house_${kind}_${seed}`;
  const wallColors = [0xe8d6b6, 0xd9e5d0, 0xe8c9a7, 0xd5dce5];
  const roofColors = [0x9b4938, 0x6f3430, 0x7f4b2b, 0x9b6040];
  const wall = makeMat(wallColors[seed % wallColors.length]);
  const roof = makeMat(roofColors[(seed * 3) % roofColors.length]);
  const wood = makeMat(0x65452d);
  const darkWood = makeMat(0x3e3025);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x5d8495, roughness: 0.2, metalness: 0.18, transmission: 0.05 });
  const trim = makeMat(0xf2e6d2);

  const width = kind === "joglo" ? 10 : 8.5;
  const depth = kind === "panggung" ? 8 : 7.5;
  const floorY = getTerrainHeight(x, z);
  group.position.set(x, floorY, z);

  if (kind === "panggung") {
    for (const px of [-width / 2 + 0.55, width / 2 - 0.55]) {
      for (const pz of [-depth / 2 + 0.55, depth / 2 - 0.55]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.1, 8), wood);
        post.position.set(px, 1.05, pz);
        post.castShadow = true;
        group.add(post);
      }
    }
    addBox(group, "rumah_panggung_floor", [width + 0.5, 0.32, depth + 0.5], darkWood, [0, 2.05, 0]);
  } else {
    addBox(group, "rumah_foundation", [width + 0.5, 0.28, depth + 0.5], makeMat(0x8a8b7e), [0, 0.14, 0]);
  }

  const baseY = kind === "panggung" ? 2.2 : 0.28;
  const wallHeight = kind === "joglo" ? 3.7 : 3.25;
  addBox(group, "house_walls", [width, wallHeight, depth], wall, [0, baseY + wallHeight / 2, 0]);

  // Deep roof silhouette: Joglo pyramid, village gable, or concrete hip roof.
  if (kind === "joglo") {
    const lower = new THREE.Mesh(new THREE.ConeGeometry(width * 0.78, 2.2, 4), roof);
    lower.position.set(0, baseY + wallHeight + 1.0, 0);
    lower.rotation.y = Math.PI / 4;
    lower.castShadow = true;
    group.add(lower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(width * 0.42, 1.6, 4), darkWood);
    cap.position.set(0, baseY + wallHeight + 2.55, 0);
    cap.rotation.y = Math.PI / 4;
    cap.castShadow = true;
    group.add(cap);
  } else {
    const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(width * 0.76, kind === "panggung" ? 2.5 : 2.1, 4), roof);
    roofMesh.position.set(0, baseY + wallHeight + 1.0, 0);
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.castShadow = true;
    group.add(roofMesh);
  }

  // Front porch, posts, door and paired windows.
  addBox(group, "front_veranda", [width * 0.72, 0.18, 2.0], trim, [0, baseY + 0.12, depth / 2 + 1.05]);
  for (const px of [-width * 0.32, width * 0.32]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.5, 8), wood);
    post.position.set(px, baseY + 1.35, depth / 2 + 1.6);
    post.castShadow = true;
    group.add(post);
  }
  addBox(group, "front_door", [1.15, 2.2, 0.12], wood, [0, baseY + 1.1, depth / 2 + 0.06]);
  for (const px of [-width * 0.29, width * 0.29]) {
    addBox(group, "front_window_frame", [1.55, 1.15, 0.13], darkWood, [px, baseY + 2.0, depth / 2 + 0.08]);
    addBox(group, "front_window_glass", [1.28, 0.9, 0.06], glass, [px, baseY + 2.0, depth / 2 + 0.16], false);
  }
  addBox(group, "roof_ridge", [0.18, 0.22, depth + 1.0], darkWood, [0, baseY + wallHeight + 1.45, 0]);
  group.traverse((o) => {
    if (o.isMesh) {
      o.userData.solid = true;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, width: width + 1.8, depth: depth + 2.4 };
}

function buildRicePaddy(group, x, z, width, depth, level, seed) {
  const base = getTerrainHeight(x, z);
  const water = makeMat(0x6daeb0, 0.23, 0.12);
  const soil = makeMat(0x765b39);
  const berm = makeMat(0x71934b);
  const paddy = new THREE.Group();
  paddy.position.set(x, base + level * 0.34, z);
  const plot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), water);
  plot.position.y = 0.06;
  plot.receiveShadow = true;
  paddy.add(plot);

  // Raised earthen borders and a narrow irrigation channel.
  for (const side of [-1, 1]) {
    const bund = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.38, 0.48), soil);
    bund.position.set(0, 0.18, side * (depth / 2 + 0.1));
    bund.castShadow = true;
    paddy.add(bund);
  }
  for (const side of [-1, 1]) {
    const bund = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, depth), berm);
    bund.position.set(side * (width / 2 + 0.1), 0.18, 0);
    bund.castShadow = true;
    paddy.add(bund);
  }

  const riceGeo = new THREE.ConeGeometry(0.11, 0.72, 5);
  const riceMat = makeMat(seed % 2 ? 0x8cae3d : 0x6f9d36);
  const count = Math.max(24, Math.floor((width * depth) / 3.8));
  const rice = new THREE.InstancedMesh(riceGeo, riceMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const col = i % Math.max(1, Math.floor(width / 0.8));
    const row = Math.floor(i / Math.max(1, Math.floor(width / 0.8)));
    dummy.position.set(
      -width / 2 + 0.55 + col * 0.8,
      0.42,
      -depth / 2 + 0.55 + row * 0.8
    );
    dummy.rotation.y = (i * 1.618 + seed) % (Math.PI * 2);
    dummy.scale.set(0.8, 0.75 + ((i * 7 + seed) % 5) * 0.12, 0.8);
    dummy.updateMatrix();
    rice.setMatrixAt(i, dummy.matrix);
  }
  rice.instanceMatrix.needsUpdate = true;
  rice.computeBoundingSphere();
  paddy.add(rice);
  group.add(paddy);
  return paddy;
}

export function buildVillageExpansion(mapGroup) {
  const village = new THREE.Group();
  village.name = "DESA_SUKAMAJU_EXPANSION";
  mapGroup.add(village);
  const colliders = [];

  // Three distinct village housing styles in two small residential lanes.
  const houses = [
    ["joglo", -146, -48], ["panggung", -164, -28], ["beton", -144, -8],
    ["beton", -184, 12], ["joglo", -160, 36], ["panggung", -194, 52],
    ["beton", -132, 70], ["joglo", -210, -18], ["panggung", -214, 28],
  ];
  houses.forEach(([kind, x, z], i) => {
    const built = buildVillageHouse(kind, x, z, i + 11);
    village.add(built.group);
    colliders.push({
      minX: x - built.width / 2,
      maxX: x + built.width / 2,
      minZ: z - built.depth / 2,
      maxZ: z + built.depth / 2,
    });
  });

  // Three separated rice-field blocks, each with stepped plots and irrigation ditches.
  const fieldBlocks = [
    { x: -172, z: -102, rows: 3, cols: 3, seed: 3 },
    { x: -222, z: -66, rows: 3, cols: 2, seed: 7 },
    { x: -222, z: 92, rows: 2, cols: 3, seed: 13 },
  ];
  fieldBlocks.forEach((block) => {
    for (let row = 0; row < block.rows; row++) {
      for (let col = 0; col < block.cols; col++) {
        const px = block.x + col * 17;
        const pz = block.z + row * 15;
        buildRicePaddy(village, px, pz, 14.5, 12.5, row + col, block.seed + row * 5 + col);
      }
    }
  });

  // Village lane and footpaths, plus drains and roadside lamps.
  const laneMat = makeMat(0x777b76, 0.92);
  const pathMat = makeMat(0xb8aa8a, 0.96);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(10, 184), laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.rotation.z = Math.PI / 2;
  lane.position.set(-176, getTerrainHeight(-176, 0) + 0.06, 0);
  lane.receiveShadow = true;
  village.add(lane);
  const footpath = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 150), pathMat);
  footpath.rotation.x = -Math.PI / 2;
  footpath.rotation.z = Math.PI / 2;
  footpath.position.set(-200, getTerrainHeight(-200, 0) + 0.07, 0);
  footpath.receiveShadow = true;
  village.add(footpath);

  const poleMat = makeMat(0x4b5563, 0.42, 0.65);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe8aa, emissive: 0xffcc66, emissiveIntensity: 0.55 });
  for (let z = -92; z <= 92; z += 23) {
    const pole = new THREE.Group();
    pole.position.set(-181, getTerrainHeight(-181, z), z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.5, 8), poleMat);
    stem.position.y = 2.75;
    pole.add(stem);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), poleMat);
    arm.position.set(0.8, 5.35, 0);
    pole.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampMat);
    bulb.position.set(1.6, 5.2, 0);
    pole.add(bulb);
    village.add(pole);
  }

  // Small irrigation canal linking rice plots.
  const canalMat = makeMat(0x428d9a, 0.22, 0.16);
  const canal = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 160), canalMat);
  canal.position.set(-239, getTerrainHeight(-239, 0) - 0.18, 0);
  village.add(canal);

  // Legacy village houses, mosque, shops and skyline blocks also receive simple solid footprints.
  for (const [x, z] of [[-26, -24], [-74, -26], [-88, -22], [-66, -46], [-28, 22], [-96, 18]]) {
    colliders.push({ minX: x - 4.6, maxX: x + 4.6, minZ: z - 4.2, maxZ: z + 4.2 });
  }
  colliders.push({ minX: -60, maxX: -36, minZ: -43, maxZ: -13 }); // Masjid Al-Ikhlas
  for (const [x, z, w, d] of [[48, -24, 15, 11], [68, -24, 14, 11], [48, 24, 14, 10], [68, 25, 16, 12]]) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }
  for (const [x, z, w, d] of [[118, -58, 16, 16], [186, -54, 18, 18], [192, -22, 16, 15], [192, 24, 17, 17], [166, 30, 15, 15], [148, 60, 18, 16], [118, 66, 16, 15], [64, -56, 15, 14], [42, -56, 14, 14], [220, -40, 20, 18], [220, 10, 20, 18], [214, 52, 18, 16]]) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }
  colliders.push({ minX: 138, maxX: 158, minZ: -58, maxZ: -38 }); // Monas base

  // New outer Jakarta district: apartments, offices, shop houses, sidewalks and a new boulevard.
  const city = new THREE.Group();
  city.name = "JAKARTA_OUTER_DISTRICT";
  mapGroup.add(city);
  const asphalt = makeMat(0x424b55, 0.96);
  const sidewalk = makeMat(0xb8bec4, 0.9);
  const glassFacade = [
    makeMat(0x58768d, 0.28, 0.48),
    makeMat(0x7f929d, 0.34, 0.34),
    makeMat(0x8c806f, 0.62, 0.16),
  ];
  const districtRoad = new THREE.Mesh(new THREE.PlaneGeometry(15, 210), asphalt);
  districtRoad.rotation.x = -Math.PI / 2;
  districtRoad.position.set(238, 0.055, 0);
  districtRoad.receiveShadow = true;
  city.add(districtRoad);
  for (const side of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 210), sidewalk);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(238 + side * 9.1, 0.09, 0);
    walk.receiveShadow = true;
    city.add(walk);
  }

  const districtBuildings = [
    [214, -104, 18, 28, 17], [258, -100, 20, 38, 18],
    [214, -62, 16, 34, 15], [258, -52, 18, 31, 16],
    [214, -12, 19, 46, 18], [258, 2, 20, 42, 18],
    [214, 48, 17, 32, 16], [258, 58, 18, 37, 16],
    [214, 96, 18, 25, 16], [258, 100, 17, 29, 16],
  ];
  districtBuildings.forEach(([x, z, w, h, d], i) => {
    const building = new THREE.Group();
    building.position.set(x, getTerrainHeight(x, z), z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassFacade[i % glassFacade.length]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    building.add(body);
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 2.4, d + 1.2), makeMat(0x9ca3af));
    podium.position.y = 1.2;
    podium.castShadow = true;
    building.add(podium);
    for (let floor = 1; floor < Math.floor(h / 3.2); floor++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.075, d + 0.08), makeMat(0xd4dce2, 0.45, 0.25));
      band.position.y = floor * 3.2;
      building.add(band);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.8, d * 0.72), makeMat(0x303b48, 0.58, 0.22));
    roof.position.y = h + 0.35;
    building.add(roof);
    city.add(building);
    colliders.push({ minX: x - w / 2 - 0.6, maxX: x + w / 2 + 0.6, minZ: z - d / 2 - 0.6, maxZ: z + d / 2 + 0.6 });
  });

  // Ground-level shop rows make the district feel like a lived-in Indonesian city.
  for (let i = 0; i < 4; i++) {
    const x = 226 + i * 8.2;
    const z = 82;
    const shop = new THREE.Group();
    shop.position.set(x, 0, z);
    addBox(shop, "ruko_body", [7.2, 5.4, 9], makeMat([0xf1e5d1, 0xe2e8f0, 0xf3d5b5, 0xd7e8df][i]), [0, 2.7, 0]);
    addBox(shop, "ruko_storefront", [5.8, 2.3, 0.12], makeMat(0x39566b, 0.28, 0.35), [0, 1.7, 4.56], false);
    addBox(shop, "ruko_sign", [5.8, 0.7, 0.16], makeMat([0xdc2626, 0x2563eb, 0x15803d, 0xd97706][i]), [0, 4.3, 4.58]);
    city.add(shop);
    colliders.push({ minX: x - 3.8, maxX: x + 3.8, minZ: z - 4.8, maxZ: z + 4.8 });
  }

  return { colliders, village, city };
}

// Procedural, rigged NPCs: each role gets distinct clothing, silhouette and accessories.
export function buildDistinctNpc({ role = "villager", color = 0x16a34a, variant = 0 } = {}) {
  const root = new THREE.Group();
  root.name = `npc_${role}_${variant}`;
  const skin = makeMat([0xd8a27d, 0xb97d59, 0xe2b28e, 0x986548][variant % 4]);
  const shirtColor = role === "police" ? 0x1e3a8a
    : role === "military" ? 0x4d5b3d
    : role === "farmer" ? 0x9b6a2f
    : color;
  const shirt = makeMat(shirtColor);
  const pants = makeMat(role === "police" ? 0x172554 : role === "military" ? 0x4b543b : 0x334155);
  const shoes = makeMat(0x252525, 0.78);
  const hair = makeMat([0x1f1714, 0x38251b, 0x161616, 0x6b3e24][variant % 4]);
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const pelvis = addBox(hips, "pelvis", [0.36, 0.2, 0.24], pants, [0, 0, 0]);
  const torso = new THREE.Group();
  torso.position.y = 0.1;
  hips.add(torso);
  addBox(torso, "shirt", [0.46, 0.56, 0.27], shirt, [0, 0.27, 0]);
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  torso.add(headPivot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), skin);
  head.position.y = 0.14;
  head.castShadow = true;
  headPivot.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairCap.position.y = 0.17;
  headPivot.add(hairCap);

  const makeLeg = (side) => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.115, -0.08, 0);
    hips.add(upper);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.42, 9), pants);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    upper.add(thigh);
    const lower = new THREE.Group();
    lower.position.y = -0.42;
    upper.add(lower);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.055, 0.39, 9), pants);
    shin.position.y = -0.195;
    shin.castShadow = true;
    lower.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.24), shoes);
    foot.position.set(0, -0.39, 0.04);
    foot.castShadow = true;
    lower.add(foot);
    return { upper, lower };
  };
  const makeArm = (side) => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.27, 0.52, 0);
    torso.add(upper);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.066, 0.25, 9), shirt);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    upper.add(sleeve);
    const forearm = new THREE.Group();
    forearm.position.y = -0.24;
    upper.add(forearm);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.22, 9), skin);
    arm.position.y = -0.11;
    arm.castShadow = true;
    forearm.add(arm);
    return { upper, forearm };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Distinct accessories: farmer straw hat, police cap, military helmet, or casual hair silhouette.
  if (role === "farmer") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.045, 14), makeMat(0xb88a42));
    brim.position.y = 0.19;
    headPivot.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.18, 12), makeMat(0xc39a51));
    crown.position.y = 0.29;
    headPivot.add(crown);
  } else if (role === "police") {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.3), makeMat(0x172554));
    cap.position.y = 0.29;
    headPivot.add(cap);
    addBox(torso, "police_badge", [0.09, 0.13, 0.025], makeMat(0xfacc15, 0.32, 0.6), [-0.11, 0.36, 0.15]);
  } else if (role === "military") {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), makeMat(0x596447));
    helmet.position.y = 0.23;
    headPivot.add(helmet);
    addBox(torso, "tactical_vest", [0.48, 0.32, 0.29], makeMat(0x596447), [0, 0.24, 0.02]);
  } else if (variant % 3 === 1) {
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hair);
    hairBack.scale.set(1, 1.1, 0.8);
    hairBack.position.set(0, 0.11, -0.08);
    headPivot.add(hairBack);
  } else if (variant % 3 === 2) {
    const hijab = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), makeMat(0x8b5cf6));
    hijab.scale.set(1.0, 1.12, 1.0);
    hijab.position.y = 0.12;
    headPivot.add(hijab);
  }

  root.userData.animRig = { hips, torso, headPivot, leftLeg, rightLeg, leftArm, rightArm, phase: variant * 1.73 };
  root.userData.role = role;
  root.userData.home = new THREE.Vector3();
  root.userData.phase = variant * 1.73;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

export function animateDistinctNpc(npc, dt, time, moving = true) {
  const rig = npc.userData.animRig;
  if (!rig) return;
  const phase = time * (moving ? 6.6 : 1.6) + rig.phase;
  const stride = moving ? 0.62 : 0.035;
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  rig.leftLeg.upper.rotation.x = s * stride;
  rig.rightLeg.upper.rotation.x = -s * stride;
  rig.leftLeg.lower.rotation.x = Math.max(0, -s) * (moving ? 0.62 : 0.02);
  rig.rightLeg.lower.rotation.x = Math.max(0, s) * (moving ? 0.62 : 0.02);
  rig.leftArm.upper.rotation.x = -s * (moving ? 0.48 : 0.045);
  rig.rightArm.upper.rotation.x = s * (moving ? 0.48 : 0.045);
  rig.leftArm.upper.rotation.z = -0.08;
  rig.rightArm.upper.rotation.z = 0.08;
  rig.torso.rotation.z = c * (moving ? 0.025 : 0.012);
  rig.torso.position.y = 0.1 + Math.abs(c) * (moving ? 0.025 : 0.012);
  rig.headPivot.rotation.y = Math.sin(time * 0.55 + rig.phase) * 0.12;
}

export function resolveVillageCollision(x, z, colliders, radius = 0.42) {
  let nextX = x;
  let nextZ = z;
  for (const box of colliders) {
    const insideX = nextX > box.minX - radius && nextX < box.maxX + radius;
    const insideZ = nextZ > box.minZ - radius && nextZ < box.maxZ + radius;
    if (!insideX || !insideZ) continue;
    const pushLeft = Math.abs(nextX - (box.minX - radius));
    const pushRight = Math.abs((box.maxX + radius) - nextX);
    const pushNear = Math.abs(nextZ - (box.minZ - radius));
    const pushFar = Math.abs((box.maxZ + radius) - nextZ);
    const smallest = Math.min(pushLeft, pushRight, pushNear, pushFar);
    if (smallest === pushLeft) nextX = box.minX - radius;
    else if (smallest === pushRight) nextX = box.maxX + radius;
    else if (smallest === pushNear) nextZ = box.minZ - radius;
    else nextZ = box.maxZ + radius;
  }
  return { x: nextX, z: nextZ };
}
