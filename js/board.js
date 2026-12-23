import * as THREE from 'three';
import {
  GRID_SIZE,
  DEFAULT_MAX_TILES,
  FloorEffectType,
  START_TILE_DEF,
  GOAL_TILE_DEF,
  ALL_TILE_DEFS,
  SPECIAL_TILE_DEFS,
  NORMAL_TILE_DEFS,
  buildQuotasForTileCount,
} from './config.js';
import { soundFX } from './audio.js';

const DIRS = [
  { x: 0, z: 1 },
  { x: 0, z: -1 },
  { x: -1, z: 0 },
  { x: 1, z: 0 },
];

export class BoardSystem {
  constructor(gameScene, callbacks = {}) {
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.callbacks = callbacks;

    this.textureLoader = new THREE.TextureLoader();
    this.textureCache = new Map();

    this.boardGroup = new THREE.Group();
    this.zoneGroup = new THREE.Group();
    this.scene.add(this.zoneGroup);
    this.scene.add(this.boardGroup);

    this.maxTiles = DEFAULT_MAX_TILES;
    this.activeQuotas = buildQuotasForTileCount(this.maxTiles);

    this.zones = new Map();
    this.path = [];
    this.quotaCounts = new Map();
    this.currentDefToPlace = null;
    this.currentRotationDeg = 0;
    this.previewMesh = null;
    this.previewRing = null;
    this.isBuildComplete = false;

    this.tileGeo = new THREE.BoxGeometry(GRID_SIZE * 0.96, 0.44, GRID_SIZE * 0.96);
    this.sideMat = new THREE.MeshStandardMaterial({ color: '#c4a882', roughness: 0.72 });
    this.bottomMat = new THREE.MeshStandardMaterial({ color: '#9c8260', roughness: 0.85 });

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.isLeftDown = false;
    this.rightDownPos = null;
    this.touchPaintMode = false;
    this.activeTouchIds = new Set();
    this.touchTapCandidate = null;

    this.setupPreviewIndicator();
    this.bindPointerEvents();
  }

  getTexture(url) {
    if (this.textureCache.has(url)) return this.textureCache.get(url);
    const tex = this.textureLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.textureCache.set(url, tex);
    return tex;
  }

  preloadTextures() {
    const urls = new Set(ALL_TILE_DEFS.map((t) => t.texture));
    return Promise.all(
      Array.from(urls).map(
        (url) =>
          new Promise((resolve) => {
            if (this.textureCache.has(url)) return resolve();
            const tex = this.textureLoader.load(
              url,
              () => resolve(),
              undefined,
              () => resolve()
            );
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            this.textureCache.set(url, tex);
          })
      )
    );
  }

  reset(tileCount = this.maxTiles) {
    // Enforce even tile count between 12 and 192
    let evenCount = Math.max(12, Math.min(192, Math.round(tileCount)));
    if (evenCount % 2 !== 0) evenCount += 1;
    this.maxTiles = evenCount;
    this.activeQuotas = buildQuotasForTileCount(this.maxTiles);
    this.gameScene.resizeBoardForTileCount(this.maxTiles);

    while (this.boardGroup.children.length) this.boardGroup.remove(this.boardGroup.children[0]);
    while (this.zoneGroup.children.length) this.zoneGroup.remove(this.zoneGroup.children[0]);
    if (this.previewMesh) {
      this.scene.remove(this.previewMesh);
      this.previewMesh = null;
    }

    this.zones.clear();
    this.path = [];
    this.quotaCounts.clear();
    this.activeQuotas.forEach((q) => this.quotaCounts.set(q.id, 0));

    this.isBuildComplete = false;
    this.currentRotationDeg = 0;
    this.gameScene.playerPawns.forEach((p) => (p.visible = false));
    this.gameScene.container.classList.add('placing');

    this.spawnFloorZones();
    this.currentDefToPlace = START_TILE_DEF;
    this.updatePreviewMesh();
    this.notifyBuildState();
  }

  // Increased Yellow (DoubleEffect) & Purple (InvertGoodToBad) special floor zones! (~28% of grid)
  spawnFloorZones() {
    const maxCoord = this.gameScene.gridRadius;
    const allCoords = [];
    for (let x = -maxCoord; x <= maxCoord; x++) {
      for (let z = -maxCoord; z <= maxCoord; z++) {
        allCoords.push({ x, z });
      }
    }

    for (let i = allCoords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allCoords[i], allCoords[j]] = [allCoords[j], allCoords[i]];
    }

    // Generous yellow & purple zone density (e.g. ~18 yellow + 18 purple on 64-tile board, scaling up for 128+)
    const perColor = Math.max(12, Math.round(allCoords.length * 0.14));
    let idx = 0;

    for (let i = 0; i < perColor && idx < allCoords.length; i++, idx++) {
      this.createZonePad(allCoords[idx].x, allCoords[idx].z, FloorEffectType.DoubleEffect);
    }
    for (let i = 0; i < perColor && idx < allCoords.length; i++, idx++) {
      this.createZonePad(allCoords[idx].x, allCoords[idx].z, FloorEffectType.InvertGoodToBad);
    }
  }

  createZonePad(gx, gz, effectType) {
    const color = effectType === FloorEffectType.DoubleEffect ? '#f5b700' : '#9b3fe0';
    const geo = new THREE.PlaneGeometry(GRID_SIZE * 0.94, GRID_SIZE * 0.94);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      transparent: true,
      opacity: 0.72,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(gx * GRID_SIZE, 0.015, gz * GRID_SIZE);
    this.zoneGroup.add(mesh);

    this.zones.set(`${gx},${gz}`, { gx, gz, effectType, mesh });
  }

  hideUnusedZones() {
    const occupied = new Set(this.path.map((t) => `${t.gx},${t.gz}`));
    for (const [key, zone] of this.zones.entries()) {
      zone.mesh.visible = occupied.has(key);
    }
  }

  setupPreviewIndicator() {
    const ringGeo = new THREE.RingGeometry(GRID_SIZE * 0.42, GRID_SIZE * 0.52, 4);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#22c55e',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.previewRing = new THREE.Mesh(ringGeo, ringMat);
    this.previewRing.rotation.x = -Math.PI / 2;
    this.previewRing.rotation.z = Math.PI / 4;
    this.previewRing.position.y = 0.03;
    this.previewRing.visible = false;
    this.scene.add(this.previewRing);
  }

  createTileMesh(def, isPreview = false) {
    const tex = this.getTexture(def.texture);
    const topMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.55,
      metalness: 0.02,
      transparent: isPreview,
      opacity: isPreview ? 0.65 : 1.0,
    });

    const sideMat = isPreview
      ? new THREE.MeshStandardMaterial({ color: '#c4a882', transparent: true, opacity: 0.5 })
      : this.sideMat;

    const materials = [sideMat, sideMat, topMat, this.bottomMat, sideMat, sideMat];
    const mesh = new THREE.Mesh(this.tileGeo, materials);
    mesh.castShadow = !isPreview;
    mesh.receiveShadow = !isPreview;
    return mesh;
  }

  createZoneBorder(effectType) {
    const group = new THREE.Group();
    const color = effectType === FloorEffectType.DoubleEffect ? '#ffca18' : '#a855f7';
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });

    const w = GRID_SIZE * 0.99;
    const h = 0.52;
    const t = 0.09;
    const half = w / 2;

    const addBar = (x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      m.position.set(x, y, z);
      group.add(m);
    };

    [-0.22, h - 0.22].forEach((y) => {
      addBar(0, y, half, w + t, t, t);
      addBar(0, y, -half, w + t, t, t);
      addBar(-half, y, 0, t, t, w);
      addBar(half, y, 0, t, t, w);
    });

    const postY = h / 2 - 0.22;
    [[-half, -half], [half, -half], [-half, half], [half, half]].forEach(([cx, cz]) => {
      addBar(cx, postY, cz, t, h + t, t);
    });

    return group;
  }

  updatePreviewMesh() {
    if (this.previewMesh) {
      this.scene.remove(this.previewMesh);
      this.previewMesh = null;
    }
    if (!this.currentDefToPlace || this.isBuildComplete) {
      this.previewRing.visible = false;
      return;
    }
    this.previewMesh = this.createTileMesh(this.currentDefToPlace, true);
    this.previewMesh.visible = false;
    this.scene.add(this.previewMesh);
  }

  rotatePreview() {
    this.currentRotationDeg = (this.currentRotationDeg + 90) % 360;
    if (this.previewMesh) {
      this.previewMesh.rotation.y = THREE.MathUtils.degToRad(this.currentRotationDeg);
    }
    soundFX.playRotateTile();
  }

  isInsideGround(gx, gz) {
    const r = this.gameScene.gridRadius;
    return gx >= -r && gx <= r && gz >= -r && gz <= r;
  }

  canPlaceAt(gx, gz) {
    if (!this.isInsideGround(gx, gz)) return { ok: false, reason: 'อยู่นอกพื้นที่สนาม' };
    if (this.path.some((t) => t.gx === gx && t.gz === gz)) {
      return { ok: false, reason: 'ตำแหน่งนี้มีกระดานอยู่แล้ว' };
    }
    if (this.path.length > 0) {
      const last = this.path[this.path.length - 1];
      const manhattan = Math.abs(last.gx - gx) + Math.abs(last.gz - gz);
      if (manhattan !== 1) {
        return { ok: false, reason: 'ต้องวางติดกัน ซ้าย/ขวา/หน้า/หลัง เท่านั้น' };
      }
    }
    return { ok: true };
  }

  placeTileAt(gx, gz, def = this.currentDefToPlace, rotDeg = this.currentRotationDeg, silent = false) {
    const mesh = this.createTileMesh(def, false);
    const worldX = gx * GRID_SIZE;
    const worldZ = gz * GRID_SIZE;
    mesh.position.set(worldX, 0.22, worldZ);
    mesh.rotation.y = THREE.MathUtils.degToRad(rotDeg);

    const zone = this.zones.get(`${gx},${gz}`);
    const floorEffect = zone ? zone.effectType : FloorEffectType.None;
    if (floorEffect !== FloorEffectType.None) {
      mesh.add(this.createZoneBorder(floorEffect));
    }

    const tileEntry = {
      index: this.path.length,
      gx,
      gz,
      rotationY: rotDeg,
      def,
      floorEffect,
      mesh,
      worldPos: new THREE.Vector3(worldX, 0.44, worldZ),
    };
    mesh.userData.tileEntry = tileEntry;
    this.boardGroup.add(mesh);
    this.path.push(tileEntry);

    if (!def.isStart && !def.isGoal) {
      this.quotaCounts.set(def.id, (this.quotaCounts.get(def.id) || 0) + 1);
    }

    if (this.path.length === 1) {
      this.showPlayerAtStart();
    }

    if (!silent) {
      soundFX.playPlaceTile();
      this.prepareNextTile();
    }

    return tileEntry;
  }

  showPlayerAtStart() {
    if (this.path.length === 0) return;
    const first = this.path[0].worldPos;
    const count = this.gameScene.playerPawns.length;
    const zeroIndices = Array(count).fill(0);
    this.gameScene.playerPawns.forEach((pawn, idx) => {
      const off = this.gameScene.getPawnTileOffset(idx, zeroIndices);
      pawn.position.set(first.x + off.x, first.y, first.z + off.z);
      pawn.visible = true;
    });
    this.callbacks.onPlayerPlaced?.();
  }

  undoLastTile() {
    if (this.isBuildComplete || this.path.length === 0) return;
    const removed = this.path.pop();
    this.boardGroup.remove(removed.mesh);
    if (!removed.def.isStart && !removed.def.isGoal) {
      this.quotaCounts.set(removed.def.id, Math.max(0, (this.quotaCounts.get(removed.def.id) || 1) - 1));
    }
    if (this.path.length === 0) {
      this.gameScene.playerPawns.forEach((p) => (p.visible = false));
      this.currentDefToPlace = START_TILE_DEF;
    } else {
      this.currentDefToPlace = removed.def;
    }
    soundFX.playUndoTile();
    this.updatePreviewMesh();
    this.notifyBuildState();
  }

  prepareNextTile() {
    const count = this.path.length;
    if (count >= this.maxTiles) {
      this.finishBuilding();
      return;
    }
    if (count === this.maxTiles - 1) {
      this.currentDefToPlace = GOAL_TILE_DEF;
    } else {
      this.currentDefToPlace = this.pickRandomTileFromQuota();
    }
    this.updatePreviewMesh();
    this.notifyBuildState();
  }

  pickRandomTileFromQuota() {
    const pool = [];
    for (const q of this.activeQuotas) {
      const used = this.quotaCounts.get(q.id) || 0;
      const rem = q.maxCount - used;
      for (let i = 0; i < rem; i++) pool.push(q);
    }
    if (pool.length === 0) return this.activeQuotas[0];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  finishBuilding() {
    this.isBuildComplete = true;
    this.currentDefToPlace = null;
    if (this.previewMesh) {
      this.scene.remove(this.previewMesh);
      this.previewMesh = null;
    }
    this.previewRing.visible = false;
    this.gameScene.container.classList.remove('placing');
    this.hideUnusedZones();
    // Shrink tabletop tightly around placed path & decorate empty interior cells!
    this.gameScene.fitTableToPlacedTiles(this.path);
    this.notifyBuildState();
    this.callbacks.onBuildComplete?.();
  }

  autoGenerateBoard() {
    if (this.isBuildComplete) return;

    const existingCount = this.path.length;
    const existingCoords = this.path.map((t) => ({ x: t.gx, z: t.gz }));

    const remainingDeck = [];
    for (const q of this.activeQuotas) {
      const used = this.quotaCounts.get(q.id) || 0;
      const rem = q.maxCount - used;
      for (let i = 0; i < rem; i++) remainingDeck.push(q);
    }
    for (let i = remainingDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [remainingDeck[i], remainingDeck[j]] = [remainingDeck[j], remainingDeck[i]];
    }

    const fullCoords = this.generateCleanRandomPath(existingCoords, this.maxTiles);
    let deckIdx = 0;

    for (let i = existingCount; i < fullCoords.length; i++) {
      let def;
      if (i === 0) def = START_TILE_DEF;
      else if (i === fullCoords.length - 1) def = GOAL_TILE_DEF;
      else def = deckIdx < remainingDeck.length ? remainingDeck[deckIdx++] : SPECIAL_TILE_DEFS[i % SPECIAL_TILE_DEFS.length];
      this.placeTileAt(fullCoords[i].x, fullCoords[i].z, def, 0, true);
    }

    soundFX.playGood();
    this.finishBuilding();
    if (this.path.length > 0) {
      this.gameScene.focusOnPoint(this.path[0].worldPos, 22);
    }
  }

  // Fast Backtracking DFS Clean Path Generator — handles up to 192 tiles reliably!
  generateCleanRandomPath(existingCoords, targetCount) {
    const baseCoords = existingCoords.length ? existingCoords.map((p) => ({ x: p.x, z: p.z })) : [{ x: 0, z: 0 }];
    const baseLen = baseCoords.length;
    let bestPath = [...baseCoords];

    const shuffleDirs = () => {
      const arr = [...DIRS];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    for (let attempt = 0; attempt < 40; attempt++) {
      const path = baseCoords.map((p) => ({ x: p.x, z: p.z }));
      const occupied = new Set(path.map((p) => `${p.x},${p.z}`));

      const getOptions = () => {
        const cur = path[path.length - 1];
        return shuffleDirs()
          .map((d) => ({ x: cur.x + d.x, z: cur.z + d.z }))
          .filter((n) => this.isInsideGround(n.x, n.z) && !occupied.has(`${n.x},${n.z}`) && this.countNeighbors(n.x, n.z, occupied) === 1);
      };

      const stack = [getOptions()];
      let budget = targetCount * 60;

      while (budget-- > 0 && path.length < targetCount && stack.length > 0) {
        const next = stack[stack.length - 1].pop();
        if (next) {
          path.push(next);
          occupied.add(`${next.x},${next.z}`);
          if (path.length > bestPath.length) bestPath = path.map((p) => ({ x: p.x, z: p.z }));
          stack.push(getOptions());
        } else {
          stack.pop();
          if (path.length > baseLen) {
            const popped = path.pop();
            occupied.delete(`${popped.x},${popped.z}`);
          }
        }
      }

      if (path.length >= targetCount) return path;
    }

    // Fallback snake extension if grid got super tight
    return bestPath;
  }

  // Playable 12-tile guided mini-board for Interactive Tutorial mode
  loadTutorialMiniBoard() {
    this.reset(12);
    while (this.zoneGroup.children.length) this.zoneGroup.remove(this.zoneGroup.children[0]);
    this.zones.clear();

    // Place 1 Yellow x2 zone and 1 Purple Invert zone right on the tutorial path
    this.createZonePad(2, 0, FloorEffectType.DoubleEffect);
    this.createZonePad(4, -2, FloorEffectType.InvertGoodToBad);

    const byId = new Map(ALL_TILE_DEFS.map((d) => [d.id, d]));
    const tutorialTiles = [
      { gx: -2, gz: 0, def: START_TILE_DEF },
      { gx: -1, gz: 0, def: byId.get('foodpoison_1') },
      { gx: 0, gz: 0, def: byId.get('skip_pressure') },
      { gx: 1, gz: 0, def: byId.get('draw_1') },
      { gx: 2, gz: 0, def: byId.get('forward3_1') }, // On Yellow x2!
      { gx: 3, gz: 0, def: NORMAL_TILE_DEFS[0] },
      { gx: 4, gz: 0, def: byId.get('see3') },
      { gx: 4, gz: -1, def: byId.get('fever_1') },
      { gx: 4, gz: -2, def: byId.get('allergy_1') }, // On Purple Invert!
      { gx: 3, gz: -2, def: byId.get('roll_again') },
      { gx: 2, gz: -2, def: NORMAL_TILE_DEFS[1] },
      { gx: 1, gz: -2, def: GOAL_TILE_DEF },
    ];

    tutorialTiles.forEach((t) => this.placeTileAt(t.gx, t.gz, t.def, 0, true));
    this.finishBuilding();
    this.gameScene.focusOnPoint(this.path[0].worldPos, 18);
  }

  countNeighbors(x, z, occupied) {
    let count = 0;
    for (const d of DIRS) {
      if (occupied.has(`${x + d.x},${z + d.z}`)) count++;
    }
    return count;
  }

  exportBoardData() {
    return {
      maxTiles: this.maxTiles,
      zones: Array.from(this.zones.values()).map((z) => ({
        gx: z.gx,
        gz: z.gz,
        effectType: z.effectType,
      })),
      tiles: this.path.map((t) => ({
        gx: t.gx,
        gz: t.gz,
        rot: t.rotationY,
        id: t.def.id,
      })),
    };
  }

  loadBoardData(data) {
    this.maxTiles = data.maxTiles || DEFAULT_MAX_TILES;
    this.gameScene.resizeBoardForTileCount(this.maxTiles);

    while (this.boardGroup.children.length) this.boardGroup.remove(this.boardGroup.children[0]);
    while (this.zoneGroup.children.length) this.zoneGroup.remove(this.zoneGroup.children[0]);
    if (this.previewMesh) {
      this.scene.remove(this.previewMesh);
      this.previewMesh = null;
    }
    this.zones.clear();
    this.path = [];
    this.quotaCounts.clear();

    (data.zones || []).forEach((z) => this.createZonePad(z.gx, z.gz, z.effectType));

    const defById = new Map(ALL_TILE_DEFS.map((d) => [d.id, d]));
    (data.tiles || []).forEach((t) => {
      const def = defById.get(t.id) || SPECIAL_TILE_DEFS[0];
      this.placeTileAt(t.gx, t.gz, def, t.rot || 0, true);
    });

    this.finishBuilding();
    if (this.path.length > 0) {
      this.gameScene.focusOnPoint(this.path[0].worldPos, 22);
    }
  }

  notifyBuildState() {
    this.callbacks.onBuildChanged?.({
      placedCount: this.path.length,
      maxTiles: this.maxTiles,
      nextDef: this.currentDefToPlace,
      isComplete: this.isBuildComplete,
    });
  }

  setTouchPaintMode(enabled) {
    this.touchPaintMode = Boolean(enabled);
    this.gameScene.touchPaintMode = this.touchPaintMode;
  }

  bindPointerEvents() {
    const dom = this.gameScene.renderer.domElement;

    const updateNDC = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastGround = () => {
      this.raycaster.setFromCamera(this.pointerNDC, this.gameScene.camera);
      const hits = this.raycaster.intersectObject(this.gameScene.groundPlane);
      if (hits.length === 0) return null;
      const pt = hits[0].point;
      return {
        gx: Math.round(pt.x / GRID_SIZE),
        gz: Math.round(pt.z / GRID_SIZE),
      };
    };

    const showPreviewAtCell = (cell) => {
      if (!cell || !this.isInsideGround(cell.gx, cell.gz)) {
        if (this.previewMesh) this.previewMesh.visible = false;
        this.previewRing.visible = false;
        return null;
      }
      const check = this.canPlaceAt(cell.gx, cell.gz);
      const wx = cell.gx * GRID_SIZE;
      const wz = cell.gz * GRID_SIZE;

      if (this.previewMesh) {
        this.previewMesh.visible = true;
        this.previewMesh.position.set(wx, 0.24, wz);
        this.previewMesh.rotation.y = THREE.MathUtils.degToRad(this.currentRotationDeg);
      }
      this.previewRing.visible = true;
      this.previewRing.position.set(wx, 0.03, wz);
      this.previewRing.material.color.set(check.ok ? '#22c55e' : '#ef4444');
      return check;
    };

    dom.addEventListener('pointermove', (e) => {
      if (this.gameScene.isMenuMode) return;
      updateNDC(e);

      // Touch handling separated cleanly from desktop mouse
      if (e.pointerType === 'touch') {
        if (this.activeTouchIds.size >= 2) {
          this.touchTapCandidate = null;
          return;
        }
        if (this.touchTapCandidate && this.touchTapCandidate.id === e.pointerId) {
          const moved = Math.hypot(e.clientX - this.touchTapCandidate.x, e.clientY - this.touchTapCandidate.y);
          if (moved > 12) {
            this.touchTapCandidate.moved = true;
          }
        }
        if (!this.isBuildComplete && this.currentDefToPlace && this.touchPaintMode && this.activeTouchIds.size === 1) {
          const cell = raycastGround();
          const check = showPreviewAtCell(cell);
          if (cell && check?.ok) {
            this.placeTileAt(cell.gx, cell.gz);
          }
        }
        return;
      }

      // Desktop mouse hover tooltip & build preview
      this.raycaster.setFromCamera(this.pointerNDC, this.gameScene.camera);
      const tileHits = this.raycaster.intersectObjects(this.boardGroup.children, false);
      if (tileHits.length > 0 && tileHits[0].object.userData.tileEntry) {
        this.callbacks.onHoverTile?.(tileHits[0].object.userData.tileEntry, e.clientX, e.clientY);
      } else {
        this.callbacks.onHoverTile?.(null);
      }

      if (this.isBuildComplete || !this.currentDefToPlace) return;

      const cell = raycastGround();
      const check = showPreviewAtCell(cell);
      if (this.isLeftDown && cell && check?.ok) {
        this.placeTileAt(cell.gx, cell.gz);
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      if (this.gameScene.isMenuMode) return;

      if (e.pointerType === 'touch') {
        this.activeTouchIds.add(e.pointerId);
        if (this.activeTouchIds.size >= 2) {
          // 2-finger pinch/pan cancels any single-finger placement
          this.touchTapCandidate = null;
          return;
        }
        updateNDC(e);
        this.touchTapCandidate = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
          moved: false,
        };
        if (!this.isBuildComplete && this.currentDefToPlace) {
          const cell = raycastGround();
          const check = showPreviewAtCell(cell);
          if (this.touchPaintMode && cell && check?.ok) {
            this.placeTileAt(cell.gx, cell.gz);
            this.touchTapCandidate = null;
          }
        }
        return;
      }

      if (e.button === 2) {
        this.rightDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button !== 0 || this.isBuildComplete || !this.currentDefToPlace) return;

      this.isLeftDown = true;
      updateNDC(e);
      const cell = raycastGround();
      if (!cell) return;

      const check = this.canPlaceAt(cell.gx, cell.gz);
      if (check.ok) {
        this.placeTileAt(cell.gx, cell.gz);
      } else if (check.reason) {
        soundFX.playError();
        this.callbacks.onPlacementWarning?.(check.reason);
      }
    });

    const handlePointerUpOrCancel = (e, isCancel = false) => {
      if (e.pointerType === 'touch') {
        this.activeTouchIds.delete(e.pointerId);
        const cand = this.touchTapCandidate;
        if (!isCancel && cand && cand.id === e.pointerId && !cand.moved && this.activeTouchIds.size === 0) {
          this.touchTapCandidate = null;
          updateNDC(e);
          if (!this.isBuildComplete && this.currentDefToPlace) {
            const cell = raycastGround();
            if (cell) {
              const check = this.canPlaceAt(cell.gx, cell.gz);
              if (check.ok) {
                this.placeTileAt(cell.gx, cell.gz);
              } else if (check.reason) {
                soundFX.playError();
                this.callbacks.onPlacementWarning?.(check.reason);
              }
            }
          } else {
            // In play mode, quick tap on a tile shows its info tooltip briefly
            this.raycaster.setFromCamera(this.pointerNDC, this.gameScene.camera);
            const tileHits = this.raycaster.intersectObjects(this.boardGroup.children, false);
            if (tileHits.length > 0 && tileHits[0].object.userData.tileEntry) {
              this.callbacks.onHoverTile?.(tileHits[0].object.userData.tileEntry, e.clientX, e.clientY);
              clearTimeout(this._touchTipTimer);
              this._touchTipTimer = setTimeout(() => this.callbacks.onHoverTile?.(null), 2200);
            } else {
              this.callbacks.onHoverTile?.(null);
            }
          }
        } else if (cand && cand.id === e.pointerId) {
          this.touchTapCandidate = null;
        }
        return;
      }

      if (e.button === 0) this.isLeftDown = false;
      if (e.button === 2 && this.rightDownPos && !this.isBuildComplete) {
        const dist = Math.hypot(e.clientX - this.rightDownPos.x, e.clientY - this.rightDownPos.y);
        if (dist < 6) this.rotatePreview();
        this.rightDownPos = null;
      }
    };

    window.addEventListener('pointerup', (e) => handlePointerUpOrCancel(e, false));
    window.addEventListener('pointercancel', (e) => handlePointerUpOrCancel(e, true));

    window.addEventListener('keydown', (e) => {
      if (this.gameScene.isMenuMode || this.isBuildComplete) return;
      if (e.code === 'KeyQ' || e.code === 'KeyE') {
        this.rotatePreview();
      }
    });
  }
}
