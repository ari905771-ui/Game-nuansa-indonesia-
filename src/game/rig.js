import * as THREE from "three";

// Reusable temp math objects (zero GC in loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vDown = new THREE.Vector3(0, -1, 0);
const _vFwd = new THREE.Vector3(0, 0, 1);
const _qDelta = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, "XYZ");
const _worldScale = new THREE.Vector3();


// Three-step cel shading shared by Carter and NPCs. Keeps source textures and skinning.
const animeGradient = new THREE.DataTexture(
  new Uint8Array([62, 62, 78, 255, 112, 112, 128, 255, 184, 184, 198, 255, 255, 255, 255, 255]),
  4, 1, THREE.RGBAFormat
);
animeGradient.magFilter = THREE.NearestFilter;
animeGradient.minFilter = THREE.NearestFilter;
animeGradient.generateMipmaps = false;
animeGradient.needsUpdate = true;
const animeMaterialCache = new WeakMap();

export function applyAnimeShader(root) {
  if (!root || root.userData?.animeShaderApplied) return root;
  root.userData = root.userData || {};
  root.userData.animeShaderApplied = true;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const convert = (source) => {
      if (!source || typeof source !== "object") return source;
      if (animeMaterialCache.has(source)) return animeMaterialCache.get(source);
      const toon = new THREE.MeshToonMaterial({
        map: source.map || null,
        color: source.color ? source.color.clone() : new THREE.Color(0xffffff),
        alphaMap: source.alphaMap || null,
        transparent: source.transparent || false,
        opacity: source.opacity ?? 1,
        side: source.side ?? THREE.FrontSide,
        vertexColors: source.vertexColors || false,
        emissive: source.emissive ? source.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: source.emissiveMap || null,
        normalMap: source.normalMap || null,
        normalScale: source.normalScale ? source.normalScale.clone() : new THREE.Vector2(1, 1),
        gradientMap: animeGradient,
        alphaTest: source.alphaTest || 0,
        depthWrite: source.depthWrite !== false,
      });
      toon.name = source.name ? source.name + "_AnimeCel" : "AnimeCel";
      toon.toneMapped = source.toneMapped !== false;
      animeMaterialCache.set(source, toon);
      return toon;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(convert) : convert(obj.material);
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  return root;
}

function cleanBoneName(name) {
  return (name || "")
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, "")
    .replace(/^def[-_]/, "")
    .replace(/^bip01[_\s]?/, "")
    .replace(/^armature[:_|/]?/, "")
    .replace(/^cc_base_/, "")
    .replace(/[\s:._-]+/g, "");
}

const BONE_PATTERNS = {
  hips: /^(hips|pelvis|root|hip)$/,
  spine: /^(spine|spine1|waist|abdomen|torso)$/,
  chest: /^(spine2|chest|upperchest|spine02|ribcage)$/,
  neck: /^(neck|neck01)$/,
  head: /^(head|head01)$/,
  leftShoulder: /^(leftshoulder|lshoulder|shoulderl|claviclel|leftclavicle)$/,
  rightShoulder: /^(rightshoulder|rshoulder|shoulderr|clavicler|rightclavicle)$/,
  leftUpperArm: /^(leftarm|leftupperarm|upperarml|arml|lupperarm|larm|leftupperarm01)$/,
  leftForeArm: /^(leftforearm|leftlowerarm|lowerarml|forearml|lforearm|llowerarm)$/,
  leftHand: /^(lefthand|handl|lhand|wristl)$/,
  rightUpperArm: /^(rightarm|rightupperarm|upperarmr|armr|rupperarm|rarm|rightupperarm01)$/,
  rightForeArm: /^(rightforearm|rightlowerarm|lowerarmr|forearmr|rforearm|rlowerarm)$/,
  rightHand: /^(righthand|handr|rhand|wristr)$/,
  leftUpLeg: /^(leftupleg|leftthigh|thighl|uplegl|lthigh|lupleg|leftupperleg)$/,
  leftLeg: /^(leftleg|leftcalf|leftshin|legl|calfl|shinl|lcalf|lleg|leftlowerleg)$/,
  leftFoot: /^(leftfoot|footl|lfoot|anklel)$/,
  rightUpLeg: /^(rightupleg|rightthigh|thighr|uplegr|rthigh|rupleg|rightupperleg)$/,
  rightLeg: /^(rightleg|rightcalf|rightshin|legr|calfr|shinr|rcalf|rleg|rightlowerleg)$/,
  rightFoot: /^(rightfoot|footr|rfoot|ankler)$/,
};

export function extractHumanoidBones(root) {
  const bones = {};
  const allBones = [];

  root.traverse((obj) => {
    if (obj.isBone || /bone|arm|leg|spine|hip|head|hand|foot|neck|thigh|calf/i.test(obj.name || "")) {
      allBones.push(obj);
    }
  });

  // Match strictly first (exact bone objects preferred)
  const sorted = [...allBones].sort((a, b) => (b.isBone ? 1 : 0) - (a.isBone ? 1 : 0));
  for (const obj of sorted) {
    const clean = cleanBoneName(obj.name);
    for (const [key, rx] of Object.entries(BONE_PATTERNS)) {
      if (!bones[key] && rx.test(clean)) {
        bones[key] = obj;
        break;
      }
    }
  }

  // Fallback substring matching for unusual auto-riggers (Tripo, Meshy, Sketchfab)
  const fallbackSub = [
    ["leftUpperArm", (c) => (c.includes("left") || c.endsWith("l")) && (c.includes("upperarm") || (c.includes("arm") && !c.includes("fore") && !c.includes("lower")))],
    ["rightUpperArm", (c) => (c.includes("right") || c.endsWith("r")) && (c.includes("upperarm") || (c.includes("arm") && !c.includes("fore") && !c.includes("lower")))],
    ["leftForeArm", (c) => (c.includes("left") || c.endsWith("l")) && (c.includes("forearm") || c.includes("lowerarm") || c.includes("elbow"))],
    ["rightForeArm", (c) => (c.includes("right") || c.endsWith("r")) && (c.includes("forearm") || c.includes("lowerarm") || c.includes("elbow"))],
    ["leftHand", (c) => (c.includes("left") || c.endsWith("l")) && c.includes("hand") && !c.includes("finger") && !c.includes("thumb") && !c.includes("index")],
    ["rightHand", (c) => (c.includes("right") || c.endsWith("r")) && c.includes("hand") && !c.includes("finger") && !c.includes("thumb") && !c.includes("index")],
    ["leftUpLeg", (c) => (c.includes("left") || c.endsWith("l")) && (c.includes("thigh") || c.includes("upleg") || c.includes("upperleg"))],
    ["rightUpLeg", (c) => (c.includes("right") || c.endsWith("r")) && (c.includes("thigh") || c.includes("upleg") || c.includes("upperleg"))],
    ["leftLeg", (c) => (c.includes("left") || c.endsWith("l")) && (c.includes("calf") || c.includes("shin") || c.includes("lowerleg") || c.includes("knee"))],
    ["rightLeg", (c) => (c.includes("right") || c.endsWith("r")) && (c.includes("calf") || c.includes("shin") || c.includes("lowerleg") || c.includes("knee"))],
    ["hips", (c) => c.includes("pelvis") || c.includes("hips")],
    ["head", (c) => c.includes("head") && !c.includes("top") && !c.includes("end")],
    ["spine", (c) => c.includes("spine") && !c.includes("spine2")],
  ];

  for (const obj of sorted) {
    if (!obj.isBone) continue;
    const clean = cleanBoneName(obj.name);
    for (const [key, testFn] of fallbackSub) {
      if (!bones[key] && testFn(clean)) {
        bones[key] = obj;
        break;
      }
    }
  }

  return bones;
}

// Rotate a bone in world space so its vector toward childBone aligns with desiredWorldDir
function alignBoneTowardWorldDir(bone, childBone, desiredWorldDir, blend = 1) {
  if (!bone || !bone.parent) return;
  bone.updateWorldMatrix(true, true);
  bone.getWorldPosition(_vA);
  if (childBone) {
    childBone.getWorldPosition(_vB);
  } else if (bone.children.length > 0) {
    bone.children[0].getWorldPosition(_vB);
  } else {
    return;
  }

  _vC.subVectors(_vB, _vA);
  if (_vC.lengthSq() < 1e-6) return;
  _vC.normalize();

  const targetDir = desiredWorldDir.clone().normalize();
  _qDelta.setFromUnitVectors(_vC, targetDir);
  if (blend < 1) {
    _qDelta.slerp(new THREE.Quaternion(), 1 - blend);
  }

  bone.parent.getWorldQuaternion(_qParentWorld);
  bone.getWorldQuaternion(_qTarget);
  _qTarget.premultiply(_qDelta);
  _qParentWorld.invert();
  bone.quaternion.copy(_qParentWorld.multiply(_qTarget));
  bone.updateWorldMatrix(true, true);
}

// Check if an animation clip actually has real motion (avoids trusting static 1-frame T-pose clips)
function clipHasRealMotion(clip) {
  if (!clip || clip.duration <= 0.05 || !clip.tracks || !clip.tracks.length) return false;
  for (const track of clip.tracks) {
    const vals = track.values;
    if (!vals || vals.length < 4) continue;
    const step = track.getValueSize();
    const first0 = vals[0];
    for (let i = step; i < vals.length; i += step) {
      for (let k = 0; k < step; k++) {
        if (Math.abs(vals[i + k] - vals[k]) > 0.025) {
          return true;
        }
      }
    }
    void first0;
  }
  return false;
}

// Build a CharacterRig controller for EITHER the fallback humanoid OR any uploaded carter.glb
export function createCharacterRig(modelRoot, gltfAnimations = [], targetHeight = 1.78, isGlb = false) {
  const wrapper = new THREE.Group();
  wrapper.add(modelRoot);

  // Enable clean shadows & double-sided rendering on GLB meshes
  modelRoot.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false; // prevents skinned meshes vanishing after bone posing
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          m.side = THREE.DoubleSide;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        }
      }
    }
  });

  const bones = isGlb ? extractHumanoidBones(modelRoot) : modelRoot.userData.bones || {};

  // Ensure model stands upright before measuring/fixing T-pose
  modelRoot.updateMatrixWorld(true);

  // Check if GLB has valid moving animations
  const validClips = (gltfAnimations || []).filter(clipHasRealMotion);
  let mixer = null;
  const actions = {};
  if (validClips.length > 0) {
    mixer = new THREE.AnimationMixer(modelRoot);
    for (const clip of validClips) {
      const n = clip.name.toLowerCase();
      const state = /idle|stand|breath/.test(n)
        ? "idle"
        : /sprint|run|jog/.test(n)
        ? "run"
        : /walk|move|locomotion/.test(n)
        ? "walk"
        : /jump|air|fall/.test(n)
        ? "jump"
        : /attack|punch|kick|shoot|fire|aim/.test(n)
        ? "attack"
        : null;
      if (state && !actions[state]) actions[state] = mixer.clipAction(clip);
    }
    if (!actions.idle && validClips[0]) {
      actions.idle = mixer.clipAction(validClips[0]);
    }
  }

  // Fix T-pose into natural relaxed A-pose rest stance BEFORE measuring standing height!
  let tPoseFixed = false;
  if (isGlb) {
    const leftChild = bones.leftForeArm || bones.leftHand;
    const rightChild = bones.rightForeArm || bones.rightHand;

    if (bones.leftUpperArm && leftChild) {
      bones.leftUpperArm.updateWorldMatrix(true, true);
      bones.leftUpperArm.getWorldPosition(_vA);
      leftChild.getWorldPosition(_vB);
      _vC.subVectors(_vB, _vA).normalize();
      const lSideSign = _vC.x >= 0 ? 1 : -1;
      // If arm sticks out horizontally (|y| < 0.68), swing it naturally downward!
      if (Math.abs(_vC.y) < 0.68) {
        alignBoneTowardWorldDir(
          bones.leftUpperArm,
          leftChild,
          new THREE.Vector3(lSideSign * 0.2, -0.96, 0.14),
          1.0
        );
        tPoseFixed = true;
      }
      if (bones.leftForeArm && bones.leftHand) {
        alignBoneTowardWorldDir(
          bones.leftForeArm,
          bones.leftHand,
          new THREE.Vector3(lSideSign * 0.16, -0.9, 0.35),
          0.75
        );
      }
    }

    if (bones.rightUpperArm && rightChild) {
      bones.rightUpperArm.updateWorldMatrix(true, true);
      bones.rightUpperArm.getWorldPosition(_vA);
      rightChild.getWorldPosition(_vB);
      _vC.subVectors(_vB, _vA).normalize();
      const rSideSign = _vC.x >= 0 ? 1 : -1;
      if (Math.abs(_vC.y) < 0.68) {
        alignBoneTowardWorldDir(
          bones.rightUpperArm,
          rightChild,
          new THREE.Vector3(rSideSign * 0.18, -0.96, 0.18),
          1.0
        );
        tPoseFixed = true;
      }
      if (bones.rightForeArm && bones.rightHand) {
        alignBoneTowardWorldDir(
          bones.rightForeArm,
          bones.rightHand,
          new THREE.Vector3(rSideSign * 0.1, -0.78, 0.56),
          0.8
        );
      }
    }
  }

  // Stop embedded mixer once if falling back to procedural animation (never every frame)
  if (mixer && tPoseFixed) {
    mixer.stopAllAction();
  }

  // Save corrected rest pose quaternions + bone-to-character orientation for exact hierarchical GLB posing
  wrapper.updateMatrixWorld(true);
  const restQuats = {};
  const restCharQuats = {};
  const restCharQuatsInv = {};
  const wrapperInvInit = wrapper.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const [k, b] of Object.entries(bones)) {
    if (b) {
      restQuats[k] = b.quaternion.clone();
      const charQ = wrapperInvInit.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
      restCharQuats[k] = charQ;
      restCharQuatsInv[k] = charQ.clone().invert();
    }
  }
  const restHipsY = bones.hips ? bones.hips.position.y : 0;

  // Normalize character scale STRICTLY by VERTICAL height (size.y) so T-pose arm-span never shrinks/distorts Carter!
  modelRoot.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(modelRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);

  // Guard against degenerate flat boxes
  const measuredHeight = size.y > 0.001 ? size.y : Math.max(size.x, size.z, 1);
  const baseScale = targetHeight / measuredHeight;
  modelRoot.scale.setScalar(baseScale);
  modelRoot.updateMatrixWorld(true);

  const scaledBounds = new THREE.Box3().setFromObject(modelRoot);
  const scaledCenter = new THREE.Vector3();
  scaledBounds.getCenter(scaledCenter);
  const normOffsetX = -scaledCenter.x;
  const normOffsetY = -scaledBounds.min.y;
  const normOffsetZ = -scaledCenter.z;
  modelRoot.position.set(normOffsetX, normOffsetY, normOffsetZ);
  modelRoot.updateMatrixWorld(true);

  // Weapon mount holder (attaches to RightHand bone with world-scale compensation!)
  const weaponAnchor = new THREE.Group();
  let weaponHolderParent = wrapper;
  if (bones.rightHand) {
    weaponHolderParent = bones.rightHand;
    bones.rightHand.updateWorldMatrix(true, false);
    bones.rightHand.getWorldScale(_worldScale);
    const inv = 1 / Math.max(_worldScale.y, 0.001);
    const wScale = isGlb ? 0.84 : 1.0;
    weaponAnchor.scale.setScalar(inv * wScale);
    weaponAnchor.position.set(0, 0.02 * inv, 0.03 * inv);
    bones.rightHand.add(weaponAnchor);
  } else {
    // Fallback hip/hand socket for unrigged GLBs
    weaponAnchor.position.set(0.28, 1.02, 0.25);
    wrapper.add(weaponAnchor);
  }

  let activeAction = null;
  let animPhase = 0;
  let recoil = 0;
  let slashTimer = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let aimBlend = 0;
  let landSquash = 0;
  let turnBank = 0;
  let fwdMomentum = 0;
  let wasGrounded = true;

  function playClip(state) {
    if (!mixer) return;
    const next = actions[state] || actions.idle || Object.values(actions)[0];
    if (!next || next === activeAction) return;
    if (activeAction) activeAction.fadeOut(0.18);
    next.reset().fadeIn(0.18).play();
    activeAction = next;
  }

  // Apply additive offset in TRUE character space (+X right, +Y up, +Z forward) while preserving parent hierarchy!
  // Conjugation: qLocalDelta = restCharInv * qCharDelta * restChar
  // Works cleanly on Mixamo, Blender, Unity, Tripo, and Meshy rigs without breaking knee/ankle inheritance.
  function addBoneRot(key, rx, ry, rz, lerpAlpha = 0.22) {
    const b = bones[key];
    const rq = restQuats[key];
    if (!b || !rq) return;
    _euler.set(rx, ry, rz, "XYZ");
    _qDelta.setFromEuler(_euler);

    if (!isGlb || !restCharQuats[key]) {
      _qTarget.copy(rq).multiply(_qDelta);
      b.quaternion.slerp(_qTarget, lerpAlpha);
      return;
    }

    _qParentWorld.copy(restCharQuatsInv[key]).multiply(_qDelta).multiply(restCharQuats[key]);
    _qTarget.copy(rq).multiply(_qParentWorld);
    b.quaternion.slerp(_qTarget, lerpAlpha);
  }

  // Apply a world-direction aim pose for arms (works regardless of local bone roll axis!)
  function poseArmWorldDir(upperKey, foreKey, handKey, upperDir, foreDir, alpha = 0.2) {
    const u = bones[upperKey];
    const f = bones[foreKey];
    const h = bones[handKey];
    if (!u || !(f || h)) return;
    alignBoneTowardWorldDir(u, f || h, upperDir, alpha);
    if (f && h && foreDir) {
      alignBoneTowardWorldDir(f, h, foreDir, alpha);
    }
  }

  // Determine facing forward vector of wrapper in world space
  function getWorldDir(lx, ly, lz) {
    return new THREE.Vector3(lx, ly, lz).applyQuaternion(wrapper.getWorldQuaternion(_qParentWorld)).normalize();
  }

  function update({
    dt,
    speed,
    sprinting,
    grounded,
    aiming,
    weaponKey,
    time,
    turnRate = 0,
    accel = 0,
    velY = 0,
    landImpact = 0,
  }) {
    recoil = Math.max(0, recoil - dt * 5.8);
    slashTimer = Math.max(0, slashTimer - dt);

    // Trigger GTA 5-style heavy landing crouch when feet touch ground
    if (grounded && !wasGrounded) {
      landSquash = Math.min(1.0, Math.max(0.45, Math.abs(landImpact) / 8.5));
    }
    wasGrounded = grounded;
    landSquash = THREE.MathUtils.damp(landSquash, 0, 7.2, dt);

    const moving = speed > 0.22;
    const isActuallySprinting = moving && sprinting && !aiming && speed > 4.6;
    const targetMove = moving ? THREE.MathUtils.clamp(speed / 4.4, 0.25, 1.0) : 0;
    const targetSprint = isActuallySprinting ? THREE.MathUtils.clamp((speed - 4.2) / 3.4, 0, 1) : 0;

    // Smooth GTA-style transition blends (heavy, grounded inertia)
    moveBlend = THREE.MathUtils.damp(moveBlend, targetMove, 10.5, dt);
    sprintBlend = THREE.MathUtils.damp(sprintBlend, targetSprint, 8.5, dt);
    aimBlend = THREE.MathUtils.damp(aimBlend, aiming ? 1 : 0, 14.0, dt);
    turnBank = THREE.MathUtils.damp(turnBank, THREE.MathUtils.clamp(turnRate * 0.28, -0.22, 0.22) * moveBlend, 9.0, dt);
    fwdMomentum = THREE.MathUtils.damp(fwdMomentum, THREE.MathUtils.clamp(accel * 0.018, -0.14, 0.16), 7.5, dt);

    const animState = !grounded ? "jump" : moving ? (isActuallySprinting ? "run" : "walk") : "idle";

    if (mixer && !tPoseFixed) {
      // Use embedded GLB animation clips when genuine clips exist and rig wasn't stuck in T-pose
      playClip(animState);
      mixer.update(dt);
    } else {
      // Step phase scales seamlessly from slow confident walk -> brisk jog -> explosive sprint
      const walkFreq = aiming ? 5.6 : 6.2;
      const sprintFreq = 11.4;
      const cycleFreq = THREE.MathUtils.lerp(walkFreq, sprintFreq, sprintBlend);
      if (moving) animPhase += dt * cycleFreq * (0.45 + 0.55 * moveBlend);
      else animPhase += dt * 1.45;

      const s = Math.sin(animPhase);
      const c = Math.cos(animPhase);
      const sLag = Math.sin(animPhase - 0.55); // subtle elbow/shin follow-through
      const sDouble = Math.sin(animPhase * 2);

      // Idle contrapposto breathing & subtle Los Santos head scan
      const breath = Math.sin(time * 1.85);
      const idleShift = Math.sin(time * 0.55) * (1 - moveBlend);
      const headScan = Math.sin(time * 0.48) * 0.14 * (1 - aimBlend) * (1 - moveBlend * 0.6);

      // Melee torso whip curve
      const slashProg = slashTimer > 0 ? 1 - slashTimer / 0.36 : 0;
      const slashCurve = slashTimer > 0 ? Math.sin(slashProg * Math.PI) : 0;
      const slashTwist = slashTimer > 0 ? Math.sin((slashProg - 0.22) * Math.PI * 1.4) * 0.58 : 0;

      // Grounded stride amplitude
      const stride = (aiming ? 0.3 : THREE.MathUtils.lerp(0.46, 0.78, sprintBlend)) * moveBlend;
      const hipTwist = (aiming ? 0.05 : THREE.MathUtils.lerp(0.11, 0.18, sprintBlend)) * s * moveBlend;
      const hipRoll = (aiming ? 0.015 : THREE.MathUtils.lerp(0.055, 0.075, sprintBlend)) * c * moveBlend;

      // Hips height bob & landing crouch squash
      if (bones.hips && !isGlb) {
        const walkBob = -Math.abs(c) * 0.028 + Math.abs(s) * 0.032;
        const sprintBob = -Math.abs(c) * 0.05 + 0.038;
        const bob = THREE.MathUtils.lerp(walkBob, sprintBob, sprintBlend) * moveBlend;
        const idleDrop = -0.018 + breath * 0.009;
        const crouchDrop = -aimBlend * 0.045 - landSquash * 0.17;
        const airLift = !grounded ? 0.05 : 0;
        const targetY = restHipsY + bob + idleDrop * (1 - moveBlend) + crouchDrop + airLift;
        bones.hips.position.y = THREE.MathUtils.lerp(bones.hips.position.y, targetY, 0.28);
      }

      // Pelvis / Hips swagger rotation (signature GTA 5 contrapposto + turn bank)
      const idleHipRoll = idleShift * 0.042;
      addBoneRot(
        "hips",
        landSquash * 0.18 + aimBlend * 0.05,
        hipTwist + slashTwist * 0.45 + (1 - moveBlend) * (weaponKey === "rifle" ? 0.16 : 0.08),
        hipRoll + idleHipRoll - turnBank * 0.55,
        0.24
      );

      // Spine & Chest counter-twist against hips + forward athletic lean + turn banking + recoil kick
      const forwardLean =
        THREE.MathUtils.lerp(0.04, 0.26, sprintBlend) * moveBlend +
        aimBlend * 0.09 +
        fwdMomentum +
        landSquash * 0.22 -
        recoil * 0.085;
      const spineYaw = -hipTwist * 0.85 + slashTwist * 0.85 - aimBlend * 0.18;
      const spineRoll = -hipRoll * 0.7 - idleHipRoll * 0.85 + turnBank * 0.85;

      addBoneRot("spine", forwardLean * 0.6 + breath * 0.014, spineYaw * 0.65, spineRoll * 0.7, 0.22);
      addBoneRot("chest", forwardLean * 0.4 + breath * 0.024 - recoil * 0.06, spineYaw * 0.55, spineRoll * 0.45, 0.22);
      addBoneRot("neck", -forwardLean * 0.32, headScan * 0.4 + aimBlend * 0.1, -turnBank * 0.2, 0.18);
      addBoneRot(
        "head",
        -forwardLean * 0.36 + (aiming ? -0.08 : sDouble * 0.012 * moveBlend) - recoil * 0.05,
        headScan * 0.6 + aimBlend * 0.18 - spineYaw * 0.3,
        aimBlend * 0.09 - turnBank * 0.25,
        0.2
      );

      // Legs (with athletic knee drive, heel-to-toe ankle pitch, mid-air split, & landing crouch!)
      if (!grounded) {
        const airRise = THREE.MathUtils.clamp(velY / 6.2, -1, 1);
        addBoneRot("leftUpLeg", -0.58 + airRise * -0.14, 0, 0.04, 0.22);
        addBoneRot("leftLeg", 0.92 + airRise * 0.18, 0, 0, 0.22);
        addBoneRot("leftFoot", 0.34, 0, 0, 0.2);

        addBoneRot("rightUpLeg", 0.22 + airRise * -0.08, 0, -0.04, 0.22);
        addBoneRot("rightLeg", 0.42, 0, 0, 0.22);
        addBoneRot("rightFoot", 0.28, 0, 0, 0.2);
      } else if (moveBlend > 0.08) {
        const kneeLift = THREE.MathUtils.lerp(0.62, 1.18, sprintBlend);
        const lSwing = s * stride;
        const rSwing = -s * stride;
        const lKnee = Math.max(0, -c) * kneeLift + 0.08 + landSquash * 0.55;
        const rKnee = Math.max(0, c) * kneeLift + 0.08 + landSquash * 0.55;
        const lFootPitch = -s * 0.22 * moveBlend + Math.max(0, c) * 0.24;
        const rFootPitch = s * 0.22 * moveBlend + Math.max(0, -c) * 0.24;

        addBoneRot("leftUpLeg", lSwing - landSquash * 0.38 - aimBlend * 0.08, 0.04, 0.03, 0.28);
        addBoneRot("leftLeg", lKnee, 0, 0, 0.28);
        addBoneRot("leftFoot", lFootPitch, 0, 0, 0.24);

        addBoneRot("rightUpLeg", rSwing - landSquash * 0.38 - aimBlend * 0.04, -0.04, -0.03, 0.28);
        addBoneRot("rightLeg", rKnee, 0, 0, 0.28);
        addBoneRot("rightFoot", rFootPitch, 0, 0, 0.24);
      } else {
        // Confident GTA 5 asymmetric idle stance (one foot slightly forward/braced!)
        const brace = landSquash * 0.42 + aimBlend * 0.14;
        addBoneRot("leftUpLeg", -0.14 - brace - idleShift * 0.05, 0.12, 0.06, 0.18);
        addBoneRot("leftLeg", 0.18 + brace * 1.35, 0, 0, 0.18);
        addBoneRot("leftFoot", -0.05, 0.06, 0, 0.16);

        addBoneRot("rightUpLeg", 0.09 - brace + idleShift * 0.05, -0.14, -0.06, 0.18);
        addBoneRot("rightLeg", 0.14 + brace * 1.35, 0, 0, 0.18);
        addBoneRot("rightFoot", -0.06, -0.06, 0, 0.16);
      }

      // Arms (GTA 5 weapon carry, sprint pump, ADS lock, recoil kick, & slash follow-through!)
      if (isGlb) {
        if (weaponKey === "rifle") {
          const carryBob = moveBlend * sDouble * 0.06;
          if (aimBlend > 0.35) {
            const rUpper = getWorldDir(0.18, -0.08 + recoil * 0.14, 0.94);
            const rFore = getWorldDir(-0.14, 0.12 + recoil * 0.18, 0.96);
            poseArmWorldDir("rightUpperArm", "rightForeArm", "rightHand", rUpper, rFore, 0.28);

            const lUpper = getWorldDir(-0.22, -0.16 + recoil * 0.08, 0.92);
            const lFore = getWorldDir(0.38, 0.2, 0.89);
            poseArmWorldDir("leftUpperArm", "leftForeArm", "leftHand", lUpper, lFore, 0.26);
          } else {
            // Low-ready diagonal rifle carry (iconic GTA 5 street carry!)
            const rUpper = getWorldDir(0.24, -0.58 + carryBob, 0.56);
            const rFore = getWorldDir(-0.18, -0.08 + carryBob + recoil * 0.14, 0.96);
            poseArmWorldDir("rightUpperArm", "rightForeArm", "rightHand", rUpper, rFore, 0.22);

            const lUpper = getWorldDir(-0.26, -0.62 - carryBob, 0.54);
            const lFore = getWorldDir(0.42, 0.06 - carryBob, 0.88);
            poseArmWorldDir("leftUpperArm", "leftForeArm", "leftHand", lUpper, lFore, 0.22);
          }
        } else if (weaponKey === "pistol") {
          if (aimBlend > 0.35) {
            const rUpper = getWorldDir(0.12, -0.06 + recoil * 0.18, 0.98);
            const rFore = getWorldDir(-0.04, 0.08 + recoil * 0.2, 0.98);
            poseArmWorldDir("rightUpperArm", "rightForeArm", "rightHand", rUpper, rFore, 0.3);

            const lUpper = getWorldDir(-0.18, -0.12 + recoil * 0.12, 0.94);
            const lFore = getWorldDir(0.34, 0.14 + recoil * 0.14, 0.92);
            poseArmWorldDir("leftUpperArm", "leftForeArm", "leftHand", lUpper, lFore, 0.28);
          } else {
            // Relaxed right-hand low carry + free swinging left arm like GTA 5
            const armSwing = moveBlend * s * THREE.MathUtils.lerp(0.35, 0.65, sprintBlend);
            const rUpper = getWorldDir(0.22, -0.78, 0.28 - armSwing * 0.3);
            const rFore = getWorldDir(0.06, -0.44 + recoil * 0.2, 0.72);
            poseArmWorldDir("rightUpperArm", "rightForeArm", "rightHand", rUpper, rFore, 0.22);

            const lUpper = getWorldDir(-0.24, -0.84, 0.14 + armSwing);
            const lFore = getWorldDir(-0.08, -0.52, 0.54 + Math.max(0, armSwing) * 0.5);
            poseArmWorldDir("leftUpperArm", "leftForeArm", "leftHand", lUpper, lFore, 0.24);
          }
        } else {
          // Knife / unarmed GTA swagger walk + explosive slash swing
          const armSwing = moveBlend * s * THREE.MathUtils.lerp(0.42, 0.78, sprintBlend);
          const lUpper = getWorldDir(-0.24, -0.82, 0.16 + armSwing);
          const lFore = getWorldDir(-0.08, -0.54 + Math.max(0, armSwing) * 0.28, 0.54 + armSwing * 0.45);
          poseArmWorldDir("leftUpperArm", "leftForeArm", "leftHand", lUpper, lFore, 0.25);

          const rUpper = getWorldDir(
            0.22 - slashCurve * 0.45,
            -0.8 + slashCurve * 0.65,
            0.16 - armSwing + slashCurve * 0.72
          );
          const rFore = getWorldDir(
            0.06 - slashCurve * 0.55,
            -0.5 + slashCurve * 0.52,
            0.56 - armSwing * 0.35 + slashCurve * 0.62
          );
          poseArmWorldDir("rightUpperArm", "rightForeArm", "rightHand", rUpper, rFore, 0.28);
        }
      } else {
        // Fallback articulated humanoid — expressive GTA 5 local bone curves!
        const armSwing = moveBlend * s * THREE.MathUtils.lerp(0.4, 0.82, sprintBlend);
        const elbowLag = moveBlend * Math.max(0, sLag) * THREE.MathUtils.lerp(0.24, 0.55, sprintBlend);

        if (weaponKey === "rifle") {
          const carryBob = moveBlend * sDouble * 0.05;
          const rAimX = THREE.MathUtils.lerp(-0.98 + carryBob, -1.46, aimBlend) - recoil * 0.22;
          const rAimY = THREE.MathUtils.lerp(-0.34, -0.14, aimBlend);
          const rAimZ = THREE.MathUtils.lerp(0.22, 0.08, aimBlend);
          addBoneRot("rightUpperArm", rAimX, rAimY, rAimZ, 0.26);
          addBoneRot("rightForeArm", THREE.MathUtils.lerp(-0.52, -0.14, aimBlend) - recoil * 0.14, 0.18, 0, 0.26);

          const lAimX = THREE.MathUtils.lerp(-0.9 + carryBob, -1.36, aimBlend) - recoil * 0.12;
          const lAimY = THREE.MathUtils.lerp(0.56, 0.46, aimBlend);
          addBoneRot("leftUpperArm", lAimX, lAimY, -0.16, 0.26);
          addBoneRot("leftForeArm", THREE.MathUtils.lerp(-0.58, -0.34, aimBlend), -0.32, 0, 0.26);
        } else if (weaponKey === "pistol") {
          const rAimX = THREE.MathUtils.lerp(-0.58 - armSwing * 0.25, -1.52, aimBlend) - recoil * 0.26;
          addBoneRot("rightUpperArm", rAimX, THREE.MathUtils.lerp(-0.08, -0.05, aimBlend), THREE.MathUtils.lerp(-0.08, 0.06, aimBlend), 0.28);
          addBoneRot("rightForeArm", THREE.MathUtils.lerp(-0.48, -0.1, aimBlend) - recoil * 0.16, 0, 0, 0.28);

          const lAimX = THREE.MathUtils.lerp(armSwing * 0.9, -1.44, aimBlend) - recoil * 0.12;
          addBoneRot("leftUpperArm", lAimX, THREE.MathUtils.lerp(0.05, 0.36, aimBlend), THREE.MathUtils.lerp(0.14, -0.08, aimBlend), 0.25);
          addBoneRot("leftForeArm", THREE.MathUtils.lerp(-0.34 - elbowLag, -0.18, aimBlend), 0, 0, 0.25);
        } else {
          // Knife / unarmed street swagger + full-body slash
          const rX = slashTimer > 0 ? -1.45 + slashCurve * 0.9 : -armSwing - 0.06;
          const rY = slashTimer > 0 ? -0.45 + slashCurve * 1.15 : 0;
          addBoneRot("rightUpperArm", rX, rY, -0.16, 0.28);
          addBoneRot("rightForeArm", slashTimer > 0 ? -0.48 : -0.36 - elbowLag, 0, 0, 0.28);

          addBoneRot("leftUpperArm", armSwing - 0.06, 0, 0.16, 0.25);
          addBoneRot("leftForeArm", -0.34 - Math.max(0, -sLag) * THREE.MathUtils.lerp(0.22, 0.52, sprintBlend), 0, 0, 0.25);
        }
      }
    }

    // Keep weapon anchor horizontal & facing forward!
    // For uploaded GLBs, hand-bone local axes vary across riggers, so align weaponAnchor in WORLD space relative to wrapper!
    if (isGlb && weaponAnchor.parent) {
      wrapper.getWorldQuaternion(_qTarget);
      if (weaponKey === "rifle") {
        // Low-ready diagonal carry across front when moving/idle, straight forward when aiming
        const yawOff = THREE.MathUtils.lerp(0.22, 0.02, aimBlend);
        const pitchOff = THREE.MathUtils.lerp(0.14, 0.0, aimBlend) - recoil * 0.09;
        _euler.set(pitchOff, yawOff, 0, "YXZ");
        _qDelta.setFromEuler(_euler);
        _qTarget.multiply(_qDelta);
      } else if (weaponKey === "pistol") {
        const yawOff = THREE.MathUtils.lerp(0.08, 0.0, aimBlend);
        const pitchOff = THREE.MathUtils.lerp(0.24, 0.0, aimBlend) - recoil * 0.14;
        _euler.set(pitchOff, yawOff, 0, "YXZ");
        _qDelta.setFromEuler(_euler);
        _qTarget.multiply(_qDelta);
      } else {
        const slashSwing = slashTimer > 0 ? Math.sin((1 - slashTimer / 0.36) * Math.PI) * 0.9 : 0;
        _euler.set(0.15 - slashSwing * 0.4, slashSwing, 0.35, "YXZ");
        _qDelta.setFromEuler(_euler);
        _qTarget.multiply(_qDelta);
      }
      weaponAnchor.parent.getWorldQuaternion(_qParentWorld);
      _qParentWorld.invert();
      weaponAnchor.quaternion.copy(_qParentWorld.multiply(_qTarget));
    } else if (weaponKey === "rifle") {
      const pitchComp = THREE.MathUtils.lerp(1.44, 1.58, aimBlend);
      weaponAnchor.rotation.set(pitchComp, THREE.MathUtils.lerp(0.22, 0.06, aimBlend), 0);
    } else if (weaponKey === "pistol") {
      const pitchComp = THREE.MathUtils.lerp(1.06, 1.62, aimBlend);
      weaponAnchor.rotation.set(pitchComp, 0.04, 0);
    } else {
      weaponAnchor.rotation.set(1.48, 0, 0);
    }
    void _vDown;
    void _vFwd;
  }

  function triggerRecoil(isMelee = false) {
    if (isMelee) slashTimer = 0.36;
    else recoil = 1.0;
  }

  function setScaleMultiplier(mult) {
    modelRoot.scale.setScalar(baseScale * mult);
    modelRoot.position.set(normOffsetX * mult, normOffsetY * mult, normOffsetZ * mult);
    modelRoot.updateMatrixWorld(true);
    if (bones.rightHand && weaponHolderParent === bones.rightHand) {
      bones.rightHand.updateWorldMatrix(true, false);
      bones.rightHand.getWorldScale(_worldScale);
      const inv = 1 / Math.max(_worldScale.y, 0.001);
      weaponAnchor.scale.setScalar(inv * (isGlb ? 0.84 : 1.0));
    }
  }

  return {
    wrapper,
    modelRoot,
    bones,
    weaponAnchor,
    hasRig: Object.keys(bones).length > 0,
    hasAnimations: validClips.length > 0,
    tPoseFixed,
    update,
    triggerRecoil,
    setScaleMultiplier,
  };
}

// Normalize an uploaded city/village map.glb to realistic human-scale footprint
export function normalizeMapModel(gltf, targetFootprint = 420) {
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          m.side = THREE.DoubleSide;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        }
      }
    }
  });

  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);

  // Scale horizontally (footprint X/Z), NOT by total height — keeps buildings towering properly above 1.78m Carter!
  const footprint = Math.max(size.x, size.z, 1);
  const baseScale = targetFootprint / footprint;
  model.scale.setScalar(baseScale);
  model.updateMatrixWorld(true);

  const sBounds = new THREE.Box3().setFromObject(model);
  const sCenter = new THREE.Vector3();
  sBounds.getCenter(sCenter);
  model.position.x -= sCenter.x;
  model.position.z -= sCenter.z;
  model.position.y -= sBounds.min.y;
  model.updateMatrixWorld(true);

  return { model, baseScale, size: size.multiplyScalar(baseScale) };
}
