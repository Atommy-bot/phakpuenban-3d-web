import * as THREE from 'three';
import { createDiceMesh } from './diceModel.js?v=11';

const faceTextureCache = new Map();
const customFaceTexCache = new Map();

function shadeHex(hex, delta) {
  try {
    const clean = String(hex).replace('#', '');
    const num = parseInt(clean, 16);
    const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + delta));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + delta));
    const b = Math.max(0, Math.min(255, (num & 255) + delta));
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  } catch {
    return hex;
  }
}

/**
 * Base skin texture (with subtle figurine shading + optional preset mouth/freckles when NOT using a custom drawn face).
 */
function createHeadBaseTexture(skinTone, faceStyle, cheekStyle, useCustomFace, isMecha) {
  const key = `v3|${skinTone}|${useCustomFace ? 'custom' : faceStyle}|${useCustomFace ? 'none' : cheekStyle}|${isMecha ? 'm' : 'n'}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Warm figurine skin gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, shadeHex(skinTone, 8));
  grad.addColorStop(0.68, skinTone);
  grad.addColorStop(1, shadeHex(skinTone, -18));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  if (!useCustomFace && !isMecha) {
    const cx = 128;
    const cy = 70;

    if (cheekStyle === 'freckles') {
      ctx.fillStyle = '#9c5a3c';
      [[-27, 8], [-22, 11], [-30, 12], [27, 8], [22, 11], [30, 12]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 2.0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.strokeStyle = '#331d13';
    ctx.fillStyle = '#331d13';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (faceStyle === 'happy') {
      ctx.fillStyle = '#e05868';
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 9.5, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 9.5, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.stroke();
    } else if (faceStyle === 'uwu') {
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(cx - 5, cy + 13, 5.2, 0.1 * Math.PI, 0.92 * Math.PI);
      ctx.arc(cx + 5, cy + 13, 5.2, 0.08 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else if (faceStyle === 'cool') {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 15);
      ctx.quadraticCurveTo(cx + 2, cy + 19, cx + 12, cy + 11);
      ctx.stroke();
    } else if (faceStyle === 'silly') {
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 13);
      ctx.lineTo(cx + 10, cy + 13);
      ctx.stroke();
    } else if (faceStyle === 'sleepy') {
      ctx.fillStyle = '#df6a6e';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 15, 5.0, 6.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (faceStyle === 'fierce') {
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 17);
      ctx.quadraticCurveTo(cx, cy + 11, cx + 10, cy + 17);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  faceTextureCache.set(key, tex);
  return tex;
}

/**
 * Load & cache a transparent PNG dataURL into a crisp THREE.CanvasTexture for custom hand-drawn faces!
 */
function getCustomFaceTextureFromDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  if (customFaceTexCache.has(dataUrl)) return customFaceTexCache.get(dataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, 0, 0, 256, 256);
    tex.needsUpdate = true;
  };
  img.src = dataUrl;

  // Cap cache size to avoid unbounded memory growth during long sessions
  if (customFaceTexCache.size > 24) {
    const firstKey = customFaceTexCache.keys().next().value;
    customFaceTexCache.get(firstKey)?.dispose();
    customFaceTexCache.delete(firstKey);
  }
  customFaceTexCache.set(dataUrl, tex);
  return tex;
}

function createSneakerOrBoot(shoeColor, soleColor, accentColor, style = 'boot') {
  const g = new THREE.Group();
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.42, metalness: 0.08 });
  const soleMat = new THREE.MeshStandardMaterial({ color: soleColor, roughness: 0.6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42 });

  if (style === 'mecha') {
    const metalMat = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.22, metalness: 0.72 });
    const glowMat = new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.65, roughness: 0.2 });
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.38), metalMat);
    foot.position.set(0, -0.08, 0.06);
    foot.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.4), glowMat);
    sole.position.set(0, -0.15, 0.06);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.14, 12), accentMat);
    guard.position.set(0, 0.04, 0.01);
    g.add(foot, sole, guard);
    return g;
  }

  if (style === 'paw') {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), shoeMat);
    paw.scale.set(0.98, 0.65, 1.25);
    paw.position.set(0, -0.07, 0.06);
    paw.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), soleMat);
    pad.scale.set(1.0, 0.4, 1.0);
    pad.position.set(0, -0.13, 0.08);
    g.add(paw, pad);
    return g;
  }

  // Stylized sneaker / adventure boot with toe cap, sole, tongue & stripe!
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.068, 0.37), soleMat);
  sole.position.set(0, -0.14, 0.055);
  sole.castShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.145, 0.27), shoeMat);
  upper.position.set(0, -0.05, 0.025);
  upper.castShadow = true;

  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 10), style === 'sneaker' ? soleMat : shoeMat);
  toe.scale.set(0.96, 0.68, 1.08);
  toe.position.set(0, -0.065, 0.155);
  toe.castShadow = true;

  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.033, 8, 16), accentMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.032, 0);

  // Cute lace / strap bars across the front
  const lace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.08), soleMat);
  lace.position.set(0, 0.015, 0.12);
  lace.rotation.x = 0.42;

  g.add(sole, upper, toe, cuff, lace);
  return g;
}

function createHerbBackpack(accentColor = '#f5b700') {
  const pack = new THREE.Group();
  const wovenMat = new THREE.MeshStandardMaterial({ color: '#b8834e', roughness: 0.72 });
  const strapMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.32 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.38 });
  const claspMat = new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.55, roughness: 0.25 });

  // Rounded backpack shell
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.24), wovenMat);
  body.castShadow = true;
  pack.add(body);

  // Side mini pouches
  [-1, 1].forEach((s) => {
    const pouch = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.22, 10), strapMat);
    pouch.position.set(s * 0.24, -0.06, 0);
    pack.add(pouch);
  });

  // Top flap lid & brass buckle
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.13, 0.27), strapMat);
  flap.position.set(0, 0.18, 0);
  pack.add(flap);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), claspMat);
  clasp.position.set(0, 0.12, -0.13);
  pack.add(clasp);

  // Cute herb leaves peeking out
  const leafGeo = new THREE.SphereGeometry(0.105, 10, 8);
  leafGeo.scale(1.35, 0.35, 0.75);
  [
    [-0.12, 0.32, -0.02, 0.3, 0.45, leafMat],
    [0.02, 0.35, 0.02, -0.2, 0.1, leafDarkMat],
    [0.14, 0.31, -0.03, 0.25, -0.5, leafMat],
  ].forEach(([x, y, z, rx, rz, mat]) => {
    const lf = new THREE.Mesh(leafGeo, mat);
    lf.position.set(x, y, z);
    lf.rotation.set(rx, 0, rz);
    pack.add(lf);
  });

  return pack;
}

export function createCartoonCharacter(options = {}) {
  const {
    bodyStyle = 'chibi',
    skinTone = '#ffe2c2',
    hairColor = '#2c1e16',
    outfitColor = '#2e8b57',
    accentColor = '#f59e0b',
    outfitStyle = 'adventurer',
    hairStyle = 'sprout',
    faceAccessory = 'none',
    backAccessory = 'backpack',
    faceStyle = 'happy',
    cheekStyle = 'blush',
    useCustomFace = false,
    customFaceData = '',
    customFaceCanvas = null, // Optional live canvas for 60fps real-time painting!
    charSkin = 'char_default',
    ringColor = outfitColor,
  } = options;

  const isGolden = charSkin === 'char_golden';
  const isMecha = bodyStyle === 'mecha';
  const isMascot = bodyStyle === 'mascot';
  const isHero = bodyStyle === 'hero';

  const effectiveSkin = isGolden ? '#fde047' : skinTone;
  const effectiveOutfit = isGolden ? '#eab308' : outfitColor;
  const effectiveAccent = isGolden ? '#fef08a' : accentColor;
  const effectiveHair = isGolden ? '#ca8a04' : hairColor;
  const outfitDark = isGolden ? '#a16207' : shadeHex(effectiveOutfit, -36);
  const outfitLight = isGolden ? '#fef08a' : shadeHex(effectiveOutfit, 26);

  // Body-type proportional presets (creates truly distinct 3D silhouettes!)
  const bodyMetrics = isHero
    ? { legLen: 0.32, hipY: 0.56, torsoH: 0.64, torsoTopR: 0.27, torsoBotR: 0.34, shoulderX: 0.41, armLen: 0.34, headY: 1.72, headR: 0.455, headScale: [1.02, 1.0, 0.99] }
    : isMascot
      ? { legLen: 0.16, hipY: 0.38, torsoH: 0.58, torsoTopR: 0.35, torsoBotR: 0.47, shoulderX: 0.46, armLen: 0.22, headY: 1.48, headR: 0.53, headScale: [1.11, 0.96, 1.06] }
      : isMecha
        ? { legLen: 0.25, hipY: 0.48, torsoH: 0.56, torsoTopR: 0.32, torsoBotR: 0.36, shoulderX: 0.45, armLen: 0.29, headY: 1.56, headR: 0.48, headScale: [1.08, 0.95, 1.02] }
        : { legLen: 0.23, hipY: 0.46, torsoH: 0.55, torsoTopR: 0.28, torsoBotR: 0.39, shoulderX: 0.4, armLen: 0.27, headY: 1.54, headR: 0.505, headScale: [1.07, 0.97, 1.03] };

  const root = new THREE.Group();

  // Base color indicator ring
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.78, 28),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  root.add(baseRing);

  // Golden active-turn halo
  const activeHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1.04, 32),
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  activeHalo.rotation.x = -Math.PI / 2;
  activeHalo.position.y = 0.04;
  activeHalo.visible = false;
  root.add(activeHalo);

  const rig = new THREE.Group();
  root.add(rig);

  const outfitMat = new THREE.MeshStandardMaterial({
    color: effectiveOutfit,
    roughness: isGolden ? 0.16 : isMecha ? 0.24 : isMascot ? 0.78 : 0.42,
    metalness: isGolden ? 0.82 : isMecha ? 0.55 : 0.06,
  });
  const outfitTrimMat = new THREE.MeshStandardMaterial({
    color: outfitLight,
    roughness: isGolden ? 0.18 : isMecha ? 0.28 : 0.46,
    metalness: isGolden ? 0.75 : isMecha ? 0.45 : 0.05,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: effectiveAccent,
    roughness: isGolden ? 0.2 : isMecha ? 0.25 : 0.42,
    metalness: isGolden ? 0.75 : isMecha ? 0.5 : 0.14,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: outfitDark,
    roughness: isGolden ? 0.2 : isMecha ? 0.3 : 0.55,
    metalness: isGolden ? 0.7 : isMecha ? 0.55 : 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: effectiveSkin,
    roughness: isGolden ? 0.18 : isMecha ? 0.26 : 0.4,
    metalness: isGolden ? 0.72 : isMecha ? 0.42 : 0.02,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#fef9c3' : '#fff8ec',
    roughness: 0.48,
    metalness: isGolden ? 0.4 : 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.2,
    metalness: 0.8,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.22,
    metalness: 0.78,
  });

  // ==================== 1. ARTICULATED LEGS + STYLIZED BOOTS/SNEAKERS/PAWS ====================
  const shoeStyle = isMecha ? 'mecha' : isMascot ? 'paw' : outfitStyle === 'hoodie' ? 'sneaker' : 'boot';
  const shoeColor = isGolden
    ? '#b45309'
    : isMecha
      ? outfitDark
      : isMascot
        ? effectiveOutfit
        : outfitStyle === 'hoodie'
          ? effectiveAccent
          : '#5a3a22';

  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (isMascot ? 0.23 : 0.195), bodyMetrics.hipY - 0.04, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(isMascot ? 0.135 : 0.11, isMascot ? 0.125 : 0.098, bodyMetrics.legLen, 12),
      shortsMat
    );
    thigh.position.y = -bodyMetrics.legLen * 0.5;
    thigh.castShadow = true;
    legPivot.add(thigh);

    if (isMecha) {
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), silverMat);
      knee.position.set(0, -bodyMetrics.legLen * 0.55, 0.05);
      legPivot.add(knee);
    }

    const boot = createSneakerOrBoot(
      shoeColor,
      isGolden ? '#fef08a' : '#f8f4ea',
      effectiveAccent,
      shoeStyle
    );
    boot.position.y = -bodyMetrics.legLen - 0.02;
    legPivot.add(boot);

    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  rig.add(leftLeg, rightLeg);

  // ==================== 2. SCULPTED TORSO & 6 DETAILED OUTFIT STYLES ====================
  const torsoCenterY = bodyMetrics.hipY + bodyMetrics.torsoH * 0.52;
  const neckY = bodyMetrics.hipY + bodyMetrics.torsoH + 0.06;

  // Hips / pelvis base
  const hips = new THREE.Mesh(new THREE.SphereGeometry(bodyMetrics.torsoBotR * 0.92, 18, 12), shortsMat);
  hips.scale.set(1.06, 0.65, 0.96);
  hips.position.y = bodyMetrics.hipY;
  hips.castShadow = true;
  rig.add(hips);

  // Main sculpted torso
  if (isMascot) {
    const plushBody = new THREE.Mesh(new THREE.SphereGeometry(0.45, 22, 16), outfitMat);
    plushBody.scale.set(1.08, 1.05, 1.0);
    plushBody.position.y = torsoCenterY;
    plushBody.castShadow = true;
    rig.add(plushBody);

    // Cute plush tummy oval patch!
    const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), creamMat);
    tummy.scale.set(1.0, 1.12, 0.45);
    tummy.position.set(0, torsoCenterY - 0.03, 0.34);
    rig.add(tummy);
  } else if (isMecha) {
    const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, bodyMetrics.torsoH, 8), outfitMat);
    chassis.position.y = torsoCenterY;
    chassis.castShadow = true;
    rig.add(chassis);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.44), outfitTrimMat);
    chestPlate.position.set(0, torsoCenterY + 0.08, 0.04);
    chestPlate.castShadow = true;
    rig.add(chestPlate);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: effectiveAccent, emissive: effectiveAccent, emissiveIntensity: 0.9, roughness: 0.15 })
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, torsoCenterY + 0.1, 0.27);
    rig.add(core);
  } else {
    const tunic = new THREE.Mesh(
      new THREE.CylinderGeometry(bodyMetrics.torsoTopR, bodyMetrics.torsoBotR, bodyMetrics.torsoH, 20),
      outfitStyle === 'overalls' ? creamMat : outfitMat
    );
    tunic.position.y = torsoCenterY;
    tunic.castShadow = true;
    rig.add(tunic);

    const chest = new THREE.Mesh(
      new THREE.SphereGeometry(bodyMetrics.torsoTopR * 1.12, 18, 12),
      outfitStyle === 'overalls' ? creamMat : outfitMat
    );
    chest.scale.set(1.04, 0.82, 0.92);
    chest.position.y = neckY - 0.16;
    chest.castShadow = true;
    rig.add(chest);
  }

  // --- Outfit-Specific 3D Clothing Layers! ---
  let outfitCapeMesh = null;

  if (outfitStyle === 'adventurer') {
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.11, bodyMetrics.torsoH * 0.78, 0.09), outfitTrimMat);
    placket.position.set(0, torsoCenterY + 0.04, bodyMetrics.torsoBotR * 0.78);
    rig.add(placket);
    [torsoCenterY + 0.14, torsoCenterY].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), goldMat);
      btn.position.set(0, by, bodyMetrics.torsoBotR * 0.88);
      rig.add(btn);
    });
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(bodyMetrics.torsoBotR * 0.92, 0.05, 10, 24),
      new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.6 })
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = bodyMetrics.hipY + 0.12;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.07), goldMat);
    buckle.position.set(0, bodyMetrics.hipY + 0.12, bodyMetrics.torsoBotR * 0.94);
    rig.add(belt, buckle);
  } else if (outfitStyle === 'hoodie') {
    // Ribbed hem band + kangaroo pocket + drawstrings + folded 3D hood on back!
    const hem = new THREE.Mesh(new THREE.TorusGeometry(bodyMetrics.torsoBotR * 0.94, 0.055, 10, 24), accentMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = bodyMetrics.hipY + 0.08;
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.12), outfitTrimMat);
    pocket.position.set(0, bodyMetrics.hipY + 0.22, bodyMetrics.torsoBotR * 0.8);
    rig.add(hem, pocket);

    // Drawstrings
    [-0.075, 0.075].forEach((dx) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), creamMat);
      cord.position.set(dx, neckY - 0.18, bodyMetrics.torsoTopR * 1.12);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), accentMat);
      tip.position.set(dx, neckY - 0.29, bodyMetrics.torsoTopR * 1.12);
      rig.add(cord, tip);
    });

    // Folded 3D hoodie hood behind the neck
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), outfitMat);
    hood.scale.set(1.25, 0.65, 0.9);
    hood.position.set(0, neckY - 0.06, -0.22);
    const hoodTrim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 18), accentMat);
    hoodTrim.rotation.x = Math.PI / 2 + 0.25;
    hoodTrim.position.set(0, neckY - 0.01, -0.02);
    rig.add(hood, hoodTrim);
  } else if (outfitStyle === 'lanna') {
    // Traditional Northern Thai Lanna woven tunic: Mandarin collar, woven trim, silver buttons, waist sash!
    const mandarin = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.12, 18), accentMat);
    mandarin.position.y = neckY + 0.01;
    const weaveStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, bodyMetrics.torsoH * 0.85, 0.08), accentMat);
    weaveStrip.position.set(0, torsoCenterY + 0.02, bodyMetrics.torsoBotR * 0.8);
    rig.add(mandarin, weaveStrip);

    // Silver Lanna coin buttons!
    [0.18, 0.06, -0.06].forEach((dy) => {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 12), silverMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, torsoCenterY + dy, bodyMetrics.torsoBotR * 0.89);
      rig.add(btn);
    });

    // Woven Thai waist sash + hanging side knot!
    const sash = new THREE.Mesh(new THREE.TorusGeometry(bodyMetrics.torsoBotR * 0.94, 0.068, 10, 24), accentMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = bodyMetrics.hipY + 0.13;
    const sashDrape = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.04), accentMat);
    sashDrape.position.set(0.24, bodyMetrics.hipY - 0.02, bodyMetrics.torsoBotR * 0.72);
    sashDrape.rotation.z = 0.18;
    rig.add(sash, sashDrape);
  } else if (outfitStyle === 'overalls') {
    // Gardener overalls bib + denim pants lower + straps + gold buttons + mini chest pocket!
    const lowerOveralls = new THREE.Mesh(
      new THREE.CylinderGeometry(bodyMetrics.torsoBotR * 0.88, bodyMetrics.torsoBotR * 1.03, bodyMetrics.torsoH * 0.56, 18),
      outfitMat
    );
    lowerOveralls.position.y = bodyMetrics.hipY + 0.16;
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.12), outfitMat);
    bib.position.set(0, torsoCenterY + 0.08, bodyMetrics.torsoBotR * 0.72);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.05), outfitTrimMat);
    pocket.position.set(0, torsoCenterY + 0.06, bodyMetrics.torsoBotR * 0.85);
    rig.add(lowerOveralls, bib, pocket);

    // Dual shoulder straps + brass buttons
    [-0.14, 0.14].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.38), outfitMat);
      strap.position.set(sx, neckY - 0.1, 0);
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), goldMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(sx, torsoCenterY + 0.19, bodyMetrics.torsoBotR * 0.86);
      rig.add(strap, btn);
    });
  } else if (outfitStyle === 'cape') {
    // Knight chest armor crest + shoulder pauldrons + flowing accent shoulder cape!
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), accentMat);
    crest.scale.set(1, 1.25, 0.45);
    crest.position.set(0, torsoCenterY + 0.1, bodyMetrics.torsoBotR * 0.88);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(bodyMetrics.torsoBotR * 0.94, 0.052, 10, 24), accentMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = bodyMetrics.hipY + 0.12;
    rig.add(crest, belt);

    [-1, 1].forEach((side) => {
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        accentMat
      );
      pauldron.position.set(side * (bodyMetrics.shoulderX + 0.03), neckY - 0.09, 0);
      pauldron.rotation.z = side * -0.42;
      rig.add(pauldron);
    });

    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.54, bodyMetrics.torsoH + 0.28, 14, 1, true, Math.PI * 0.68, Math.PI * 0.64),
      new THREE.MeshStandardMaterial({ color: effectiveAccent, roughness: 0.5, side: THREE.DoubleSide })
    );
    cape.position.set(0, torsoCenterY - 0.08, -0.08);
    cape.castShadow = true;
    rig.add(cape);
    outfitCapeMesh = cape;
  } else if (outfitStyle === 'dress') {
    // Flared pleated skirt + ruffled accent hem + waist ribbon bow!
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(bodyMetrics.torsoBotR * 0.82, bodyMetrics.torsoBotR * 1.38, 0.42, 24),
      outfitMat
    );
    skirt.position.y = bodyMetrics.hipY + 0.08;
    skirt.castShadow = true;
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(bodyMetrics.torsoBotR * 1.35, 0.042, 10, 28), accentMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = bodyMetrics.hipY - 0.12;
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(bodyMetrics.torsoBotR * 0.88, 0.048, 10, 24), accentMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.y = bodyMetrics.hipY + 0.26;
    rig.add(skirt, hemTrim, waistBand);

    // Cute waist bow in front!
    const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), accentMat);
    bowCenter.position.set(0, bodyMetrics.hipY + 0.26, bodyMetrics.torsoBotR * 0.92);
    rig.add(bowCenter);
    [-1, 1].forEach((side) => {
      const loop = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 8), accentMat);
      loop.rotation.z = side * Math.PI / 2;
      loop.position.set(side * 0.09, bodyMetrics.hipY + 0.26, bodyMetrics.torsoBotR * 0.92);
      rig.add(loop);
    });
  }

  // Crisp collar + neck
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(isMascot ? 0.28 : 0.23, 0.062, 10, 20),
    outfitStyle === 'lanna' ? accentMat : creamMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = neckY - 0.02;
  rig.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.16, 12), skinMat);
  neck.position.y = neckY + 0.05;
  rig.add(neck);

  // ==================== 3. LAYERED ARTICULATED ARMS ====================
  const armMat = outfitStyle === 'overalls' ? creamMat : outfitMat;
  const buildArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * bodyMetrics.shoulderX, neckY - 0.1, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(isMascot ? 0.16 : 0.145, 12, 10), armMat);
    shoulder.castShadow = true;
    armPivot.add(shoulder);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(isMascot ? 0.13 : 0.105, isMascot ? 0.115 : 0.09, bodyMetrics.armLen, 10),
      armMat
    );
    sleeve.position.set(side * 0.04, -bodyMetrics.armLen * 0.56, 0);
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(isMascot ? 0.11 : 0.092, 0.028, 8, 14),
      isMecha ? silverMat : outfitStyle === 'hoodie' ? accentMat : creamMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.068, -bodyMetrics.armLen - 0.01, 0);
    armPivot.add(cuff);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(isMascot ? 0.115 : 0.102, 12, 10),
      isMecha ? silverMat : skinMat
    );
    hand.position.set(side * 0.08, -bodyMetrics.armLen - 0.08, 0.02);
    hand.castShadow = true;
    armPivot.add(hand);

    return armPivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  rig.add(leftArm, rightArm);

  // ==================== 4. SCULPTED 3D HEAD + CUSTOM FACE DECAL SUPPORT ====================
  const headGroup = new THREE.Group();
  headGroup.position.y = bodyMetrics.headY;
  rig.add(headGroup);

  const [hsx, hsy, hsz] = bodyMetrics.headScale;
  const headR = bodyMetrics.headR;

  const hasCustomFace = Boolean(useCustomFace && (customFaceCanvas || (customFaceData && customFaceData.startsWith('data:image/'))));
  const headBaseTex = createHeadBaseTexture(effectiveSkin, faceStyle, cheekStyle, hasCustomFace, isMecha);
  const headMat = new THREE.MeshStandardMaterial({
    map: headBaseTex,
    roughness: isGolden ? 0.18 : isMecha ? 0.24 : 0.4,
    metalness: isGolden ? 0.68 : isMecha ? 0.48 : 0.02,
  });

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 28, 22), headMat);
  headMesh.scale.set(hsx, hsy, hsz);
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Mecha dark glossy curved LED visor faceplate + ear-bolts + glowing antenna!
  if (isMecha) {
    const visorMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.08,
      metalness: 0.85,
    });
    const visorPlate = new THREE.Mesh(
      new THREE.SphereGeometry(headR + 0.014, 24, 18, Math.PI / 2 - 0.68, 1.36, Math.PI / 2 - 0.56, 1.12),
      visorMat
    );
    visorPlate.scale.set(hsx, hsy, hsz);
    headGroup.add(visorPlate);

    // Metallic ear bolts
    [-1, 1].forEach((side) => {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), silverMat);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(side * (headR * hsx + 0.02), 0, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16), accentMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * (headR * hsx + 0.07), 0, 0);
      headGroup.add(bolt, ring);
    });

    // Cute glowing robot antenna on top
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.24, 8), silverMat);
    stem.position.y = headR * hsy + 0.1;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 10),
      new THREE.MeshStandardMaterial({ color: effectiveAccent, emissive: effectiveAccent, emissiveIntensity: 0.9 })
    );
    bulb.position.y = headR * hsy + 0.24;
    headGroup.add(stem, bulb);
  } else {
    // Sculpted 3D Ears
    const innerEarMat = new THREE.MeshStandardMaterial({
      color: isGolden ? '#f59e0b' : shadeHex(effectiveSkin, -18),
      roughness: 0.5,
    });
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skinMat);
      ear.scale.set(0.54, 0.92, 0.72);
      ear.position.set(side * (headR * hsx - 0.01), -0.02, -0.02);
      ear.castShadow = true;
      headGroup.add(ear);

      const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), innerEarMat);
      earInner.scale.set(0.42, 0.78, 0.52);
      earInner.position.set(side * (headR * hsx), -0.02, 0.02);
      headGroup.add(earInner);
    });
  }

  // --- CUSTOM HAND-DRAWN FACE PATCH (Zero-distortion curved front face decal!) ---
  let customFaceTexture = null;
  if (hasCustomFace) {
    if (customFaceCanvas) {
      customFaceTexture = new THREE.CanvasTexture(customFaceCanvas);
      customFaceTexture.colorSpace = THREE.SRGBColorSpace;
      customFaceTexture.anisotropy = 4;
    } else {
      customFaceTexture = getCustomFaceTextureFromDataUrl(customFaceData);
    }

    if (customFaceTexture) {
      // phi centered at +PI/2 (+Z front!), spanning ±0.64 rad horizontally & ±0.58 rad vertically
      const decalGeo = new THREE.SphereGeometry(
        headR + (isMecha ? 0.026 : 0.016),
        32,
        24,
        Math.PI / 2 - 0.64,
        1.28,
        Math.PI / 2 - 0.58,
        1.16
      );
      const decalMat = isMecha
        ? new THREE.MeshBasicMaterial({
            map: customFaceTexture,
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
          })
        : new THREE.MeshStandardMaterial({
            map: customFaceTexture,
            transparent: true,
            roughness: 0.88,
            metalness: 0.0,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
          });
      const decalMesh = new THREE.Mesh(decalGeo, decalMat);
      decalMesh.scale.set(hsx, hsy, hsz);
      headGroup.add(decalMesh);
    }
  } else {
    // --- UPGRADED 3D PRESET FACIAL FEATURES ---
    const frontZ = headR * hsz;
    if (!isMecha) {
      const noseMat = new THREE.MeshStandardMaterial({
        color: isGolden ? '#fde047' : shadeHex(effectiveSkin, -12),
        roughness: 0.35,
      });
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), noseMat);
      nose.scale.set(1.1, 0.84, 0.82);
      nose.position.set(0, -0.045, frontZ + 0.005);
      headGroup.add(nose);
    }

    const eyeDarkMat = isMecha
      ? new THREE.MeshBasicMaterial({ color: effectiveAccent })
      : new THREE.MeshStandardMaterial({ color: '#1b120e', roughness: 0.06, metalness: 0.12 });
    const eyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const irisMat = new THREE.MeshStandardMaterial({ color: shadeHex(effectiveHair, 24), roughness: 0.2 });
    const browMat = new THREE.MeshStandardMaterial({ color: isMecha ? effectiveAccent : effectiveHair, roughness: 0.6 });

    const addCute3DEye = (x, y, radius = 0.082, bigSparkle = false) => {
      const ez = frontZ * 0.91 + (isMecha ? 0.03 : 0);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), eyeDarkMat);
      eye.scale.set(0.9, 1.15, 0.52);
      eye.position.set(x, y, ez);
      headGroup.add(eye);

      if (!isMecha) {
        const iris = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.66, 10, 8), irisMat);
        iris.scale.set(0.9, 0.85, 0.45);
        iris.position.set(x, y - radius * 0.2, ez + 0.014);
        headGroup.add(iris);
      }

      const sp1 = new THREE.Mesh(new THREE.SphereGeometry(bigSparkle ? 0.034 : 0.025, 8, 8), eyeShineMat);
      sp1.position.set(x - radius * 0.3, y + radius * 0.38, ez + 0.036);
      headGroup.add(sp1);

      if (bigSparkle) {
        const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyeShineMat);
        sp2.position.set(x + radius * 0.28, y - radius * 0.24, ez + 0.034);
        headGroup.add(sp2);
      }
    };

    const eyeX = headR * 0.35;
    if (faceStyle === 'happy') {
      addCute3DEye(-eyeX, 0.04, 0.08, false);
      addCute3DEye(eyeX, 0.04, 0.08, false);
      [-1, 1].forEach((side) => {
        const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.085, 4, 8), browMat);
        brow.rotation.z = Math.PI / 2 - side * 0.16;
        brow.position.set(side * eyeX, 0.17, frontZ * 0.92);
        headGroup.add(brow);
      });
    } else if (faceStyle === 'uwu') {
      addCute3DEye(-eyeX, 0.03, 0.095, true);
      addCute3DEye(eyeX, 0.03, 0.095, true);
    } else if (faceStyle === 'cool') {
      // Sleek rounded 3D sunglasses!
      const frameMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.12, metalness: 0.7 });
      const lensMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        emissive: '#38bdf8',
        emissiveIntensity: 0.22,
        roughness: 0.05,
        metalness: 0.92,
      });
      [-1, 1].forEach((side) => {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.04, 16), lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.rotation.z = side * -0.15;
        lens.scale.set(1.15, 1, 0.82);
        lens.position.set(side * eyeX, 0.045, frontZ * 0.96);
        headGroup.add(lens);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 18), frameMat);
        rim.scale.set(1.15, 0.82, 1);
        rim.rotation.y = side * -0.18;
        rim.position.set(side * eyeX, 0.045, frontZ * 0.96);
        headGroup.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.04), frameMat);
      bridge.position.set(0, 0.06, frontZ * 0.97);
      headGroup.add(bridge);
    } else if (faceStyle === 'silly') {
      const wink1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.092, 4, 8), browMat);
      wink1.rotation.z = 1.2;
      wink1.position.set(-eyeX, 0.065, frontZ * 0.94);
      const wink2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.092, 4, 8), browMat);
      wink2.rotation.z = -1.2;
      wink2.position.set(-eyeX, 0.025, frontZ * 0.94);
      headGroup.add(wink1, wink2);
      addCute3DEye(eyeX, 0.045, 0.082, false);

      const tongue = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.35 })
      );
      tongue.scale.set(1.0, 0.72, 0.85);
      tongue.position.set(0.03, -0.19, frontZ * 0.96);
      headGroup.add(tongue);
    } else if (faceStyle === 'sleepy') {
      [-1, 1].forEach((side) => {
        const lid = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 14, Math.PI), browMat);
        lid.rotation.z = Math.PI;
        lid.position.set(side * eyeX, 0.04, frontZ * 0.95);
        headGroup.add(lid);
      });
    } else if (faceStyle === 'fierce') {
      addCute3DEye(-eyeX, 0.025, 0.075, false);
      addCute3DEye(eyeX, 0.025, 0.075, false);
      [-1, 1].forEach((side) => {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.045), browMat);
        brow.position.set(side * (eyeX - 0.01), 0.14, frontZ * 0.95);
        brow.rotation.z = side * 0.34;
        headGroup.add(brow);
      });
    }

    // Mecha glowing smile bar
    if (isMecha) {
      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.018, 6, 16, Math.PI),
        new THREE.MeshBasicMaterial({ color: effectiveAccent })
      );
      smile.rotation.z = Math.PI;
      smile.position.set(0, -0.09, frontZ * 0.97 + 0.02);
      headGroup.add(smile);
    }

    // 3D Rosy Cheeks / Mustache
    if (!isMecha && (cheekStyle === 'blush' || cheekStyle === 'normal')) {
      const blushMat = new THREE.MeshStandardMaterial({
        color: '#ff6b8b',
        roughness: 0.6,
        transparent: true,
        opacity: cheekStyle === 'blush' ? 0.62 : 0.22,
      });
      [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), blushMat);
        cheek.scale.set(1.25, 0.68, 0.32);
        cheek.position.set(side * (headR * 0.56), -0.075, frontZ * 0.84);
        cheek.rotation.y = side * 0.42;
        headGroup.add(cheek);
      });
    } else if (!isMecha && cheekStyle === 'mustache') {
      const stacheMat = new THREE.MeshStandardMaterial({ color: effectiveHair, roughness: 0.65 });
      [-1, 1].forEach((side) => {
        const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.11, 6, 10), stacheMat);
        st.rotation.z = Math.PI / 2 - side * 0.28;
        st.position.set(side * 0.085, -0.11, frontZ * 0.98);
        headGroup.add(st);
      });
    }
  }

  // ==================== 5. SCULPTED 3D HAIRSTYLES (9 STYLES + CUSTOM HAIR COLOR!) ====================
  const hairMat = new THREE.MeshStandardMaterial({
    color: effectiveHair,
    roughness: isGolden ? 0.22 : 0.52,
    metalness: isGolden ? 0.72 : 0.08,
  });
  const hairHiMat = new THREE.MeshStandardMaterial({
    color: shadeHex(effectiveHair, 24),
    roughness: 0.38,
    metalness: 0.12,
  });

  const addFrontBangs = () => {
    const bangOffsets = [
      [-0.29, 0.3, 0.36, 0.24, 0.34, 0.9],
      [-0.14, 0.35, 0.43, 0.34, 0.14, 0.96],
      [0.02, 0.36, 0.45, 0.36, -0.06, 0.98],
      [0.18, 0.34, 0.42, 0.32, -0.22, 0.94],
      [0.31, 0.28, 0.34, 0.22, -0.38, 0.84],
    ];
    bangOffsets.forEach(([bx, by, bz, rx, rz, sc]) => {
      const strand = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hairMat);
      strand.scale.set(0.75 * sc, 1.45 * sc, 0.52);
      strand.position.set(bx * (headR / 0.5), by * (headR / 0.5), bz * (headR / 0.5));
      strand.rotation.set(rx, 0, rz);
      headGroup.add(strand);
    });
  };

  let animatedHairParts = [];

  if (hairStyle === 'sprout') {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.28 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 8), stemMat);
    stem.position.y = headR * hsy + 0.07;
    headGroup.add(stem);

    const leafGeo = new THREE.SphereGeometry(0.2, 12, 10);
    leafGeo.scale(1.45, 0.32, 0.8);
    const l1 = new THREE.Mesh(leafGeo, leafMat);
    l1.position.set(0.19, headR * hsy + 0.16, 0.02);
    l1.rotation.set(0.15, 0.15, 0.42);
    const l2 = new THREE.Mesh(leafGeo, leafMat);
    l2.position.set(-0.19, headR * hsy + 0.14, 0.04);
    l2.rotation.set(0.12, -0.2, -0.46);
    const l3 = new THREE.Mesh(leafGeo, stemMat);
    l3.scale.setScalar(0.68);
    l3.position.set(0, headR * hsy + 0.19, -0.14);
    l3.rotation.set(-0.4, 0, 0);
    headGroup.add(l1, l2, l3);
  } else if (hairStyle === 'bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.045, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    cap.castShadow = true;
    headGroup.add(cap);
    addFrontBangs();

    [-1, 1].forEach((side) => {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.34, 8, 12), hairMat);
      sideLock.position.set(side * (headR * 0.9), -0.09, 0.08);
      sideLock.rotation.z = side * -0.1;
      headGroup.add(sideLock);
    });
  } else if (hairStyle === 'spiky') {
    // Upgraded dynamic layered anime swept hair (NO awkward crown of thin cones!)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.04, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    cap.castShadow = true;
    headGroup.add(cap);
    addFrontBangs();

    const tuftGeo = new THREE.ConeGeometry(0.17, 0.46, 10);
    [
      [0.04, 0.55, 0.06, -0.35, -0.28, 1.12, hairHiMat],
      [-0.22, 0.5, 0.02, -0.28, 0.52, 1.0, hairMat],
      [0.26, 0.48, -0.02, -0.25, -0.62, 0.96, hairMat],
      [-0.08, 0.48, -0.26, -0.82, 0.18, 1.05, hairMat],
      [0.16, 0.44, -0.28, -0.88, -0.32, 0.95, hairHiMat],
      [-0.36, 0.28, -0.18, -0.55, 0.95, 0.88, hairMat],
      [0.36, 0.28, -0.18, -0.55, -0.95, 0.88, hairMat],
    ].forEach(([x, y, z, rx, rz, sc, mat]) => {
      const sp = new THREE.Mesh(tuftGeo, mat);
      sp.scale.set(sc, sc, sc * 0.72);
      sp.position.set(x * (headR / 0.5), y * (headR / 0.5), z * (headR / 0.5));
      sp.rotation.set(rx, 0, rz);
      sp.castShadow = true;
      headGroup.add(sp);
    });
  } else if (hairStyle === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.04, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    headGroup.add(cap);
    addFrontBangs();

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), hairMat);
    bun.position.set(0, headR * hsy + 0.12, -0.06);
    bun.castShadow = true;
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.042, 8, 18), accentMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, headR * hsy + 0.03, -0.06);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.66, 8), goldMat);
    pin.rotation.z = Math.PI / 2 - 0.14;
    pin.position.set(0, headR * hsy + 0.13, -0.06);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), accentMat);
    flower.position.set(0.34, headR * hsy + 0.18, -0.06);
    headGroup.add(bun, wrap, pin, flower);
  } else if (hairStyle === 'twintails') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.042, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    headGroup.add(cap);
    addFrontBangs();

    [-1, 1].forEach((side) => {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(side * (headR * 0.94), 0.24, -0.06);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.038, 8, 14), accentMat);
      tie.rotation.y = Math.PI / 2;
      tailPivot.add(tie);

      const upperTail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), hairMat);
      upperTail.scale.set(0.85, 1.45, 0.85);
      upperTail.position.set(side * 0.14, -0.14, -0.04);
      upperTail.rotation.z = side * 0.34;
      upperTail.castShadow = true;

      const lowerTail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 10), hairHiMat);
      lowerTail.position.set(side * 0.22, -0.44, -0.06);
      lowerTail.rotation.z = side * -0.12 + Math.PI;
      tailPivot.add(upperTail, lowerTail);

      headGroup.add(tailPivot);
      animatedHairParts.push({ node: tailPivot, side, baseZ: 0 });
    });
  } else if (hairStyle === 'wavy') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.048, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    headGroup.add(cap);
    addFrontBangs();

    // Flowing layered back cascade
    const backHair = new THREE.Mesh(
      new THREE.CylinderGeometry(headR * 0.96, headR * 1.15, 0.68, 18, 1, false, Math.PI * 0.58, Math.PI * 0.84),
      hairMat
    );
    backHair.position.set(0, -0.26, -0.08);
    backHair.castShadow = true;
    headGroup.add(backHair);

    // Cute hair clip on left bang
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.04), accentMat);
    clip.position.set(-0.24, 0.25, headR * 0.92);
    clip.rotation.z = 0.25;
    headGroup.add(clip);
  } else if (hairStyle === 'strawhat') {
    // Hair peeks out under strawhat!
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.03, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.02;
    headGroup.add(cap);
    addFrontBangs();

    const strawMat = new THREE.MeshStandardMaterial({ color: '#e8c176', roughness: 0.75 });
    const strawDark = new THREE.MeshStandardMaterial({ color: '#c4964d', roughness: 0.82 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.9, 0.065, 28), strawMat);
    brim.position.y = headR * hsy - 0.11;
    brim.castShadow = true;
    const brimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.028, 8, 28), strawDark);
    brimTrim.rotation.x = Math.PI / 2;
    brimTrim.position.y = headR * hsy - 0.13;
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.53, 0.3, 20), strawMat);
    dome.position.y = headR * hsy + 0.06;
    dome.castShadow = true;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.53, 0.095, 20), accentMat);
    ribbon.position.y = headR * hsy - 0.05;
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), accentMat);
    bow.position.set(0.49, headR * hsy - 0.04, 0.16);
    headGroup.add(brim, brimTrim, dome, ribbon, bow);
  } else if (hairStyle === 'catears') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.04, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    headGroup.add(cap);
    addFrontBangs();

    const earOutMat = new THREE.MeshStandardMaterial({ color: effectiveHair, roughness: 0.52 });
    const earInMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.48 });
    [-1, 1].forEach((side) => {
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.37, 6), earOutMat);
      outer.position.set(side * 0.31, headR * hsy + 0.04, 0.02);
      outer.rotation.set(0.1, side * 0.15, side * -0.34);
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.23, 6), earInMat);
      inner.position.set(side * 0.31, headR * hsy + 0.03, 0.08);
      inner.rotation.set(0.1, side * 0.15, side * -0.34);
      headGroup.add(outer, inner);
    });

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), goldMat);
    bell.position.set(0, neckY - 0.05, 0.29);
    rig.add(bell);
  } else if (hairStyle === 'bunnyears') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR + 0.04, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat);
    cap.scale.set(hsx, hsy, hsz);
    cap.position.y = 0.03;
    headGroup.add(cap);
    addFrontBangs();

    const bunnyMat = new THREE.MeshStandardMaterial({ color: '#fff8f2', roughness: 0.55 });
    const pinkInMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.5 });
    [-1, 1].forEach((side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.22, headR * hsy + 0.04, 0);
      earPivot.rotation.z = side === 1 ? -0.32 : 0.14;
      earPivot.rotation.x = side === 1 ? 0.18 : -0.05;

      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.42, 8, 12), bunnyMat);
      ear.scale.set(0.85, 1.0, 0.52);
      ear.position.y = 0.24;
      ear.castShadow = true;

      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.3, 6, 10), pinkInMat);
      inner.scale.set(0.75, 1.0, 0.4);
      inner.position.set(0, 0.24, 0.038);

      earPivot.add(ear, inner);
      headGroup.add(earPivot);
      animatedHairParts.push({ node: earPivot, side, baseZ: earPivot.rotation.z });
    });
  }

  // ==================== 6. FACE / NECK ACCESSORIES (6 OPTIONS!) ====================
  const accZ = headR * hsz + 0.025;
  if (faceAccessory === 'round_glasses') {
    const wireMat = new THREE.MeshStandardMaterial({ color: effectiveAccent, metalness: 0.78, roughness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.2,
    });
    const gx = headR * 0.36;
    [-1, 1].forEach((side) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.017, 8, 22), wireMat);
      ring.position.set(side * gx, 0.035, accZ);
      ring.rotation.y = side * -0.18;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), glassMat);
      lens.position.set(side * gx, 0.035, accZ);
      lens.rotation.y = side * -0.18;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.42), wireMat);
      arm.position.set(side * (gx + 0.13), 0.04, accZ - 0.22);
      headGroup.add(ring, lens, arm);
    });
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), wireMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.045, accZ + 0.01);
    headGroup.add(bridge);
  } else if (faceAccessory === 'shades') {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15, metalness: 0.65 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      emissive: effectiveAccent,
      emissiveIntensity: 0.25,
      roughness: 0.04,
      metalness: 0.9,
    });
    const gx = headR * 0.36;
    [-1, 1].forEach((side) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.04, 16), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.2, 1, 0.82);
      lens.position.set(side * gx, 0.04, accZ + 0.01);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.02, 8, 18), frameMat);
      rim.scale.set(1.2, 0.82, 1);
      rim.rotation.y = side * -0.16;
      rim.position.set(side * gx, 0.04, accZ + 0.01);
      headGroup.add(lens, rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.036, 0.04), frameMat);
    bridge.position.set(0, 0.055, accZ + 0.02);
    headGroup.add(bridge);
  } else if (faceAccessory === 'scarf') {
    const knitMat = new THREE.MeshStandardMaterial({ color: effectiveAccent, roughness: 0.78 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.095, 10, 24), knitMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = neckY - 0.02;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.07), knitMat);
    tail.position.set(0.16, neckY - 0.24, 0.29);
    tail.rotation.set(-0.18, 0, -0.12);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.05, 0.075), creamMat);
    stripe.position.set(0.17, neckY - 0.37, 0.31);
    stripe.rotation.set(-0.18, 0, -0.12);
    rig.add(wrap, tail, stripe);
  } else if (faceAccessory === 'headphones') {
    const hpMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(headR * hsx + 0.04, 0.042, 10, 26, Math.PI), hpMat);
    band.position.y = 0.02;
    headGroup.add(band);

    const glowRingMat = new THREE.MeshStandardMaterial({ color: effectiveAccent, emissive: effectiveAccent, emissiveIntensity: 0.65 });
    [-1, 1].forEach((side) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.11, 16), hpMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * (headR * hsx + 0.05), -0.01, 0);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 18), glowRingMat);
      glow.rotation.y = Math.PI / 2;
      glow.position.set(side * (headR * hsx + 0.11), -0.01, 0);
      headGroup.add(cup, glow);
    });
  } else if (faceAccessory === 'bowtie') {
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), accentMat);
    center.position.set(0, neckY - 0.07, 0.29);
    rig.add(center);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.17, 8), accentMat);
      wing.rotation.z = side * Math.PI / 2;
      wing.position.set(side * 0.09, neckY - 0.07, 0.29);
      rig.add(wing);
    });
  }

  // ==================== 7. BACK ACCESSORIES (6 OPTIONS + ANIMATION!) ====================
  let backpack = null;
  let fairyWings = null;
  let fluffyTail = null;
  let orbitStar = null;

  const allowBackAccessory = charSkin !== 'char_king' && charSkin !== 'char_golden';
  if (allowBackAccessory) {
    if (backAccessory === 'backpack' && outfitStyle !== 'cape') {
      backpack = createHerbBackpack(effectiveAccent);
      backpack.position.set(0, torsoCenterY + 0.06, -bodyMetrics.torsoBotR * 0.92);
      backpack.rotation.x = 0.08;
      rig.add(backpack);
    } else if (backAccessory === 'wings') {
      const wingsGroup = new THREE.Group();
      wingsGroup.position.set(0, torsoCenterY + 0.14, -bodyMetrics.torsoBotR * 0.85);
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: effectiveAccent,
        emissiveIntensity: 0.22,
        roughness: 0.25,
        transparent: true,
        opacity: 0.92,
      });
      const featherGeo = new THREE.SphereGeometry(0.22, 12, 10);
      featherGeo.scale(1.65, 0.52, 0.18);
      [-1, 1].forEach((side) => {
        const wingSide = new THREE.Group();
        wingSide.position.set(side * 0.12, 0, 0);
        [
          [0.24, 0.18, 0.28, 1.0],
          [0.18, -0.02, -0.1, 0.78],
        ].forEach(([dx, dy, rz, sc]) => {
          const f = new THREE.Mesh(featherGeo, wingMat);
          f.position.set(side * dx, dy, 0);
          f.rotation.set(0, side * -0.35, side * rz);
          f.scale.setScalar(sc);
          wingSide.add(f);
        });
        wingsGroup.add(wingSide);
      });
      rig.add(wingsGroup);
      fairyWings = wingsGroup;
    } else if (backAccessory === 'tail') {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, bodyMetrics.hipY + 0.04, -bodyMetrics.torsoBotR * 0.85);
      const tailMat = new THREE.MeshStandardMaterial({ color: effectiveHair, roughness: 0.65 });
      const seg1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), tailMat);
      seg1.scale.set(0.95, 0.95, 1.45);
      seg1.position.set(0, 0.08, -0.18);
      seg1.rotation.x = 0.45;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), creamMat);
      tip.scale.set(0.85, 0.85, 1.35);
      tip.position.set(0, 0.24, -0.38);
      tip.rotation.x = 0.65;
      tailPivot.add(seg1, tip);
      rig.add(tailPivot);
      fluffyTail = tailPivot;
    } else if (backAccessory === 'sword') {
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0, torsoCenterY + 0.1, -bodyMetrics.torsoBotR * 0.9);
      swordGroup.rotation.z = -0.58;
      const sheathMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.48 });
      const bladeSheath = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.95, 10), sheathMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.09), goldMat);
      guard.position.y = 0.46;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 8), accentMat);
      hilt.position.y = 0.6;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat);
      pommel.position.y = 0.74;
      swordGroup.add(bladeSheath, guard, hilt, pommel);
      rig.add(swordGroup);
    } else if (backAccessory === 'star_orbit') {
      const orbitGroup = new THREE.Group();
      orbitGroup.position.set(0, torsoCenterY + 0.35, 0);
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.85, roughness: 0.12 })
      );
      star.position.set(0.76, 0.12, 0);
      orbitGroup.add(star);
      rig.add(orbitGroup);
      orbitStar = orbitGroup;
    }
  }

  // ==================== 8. DELUXE 3D UNLOCKABLE CHARACTER SKINS ====================
  let floatingAccessory = null;
  let goldenWings = null;

  if (charSkin === 'char_king') {
    const crownGroup = new THREE.Group();
    crownGroup.position.y = headR * hsy + 0.05;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.24, 12), goldMat);
    crownGroup.add(band);
    const gemColors = ['#ef4444', '#22c55e', '#3b82f6', '#ef4444', '#22c55e'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), goldMat);
      tip.position.set(Math.cos(a) * 0.31, 0.19, Math.sin(a) * 0.31);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), goldMat);
      pearl.position.set(Math.cos(a) * 0.31, 0.3, Math.sin(a) * 0.31);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.048, 0),
        new THREE.MeshStandardMaterial({ color: gemColors[i], emissive: gemColors[i], emissiveIntensity: 0.35, roughness: 0.12 })
      );
      gem.position.set(Math.cos(a) * 0.34, 0.01, Math.sin(a) * 0.34);
      crownGroup.add(tip, pearl, gem);
    }
    headGroup.add(crownGroup);

    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.56, 0.92, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55, side: THREE.DoubleSide })
    );
    cape.position.set(0, torsoCenterY - 0.1, -0.06);
    cape.castShadow = true;
    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.09, 10, 20),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })
    );
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.y = neckY - 0.01;
    rig.add(cape, furCollar);
  } else if (charSkin === 'char_wizard') {
    const wizMat = new THREE.MeshStandardMaterial({ color: '#5b21b6', roughness: 0.45 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.06, 24), wizMat);
    brim.position.y = headR * hsy - 0.09;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 18), goldMat);
    hatBand.position.y = headR * hsy - 0.02;
    const lowerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.43, 0.52, 18), wizMat);
    lowerCone.position.set(0, headR * hsy + 0.24, 0);
    const bentTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 14), wizMat);
    bentTip.position.set(0.14, headR * hsy + 0.6, -0.06);
    bentTip.rotation.set(-0.22, 0, -0.52);
    headGroup.add(brim, hatBand, lowerCone, bentTip);

    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, torsoCenterY + 0.35, 0);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 1),
      new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 0.95, roughness: 0.1 })
    );
    orb.position.set(0.84, 0.1, 0);
    orbGroup.add(orb);
    rig.add(orbGroup);
    floatingAccessory = orbGroup;
  } else if (charSkin === 'char_ninja') {
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.48 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(headR * hsx, 0.072, 10, 24), redMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.06), silverMat);
    plate.position.set(0, 0.22, headR * hsz + 0.02);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.03), redMat);
    tail1.position.set(-0.1, 0.06, -headR * hsz - 0.08);
    tail1.rotation.set(0.35, 0, 0.25);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.03), redMat);
    tail2.position.set(0.1, 0.08, -headR * hsz - 0.08);
    tail2.rotation.set(0.45, 0, -0.25);
    headGroup.add(band, plate, tail1, tail2);

    const armorMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.55, roughness: 0.35 });
    [-1, 1].forEach((side) => {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
      pad.position.set(side * (bodyMetrics.shoulderX + 0.04), neckY - 0.06, 0);
      pad.rotation.z = side * -0.45;
      rig.add(pad);
    });
  } else if (charSkin === 'char_cyber') {
    const neonMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.95,
      metalness: 0.5,
      roughness: 0.12,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.22 });

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(headR * hsx + 0.03, headR * hsx + 0.03, 0.19, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      neonMat
    );
    visor.position.set(0, 0.04, 0.01);
    headGroup.add(visor);

    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 14), metalMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(side * (headR * hsx + 0.03), 0.02, 0);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.28, 6), neonMat);
      ant.position.set(side * (headR * hsx + 0.05), 0.2, -0.02);
      headGroup.add(pod, ant);
    });

    const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 18), neonMat);
    core.position.set(0, torsoCenterY + 0.09, bodyMetrics.torsoBotR * 0.9);
    rig.add(core);
  } else if (charSkin === 'char_sakura') {
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#fbcfe8',
      emissive: '#f472b6',
      emissiveIntensity: 0.28,
      roughness: 0.35,
    });
    const centerMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.4 });
    const vine = new THREE.Mesh(
      new THREE.TorusGeometry(headR * 0.96, 0.035, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.5 })
    );
    vine.rotation.x = Math.PI / 2;
    vine.position.y = 0.32;
    headGroup.add(vine);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const flower = new THREE.Group();
      flower.position.set(Math.cos(a) * headR, 0.35, Math.sin(a) * headR);
      flower.lookAt(Math.cos(a) * 1.4, 0.5, Math.sin(a) * 1.4);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), petalMat);
        pet.scale.set(1, 1, 0.45);
        pet.position.set(Math.cos(pa) * 0.06, Math.sin(pa) * 0.06, 0);
        flower.add(pet);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), centerMat);
      center.position.z = 0.02;
      flower.add(center);
      headGroup.add(flower);
    }
  } else if (charSkin === 'char_golden') {
    const haloMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.0 });
    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 10, 32), haloMat);
    haloOuter.rotation.x = Math.PI / 2;
    haloOuter.position.y = headR * hsy + 0.25;
    const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 24), haloMat);
    haloInner.rotation.x = Math.PI / 2;
    haloInner.position.y = headR * hsy + 0.25;
    headGroup.add(haloOuter, haloInner);

    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, torsoCenterY + 0.16, -bodyMetrics.torsoBotR * 0.88);
    const wingFeatherGeo = new THREE.SphereGeometry(0.24, 10, 8);
    wingFeatherGeo.scale(1.65, 0.48, 0.22);
    [-1, 1].forEach((side) => {
      const wingSide = new THREE.Group();
      wingSide.position.set(side * 0.14, 0, 0);
      [
        [0.24, 0.18, 0.25, 1.0],
        [0.2, 0.02, -0.05, 0.82],
        [0.14, -0.14, -0.32, 0.65],
      ].forEach(([dx, dy, rz, sc]) => {
        const f = new THREE.Mesh(wingFeatherGeo, goldMat);
        f.position.set(side * dx, dy, 0);
        f.rotation.set(0, side * -0.35, side * rz);
        f.scale.setScalar(sc);
        wingSide.add(f);
      });
      wingsGroup.add(wingSide);
    });
    rig.add(wingsGroup);
    goldenWings = wingsGroup;
  }

  root.userData = {
    rig,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    activeHalo,
    backpack,
    floatingAccessory,
    goldenWings,
    fairyWings,
    fluffyTail,
    orbitStar,
    outfitCapeMesh,
    animatedHairParts,
    customFaceTexture,
    isHopping: false,
  };

  return root;
}

export function animateCartoonCharacter(char, elapsedTime, isActive = false, indexOffset = 0) {
  const u = char.userData;
  if (!u || !u.rig) return;

  if (u.isHopping) {
    const kick = Math.sin(elapsedTime * 22);
    u.leftArm.rotation.x = -1.65;
    u.rightArm.rotation.x = -1.65;
    u.leftLeg.rotation.x = kick * 0.75;
    u.rightLeg.rotation.x = -kick * 0.75;
    u.rig.scale.set(0.92, 1.12, 0.92);
    u.headGroup.rotation.z = kick * 0.1;
  } else {
    const speed = isActive ? 4.8 : 2.8;
    const wave = Math.sin(elapsedTime * speed + indexOffset);
    u.rig.position.y = Math.abs(wave) * (isActive ? 0.1 : 0.04);
    u.rig.scale.set(1 + wave * 0.02, 1 - wave * 0.025, 1 + wave * 0.02);
    u.leftArm.rotation.x = wave * 0.26;
    u.rightArm.rotation.x = -wave * 0.26;
    u.leftLeg.rotation.x = 0;
    u.rightLeg.rotation.x = 0;
    u.headGroup.rotation.z = wave * 0.05;
  }

  if (u.floatingAccessory) {
    u.floatingAccessory.rotation.y = elapsedTime * 2.2;
    u.floatingAccessory.position.y = 1.15 + Math.sin(elapsedTime * 3.4) * 0.08;
  }

  if (u.orbitStar) {
    u.orbitStar.rotation.y = -elapsedTime * 2.5;
    u.orbitStar.position.y = 1.15 + Math.sin(elapsedTime * 3.8 + 1) * 0.07;
  }

  if (u.goldenWings && u.goldenWings.children.length === 2) {
    const flap = Math.sin(elapsedTime * 5.2 + indexOffset) * 0.22;
    u.goldenWings.children[0].rotation.y = 0.2 + flap;
    u.goldenWings.children[1].rotation.y = -0.2 - flap;
  }

  if (u.fairyWings && u.fairyWings.children.length === 2) {
    const flap = Math.sin(elapsedTime * 7.5 + indexOffset) * 0.26;
    u.fairyWings.children[0].rotation.y = 0.18 + flap;
    u.fairyWings.children[1].rotation.y = -0.18 - flap;
  }

  if (u.fluffyTail) {
    u.fluffyTail.rotation.y = Math.sin(elapsedTime * 6.2 + indexOffset) * 0.34;
  }

  if (u.animatedHairParts && u.animatedHairParts.length > 0) {
    const sway = Math.sin(elapsedTime * 4.2 + indexOffset) * 0.08;
    u.animatedHairParts.forEach(({ node, side, baseZ }) => {
      node.rotation.z = baseZ + sway * side;
    });
  }

  if (u.activeHalo && isActive) {
    const hs = 1 + Math.sin(elapsedTime * 5) * 0.1;
    u.activeHalo.scale.set(hs, hs, 1);
  }
}

// Mini standalone 3D preview renderer for the Character Customizer modal (shows Character + floating equipped 3D Dice!)
export class AvatarPreview3D {
  constructor(canvasHost) {
    this.host = canvasHost;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e9f5e6');

    const w = Math.max(120, canvasHost.clientWidth || 220);
    const h = Math.max(120, canvasHost.clientHeight || 220);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 30);
    this.camera.position.set(0.22, 1.58, 4.55);
    this.camera.lookAt(0.14, 1.04, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'grab';
    canvasHost.innerHTML = '';
    canvasHost.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8ab37d', 1.18));
    const dir = new THREE.DirectionalLight('#fff6e5', 1.42);
    dir.position.set(3, 5, 4);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight('#c4e4ff', 0.68);
    rim.position.set(-3, 2, -3);
    this.scene.add(rim);

    // Pedestal disc
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: '#d7b892', roughness: 0.7 })
    );
    ped.position.set(-0.22, -0.08, 0);
    this.scene.add(ped);

    this.char = null;
    this.dicePreview = null;
    this.running = false;
    this.clock = new THREE.Clock();
    this.faceFocusMode = false; // Zoom in slightly & face front when painting face!

    this.userYaw = 0;
    this.isDragging = false;
    this.lastX = 0;
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture?.(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      this.userYaw += (e.clientX - this.lastX) * 0.015;
      this.lastX = e.clientX;
    });
    const endDrag = () => {
      this.isDragging = false;
      dom.style.cursor = 'grab';
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener('lostpointercapture', endDrag);
  }

  resize() {
    const w = Math.max(120, this.host.clientWidth || 220);
    const h = Math.max(120, this.host.clientHeight || 220);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setFaceFocus(enabled) {
    this.faceFocusMode = Boolean(enabled);
    if (this.faceFocusMode) {
      this.userYaw = 0;
      this.camera.position.set(-0.18, 1.65, 2.7);
      this.camera.lookAt(-0.2, 1.48, 0);
    } else {
      this.camera.position.set(0.22, 1.58, 4.55);
      this.camera.lookAt(0.14, 1.04, 0);
    }
  }

  setConfig(avatarConfig, charSkin, diceSkinDef = null, liveFaceCanvas = null) {
    if (this.char) this.scene.remove(this.char);
    this.char = createCartoonCharacter({
      ...avatarConfig,
      charSkin,
      customFaceCanvas: avatarConfig.useCustomFace && liveFaceCanvas ? liveFaceCanvas : null,
    });
    this.char.position.set(-0.22, 0, 0);
    this.scene.add(this.char);

    if (this.dicePreview) {
      this.scene.remove(this.dicePreview);
      this.dicePreview = null;
    }
    if (diceSkinDef) {
      this.dicePreview = createDiceMesh(diceSkinDef, 0.72);
      this.dicePreview.position.set(1.04, 0.85, 0.18);
      this.scene.add(this.dicePreview);
    }
  }

  refreshLiveFaceTexture() {
    const tex = this.char?.userData?.customFaceTexture;
    if (tex) tex.needsUpdate = true;
  }

  start() {
    this.resize();
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const t = this.clock.getElapsedTime();
      if (this.char) {
        if (!this.isDragging) {
          this.char.rotation.y = this.faceFocusMode
            ? this.userYaw + Math.sin(t * 0.7) * 0.18
            : this.userYaw + Math.sin(t * 0.9) * 0.55;
        } else {
          this.char.rotation.y = this.userYaw;
        }
        animateCartoonCharacter(this.char, t, !this.faceFocusMode, 0);
      }
      if (this.dicePreview) {
        this.dicePreview.visible = !this.faceFocusMode;
        this.dicePreview.rotation.y = t * 1.1;
        this.dicePreview.rotation.x = 0.4 + Math.sin(t * 1.4) * 0.35;
        this.dicePreview.position.y = 0.86 + Math.sin(t * 2.4) * 0.08;
      }
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  stop() {
    this.running = false;
  }
}

// Interactive 3D Model Previewer for the Skin Shop
export class ShopPreview3D {
  constructor(canvasHost) {
    this.host = canvasHost;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eef7ea');

    const w = Math.max(120, canvasHost.clientWidth || 200);
    const h = Math.max(120, canvasHost.clientHeight || 200);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 30);
    this.camera.position.set(0, 1.58, 4.35);
    this.camera.lookAt(0, 1.02, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.cursor = 'grab';
    canvasHost.innerHTML = '';
    canvasHost.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8ab37d', 1.2));
    const dir = new THREE.DirectionalLight('#fff8eb', 1.45);
    dir.position.set(3, 5, 4);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight('#c4e4ff', 0.65);
    rim.position.set(-3, 2, -3);
    this.scene.add(rim);

    this.pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.02, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: '#d7b892', roughness: 0.65 })
    );
    this.pedestal.position.y = -0.08;
    this.scene.add(this.pedestal);

    this.currentModel = null;
    this.mode = 'character';
    this.running = false;
    this.clock = new THREE.Clock();

    this.userYaw = 0;
    this.userPitch = 0;
    this.isDragging = false;
    this.lastPt = { x: 0, y: 0 };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPt = { x: e.clientX, y: e.clientY };
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture?.(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPt.x;
      const dy = e.clientY - this.lastPt.y;
      this.lastPt = { x: e.clientX, y: e.clientY };
      this.userYaw += dx * 0.014;
      this.userPitch = THREE.MathUtils.clamp(this.userPitch + dy * 0.01, -0.8, 0.8);
    });
    const endDrag = () => {
      this.isDragging = false;
      dom.style.cursor = 'grab';
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);
    dom.addEventListener('lostpointercapture', endDrag);
  }

  resize() {
    const w = Math.max(110, this.host.clientWidth || 180);
    const h = Math.max(110, this.host.clientHeight || 180);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  clearCurrent() {
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
      this.currentModel = null;
    }
  }

  showCharacterSkin(avatarConfig, charSkinId) {
    this.clearCurrent();
    this.mode = 'character';
    this.scene.background = new THREE.Color('#eef7ea');
    this.pedestal.visible = true;
    this.camera.position.set(0, 1.58, 4.35);
    this.camera.lookAt(0, 1.02, 0);
    this.userYaw = 0;
    this.userPitch = 0;

    this.currentModel = createCartoonCharacter({ ...avatarConfig, charSkin: charSkinId });
    this.scene.add(this.currentModel);
  }

  showDiceSkin(diceSkinDef) {
    this.clearCurrent();
    this.mode = 'dice';
    const isDarkBackdrop = diceSkinDef.id === 'dice_lava' || diceSkinDef.id === 'dice_galaxy' || diceSkinDef.id === 'dice_crystal';
    this.scene.background = new THREE.Color(isDarkBackdrop ? '#111827' : '#e6f0e4');
    this.pedestal.visible = false;
    this.camera.position.set(0, 0.35, 3.45);
    this.camera.lookAt(0, 0, 0);
    this.userYaw = 0.55;
    this.userPitch = 0.38;

    this.currentModel = createDiceMesh(diceSkinDef, 1.48);
    this.scene.add(this.currentModel);
  }

  start() {
    this.resize();
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const t = this.clock.getElapsedTime();
      if (this.currentModel) {
        if (this.mode === 'character') {
          if (!this.isDragging) this.userYaw += 0.012;
          this.currentModel.rotation.y = this.userYaw;
          animateCartoonCharacter(this.currentModel, t, true, 0);
        } else {
          if (!this.isDragging) {
            this.userYaw += 0.016;
            this.userPitch = 0.35 + Math.sin(t * 1.1) * 0.25;
          }
          this.currentModel.rotation.y = this.userYaw;
          this.currentModel.rotation.x = this.userPitch;
          this.currentModel.position.y = Math.sin(t * 2.4) * 0.08;
        }
      }
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  stop() {
    this.running = false;
  }
}
