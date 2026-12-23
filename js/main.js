import * as THREE from 'three';
import { GameScene } from './scene.js';
import { BoardSystem } from './board.js';
import { Dice3D } from './dice.js';
import { GameController } from './game.js';
import { OnlineManager } from './online.js';
import { FloorEffectType, PLAYER_COLORS } from './config.js';
import {
  profileManager,
  SKIN_TONES,
  OUTFIT_COLORS,
  HAIR_STYLES,
  FACE_STYLES,
  CHEEK_STYLES,
  CHARACTER_SKINS,
  DICE_SKINS,
} from './profile.js';
import { AvatarPreview3D } from './character.js';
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
    onLobbyUpdate: ({ code, players, isHost, mySeat }) => {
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
            ? `ส่งเลขห้อง ${code} ให้เพื่อนเข้าร่วม (รออย่างน้อย 2 คน)...`
            : `พร้อมแล้ว ${players.length} คน! กดเริ่มเกมได้เลย (${onlineTiles} ช่อง)`;
      } else {
        btnOnlineStart.classList.add('hidden');
        onlineLobbyHint.textContent = 'เข้าห้องสำเร็จแล้ว! รอเจ้าของห้องกดเริ่มเกม...';
      }
    },
    onOnlineStart: (payload) => {
      soundFX.playStartGame();
      youtubePlayer.startOnUserGesture();
      document.body.classList.remove('in-menu');
      startScreen.classList.add('hidden');
      onlineHubModal.classList.add('hidden');
      gameUIElements.forEach((el) => el.classList.remove('hidden'));
      gameScene.setMenuMode(false);
      controller.startOnlineAsGuest(payload);
    },
    onRemoteAction: (msg) => controller?.handleRemoteAction(msg),
    onPlayerDisconnected: (name) => {
      controller?.showCenterAlert('เพื่อนหลุดการเชื่อมต่อ', `${name} ออกจากห้องแล้ว`, false, 2300);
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
    startScreen.classList.remove('hidden');
    soloModal.classList.add('hidden');
    onlineHubModal.classList.add('hidden');
    customizerModal.classList.add('hidden');
    shopModal.classList.add('hidden');
    document.getElementById('tutorial-hud').classList.add('hidden');
    document.getElementById('win-modal').classList.add('hidden');
    tooltip.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.add('hidden'));
    gameScene.setMenuMode(true);
    gameScene.hideLandingRing();
    dice3D.hideImmediately();
    document.getElementById('pause-modal').classList.add('hidden');
    if (boardSystem.zones.size === 0) {
      boardSystem.spawnFloorZones();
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
    gameScene.setMenuMode(false);
    controller.startNewGame(config);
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
    onlineManager.createRoom(myName);
  });

  document.getElementById('btn-online-join').addEventListener('click', () => {
    soundFX.playButtonClick();
    const myName = document.getElementById('online-player-name').value;
    const code = document.getElementById('online-room-input').value;
    onlineManager.joinRoom(code, myName);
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
    const names = onlineManager.seats.map((s) => s.name);
    document.body.classList.remove('in-menu');
    startScreen.classList.add('hidden');
    onlineHubModal.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.remove('hidden'));
    gameScene.setMenuMode(false);
    controller.startOnlineAsHost(names, onlineTiles);
  });

  // ==================== 3D CHARACTER CUSTOMIZER ====================
  let avatarPreview = null;

  function renderCustomizerControls() {
    const av = profileManager.data.avatar;

    const skinHost = document.getElementById('cust-skin-tones');
    skinHost.innerHTML = SKIN_TONES.map(
      (s) => `<button class="color-swatch-btn${av.skinTone === s.hex ? ' active' : ''}" style="background:${s.hex}" title="${s.name}" data-val="${s.hex}"></button>`
    ).join('');
    skinHost.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        soundFX.playButtonClick();
        profileManager.updateAvatar({ skinTone: b.dataset.val });
        renderCustomizerControls();
        avatarPreview?.setConfig(profileManager.data.avatar, profileManager.data.equippedCharSkin);
      };
    });

    const outfitHost = document.getElementById('cust-outfit-colors');
    outfitHost.innerHTML = OUTFIT_COLORS.map(
      (c) => `<button class="color-swatch-btn${av.outfitColor === c.hex ? ' active' : ''}" style="background:${c.hex}" title="${c.name}" data-val="${c.hex}"></button>`
    ).join('');
    outfitHost.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        soundFX.playButtonClick();
        profileManager.updateAvatar({ outfitColor: b.dataset.val });
        renderCustomizerControls();
        avatarPreview?.setConfig(profileManager.data.avatar, profileManager.data.equippedCharSkin);
      };
    });

    const buildPills = (hostId, list, field) => {
      const host = document.getElementById(hostId);
      host.innerHTML = list
        .map((item) => `<button class="cust-pill${av[field] === item.id ? ' active' : ''}" data-val="${item.id}">${item.name}</button>`)
        .join('');
      host.querySelectorAll('button').forEach((b) => {
        b.onclick = () => {
          soundFX.playButtonClick();
          profileManager.updateAvatar({ [field]: b.dataset.val });
          renderCustomizerControls();
          avatarPreview?.setConfig(profileManager.data.avatar, profileManager.data.equippedCharSkin);
        };
      });
    };

    buildPills('cust-hair-styles', HAIR_STYLES, 'hairStyle');
    buildPills('cust-face-styles', FACE_STYLES, 'faceStyle');
    buildPills('cust-cheek-styles', CHEEK_STYLES, 'cheekStyle');
  }

  document.getElementById('btn-open-customizer').addEventListener('click', () => {
    soundFX.playButtonClick();
    customizerModal.classList.remove('hidden');
    renderCustomizerControls();
    if (!avatarPreview) {
      avatarPreview = new AvatarPreview3D(document.getElementById('avatar-preview-host'));
    }
    avatarPreview.setConfig(profileManager.data.avatar, profileManager.data.equippedCharSkin);
    avatarPreview.start();
  });

  const closeCustomizer = () => {
    soundFX.playButtonClick();
    avatarPreview?.stop();
    customizerModal.classList.add('hidden');
  };
  document.getElementById('btn-close-customizer').addEventListener('click', closeCustomizer);
  document.getElementById('btn-done-customizer').addEventListener('click', closeCustomizer);

  // ==================== SKIN SHOP (11 UNLOCKABLE SKINS) ====================
  function renderSkinShop() {
    refreshPointsUI();
    const renderGrid = (hostId, list, equippedId) => {
      const host = document.getElementById(hostId);
      host.innerHTML = list
        .map((skin) => {
          const unlocked = profileManager.isUnlocked(skin.id);
          const equipped = equippedId === skin.id;
          const canAfford = profileManager.data.points >= skin.cost;
          const btnLabel = equipped
            ? '✓ กำลังใช้งาน'
            : unlocked
              ? 'สวมใส่'
              : `🔓 ปลดล็อก (${skin.cost} แต้ม)`;
          const btnClass = equipped ? 'secondary-btn' : unlocked || canAfford ? 'primary-btn' : 'secondary-btn';
          return `
            <div class="skin-card${equipped ? ' equipped' : ''}">
              <div>
                <div class="skin-icon">${skin.icon}</div>
                <div class="skin-name">${skin.name}</div>
                <div class="skin-desc">${skin.desc}</div>
              </div>
              <button class="${btnClass} full-width" data-skin="${skin.id}" ${equipped ? 'disabled' : ''}>${btnLabel}</button>
            </div>`;
        })
        .join('');

      host.querySelectorAll('button[data-skin]').forEach((btn) => {
        btn.onclick = () => {
          const res = profileManager.buyOrEquip(btn.dataset.skin);
          if (res.ok) {
            soundFX.playCure();
            dice3D.applySkin(profileManager.getDiceSkinDef());
            renderSkinShop();
          } else {
            soundFX.playError();
            btn.textContent = res.msg;
            setTimeout(() => renderSkinShop(), 1400);
          }
        };
      });
    };

    renderGrid('shop-char-grid', CHARACTER_SKINS, profileManager.data.equippedCharSkin);
    renderGrid('shop-dice-grid', DICE_SKINS, profileManager.data.equippedDiceSkin);
  }

  document.getElementById('btn-open-shop').addEventListener('click', () => {
    soundFX.playButtonClick();
    renderSkinShop();
    shopModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-shop').addEventListener('click', () => {
    soundFX.playButtonClick();
    shopModal.classList.add('hidden');
  });

  // ==================== INTERACTIVE TRY-IT-YOURSELF TUTORIAL ====================
  document.getElementById('btn-open-tutorial').addEventListener('click', () => {
    soundFX.playStartGame();
    youtubePlayer.startOnUserGesture();
    document.body.classList.remove('in-menu');
    startScreen.classList.add('hidden');
    gameUIElements.forEach((el) => el.classList.remove('hidden'));
    gameScene.setMenuMode(false);
    controller.startInteractiveTutorial();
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

  // Change YouTube BGM Link
  const ytBgmInput = document.getElementById('yt-bgm-input');
  document.getElementById('btn-apply-bgm').addEventListener('click', () => {
    const res = youtubePlayer.changeBGMUrl(ytBgmInput.value);
    if (res.ok) {
      soundFX.playGood();
      btnMusic.innerHTML = '<span id="music-icon">🎵</span> เพลงเปิด';
      btnMusic.classList.add('active');
      controller.showCenterAlert('🎶 เปลี่ยนเพลง YouTube เรียบร้อย!', 'กำลังเล่นเพลงจากลิงก์ที่คุณเลือก', true, 2200);
    } else {
      soundFX.playError();
      controller.showCenterAlert('ลิงก์เพลงไม่ถูกต้อง', res.msg, false, 2000);
    }
  });

  // Optional Board Arena YouTube Cinema Video
  const ytArenaInput = document.getElementById('yt-arena-input');
  const arenaVideoPanel = document.getElementById('arena-video-panel');
  const arenaVideoIframe = document.getElementById('arena-video-iframe');
  const arenaVideoFrameWrap = document.getElementById('arena-video-frame-wrap');

  document.getElementById('btn-apply-arena-video').addEventListener('click', () => {
    const embedUrl = youtubePlayer.buildArenaEmbedUrl(ytArenaInput.value);
    if (!embedUrl) {
      soundFX.playError();
      controller.showCenterAlert('ลิงก์คลิปไม่ถูกต้อง', 'กรุณาวางลิงก์ YouTube เช่น https://youtu.be/...', false, 2000);
      return;
    }
    soundFX.playGood();
    arenaVideoIframe.src = embedUrl;
    arenaVideoFrameWrap.classList.remove('hidden');
    arenaVideoPanel.classList.remove('hidden');
    closePause();
    controller.showCenterAlert('📺 เปิดคลิป YouTube ข้างสนามแล้ว!', 'สามารถย่อหรือปิดได้จากแถบด้านบนของคลิป', true, 2200);
  });

  const closeArenaVideo = () => {
    soundFX.playButtonClick();
    arenaVideoIframe.src = '';
    arenaVideoPanel.classList.add('hidden');
  };
  document.getElementById('btn-clear-arena-video').addEventListener('click', closeArenaVideo);
  document.getElementById('btn-close-arena-video').addEventListener('click', closeArenaVideo);
  document.getElementById('btn-min-arena-video').addEventListener('click', () => {
    soundFX.playButtonClick();
    arenaVideoFrameWrap.classList.toggle('hidden');
  });

  // ==================== IN-GAME CONTROLS ====================
  document.getElementById('btn-home').addEventListener('click', () => {
    soundFX.playButtonClick();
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
