import * as THREE from 'three';

// 1) Dynamic Scrolling 3-Biome World: ป่าล้านนา (Forest) -> ชายหาด (Beach) -> ใต้ทะเล (Underwater)
// 2) Frequent Multi-Mascot Pop-ups (1-4 simultaneously!) sharing fun Northern Thai / Lanna Facts for Kids!

const LANNA_KID_FACTS = [
  'รู้ไหม? "กาด" ในภาษาเหนือ แปลว่า ตลาดนะ!',
  'รู้ไหม? ผักเชียงดามีสารช่วยลดน้ำตาลในเลือด!',
  'ผักกูดชอบขึ้นริมลำธารที่น้ำใสสะอาดเท่านั้น!',
  'คำว่า "แอ่ว" ในภาษาล้านนา แปลว่า ไปเที่ยว!',
  'ซึง คือเครื่องดนตรีสายดีดสุดไพเราะของภาคเหนือ!',
  'ดอยอินทนนท์ จ.เชียงใหม่ คือยอดเขาสูงที่สุดในไทย!',
  'รู้ไหม? ผักหวานป่าจะแตกยอดอ่อนอร่อยช่วงหน้าร้อน!',
  'แม่น้ำปิง วัง ยม น่าน ต้นน้ำมาจากภูเขาภาคเหนือ!',
  'ขันโตก คือโต๊ะไม้เตี้ยสำหรับล้อมวงกินข้าวกับครอบครัว!',
  'ร่มบ่อสร้าง จ.เชียงใหม่ ทำด้วยมือจากกระดาษสา!',
  'โคมยี่เป็งจะลอยเต็มท้องฟ้าในวันลอยกระทงภาคเหนือ!',
  'คำว่า "ลำแต๊ๆ" แปลว่า อร่อยมากๆ เลยนะ!',
  'ผักฮอบแฮบเป็นผักพื้นบ้านช่วยแก้ไอและขับเสมหะ!',
  'จ.ลำปาง มีรถม้าวิ่งบนถนนเป็นเอกลักษณ์ที่เดียวในไทย!',
  'สตรอว์เบอร์รีสะเมิงปลูกบนดอยอากาศหนาวเย็น!',
  'ผักเฮือดมียอดสีแดงอมชมพู รสเปรี้ยวอมฝาดช่วยขับถ่าย!',
  'คำว่า "อู้กำเมือง" แปลว่า พูดภาษาเหนือล้านนา!',
  'ตุงล้านนา คือธงยาวสวยๆ ที่แขวนต้อนรับเทศกาลปี๋ใหม่เมือง!',
  'ข้าวซอยเป็นอาหารเส้นหอมกะทิของภาคเหนือที่ดังระดับโลก!',
  'ผักแค (ชะพลูเหนือ) ช่วยบำรุงสายตาและขับลมได้ดี!',
  'จ.น่าน มีภาพวาด "กระซิบรักบันลือโลก" ที่วัดภูมินทร์!',
  'รู้ไหม? ดอกทองกวาวสีส้มสดคือดอกไม้ประจำ จ.เชียงใหม่!',
];

const BIOMES = [
  {
    name: '🌲 ป่าล้านนา',
    sky: new THREE.Color('#c7e6f7'),
    fog: new THREE.Color('#cfe9f5'),
    worldFloor: new THREE.Color('#8ec77b'),
    boardTint: new THREE.Color('#eef3e4'),
  },
  {
    name: '🏖️ ชายหาดสดใส',
    sky: new THREE.Color('#9be2ff'),
    fog: new THREE.Color('#bceeff'),
    worldFloor: new THREE.Color('#38bdf8'),
    boardTint: new THREE.Color('#fbf3db'),
  },
  {
    name: '🐠 ใต้ท้องทะเล',
    sky: new THREE.Color('#0c4a6e'),
    fog: new THREE.Color('#0e5a7f'),
    worldFloor: new THREE.Color('#073652'),
    boardTint: new THREE.Color('#dff4f7'),
  },
];

function createWrappedSpeechSprite(text, accentColor = '#2d7a47') {
  const c = document.createElement('canvas');
  c.width = 460;
  c.height = 152;
  const ctx = c.getContext('2d');

  // Speech bubble card
  ctx.fillStyle = 'rgba(255, 253, 245, 0.96)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(10, 10, 440, 114, 24);
  ctx.fill();
  ctx.stroke();

  // Little triangle pointer
  ctx.fillStyle = 'rgba(255, 253, 245, 0.96)';
  ctx.beginPath();
  ctx.moveTo(212, 122);
  ctx.lineTo(248, 122);
  ctx.lineTo(230, 146);
  ctx.closePath();
  ctx.fill();

  // Wrap Thai text cleanly onto 2 lines
  ctx.fillStyle = '#241b12';
  ctx.font = 'bold 24px Kanit, Sarabun, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxChars = 24;
  if (text.length <= maxChars) {
    ctx.fillText(text, 230, 67);
  } else {
    let splitAt = text.lastIndexOf(' ', maxChars);
    if (splitAt < 10) splitAt = Math.floor(text.length / 2);
    const line1 = text.slice(0, splitAt).trim();
    const line2 = text.slice(splitAt).trim();
    ctx.fillText(line1, 230, 48);
    ctx.fillText(line2, 230, 86);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(7.6, 2.5, 1);
  sp.renderOrder = 20;
  return sp;
}

// ==================== FUNNY MASCOT BUILDERS ====================
function createPinkGuyMesh() {
  const g = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ color: '#ff4fa3', roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#ffdfbf', roughness: 0.5 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1.0, 6, 12), pinkMat);
  torso.position.y = 1.1;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), pinkMat);
  head.position.y = 2.25;
  g.add(head);

  const faceOval = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), skinMat);
  faceOval.scale.set(0.95, 0.85, 0.55);
  faceOval.position.set(0, 2.22, 0.34);
  g.add(faceOval);

  const eyeWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#111111' });
  [-0.13, 0.13].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), eyeWhite);
    ew.position.set(ex, 2.32, 0.54);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), pupilMat);
    ep.position.set(ex, 2.33, 0.62);
    g.add(ew, ep);
  });

  const armGeo = new THREE.CapsuleGeometry(0.15, 0.82, 5, 8);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.6, 1.55, 0);
  const laMesh = new THREE.Mesh(armGeo, pinkMat);
  laMesh.position.y = 0.4;
  leftArm.add(laMesh);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.6, 1.55, 0);
  const raMesh = new THREE.Mesh(armGeo, pinkMat);
  raMesh.position.y = 0.4;
  rightArm.add(raMesh);
  g.add(rightArm);

  g.userData = { leftArm, rightArm, kind: 'pinkguy', accent: '#db2777' };
  return g;
}

function createCheekyCatMesh() {
  const g = new THREE.Group();
  const catMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fff7ed', roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 0.82, 6, 12), catMat);
  body.position.y = 0.95;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), catMat);
  head.position.y = 1.95;
  g.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), whiteMat);
  muzzle.position.set(0, 1.82, 0.48);
  g.add(muzzle);

  const earGeo = new THREE.ConeGeometry(0.22, 0.42, 4);
  [-0.38, 0.38].forEach((x) => {
    const ear = new THREE.Mesh(earGeo, catMat);
    ear.position.set(x, 2.55, 0);
    ear.rotation.z = x < 0 ? 0.25 : -0.25;
    g.add(ear);
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1f2937' });
  [-0.2, 0.2].forEach((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), eyeMat);
    e.position.set(x, 2.04, 0.56);
    g.add(e);
  });

  const pawGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const leftArm = new THREE.Mesh(pawGeo, whiteMat);
  leftArm.position.set(-0.5, 1.38, 0.45);
  const rightArm = new THREE.Mesh(pawGeo, whiteMat);
  rightArm.position.set(0.5, 1.38, 0.45);
  g.add(leftArm, rightArm);

  g.userData = { leftArm, rightArm, kind: 'cat', accent: '#d97706' };
  return g;
}

function createFrogMesh() {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.45 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#dcfce7', roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 12), greenMat);
  body.scale.set(1.1, 0.9, 1.0);
  body.position.y = 1.25;
  g.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), bellyMat);
  belly.position.set(0, 1.15, 0.36);
  g.add(belly);

  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blackMat = new THREE.MeshBasicMaterial({ color: '#111111' });
  [-0.32, 0.32].forEach((x) => {
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), greenMat);
    bump.position.set(x, 1.9, 0.16);
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), whiteMat);
    ew.position.set(x, 1.92, 0.34);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), blackMat);
    ep.position.set(x, 1.93, 0.46);
    g.add(bump, ew, ep);
  });

  const leftArm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), greenMat);
  leftArm.position.set(-0.68, 1.25, 0.25);
  const rightArm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), greenMat);
  rightArm.position.set(0.68, 1.25, 0.25);
  g.add(leftArm, rightArm);

  g.userData = { leftArm, rightArm, kind: 'frog', accent: '#16a34a' };
  return g;
}

function createOwlMesh() {
  const g = new THREE.Group();
  const brownMat = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.6 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.65 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.85, 6, 12), brownMat);
  body.position.y = 1.35;
  g.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), creamMat);
  chest.position.set(0, 1.2, 0.34);
  g.add(chest);

  const eyeRing = new THREE.MeshBasicMaterial({ color: '#fde047' });
  const pupil = new THREE.MeshBasicMaterial({ color: '#111111' });
  [-0.22, 0.22].forEach((x) => {
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), eyeRing);
    r.position.set(x, 1.85, 0.44);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), pupil);
    p.position.set(x, 1.85, 0.58);
    g.add(r, p);
  });

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.7, 0.58);
  g.add(beak);

  const wingGeo = new THREE.SphereGeometry(0.24, 8, 6);
  wingGeo.scale(0.5, 1.5, 0.9);
  const leftArm = new THREE.Mesh(wingGeo, brownMat);
  leftArm.position.set(-0.62, 1.38, 0);
  const rightArm = new THREE.Mesh(wingGeo, brownMat);
  rightArm.position.set(0.62, 1.38, 0);
  g.add(leftArm, rightArm);

  g.userData = { leftArm, rightArm, kind: 'owl', accent: '#92400e' };
  return g;
}

// ==================== BIOME PROP BUILDERS ====================
function createPineTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.35, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: '#784e2d', roughness: 0.85 })
  );
  trunk.position.y = 0.75;
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2d7a47', roughness: 0.7 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.5, 7), leafMat);
  c1.position.y = 2.4;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.0, 7), leafMat);
  c2.position.y = 3.6;
  g.add(trunk, c1, c2);
  return g;
}

function createPalmTree() {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.85 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 3.6, 6), trunkMat);
  trunk.position.y = 1.8;
  trunk.rotation.z = 0.14;
  g.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.65 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 4), frondMat);
    f.position.set(-0.22 + Math.cos(a) * 0.9, 3.55, Math.sin(a) * 0.9);
    f.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    g.add(f);
  }
  return g;
}

function createFishMesh(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat);
  body.scale.set(1.5, 0.85, 0.55);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 4), mat);
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = -0.95;
  g.add(body, tail);
  return g;
}

function createCoralMesh(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.3 + (i % 2) * 0.6, 5, 8), mat);
    b.position.set((i - 1.5) * 0.45, 0.9, (i % 2 ? 0.25 : -0.25));
    b.rotation.z = (i - 1.5) * 0.22;
    g.add(b);
  }
  return g;
}

export class BackgroundScenery {
  constructor(scene, boardRadiusUnits = 24) {
    this.scene = scene;
    this.bounds = { minX: -boardRadiusUnits, maxX: boardRadiusUnits, minZ: -boardRadiusUnits, maxZ: boardRadiusUnits };
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.biomeIndex = 0;
    this.biomeTimer = 0;
    this.biomeDuration = 32; // Smoothly shifts Forest -> Beach -> Underwater every 32 seconds!
    this.currentSky = BIOMES[0].sky.clone();
    this.currentFog = BIOMES[0].fog.clone();
    this.currentFloor = BIOMES[0].worldFloor.clone();

    // Distant scrolling horizon ground/sea plane beneath the floating board table
    const seaGeo = new THREE.PlaneGeometry(360, 360);
    this.worldFloorMat = new THREE.MeshStandardMaterial({
      color: this.currentFloor,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.worldFloorMesh = new THREE.Mesh(seaGeo, this.worldFloorMat);
    this.worldFloorMesh.rotation.x = -Math.PI / 2;
    this.worldFloorMesh.position.y = -4.2;
    this.worldFloorMesh.receiveShadow = true;
    this.group.add(this.worldFloorMesh);

    this.clouds = [];
    this.forestGroup = new THREE.Group();
    this.beachGroup = new THREE.Group();
    this.underwaterGroup = new THREE.Group();
    this.group.add(this.forestGroup, this.beachGroup, this.underwaterGroup);

    this.forestProps = [];
    this.beachProps = [];
    this.fishProps = [];
    this.bubbles = [];

    // Multi-mascot pop-ups (1-4 simultaneously!)
    this.activeCameos = [];
    this.nextCameoTimer = 4.5;
    this.factIndex = Math.floor(Math.random() * LANNA_KID_FACTS.length);

    this.buildClouds();
    this.buildBiomes();
    this.applyBiomeVisibility(0);
  }

  setTableBounds(minX, maxX, minZ, maxZ) {
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  getCurrentBiomeName() {
    return BIOMES[this.biomeIndex].name;
  }

  buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      transparent: true,
      opacity: 0.82,
    });
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(2.4 + (p % 2), 8, 6), cloudMat);
        m.position.set((p - 1) * 2.4, 0, (p % 2) * 0.8);
        m.scale.set(1.3, 0.6, 0.9);
        cg.add(m);
      }
      cg.position.set((i - 4) * 22, 16 + (i % 3) * 4, -55 - (i % 2) * 18);
      this.group.add(cg);
      this.clouds.push({ mesh: cg, speed: 1.8 + (i % 3) * 0.6 });
    }
  }

  buildBiomes() {
    const isMobile = window.innerWidth < 820;
    const propCount = isMobile ? 14 : 24;

    // 1. Forest biome props (pine trees & grassy hills scrolling past!)
    for (let i = 0; i < propCount; i++) {
      const tree = createPineTree();
      const s = 1.1 + Math.random() * 0.9;
      tree.scale.setScalar(s);
      const side = i % 2 === 0 ? -1 : 1;
      tree.position.set(
        (Math.random() - 0.5) * 140,
        -4.2,
        side * (34 + Math.random() * 34)
      );
      this.forestGroup.add(tree);
      this.forestProps.push({ mesh: tree, speed: 3.2 + Math.random() * 1.6 });
    }

    // 2. Beach biome props (sandy mini islands + swaying palm trees scrolling past!)
    const sandMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.9 });
    for (let i = 0; i < Math.floor(propCount * 0.75); i++) {
      const island = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.8, 1.2, 10), sandMat);
      base.position.y = 0.4;
      const palm = createPalmTree();
      palm.position.y = 0.8;
      island.add(base, palm);
      const side = i % 2 === 0 ? -1 : 1;
      island.position.set(
        (Math.random() - 0.5) * 150,
        -4.3,
        side * (36 + Math.random() * 32)
      );
      this.beachGroup.add(island);
      this.beachProps.push({ mesh: island, speed: 3.6 + Math.random() * 1.4 });
    }

    // 3. Underwater biome props (colorful corals + swimming tropical fish + rising bubbles!)
    const coralColors = ['#fb7185', '#f97316', '#c084fc', '#2dd4bf', '#facc15'];
    for (let i = 0; i < Math.floor(propCount * 0.75); i++) {
      const coral = createCoralMesh(coralColors[i % coralColors.length]);
      coral.scale.setScalar(1.5 + Math.random() * 0.9);
      const side = i % 2 === 0 ? -1 : 1;
      coral.position.set((Math.random() - 0.5) * 140, -4.2, side * (34 + Math.random() * 32));
      this.underwaterGroup.add(coral);
      this.fishProps.push({ mesh: coral, speed: 2.8, isCoral: true });
    }

    const fishColors = ['#fbbf24', '#fb7185', '#38bdf8', '#a3e635', '#f472b6'];
    for (let i = 0; i < (isMobile ? 10 : 16); i++) {
      const fish = createFishMesh(fishColors[i % fishColors.length]);
      fish.scale.setScalar(0.9 + Math.random() * 0.7);
      const side = i % 2 === 0 ? -1 : 1;
      fish.position.set((Math.random() - 0.5) * 130, -1.5 + Math.random() * 11, side * (30 + Math.random() * 28));
      this.underwaterGroup.add(fish);
      this.fishProps.push({ mesh: fish, speed: 5.5 + Math.random() * 3.5, baseY: fish.position.y, phase: Math.random() * 6 });
    }

    const bubbleMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
    });
    for (let i = 0; i < (isMobile ? 14 : 26); i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.25 + Math.random() * 0.35, 8, 6), bubbleMat);
      const angle = Math.random() * Math.PI * 2;
      const dist = 24 + Math.random() * 32;
      b.position.set(Math.cos(angle) * dist, -4 + Math.random() * 20, Math.sin(angle) * dist);
      this.underwaterGroup.add(b);
      this.bubbles.push({ mesh: b, speed: 2.2 + Math.random() * 2.5 });
    }
  }

  applyBiomeVisibility(index) {
    this.forestGroup.visible = index === 0;
    this.beachGroup.visible = index === 1;
    this.underwaterGroup.visible = index === 2;
    this.clouds.forEach((c) => (c.mesh.visible = index !== 2));
  }

  // Spawn 1 to 4 funny mascots simultaneously around board edges with Lanna Kids Facts!
  spawnFunnyCameoWave(forcedCount = null) {
    if (this.activeCameos.length >= 4) return;
    const count = forcedCount ?? (1 + Math.floor(Math.random() * 4)); // 1-4 mascots!
    const usedSides = new Set(this.activeCameos.map((c) => c.side));
    const builders = [createPinkGuyMesh, createCheekyCatMesh, createFrogMesh, createOwlMesh];

    const cx = (this.bounds.minX + this.bounds.maxX) / 2;
    const cz = (this.bounds.minZ + this.bounds.maxZ) / 2;
    const halfW = Math.max(6, (this.bounds.maxX - this.bounds.minX) / 2);
    const halfD = Math.max(6, (this.bounds.maxZ - this.bounds.minZ) / 2);

    for (let i = 0; i < count; i++) {
      if (this.activeCameos.length >= 4) break;
      const availSides = [0, 1, 2, 3].filter((s) => !usedSides.has(s));
      const side = availSides.length ? availSides[Math.floor(Math.random() * availSides.length)] : i % 4;
      usedSides.add(side);

      const builder = builders[Math.floor(Math.random() * builders.length)];
      const mesh = builder();
      const fact = LANNA_KID_FACTS[this.factIndex % LANNA_KID_FACTS.length];
      this.factIndex++;

      const speech = createWrappedSpeechSprite(fact, mesh.userData.accent || '#2d7a47');
      speech.position.set(0, 3.9, 0);
      mesh.add(speech);

      let x = cx, z = cz, rotY = 0;
      const offsetRatio = (Math.random() - 0.5) * 1.1;
      if (side === 0) { x = cx + offsetRatio * halfW; z = this.bounds.minZ - 2.3; rotY = 0; }
      else if (side === 1) { x = cx + offsetRatio * halfW; z = this.bounds.maxZ + 2.3; rotY = Math.PI; }
      else if (side === 2) { x = this.bounds.minX - 2.3; z = cz + offsetRatio * halfD; rotY = Math.PI / 2; }
      else { x = this.bounds.maxX + 2.3; z = cz + offsetRatio * halfD; rotY = -Math.PI / 2; }

      mesh.position.set(x, -4.4, z);
      mesh.rotation.y = rotY;
      this.group.add(mesh);

      this.activeCameos.push({
        mesh,
        side,
        baseY: -4.4,
        peakY: -0.1,
        timer: -i * 0.25, // slight staggered pop-up wave!
        duration: 5.8 + Math.random() * 1.2,
      });
    }
  }

  update(dt, elapsedTime, groundMat = null) {
    // Smoothly transition across Forest -> Beach -> Underwater!
    this.biomeTimer += dt;
    if (this.biomeTimer >= this.biomeDuration) {
      this.biomeTimer = 0;
      this.biomeIndex = (this.biomeIndex + 1) % BIOMES.length;
      this.applyBiomeVisibility(this.biomeIndex);
    }

    const targetBiome = BIOMES[this.biomeIndex];
    const lerpRate = 1 - Math.exp(-0.9 * dt);
    this.currentSky.lerp(targetBiome.sky, lerpRate);
    this.currentFog.lerp(targetBiome.fog, lerpRate);
    this.currentFloor.lerp(targetBiome.worldFloor, lerpRate);

    this.scene.background.copy(this.currentSky);
    if (this.scene.fog) this.scene.fog.color.copy(this.currentFog);
    this.worldFloorMat.color.copy(this.currentFloor);
    if (groundMat) groundMat.color.lerp(targetBiome.boardTint, lerpRate);

    // Scroll clouds
    this.clouds.forEach((c) => {
      if (!c.mesh.visible) return;
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 95) c.mesh.position.x = -95;
    });

    // Scroll active biome props smoothly past the board so it feels like traveling!
    if (this.forestGroup.visible) {
      this.forestProps.forEach((p) => {
        p.mesh.position.x += p.speed * dt;
        if (p.mesh.position.x > 75) p.mesh.position.x = -75;
      });
    } else if (this.beachGroup.visible) {
      this.beachProps.forEach((p) => {
        p.mesh.position.x += p.speed * dt;
        if (p.mesh.position.x > 80) p.mesh.position.x = -80;
      });
    } else if (this.underwaterGroup.visible) {
      this.fishProps.forEach((p) => {
        p.mesh.position.x += p.speed * dt;
        if (p.mesh.position.x > 75) p.mesh.position.x = -75;
        if (!p.isCoral) {
          p.mesh.position.y = p.baseY + Math.sin(elapsedTime * 2.5 + p.phase) * 0.9;
        }
      });
      this.bubbles.forEach((b) => {
        b.mesh.position.y += b.speed * dt;
        if (b.mesh.position.y > 18) b.mesh.position.y = -4;
      });
    }

    // Frequent 1-4 Mascot Pop-ups with Northern Thai Educational Facts!
    if (this.activeCameos.length === 0) {
      this.nextCameoTimer -= dt;
      if (this.nextCameoTimer <= 0) {
        this.spawnFunnyCameoWave();
        this.nextCameoTimer = 4.5 + Math.random() * 4.5;
      }
    }

    for (let i = this.activeCameos.length - 1; i >= 0; i--) {
      const cam = this.activeCameos[i];
      cam.timer += dt;
      if (cam.timer < 0) continue;

      const m = cam.mesh;
      const u = m.userData;

      if (cam.timer < 0.42) {
        const t = cam.timer / 0.42;
        const easeOutBack = 1 + 2.0 * Math.pow(t - 1, 3) + 1.0 * Math.pow(t - 1, 2);
        m.position.y = THREE.MathUtils.lerp(cam.baseY, cam.peakY, Math.min(1.08, easeOutBack));
      } else if (cam.timer < cam.duration - 0.45) {
        const w = elapsedTime * 12 + i * 2;
        m.position.y = cam.peakY + Math.abs(Math.sin(w * 0.55)) * 0.38;
        m.rotation.z = Math.sin(w * 0.8) * 0.14;
        if (u.kind === 'pinkguy') {
          u.leftArm.rotation.z = 0.5 + Math.sin(w) * 0.85;
          u.rightArm.rotation.z = -0.5 - Math.sin(w) * 0.85;
        } else {
          u.leftArm.position.y = 1.38 + Math.sin(w) * 0.22;
          u.rightArm.position.y = 1.38 - Math.sin(w) * 0.22;
        }
      } else if (cam.timer < cam.duration) {
        const t = (cam.timer - (cam.duration - 0.45)) / 0.45;
        m.position.y = THREE.MathUtils.lerp(cam.peakY, cam.baseY, t * t);
      } else {
        this.group.remove(m);
        this.activeCameos.splice(i, 1);
      }
    }
  }
}
