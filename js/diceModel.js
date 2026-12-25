import * as THREE from 'three';

// Material slot order in Three.js BoxGeometry: [+X, -X, +Y, -Y, +Z, -Z]
// Matches Dice3D TARGET_EULER_BY_VALUE so opposite faces sum to 7: 2/5, 1/6, 3/4
export const DICE_SLOT_VALUES = [2, 5, 1, 6, 3, 4];

// Classic balanced pip coordinates in normalized [0..1] face space
const PIP_LAYOUTS = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.28], [0.72, 0.72]],
  3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
  5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
};

const PASTEL_FACE_THEMES = [
  { bg1: '#ffe4e6', bg2: '#fda4af', border: '#fb7185', pip: '#9f1239' }, // 2 - Sakura
  { bg1: '#ffedd5', bg2: '#fdba74', border: '#fb923c', pip: '#9a3412' }, // 5 - Peach
  { bg1: '#fef9c3', bg2: '#fde047', border: '#facc15', pip: '#b91c1c' }, // 1 - Butter (lucky red 1!)
  { bg1: '#dcfce7', bg2: '#86efac', border: '#4ade80', pip: '#166534' }, // 6 - Mint
  { bg1: '#dbeafe', bg2: '#93c5fd', border: '#60a5fa', pip: '#1e40af' }, // 3 - Sky
  { bg1: '#f3e8ff', bg2: '#d8b4fe', border: '#c084fc', pip: '#6b21a8' }, // 4 - Lavender
];

const bumpCache = new Map();
const skinMaterialCache = new Map();

/**
 * Create a smooth rounded-corner 3D cube geometry with accurate vertex normals
 * and preserved 6-face material groups (+X, -X, +Y, -Y, +Z, -Z).
 */
export function createRoundedDiceGeometry(size = 1.5, radiusRatio = 0.17, segments = 6) {
  const geo = new THREE.BoxGeometry(size, size, size, segments, segments, segments);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const half = size * 0.5;
  const r = size * radiusRatio;
  const inner = half - r;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(
      THREE.MathUtils.clamp(v.x, -inner, inner),
      THREE.MathUtils.clamp(v.y, -inner, inner),
      THREE.MathUtils.clamp(v.z, -inner, inner)
    );
    v.sub(c);
    const len = v.length();
    if (len > 1e-6) {
      v.divideScalar(len);
      norm.setXYZ(i, v.x, v.y, v.z);
      pos.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
  }

  pos.needsUpdate = true;
  norm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Concave dimple bump map per pip value (1..6) so directional lighting realistically
 * shades each carved pip cup as the dice tumbles in 3D!
 */
function getPipBumpTexture(value) {
  if (bumpCache.has(value)) return bumpCache.get(value);
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  // Neutral flat surface height
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, s, s);

  // Softly recessed rounded frame
  ctx.strokeStyle = '#d2d2d2';
  ctx.lineWidth = 8;
  roundRectPath(ctx, 18, 18, s - 36, s - 36, 36);
  ctx.stroke();

  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[1];
  const pipRadius = value === 1 ? s * 0.145 : s * 0.095;

  for (const [nx, ny] of pips) {
    const cx = nx * s;
    const cy = ny * s;
    const grad = ctx.createRadialGradient(cx, cy, pipRadius * 0.08, cx, cy, pipRadius * 1.15);
    grad.addColorStop(0, '#181818'); // deepest center of dimple
    grad.addColorStop(0.68, '#4a4a4a');
    grad.addColorStop(0.92, '#ffffff'); // crisp lip highlight
    grad.addColorStop(1, '#e8e8e8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, pipRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  bumpCache.set(value, tex);
  return tex;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Deterministic pseudo-random helper so procedural patterns stay crisp & repeatable
function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawDiceFaceCanvas(skinId, value, slotIdx) {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  // Optional separate emissive canvas for glowing skins (Lava & Galaxy)
  const needsEmissive = skinId === 'dice_lava' || skinId === 'dice_galaxy' || skinId === 'dice_crystal';
  let emCanvas = null;
  let emCtx = null;
  if (needsEmissive) {
    emCanvas = document.createElement('canvas');
    emCanvas.width = s;
    emCanvas.height = s;
    emCtx = emCanvas.getContext('2d');
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(0, 0, s, s);
  }

  const rng = seededRand(value * 97 + slotIdx * 31 + skinId.length * 13);
  let pipColor = '#271b12';
  let pipRingColor = 'rgba(255,255,255,0.45)';
  let pipGlowColor = null;

  // ==================== 1. BASE SURFACE ARTWORK BY SKIN ====================
  if (skinId === 'dice_crystal') {
    // Icy crystal sapphire gradient + geometric crystal facets
    const bg = ctx.createRadialGradient(s * 0.35, s * 0.3, s * 0.05, s * 0.5, s * 0.5, s * 0.75);
    bg.addColorStop(0, '#e0f2fe');
    bg.addColorStop(0.45, '#7dd3fc');
    bg.addColorStop(0.85, '#0284c7');
    bg.addColorStop(1, '#0369a1');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Subtle crystalline prism triangles
    for (let i = 0; i < 14; i++) {
      const x1 = rng() * s;
      const y1 = rng() * s;
      const rad = 50 + rng() * 110;
      const a = rng() * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(186,230,253,0.18)';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(a) * rad, y1 + Math.sin(a) * rad);
      ctx.lineTo(x1 + Math.cos(a + 1.1) * rad, y1 + Math.sin(a + 1.1) * rad);
      ctx.closePath();
      ctx.fill();
    }

    // Frosty inner bevel rim
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 10;
    roundRectPath(ctx, 34, 34, s - 68, s - 68, 62);
    ctx.stroke();

    pipColor = '#ffffff';
    pipRingColor = '#0284c7';
    pipGlowColor = '#7dd3fc';
  } else if (skinId === 'dice_lava') {
    // Dark obsidian rock with glowing magma cracks!
    const bg = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.08, s * 0.5, s * 0.5, s * 0.72);
    bg.addColorStop(0, '#2e1a16');
    bg.addColorStop(0.65, '#1c1110');
    bg.addColorStop(1, '#0e0707');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Glowing magma veins
    for (let i = 0; i < 9; i++) {
      let x = rng() * s;
      let y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      emCtx.beginPath();
      emCtx.moveTo(x, y);
      for (let seg = 0; seg < 4; seg++) {
        x += (rng() - 0.5) * 160;
        y += (rng() - 0.5) * 160;
        ctx.lineTo(x, y);
        emCtx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      emCtx.strokeStyle = '#ea580c';
      emCtx.lineWidth = 5;
      emCtx.stroke();
    }

    // Fiery border rim
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
    ctx.lineWidth = 9;
    roundRectPath(ctx, 34, 34, s - 68, s - 68, 62);
    ctx.stroke();

    emCtx.strokeStyle = '#dc2626';
    emCtx.lineWidth = 5;
    roundRectPath(emCtx, 34, 34, s - 68, s - 68, 62);
    emCtx.stroke();

    pipColor = '#fef08a';
    pipRingColor = '#ef4444';
    pipGlowColor = '#f97316';
  } else if (skinId === 'dice_gold') {
    // Luxury brushed 24K metallic gold
    const bg = ctx.createLinearGradient(0, 0, s, s);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.32, '#facc15');
    bg.addColorStop(0.68, '#eab308');
    bg.addColorStop(1, '#a16207');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Subtle diagonal metallic sheen lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    for (let i = -s; i < s * 2; i += 22) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + s, s);
      ctx.stroke();
    }

    // Double royal inlay border
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 10;
    roundRectPath(ctx, 36, 36, s - 72, s - 72, 58);
    ctx.stroke();
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 4;
    roundRectPath(ctx, 48, 48, s - 96, s - 96, 48);
    ctx.stroke();

    pipColor = value === 1 ? '#b91c1c' : '#1c1917';
    pipRingColor = '#fef9c3';
  } else if (skinId === 'dice_galaxy') {
    // Cosmic deep indigo + magenta/cyan nebula + starfield
    const bg = ctx.createRadialGradient(s * 0.35, s * 0.35, s * 0.05, s * 0.5, s * 0.5, s * 0.78);
    bg.addColorStop(0, '#581c87');
    bg.addColorStop(0.45, '#312e81');
    bg.addColorStop(0.85, '#1e1b4b');
    bg.addColorStop(1, '#09071a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Soft glowing nebula clouds
    for (let i = 0; i < 5; i++) {
      const nx = rng() * s;
      const ny = rng() * s;
      const nr = 90 + rng() * 120;
      const ng = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
      ng.addColorStop(0, i % 2 === 0 ? 'rgba(232,121,249,0.34)' : 'rgba(56,189,248,0.32)');
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twinkling stars
    for (let i = 0; i < 42; i++) {
      const sx = 24 + rng() * (s - 48);
      const sy = 24 + rng() * (s - 48);
      const sr = 1.4 + rng() * 3.2;
      ctx.fillStyle = i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#f0abfc' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      if (sr > 2.6) {
        emCtx.fillStyle = ctx.fillStyle;
        emCtx.beginPath();
        emCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        emCtx.fill();
      }
    }

    ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
    ctx.lineWidth = 8;
    roundRectPath(ctx, 34, 34, s - 68, s - 68, 62);
    ctx.stroke();

    pipColor = '#e0f2fe';
    pipRingColor = '#a855f7';
    pipGlowColor = '#38bdf8';
  } else if (skinId === 'dice_pastel') {
    const theme = PASTEL_FACE_THEMES[slotIdx % PASTEL_FACE_THEMES.length];
    const bg = ctx.createRadialGradient(s * 0.32, s * 0.28, s * 0.05, s * 0.5, s * 0.5, s * 0.78);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.25, theme.bg1);
    bg.addColorStop(1, theme.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 10;
    roundRectPath(ctx, 34, 34, s - 68, s - 68, 64);
    ctx.stroke();

    pipColor = theme.pip;
    pipRingColor = 'rgba(255,255,255,0.85)';
  } else {
    // DEFAULT BRAND-NEW CLASSIC IVORY BOARDGAME DIE (replaces old flat green PNGs!)
    const bg = ctx.createRadialGradient(s * 0.34, s * 0.3, s * 0.05, s * 0.5, s * 0.5, s * 0.76);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.65, '#faf5e8');
    bg.addColorStop(1, '#e8dcc4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Subtle warm golden-wood decorative frame
    ctx.strokeStyle = 'rgba(180, 138, 78, 0.42)';
    ctx.lineWidth = 9;
    roundRectPath(ctx, 36, 36, s - 72, s - 72, 62);
    ctx.stroke();

    // Classic lucky crimson-red pip for 1, crisp espresso-black for 2..6!
    pipColor = value === 1 ? '#dc2626' : '#261a12';
    pipRingColor = value === 1 ? 'rgba(254, 202, 202, 0.8)' : 'rgba(255, 255, 255, 0.75)';
  }

  // ==================== 2. CRISP 3D-SHADED CONCAVE PIPS ====================
  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[1];
  const pipRadius = value === 1 ? s * 0.135 : s * 0.088;

  for (const [nx, ny] of pips) {
    const cx = nx * s;
    const cy = ny * s;

    // Optional outer glow for glowing skins
    if (pipGlowColor) {
      const g = ctx.createRadialGradient(cx, cy, pipRadius * 0.4, cx, cy, pipRadius * 1.65);
      g.addColorStop(0, pipGlowColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, pipRadius * 1.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle recessed bezel highlight ring (bottom-right specular catchlight)
    ctx.fillStyle = pipRingColor;
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 4, pipRadius * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Main pip body with internal concave shading
    const pipGrad = ctx.createRadialGradient(
      cx + pipRadius * 0.28,
      cy + pipRadius * 0.28,
      pipRadius * 0.08,
      cx,
      cy,
      pipRadius
    );
    if (pipGlowColor) {
      pipGrad.addColorStop(0, '#ffffff');
      pipGrad.addColorStop(0.55, pipColor);
      pipGrad.addColorStop(1, pipRingColor);
    } else {
      pipGrad.addColorStop(0, pipColor);
      pipGrad.addColorStop(0.72, pipColor);
      pipGrad.addColorStop(1, '#090604');
    }
    ctx.fillStyle = pipGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, pipRadius, 0, Math.PI * 2);
    ctx.fill();

    // Tiny glossy specular dot inside the pip
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath();
    ctx.arc(cx - pipRadius * 0.28, cy - pipRadius * 0.28, pipRadius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Paint bright emissive pip for glowing skins
    if (emCtx && pipGlowColor) {
      emCtx.fillStyle = pipColor;
      emCtx.beginPath();
      emCtx.arc(cx, cy, pipRadius * 1.05, 0, Math.PI * 2);
      emCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  let emissiveMap = null;
  if (emCanvas) {
    emissiveMap = new THREE.CanvasTexture(emCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.anisotropy = 4;
  }

  return { map, emissiveMap };
}

/**
 * Build (and cache) the 6 high-detail PBR materials for any dice skin ID.
 */
export function getDiceMaterialsForSkin(skinDef) {
  const skinId = skinDef?.id || 'dice_default';
  if (skinMaterialCache.has(skinId)) {
    return skinMaterialCache.get(skinId);
  }

  const isGold = skinId === 'dice_gold';
  const isCrystal = skinId === 'dice_crystal';
  const isLava = skinId === 'dice_lava';
  const isGalaxy = skinId === 'dice_galaxy';
  const isPastel = skinId === 'dice_pastel';

  const materials = DICE_SLOT_VALUES.map((val, slotIdx) => {
    const { map, emissiveMap } = drawDiceFaceCanvas(skinId, val, slotIdx);
    const bumpMap = getPipBumpTexture(val);

    const matOpts = {
      map,
      bumpMap,
      bumpScale: 0.065,
      roughness: isCrystal ? 0.08 : isGold ? 0.16 : isPastel ? 0.18 : isLava ? 0.42 : 0.15,
      metalness: isGold ? 0.82 : isCrystal ? 0.25 : isGalaxy ? 0.35 : 0.06,
    };

    if (emissiveMap) {
      matOpts.emissive = new THREE.Color(isLava ? '#ff6a00' : isGalaxy ? '#a855f7' : '#38bdf8');
      matOpts.emissiveMap = emissiveMap;
      matOpts.emissiveIntensity = isLava ? 1.15 : isGalaxy ? 0.95 : 0.45;
    }

    return new THREE.MeshStandardMaterial(matOpts);
  });

  skinMaterialCache.set(skinId, materials);
  return materials;
}

export function createDiceMesh(skinDef, size = 1.5) {
  const geo = createRoundedDiceGeometry(size, 0.17, 6);
  const mats = getDiceMaterialsForSkin(skinDef);
  const mesh = new THREE.Mesh(geo, mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
