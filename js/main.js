import * as THREE from 'three';
import { GameScene } from './scene.js?v=17';
import { BoardSystem } from './board.js';
import { Dice3D } from './dice.js?v=12';
import { GameController } from './game.js?v=21';
import { OnlineManager } from './online.js?v=18';
import { FloorEffectType, PLAYER_COLORS } from './config.js';
import {
  profileManager,
  BODY_STYLES,
  SKIN_TONES,
  HAIR_COLORS,
  OUTFIT_COLORS,
  ACCENT_COLORS,
  OUTFIT_STYLES,
  HAIR_STYLES,
  FACE_ACCESSORIES,
  BACK_ACCESSORIES,
  FACE_STYLES,
  CHEEK_STYLES,
  CHARACTER_SKINS,
  DICE_SKINS,
  ALL_SKINS,
} from './profile.js?v=2';
import { AvatarPreview3D, ShopPreview3D } from './character.js?v=16';
import { soundFX } from './audio.js';
import { youtubePlayer } from './youtube.js';

async function bootstrap() {
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');
  const startScreen = document.getElementById('start-screen');
  const soloModal = document.getElementById('solo-modal');
  const onlineHubModal = document.getElementById('online-hub-modal');
  const customizerModal = document.getElementById('customizer-modal');
  const shopModal = document.getElementById('shop-modal');
  const gameUIElements = document.querySelectorAll('.game-ui');

  const startPointsPill = document.getElementById('start-points-pill');
  const shopPointsPill = document.getElementById('shop-points-pill');

  const tooltip = document.getElementById('tile-tooltip');
  const tooltipIndex = document.getElementById('tooltip-index');
  const tooltipName = document.getElementById('tooltip-name');
  const tooltipDesc = document.getElementById('tooltip-desc');
  const tooltipZone = document.getElementById('tooltip-zone');

  const gameScene = new GameScene(container);
  const dice3D = new Dice3D(gameScene);

  let controller = null;
  let lastSessionConfig = { playerConfigs: [{ name: 'คุณ', isAI: false }], mode: 'solo', tileCount: 64 };

  // Solo setup state
  let soloTiles = 64;
  let soloAICount = 1;

  // Local Pass & Play state
  let localTiles = 64;
  let localPlayerCount = 2;

  // Online Room state
  let onlineTiles = 64;
  let onlineMaxPlayers = 6;

  // Online Hub sub-views
  const onlineHubChooser = document.getElementById('online-hub-chooser');
  const localMultiView = document.getElementById('local-multi-view');
  const remoteOnlineView = document.getElementById('remote-online-view');
  const onlineEntryView = document.getElementById('online-entry-view');
  const onlineLobbyView = document.getElementById('online-lobby-view');
  const onlineStatusMsg = document.getElementById('online-status-msg');
  const onlineRoomCode = document.getElementById('online-room-code');
  const onlineLobbyPlayers = document.getElementById('online-lobby-players');
  const onlineLobbyHint = document.getElementById('online-lobby-hint');
  const btnOnlineStart = document.getElementById('btn-online-start');

  const onlineManager = new OnlineManager({
    onStatus: (text) => {
      if (!text) onlineStatusMsg.classList.add('hidden');
      else {
        onlineStatusMsg.textContent = text;
        onlineStatusMsg.classList.remove('hidden');
      }
    },
    onError: (msg) => {
      soundFX.playError();
      onlineStatusMsg.textContent = `⚠️ ${msg}`;
      onlineStatusMsg.classList.remove('hidden');
      onlineEntryView.classList.remove('hidden');
      onlineLobbyView.classList.add('hidden');
    },
    onLobbyUpdate: ({ code, players, maxSeats = 6, tileCount = onlineTiles, isHost, mySeat }) => {
      onlineEntryView.classList.add('hidden');
      onlineLobbyView.classList.remove('hidden');
      onlineRoomCode.textContent = code;
      onlineLobbyPlayers.innerHTML = players
        .map(
          (name, idx) => `
          <div class="lobby-player-item">
            <span><span class="player-color-swatch" style="display:inline-block;vertical-align:middle;margin-right:8px;background:${PLAYER_COLORS[idx % PLAYER_COLORS.length]}"></span>${name}${idx === mySeat ? ' (คุณ)' : ''}</span>
            <small>${idx === 0 ? '👑 เจ้าของห้อง' : 'พร้อมแล้ว'}</small>
          </div>`
        )
        .join('');

      if (isHost) {
        btnOnlineStart.classList.remove('hidden');
        btnOnlineStart.disabled = players.length < 2;
        onlineLobbyHint.textContent =
          players.length < 2
            ? `ส่งเลขห้อง ${code} ให้เพื่อนเข้าร่วม (${players.length}/${maxSeats} คน • กระดาน ${tileCount} ช่อง • รออย่างน้อย 2 คน)...`
            : `พร้อมแล้ว ${players.length}/${maxSeats} คน! กดเริ่มเกมได้เลย (กระดาน ${tileCount} ช่อง)`;
      } else {
        btnOnlineStart.classList.add('hidden');
        onlineLobbyHint.textContent = `เข้าห้องสำเร็จแล้ว (${players.length}/${maxSeats} คน • กระดาน ${tileCount} ช่อง)! รอเจ้าของห้องกดเริ่มเกม...`;
      }
    },
    onOnlineStart: (payload) => {
      soundFX.playStartGame();
      youtubePlayer.startOnUserGesture();
      document.body.classList.remove('in-menu');
      startScreen.classList.add('hidden');
      onlineHubModal.classList.add('hidden');
      gameUIElements.forEach((el) => el.classList.remove('hidden'));
      syncPauseButtonForMode(true);
      gameScene.setMenuMode(false);
      gameScene.handleResize();
      controller.startOnlineAsGuest(payload);
      launchPendingArenaVideoIfSet();
    },
    onRemoteAction: (msg) => controller?.handleRemoteAction(msg),
    onPlayerDisconnected: (name, seatIdx) => {
      controller?.handleOnlinePlayerLeft(name, seatIdx);
    },
    onHostClosedMatch: () => {
      soundFX.playError();
      showStartScreen();
      controller?.showCenterAlert('เจ้าของห้องปิดห้องแล้ว', 'กลับสู่หน้าหลักเรียบร้อย', false, 2600);
    },
  });

  const boardSystem = new BoardSystem(gameScene, {
    onBuildChanged: (info) => controller?.onBuildChanged(info),
    onBuildComplete: () => controller?.onBuildComplete(),
    onPlacementWarning: (reason) => controller?.showCenterAlert('วางช่องไม่ได้', reason, false, 1500),
    onHoverTile: (tileEntry, clientX, clientY) => {
      if (!tileEntry || gameScene.isMenuMode) {
        tooltip.classList.add('hidden');
        return;
      }
      tooltipIndex.textContent = `#${tileEntry.index + 1}`;
      tooltipName.textContent = tileEntry.def.name;
      tooltipDesc.textContent = tileEntry.def.description;

      if (tileEntry.floorEffect === FloorEffectType.DoubleEffect) {
        tooltipZone.textContent = '⚡ พื้นเหลือง: เอฟเฟกต์ ×2';
        tooltipZone.className = 'tooltip-zone yellow';
      } else if (tileEntry.floorEffect === FloorEffectType.InvertGoodToBad) {
        tooltipZone.textContent = '🔮 พื้นม่วง: พลิกผัน ดี↔ร้าย';
        tooltipZone.className = 'tooltip-zone purple';
      } else {
        tooltipZone.className = 'tooltip-zone hidden';
      }

      const maxX = window.innerWidth - 260;
      const maxY = window.innerHeight - 120;
      tooltip.style.left = `${Math.min(clientX, maxX)}px`;
      tooltip.style.top = `${Math.max(70, Math.min(clientY, maxY))}px`;
      tooltip.classList.remove('hidden');
    },
  });

  controller = new GameController(gameScene, boardSystem, dice3D, onlineManager);
  await boardSystem.preloadTextures();

  // Start YouTube BGM (https://youtu.be/inmtIsvuLQ0) cleanly on first gesture!
  youtubePlayer.initBGM('yt-bgm-host');
  const wakeMusic = () => {
    youtubePlayer.startOnUserGesture();
    window.removeEventListener('pointerdown', wakeMusic);
    window.removeEventListener('keydown', wakeMusic);
  };
  window.addEventListener('pointerdown', wakeMusic);
  window.addEventListener('keydown', wakeMusic);

  // Detect WASD / camera drag during interactive tutorial to check off Step 1!
  window.addEventListener('keydown', (e) => {
    if (controller?.gameMode === 'tutorial' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      controller.markTutorialStep('movedCam');
    }
  });
  container.addEventListener('pointerdown', () => {
    if (controller?.gameMode === 'tutorial') {
      controller.markTutorialStep('movedCam');
    }
  });

  function refreshPointsUI() {
    const txt = `💰 ${profileManager.data.points} แต้ม`;
    startPointsPill.textContent = txt;
    shopPointsPill.textContent = txt;
  }

  // ==================== SCREEN TRANSITIONS ====================
  function showStartScreen() {
    onlineManager.close();
    controller.clearInterruptWindow();
    refreshPointsUI();
    document.body.classList.add('in-menu');
    document.body.classList.remove('phase-build');
    startScreen.classList.remove('hidden');
    document.getElementById('start-settings-modal')?.classList.add('hidden');
    soloModal.classList.add('hidden');
    onlineHubModal.classList.add('hidden');
    customizerModal.classList.add('hidden');
    shopModal.classList.add('hidden');
    document.getElementById('tutorial-hud').classList.add('hidden');
    document.getElementById('win-modal').classList.add('hidden');
    tooltip.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.add('hidden'));
    // Hide board video while on Start Screen (keep queued link ready for next match!)
    if (typeof hideArenaVideoForMenu === 'function') hideArenaVideoForMenu();
    gameScene.setMenuMode(true);
    gameScene.hideLandingRing();
    dice3D.hideImmediately();
    document.getElementById('pause-modal').classList.add('hidden');
    if (boardSystem.zones.size === 0) {
      boardSystem.spawnFloorZones();
    }
  }

  function syncPauseButtonForMode(isOnline) {
    const btnPause = document.getElementById('btn-pause');
    const btnRestart = document.getElementById('btn-restart');
    const btnHome = document.getElementById('btn-home');
    if (btnPause) {
      btnPause.innerHTML = isOnline ? '<span>⚙️</span><span>ตั้งค่า</span>' : '<span>⏸️</span><span>พักเกม</span>';
    }
    if (btnRestart) {
      btnRestart.classList.toggle('hidden', isOnline);
    }
    if (btnHome) {
      btnHome.textContent = isOnline ? '🚪 ออกจากห้องออนไลน์' : '🏠 กลับหน้าหลัก';
    }
  }

  function enterSession(config) {
    lastSessionConfig = config;
    soundFX.playStartGame();
    youtubePlayer.startOnUserGesture();
    document.body.classList.remove('in-menu');
    startScreen.classList.add('hidden');
    soloModal.classList.add('hidden');
    onlineHubModal.classList.add('hidden');
    customizerModal.classList.add('hidden');
    shopModal.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.remove('hidden'));
    syncPauseButtonForMode(false);
    gameScene.setMenuMode(false);
    gameScene.handleResize();
    controller.startNewGame(config);
    launchPendingArenaVideoIfSet();
  }

  // ==================== SOLO VS AI MODAL ====================
  const soloTilePresets = document.querySelectorAll('#solo-tile-presets .preset-chip');
  const soloTileCustom = document.getElementById('solo-tile-custom');
  const soloAiPresets = document.querySelectorAll('#solo-ai-presets .preset-chip');

  soloTilePresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      soloTiles = Number(btn.dataset.tiles);
      soloTileCustom.value = soloTiles;
      soloTilePresets.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  soloTileCustom.addEventListener('change', () => {
    let val = Math.max(12, Math.min(192, Math.round(Number(soloTileCustom.value) || 64)));
    if (val % 2 !== 0) val += 1;
    soloTiles = val;
    soloTileCustom.value = val;
    soloTilePresets.forEach((b) => b.classList.toggle('active', Number(b.dataset.tiles) === val));
  });

  soloAiPresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      soloAICount = Number(btn.dataset.ai);
      soloAiPresets.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('btn-open-solo').addEventListener('click', () => {
    soundFX.playButtonClick();
    soloModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-solo').addEventListener('click', () => soloModal.classList.add('hidden'));
  document.getElementById('btn-cancel-solo').addEventListener('click', () => soloModal.classList.add('hidden'));
  document.getElementById('btn-start-solo').addEventListener('click', () => {
    const myName = document.getElementById('solo-player-name').value.trim() || 'คุณ';
    const aiNames = ['บอทข้าวซอย', 'บอทไส้อั่ว', 'บอทน้ำเงี้ยว'];
    const playerConfigs = [{ name: myName, isAI: false }];
    for (let i = 0; i < soloAICount; i++) {
      playerConfigs.push({ name: aiNames[i] || `AI ${i + 1}`, isAI: true });
    }
    enterSession({ playerConfigs, mode: 'solo', tileCount: soloTiles });
  });

  // ==================== ONLINE HUB (PASS & PLAY + ONLINE 5-DIGIT) ====================
  const localTilePresets = document.querySelectorAll('#local-tile-presets .preset-chip');
  const onlineMaxPresets = document.querySelectorAll('#online-max-presets .preset-chip');
  const onlineTilePresets = document.querySelectorAll('#online-tile-presets .preset-chip');
  const countTabs = document.querySelectorAll('#player-count-tabs .count-tab');
  const multiNamesList = document.getElementById('multi-names-list');

  function renderLocalNameInputs() {
    const existing = Array.from(multiNamesList.querySelectorAll('input')).map((i) => i.value);
    multiNamesList.innerHTML = '';
    for (let i = 0; i < localPlayerCount; i++) {
      const row = document.createElement('div');
      row.className = 'player-name-row';
      row.innerHTML = `
        <span class="player-color-swatch" style="background:${PLAYER_COLORS[i]}"></span>
        <input type="text" maxlength="14" value="${existing[i] || `ผู้เล่น ${i + 1}`}" placeholder="ชื่อผู้เล่น ${i + 1}" />
      `;
      multiNamesList.appendChild(row);
    }
  }

  localTilePresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      localTiles = Number(btn.dataset.tiles);
      localTilePresets.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  onlineMaxPresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      onlineMaxPlayers = Number(btn.dataset.max) || 6;
      onlineMaxPresets.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  onlineTilePresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      onlineTiles = Number(btn.dataset.tiles);
      onlineTilePresets.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  countTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      soundFX.playButtonClick();
      localPlayerCount = Number(tab.dataset.count);
      countTabs.forEach((t) => t.classList.toggle('active', t === tab));
      renderLocalNameInputs();
    });
  });

  function showOnlineHubStep(which) {
    onlineHubChooser.classList.toggle('hidden', which !== 'chooser');
    localMultiView.classList.toggle('hidden', which !== 'local');
    remoteOnlineView.classList.toggle('hidden', which !== 'remote');
  }

  document.getElementById('btn-open-online-hub').addEventListener('click', () => {
    soundFX.playButtonClick();
    showOnlineHubStep('chooser');
    onlineHubModal.classList.remove('hidden');
  });

  const closeOnlineHub = () => {
    onlineManager.close();
    onlineHubModal.classList.add('hidden');
  };
  document.getElementById('btn-close-online-hub').addEventListener('click', closeOnlineHub);
  document.getElementById('btn-online-leave').addEventListener('click', closeOnlineHub);

  document.getElementById('btn-choose-local').addEventListener('click', () => {
    soundFX.playButtonClick();
    renderLocalNameInputs();
    showOnlineHubStep('local');
  });

  document.getElementById('btn-choose-remote').addEventListener('click', () => {
    soundFX.playButtonClick();
    onlineEntryView.classList.remove('hidden');
    onlineLobbyView.classList.add('hidden');
    onlineStatusMsg.classList.add('hidden');
    showOnlineHubStep('remote');
  });

  document.getElementById('btn-back-from-local').addEventListener('click', () => {
    soundFX.playButtonClick();
    showOnlineHubStep('chooser');
  });

  document.getElementById('btn-back-from-remote').addEventListener('click', () => {
    soundFX.playButtonClick();
    onlineManager.close();
    showOnlineHubStep('chooser');
  });

  document.getElementById('btn-start-local').addEventListener('click', () => {
    const names = Array.from(multiNamesList.querySelectorAll('input')).map(
      (inp, idx) => inp.value.trim() || `ผู้เล่น ${idx + 1}`
    );
    enterSession({
      playerConfigs: names.map((n) => ({ name: n, isAI: false })),
      mode: 'local',
      tileCount: localTiles,
    });
  });

  document.getElementById('btn-online-create').addEventListener('click', () => {
    soundFX.playButtonClick();
    const myName = document.getElementById('online-player-name').value;
    onlineManager.createRoom(myName, onlineMaxPlayers, onlineTiles, {
      avatar: profileManager.data.avatar,
      charSkin: profileManager.data.equippedCharSkin,
    });
  });

  document.getElementById('btn-online-join').addEventListener('click', () => {
    soundFX.playButtonClick();
    const myName = document.getElementById('online-player-name').value;
    const code = document.getElementById('online-room-input').value;
    onlineManager.joinRoom(code, myName, {
      avatar: profileManager.data.avatar,
      charSkin: profileManager.data.equippedCharSkin,
    });
  });

  document.getElementById('btn-copy-code').addEventListener('click', () => {
    navigator.clipboard?.writeText(onlineRoomCode.textContent).catch(() => {});
    soundFX.playGood();
    document.getElementById('btn-copy-code').textContent = '✓ คัดลอกแล้ว';
    setTimeout(() => {
      document.getElementById('btn-copy-code').textContent = '📋 คัดลอก';
    }, 1500);
  });

  btnOnlineStart.addEventListener('click', () => {
    soundFX.playStartGame();
    youtubePlayer.startOnUserGesture();
    document.body.classList.remove('in-menu');
    startScreen.classList.add('hidden');
    onlineHubModal.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.remove('hidden'));
    syncPauseButtonForMode(true);
    gameScene.setMenuMode(false);
    gameScene.handleResize();
    controller.startOnlineAsHost(onlineManager.seats, onlineTiles);
    launchPendingArenaVideoIfSet();
  });

  // ==================== 3D CHARACTER CUSTOMIZER (+ DRESS-UP + LIVE FACE PAINTER!) ====================
  let avatarPreview = null;
  let activeCustTab = 'model';
  let isFaceZoomed = false;

  // --- Interactive 2D Face Painter State ---
  const faceCanvas = document.getElementById('face-paint-canvas');
  const faceCtx = faceCanvas ? faceCanvas.getContext('2d') : null;
  const faceStage = document.getElementById('face-canvas-stage');
  const faceGuideOverlay = document.getElementById('face-guide-overlay');
  const btnCustZoomFace = document.getElementById('btn-cust-zoom-face');
  const btnFaceModePreset = document.getElementById('btn-face-mode-preset');
  const btnFaceModeDraw = document.getElementById('btn-face-mode-draw');
  const facePresetPanel = document.getElementById('face-preset-panel');
  const facePainterPanel = document.getElementById('face-painter-panel');

  const painter = {
    tool: 'brush', // 'brush' | 'eraser'
    color: '#1e1410',
    size: 8,
    mirror: true,
    showGuide: true,
    drawing: false,
    lastX: 0,
    lastY: 0,
    undoStack: [],
    loadedFromProfile: false,
  };

  function syncFaceStageBackdrop() {
    if (!faceStage) return;
    const av = profileManager.data.avatar;
    const isMecha = av.bodyStyle === 'mecha';
    const isGolden = profileManager.data.equippedCharSkin === 'char_golden';
    faceStage.style.background = isMecha ? '#0f172a' : isGolden ? '#fde047' : av.skinTone || '#ffe2c2';
  }

  function exportCompactFaceDataUrl() {
    if (!faceCanvas) return '';
    // Export crisp 192x192 PNG (typically 3-9 KB, instant over MQTT online sync!)
    const tmp = document.createElement('canvas');
    tmp.width = 192;
    tmp.height = 192;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(faceCanvas, 0, 0, 192, 192);
    let url = tmp.toDataURL('image/png');
    if (url.length > 26000) {
      tmp.width = 128;
      tmp.height = 128;
      tctx.clearRect(0, 0, 128, 128);
      tctx.drawImage(faceCanvas, 0, 0, 128, 128);
      url = tmp.toDataURL('image/png');
    }
    return url;
  }

  function pushFaceUndoSnapshot() {
    if (!faceCtx || !faceCanvas) return;
    try {
      painter.undoStack.push(faceCtx.getImageData(0, 0, faceCanvas.width, faceCanvas.height));
      if (painter.undoStack.length > 25) painter.undoStack.shift();
    } catch {}
  }

  function persistDrawnFaceToProfile(activateCustom = true) {
    const dataUrl = exportCompactFaceDataUrl();
    const patch = { customFaceData: dataUrl };
    if (activateCustom) patch.useCustomFace = true;
    profileManager.updateAvatar(patch);
    if (activateCustom) {
      updateFaceModeUI();
    }
    avatarPreview?.refreshLiveFaceTexture();
  }

  function drawFaceTemplate(tplId) {
    if (!faceCtx || !faceCanvas) return;
    pushFaceUndoSnapshot();
    const c = faceCtx;
    c.clearRect(0, 0, 256, 256);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    const drawCheeks = (color = 'rgba(255, 107, 157, 0.55)') => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(66, 148, 22, 13, 0, 0, Math.PI * 2);
      c.ellipse(190, 148, 22, 13, 0, 0, Math.PI * 2);
      c.fill();
    };

    if (tplId === 'cute') {
      drawCheeks();
      c.fillStyle = '#1e1410';
      c.beginPath();
      c.ellipse(88, 114, 16, 20, 0, 0, Math.PI * 2);
      c.ellipse(168, 114, 16, 20, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(82, 106, 6.5, 0, Math.PI * 2);
      c.arc(162, 106, 6.5, 0, Math.PI * 2);
      c.arc(93, 121, 3.2, 0, Math.PI * 2);
      c.arc(173, 121, 3.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1e1410';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(128, 154, 20, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    } else if (tplId === 'cat') {
      drawCheeks('rgba(255, 130, 170, 0.6)');
      c.strokeStyle = '#1e1410';
      c.fillStyle = '#1e1410';
      c.lineWidth = 6.5;
      // Happy arched cat eyes
      c.beginPath();
      c.arc(88, 116, 17, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
      c.beginPath();
      c.arc(168, 116, 17, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
      // Tiny triangle nose + ':3' cat mouth
      c.fillStyle = '#ff6b9d';
      c.beginPath();
      c.moveTo(122, 140);
      c.lineTo(134, 140);
      c.lineTo(128, 148);
      c.closePath();
      c.fill();
      c.lineWidth = 5.5;
      c.beginPath();
      c.arc(116, 158, 12, 0.1 * Math.PI, 0.9 * Math.PI);
      c.arc(140, 158, 12, 0.1 * Math.PI, 0.9 * Math.PI);
      c.stroke();
      // Whiskers
      c.lineWidth = 4;
      [[42, 138, 70, 142], [40, 156, 68, 154], [214, 138, 186, 142], [216, 156, 188, 154]].forEach(([x1, y1, x2, y2]) => {
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      });
    } else if (tplId === 'sparkle') {
      drawCheeks();
      // Big anime starry eyes!
      [88, 168].forEach((ex) => {
        c.fillStyle = '#2563eb';
        c.beginPath();
        c.ellipse(ex, 114, 20, 24, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#1e1b4b';
        c.beginPath();
        c.ellipse(ex, 110, 14, 15, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(ex - 7, 102, 7.5, 0, Math.PI * 2);
        c.arc(ex + 7, 122, 4, 0, Math.PI * 2);
        c.fill();
      });
      // Sparkle star on cheek
      c.fillStyle = '#facc15';
      c.beginPath();
      c.arc(198, 134, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f43f5e';
      c.beginPath();
      c.arc(128, 160, 14, 0, Math.PI);
      c.fill();
    } else if (tplId === 'cool') {
      c.strokeStyle = '#1e1410';
      c.fillStyle = '#1e1410';
      // Bold eyebrows
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(64, 86);
      c.lineTo(108, 94);
      c.moveTo(192, 86);
      c.lineTo(148, 94);
      c.stroke();
      // Sharp determined eyes
      c.beginPath();
      c.ellipse(88, 114, 16, 12, 0, 0, Math.PI * 2);
      c.ellipse(168, 114, 16, 12, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#38bdf8';
      c.beginPath();
      c.arc(88, 114, 5.5, 0, Math.PI * 2);
      c.arc(168, 114, 5.5, 0, Math.PI * 2);
      c.fill();
      // Confident smirk
      c.lineWidth = 6.5;
      c.beginPath();
      c.moveTo(104, 162);
      c.quadraticCurveTo(132, 174, 158, 150);
      c.stroke();
    }

    const wasCustom = profileManager.data.avatar.useCustomFace;
    persistDrawnFaceToProfile(true);
    if (!wasCustom) refreshCustomizerPreview();
  }

  function loadSavedFaceIntoCanvas() {
    if (!faceCtx || !faceCanvas) return;
    const saved = profileManager.data.avatar.customFaceData;
    faceCtx.clearRect(0, 0, 256, 256);
    if (saved && saved.startsWith('data:image/')) {
      const img = new Image();
      img.onload = () => {
        faceCtx.clearRect(0, 0, 256, 256);
        faceCtx.drawImage(img, 0, 0, 256, 256);
        avatarPreview?.refreshLiveFaceTexture();
      };
      img.src = saved;
    } else if (!painter.loadedFromProfile) {
      // Pre-populate a friendly subtle starter sketch ONLY when entering Draw mode with an empty canvas
      painter.loadedFromProfile = true;
    }
  }

  function setupFacePainterEvents() {
    if (!faceCanvas || !faceCtx) return;

    const getCanvasPos = (e) => {
      const rect = faceCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * faceCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * faceCanvas.height,
      };
    };

    const strokeSegment = (x0, y0, x1, y1) => {
      faceCtx.save();
      faceCtx.lineCap = 'round';
      faceCtx.lineJoin = 'round';
      faceCtx.lineWidth = painter.size;
      if (painter.tool === 'eraser') {
        faceCtx.globalCompositeOperation = 'destination-out';
        faceCtx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        faceCtx.globalCompositeOperation = 'source-over';
        faceCtx.strokeStyle = painter.color;
      }

      const drawOne = (ax, ay, bx, by) => {
        faceCtx.beginPath();
        faceCtx.moveTo(ax, ay);
        faceCtx.lineTo(bx, by);
        faceCtx.stroke();
      };

      drawOne(x0, y0, x1, y1);
      if (painter.mirror) {
        drawOne(256 - x0, y0, 256 - x1, y1);
      }
      faceCtx.restore();
    };

    faceCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pushFaceUndoSnapshot();
      painter.drawing = true;
      const pt = getCanvasPos(e);
      painter.lastX = pt.x;
      painter.lastY = pt.y;
      faceCanvas.setPointerCapture?.(e.pointerId);

      // Ensure 3D preview is in live custom-face mode on first brush stroke!
      if (!profileManager.data.avatar.useCustomFace) {
        profileManager.updateAvatar({ useCustomFace: true });
        updateFaceModeUI();
        refreshCustomizerPreview();
      }

      strokeSegment(pt.x, pt.y, pt.x + 0.1, pt.y + 0.1);
      avatarPreview?.refreshLiveFaceTexture();
    });

    faceCanvas.addEventListener('pointermove', (e) => {
      if (!painter.drawing) return;
      e.preventDefault();
      const pt = getCanvasPos(e);
      strokeSegment(painter.lastX, painter.lastY, pt.x, pt.y);
      painter.lastX = pt.x;
      painter.lastY = pt.y;
      avatarPreview?.refreshLiveFaceTexture();
    });

    const endStroke = () => {
      if (!painter.drawing) return;
      painter.drawing = false;
      persistDrawnFaceToProfile(true);
    };
    faceCanvas.addEventListener('pointerup', endStroke);
    faceCanvas.addEventListener('pointercancel', endStroke);
    faceCanvas.addEventListener('lostpointercapture', endStroke);

    // Painter toolbar buttons
    const btnBrush = document.getElementById('btn-paint-brush');
    const btnEraser = document.getElementById('btn-paint-eraser');
    const btnMirror = document.getElementById('btn-paint-mirror');
    const btnGuide = document.getElementById('btn-paint-guide');

    btnBrush?.addEventListener('click', () => {
      soundFX.playButtonClick();
      painter.tool = 'brush';
      btnBrush.classList.add('active');
      btnEraser?.classList.remove('active');
    });
    btnEraser?.addEventListener('click', () => {
      soundFX.playButtonClick();
      painter.tool = 'eraser';
      btnEraser.classList.add('active');
      btnBrush?.classList.remove('active');
    });
    btnMirror?.addEventListener('click', () => {
      soundFX.playButtonClick();
      painter.mirror = !painter.mirror;
      btnMirror.classList.toggle('active', painter.mirror);
    });
    btnGuide?.addEventListener('click', () => {
      soundFX.playButtonClick();
      painter.showGuide = !painter.showGuide;
      btnGuide.classList.toggle('active', painter.showGuide);
      faceGuideOverlay?.classList.toggle('hidden', !painter.showGuide);
    });
    document.getElementById('btn-paint-undo')?.addEventListener('click', () => {
      soundFX.playButtonClick();
      const prev = painter.undoStack.pop();
      if (prev) {
        faceCtx.putImageData(prev, 0, 0);
        persistDrawnFaceToProfile(profileManager.data.avatar.useCustomFace);
      }
    });
    document.getElementById('btn-paint-clear')?.addEventListener('click', () => {
      soundFX.playButtonClick();
      pushFaceUndoSnapshot();
      faceCtx.clearRect(0, 0, 256, 256);
      persistDrawnFaceToProfile(profileManager.data.avatar.useCustomFace);
    });

    document.querySelectorAll('#paint-size-row .painter-size-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.playButtonClick();
        painter.size = Number(btn.dataset.size) || 8;
        document.querySelectorAll('#paint-size-row .painter-size-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    const colorInput = document.getElementById('face-custom-color');
    document.querySelectorAll('#paint-color-row .paint-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.playButtonClick();
        painter.color = btn.dataset.color;
        painter.tool = 'brush';
        btnBrush?.classList.add('active');
        btnEraser?.classList.remove('active');
        if (colorInput) colorInput.value = painter.color;
        document.querySelectorAll('#paint-color-row .paint-swatch').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    colorInput?.addEventListener('input', () => {
      painter.color = colorInput.value;
      painter.tool = 'brush';
      btnBrush?.classList.add('active');
      btnEraser?.classList.remove('active');
      document.querySelectorAll('#paint-color-row .paint-swatch').forEach((b) => b.classList.remove('active'));
    });

    document.querySelectorAll('#paint-template-row .painter-tpl-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundFX.playGood();
        drawFaceTemplate(btn.dataset.tpl);
      });
    });
  }
  setupFacePainterEvents();

  function updateFaceModeUI() {
    const isCustom = Boolean(profileManager.data.avatar.useCustomFace);
    btnFaceModePreset?.classList.toggle('active', !isCustom);
    btnFaceModeDraw?.classList.toggle('active', isCustom);
    facePresetPanel?.classList.toggle('hidden', isCustom);
    facePainterPanel?.classList.toggle('hidden', !isCustom);
    syncFaceStageBackdrop();
  }

  btnFaceModePreset?.addEventListener('click', () => {
    soundFX.playButtonClick();
    profileManager.updateAvatar({ useCustomFace: false });
    updateFaceModeUI();
    refreshCustomizerPreview();
  });

  btnFaceModeDraw?.addEventListener('click', () => {
    soundFX.playButtonClick();
    profileManager.updateAvatar({ useCustomFace: true });
    // If canvas is totally blank and no saved custom face yet, stamp cute starter so user immediately sees it on 3D!
    if (!profileManager.data.avatar.customFaceData && faceCtx) {
      drawFaceTemplate('cute');
    }
    updateFaceModeUI();
    setFaceZoom(true);
    refreshCustomizerPreview();
  });

  function setFaceZoom(enabled) {
    isFaceZoomed = Boolean(enabled);
    avatarPreview?.setFaceFocus(isFaceZoomed);
    if (btnCustZoomFace) {
      btnCustZoomFace.classList.toggle('active', isFaceZoomed);
      btnCustZoomFace.textContent = isFaceZoomed ? '🧍 ดูเต็มตัว' : '🔍 ซูมดูหน้า';
    }
  }

  btnCustZoomFace?.addEventListener('click', () => {
    soundFX.playButtonClick();
    setFaceZoom(!isFaceZoomed);
  });

  document.getElementById('btn-cust-randomize')?.addEventListener('click', () => {
    soundFX.playGood();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    profileManager.updateAvatar({
      bodyStyle: pick(BODY_STYLES).id,
      skinTone: pick(SKIN_TONES).hex,
      hairColor: pick(HAIR_COLORS).hex,
      outfitColor: pick(OUTFIT_COLORS).hex,
      accentColor: pick(ACCENT_COLORS).hex,
      outfitStyle: pick(OUTFIT_STYLES).id,
      hairStyle: pick(HAIR_STYLES).id,
      faceAccessory: pick(FACE_ACCESSORIES).id,
      backAccessory: pick(BACK_ACCESSORIES).id,
      faceStyle: pick(FACE_STYLES).id,
      cheekStyle: pick(CHEEK_STYLES).id,
    });
    renderCustomizerControls();
    refreshCustomizerPreview();
  });

  function switchCustomizerTab(tabName) {
    activeCustTab = tabName;
    document.querySelectorAll('#cust-tabs .cust-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    ['model', 'outfit', 'face', 'skins'].forEach((t) => {
      document.getElementById(`cust-panel-${t}`)?.classList.toggle('hidden', t !== tabName);
    });
    if (tabName === 'face') {
      updateFaceModeUI();
      setFaceZoom(true);
    } else if (isFaceZoomed) {
      setFaceZoom(false);
    }
  }

  document.querySelectorAll('#cust-tabs .cust-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      soundFX.playButtonClick();
      switchCustomizerTab(btn.dataset.tab);
    });
  });

  function refreshCustomizerPreview() {
    syncFaceStageBackdrop();
    avatarPreview?.setConfig(
      profileManager.data.avatar,
      profileManager.data.equippedCharSkin,
      profileManager.getDiceSkinDef(),
      faceCanvas
    );
  }

  function renderCustomizerControls() {
    const av = profileManager.data.avatar;
    const eqChar = profileManager.data.equippedCharSkin;
    const eqDice = profileManager.data.equippedDiceSkin;

    // 1. Owned Character Skins Wardrobe (Equip / Unequip!)
    const charWardrobe = document.getElementById('cust-owned-char-skins');
    if (charWardrobe) {
      const ownedChars = CHARACTER_SKINS.filter((s) => profileManager.isUnlocked(s.id));
      charWardrobe.innerHTML = ownedChars
        .map((skin) => {
          const isDefault = skin.id === 'char_default';
          const isEq = eqChar === skin.id;
          const label = isDefault
            ? '🚫 ไม่ใส่สกิน'
            : `${skin.icon} ${skin.name}${isEq ? ' (กำลังใส่ • แตะถอด)' : ''}`;
          return `<button class="cust-pill skin-wardrobe-pill${isEq ? ' active' : ''}" data-char-skin="${skin.id}">${label}</button>`;
        })
        .join('');

      charWardrobe.querySelectorAll('button[data-char-skin]').forEach((b) => {
        b.onclick = () => {
          soundFX.playButtonClick();
          const chosen = b.dataset.charSkin;
          const nextId = chosen === eqChar && chosen !== 'char_default' ? 'char_default' : chosen;
          profileManager.buyOrEquip(nextId);
          renderCustomizerControls();
          refreshCustomizerPreview();
        };
      });
    }

    // 2. Owned Dice Skins Wardrobe (Equip / Unequip!)
    const diceWardrobe = document.getElementById('cust-owned-dice-skins');
    if (diceWardrobe) {
      const ownedDices = DICE_SKINS.filter((s) => profileManager.isUnlocked(s.id));
      diceWardrobe.innerHTML = ownedDices
        .map((skin) => {
          const isDefault = skin.id === 'dice_default';
          const isEq = eqDice === skin.id;
          const label = isDefault
            ? '🎲 งาช้างเริ่มต้น'
            : `${skin.icon} ${skin.name}${isEq ? ' (กำลังใส่ • แตะถอด)' : ''}`;
          return `<button class="cust-pill skin-wardrobe-pill${isEq ? ' active' : ''}" data-dice-skin="${skin.id}">${label}</button>`;
        })
        .join('');

      diceWardrobe.querySelectorAll('button[data-dice-skin]').forEach((b) => {
        b.onclick = () => {
          soundFX.playButtonClick();
          const chosen = b.dataset.diceSkin;
          const nextId = chosen === eqDice && chosen !== 'dice_default' ? 'dice_default' : chosen;
          profileManager.buyOrEquip(nextId);
          dice3D.applySkin(profileManager.getDiceSkinDef());
          renderCustomizerControls();
          refreshCustomizerPreview();
        };
      });
    }

    // Equipped summary badge under 3D preview
    const sumEl = document.getElementById('cust-equipped-summary');
    if (sumEl) {
      const charDef = CHARACTER_SKINS.find((s) => s.id === eqChar) || CHARACTER_SKINS[0];
      const diceDef = DICE_SKINS.find((s) => s.id === eqDice) || DICE_SKINS[0];
      const bodyDef = BODY_STYLES.find((b) => b.id === av.bodyStyle) || BODY_STYLES[0];
      sumEl.innerHTML = `
        <span class="eq-chip">${bodyDef.name}${av.useCustomFace ? ' • 🖌️ หน้าวาดเอง' : ''}</span>
        <span class="eq-chip">🧍 ${eqChar === 'char_default' ? 'สกินปกติ' : `${charDef.icon} ${charDef.name}`} • 🎲 ${diceDef.icon}</span>
      `;
    }

    const buildSwatches = (hostId, list, field) => {
      const host = document.getElementById(hostId);
      if (!host) return;
      host.innerHTML = list
        .map(
          (item) => `<button class="color-swatch-btn${av[field] === item.hex ? ' active' : ''}" style="background:${item.hex}" title="${item.name}" data-val="${item.hex}"></button>`
        )
        .join('');
      host.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          soundFX.playButtonClick();
          profileManager.updateAvatar({ [field]: b.dataset.val });
          renderCustomizerControls();
          refreshCustomizerPreview();
        };
      });
    };

    const buildPills = (hostId, list, field) => {
      const host = document.getElementById(hostId);
      if (!host) return;
      host.innerHTML = list
        .map((item) => `<button class="cust-pill${av[field] === item.id ? ' active' : ''}" data-val="${item.id}">${item.name}</button>`)
        .join('');
      host.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          soundFX.playButtonClick();
          profileManager.updateAvatar({ [field]: b.dataset.val });
          renderCustomizerControls();
          refreshCustomizerPreview();
        };
      });
    };

    // Tab 1: Model & Colors
    buildPills('cust-body-styles', BODY_STYLES, 'bodyStyle');
    buildSwatches('cust-skin-tones', SKIN_TONES, 'skinTone');
    buildSwatches('cust-hair-colors', HAIR_COLORS, 'hairColor');
    buildSwatches('cust-outfit-colors', OUTFIT_COLORS, 'outfitColor');
    buildSwatches('cust-accent-colors', ACCENT_COLORS, 'accentColor');

    // Tab 2: Outfits & Accessories
    buildPills('cust-outfit-styles', OUTFIT_STYLES, 'outfitStyle');
    buildPills('cust-hair-styles', HAIR_STYLES, 'hairStyle');
    buildPills('cust-face-accessories', FACE_ACCESSORIES, 'faceAccessory');
    buildPills('cust-back-accessories', BACK_ACCESSORIES, 'backAccessory');

    // Tab 3: Face Presets & Painter
    buildPills('cust-face-styles', FACE_STYLES, 'faceStyle');
    buildPills('cust-cheek-styles', CHEEK_STYLES, 'cheekStyle');
    updateFaceModeUI();
  }

  function openCustomizerModal() {
    customizerModal.classList.remove('hidden');
    loadSavedFaceIntoCanvas();
    renderCustomizerControls();
    if (!avatarPreview) {
      avatarPreview = new AvatarPreview3D(document.getElementById('avatar-preview-host'));
    }
    switchCustomizerTab(activeCustTab);
    refreshCustomizerPreview();
    avatarPreview.start();
  }

  document.getElementById('btn-open-customizer').addEventListener('click', () => {
    soundFX.playButtonClick();
    openCustomizerModal();
  });

  const closeCustomizer = () => {
    soundFX.playButtonClick();
    avatarPreview?.stop();
    customizerModal.classList.add('hidden');
  };
  document.getElementById('btn-close-customizer').addEventListener('click', closeCustomizer);
  document.getElementById('btn-done-customizer').addEventListener('click', closeCustomizer);
  document.getElementById('btn-customizer-to-shop')?.addEventListener('click', () => {
    soundFX.playButtonClick();
    avatarPreview?.stop();
    customizerModal.classList.add('hidden');
    shopModal.classList.remove('hidden');
    previewedSkinId = profileManager.data.equippedCharSkin || 'char_default';
    renderSkinShop();
    shopPreview?.start();
  });

  // ==================== SKIN SHOP (11 UNLOCKABLE SKINS + LIVE 3D MODEL PREVIEW) ====================
  let shopPreview = null;
  let previewedSkinId = profileManager.data.equippedCharSkin || 'char_default';

  const shopPreviewType = document.getElementById('shop-preview-type');
  const shopPreviewName = document.getElementById('shop-preview-name');
  const shopPreviewDesc = document.getElementById('shop-preview-desc');
  const shopPreviewPrice = document.getElementById('shop-preview-price');
  const btnShopPreviewAction = document.getElementById('btn-shop-preview-action');

  function updateShopPreviewModel(skinId) {
    const skin = ALL_SKINS.find((s) => s.id === skinId) || CHARACTER_SKINS[0];
    previewedSkinId = skin.id;

    if (!shopPreview) {
      shopPreview = new ShopPreview3D(document.getElementById('shop-preview-host'));
    }
    if (skin.type === 'character') {
      shopPreview.showCharacterSkin(profileManager.data.avatar, skin.id);
      if (shopPreviewType) shopPreviewType.textContent = '🧍 สกินตัวละคร 3D';
    } else {
      shopPreview.showDiceSkin(skin);
      if (shopPreviewType) shopPreviewType.textContent = '🎲 สกินลูกเต๋า 3D';
    }

    if (shopPreviewName) shopPreviewName.textContent = `${skin.icon} ${skin.name}`;
    if (shopPreviewDesc) shopPreviewDesc.textContent = skin.desc;

    const unlocked = profileManager.isUnlocked(skin.id);
    const isDefault = skin.id === 'char_default' || skin.id === 'dice_default';
    const equipped =
      skin.type === 'character'
        ? profileManager.data.equippedCharSkin === skin.id
        : profileManager.data.equippedDiceSkin === skin.id;
    const canAfford = profileManager.data.points >= skin.cost;

    if (shopPreviewPrice) {
      shopPreviewPrice.textContent = equipped
        ? '✓ กำลังสวมใส่'
        : unlocked
          ? '✓ ซื้อแล้ว (อยู่ในตู้แต่งตัว)'
          : `💰 ${skin.cost} แต้ม`;
    }
    if (btnShopPreviewAction) {
      btnShopPreviewAction.textContent = equipped
        ? isDefault
          ? '✓ ค่าเริ่มต้น'
          : 'ถอดสกินออก'
        : unlocked
          ? 'สวมใส่เลย'
          : `🔓 ซื้อปลดล็อก (${skin.cost} แต้ม)`;
      btnShopPreviewAction.className = equipped
        ? 'secondary-btn'
        : unlocked || canAfford
          ? 'primary-btn'
          : 'secondary-btn';
      btnShopPreviewAction.disabled = equipped && isDefault;
      btnShopPreviewAction.onclick = () => handleShopBuyOrEquip(skin.id, btnShopPreviewAction);
    }

    // Highlight active preview card in the grid
    document.querySelectorAll('#shop-modal .skin-card').forEach((c) => {
      c.classList.toggle('previewing', c.dataset.skinCard === skin.id);
    });
  }

  function handleShopBuyOrEquip(skinId, feedbackBtn = null) {
    const skin = ALL_SKINS.find((s) => s.id === skinId);
    const isEquipped =
      skin &&
      ((skin.type === 'character' && profileManager.data.equippedCharSkin === skin.id) ||
        (skin.type === 'dice' && profileManager.data.equippedDiceSkin === skin.id));
    const isDefault = skinId === 'char_default' || skinId === 'dice_default';

    // If clicking an already-equipped non-default skin -> UNEQUIP back to default!
    const targetId = isEquipped && !isDefault ? (skin.type === 'character' ? 'char_default' : 'dice_default') : skinId;
    const res = profileManager.buyOrEquip(targetId);
    if (res.ok) {
      soundFX.playCure();
      dice3D.applySkin(profileManager.getDiceSkinDef());
      renderSkinShop();
    } else {
      soundFX.playError();
      if (feedbackBtn) {
        const orig = feedbackBtn.textContent;
        feedbackBtn.textContent = res.msg;
        setTimeout(() => {
          if (feedbackBtn.textContent === res.msg) feedbackBtn.textContent = orig;
        }, 1400);
      }
    }
  }

  function renderSkinShop() {
    refreshPointsUI();
    const renderGrid = (hostId, list, equippedId) => {
      const host = document.getElementById(hostId);
      host.innerHTML = list
        .map((skin) => {
          const unlocked = profileManager.isUnlocked(skin.id);
          const isDefault = skin.id === 'char_default' || skin.id === 'dice_default';
          const equipped = equippedId === skin.id;
          const canAfford = profileManager.data.points >= skin.cost;
          const isPrev = previewedSkinId === skin.id;
          const btnLabel = equipped
            ? isDefault
              ? '✓ ค่าเริ่มต้น'
              : 'ถอดออก'
            : unlocked
              ? 'สวมใส่'
              : `🔓 ${skin.cost} แต้ม`;
          const btnClass = equipped ? 'secondary-btn' : unlocked || canAfford ? 'primary-btn' : 'secondary-btn';
          return `
            <div class="skin-card${equipped ? ' equipped' : ''}${isPrev ? ' previewing' : ''}" data-skin-card="${skin.id}">
              <div>
                <div class="skin-card-top">
                  <span class="skin-icon">${skin.icon}</span>
                  <span class="skin-preview-tag">👁️ ดู 3D</span>
                </div>
                <div class="skin-name">${skin.name}</div>
                <div class="skin-desc">${skin.desc}</div>
              </div>
              <button class="${btnClass} full-width" data-skin="${skin.id}" ${equipped && isDefault ? 'disabled' : ''}>${btnLabel}</button>
            </div>`;
        })
        .join('');

      // Tapping anywhere on the card switches the Live 3D Model Preview immediately!
      host.querySelectorAll('.skin-card[data-skin-card]').forEach((cardEl) => {
        cardEl.addEventListener('click', (e) => {
          if (e.target.closest('button[data-skin]')) return;
          soundFX.playButtonClick();
          updateShopPreviewModel(cardEl.dataset.skinCard);
        });
      });

      host.querySelectorAll('button[data-skin]').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          updateShopPreviewModel(btn.dataset.skin);
          handleShopBuyOrEquip(btn.dataset.skin, btn);
        };
      });
    };

    renderGrid('shop-char-grid', CHARACTER_SKINS, profileManager.data.equippedCharSkin);
    renderGrid('shop-dice-grid', DICE_SKINS, profileManager.data.equippedDiceSkin);
    updateShopPreviewModel(previewedSkinId);
  }

  document.getElementById('btn-open-shop').addEventListener('click', () => {
    soundFX.playButtonClick();
    shopModal.classList.remove('hidden');
    previewedSkinId = profileManager.data.equippedCharSkin || 'char_default';
    renderSkinShop();
    shopPreview?.start();
  });

  const closeShop = () => {
    soundFX.playButtonClick();
    shopPreview?.stop();
    shopModal.classList.add('hidden');
  };
  document.getElementById('btn-close-shop').addEventListener('click', closeShop);
  shopModal.addEventListener('click', (e) => {
    if (e.target === shopModal) closeShop();
  });
  document.getElementById('btn-shop-to-customizer')?.addEventListener('click', () => {
    soundFX.playButtonClick();
    shopPreview?.stop();
    shopModal.classList.add('hidden');
    openCustomizerModal();
  });

  // ==================== INTERACTIVE TRY-IT-YOURSELF TUTORIAL ====================
  document.getElementById('btn-open-tutorial').addEventListener('click', () => {
    soundFX.playStartGame();
    youtubePlayer.startOnUserGesture();
    document.body.classList.remove('in-menu');
    startScreen.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.remove('hidden'));
    syncPauseButtonForMode(false);
    gameScene.setMenuMode(false);
    gameScene.handleResize();
    controller.startInteractiveTutorial();
    launchPendingArenaVideoIfSet();
  });

  document.getElementById('btn-exit-tutorial').addEventListener('click', () => {
    soundFX.playButtonClick();
    showStartScreen();
  });

  // ==================== PAUSE MENU & YOUTUBE MEDIA CONTROLS ====================
  const pauseModal = document.getElementById('pause-modal');
  const openPause = () => {
    soundFX.playButtonClick();
    pauseModal.classList.remove('hidden');
  };
  const closePause = () => {
    soundFX.playButtonClick();
    pauseModal.classList.add('hidden');
  };

  document.getElementById('btn-pause').addEventListener('click', openPause);
  document.getElementById('btn-close-pause').addEventListener('click', closePause);
  document.getElementById('btn-resume-game').addEventListener('click', closePause);
  pauseModal.addEventListener('click', (e) => {
    if (e.target === pauseModal) closePause();
  });

  // Music volume slider & mute toggle (Synced between Start Screen & Pause Menu!)
  const btnMusic = document.getElementById('btn-music');
  const musicVolSlider = document.getElementById('music-volume-slider');
  const musicVolVal = document.getElementById('music-volume-val');
  const startBtnMusic = document.getElementById('start-btn-music');
  const startMusicSlider = document.getElementById('start-music-slider');
  const startMusicVal = document.getElementById('start-music-val');

  function syncMusicUI(vol, isPlaying) {
    musicVolSlider.value = vol;
    musicVolVal.textContent = `${vol}%`;
    startMusicSlider.value = vol;
    startMusicVal.textContent = `${vol}%`;

    btnMusic.innerHTML = isPlaying ? '<span id="music-icon">🎵</span> เพลงเปิด' : '<span id="music-icon">🔇</span> เพลงปิด';
    btnMusic.classList.toggle('active', isPlaying);
    startBtnMusic.textContent = isPlaying ? '🎵' : '🔇';
    startBtnMusic.classList.toggle('active', isPlaying);
  }

  function applyMusicVolume(val) {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    if (youtubePlayer.bgmMuted && clamped > 0) youtubePlayer.toggleMute();
    youtubePlayer.setVolume(clamped);
    syncMusicUI(clamped, !youtubePlayer.bgmMuted && clamped > 0);
  }

  const handleToggleMusic = () => {
    const playing = youtubePlayer.toggleMute();
    syncMusicUI(youtubePlayer.bgmVolume, playing);
  };

  btnMusic.addEventListener('click', handleToggleMusic);
  startBtnMusic.addEventListener('click', handleToggleMusic);
  musicVolSlider.addEventListener('input', () => applyMusicVolume(Number(musicVolSlider.value)));
  startMusicSlider.addEventListener('input', () => applyMusicVolume(Number(startMusicSlider.value)));
  document.getElementById('start-music-down').addEventListener('click', () => applyMusicVolume(youtubePlayer.bgmVolume - 10));
  document.getElementById('start-music-up').addEventListener('click', () => applyMusicVolume(youtubePlayer.bgmVolume + 10));

  // SFX volume slider & mute toggle (Synced between Start Screen & Pause Menu!)
  const btnSound = document.getElementById('btn-sound');
  const sfxVolSlider = document.getElementById('sfx-volume-slider');
  const sfxVolVal = document.getElementById('sfx-volume-val');
  const startBtnSfx = document.getElementById('start-btn-sfx');
  const startSfxSlider = document.getElementById('start-sfx-slider');
  const startSfxVal = document.getElementById('start-sfx-val');

  function syncSfxUI(pct, isOn) {
    sfxVolSlider.value = pct;
    sfxVolVal.textContent = `${pct}%`;
    startSfxSlider.value = pct;
    startSfxVal.textContent = `${pct}%`;

    btnSound.innerHTML = isOn ? '<span id="sound-icon">🔊</span> เสียงเกม' : '<span id="sound-icon">🔇</span> ปิดเสียง';
    startBtnSfx.textContent = isOn ? '🔊' : '🔇';
    startBtnSfx.classList.toggle('active', isOn);
  }

  function applySfxVolume(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (soundFX.muted && clamped > 0) soundFX.toggleMute();
    soundFX.setVolume(clamped / 100);
    syncSfxUI(clamped, !soundFX.muted && clamped > 0);
    if (clamped > 0) soundFX.playButtonClick();
  }

  const handleToggleSfx = () => {
    const muted = soundFX.toggleMute();
    syncSfxUI(Math.round(soundFX.volume * 100), !muted);
    if (!muted) soundFX.playButtonClick();
  };

  btnSound.addEventListener('click', handleToggleSfx);
  startBtnSfx.addEventListener('click', handleToggleSfx);
  sfxVolSlider.addEventListener('input', () => applySfxVolume(Number(sfxVolSlider.value)));
  startSfxSlider.addEventListener('input', () => applySfxVolume(Number(startSfxSlider.value)));
  document.getElementById('start-sfx-down').addEventListener('click', () => applySfxVolume(Math.round(soundFX.volume * 100) - 10));
  document.getElementById('start-sfx-up').addEventListener('click', () => applySfxVolume(Math.round(soundFX.volume * 100) + 10));

  // Change YouTube BGM Link (synced between Start Screen Settings & Pause Menu!)
  const ytBgmInput = document.getElementById('yt-bgm-input');
  const startYtBgmInput = document.getElementById('start-yt-bgm-input');
  const startBgmFeedback = document.getElementById('start-bgm-feedback');

  function applyBgmLinkFrom(rawUrl, fromStartScreen = false) {
    const res = youtubePlayer.changeBGMUrl(rawUrl);
    if (res.ok) {
      soundFX.playGood();
      if (ytBgmInput) ytBgmInput.value = rawUrl;
      if (startYtBgmInput) startYtBgmInput.value = rawUrl;
      syncMusicUI(youtubePlayer.bgmVolume, true);
      if (fromStartScreen && startBgmFeedback) {
        startBgmFeedback.textContent = '✓ เปลี่ยนเพลงพื้นหลัง YouTube เรียบร้อยแล้ว กำลังเล่น!';
        startBgmFeedback.className = 'settings-feedback ok';
      } else {
        controller.showCenterAlert('🎶 เปลี่ยนเพลง YouTube เรียบร้อย!', 'กำลังเล่นเพลงจากลิงก์ที่คุณเลือก', true, 2200);
      }
    } else {
      soundFX.playError();
      if (fromStartScreen && startBgmFeedback) {
        startBgmFeedback.textContent = `⚠️ ${res.msg}`;
        startBgmFeedback.className = 'settings-feedback err';
      } else {
        controller.showCenterAlert('ลิงก์เพลงไม่ถูกต้อง', res.msg, false, 2000);
      }
    }
  }

  document.getElementById('btn-apply-bgm').addEventListener('click', () => {
    applyBgmLinkFrom(ytBgmInput.value, false);
  });
  document.getElementById('btn-start-apply-bgm')?.addEventListener('click', () => {
    applyBgmLinkFrom(startYtBgmInput.value, true);
  });

  // Optional Board Arena YouTube Cinema Video (can be queued on Start Screen to auto-start on board, OR opened via Pause menu!)
  const ytArenaInput = document.getElementById('yt-arena-input');
  const startYtArenaInput = document.getElementById('start-yt-arena-input');
  const startVideoFeedback = document.getElementById('start-video-feedback');
  const btnStartSettings = document.getElementById('btn-start-settings');
  const startSettingsModal = document.getElementById('start-settings-modal');

  const arenaVideoPanel = document.getElementById('arena-video-panel');
  const arenaVideoHeader = document.getElementById('arena-video-header');
  const arenaVideoIframe = document.getElementById('arena-video-iframe');
  const arenaVideoFrameWrap = document.getElementById('arena-video-frame-wrap');
  const arenaVideoResizeHandle = document.getElementById('arena-video-resize-handle');

  let pendingArenaEmbedUrl = null;

  function syncStartSettingsBadge() {
    if (!btnStartSettings) return;
    const hasVid = Boolean(pendingArenaEmbedUrl);
    btnStartSettings.classList.toggle('has-video', hasVid);
    btnStartSettings.textContent = hasVid ? '⚙️ ตั้งค่า ✓' : '⚙️ ตั้งค่า';
  }

  function openStartSettings() {
    soundFX.playButtonClick();
    if (startYtBgmInput && ytBgmInput) startYtBgmInput.value = ytBgmInput.value;
    if (startYtArenaInput && ytArenaInput && ytArenaInput.value) startYtArenaInput.value = ytArenaInput.value;
    if (startBgmFeedback) startBgmFeedback.className = 'settings-feedback hidden';
    startSettingsModal?.classList.remove('hidden');
  }

  function closeStartSettings() {
    soundFX.playButtonClick();
    startSettingsModal?.classList.add('hidden');
  }

  btnStartSettings?.addEventListener('click', openStartSettings);
  document.getElementById('btn-close-start-settings')?.addEventListener('click', closeStartSettings);
  document.getElementById('btn-done-start-settings')?.addEventListener('click', closeStartSettings);
  startSettingsModal?.addEventListener('click', (e) => {
    if (e.target === startSettingsModal) closeStartSettings();
  });

  document.getElementById('btn-start-save-video')?.addEventListener('click', () => {
    const raw = startYtArenaInput?.value?.trim() || '';
    const embedUrl = youtubePlayer.buildArenaEmbedUrl(raw);
    if (!embedUrl) {
      soundFX.playError();
      if (startVideoFeedback) {
        startVideoFeedback.textContent = '⚠️ ลิงก์คลิปไม่ถูกต้อง กรุณาวางลิงก์ YouTube เช่น https://youtu.be/...';
        startVideoFeedback.className = 'settings-feedback err';
      }
      return;
    }
    soundFX.playGood();
    pendingArenaEmbedUrl = embedUrl;
    if (ytArenaInput) ytArenaInput.value = raw;
    if (startVideoFeedback) {
      startVideoFeedback.textContent = '✓ บันทึกคลิปเรียบร้อย! คลิปจะเปิดเล่นอัตโนมัติทันทีเมื่อคุณเข้าสู่กระดาน';
      startVideoFeedback.className = 'settings-feedback ok';
    }
    syncStartSettingsBadge();
  });

  document.getElementById('btn-start-clear-video')?.addEventListener('click', () => {
    soundFX.playButtonClick();
    pendingArenaEmbedUrl = null;
    if (startYtArenaInput) startYtArenaInput.value = '';
    if (ytArenaInput) ytArenaInput.value = '';
    if (startVideoFeedback) {
      startVideoFeedback.textContent = 'ล้างคลิปแล้ว (ยังไม่ได้ตั้งค่าคลิปข้างสนาม)';
      startVideoFeedback.className = 'settings-feedback';
    }
    syncStartSettingsBadge();
  });

  function hideArenaVideoForMenu() {
    stopVidInteraction();
    arenaVideoIframe.src = '';
    arenaVideoPanel.classList.add('hidden');
    arenaVidInitialized = false;
  }

  function launchPendingArenaVideoIfSet() {
    if (!pendingArenaEmbedUrl) return;
    arenaVideoIframe.src = pendingArenaEmbedUrl;
    arenaVideoFrameWrap.classList.remove('hidden');
    document.getElementById('btn-min-arena-video').textContent = '▾';
    arenaVideoPanel.classList.remove('hidden', 'interacting');
    arenaVidWidth = window.innerWidth < 820 ? Math.min(250, Math.round(window.innerWidth * 0.68)) : 340;
    clampArenaVideoPosition(true);
  }

  let arenaVidWidth = window.innerWidth < 820 ? Math.min(250, Math.round(window.innerWidth * 0.68)) : 340;
  let arenaVidX = 12;
  let arenaVidY = Math.max(54, window.innerHeight - 280);
  let arenaVidInitialized = false;

  function applyArenaVideoTransform() {
    arenaVideoPanel.style.width = `${Math.round(arenaVidWidth)}px`;
    arenaVideoPanel.style.transform = `translate3d(${Math.round(arenaVidX)}px, ${Math.round(arenaVidY)}px, 0)`;
  }

  // Force Chrome Mobile WebGL+Iframe compositor to cleanly resync video surface after resize/move
  function resyncVideoSurface() {
    if (arenaVideoPanel.classList.contains('hidden')) return;
    arenaVideoIframe.style.visibility = 'hidden';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!arenaVideoPanel.classList.contains('interacting')) {
          arenaVideoIframe.style.visibility = '';
        }
      });
    });
  }

  function clampArenaVideoPosition(reinitDefault = false) {
    if (arenaVideoPanel.classList.contains('hidden')) return;
    const vw = window.visualViewport?.width || window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    const maxW = Math.max(170, Math.min(760, vw - 16));
    arenaVidWidth = Math.max(170, Math.min(maxW, arenaVidWidth));
    arenaVideoPanel.style.width = `${Math.round(arenaVidWidth)}px`;

    const estH = arenaVideoPanel.offsetHeight || Math.round((arenaVidWidth * 9) / 16 + 66);
    if (reinitDefault || !arenaVidInitialized) {
      arenaVidX = Math.max(8, Math.min(vw - arenaVidWidth - 8, 12));
      const bottomSafe = vw < 820 ? 115 : 24;
      arenaVidY = Math.max(52, vh - estH - bottomSafe);
      arenaVidInitialized = true;
    } else {
      arenaVidX = Math.max(6, Math.min(vw - arenaVidWidth - 6, arenaVidX));
      arenaVidY = Math.max(6, Math.min(vh - Math.min(estH, vh - 12) - 6, arenaVidY));
    }
    applyArenaVideoTransform();
  }

  function stepArenaVideoSize(deltaPx) {
    soundFX.playButtonClick();
    arenaVideoFrameWrap.classList.remove('hidden');
    document.getElementById('btn-min-arena-video').textContent = '▾';
    arenaVidWidth += deltaPx;
    clampArenaVideoPosition(false);
    resyncVideoSurface();
  }

  let vidDragState = null;
  let vidResizeState = null;

  function stopVidInteraction() {
    const wasActive = Boolean(vidDragState || vidResizeState || arenaVideoPanel.classList.contains('interacting'));
    vidDragState = null;
    vidResizeState = null;
    arenaVideoPanel.classList.remove('interacting');
    if (wasActive) {
      clampArenaVideoPosition(false);
      resyncVideoSurface();
    }
  }

  // Drag header to move video panel (hides iframe during drag so Chrome Android NEVER leaves ghost rectangle!)
  arenaVideoHeader.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    arenaVideoPanel.classList.add('interacting');
    vidDragState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: arenaVidX,
      origY: arenaVidY,
    };
    arenaVideoHeader.setPointerCapture?.(e.pointerId);
  });

  // Drag bottom-right footer handle to freely resize video panel
  arenaVideoResizeHandle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    arenaVideoPanel.classList.add('interacting');
    arenaVideoFrameWrap.classList.remove('hidden');
    document.getElementById('btn-min-arena-video').textContent = '▾';
    vidResizeState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      origWidth: arenaVidWidth,
    };
    arenaVideoResizeHandle.setPointerCapture?.(e.pointerId);
  });

  window.addEventListener('pointermove', (e) => {
    const vw = window.visualViewport?.width || window.innerWidth;
    const vh = window.visualViewport?.height || window.innerHeight;
    if (vidDragState && e.pointerId === vidDragState.pointerId) {
      const h = arenaVideoPanel.offsetHeight || 180;
      arenaVidX = Math.max(6, Math.min(vw - arenaVidWidth - 6, vidDragState.origX + (e.clientX - vidDragState.startX)));
      arenaVidY = Math.max(6, Math.min(vh - h - 6, vidDragState.origY + (e.clientY - vidDragState.startY)));
      applyArenaVideoTransform();
    } else if (vidResizeState && e.pointerId === vidResizeState.pointerId) {
      const dx = e.clientX - vidResizeState.startX;
      const maxAvailableW = Math.max(170, Math.min(760, vw - arenaVidX - 8));
      arenaVidWidth = Math.max(170, Math.min(maxAvailableW, vidResizeState.origWidth + dx));
      applyArenaVideoTransform();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if ((vidDragState && e.pointerId === vidDragState.pointerId) || (vidResizeState && e.pointerId === vidResizeState.pointerId)) {
      stopVidInteraction();
    }
  });
  window.addEventListener('pointercancel', stopVidInteraction);
  window.addEventListener('blur', stopVidInteraction);
  arenaVideoHeader.addEventListener('lostpointercapture', stopVidInteraction);
  arenaVideoResizeHandle.addEventListener('lostpointercapture', stopVidInteraction);
  window.addEventListener('resize', () => {
    clampArenaVideoPosition(false);
    resyncVideoSurface();
  });

  document.getElementById('btn-size-down-video').addEventListener('click', () => stepArenaVideoSize(-55));
  document.getElementById('btn-size-up-video').addEventListener('click', () => stepArenaVideoSize(55));

  document.getElementById('btn-apply-arena-video').addEventListener('click', () => {
    const embedUrl = youtubePlayer.buildArenaEmbedUrl(ytArenaInput.value);
    if (!embedUrl) {
      soundFX.playError();
      controller.showCenterAlert('ลิงก์คลิปไม่ถูกต้อง', 'กรุณาวางลิงก์ YouTube เช่น https://youtu.be/...', false, 2000);
      return;
    }
    soundFX.playGood();
    pendingArenaEmbedUrl = embedUrl;
    if (startYtArenaInput) startYtArenaInput.value = ytArenaInput.value;
    syncStartSettingsBadge();
    arenaVideoIframe.src = embedUrl;
    arenaVideoFrameWrap.classList.remove('hidden');
    document.getElementById('btn-min-arena-video').textContent = '▾';
    arenaVideoPanel.classList.remove('hidden', 'interacting');
    arenaVidWidth = window.innerWidth < 820 ? Math.min(250, Math.round(window.innerWidth * 0.68)) : 340;
    clampArenaVideoPosition(true);
    closePause();
    controller.showCenterAlert('📺 เปิดคลิป YouTube ข้างสนามแล้ว!', 'ลากหัวแถบเพื่อย้าย และลากปุ่ม ⤡ ปรับขนาด หรือกด −/+ ได้เลย', true, 2600);
  });

  const closeArenaVideo = () => {
    soundFX.playButtonClick();
    stopVidInteraction();
    pendingArenaEmbedUrl = null;
    if (startYtArenaInput) startYtArenaInput.value = '';
    if (ytArenaInput) ytArenaInput.value = '';
    if (startVideoFeedback) {
      startVideoFeedback.textContent = 'ยังไม่ได้ตั้งค่าคลิปข้างสนาม (ใส่ลิงก์ได้ทุกเมื่อ)';
      startVideoFeedback.className = 'settings-feedback';
    }
    syncStartSettingsBadge();
    arenaVideoIframe.src = '';
    arenaVideoPanel.classList.add('hidden');
    arenaVidInitialized = false;
  };
  document.getElementById('btn-clear-arena-video').addEventListener('click', closeArenaVideo);
  document.getElementById('btn-close-arena-video').addEventListener('click', closeArenaVideo);
  document.getElementById('btn-min-arena-video').addEventListener('click', () => {
    soundFX.playButtonClick();
    const isHidden = arenaVideoFrameWrap.classList.toggle('hidden');
    document.getElementById('btn-min-arena-video').textContent = isHidden ? '▴' : '▾';
    clampArenaVideoPosition(false);
  });

  // ==================== MOBILE COLLAPSIBLE TOOLBARS & TOUCH PAINT TOGGLE ====================
  const buildToolbar = document.getElementById('build-toolbar');
  const btnToggleBuildBar = document.getElementById('btn-toggle-build-bar');
  if (btnToggleBuildBar) {
    btnToggleBuildBar.addEventListener('click', () => {
      soundFX.playButtonClick();
      const collapsed = buildToolbar.classList.toggle('mobile-collapsed');
      btnToggleBuildBar.textContent = collapsed ? '▴ แสดง' : '▾ ซ่อน';
    });
  }

  const btnTouchPaintMode = document.getElementById('btn-touch-paint-mode');
  if (btnTouchPaintMode) {
    btnTouchPaintMode.addEventListener('click', () => {
      soundFX.playButtonClick();
      const next = !boardSystem.touchPaintMode;
      boardSystem.setTouchPaintMode(next);
      btnTouchPaintMode.classList.toggle('active-paint', next);
      btnTouchPaintMode.textContent = next
        ? '✏️ โหมดนิ้ว: ลากวาดทางต่อเนื่อง (2 นิ้วซูม/เลื่อน)'
        : '👆 โหมดนิ้ว: แตะวาง / ลากเลื่อนจอ';
    });
  }

  const statusSidebar = document.getElementById('status-sidebar');
  const btnToggleMobileStatus = document.getElementById('btn-toggle-mobile-status');
  const mobileStatusArrow = document.getElementById('mobile-status-arrow');
  // Default collapsed on mobile during gameplay so the 3D board is completely unobstructed!
  statusSidebar.classList.add('mobile-status-collapsed');
  if (btnToggleMobileStatus) {
    btnToggleMobileStatus.addEventListener('click', () => {
      soundFX.playButtonClick();
      const collapsed = statusSidebar.classList.toggle('mobile-status-collapsed');
      if (mobileStatusArrow) mobileStatusArrow.textContent = collapsed ? '▾' : '▴';
    });
  }

  // ==================== IN-GAME CONTROLS ====================
  document.getElementById('btn-home').addEventListener('click', () => {
    soundFX.playButtonClick();
    if (onlineManager.active && !controller.isGameOver) {
      const msg =
        onlineManager.role === 'host'
          ? 'คุณเป็นเจ้าของห้อง หากออกตอนนี้ห้องจะถูกปิดสำหรับทุกคน ต้องการออกหรือไม่?'
          : 'ต้องการออกจากห้องออนไลน์นี้หรือไม่? (บอทจะเล่นแทนคุณให้เพื่อนเล่นต่อได้)';
      if (!window.confirm(msg)) return;
    }
    closePause();
    showStartScreen();
  });

  document.getElementById('btn-auto-board').addEventListener('click', () => {
    boardSystem.autoGenerateBoard();
  });

  document.getElementById('btn-rotate-tile').addEventListener('click', () => {
    boardSystem.rotatePreview();
  });

  document.getElementById('btn-undo-tile').addEventListener('click', () => {
    boardSystem.undoLastTile();
  });

  document.getElementById('btn-roll-dice').addEventListener('click', () => {
    controller.rollDiceTurn();
  });

  document.getElementById('btn-draw-turn').addEventListener('click', () => {
    controller.chooseDrawCardInsteadOfRoll(false);
  });

  document.getElementById('btn-toggle-hand').addEventListener('click', () => {
    controller.toggleHand();
  });

  document.getElementById('tab-herb-cards')?.addEventListener('click', () => {
    soundFX.playButtonClick();
    controller.setMobileHandTab('herbs');
  });

  document.getElementById('tab-act-cards')?.addEventListener('click', () => {
    soundFX.playButtonClick();
    controller.setMobileHandTab('acts');
  });

  document.getElementById('btn-follow').addEventListener('click', () => {
    soundFX.playButtonClick();
    if (gameScene.playerMesh?.visible) {
      gameScene.setFollowPlayer(!gameScene.isFollowingPlayer);
    }
    closePause();
  });

  document.getElementById('btn-reset-cam').addEventListener('click', () => {
    soundFX.playButtonClick();
    gameScene.resetCamera();
    closePause();
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    closePause();
    if (onlineManager.active) { showStartScreen(); return; }
    if (controller.gameMode === 'tutorial') { controller.startInteractiveTutorial(); return; }
    soundFX.playStartGame();
    controller.startNewGame(lastSessionConfig);
    gameScene.resetCamera();
  });

  document.getElementById('btn-play-again').addEventListener('click', () => {
    if (onlineManager.active || controller.gameMode === 'tutorial') { showStartScreen(); return; }
    soundFX.playStartGame();
    controller.startNewGame(lastSessionConfig);
    gameScene.resetCamera();
  });

  document.getElementById('btn-win-home').addEventListener('click', () => {
    soundFX.playButtonClick();
    document.getElementById('win-modal').classList.add('hidden');
    showStartScreen();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !gameScene.isMenuMode) {
      if (pauseModal.classList.contains('hidden')) openPause();
      else closePause();
      return;
    }
    if (e.code === 'Space') {
      if (gameScene.isMenuMode || !pauseModal.classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      e.preventDefault();
      controller.rollDiceTurn();
    }
  });

  // Live Biome label sync
  const biomePill = document.getElementById('biome-pill');
  setInterval(() => {
    if (biomePill) biomePill.textContent = gameScene.scenery.getCurrentBiomeName();
  }, 1500);

  // Boot on Start Screen
  showStartScreen();
  loadingOverlay.classList.add('fade-out');
  setTimeout(() => loadingOverlay.classList.add('hidden'), 420);

  // Main render loop
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    gameScene.update(dt, elapsed);
    dice3D.update(dt);
    gameScene.render();
  }
  animate();
}

bootstrap();
