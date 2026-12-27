import * as THREE from 'three';
import { GRID_SIZE, PLAYER_COLORS, getBoardGridRadius } from './config.js';
import { createCartoonCharacter, animateCartoonCharacter } from './character.js?v=16';
import { BackgroundScenery } from './scenery.js';
import { profileManager } from './profile.js?v=2';

const AI_PRESETS = [
  { bodyStyle: 'chibi', skinTone: '#ffd1bd', hairColor: '#f472b6', outfitStyle: 'hoodie', accentColor: '#f59e0b', hairStyle: 'catears', faceAccessory: 'headphones', backAccessory: 'tail', faceStyle: 'silly', cheekStyle: 'blush' },
  { bodyStyle: 'hero', skinTone: '#e8b482', hairColor: '#2c1e16', outfitStyle: 'cape', accentColor: '#38bdf8', hairStyle: 'spiky', faceAccessory: 'shades', backAccessory: 'sword', faceStyle: 'cool', cheekStyle: 'normal' },
  { bodyStyle: 'mascot', skinTone: '#c78c56', hairColor: '#6b3e26', outfitStyle: 'overalls', accentColor: '#4ade80', hairStyle: 'strawhat', faceAccessory: 'scarf', backAccessory: 'backpack', faceStyle: 'fierce', cheekStyle: 'mustache' },
  { bodyStyle: 'chibi', skinTone: '#ffe2c2', hairColor: '#2c1e16', outfitStyle: 'lanna', accentColor: '#e11d48', hairStyle: 'bun', faceAccessory: 'round_glasses', backAccessory: 'wings', faceStyle: 'uwu', cheekStyle: 'blush' },
  { bodyStyle: 'mecha', skinTone: '#b7f5d2', hairColor: '#38bdf8', outfitStyle: 'adventurer', accentColor: '#06b6d4', hairStyle: 'bob', faceAccessory: 'none', backAccessory: 'star_orbit', faceStyle: 'happy', cheekStyle: 'freckles' },
];

export class GameScene {
  constructor(container) {
    this.container = container;
    this.isMobile = window.innerWidth < 820;

    // Bright cheerful sky-botanical backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cce6f4');
    this.scene.fog = new THREE.Fog('#cce6f4', 75, 190);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / container.clientHeight,
      0.1,
      320
    );

    // Renderer (mobile-friendly DPR & shadow map)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Dynamic board radius in grid cells
    this.gridRadius = 8; // default 17x17 for 64 tiles
    this.boardHalfExtent = this.gridRadius * GRID_SIZE;

    // Camera state
    this.defaultTarget = new THREE.Vector3(0, 0, 0);
    this.defaultYaw = 0;
    this.defaultPitch = 0.85;
    this.defaultDistance = 30;

    this.camTarget = this.defaultTarget.clone();
    this.desiredTarget = this.defaultTarget.clone();
    this.yaw = this.defaultYaw;
    this.desiredYaw = this.defaultYaw;
    this.pitch = this.defaultPitch;
    this.desiredPitch = this.defaultPitch;
    this.distance = this.defaultDistance;
    this.desiredDistance = this.defaultDistance;

    this.isFollowingPlayer = false;
    this.isMenuMode = true;
    this.codesDown = new Set();
    this.isRightDragging = false;
    this.lastPointer = { x: 0, y: 0 };

    this.activeTouches = new Map();
    this.touchStarts = new Map();
    this.lastPinchDist = null;
    this.lastTouchMid = null;
    this.touchPaintMode = false;

    this.groundGroup = new THREE.Group();
    this.scene.add(this.groundGroup);

    this.setupLights();
    this.buildGroundForRadius(this.gridRadius);

    // Animated 3-Biome scrolling world (Forest -> Beach -> Underwater) & Lanna Facts Mascots!
    this.scenery = new BackgroundScenery(this.scene, this.boardHalfExtent + 2);
    this.decorGroup = new THREE.Group();
    this.scene.add(this.decorGroup);

    // Cartoon 3D player characters
    this.playerPawns = [];
    this.activePlayerIndex = 0;
    this.setupPlayerPawns(1);

    this.landingHighlight = this.createLandingRing();
    this.landingHighlight.visible = false;
    this.scene.add(this.landingHighlight);

    this.updateCameraTransform(1);
    this.bindEvents();
  }

  get playerMesh() {
    return this.playerPawns[this.activePlayerIndex] || this.playerPawns[0];
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight('#fffdf5', '#7ea172', 1.0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff6e5', 1.35);
    sun.position.set(28, 46, 22);
    sun.castShadow = true;
    const shadowRes = this.isMobile ? 1024 : 2048;
    sun.shadow.mapSize.width = shadowRes;
    sun.shadow.mapSize.height = shadowRes;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 150;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.sunLight = sun;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#c8e6ff', 0.42);
    fill.position.set(-24, 18, -22);
    this.scene.add(fill);
  }

  resizeBoardForTileCount(tileCount) {
    const newRadius = getBoardGridRadius(tileCount);
    this.gridRadius = newRadius;
    this.boardHalfExtent = newRadius * GRID_SIZE;
    this.clearTableDecor();
    this.buildGroundForRadius(newRadius);
    this.scenery.setTableBounds(-this.boardHalfExtent, this.boardHalfExtent, -this.boardHalfExtent, this.boardHalfExtent);
    this.defaultTarget.set(0, 0, 0);
    this.defaultDistance = Math.min(54, 24 + newRadius * 1.35);
  }

  clearTableDecor() {
    while (this.decorGroup.children.length) {
      this.decorGroup.remove(this.decorGroup.children[0]);
    }
  }

  // Shrink tabletop tightly around actual placed tiles + decorate empty interior cells so the board NEVER looks empty!
  fitTableToPlacedTiles(placedTiles) {
    if (!placedTiles || placedTiles.length === 0) return;

    let minGx = Infinity, maxGx = -Infinity, minGz = Infinity, maxGz = -Infinity;
    const occupied = new Set();
    placedTiles.forEach((t) => {
      if (t.gx < minGx) minGx = t.gx;
      if (t.gx > maxGx) maxGx = t.gx;
      if (t.gz < minGz) minGz = t.gz;
      if (t.gz > maxGz) maxGz = t.gz;
      occupied.add(`${t.gx},${t.gz}`);
    });

    // Cozy 1-cell border margin around the placed track
    minGx -= 1; maxGx += 1;
    minGz -= 1; maxGz += 1;

    const cellsX = maxGx - minGx + 1;
    const cellsZ = maxGz - minGz + 1;
    const spanX = cellsX * GRID_SIZE;
    const spanZ = cellsZ * GRID_SIZE;
    const centerX = ((minGx + maxGx) / 2) * GRID_SIZE;
    const centerZ = ((minGz + maxGz) / 2) * GRID_SIZE;

    while (this.groundGroup.children.length) {
      this.groundGroup.remove(this.groundGroup.children[0]);
    }

    const tableMesh = new THREE.Mesh(
      new THREE.BoxGeometry(spanX + 2.6, 1.5, spanZ + 2.6),
      new THREE.MeshStandardMaterial({ color: '#6b4c32', roughness: 0.78, metalness: 0.05 })
    );
    tableMesh.position.set(centerX, -0.8, centerZ);
    tableMesh.receiveShadow = true;
    this.groundGroup.add(tableMesh);

    const matMaterial = new THREE.MeshStandardMaterial({ color: '#eef3e6', roughness: 0.92 });
    this.groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(spanX, spanZ), matMaterial);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.set(centerX, 0, centerZ);
    this.groundPlane.receiveShadow = true;
    this.groundPlane.name = 'GroundPlane';
    this.groundGroup.add(this.groundPlane);

    // Scatter cozy mini trees, bushes, flowers & stones in empty gaps on the tabletop!
    this.clearTableDecor();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#784e2d', roughness: 0.85 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: '#3b8c52', roughness: 0.7 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: '#65a30d', roughness: 0.7 });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.9 });
    const flowerColors = ['#fb7185', '#facc15', '#c084fc', '#f97316'];

    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        if (occupied.has(`${gx},${gz}`)) continue;
        // Fill ~65% of empty cells with miniature diorama props so the board feels lush & cozy
        if (Math.random() > 0.65) continue;

        const wx = gx * GRID_SIZE + (Math.random() - 0.5) * 0.7;
        const wz = gz * GRID_SIZE + (Math.random() - 0.5) * 0.7;
        const roll = Math.random();

        if (roll < 0.42) {
          // Mini tabletop pine tree
          const tree = new THREE.Group();
          const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.65, 6), trunkMat);
          tr.position.y = 0.32;
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.35, 7), Math.random() > 0.5 ? leafMat1 : leafMat2);
          cone.position.y = 1.2;
          cone.castShadow = true;
          tree.add(tr, cone);
          tree.position.set(wx, 0, wz);
          tree.scale.setScalar(0.75 + Math.random() * 0.45);
          this.decorGroup.add(tree);
        } else if (roll < 0.74) {
          // Cute bush with tiny colorful flowers
          const bush = new THREE.Group();
          const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), leafMat2);
          b1.scale.set(1.2, 0.75, 1.1);
          b1.position.y = 0.3;
          bush.add(b1);
          const flMat = new THREE.MeshStandardMaterial({ color: flowerColors[Math.floor(Math.random() * flowerColors.length)] });
          for (let f = 0; f < 3; f++) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), flMat);
            fl.position.set((Math.random() - 0.5) * 0.6, 0.58, (Math.random() - 0.5) * 0.6);
            bush.add(fl);
          }
          bush.position.set(wx, 0, wz);
          this.decorGroup.add(bush);
        } else {
          // Decorative pebbles
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), rockMat);
          rock.scale.set(1.2, 0.65, 0.9);
          rock.position.set(wx, 0.18, wz);
          rock.rotation.y = Math.random() * Math.PI;
          this.decorGroup.add(rock);
        }
      }
    }

    this.defaultTarget.set(centerX, 0, centerZ);
    this.defaultDistance = Math.min(48, Math.max(22, Math.max(spanX, spanZ) * 0.82));
    this.scenery.setTableBounds(
      centerX - spanX / 2,
      centerX + spanX / 2,
      centerZ - spanZ / 2,
      centerZ + spanZ / 2
    );
  }

  buildGroundForRadius(radiusCells) {
    while (this.groundGroup.children.length) {
      this.groundGroup.remove(this.groundGroup.children[0]);
    }
    const boardSpan = (radiusCells * 2 + 1) * GRID_SIZE;

    const tableGeo = new THREE.BoxGeometry(boardSpan + 3.4, 1.5, boardSpan + 3.4);
    const tableMat = new THREE.MeshStandardMaterial({
      color: '#6b4c32',
      roughness: 0.78,
      metalness: 0.05,
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.y = -0.8;
    tableMesh.receiveShadow = true;
    this.groundGroup.add(tableMesh);

    const matGeo = new THREE.PlaneGeometry(boardSpan, boardSpan);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: '#eef3e6',
      roughness: 0.92,
      metalness: 0.0,
    });
    this.groundPlane = new THREE.Mesh(matGeo, matMaterial);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.y = 0;
    this.groundPlane.receiveShadow = true;
    this.groundPlane.name = 'GroundPlane';
    this.groundGroup.add(this.groundPlane);

    const divisions = radiusCells * 2 + 1;
    const gridHelper = new THREE.GridHelper(boardSpan, divisions, '#b7c7ad', '#cedbc6');
    gridHelper.position.y = 0.005;
    this.groundGroup.add(gridHelper);
  }

  setupPlayerPawns(count = 1, customList = null) {
    this.playerPawns.forEach((p) => this.scene.remove(p));
    this.playerPawns = [];
    this.activePlayerIndex = 0;

    const myAvatar = profileManager.data.avatar;
    const mySkin = profileManager.data.equippedCharSkin;

    for (let i = 0; i < count; i++) {
      let opts;
      if (customList && customList[i]) {
        opts = customList[i];
      } else if (i === 0) {
        opts = {
          ...myAvatar,
          charSkin: mySkin,
          ringColor: PLAYER_COLORS[0],
        };
      } else {
        const preset = AI_PRESETS[(i - 1) % AI_PRESETS.length];
        opts = {
          ...preset,
          outfitColor: PLAYER_COLORS[i % PLAYER_COLORS.length],
          ringColor: PLAYER_COLORS[i % PLAYER_COLORS.length],
          charSkin: 'char_default',
        };
      }

      const pawn = createCartoonCharacter(opts);
      pawn.visible = false;
      this.scene.add(pawn);
      this.playerPawns.push(pawn);
    }
    this.setActivePlayer(0);
  }

  setActivePlayer(index) {
    this.activePlayerIndex = Math.max(0, Math.min(index, this.playerPawns.length - 1));
    this.playerPawns.forEach((p, i) => {
      if (p.userData.activeHalo) {
        p.userData.activeHalo.visible = i === this.activePlayerIndex;
      }
    });
  }

  // Smoothly swing camera behind the active player's facing direction on turn switch!
  focusBehindPlayer(playerIndex, nextWorldPos = null) {
    const pawn = this.playerPawns[playerIndex];
    if (!pawn || !pawn.visible) return;
    this.setActivePlayer(playerIndex);
    this.desiredTarget.set(pawn.position.x, 0.5, pawn.position.z);
    this.desiredDistance = 19;
    this.desiredPitch = 0.72;

    if (nextWorldPos) {
      const dx = nextWorldPos.x - pawn.position.x;
      const dz = nextWorldPos.z - pawn.position.z;
      if (Math.hypot(dx, dz) > 0.1) {
        const facingYaw = Math.atan2(dx, dz);
        pawn.rotation.y = facingYaw;
        // Place camera behind the character looking forward along their path!
        this.desiredYaw = facingYaw + Math.PI;
      }
    }
    this.setFollowPlayer(true);
  }

  getPawnTileOffset(playerIndex, tileIndices) {
    const myTile = tileIndices[playerIndex];
    const sameTilePlayers = [];
    tileIndices.forEach((ti, idx) => {
      if (ti === myTile) sameTilePlayers.push(idx);
    });
    if (sameTilePlayers.length <= 1) return { x: 0, z: 0 };
    const slot = sameTilePlayers.indexOf(playerIndex);
    const total = sameTilePlayers.length;
    if (total <= 4) {
      const offsets = [
        { x: -0.64, z: -0.58 },
        { x: 0.64, z: -0.58 },
        { x: -0.64, z: 0.58 },
        { x: 0.64, z: 0.58 },
      ];
      return offsets[slot % offsets.length];
    }
    // Clean circular arrangement for 5–6 players standing on the same tile!
    const angle = (slot / total) * Math.PI * 2 - Math.PI / 2;
    const radius = 0.86;
    return {
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
    };
  }

  createLandingRing() {
    const group = new THREE.Group();

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(1.02, 36),
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    fill.rotation.x = -Math.PI / 2;
    group.add(fill);

    const mainRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.24, 36),
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mainRing.rotation.x = -Math.PI / 2;
    mainRing.position.y = 0.01;
    group.add(mainRing);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: '#ff6b6b',
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.38, 36), pulseMat);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.015;
    group.add(pulseRing);

    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.065, 10, 36),
      new THREE.MeshStandardMaterial({
        color: '#ff2e2e',
        emissive: '#ef4444',
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    torus.rotation.x = Math.PI / 2;
    torus.position.y = 0.06;
    group.add(torus);

    this.landingPulseRing = pulseRing;
    this.landingPulseMat = pulseMat;
    this.landingTorus = torus;
    return group;
  }

  showLandingRing(worldPos) {
    this.landingHighlight.position.set(worldPos.x, 0.47, worldPos.z);
    this.landingHighlight.visible = true;
  }

  hideLandingRing() {
    this.landingHighlight.visible = false;
  }

  setMenuMode(inMenu) {
    this.isMenuMode = inMenu;
    if (!inMenu) {
      this.resetCamera();
    }
  }

  setFollowPlayer(enabled) {
    this.isFollowingPlayer = enabled;
    const btn = document.getElementById('btn-follow');
    if (btn) btn.classList.toggle('active', enabled);
  }

  resetCamera() {
    this.setFollowPlayer(false);
    this.desiredTarget.copy(this.defaultTarget);
    this.desiredYaw = this.defaultYaw;
    this.desiredPitch = this.defaultPitch;
    this.desiredDistance = this.defaultDistance;
  }

  focusOnPoint(vec3, distance = 22) {
    this.desiredTarget.set(vec3.x, 0, vec3.z);
    if (distance) this.desiredDistance = distance;
  }

  // Trigger Pink Guy cameo on demand (or funny moments!)
  triggerPinkGuy() {
    this.scenery.spawnFunnyCameoWave(2);
  }

  handleResize() {
    const vv = window.visualViewport;
    const w = Math.max(1, Math.round(this.container.clientWidth || vv?.width || window.innerWidth));
    const h = Math.max(1, Math.round(this.container.clientHeight || vv?.height || window.innerHeight));
    this.isMobile = w < 820;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  panCameraByScreenDelta(dx, dy) {
    const scale = (this.distance * 0.00185);
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.desiredTarget.addScaledVector(right, -dx * scale);
    this.desiredTarget.addScaledVector(forward, dy * scale);
    const lim = this.boardHalfExtent + 3;
    this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -lim, lim);
    this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -lim, lim);
  }

  getTouchMidpoint() {
    const pts = Array.from(this.activeTouches.values());
    if (pts.length < 2) return null;
    return {
      x: (pts[0].x + pts[1].x) * 0.5,
      y: (pts[0].y + pts[1].y) * 0.5,
    };
  }

  bindEvents() {
    const onResize = () => this.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onResize);
    }

    window.addEventListener('blur', () => {
      this.codesDown.clear();
      this.activeTouches.clear();
      this.touchStarts.clear();
      this.lastPinchDist = null;
      this.lastTouchMid = null;
    });

    window.addEventListener('keydown', (e) => {
      if (this.isMenuMode) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      this.codesDown.add(e.code);

      if (e.code === 'KeyR') {
        this.resetCamera();
      } else if (e.code === 'KeyH') {
        if (this.playerMesh?.visible) {
          this.setFollowPlayer(!this.isFollowingPlayer);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.codesDown.delete(e.code);
    });

    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', (e) => {
      if (this.isMenuMode) return;
      if (e.pointerType === 'touch') {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        this.touchStarts.set(e.pointerId, { x: e.clientX, y: e.clientY, panned: false });
        if (this.activeTouches.size === 2) {
          this.lastPinchDist = this.getTouchPinchDistance();
          this.lastTouchMid = this.getTouchMidpoint();
        }
        return;
      }

      if (e.button === 2 || e.button === 1) {
        this.isRightDragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.container.classList.add('dragging');
        this.setFollowPlayer(false);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.isMenuMode) return;
      if (e.pointerType === 'touch' && this.activeTouches.has(e.pointerId)) {
        const prev = this.activeTouches.get(e.pointerId);
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.activeTouches.size >= 2) {
          // 2-finger pinch zoom + 2-finger pan ALWAYS works (build & play mode!)
          const dist = this.getTouchPinchDistance();
          if (this.lastPinchDist != null && dist != null) {
            const delta = this.lastPinchDist - dist;
            this.desiredDistance = THREE.MathUtils.clamp(this.desiredDistance + delta * 0.085, 8, 76);
          }
          this.lastPinchDist = dist;

          const mid = this.getTouchMidpoint();
          if (this.lastTouchMid && mid) {
            this.panCameraByScreenDelta(mid.x - this.lastTouchMid.x, mid.y - this.lastTouchMid.y);
          }
          this.lastTouchMid = mid;
          this.setFollowPlayer(false);
        } else if (this.activeTouches.size === 1) {
          const isPlacing = this.container.classList.contains('placing');
          if (isPlacing) {
            // In Build Mode: 1-finger drag PANS the board (unless user toggled paint-path mode)
            if (!this.touchPaintMode) {
              const st = this.touchStarts.get(e.pointerId);
              if (st) {
                const totalMove = Math.hypot(e.clientX - st.x, e.clientY - st.y);
                if (totalMove > 10) st.panned = true;
                if (st.panned) {
                  this.panCameraByScreenDelta(dx, dy);
                  this.setFollowPlayer(false);
                }
              }
            }
          } else {
            // In Play Mode: 1-finger drag orbits camera smoothly
            this.desiredYaw -= dx * 0.0065;
            this.desiredPitch = THREE.MathUtils.clamp(this.desiredPitch + dy * 0.0055, 0.3, 1.42);
            this.setFollowPlayer(false);
          }
        }
        return;
      }

      if (!this.isRightDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };

      this.desiredYaw -= dx * 0.0065;
      this.desiredPitch = THREE.MathUtils.clamp(this.desiredPitch + dy * 0.0055, 0.28, 1.42);
    });

    const endTouch = (e) => {
      if (e.pointerType === 'touch') {
        this.activeTouches.delete(e.pointerId);
        this.touchStarts.delete(e.pointerId);
        if (this.activeTouches.size < 2) {
          this.lastPinchDist = null;
          this.lastTouchMid = null;
        }
      }
      if (e.button === 2 || e.button === 1) {
        this.isRightDragging = false;
        this.container.classList.remove('dragging');
      }
    };
    window.addEventListener('pointerup', endTouch);
    window.addEventListener('pointercancel', endTouch);

    dom.addEventListener(
      'wheel',
      (e) => {
        if (this.isMenuMode) return;
        e.preventDefault();
        this.desiredDistance = THREE.MathUtils.clamp(
          this.desiredDistance + e.deltaY * 0.028,
          8,
          75
        );
      },
      { passive: false }
    );
  }

  getTouchPinchDistance() {
    const pts = Array.from(this.activeTouches.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  update(dt, elapsedTime) {
    if (this.isMenuMode) {
      this.desiredYaw = elapsedTime * 0.14;
      this.desiredPitch = 0.72;
      this.desiredDistance = 32;
      this.desiredTarget.set(0, 0, 0);
    } else {
      const panSpeed = 26 * dt;
      let panX = 0;
      let panZ = 0;
      if (this.codesDown.has('KeyW') || this.codesDown.has('ArrowUp')) panZ -= 1;
      if (this.codesDown.has('KeyS') || this.codesDown.has('ArrowDown')) panZ += 1;
      if (this.codesDown.has('KeyA') || this.codesDown.has('ArrowLeft')) panX -= 1;
      if (this.codesDown.has('KeyD') || this.codesDown.has('ArrowRight')) panX += 1;

      if (panX !== 0 || panZ !== 0) {
        this.setFollowPlayer(false);
        const len = Math.hypot(panX, panZ);
        panX /= len;
        panZ /= len;
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        this.desiredTarget.addScaledVector(right, panX * panSpeed);
        this.desiredTarget.addScaledVector(forward, -panZ * panSpeed);
        const lim = this.boardHalfExtent + 2;
        this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -lim, lim);
        this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -lim, lim);
      }

      if (this.isFollowingPlayer && this.playerMesh?.visible) {
        this.desiredTarget.set(this.playerMesh.position.x, 0.5, this.playerMesh.position.z);
      }
    }

    const smooth = 1 - Math.exp(-8 * dt);
    this.updateCameraTransform(smooth);

    // Animate cartoon characters (idle bounce / energetic hop pose!)
    this.playerPawns.forEach((pawn, i) => {
      if (!pawn.visible) return;
      animateCartoonCharacter(pawn, elapsedTime, i === this.activePlayerIndex, i * 1.4);
    });

    // Update scrolling 3-biome scenery & Lanna facts multi-mascots!
    this.scenery.update(dt, elapsedTime, this.groundPlane?.material);

    // Animate red landing highlight ring
    if (this.landingHighlight.visible) {
      const cycle = (elapsedTime * 1.9) % 1;
      const pulseScale = 0.92 + cycle * 0.55;
      this.landingPulseRing.scale.set(pulseScale, pulseScale, 1);
      this.landingPulseMat.opacity = (1 - cycle) * 0.85;
      this.landingTorus.position.y = 0.07 + Math.sin(elapsedTime * 6) * 0.04;
    }
  }

  // Shortest-angle yaw lerp so camera swings smoothly behind players without spinning 360°
  lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  updateCameraTransform(alpha) {
    this.camTarget.lerp(this.desiredTarget, alpha);
    this.yaw = this.lerpAngle(this.yaw, this.desiredYaw, alpha);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.desiredPitch, alpha);
    this.distance = THREE.MathUtils.lerp(this.distance, this.desiredDistance, alpha);

    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;

    this.camera.position.set(
      this.camTarget.x + Math.sin(this.yaw) * horiz,
      Math.max(2.5, this.camTarget.y + vert),
      this.camTarget.z + Math.cos(this.yaw) * horiz
    );
    this.camera.lookAt(this.camTarget);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
