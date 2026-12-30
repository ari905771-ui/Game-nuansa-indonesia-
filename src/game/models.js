import * as THREE from "three";
import { createTruckSideTexture, createTireTreadTexture, createContactShadowTexture, createCamoTexture, createIndonesiaFlagTexture } from "./textures.js";

export function buildMonsterTruck(maxAniso = 4) {
  const truck = new THREE.Group();
  truck.name = "monster_truck";

  const sideTex = createTruckSideTexture(maxAniso);
  const treadTex = createTireTreadTexture(maxAniso);
  const shadowTex = createContactShadowTexture();

  const greenPaint = new THREE.MeshStandardMaterial({
    color: 0x229922,
    roughness: 0.28,
    metalness: 0.38,
  });
  const greenSideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.3,
    metalness: 0.32,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.52,
    metalness: 0.72,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.2,
    metalness: 0.9,
  });
  const rimGreen = new THREE.MeshStandardMaterial({
    color: 0x2eb82e,
    roughness: 0.3,
    metalness: 0.55,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    map: treadTex,
    color: 0x262629,
    roughness: 0.9,
    metalness: 0.05,
  });
  const tireSideMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c1e,
    roughness: 0.88,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182530,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffe49c,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  // Ground contact shadow plane
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 7.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.78 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  truck.add(shadowPlane);

  // Suspension chassis group (bounces gently while driving)
  const chassis = new THREE.Group();
  truck.add(chassis);

  // Lower frame rails & axles
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 4.7), darkMetal);
  frame.position.set(0, 1.38, 0);
  frame.castShadow = true;
  chassis.add(frame);

  for (const z of [-1.62, 1.62]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 12), darkMetal);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.96, z);
    axle.castShadow = true;
    truck.add(axle);

    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), darkMetal);
    diff.position.set(0, 0.96, z);
    truck.add(diff);

    // Dual coil shocks linking axle to frame
    for (const x of [-0.92, 0.92]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), rimGreen);
      shock.position.set(x, 1.32, z);
      shock.rotation.z = x > 0 ? 0.18 : -0.18;
      chassis.add(shock);
    }
  }

  // Main lifted pickup body with DRAKE livery on left & right sides
  const bodyMaterials = [
    greenSideMat, // +x right
    greenSideMat, // -x left
    greenPaint,   // +y top
    darkMetal,    // -y bottom
    greenPaint,   // +z front
    greenPaint,   // -z back
  ];
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.95, 5.15), bodyMaterials);
  mainBody.position.set(0, 1.98, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassis.add(mainBody);

  // Hood bulge
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 1.65), greenPaint);
  hood.position.set(0, 2.52, 1.48);
  hood.castShadow = true;
  chassis.add(hood);

  // Cab roof & angled windshield
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.92, 2.05), greenPaint);
  cab.position.set(0, 2.9, -0.1);
  cab.castShadow = true;
  cab.receiveShadow = true;
  chassis.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.66, 0.08), glassMat);
  windshield.position.set(0, 2.86, 0.96);
  windshield.rotation.x = -0.22;
  chassis.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.56, 0.08), glassMat);
  rearGlass.position.set(0, 2.88, -1.14);
  chassis.add(rearGlass);

  // Side cab windows
  for (const sx of [-1.14, 1.14]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.48), glassMat);
    sw.position.set(sx, 2.88, -0.1);
    chassis.add(sw);
  }

  // Chrome rollbar & bed bars
  for (const sx of [-0.92, 0.92]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.05, 8), chrome);
    bar.position.set(sx, 2.82, -1.78);
    bar.rotation.x = -0.45;
    bar.castShadow = true;
    chassis.add(bar);

    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.92, 8), chrome);
    upright.position.set(sx, 2.85, -1.25);
    chassis.add(upright);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.92, 8), chrome);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 3.28, -1.25);
  chassis.add(topBar);

  // Twin chrome roof spotlights
  for (const sx of [-0.55, 0.55]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 12), darkMetal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 3.44, -1.18);
    chassis.add(pod);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), headlightMat);
    lens.position.set(sx, 3.44, -1.09);
    chassis.add(lens);
  }

  // Front grille, heavy bull-bar bumper, headlights, rear bumper & taillights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.52, 0.1), darkMetal);
  grille.position.set(0, 2.02, 2.6);
  chassis.add(grille);

  for (const sx of [-1.0, 1.0]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.08), headlightMat);
    hl.position.set(sx, 2.06, 2.61);
    chassis.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.08), taillightMat);
    tl.position.set(sx, 2.02, -2.6);
    chassis.add(tl);
  }

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.28, 0.34), darkMetal);
  frontBumper.position.set(0, 1.56, 2.68);
  frontBumper.castShadow = true;
  chassis.add(frontBumper);

  const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.46, 0.1), chrome);
  bullBar.position.set(0, 1.88, 2.84);
  chassis.add(bullBar);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.26, 0.3), darkMetal);
  rearBumper.position.set(0, 1.54, -2.66);
  rearBumper.castShadow = true;
  chassis.add(rearBumper);

  // Flared black wheel arches
  for (const sx of [-1.22, 1.22]) {
    for (const sz of [-1.62, 1.62]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 1.68), darkMetal);
      flare.position.set(sx, 2.26, sz);
      chassis.add(flare);
    }
  }

  // Dual chrome side exhaust pipes
  for (const sx of [-1.24, 1.24]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 10), chrome);
    pipe.position.set(sx, 1.38, -0.2);
    pipe.rotation.x = Math.PI / 2;
    chassis.add(pipe);
  }

  // Giant monster truck wheels (front pair steerable via knuckle groups!)
  const wheelGroups = [];
  const frontSteerGroups = [];
  const wheelPositions = [
    { x: -1.62, z: 1.62, front: true },
    { x: 1.62, z: 1.62, front: true },
    { x: -1.62, z: -1.62, front: false },
    { x: 1.62, z: -1.62, front: false },
  ];

  for (const wp of wheelPositions) {
    const knuckle = new THREE.Group();
    knuckle.position.set(wp.x, 0.96, wp.z);
    truck.add(knuckle);
    if (wp.front) frontSteerGroups.push(knuckle);

    const wheelSpin = new THREE.Group();
    knuckle.add(wheelSpin);
    wheelGroups.push(wheelSpin);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.96, 0.78, 22),
      [tireMat, tireSideMat, tireSideMat]
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheelSpin.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.82, 14), rimGreen);
    rim.rotation.z = Math.PI / 2;
    wheelSpin.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.86, 10), chrome);
    hub.rotation.z = Math.PI / 2;
    wheelSpin.add(hub);

    // 5 lug bolts
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.07), darkMetal);
      lug.position.set(0, Math.cos(a) * 0.28, Math.sin(a) * 0.28);
      wheelSpin.add(lug);
    }
  }

  return { group: truck, chassis, wheelGroups, frontSteerGroups };
}

export function buildWeaponMesh(type) {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x202429, roughness: 0.4, metalness: 0.82 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0x7c6548, roughness: 0.55, metalness: 0.15 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0da, roughness: 0.22, metalness: 0.92 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.82, metalness: 0.08 });

  if (type === "rifle") {
    // Assault rifle styled like the tan/brown carbine in Screenshot 2
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.46), tanPolymer);
    receiver.castShadow = true;
    g.add(receiver);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.34, 8), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.36);
    g.add(barrel);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.025, 0.36), darkMetal);
    rail.position.set(0, 0.065, 0.06);
    g.add(rail);

    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.17, 0.075), darkMetal);
    mag.position.set(0, -0.1, 0.06);
    mag.rotation.x = -0.18;
    g.add(mag);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.055), gripMat);
    grip.position.set(0, -0.09, -0.09);
    grip.rotation.x = 0.25;
    g.add(grip);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.22), tanPolymer);
    stock.position.set(0, -0.01, -0.31);
    g.add(stock);

    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.038, 0.08), darkMetal);
    sight.position.set(0, 0.095, -0.02);
    g.add(sight);

    // Muzzle flash sprite (hidden by default)
    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.92 })
    );
    flash.position.set(0, 0.02, 0.56);
    flash.visible = false;
    flash.name = "muzzleFlash";
    g.add(flash);
  } else if (type === "pistol") {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.06, 0.24), darkMetal);
    slide.position.set(0, 0.035, 0.06);
    slide.castShadow = true;
    g.add(slide);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.08, 8), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.038, 0.2);
    g.add(barrel);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.13, 0.055), gripMat);
    grip.position.set(0, -0.045, -0.02);
    grip.rotation.x = 0.22;
    g.add(grip);

    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.92 })
    );
    flash.position.set(0, 0.038, 0.28);
    flash.visible = false;
    flash.name = "muzzleFlash";
    g.add(flash);
  } else if (type === "knife") {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.04, 0.14), gripMat);
    handle.position.set(0, 0, -0.05);
    g.add(handle);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.02), darkMetal);
    guard.position.set(0, 0, 0.03);
    g.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.23), steel);
    blade.position.set(0, 0, 0.155);
    blade.castShadow = true;
    g.add(blade);
  }

  return g;
}

export function buildFallbackHumanoid() {
  const root = new THREE.Group();
  root.name = "fallback_carter";

  // Styled close to Screenshot 2: pale pink-white shirt, light khaki pants, teal sneakers, ginger hair
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b391, roughness: 0.72, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xc95524, roughness: 0.85, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf4e4ea, roughness: 0.88, metalness: 0.0 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0xd0cbb8, roughness: 0.92, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x267580, roughness: 0.78, metalness: 0.05 });

  // Soft radial contact shadow
  const shadowTex = createContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Articulated rig nodes matching our universal bone map keys
  const hips = new THREE.Group();
  hips.position.y = 0.93;
  root.add(hips);

  const spine = new THREE.Group();
  spine.position.y = 0.12;
  hips.add(spine);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.24), shirtMat);
  chest.position.y = 0.22;
  chest.castShadow = true;
  chest.receiveShadow = true;
  spine.add(chest);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.23), pantsMat);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  hips.add(pelvis);

  const neck = new THREE.Group();
  neck.position.y = 0.46;
  spine.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.12;
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.y = 0.1;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.scale.set(0.96, 1.06, 1.02);
  hair.position.set(0, 0.125, -0.015);
  hair.castShadow = true;
  head.add(hair);

  // Legs
  function makeLeg(side) {
    const upLeg = new THREE.Group();
    upLeg.position.set(side * 0.115, -0.02, 0);
    hips.add(upLeg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.44, 10), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    upLeg.add(thigh);

    const lowLeg = new THREE.Group();
    lowLeg.position.y = -0.44;
    upLeg.add(lowLeg);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, 0.4, 10), pantsMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    lowLeg.add(shin);

    const foot = new THREE.Group();
    foot.position.y = -0.4;
    lowLeg.add(foot);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.095, 0.25), shoeMat);
    shoe.position.set(0, -0.03, 0.055);
    shoe.castShadow = true;
    foot.add(shoe);

    return { upLeg, lowLeg, foot };
  }

  // Arms
  function makeArm(side) {
    const upperArm = new THREE.Group();
    upperArm.position.set(side * 0.265, 0.39, 0);
    spine.add(upperArm);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.18, 10), shirtMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    upperArm.add(sleeve);

    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.18, 10), skinMat);
    bicep.position.y = -0.24;
    bicep.castShadow = true;
    upperArm.add(bicep);

    const foreArm = new THREE.Group();
    foreArm.position.y = -0.32;
    upperArm.add(foreArm);

    const armLow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.28, 10), skinMat);
    armLow.position.y = -0.14;
    armLow.castShadow = true;
    foreArm.add(armLow);

    const hand = new THREE.Group();
    hand.position.y = -0.28;
    foreArm.add(hand);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.055), skinMat);
    palm.position.y = -0.035;
    hand.add(palm);

    return { upperArm, foreArm, hand };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  return {
    root,
    bones: {
      hips,
      spine,
      neck,
      head,
      leftUpperArm: leftArm.upperArm,
      leftForeArm: leftArm.foreArm,
      leftHand: leftArm.hand,
      rightUpperArm: rightArm.upperArm,
      rightForeArm: rightArm.foreArm,
      rightHand: rightArm.hand,
      leftUpLeg: leftLeg.upLeg,
      leftLeg: leftLeg.lowLeg,
      leftFoot: leftLeg.foot,
      rightUpLeg: rightLeg.upLeg,
      rightLeg: rightLeg.lowLeg,
      rightFoot: rightLeg.foot,
    },
    weaponMount: rightArm.hand,
  };
}

export function buildNpc(colorHex) {
  const npc = new THREE.Group();
  const shirt = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a07b, roughness: 0.75 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x261c17, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirt);
  body.position.y = 1.18;
  body.castShadow = true;
  npc.add(body);

  const legs = [];
  const arms = [];
  for (const sx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.85, 8), pants);
    leg.position.set(sx, 0.43, 0);
    leg.castShadow = true;
    npc.add(leg);
    legs.push(leg);
  }
  for (const sx of [-0.27, 0.27]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.56, 8), shirt);
    arm.position.set(sx, 1.16, 0);
    arm.castShadow = true;
    npc.add(arm);
    arms.push(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  head.position.y = 1.62;
  head.castShadow = true;
  npc.add(head);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = 1.64;
  npc.add(cap);
  npc.userData.animationParts = { legs, arms, body, head };

  return npc;
}

export function buildCoinPickup() {
  const g = new THREE.Group();
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xaa7700,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.2,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), coinMat);
  coin.rotation.x = Math.PI / 2;
  coin.castShadow = true;
  g.add(coin);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.04, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.9, roughness: 0.15 })
  );
  g.add(ring);
  return g;
}

export function buildCityCar({ colorHex = 0x2563eb, isPolice = false, isTaxi = false } = {}) {
  const car = new THREE.Group();
  const bodyColor = isPolice ? 0x1e293b : isTaxi ? 0xeab308 : colorHex;
  const paint = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.3, metalness: 0.48 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.08, metalness: 0.18, clearcoat: 1 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8d6, emissive: 0xffe59c, emissiveIntensity: 0.85 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.7 });

  const shadowTex = createContactShadowTexture();
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  car.add(sh);

  const chassis = new THREE.Group();
  car.add(chassis);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 4.35), paint);
  lower.position.y = 0.72;
  lower.castShadow = true;
  lower.receiveShadow = true;
  chassis.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.66, 2.2), isPolice ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }) : paint);
  cabin.position.set(0, 1.36, -0.15);
  cabin.castShadow = true;
  chassis.add(cabin);

  // Police POLRI yellow/orange stripe
  if (isPolice) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.16, 2.9),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 })
    );
    stripe.position.set(0, 0.72, 0);
    chassis.add(stripe);
  }

  // Windshield & rear glass
  const fGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 0.08), glass);
  fGlass.position.set(0, 1.33, 0.96);
  fGlass.rotation.x = -0.25;
  chassis.add(fGlass);
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 0.08), glass);
  rGlass.position.set(0, 1.33, -1.26);
  rGlass.rotation.x = 0.25;
  chassis.add(rGlass);

  // Bumpers & lights
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), hlMat);
    hl.position.set(sx, 0.76, 2.18);
    chassis.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.08), tlMat);
    tl.position.set(sx, 0.78, -2.18);
    chassis.add(tl);
  }
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.18), trim);
  fBump.position.set(0, 0.42, 2.2);
  chassis.add(fBump);

  // Police flashing siren lightbar
  let sirenLeft = null;
  let sirenRight = null;
  if (isPolice) {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.26), trim);
    barBase.position.set(0, 1.72, 0.05);
    chassis.add(barBase);
    sirenLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4 })
    );
    sirenLeft.position.set(-0.34, 1.78, 0.05);
    chassis.add(sirenLeft);
    sirenRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.12, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.4 })
    );
    sirenRight.position.set(0.34, 1.78, 0.05);
    chassis.add(sirenRight);
  }

  // Taxi roof sign
  if (isTaxi) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.65 })
    );
    sign.position.set(0, 1.78, -0.05);
    chassis.add(sign);
  }

  const wheelGroups = [];
  const frontSteerGroups = [];
  for (const wp of [
    { x: -0.96, z: 1.32, front: true },
    { x: 0.96, z: 1.32, front: true },
    { x: -0.96, z: -1.32, front: false },
    { x: 0.96, z: -1.32, front: false },
  ]) {
    const kn = new THREE.Group();
    kn.position.set(wp.x, 0.38, wp.z);
    car.add(kn);
    if (wp.front) frontSteerGroups.push(kn);
    const spin = new THREE.Group();
    kn.add(spin);
    wheelGroups.push(spin);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    spin.add(rim);
  }

  return { group: car, chassis, wheelGroups, frontSteerGroups, sirenLeft, sirenRight };
}

export function buildMotorcycle(colorHex = 0xdc2626, style = "sport") {
  const bike = new THREE.Group();
  const isScooter = style === "scooter";
  const isTrail = style === "dirt";
  const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.55 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.88 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.88 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.82 });
  const signal = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x7c2d12, emissiveIntensity: 0.35 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.8 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8d6, emissive: 0xffe49c, emissiveIntensity: 0.9 });
  const chassis = new THREE.Group();
  bike.add(chassis);
  const wheelRadius = isTrail ? 0.36 : isScooter ? 0.27 : 0.31;
  const frontZ = isScooter ? 0.72 : 0.78;
  const rearZ = isScooter ? -0.72 : -0.78;

  const addRod = (parent, start, end, radius, material, segments = 8) => {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const dir = b.clone().sub(a);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), segments), material);
    rod.position.copy(a).add(b).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    rod.castShadow = true;
    parent.add(rod);
    return rod;
  };

  const tank = new THREE.Mesh(isScooter ? new THREE.BoxGeometry(0.42, 0.58, 0.5) : new THREE.BoxGeometry(0.38, 0.36, 0.92), paint);
  tank.position.set(0, isScooter ? 0.83 : 0.86, isScooter ? 0.12 : 0.14);
  tank.castShadow = true;
  chassis.add(tank);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, isTrail ? 0.88 : 0.72), dark);
  seat.position.set(0, 0.78, -0.44);
  chassis.add(seat);
  const fairing = new THREE.Mesh(isScooter ? new THREE.BoxGeometry(0.48, 0.72, 0.38) : new THREE.BoxGeometry(0.42, 0.44, 0.56), paint);
  fairing.position.set(0, isScooter ? 0.78 : 0.88, isScooter ? 0.58 : 0.66);
  fairing.rotation.x = isScooter ? -0.12 : 0.28;
  fairing.castShadow = true;
  chassis.add(fairing);

  if (isScooter) {
    const footboard = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.72), dark);
    footboard.position.set(0, 0.43, -0.02);
    chassis.add(footboard);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.2), paint);
    apron.position.set(0, 0.65, 0.62);
    chassis.add(apron);
  }

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(isScooter ? 0.13 : 0.11, 12, 10), hlMat);
  headlight.position.set(0, 0.92, 0.95);
  chassis.add(headlight);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.56), dark);
  engine.position.set(0, 0.48, 0.05);
  engine.castShadow = true;
  chassis.add(engine);
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.34), alloy);
    fin.position.set(0, 0.38 + i * 0.065, 0.02);
    chassis.add(fin);
  }

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 10), chrome);
  exhaust.rotation.x = Math.PI / 2 - 0.18;
  exhaust.position.set(0.22, 0.46, -0.46);
  chassis.add(exhaust);
  addRod(chassis, [-0.16, 0.48, -0.58], [-0.12, 0.78, 0.42], 0.055, chrome);
  addRod(chassis, [0.16, 0.48, -0.58], [0.12, 0.78, 0.42], 0.055, chrome);
  addRod(chassis, [-0.12, 0.42, -0.62], [-0.12, 0.78, -0.42], 0.045, alloy);
  addRod(chassis, [0.12, 0.42, -0.62], [0.12, 0.78, -0.42], 0.045, alloy);
  for (const sx of [-0.12, 0.12]) {
    addRod(chassis, [sx, 1.02, 0.48], [sx, wheelRadius + 0.06, frontZ], 0.045, chrome);
    const forkGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.42, 8), paint);
    forkGuard.position.set(sx, 0.84, 0.58);
    forkGuard.rotation.x = -0.18;
    chassis.add(forkGuard);
  }

  const frontGuard = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), paint);
  frontGuard.scale.set(0.62, 0.12, 0.72);
  frontGuard.position.set(0, wheelRadius + 0.32, frontZ);
  chassis.add(frontGuard);
  const rearGuard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.7), paint);
  rearGuard.position.set(0, 0.72, -0.86);
  chassis.add(rearGuard);
  for (const sx of [-0.32, 0.32]) {
    addRod(chassis, [sx * 0.55, 1.14, 0.48], [sx, 1.32, 0.72], 0.025, chrome);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), dark);
    mirror.scale.set(1.35, 0.72, 0.3);
    mirror.position.set(sx, 1.32, 0.72);
    chassis.add(mirror);
    const blinker = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), signal);
    blinker.position.set(sx * 0.92, 0.86, 0.88);
    chassis.add(blinker);
  }
  const rearLight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), tailLamp);
  rearLight.position.set(0, 0.91, -0.91);
  chassis.add(rearLight);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.76, 10), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, isTrail ? 1.24 : 1.16, 0.58);
  chassis.add(bar);

  const wheelGroups = [];
  const frontSteerGroups = [];
  for (const wp of [{ z: frontZ, front: true }, { z: rearZ, front: false }]) {
    const kn = new THREE.Group();
    kn.position.set(0, wheelRadius + 0.05, wp.z);
    bike.add(kn);
    if (wp.front) frontSteerGroups.push(kn);
    const spin = new THREE.Group();
    kn.add(spin);
    wheelGroups.push(spin);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, isTrail ? 0.105 : 0.09, 12, 24), rubber);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius * 0.72, 0.026, 8, 20), alloy);
    rim.rotation.y = Math.PI / 2;
    spin.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12), chrome);
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.42, wheelRadius * 0.42, 0.035, 20), alloy);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.095;
    spin.add(disc);
    for (let spoke = 0; spoke < 8; spoke++) {
      const a = (spoke / 8) * Math.PI * 2;
      addRod(spin, [0, 0, 0], [0, Math.cos(a) * wheelRadius * 0.68, Math.sin(a) * wheelRadius * 0.68], 0.009, chrome, 5);
    }
  }
  addRod(bike, [0.16, 0.4, -0.4], [0.2, 0.05, -0.25], 0.025, chrome, 6);
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 5, 24), dark);
  chain.scale.set(1, 0.7, 1.8);
  chain.position.set(0.18, 0.4, -0.48);
  bike.add(chain);
  return { group: bike, chassis, wheelGroups, frontSteerGroups };
}

export function buildSpeedboat(maxAniso = 4) {
  const boat = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.18 });
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.45 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.1, transmission: 0.35, transparent: true, opacity: 0.75 });
  const flagTex = createIndonesiaFlagTexture(maxAniso);

  const chassis = new THREE.Group();
  boat.add(chassis);

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 5.4), white);
  hull.position.y = 0.25;
  hull.castShadow = true;
  chassis.add(hull);

  // Pointed bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.2, 4), white);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.5);
  bow.position.set(0, 0.25, 3.6);
  bow.castShadow = true;
  chassis.add(bow);

  // Indonesian red hull accent stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.24, 5.2), red);
  stripe.position.y = 0.42;
  chassis.add(stripe);

  // Cabin canopy + windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.1), glass);
  windshield.position.set(0, 1.02, 0.9);
  windshield.rotation.x = -0.35;
  chassis.add(windshield);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 1.9), white);
  roof.position.set(0, 1.48, -0.1);
  chassis.add(roof);

  // Rear outboard motor
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.82, 0.52), dark);
  motor.position.set(0, 0.38, -2.92);
  chassis.add(motor);

  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.08), dark);
  prop.position.set(0, -0.12, -3.15);
  chassis.add(prop);

  // Mini Indonesian flag on stern
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6), dark);
  pole.position.set(0.85, 1.3, -2.3);
  chassis.add(pole);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.48),
    new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })
  );
  flag.position.set(0.85, 1.72, -2.68);
  flag.rotation.y = Math.PI / 2;
  chassis.add(flag);

  return { group: boat, chassis, prop, wheelGroups: [], frontSteerGroups: [] };
}

export function buildHelicopter(maxAniso = 4) {
  const heli = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.32 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.72 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.25, clearcoat: 1 });
  const flagTex = createIndonesiaFlagTexture(maxAniso);

  const chassis = new THREE.Group();
  heli.add(chassis);

  // Main fuselage
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 4.4), white);
  body.position.set(0, 1.48, 0.2);
  body.castShadow = true;
  chassis.add(body);

  // Red-white Indonesian stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.5, 4.2), red);
  stripe.position.set(0, 1.25, 0.2);
  chassis.add(stripe);

  // Glass cockpit nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.06, 14, 12), glass);
  nose.scale.set(0.95, 0.78, 1.25);
  nose.position.set(0, 1.44, 2.35);
  chassis.add(nose);

  // Tail boom
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 5.2, 8), white);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 1.65, -4.4);
  tail.castShadow = true;
  chassis.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.95), red);
  fin.position.set(0, 2.25, -6.75);
  chassis.add(fin);

  const flagBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.56),
    new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })
  );
  flagBadge.position.set(1.09, 1.72, 0.2);
  flagBadge.rotation.y = Math.PI / 2;
  chassis.add(flagBadge);

  // Landing skids
  for (const sx of [-1.15, 1.15]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), dark);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.08, 0.3);
    chassis.add(skid);
    for (const sz of [-1.0, 1.5]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.92, 6), dark);
      strut.position.set(sx * 0.85, 0.48, sz);
      strut.rotation.z = sx > 0 ? 0.32 : -0.32;
      chassis.add(strut);
    }
  }

  // Main overhead spinning rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.58, 0.2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.65, 8), dark);
  mast.position.y = -0.15;
  mainRotor.add(mast);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.06, 0.34), dark);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 8.8), dark);
  b1.position.y = 0.2;
  b2.position.y = 0.2;
  mainRotor.add(b1, b2);
  heli.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.24, 2.25, -6.75);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.14), dark);
  tailRotor.add(tb);
  heli.add(tailRotor);

  return { group: heli, chassis, mainRotor, tailRotor, wheelGroups: [], frontSteerGroups: [] };
}

export function buildPoliceNpc() {
  const npc = new THREE.Group();
  const uniform = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.82 }); // POLRI dark brown-slate
  const vest = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a07b, roughness: 0.75 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.26), uniform);
  body.position.y = 1.18;
  body.castShadow = true;
  npc.add(body);

  const armor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.29), vest);
  armor.position.y = 1.24;
  npc.add(armor);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), badgeMat);
  badge.position.set(0.1, 1.3, 0.16);
  npc.add(badge);

  for (const sx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.85, 8), uniform);
    leg.position.set(sx, 0.43, 0);
    leg.castShadow = true;
    npc.add(leg);
  }
  for (const sx of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.56, 8), uniform);
    arm.position.set(sx, 1.16, 0);
    arm.castShadow = true;
    npc.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  head.position.y = 1.63;
  head.castShadow = true;
  npc.add(head);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.16, 0.1, 12), capMat);
  cap.position.y = 1.75;
  npc.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.18), capMat);
  brim.position.set(0, 1.71, 0.14);
  npc.add(brim);

  return npc;
}

export function buildMilitaryNpc(maxAniso = 4) {
  const npc = new THREE.Group();
  const camoTex = createCamoTexture(maxAniso);
  const camo = new THREE.MeshStandardMaterial({ map: camoTex, roughness: 0.88 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcf946d, roughness: 0.78 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x3f4f2f, roughness: 0.65 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.27), camo);
  body.position.y = 1.18;
  body.castShadow = true;
  npc.add(body);

  for (const sx of [-0.115, 0.115]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.84, 8), camo);
    leg.position.set(sx, 0.44, 0);
    leg.castShadow = true;
    npc.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.22), bootMat);
    boot.position.set(sx, 0.06, 0.04);
    npc.add(boot);
  }
  for (const sx of [-0.29, 0.29]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.56, 8), camo);
    arm.position.set(sx, 1.16, 0);
    arm.castShadow = true;
    npc.add(arm);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  head.position.y = 1.63;
  head.castShadow = true;
  npc.add(head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), helmetMat);
  helmet.position.y = 1.65;
  npc.add(helmet);

  // Rifle carried across front
  const rifle = buildWeaponMesh("rifle");
  rifle.scale.setScalar(0.85);
  rifle.position.set(0.24, 1.15, 0.25);
  npc.add(rifle);

  return npc;
}
