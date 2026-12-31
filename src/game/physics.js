import * as THREE from "three";

// Reusable temp math objects (zero GC allocations in gameplay loop)
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _worldScale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, "YXZ");

export function createFixedStepper(fixedDt = 1 / 60, maxSubsteps = 3) {
  let acc = 0;
  return {
    fixedDt,
    step(frameDt, fn) {
      acc += Math.min(frameDt, fixedDt * maxSubsteps);
      let count = 0;
      while (acc >= fixedDt && count < maxSubsteps) {
        fn(fixedDt);
        acc -= fixedDt;
        count++;
      }
      if (count === maxSubsteps) acc = 0;
      return count;
    },
    reset() {
      acc = 0;
    },
  };
}

export function createPhysicsWorld(cellSize = 18) {
  const grid = new Map();
  const colliders = [];
  const decks = [];
  const seenKeys = new Set();

  const keyFor = (cx, cz) => `${cx},${cz}`;

  function insertIntoGrid(c) {
    const r = c.type === "cylinder" ? c.r : Math.hypot(c.hx, c.hz);
    const minCX = Math.floor((c.cx - r - 1) / cellSize);
    const maxCX = Math.floor((c.cx + r + 1) / cellSize);
    const minCZ = Math.floor((c.cz - r - 1) / cellSize);
    const maxCZ = Math.floor((c.cz + r + 1) / cellSize);
    for (let ix = minCX; ix <= maxCX; ix++) {
      for (let iz = minCZ; iz <= maxCZ; iz++) {
        const k = keyFor(ix, iz);
        let bucket = grid.get(k);
        if (!bucket) {
          bucket = [];
          grid.set(k, bucket);
        }
        bucket.push(c);
      }
    }
  }

  function clear(tag = null) {
    if (!tag) {
      grid.clear();
      colliders.length = 0;
      decks.length = 0;
      seenKeys.clear();
      return;
    }
    const kept = colliders.filter((c) => c.tag !== tag);
    const keptDecks = decks.filter((d) => d.tag !== tag);
    grid.clear();
    colliders.length = 0;
    decks.length = 0;
    seenKeys.clear();
    for (const c of kept) {
      colliders.push(c);
      insertIntoGrid(c);
    }
    for (const d of keptDecks) decks.push(d);
  }

  function addOBB({ cx, cz, width, depth, rotY = 0, minY = -2, maxY = 12, tag = "world", kind = "solid" }) {
    if (!Number.isFinite(cx) || !Number.isFinite(cz) || width <= 0.1 || depth <= 0.1) return null;
    const hx = width * 0.5;
    const hz = depth * 0.5;
    const sig = `obb:${tag}:${Math.round(cx * 2)}:${Math.round(cz * 2)}:${Math.round(hx * 2)}:${Math.round(hz * 2)}`;
    if (seenKeys.has(sig)) return null;
    seenKeys.add(sig);
    const col = {
      type: "obb",
      cx,
      cz,
      hx,
      hz,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      cosW: Math.cos(rotY),
      sinW: Math.sin(rotY),
      minY,
      maxY,
      tag,
      kind,
    };
    colliders.push(col);
    insertIntoGrid(col);
    return col;
  }

  function addCylinder({ cx, cz, radius, minY = -2, maxY = 12, tag = "world", kind = "solid" }) {
    if (!Number.isFinite(cx) || !Number.isFinite(cz) || radius <= 0.08) return null;
    const sig = `cyl:${tag}:${Math.round(cx * 2)}:${Math.round(cz * 2)}:${Math.round(radius * 4)}`;
    if (seenKeys.has(sig)) return null;
    seenKeys.add(sig);
    const col = { type: "cylinder", cx, cz, r: radius, minY, maxY, tag, kind };
    colliders.push(col);
    insertIntoGrid(col);
    return col;
  }

  function addWalkableDeck({ cx, cz, width, depth, rotY = 0, topY = 0, surface = "halaman", speedMult = 1.0, grip = 1.0, tag = "world" }) {
    decks.push({
      cx,
      cz,
      hx: width * 0.5,
      hz: depth * 0.5,
      cos: Math.cos(-rotY),
      sin: Math.sin(-rotY),
      topY,
      surface,
      speedMult,
      grip,
      tag,
    });
  }

  // Extract shape-following OBB / cylinder colliders from any loaded GLB/FBX Object3D
  function addCollidersFromObject(root, options = {}) {
    if (!root) return 0;
    const {
      tag = "worldAsset",
      kind = "building",
      mode = "prop", // "prop" | "tree" | "vehicle" | "customMap"
      rotY = 0,
      minHeight = 0.75,
      skipFlat = true,
      maxColliders = 260,
    } = options;

    root.updateMatrixWorld(true);
    let added = 0;

    if (mode === "tree") {
      // Only collide against the solid trunk, never the wide canopy leaves!
      _box.setFromObject(root);
      _box.getSize(_size);
      _box.getCenter(_center);
      const trunkR = THREE.MathUtils.clamp(Math.min(_size.x, _size.z) * 0.14, 0.32, 0.85);
      if (addCylinder({ cx: _center.x, cz: _center.z, radius: trunkR, minY: _box.min.y - 0.5, maxY: _box.max.y, tag, kind: "tree" })) {
        added++;
      }
      return added;
    }

    if (mode === "vehicle") {
      _box.setFromObject(root);
      _box.getSize(_size);
      _box.getCenter(_center);
      if (addOBB({
        cx: _center.x,
        cz: _center.z,
        width: _size.x * 0.9,
        depth: _size.z * 0.92,
        rotY,
        minY: _box.min.y - 0.2,
        maxY: _box.max.y,
        tag,
        kind: "vehicle",
      })) {
        added++;
      }
      return added;
    }

    // Sub-mesh shape-following extraction for buildings, fences, rocks, ruins & custom maps
    const meshCandidates = [];
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.visible) return;
      if (obj.userData?.noCollide) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (mat && mat.transparent && mat.opacity < 0.45) return;

      _box.setFromObject(obj);
      if (_box.isEmpty()) return;
      _box.getSize(_size);
      _box.getCenter(_center);

      const horizMax = Math.max(_size.x, _size.z);
      const horizMin = Math.min(_size.x, _size.z);
      if (horizMax < 0.3 || _size.y < minHeight) return;

      // Skip huge ground planes, road carpets, and flat horizontal slabs
      if (skipFlat && _size.y < 0.55 && horizMax > 4.0) return;
      if (mode === "customMap") {
        const name = (obj.name || "").toLowerCase();
        if (/road|street|highway|ground|terrain|floor|asphalt|water|river|grass|sand|sidewalk|bridge_deck/.test(name)) return;
        // Skip flat terrain/road slabs even if unlabeled
        if (_size.y < 1.2 && horizMin > 12) return;
        // Skip skyboxes/enclosing domes
        if (horizMax > 180 && _size.y > 40) return;
      }

      meshCandidates.push({ obj, minY: _box.min.y, maxY: _box.max.y, sx: _size.x, sy: _size.y, sz: _size.z, cx: _center.x, cz: _center.z });
    });

    if (mode === "prop" && meshCandidates.length > 0 && meshCandidates.length <= 16) {
      // Cluster by actual solid sub-parts (roof eaves high above head skipped so overhangs don't push player far out!)
      for (const m of meshCandidates) {
        if (added >= maxColliders) break;
        const baseY = m.minY;
        const topY = m.maxY;
        // Ignore pure high roof overhangs (> 2.9m off ground) that make collision boxes way wider than walls
        if (baseY > 2.9) continue;
        // Use local unrotated dimensions + world yaw when available for tighter oriented boxes
        m.obj.matrixWorld.decompose(_worldPos, _worldQuat, _worldScale);
        _euler.setFromQuaternion(_worldQuat);
        const geo = m.obj.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const lb = geo.boundingBox;
        const lw = lb ? (lb.max.x - lb.min.x) * Math.abs(_worldScale.x) : m.sx;
        const ld = lb ? (lb.max.z - lb.min.z) * Math.abs(_worldScale.z) : m.sz;
        const isRotClean = Math.abs(_euler.x) < 0.25 && Math.abs(_euler.z) < 0.25;
        const useW = isRotClean ? lw : m.sx;
        const useD = isRotClean ? ld : m.sz;
        const useRot = isRotClean ? _euler.y : 0;

        if (kind === "rock" && Math.abs(useW - useD) < 1.2) {
          if (addCylinder({ cx: m.cx, cz: m.cz, radius: Math.max(useW, useD) * 0.42, minY: baseY - 0.3, maxY: topY, tag, kind })) {
            added++;
          }
        } else if (addOBB({ cx: m.cx, cz: m.cz, width: useW * 0.94, depth: useD * 0.94, rotY: useRot, minY: baseY - 0.3, maxY: topY, tag, kind })) {
          added++;
        }
      }
      if (added > 0) return added;
    }

    if (mode === "customMap") {
      for (const m of meshCandidates) {
        if (added >= maxColliders) break;
        if (m.minY > 3.2) continue;
        if (addOBB({
          cx: m.cx,
          cz: m.cz,
          width: m.sx * 0.92,
          depth: m.sz * 0.92,
          rotY: 0,
          minY: m.minY - 0.4,
          maxY: m.maxY,
          tag,
          kind: "building",
        })) {
          added++;
        }
      }
      return added;
    }

    // Fallback tight oriented box around the whole solid prop
    _box.setFromObject(root);
    if (!_box.isEmpty()) {
      _box.getSize(_size);
      _box.getCenter(_center);
      if (addOBB({
        cx: _center.x,
        cz: _center.z,
        width: _size.x * 0.88,
        depth: _size.z * 0.88,
        rotY,
        minY: _box.min.y - 0.3,
        maxY: _box.max.y,
        tag,
        kind,
      })) {
        added++;
      }
    }
    return added;
  }

  // Fast circle-vs-world resolution against spatial hash (OBBs + cylinders)
  const _res = { x: 0, z: 0, hit: false, nx: 0, nz: 0, hitKind: "", pushMax: 0 };
  const _checked = new Set();

  function resolveCircle(x, z, y, radius, height = 1.75, ignoreKind = "") {
    _res.x = x;
    _res.z = z;
    _res.hit = false;
    _res.nx = 0;
    _res.nz = 0;
    _res.hitKind = "";
    _res.pushMax = 0;

    const minCX = Math.floor((x - radius - 1) / cellSize);
    const maxCX = Math.floor((x + radius + 1) / cellSize);
    const minCZ = Math.floor((z - radius - 1) / cellSize);
    const maxCZ = Math.floor((z + radius + 1) / cellSize);

    _checked.clear();
    const actorBottom = y + 0.38; // allow stepping onto low curbs/slabs <= 0.38m
    const actorTop = y + height;

    for (let ix = minCX; ix <= maxCX; ix++) {
      for (let iz = minCZ; iz <= maxCZ; iz++) {
        const bucket = grid.get(keyFor(ix, iz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const c = bucket[i];
          if (_checked.has(c)) continue;
          _checked.add(c);
          if (ignoreKind && c.kind === ignoreKind) continue;
          if (actorBottom >= c.maxY || actorTop <= c.minY) continue;

          if (c.type === "cylinder") {
            const dx = _res.x - c.cx;
            const dz = _res.z - c.cz;
            const minD = radius + c.r;
            const d2 = dx * dx + dz * dz;
            if (d2 >= minD * minD) continue;
            const d = Math.sqrt(Math.max(d2, 0.00001));
            const nx = d2 < 0.00001 ? 1 : dx / d;
            const nz = d2 < 0.00001 ? 0 : dz / d;
            const pen = minD - d;
            _res.x += nx * pen;
            _res.z += nz * pen;
            _res.hit = true;
            if (pen > _res.pushMax) {
              _res.pushMax = pen;
              _res.nx = nx;
              _res.nz = nz;
              _res.hitKind = c.kind;
            }
          } else {
            // Oriented Bounding Box push-out in local box space
            const dx = _res.x - c.cx;
            const dz = _res.z - c.cz;
            const lx = dx * c.cos - dz * c.sin;
            const lz = dx * c.sin + dz * c.cos;

            const clampedX = Math.max(-c.hx, Math.min(c.hx, lx));
            const clampedZ = Math.max(-c.hz, Math.min(c.hz, lz));

            const diffX = lx - clampedX;
            const diffZ = lz - clampedZ;
            const dist2 = diffX * diffX + diffZ * diffZ;

            if (dist2 >= radius * radius) continue;

            let lnx = 0;
            let lnz = 0;
            let pen = 0;

            if (dist2 > 0.00001) {
              const dist = Math.sqrt(dist2);
              lnx = diffX / dist;
              lnz = diffZ / dist;
              pen = radius - dist;
            } else {
              // Actor center is strictly inside the box — push out nearest face!
              const penX = c.hx - Math.abs(lx) + radius;
              const penZ = c.hz - Math.abs(lz) + radius;
              if (penX < penZ) {
                lnx = lx >= 0 ? 1 : -1;
                pen = penX;
              } else {
                lnz = lz >= 0 ? 1 : -1;
                pen = penZ;
              }
            }

            // Transform local push normal back to world space
            const wnx = lnx * c.cosW - lnz * c.sinW;
            const wnz = lnx * c.sinW + lnz * c.cosW;
            _res.x += wnx * pen;
            _res.z += wnz * pen;
            _res.hit = true;
            if (pen > _res.pushMax) {
              _res.pushMax = pen;
              _res.nx = wnx;
              _res.nz = wnz;
              _res.hitKind = c.kind;
            }
          }
        }
      }
    }

    return _res;
  }

  // Classify surface height & material type (road, sawah, halaman, jembatan, dermaga, pantai, air, rumput)
  const _surface = { y: 0, type: "rumput", speedMult: 1.0, grip: 1.0 };

  function queryDeck(x, z, refY) {
    let bestDeck = null;
    let bestY = -Infinity;
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      const dx = x - d.cx;
      const dz = z - d.cz;
      const lx = dx * d.cos - dz * d.sin;
      const lz = dx * d.sin + dz * d.cos;
      if (Math.abs(lx) <= d.hx && Math.abs(lz) <= d.hz) {
        if (d.topY <= refY + 1.15 && d.topY > bestY) {
          bestY = d.topY;
          bestDeck = d;
        }
      }
    }
    return bestDeck;
  }

  function getSurfaceInfo(x, z, refY, baseY, waterLevel, usingCustomMap) {
    _surface.y = baseY;
    _surface.type = "rumput";
    _surface.speedMult = 0.96;
    _surface.grip = 0.92;

    const deck = queryDeck(x, z, refY);
    if (deck && deck.topY >= baseY - 0.05) {
      _surface.y = deck.topY;
      _surface.type = deck.surface;
      _surface.speedMult = deck.speedMult;
      _surface.grip = deck.grip;
      return _surface;
    }

    if (usingCustomMap) {
      _surface.type = "jalan";
      _surface.speedMult = 1.0;
      _surface.grip = 1.0;
      return _surface;
    }

    // Bridge
    if (Math.abs(z) < 8.5 && Math.abs(x) < 20.5) {
      _surface.type = "jembatan";
      _surface.speedMult = 1.04;
      _surface.grip = 1.0;
      return _surface;
    }

    // Roads (Main Desa↔Jakarta, Jakarta Cross, Beach Road, Outer Road)
    const onMainRoad = Math.abs(z) < 8.5 && x > -165 && x < 240;
    const onJktCross = Math.abs(x - 92) < 8.5 && z > -90 && z < 110;
    const onBeachRoad = Math.abs(x + 34) < 6.2 && z >= -5 && z <= 114;
    const onOuterRoad = Math.abs(x - 270) < 7.5 && z > -110 && z < 120;
    if (onMainRoad || onJktCross || onBeachRoad || onOuterRoad) {
      _surface.type = "jalan";
      _surface.speedMult = 1.08;
      _surface.grip = 1.0;
      return _surface;
    }

    // Sawah padi berundak
    if (x >= -98 && x <= -38 && z >= 18 && z <= 42) {
      _surface.type = "sawah";
      _surface.speedMult = 0.72;
      _surface.grip = 0.65;
      return _surface;
    }

    // Beach & Ocean water
    if (baseY <= waterLevel + 0.08) {
      _surface.type = "air";
      _surface.speedMult = 0.58;
      _surface.grip = 0.5;
      return _surface;
    }
    if (z > 98 && z <= 122) {
      _surface.type = "pantai";
      _surface.speedMult = 0.85;
      _surface.grip = 0.74;
      return _surface;
    }

    // Jakarta urban plaza / concrete
    if (x > 14 && z < 100) {
      _surface.type = "halaman";
      _surface.speedMult = 1.02;
      _surface.grip = 0.96;
      return _surface;
    }

    return _surface;
  }

  return {
    clear,
    addOBB,
    addCylinder,
    addWalkableDeck,
    addCollidersFromObject,
    resolveCircle,
    getSurfaceInfo,
    getColliderCount: () => colliders.length,
    getDeckCount: () => decks.length,
  };
}
