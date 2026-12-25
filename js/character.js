import * as THREE from 'three';
import { createDiceMesh } from './diceModel.js?v=11';

const faceTextureCache = new Map();

function createFaceTexture(skinTone, faceStyle, cheekStyle) {
  const key = `${skinTone}|${faceStyle}|${cheekStyle}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Fill entire head sphere texture with skin tone
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 256, 128);

  // Face center at u=0.5 (x=128, y=68) -> points toward +Z when sphere rotated cleanly
  const cx = 128;
  const cy = 68;

  // Cheeks
  if (cheekStyle === 'blush' || cheekStyle === 'normal') {
    ctx.fillStyle = cheekStyle === 'blush' ? 'rgba(255, 92, 122, 0.55)' : 'rgba(255, 130, 140, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - 26, cy + 12, 11, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 12, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (cheekStyle === 'freckles') {
    ctx.fillStyle = '#9c5a3c';
    [[-26, 10], [-21, 13], [-29, 14], [26, 10], [21, 13], [29, 14]].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.strokeStyle = '#231811';
  ctx.fillStyle = '#231811';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Eyes & Mouth by expression
  if (faceStyle === 'happy') {
    // Big bright cartoon eyes with white sparkles
    [-16, 16].forEach((dx) => {
      ctx.fillStyle = '#231811';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy - 3, 6.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 2, cy - 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    // Cheerful open smile
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 10, 10, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (faceStyle === 'uwu') {
    // Sparkling puppy eyes
    [-16, 16].forEach((dx) => {
      ctx.fillStyle = '#1f1629';
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 2, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 3, cy - 5, 3.3, 0, Math.PI * 2);
      ctx.arc(cx + dx + 3, cy + 1, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });
    // Cute cat mouth 'w'
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 12, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.arc(cx + 5, cy + 12, 5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (faceStyle === 'cool') {
    // Stylish dark sunglasses
    ctx.fillStyle = '#111827';
    ctx.fillRect(cx - 32, cy - 11, 26, 15);
    ctx.fillRect(cx + 6, cy - 11, 26, 15);
    ctx.fillRect(cx - 6, cy - 7, 12, 4);
    // White sheen on lenses
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy - 1);
    ctx.lineTo(cx - 18, cy - 9);
    ctx.moveTo(cx + 10, cy - 1);
    ctx.lineTo(cx + 20, cy - 9);
    ctx.stroke();
    // Confident smirk
    ctx.strokeStyle = '#231811';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 14);
    ctx.quadraticCurveTo(cx + 2, cy + 18, cx + 12, cy + 10);
    ctx.stroke();
  } else if (faceStyle === 'silly') {
    // Wink left eye + wide right eye
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 5);
    ctx.lineTo(cx - 12, cy - 2);
    ctx.lineTo(cx - 22, cy + 2);
    ctx.stroke();
    ctx.fillStyle = '#231811';
    ctx.beginPath();
    ctx.arc(cx + 16, cy - 3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx + 14, cy - 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Cheeky tongue sticking out
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cx + 3, cy + 16, 6.5, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#231811';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 12);
    ctx.lineTo(cx + 11, cy + 12);
    ctx.stroke();
  } else if (faceStyle === 'sleepy') {
    // Closed curved sleepy eyes
    ctx.lineWidth = 3.5;
    [-16, 16].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 3, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    });
    // Little O mouth
    ctx.fillStyle = '#d96b6b';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (faceStyle === 'fierce') {
    // Determined brows + intense eyes
    [-16, 16].forEach((dx) => {
      ctx.fillStyle = '#231811';
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + dx - 1.5, cy - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 13);
    ctx.lineTo(cx - 8, cy - 8);
    ctx.moveTo(cx + 24, cy - 13);
    ctx.lineTo(cx + 8, cy - 8);
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 15);
    ctx.quadraticCurveTo(cx, cy + 10, cx + 10, cy + 15);
    ctx.stroke();
  }

  // Optional tiny mustache!
  if (cheekStyle === 'mustache') {
    ctx.fillStyle = '#3b2414';
    ctx.beginPath();
    ctx.ellipse(cx - 7, cy + 8, 8, 3.5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 7, cy + 8, 8, 3.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  faceTextureCache.set(key, tex);
  return tex;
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

  const root = new THREE.Group();

  // Base color indicator ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 24), ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  root.add(baseRing);

  // Golden active-turn halo
  const haloMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const activeHalo = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.04, 28), haloMat);
  activeHalo.rotation.x = -Math.PI / 2;
  activeHalo.position.y = 0.04;
  activeHalo.visible = false;
  root.add(activeHalo);

  // Articulated character body container (for bounce + squash-and-stretch)
  const rig = new THREE.Group();
  root.add(rig);

  const outfitMat = new THREE.MeshStandardMaterial({
    color: effectiveOutfit,
    roughness: isGolden ? 0.18 : 0.42,
    metalness: isGolden ? 0.78 : 0.06,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: effectiveSkin,
    roughness: isGolden ? 0.2 : 0.5,
    metalness: isGolden ? 0.65 : 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.7 });

  // Cute stubby cartoon legs (kick when hopping!)
  const legGeo = new THREE.CapsuleGeometry(0.14, 0.22, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, shoeMat);
  leftLeg.position.set(-0.2, 0.24, 0);
  leftLeg.castShadow = true;
  rig.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, shoeMat);
  rightLeg.position.set(0.2, 0.24, 0);
  rightLeg.castShadow = true;
  rig.add(rightLeg);

  // Chubby chibi torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.42, 8, 16), outfitMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  rig.add(torso);

  // Cute belt/collar accent
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.055, 8, 20),
    new THREE.MeshStandardMaterial({ color: '#f5b700', roughness: 0.3, metalness: 0.4 })
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.54;
  rig.add(belt);

  // Articulated cartoon arms (pivot near shoulders)
  const armGeo = new THREE.CapsuleGeometry(0.11, 0.26, 6, 10);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.9, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, outfitMat);
  leftArmMesh.position.y = -0.14;
  leftArmMesh.rotation.z = 0.22;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
  leftHand.position.set(-0.04, -0.32, 0);
  leftArm.add(leftArmMesh, leftHand);
  rig.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.9, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, outfitMat);
  rightArmMesh.position.y = -0.14;
  rightArmMesh.rotation.z = -0.22;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
  rightHand.position.set(0.04, -0.32, 0);
  rightArm.add(rightArmMesh, rightHand);
  rig.add(rightArm);

  // Big adorable chibi cartoon head with painted canvas face texture
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.48;
  rig.add(headGroup);

  const faceTex = createFaceTexture(effectiveSkin, faceStyle, cheekStyle);
  const headMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: isGolden ? 0.22 : 0.45,
    metalness: isGolden ? 0.55 : 0.02,
  });
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 16), headMat);
  // Rotate sphere so canvas center (u=0.5) faces forward (+Z)
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Hair / Headgear customization
  const hairMat = new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.7 });
  if (hairStyle === 'sprout') {
    const leafGeo = new THREE.SphereGeometry(0.19, 10, 8);
    leafGeo.scale(1.4, 0.42, 0.8);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.4 });
    const l1 = new THREE.Mesh(leafGeo, leafMat);
    l1.position.set(0.15, 0.52, 0);
    l1.rotation.z = 0.45;
    const l2 = new THREE.Mesh(leafGeo, leafMat);
    l2.position.set(-0.15, 0.5, 0.04);
    l2.rotation.z = -0.5;
    headGroup.add(l1, l2);
  } else if (hairStyle === 'bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.position.y = 0.04;
    headGroup.add(cap);
  } else if (hairStyle === 'spiky') {
    const spikeGeo = new THREE.ConeGeometry(0.13, 0.36, 6);
    [
      [0, 0.52, 0, 0, 0],
      [-0.22, 0.46, 0.05, 0, 0.5],
      [0.22, 0.46, 0.05, 0, -0.5],
      [0, 0.44, -0.2, -0.45, 0],
    ].forEach(([x, y, z, rx, rz]) => {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(x, y, z);
      sp.rotation.set(rx, 0, rz);
      headGroup.add(sp);
    });
  } else if (hairStyle === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.49, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), hairMat);
    bun.position.set(0, 0.56, -0.08);
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.6, roughness: 0.25 })
    );
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.56, -0.08);
    headGroup.add(cap, bun, pin);
  } else if (hairStyle === 'strawhat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.8 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.8, 0.06, 20), strawMat);
    brim.position.y = 0.36;
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.28, 16), strawMat);
    dome.position.y = 0.5;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.46, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
    );
    ribbon.position.y = 0.4;
    headGroup.add(brim, dome, ribbon);
  } else if (hairStyle === 'catears') {
    const earGeo = new THREE.ConeGeometry(0.16, 0.32, 4);
    const earMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 });
    const e1 = new THREE.Mesh(earGeo, earMat);
    e1.position.set(-0.28, 0.46, 0);
    e1.rotation.z = 0.35;
    const e2 = new THREE.Mesh(earGeo, earMat);
    e2.position.set(0.28, 0.46, 0);
    e2.rotation.z = -0.35;
    headGroup.add(e1, e2);
  }

  // Unlockable Skin Accessories
  if (charSkin === 'char_king') {
    const crownMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.75, roughness: 0.2 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.22, 8), crownMat);
    band.position.y = 0.56;
    headGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 5), crownMat);
      tip.position.set(Math.cos(a) * 0.28, 0.72, Math.sin(a) * 0.28);
      headGroup.add(tip);
    }
    // Royal red cape
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.74, 0.08),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.6 })
    );
    cape.position.set(0, 0.72, -0.36);
    cape.rotation.x = 0.2;
    rig.add(cape);
  } else if (charSkin === 'char_wizard') {
    const wizMat = new THREE.MeshStandardMaterial({ color: '#6d28d9', roughness: 0.55 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.76, 0.06, 20), wizMat);
    brim.position.y = 0.38;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.88, 16), wizMat);
    cone.position.y = 0.82;
    cone.rotation.z = -0.12;
    headGroup.add(brim, cone);
  } else if (charSkin === 'char_ninja') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.075, 8, 22),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.5 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.2 })
    );
    plate.position.set(0, 0.22, 0.48);
    headGroup.add(band, plate);
  } else if (charSkin === 'char_cyber') {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.85,
        metalness: 0.5,
        roughness: 0.15,
      })
    );
    visor.position.set(0, 0.04, 0.38);
    headGroup.add(visor);
  } else if (charSkin === 'char_sakura') {
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#f9a8d4',
      emissive: '#ec4899',
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), petalMat);
      fl.position.set(Math.cos(a) * 0.46, 0.34, Math.sin(a) * 0.46);
      headGroup.add(fl);
    }
  } else if (charSkin === 'char_golden') {
    const divineHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#facc15',
        emissiveIntensity: 0.9,
      })
    );
    divineHalo.rotation.x = Math.PI / 2;
    divineHalo.position.y = 0.72;
    headGroup.add(divineHalo);
  }

  root.userData = {
    rig,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    activeHalo,
    isHopping: false,
  };

  return root;
}

export function animateCartoonCharacter(char, elapsedTime, isActive = false, indexOffset = 0) {
  const u = char.userData;
  if (!u || !u.rig) return;

  if (u.isHopping) {
    // Energetic cartoon jump pose: arms raised up, legs kicking!
    const kick = Math.sin(elapsedTime * 22);
    u.leftArm.rotation.x = -1.6;
    u.rightArm.rotation.x = -1.6;
    u.leftLeg.rotation.x = kick * 0.7;
    u.rightLeg.rotation.x = -kick * 0.7;
    u.rig.scale.set(0.92, 1.12, 0.92);
    u.headGroup.rotation.z = kick * 0.1;
  } else {
    // Cute lively cartoon idle bounce
    const speed = isActive ? 4.8 : 2.8;
    const wave = Math.sin(elapsedTime * speed + indexOffset);
    u.rig.position.y = Math.abs(wave) * (isActive ? 0.1 : 0.04);
    u.rig.scale.set(1 + wave * 0.02, 1 - wave * 0.025, 1 + wave * 0.02);
    u.leftArm.rotation.x = wave * 0.25;
    u.rightArm.rotation.x = -wave * 0.25;
    u.leftLeg.rotation.x = 0;
    u.rightLeg.rotation.x = 0;
    u.headGroup.rotation.z = wave * 0.06;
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
    this.camera.position.set(0.25, 1.55, 4.35);
    this.camera.lookAt(0.15, 0.98, 0);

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
    const dir = new THREE.DirectionalLight('#fff6e5', 1.35);
    dir.position.set(3, 5, 4);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight('#c4e4ff', 0.55);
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
    this.camera.position.set(0, 1.55, 4.1);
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
    this.camera.position.set(0, 1.55, 4.15);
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
