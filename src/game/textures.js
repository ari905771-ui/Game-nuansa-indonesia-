import * as THREE from "three";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, maxAniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainTexture(maxAniso = 4) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  // Warm sunlit meadow grass base matching Screenshot 2
  ctx.fillStyle = "#6c7f43";
  ctx.fillRect(0, 0, 512, 512);

  // Soft patches of dry dirt, yellow-green grass, and deep moss
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 58;
    const pick = rand();
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (pick < 0.35) {
      g.addColorStop(0, "rgba(155, 134, 92, 0.38)");
      g.addColorStop(1, "rgba(155, 134, 92, 0)");
    } else if (pick < 0.72) {
      g.addColorStop(0, "rgba(122, 149, 64, 0.34)");
      g.addColorStop(1, "rgba(122, 149, 64, 0)");
    } else {
      g.addColorStop(0, "rgba(74, 96, 44, 0.35)");
      g.addColorStop(1, "rgba(74, 96, 44, 0)");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blade strokes
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 3 + rand() * 6;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 0.9;
    const light = rand();
    ctx.strokeStyle =
      light > 0.65
        ? "rgba(166, 178, 92, 0.45)"
        : light > 0.3
        ? "rgba(96, 122, 52, 0.45)"
        : "rgba(62, 74, 38, 0.38)";
    ctx.lineWidth = 1 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Tiny pebbles/soil specks
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(195,185,155,0.28)" : "rgba(60,50,36,0.25)";
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  return finalizeTexture(c, { repeatX: 28, repeatY: 28, srgb: true, maxAniso });
}

export function createRoadTexture(maxAniso = 4) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#363b40";
  ctx.fillRect(0, 0, 256, 512);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Asphalt grain
  for (let i = 0; i < 6500; i++) {
    const v = 42 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 256, rand() * 512, 2, 2);
  }

  // Subtle worn tire tracks
  ctx.fillStyle = "rgba(28, 30, 34, 0.35)";
  ctx.fillRect(46, 0, 36, 512);
  ctx.fillRect(174, 0, 36, 512);

  // Dirt shoulder edging
  const leftEdge = ctx.createLinearGradient(0, 0, 24, 0);
  leftEdge.addColorStop(0, "rgba(130, 114, 78, 0.85)");
  leftEdge.addColorStop(1, "rgba(130, 114, 78, 0)");
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 24, 512);

  const rightEdge = ctx.createLinearGradient(256, 0, 232, 0);
  rightEdge.addColorStop(0, "rgba(130, 114, 78, 0.85)");
  rightEdge.addColorStop(1, "rgba(130, 114, 78, 0)");
  ctx.fillStyle = rightEdge;
  ctx.fillRect(232, 0, 24, 512);

  // Crisp faded center dashes
  ctx.fillStyle = "rgba(236, 224, 178, 0.82)";
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(123, y, 10, 52);
  }

  // Side white lines
  ctx.fillStyle = "rgba(220, 220, 212, 0.45)";
  ctx.fillRect(20, 0, 4, 512);
  ctx.fillRect(232, 0, 4, 512);

  return finalizeTexture(c, { repeatX: 1, repeatY: 20, srgb: true, maxAniso });
}

export function createBarkTexture(maxAniso = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#5f4c38";
  ctx.fillRect(0, 0, 256, 256);

  let seed = 8080;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const w = 2 + rand() * 7;
    const shade = rand();
    ctx.fillStyle =
      shade > 0.65
        ? "rgba(134, 110, 82, 0.45)"
        : shade > 0.3
        ? "rgba(74, 58, 42, 0.55)"
        : "rgba(42, 33, 24, 0.55)";
    ctx.fillRect(x, 0, w, 256);
  }

  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rand() > 0.4 ? "rgba(35,28,20,0.5)" : "rgba(150,130,100,0.3)";
    ctx.lineWidth = 1 + rand() * 2;
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 14, y + 25, x + (rand() - 0.5) * 8, y + 52);
    ctx.stroke();
  }

  return finalizeTexture(c, { repeatX: 2, repeatY: 3, srgb: true, maxAniso });
}

export function createFoliageTexture(maxAniso = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");

  ctx.clearRect(0, 0, 256, 256);
  let seed = 9991;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 190; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.pow(rand(), 0.72) * 102;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d;
    const r = 10 + rand() * 14;
    const g = Math.floor(88 + rand() * 58);
    const re = Math.floor(66 + rand() * 44);
    const b = Math.floor(34 + rand() * 24);
    ctx.fillStyle = `rgb(${re},${g},${b})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createTruckSideTexture(maxAniso = 4) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#2ea824");
  grad.addColorStop(0.55, "#1f8c19");
  grad.addColorStop(1, "#135d12");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic highlight stripe
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(0, 26, 512, 16);

  // Yellow/orange aggressive racing graphic + DRAKE lettering like Screenshot 2
  ctx.fillStyle = "#facc15";
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 10;
  ctx.font = "900 italic 108px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeText("DRAKE", 256, 134);
  ctx.fillText("DRAKE", 256, 134);

  // Red flame accent underline
  ctx.fillStyle = "#ea580c";
  ctx.fillRect(58, 186, 396, 12);
  ctx.fillStyle = "#fef08a";
  ctx.fillRect(88, 189, 336, 5);

  // Door seam
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 4;
  ctx.strokeRect(230, 18, 190, 210);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createTireTreadTexture(maxAniso = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#18191b";
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "#292b30";
  for (let y = 0; y < 256; y += 32) {
    // Chevron off-road lugs
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(122, y + 14);
    ctx.lineTo(122, y + 26);
    ctx.lineTo(0, y + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.lineTo(134, y + 14);
    ctx.lineTo(134, y + 26);
    ctx.lineTo(256, y + 12);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(c, { repeatX: 1, repeatY: 3, srgb: true, maxAniso });
}

export function createBuildingFacadeTexture(baseColor, maxAniso = 4) {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext("2d");

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle concrete horizontal bands
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 256, 6);
  }

  // Lit/dark reflective windows
  let seed = baseColor.charCodeAt(1) * 199 + 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 18 + col * 60;
      const wy = 16 + row * 64;
      const lit = rand();
      ctx.fillStyle = lit > 0.7 ? "#d2e5f5" : lit > 0.35 ? "#5a7c96" : "#354b5e";
      ctx.fillRect(wx, wy, 38, 36);
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 38, 36);
    }
  }

  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true, maxAniso });
}

export function createContactShadowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, "rgba(0,0,0,0.52)");
  g.addColorStop(0.55, "rgba(0,0,0,0.22)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTuftTexture(maxAniso = 4) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);

  const blades = [
    [22, 128, 10, 44, "#798c44"],
    [36, 128, 28, 28, "#8fa152"],
    [52, 128, 48, 18, "#6f823f"],
    [66, 128, 68, 12, "#9cad5b"],
    [78, 128, 92, 24, "#7d9048"],
    [94, 128, 112, 38, "#65783a"],
    [44, 128, 60, 34, "#a2b068"],
    [82, 128, 72, 36, "#5e7036"],
  ];

  for (const [bx, by, tx, ty, col] of blades) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by);
    ctx.quadraticCurveTo((bx + tx) * 0.5 - 4, (by + ty) * 0.5, tx, ty);
    ctx.quadraticCurveTo((bx + tx) * 0.5 + 4, (by + ty) * 0.5, bx + 6, by);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSkyDomeMaterial(topHex, horizonHex, bottomHex) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      bottomColor: { value: new THREE.Color(bottomHex) },
      sunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
      sunColor: { value: new THREE.Color(0xfff4d6) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.6));
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 16.0) * 0.35;
        col += vec3(1.0, 0.98, 0.92) * smoothstep(0.996, 0.9992, sunAmt) * 1.1;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createIndonesiaFlagTexture(maxAniso = 4) {
  const c = makeCanvas(256, 160);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ce1126";
  ctx.fillRect(0, 0, 256, 80);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 80, 256, 80);
  // Subtle fabric fold shading
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, "rgba(0,0,0,0.08)");
  g.addColorStop(0.3, "rgba(255,255,255,0.09)");
  g.addColorStop(0.65, "rgba(0,0,0,0.08)");
  g.addColorStop(1, "rgba(255,255,255,0.05)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 160);
  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true, maxAniso });
}

export function createIndonesiaEmblemTexture(maxAniso = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);

  // Outer golden crest ring
  ctx.fillStyle = "#d4a017";
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff8dc";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Inner red/white shield
  ctx.fillStyle = "#ce1126";
  ctx.beginPath();
  ctx.arc(128, 128, 92, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Stylized gold wings & star
  ctx.fillStyle = "#facc15";
  ctx.strokeStyle = "#713f12";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 62);
  ctx.lineTo(144, 106);
  ctx.lineTo(192, 106);
  ctx.lineTo(154, 134);
  ctx.lineTo(168, 178);
  ctx.lineTo(128, 150);
  ctx.lineTo(88, 178);
  ctx.lineTo(102, 134);
  ctx.lineTo(64, 106);
  ctx.lineTo(112, 106);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // "INDONESIA" banner
  ctx.fillStyle = "#111827";
  ctx.fillRect(36, 186, 184, 34);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 186, 184, 34);
  ctx.fillStyle = "#facc15";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("INDONESIA", 128, 203);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSignTexture(title, subtitle = "", bg = "#1e293b", fg = "#facc15", maxAniso = 4) {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, subtitle ? 64 : 84);
  if (subtitle) {
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText(subtitle, 256, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createWaterTexture(maxAniso = 4) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1f7e9c";
  ctx.fillRect(0, 0, 256, 256);
  let seed = 3333;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 22 + rand() * 54;
    ctx.fillStyle = rand() > 0.45 ? "rgba(186, 238, 255, 0.24)" : "rgba(14, 72, 102, 0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y, w, 4 + rand() * 6, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, { repeatX: 16, repeatY: 16, srgb: true, maxAniso });
}

export function createCamoTexture(maxAniso = 4) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#4d5d38";
  ctx.fillRect(0, 0, 128, 128);
  const cols = ["#2c3a22", "#6b6640", "#3b472b", "#202819"];
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.ellipse((i * 37) % 128, (i * 53) % 128, 14 + (i % 10), 8 + (i % 7), i * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true, maxAniso });
}

