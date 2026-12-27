import * as THREE from 'three';
import { createDiceMesh } from './diceModel.js?v=11';

const faceTextureCache = new Map();

/**
 * Subtle painted mouth & freckles base texture for the sculpted 3D head.
 * Eyes, eyebrows, nose, ears, sunglasses, tongue, blush, and mustache are built as TRUE 3D GEOMETRY
 * so the character looks richly dimensional from every camera angle!
 */
function createMouthBaseTexture(skinTone, faceStyle, cheekStyle) {
  const key = `v2|${skinTone}|${faceStyle}|${cheekStyle}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Subtle warm vertical skin gradient for softer 3D figurine shading
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, skinTone);
  grad.addColorStop(0.82, skinTone);
  grad.addColorStop(1, shadeHex(skinTone, -14));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const cx = 128;
  const cy = 70;

  // Optional freckles painted cleanly on cheeks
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

  // Crisp expressive mouth aligned beneath the 3D button nose
  if (faceStyle === 'happy') {
    ctx.fillStyle = '#d95b66';
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 9.5, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 9.5, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
  } else if (faceStyle === 'uwu') {
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 13, 5.2, 0.1 * Math.PI, 0.92 * Math.PI);
    ctx.arc(cx + 5, cy + 13, 5.2, 0.08 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (faceStyle === 'cool') {
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 15);
    ctx.quadraticCurveTo(cx + 2, cy + 19, cx + 12, cy + 11);
    ctx.stroke();
  } else if (faceStyle === 'silly') {
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 13);
    ctx.lineTo(cx + 10, cy + 13);
    ctx.stroke();
  } else if (faceStyle === 'sleepy') {
    ctx.fillStyle = '#d96b6b';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 15, 5.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else if (faceStyle === 'fierce') {
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 17);
    ctx.quadraticCurveTo(cx, cy + 11, cx + 10, cy + 17);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  faceTextureCache.set(key, tex);
  return tex;
}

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

function createSculptedBoot(shoeColor = '#5c3c24', soleColor = '#f5f0e4', accentColor = '#d97706') {
  const g = new THREE.Group();
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.45, metalness: 0.08 });
  const soleMat = new THREE.MeshStandardMaterial({ color: soleColor, roughness: 0.65 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

  // White sneaker sole
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.36), soleMat);
  sole.position.set(0, -0.14, 0.05);
  sole.castShadow = true;

  // Main rounded boot body
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.28), shoeMat);
  upper.position.set(0, -0.05, 0.03);
  upper.castShadow = true;

  // Rounded toe cap
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), shoeMat);
  toe.scale.set(0.96, 0.68, 1.05);
  toe.position.set(0, -0.06, 0.16);
  toe.castShadow = true;

  // Ankle cuff collar
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.032, 8, 16), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0.03, 0);

  g.add(sole, upper, toe, cuff);
  return g;
}

function createHerbBackpack() {
  const pack = new THREE.Group();
  const wovenMat = new THREE.MeshStandardMaterial({ color: '#b07d4b', roughness: 0.78 });
  const strapMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.35 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#f5b700', metalness: 0.6, roughness: 0.25 });

  // Main rounded woven basket/pack body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.24), wovenMat);
  body.castShadow = true;
  pack.add(body);

  // Top flap lid
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.26), strapMat);
  flap.position.set(0, 0.18, 0);
  pack.add(flap);

  // Brass clasp buckle
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.05), goldMat);
  clasp.position.set(0, 0.12, -0.13);
  pack.add(clasp);

  // Cute herb leaves peeking out of the top of the backpack!
  const leafGeo = new THREE.SphereGeometry(0.1, 8, 6);
  leafGeo.scale(1.35, 0.35, 0.75);
  [
    [-0.12, 0.31, -0.02, 0.3, 0.45, leafMat],
    [0.02, 0.34, 0.02, -0.2, 0.1, leafDarkMat],
    [0.14, 0.3, -0.03, 0.25, -0.5, leafMat],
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
    skinTone = '#ffe2c2',
    outfitColor = '#2e8b57',
    hairStyle = 'sprout',
    faceStyle = 'happy',
    cheekStyle = 'blush',
    charSkin = 'char_default',
    ringColor = outfitColor,
  } = options;

  const isGolden = charSkin === 'char_golden';
  const effectiveSkin = isGolden ? '#fde047' : skinTone;
  const effectiveOutfit = isGolden ? '#eab308' : outfitColor;
  const outfitDark = isGolden ? '#a16207' : shadeHex(effectiveOutfit, -34);
  const outfitLight = isGolden ? '#fef08a' : shadeHex(effectiveOutfit, 28);

  const root = new THREE.Group();

  // Base color indicator ring (sleek double-ring pedestal)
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

  // Articulated figurine rig
  const rig = new THREE.Group();
  root.add(rig);

  const outfitMat = new THREE.MeshStandardMaterial({
    color: effectiveOutfit,
    roughness: isGolden ? 0.16 : 0.42,
    metalness: isGolden ? 0.82 : 0.08,
  });
  const outfitTrimMat = new THREE.MeshStandardMaterial({
    color: outfitLight,
    roughness: isGolden ? 0.18 : 0.48,
    metalness: isGolden ? 0.75 : 0.06,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: outfitDark,
    roughness: isGolden ? 0.2 : 0.55,
    metalness: isGolden ? 0.7 : 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: effectiveSkin,
    roughness: isGolden ? 0.18 : 0.42,
    metalness: isGolden ? 0.72 : 0.02,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#fef9c3' : '#fff8ec',
    roughness: 0.5,
    metalness: isGolden ? 0.4 : 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.2,
    metalness: 0.8,
  });

  // ==================== 1. ARTICULATED LEGS + SCULPTED 3D BOOTS ====================
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.2, 0.42, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.22, 12), shortsMat);
    thigh.position.y = -0.11;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const boot = createSculptedBoot(
      isGolden ? '#b45309' : '#5e3c24',
      isGolden ? '#fef08a' : '#f8f4ea',
      isGolden ? '#fde047' : outfitLight
    );
    boot.position.y = -0.24;
    legPivot.add(boot);

    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  rig.add(leftLeg, rightLeg);

  // ==================== 2. LAYERED SCULPTED TORSO + TUNIC + BELT + COLLAR ====================
  // Lower shorts hip base
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), shortsMat);
  hips.scale.set(1.06, 0.65, 0.96);
  hips.position.y = 0.46;
  hips.castShadow = true;
  rig.add(hips);

  // Flared sculpted tunic / jacket torso
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.56, 18), outfitMat);
  tunic.position.y = 0.76;
  tunic.castShadow = true;
  rig.add(tunic);

  // Rounded chest volume for rich silhouette
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), outfitMat);
  chest.scale.set(1.02, 0.82, 0.92);
  chest.position.y = 0.92;
  chest.castShadow = true;
  rig.add(chest);

  // Decorative front vertical placket & tiny buttons
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.08), outfitTrimMat);
  placket.position.set(0, 0.82, 0.29);
  rig.add(placket);
  [0.92, 0.78].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), goldMat);
    btn.position.set(0, by, 0.34);
    rig.add(btn);
  });

  // Layered belt + shiny metallic buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.052, 10, 24), new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: 0.6 }));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.57;
  rig.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.07), goldMat);
  buckle.position.set(0, 0.57, 0.36);
  rig.add(buckle);

  // Crisp layered collar + scarf ring around neck
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 10, 20), creamMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.08;
  rig.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 12), skinMat);
  neck.position.y = 1.14;
  rig.add(neck);

  // Cute woven herbal backpack on the back (visible when camera follows behind on the board!)
  let backpack = null;
  if (charSkin !== 'char_king' && charSkin !== 'char_golden') {
    backpack = createHerbBackpack();
    backpack.position.set(0, 0.84, -0.34);
    backpack.rotation.x = 0.08;
    rig.add(backpack);
  }

  // ==================== 3. LAYERED ARMS WITH PUFF SLEEVES, CUFFS & HANDS ====================
  const buildArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.4, 0.98, 0);

    // Puffy shoulder sleeve
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), outfitMat);
    shoulder.castShadow = true;
    armPivot.add(shoulder);

    // Forearm sleeve
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.26, 10), outfitMat);
    sleeve.position.set(side * 0.04, -0.15, 0);
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    // Wrist cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 8, 14), creamMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.07, -0.27, 0);
    armPivot.add(cuff);

    // Sculpted rounded hand + tiny thumb
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), skinMat);
    hand.position.set(side * 0.08, -0.34, 0.02);
    hand.castShadow = true;
    armPivot.add(hand);

    return armPivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  rig.add(leftArm, rightArm);

  // ==================== 4. SCULPTED 3D CHIBI HEAD WITH TRUE 3D FACIAL FEATURES ====================
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  rig.add(headGroup);

  const mouthTex = createMouthBaseTexture(effectiveSkin, faceStyle, cheekStyle);
  const headMat = new THREE.MeshStandardMaterial({
    map: mouthTex,
    roughness: isGolden ? 0.18 : 0.42,
    metalness: isGolden ? 0.68 : 0.02,
  });
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.49, 24, 18), headMat);
  headMesh.scale.set(1.06, 0.97, 1.02);
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted 3D Ears on both sides!
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#f59e0b' : shadeHex(effectiveSkin, -18),
    roughness: 0.5,
  });
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), skinMat);
    ear.scale.set(0.55, 0.92, 0.72);
    ear.position.set(side * 0.51, -0.02, -0.02);
    ear.castShadow = true;
    headGroup.add(ear);

    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), innerEarMat);
    earInner.scale.set(0.45, 0.8, 0.55);
    earInner.position.set(side * 0.52, -0.02, 0.02);
    headGroup.add(earInner);
  });

  // Cute 3D Button Nose protruding in front!
  const noseMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#fde047' : shadeHex(effectiveSkin, -10),
    roughness: 0.35,
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), noseMat);
  nose.scale.set(1.1, 0.85, 0.85);
  nose.position.set(0, -0.05, 0.495);
  headGroup.add(nose);

  // True 3D Eyes, Catchlights, Eyebrows, Sunglasses, Tongue, Blush & Mustache!
  const eyeDarkMat = new THREE.MeshStandardMaterial({ color: '#1b120e', roughness: 0.08, metalness: 0.15 });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const browMat = new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 0.65 });

  const add3DEye = (x, y, radius = 0.078, bigSparkle = false) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), eyeDarkMat);
    eye.scale.set(0.92, 1.12, 0.55);
    eye.position.set(x, y, 0.448);
    headGroup.add(eye);

    const sp1 = new THREE.Mesh(new THREE.SphereGeometry(bigSparkle ? 0.032 : 0.024, 8, 8), eyeShineMat);
    sp1.position.set(x - radius * 0.32, y + radius * 0.36, 0.482);
    headGroup.add(sp1);

    if (bigSparkle) {
      const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeShineMat);
      sp2.position.set(x + radius * 0.28, y - radius * 0.22, 0.48);
      headGroup.add(sp2);
    }
  };

  if (faceStyle === 'happy') {
    add3DEye(-0.175, 0.04, 0.075, false);
    add3DEye(0.175, 0.04, 0.075, false);
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.085, 4, 8), browMat);
      brow.rotation.z = Math.PI / 2 - side * 0.15;
      brow.position.set(side * 0.175, 0.165, 0.445);
      headGroup.add(brow);
    });
  } else if (faceStyle === 'uwu') {
    add3DEye(-0.175, 0.03, 0.092, true);
    add3DEye(0.175, 0.03, 0.092, true);
  } else if (faceStyle === 'cool') {
    // Real 3D Glossy Sunglasses!
    const frameMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.65 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.18,
      roughness: 0.05,
      metalness: 0.9,
    });
    [-1, 1].forEach((side) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.15, 0.06), lensMat);
      lens.position.set(side * 0.165, 0.045, 0.47);
      lens.rotation.y = side * -0.18;
      headGroup.add(lens);

      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.17, 0.04), frameMat);
      rim.position.set(side * 0.165, 0.045, 0.455);
      rim.rotation.y = side * -0.18;
      headGroup.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), frameMat);
    bridge.position.set(0, 0.06, 0.475);
    headGroup.add(bridge);
  } else if (faceStyle === 'silly') {
    // Wink left eye (3D chevron) + bright 3D right eye + 3D cheeky pink tongue!
    const wink1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.095, 4, 8), browMat);
    wink1.rotation.z = 1.2;
    wink1.position.set(-0.175, 0.065, 0.465);
    const wink2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.095, 4, 8), browMat);
    wink2.rotation.z = -1.2;
    wink2.position.set(-0.175, 0.025, 0.465);
    headGroup.add(wink1, wink2);
    add3DEye(0.175, 0.045, 0.08, false);

    // Cute 3D sticking-out tongue!
    const tongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#f43f5e', roughness: 0.35 })
    );
    tongue.scale.set(1.0, 0.72, 0.85);
    tongue.position.set(0.03, -0.195, 0.475);
    headGroup.add(tongue);
  } else if (faceStyle === 'sleepy') {
    [-1, 1].forEach((side) => {
      const lid = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 14, Math.PI), browMat);
      lid.rotation.z = Math.PI;
      lid.position.set(side * 0.175, 0.04, 0.465);
      headGroup.add(lid);
    });
  } else if (faceStyle === 'fierce') {
    add3DEye(-0.175, 0.025, 0.072, false);
    add3DEye(0.175, 0.025, 0.072, false);
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.045), browMat);
      brow.position.set(side * 0.165, 0.14, 0.465);
      brow.rotation.z = side * 0.34;
      headGroup.add(brow);
    });
  }

  // 3D Rosy Cheek Pads or 3D Handlebar Mustache!
  if (cheekStyle === 'blush' || cheekStyle === 'normal') {
    const blushMat = new THREE.MeshStandardMaterial({
      color: '#ff6b8b',
      roughness: 0.6,
      transparent: true,
      opacity: cheekStyle === 'blush' ? 0.62 : 0.24,
    });
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), blushMat);
      cheek.scale.set(1.25, 0.68, 0.32);
      cheek.position.set(side * 0.275, -0.075, 0.415);
      cheek.rotation.y = side * 0.42;
      headGroup.add(cheek);
    });
  } else if (cheekStyle === 'mustache') {
    const stacheMat = new THREE.MeshStandardMaterial({ color: '#3b2414', roughness: 0.65 });
    [-1, 1].forEach((side) => {
      const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 10), stacheMat);
      st.rotation.z = Math.PI / 2 - side * 0.28;
      st.position.set(side * 0.085, -0.115, 0.485);
      headGroup.add(st);
    });
  }

  // ==================== 5. SCULPTED MULTI-LAYERED 3D HAIRSTYLES & HEADGEAR ====================
  const hairMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#ca8a04' : '#2c1e16',
    roughness: isGolden ? 0.22 : 0.62,
    metalness: isGolden ? 0.72 : 0.05,
  });

  if (hairStyle === 'sprout') {
    // Sculpted stem + 3 lush curved 3D herb leaves
    const stemMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.4 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.3 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 8), stemMat);
    stem.position.y = 0.54;
    headGroup.add(stem);

    const leafGeo = new THREE.SphereGeometry(0.2, 12, 10);
    leafGeo.scale(1.45, 0.34, 0.8);
    const l1 = new THREE.Mesh(leafGeo, leafMat);
    l1.position.set(0.18, 0.63, 0.02);
    l1.rotation.set(0.15, 0.15, 0.42);
    l1.castShadow = true;
    const l2 = new THREE.Mesh(leafGeo, leafMat);
    l2.position.set(-0.18, 0.61, 0.04);
    l2.rotation.set(0.12, -0.2, -0.46);
    l2.castShadow = true;
    const l3 = new THREE.Mesh(leafGeo, stemMat);
    l3.scale.setScalar(0.68);
    l3.position.set(0, 0.66, -0.14);
    l3.rotation.set(-0.4, 0, 0);
    headGroup.add(l1, l2, l3);
  } else if (hairStyle === 'bob') {
    // Volumetric bob helmet + curved 3D bangs + side cheek locks!
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.535, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    cap.scale.set(1.06, 0.99, 1.04);
    cap.position.y = 0.03;
    cap.castShadow = true;
    headGroup.add(cap);

    // Sculpted front bangs (framed cleanly above the 3D eyes!)
    [-0.22, -0.07, 0.08, 0.22].forEach((bx, idx) => {
      const lock = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 8), hairMat);
      lock.position.set(bx, 0.33, 0.42 - Math.abs(bx) * 0.35);
      lock.rotation.set(0.32, 0, (idx - 1.5) * -0.12 + Math.PI);
      headGroup.add(lock);
    });

    // Side ear-framing bob locks
    [-1, 1].forEach((side) => {
      const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.3, 6, 10), hairMat);
      sideLock.position.set(side * 0.44, -0.08, 0.1);
      sideLock.rotation.z = side * -0.12;
      headGroup.add(sideLock);
    });
  } else if (hairStyle === 'spiky') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.515, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    cap.scale.set(1.06, 0.96, 1.02);
    cap.position.y = 0.05;
    headGroup.add(cap);

    const spikeGeo = new THREE.ConeGeometry(0.14, 0.42, 7);
    [
      [0, 0.58, 0.02, 0.12, 0, 1.05],
      [-0.24, 0.5, 0.08, 0.18, 0.52, 0.95],
      [0.24, 0.5, 0.08, 0.18, -0.52, 0.95],
      [0, 0.48, -0.24, -0.55, 0, 0.95],
      [-0.28, 0.36, -0.2, -0.4, 0.72, 0.85],
      [0.28, 0.36, -0.2, -0.4, -0.72, 0.85],
      [0, 0.34, 0.34, 0.72, 0, 0.75],
    ].forEach(([x, y, z, rx, rz, sc]) => {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      sp.scale.setScalar(sc);
      sp.castShadow = true;
      headGroup.add(sp);
    });
  } else if (hairStyle === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), hairMat);
    cap.scale.set(1.06, 0.98, 1.03);
    cap.position.y = 0.03;
    headGroup.add(cap);

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), hairMat);
    bun.position.set(0, 0.59, -0.06);
    bun.castShadow = true;
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.04, 8, 18), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }));
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, 0.5, -0.06);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.62, 8), goldMat);
    pin.rotation.z = Math.PI / 2 - 0.15;
    pin.position.set(0, 0.6, -0.06);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), goldMat);
    bead.position.set(0.32, 0.65, -0.06);
    headGroup.add(bun, wrap, pin, bead);
  } else if (hairStyle === 'strawhat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: '#e5bd73', roughness: 0.78 });
    const strawDark = new THREE.MeshStandardMaterial({ color: '#c4964d', roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.86, 0.065, 24), strawMat);
    brim.position.y = 0.34;
    brim.castShadow = true;
    const brimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.028, 8, 28), strawDark);
    brimTrim.rotation.x = Math.PI / 2;
    brimTrim.position.y = 0.32;
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.3, 20), strawMat);
    dome.position.y = 0.51;
    dome.castShadow = true;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.475, 0.505, 0.09, 20),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 })
    );
    ribbon.position.y = 0.4;
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 }));
    bow.position.set(0.46, 0.41, 0.16);
    headGroup.add(brim, brimTrim, dome, ribbon, bow);
  } else if (hairStyle === 'catears') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.515, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
    cap.scale.set(1.06, 0.96, 1.02);
    cap.position.y = 0.05;
    headGroup.add(cap);

    const earOutMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 });
    const earInMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.5 });
    [-1, 1].forEach((side) => {
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 4), earOutMat);
      outer.position.set(side * 0.3, 0.5, 0.02);
      outer.rotation.set(0.1, side * 0.15, side * -0.34);
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.23, 4), earInMat);
      inner.position.set(side * 0.3, 0.49, 0.08);
      inner.rotation.set(0.1, side * 0.15, side * -0.34);
      headGroup.add(outer, inner);
    });

    // Cute golden jingle bell at the collar!
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), goldMat);
    bell.position.set(0, 1.04, 0.3);
    rig.add(bell);
  }

  // ==================== 6. DELUXE 3D UNLOCKABLE CHARACTER SKINS ====================
  let floatingAccessory = null;
  let goldenWings = null;

  if (charSkin === 'char_king') {
    // Jewel-studded 3D Royal Crown!
    const crownGroup = new THREE.Group();
    crownGroup.position.y = 0.52;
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

    // Flowing Royal Crimson Cape with fluffy white fur trim!
    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.56, 0.92, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55, side: THREE.DoubleSide })
    );
    cape.position.set(0, 0.66, -0.06);
    cape.castShadow = true;
    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.09, 10, 20),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })
    );
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.y = 1.07;
    rig.add(cape, furCollar);
  } else if (charSkin === 'char_wizard') {
    // Sculpted bent pointed Wizard Hat + Golden Stars + Orbiting Magic Orb!
    const wizMat = new THREE.MeshStandardMaterial({ color: '#5b21b6', roughness: 0.45 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.06, 24), wizMat);
    brim.position.y = 0.38;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 18), goldMat);
    hatBand.position.y = 0.45;
    const lowerCone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.43, 0.52, 18), wizMat);
    lowerCone.position.set(0, 0.72, 0);
    const bentTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 14), wizMat);
    bentTip.position.set(0.14, 1.08, -0.06);
    bentTip.rotation.set(-0.22, 0, -0.52);
    headGroup.add(brim, hatBand, lowerCone, bentTip);

    // Orbiting glowing arcane crystal orb!
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 1.15, 0);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 1),
      new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.95,
        roughness: 0.1,
      })
    );
    orb.position.set(0.82, 0.1, 0);
    orbGroup.add(orb);
    rig.add(orbGroup);
    floatingAccessory = orbGroup;
  } else if (charSkin === 'char_ninja') {
    // Leaf-Crest Headband + Fluttering Red Ribbon Tails + Face Mask!
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.48 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 10, 24), redMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.15, 0.06),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.18 })
    );
    plate.position.set(0, 0.22, 0.51);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.03), redMat);
    tail1.position.set(-0.1, 0.06, -0.56);
    tail1.rotation.set(0.35, 0, 0.25);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.03), redMat);
    tail2.position.set(0.1, 0.08, -0.56);
    tail2.rotation.set(0.45, 0, -0.25);
    headGroup.add(band, plate, tail1, tail2);

    // Sleek armored dark shoulder guards
    const armorMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.55, roughness: 0.35 });
    [-1, 1].forEach((side) => {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), armorMat);
      pad.position.set(side * 0.44, 1.02, 0);
      pad.rotation.z = side * -0.45;
      rig.add(pad);
    });
  } else if (charSkin === 'char_cyber') {
    // Curved Neon Holographic Visor + Ear Pods + Chest Energy Core!
    const neonMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.95,
      metalness: 0.5,
      roughness: 0.12,
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.22 });

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.535, 0.2, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72), neonMat);
    visor.position.set(0, 0.04, 0.01);
    headGroup.add(visor);

    [-1, 1].forEach((side) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 14), metalMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(side * 0.54, 0.02, 0);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.28, 6), neonMat);
      ant.position.set(side * 0.56, 0.2, -0.02);
      headGroup.add(pod, ant);
    });

    const core = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 18), neonMat);
    core.position.set(0, 0.85, 0.34);
    rig.add(core);
  } else if (charSkin === 'char_sakura') {
    // Real Multi-Petal 3D Cherry Blossom Crown!
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#fbcfe8',
      emissive: '#f472b6',
      emissiveIntensity: 0.28,
      roughness: 0.35,
    });
    const centerMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.4 });
    const vine = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.035, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.5 })
    );
    vine.rotation.x = Math.PI / 2;
    vine.position.y = 0.32;
    headGroup.add(vine);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const flower = new THREE.Group();
      flower.position.set(Math.cos(a) * 0.48, 0.35, Math.sin(a) * 0.48);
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
    // Double Glowing Divine Halo + Sculpted Golden Deity Wings!
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 1.0,
    });
    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 10, 32), haloMat);
    haloOuter.rotation.x = Math.PI / 2;
    haloOuter.position.y = 0.72;
    const haloInner = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 8, 24), haloMat);
    haloInner.rotation.x = Math.PI / 2;
    haloInner.position.y = 0.72;
    headGroup.add(haloOuter, haloInner);

    // Sculpted layered golden wings on the back!
    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, 0.94, -0.34);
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
    isHopping: false,
  };

  return root;
}

export function animateCartoonCharacter(char, elapsedTime, isActive = false, indexOffset = 0) {
  const u = char.userData;
  if (!u || !u.rig) return;

  if (u.isHopping) {
    // Energetic cartoon figurine jump: arms raised, boots kicking, squash & stretch!
    const kick = Math.sin(elapsedTime * 22);
    u.leftArm.rotation.x = -1.65;
    u.rightArm.rotation.x = -1.65;
    u.leftLeg.rotation.x = kick * 0.75;
    u.rightLeg.rotation.x = -kick * 0.75;
    u.rig.scale.set(0.92, 1.12, 0.92);
    u.headGroup.rotation.z = kick * 0.1;
  } else {
    // Lively breathing toy-figurine idle bounce
    const speed = isActive ? 4.8 : 2.8;
    const wave = Math.sin(elapsedTime * speed + indexOffset);
    u.rig.position.y = Math.abs(wave) * (isActive ? 0.1 : 0.04);
    u.rig.scale.set(1 + wave * 0.02, 1 - wave * 0.025, 1 + wave * 0.02);
    u.leftArm.rotation.x = wave * 0.26;
    u.rightArm.rotation.x = -wave * 0.26;
    u.leftLeg.rotation.x = 0;
    u.rightLeg.rotation.x = 0;
    u.headGroup.rotation.z = wave * 0.055;
  }

  if (u.floatingAccessory) {
    u.floatingAccessory.rotation.y = elapsedTime * 2.2;
    u.floatingAccessory.position.y = 1.15 + Math.sin(elapsedTime * 3.4) * 0.08;
  }

  if (u.goldenWings && u.goldenWings.children.length === 2) {
    const flap = Math.sin(elapsedTime * 5.2 + indexOffset) * 0.22;
    u.goldenWings.children[0].rotation.y = 0.2 + flap;
    u.goldenWings.children[1].rotation.y = -0.2 - flap;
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
    this.camera.position.set(0.25, 1.58, 4.45);
    this.camera.lookAt(0.15, 1.0, 0);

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

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8ab37d', 1.15));
    const dir = new THREE.DirectionalLight('#fff6e5', 1.38);
    dir.position.set(3, 5, 4);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight('#c4e4ff', 0.62);
    rim.position.set(-3, 2, -3);
    this.scene.add(rim);

    // Pedestal disc
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: '#d7b892', roughness: 0.7 })
    );
    ped.position.set(-0.22, -0.08, 0);
    this.scene.add(ped);

    this.char = null;
    this.dicePreview = null;
    this.running = false;
    this.clock = new THREE.Clock();

    // Drag to spin character 360°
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

  setConfig(avatarConfig, charSkin, diceSkinDef = null) {
    if (this.char) this.scene.remove(this.char);
    this.char = createCartoonCharacter({ ...avatarConfig, charSkin });
    this.char.position.set(-0.22, 0, 0);
    this.scene.add(this.char);

    if (this.dicePreview) {
      this.scene.remove(this.dicePreview);
      this.dicePreview = null;
    }
    if (diceSkinDef) {
      this.dicePreview = createDiceMesh(diceSkinDef, 0.72);
      this.dicePreview.position.set(1.02, 0.85, 0.18);
      this.scene.add(this.dicePreview);
    }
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
          this.char.rotation.y = this.userYaw + Math.sin(t * 0.9) * 0.55;
        } else {
          this.char.rotation.y = this.userYaw;
        }
        animateCartoonCharacter(this.char, t, true, 0);
      }
      if (this.dicePreview) {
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

// Interactive 3D Model Previewer for the Skin Shop (previews BOTH Character Skins & 3D Dice Skins before buying!)
export class ShopPreview3D {
  constructor(canvasHost) {
    this.host = canvasHost;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eef7ea');

    const w = Math.max(120, canvasHost.clientWidth || 200);
    const h = Math.max(120, canvasHost.clientHeight || 200);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 30);
    this.camera.position.set(0, 1.58, 4.25);
    this.camera.lookAt(0, 1.0, 0);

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

    // Pedestal
    this.pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.02, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: '#d7b892', roughness: 0.65 })
    );
    this.pedestal.position.y = -0.08;
    this.scene.add(this.pedestal);

    this.currentModel = null;
    this.mode = 'character'; // 'character' | 'dice'
    this.running = false;
    this.clock = new THREE.Clock();

    // Drag to spin 360° with mouse or finger!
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
    this.camera.position.set(0, 1.58, 4.25);
    this.camera.lookAt(0, 1.0, 0);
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
