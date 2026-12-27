import * as THREE from 'three';
import {
  CARD_DECK,
  CureType,
  FloorEffectType,
  TileEffectType,
  PLAYER_COLORS,
  SCORE_VALUES,
} from './config.js';
import { ACT_CARDS, ACT_IDS, ACT_IMAGES, MAX_ACTS } from './acts.js';
import { profileManager } from './profile.js?v=2';
import { soundFX } from './audio.js';
import { musicPlayer } from './music.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Cryptographically unbiased 1..6 die roll (uniform for Host, Guests, and AI!)
function rollFairDie1to6() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    // 4294967292 is the largest multiple of 6 below 2^32 (zero modulo bias!)
    let v;
    do {
      crypto.getRandomValues(buf);
      v = buf[0];
    } while (v >= 4294967292);
    return (v % 6) + 1;
  }
  return Math.floor(Math.random() * 6) + 1;
}

function createPlayerState(index, name, isAI = false) {
  return {
    index,
    name,
    isAI,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    tileIndex: 0,
    hand: [],
    acts: [],
    turns: index === 0 ? 1 : 0,
    rolls: 0,
    cured: 0,
    keepHandCount: 0,
    actsPlayed: 0,
    stepsWalked: 0,
    score: 0,
    finished: false,
    finishRank: 0,
    playedActThisTurn: false,
    shield: false,
    boost: 0,

    hasFoodPoison: false,
    foodPoisonPenalty: 2,
    foodPoisonName: 'อาหารเป็นพิษ',

    hasCapMoveToOne: false,
    capMoveName: 'ไข้',

    requireOddRoll: false,
    requireEvenRoll: false,
    oddEvenName: 'โลหิตจาง',

    hasAllergy: false,
    allergyName: 'ภูมิแพ้',

    skipNextTurn: false,
    skipTurnName: 'อาการหยุดเดิน',
  };
}

export class GameController {
  constructor(gameScene, boardSystem, dice3D, onlineManager) {
    this.gameScene = gameScene;
    this.board = boardSystem;
    this.dice = dice3D;
    this.online = onlineManager;

    this.initialHandSize = 3; // เริ่มต้นการ์ดผัก 3 ใบ
    this.maxHandSize = 5;
    this.maxHandBonus = 7;
    this.players = [createPlayerState(0, 'คุณ', false)];
    this.currentTurn = 0;
    this.finishedCount = 0;

    // Mode metadata
    this.gameMode = 'solo'; // 'solo' | 'local' | 'online' | 'tutorial'
    this.tileCount = 64;
    this.tutorialProgress = { movedCam: false, rolled: false, cured: false, finished: false };

    // Online 10s off-turn prank/interrupt state
    this.interruptActive = false;
    this.interruptRemaining = 0;
    this.interruptSkippedSeats = new Set();
    this.interruptTimerId = null;
    this.interruptResolver = null;
    this.isPickingInterruptTarget = false;
    this.turnEventLog = [];

    this.handExpanded = false;
    this.briefPopTimer = null;
    this.alertTimer = null;
    this.diceBadgeTimer = null;

    this.spotlightCureType = null;
    this.lastDrawnCardUids = new Set();
    this.pendingCureResolver = null;
    this.isGameOver = false;
    this.isBusy = false;
    this.sessionId = 0;
    this.onlineTurnSeq = 0;
    this.moveAnimToken = 0;

    this.cacheDOM();
  }

  get activePlayer() {
    return this.players[this.currentTurn] || this.players[0];
  }

  get isMulti() {
    return this.players.length > 1;
  }

  get viewedPlayer() {
    if (this.online?.active && this.online.mySeat >= 0 && this.players[this.online.mySeat]) {
      return this.players[this.online.mySeat];
    }
    if (this.gameMode === 'solo') {
      // In Solo vs AI, always show the human player's hand (seat 0)
      return this.players[0];
    }
    return this.activePlayer;
  }

  canLocalControl() {
    if (this.activePlayer?.isAI) return false;
    if (!this.online?.active) return true;
    return this.online.isMyTurn(this.currentTurn);
  }

  cacheDOM() {
    this.dom = {
      phaseSubtitle: document.getElementById('phase-subtitle'),
      buildCountBadge: document.getElementById('build-count-badge'),
      buildToolbar: document.getElementById('build-toolbar'),
      nextTileImg: document.getElementById('next-tile-img'),
      nextTileName: document.getElementById('next-tile-name'),
      btnUndoTile: document.getElementById('btn-undo-tile'),

      playersPanel: document.getElementById('players-panel'),
      playersList: document.getElementById('players-list'),
      btnFinishNow: document.getElementById('btn-finish-now'),
      ailmentsPanel: document.getElementById('ailments-panel'),
      ailmentsPanelTitle: document.getElementById('ailments-panel-title'),
      ailmentsList: document.getElementById('ailments-list'),

      tutorialHud: document.getElementById('tutorial-hud'),
      tutorialChecklist: document.getElementById('tutorial-checklist'),

      interruptBar: document.getElementById('interrupt-bar'),
      interruptText: document.getElementById('interrupt-text'),
      interruptCount: document.getElementById('interrupt-count'),
      btnSkipInterrupt: document.getElementById('btn-skip-interrupt'),

      rollControls: document.getElementById('roll-controls'),
      btnRollDice: document.getElementById('btn-roll-dice'),
      btnDrawTurn: document.getElementById('btn-draw-turn'),
      rollBtnTitle: document.getElementById('roll-btn-title'),
      rollBtnSub: document.getElementById('roll-btn-sub'),
      diceBadge: document.getElementById('dice-result-badge'),
      diceResultNum: document.getElementById('dice-result-num'),

      centerAlert: document.getElementById('center-alert'),
      centerAlertCard: document.getElementById('center-alert-card'),
      centerAlertIcon: document.getElementById('center-alert-icon'),
      centerAlertTitle: document.getElementById('center-alert-title'),
      centerAlertDesc: document.getElementById('center-alert-desc'),

      curePrompt: document.getElementById('cure-prompt'),
      curePromptTimer: document.getElementById('cure-prompt-timer'),
      curePromptTitle: document.getElementById('cure-prompt-title'),
      curePromptDesc: document.getElementById('cure-prompt-desc'),
      curePromptImg: document.getElementById('cure-prompt-img'),
      curePromptCardName: document.getElementById('cure-prompt-card-name'),
      curePromptCardSub: document.getElementById('cure-prompt-card-sub'),
      btnCureNow: document.getElementById('btn-cure-now'),
      btnCureLater: document.getElementById('btn-cure-later'),

      handDrawer: document.getElementById('hand-drawer'),
      handToggleText: document.getElementById('hand-toggle-text'),
      handCountBadge: document.getElementById('hand-count-badge'),
      actCountBadge: document.getElementById('act-count-badge'),
      cardHandList: document.getElementById('card-hand-list'),
      actHandDivider: document.getElementById('act-hand-divider'),
      actHandList: document.getElementById('act-hand-list'),

      choiceModal: document.getElementById('choice-modal'),
      choiceTitle: document.getElementById('choice-modal-title'),
      choiceDesc: document.getElementById('choice-modal-desc'),
      choiceCards: document.getElementById('choice-modal-cards'),
      choiceActions: document.getElementById('choice-modal-actions'),

      winModal: document.getElementById('win-modal'),
      winTitle: document.getElementById('win-title'),
      winSummary: document.getElementById('win-summary'),
      scoreboardTable: document.getElementById('scoreboard-table'),
      winBankMsg: document.getElementById('win-bank-msg'),
    };

    if (this.dom.btnSkipInterrupt) {
      this.dom.btnSkipInterrupt.addEventListener('click', () => this.skipInterruptLocal());
    }
    if (this.dom.btnFinishNow) {
      this.dom.btnFinishNow.addEventListener('click', () => this.forceShowScoreboard());
    }
  }

  resetSession(playerConfigs, mode = 'solo', tileCount = 64) {
    this.sessionId++;
    this.clearInterruptWindow();
    this.gameMode = mode;
    this.tileCount = tileCount;
    this.isGameOver = false;
    this.isBusy = false;
    this.onlineTurnSeq = 0;
    this.moveAnimToken = 0;
    this.currentTurn = 0;
    this.finishedCount = 0;
    this.spotlightCureType = null;
    this.tutorialProgress = { movedCam: false, rolled: false, cured: false, finished: false };

    if (this.pendingCureResolver) {
      const r = this.pendingCureResolver;
      this.pendingCureResolver = null;
      r({ use: false });
    }

    this.players = playerConfigs.map((cfg, idx) => createPlayerState(idx, cfg.name, !!cfg.isAI));
    const customList = playerConfigs.some((c) => c.avatar || c.charSkin)
      ? playerConfigs.map((c, idx) =>
          c.avatar
            ? { ...c.avatar, charSkin: c.charSkin || 'char_default', ringColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }
            : null
        )
      : null;
    this.gameScene.setupPlayerPawns(this.players.length, customList);
    this.dice.applySkin(profileManager.getDiceSkinDef());
  }

  startNewGame({ playerConfigs, mode = 'solo', tileCount = 64 }) {
    this.resetSession(playerConfigs, mode, tileCount);
    this.dice.hideImmediately();
    this.gameScene.hideLandingRing();
    this.board.reset(tileCount);
    this.setHandExpanded(false);

    this.dom.winModal.classList.add('hidden');
    this.dom.choiceModal.classList.add('hidden');
    this.dom.curePrompt.classList.add('hidden');
    this.dom.centerAlert.classList.add('hidden');
    this.dom.tutorialHud.classList.add('hidden');
    this.dom.btnFinishNow.classList.add('hidden');
    document.body.classList.add('phase-build');
    document.getElementById('btn-toggle-mobile-status')?.classList.add('hidden');
    this.dom.buildToolbar.classList.remove('hidden');
    this.dom.playersPanel.classList.add('hidden');
    this.dom.ailmentsPanel.classList.add('hidden');
    this.dom.rollControls.classList.add('hidden');
    this.dom.diceBadge.classList.add('hidden');

    this.dom.phaseSubtitle.textContent = `โหมดวางกระดาน (${this.board.maxTiles} ช่อง) — คลิกวางหรือกด "สุ่มสร้างกระดาน"`;
    if (this.dom.buildCountBadge) this.dom.buildCountBadge.textContent = `0/${this.board.maxTiles}`;
    musicPlayer.setLevel(1);

    this.dealInitialCards();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
  }

  // Playable 12-tile Interactive Tutorial!
  startInteractiveTutorial() {
    this.resetSession([{ name: 'คุณ (ฝึกสอน)', isAI: false }], 'tutorial', 12);
    this.dice.hideImmediately();
    this.gameScene.hideLandingRing();
    this.dom.winModal.classList.add('hidden');
    this.dom.choiceModal.classList.add('hidden');
    this.dom.curePrompt.classList.add('hidden');
    document.body.classList.remove('phase-build');
    document.getElementById('btn-toggle-mobile-status')?.classList.remove('hidden');
    this.dom.buildToolbar.classList.add('hidden');
    this.dom.playersPanel.classList.add('hidden');
    this.dom.btnFinishNow.classList.add('hidden');
    this.dom.ailmentsPanel.classList.remove('hidden');
    this.dom.rollControls.classList.remove('hidden');
    this.dom.tutorialHud.classList.remove('hidden');
    this.dom.phaseSubtitle.textContent = '🎓 โหมดฝึกสอน (12 ช่อง) — ลองเลื่อนกล้อง ทอยเต๋า และใช้การ์ดรักษาจริง!';

    // Give 1 of each key herbal card so learner can cure anything they hit!
    this.players[0].hand = CARD_DECK.slice(0, 5).map((c) => ({ ...c, uid: `tut_${c.id}` }));
    this.board.loadTutorialMiniBoard();
    this.syncAllPawnPositions();
    this.focusCameraBehindActive();
    musicPlayer.setLevel(1);
    this.renderTutorialChecklist();
    this.renderAilments();
    this.renderHand();
    this.updateRollButtonState();
    this.showHandBriefly();
    this.showCenterAlert(
      '🎓 ยินดีต้อนรับสู่สนามฝึกสอน!',
      'ลองเลื่อนกล้องด้วย WASD แล้วกดทอยลูกเต๋าเพื่อฝึกเล่นจริงจนถึง GOAL!',
      true,
      3000
    );
  }

  markTutorialStep(stepKey) {
    if (this.gameMode !== 'tutorial' || this.tutorialProgress[stepKey]) return;
    this.tutorialProgress[stepKey] = true;
    soundFX.playGood();
    this.renderTutorialChecklist();
  }

  renderTutorialChecklist() {
    if (this.gameMode !== 'tutorial') return;
    const p = this.tutorialProgress;
    const steps = [
      { done: p.movedCam, text: 'ลองเลื่อนกล้องด้วย W/A/S/D หรือลากนิ้ว/คลิกขวา' },
      { done: p.rolled, text: 'กดทอยลูกเต๋า (Space หรือปุ่ม 🎲) ดูวงแดงช่องเป้าหมาย' },
      { done: p.cured, text: 'ลองใช้การ์ดสมุนไพรรักษาอาการ (+100 แต้ม!)' },
      { done: p.finished, text: 'เดินเข้าเส้นชัย GOAL (ช่อง #12) ให้สำเร็จ!' },
    ];
    this.dom.tutorialChecklist.innerHTML = steps
      .map((s) => `<div class="tut-task${s.done ? ' done' : ''}">${s.done ? '✅' : '⬜'} ${s.text}</div>`)
      .join('');
  }

  startOnlineAsHost(seatInfos, tileCount = 64) {
    const cfgs = seatInfos.map((s) =>
      typeof s === 'string'
        ? { name: s, isAI: false }
        : { name: s.name, isAI: false, avatar: s.avatar || null, charSkin: s.charSkin || 'char_default' }
    );
    this.resetSession(cfgs, 'online', tileCount);
    this.dice.hideImmediately();
    this.gameScene.hideLandingRing();
    this.board.reset(tileCount);
    this.board.autoGenerateBoard();

    // Deal initial 3 herbal cards + 2 unique Northern food cards each
    this.players.forEach((p) => {
      p.hand = Array.from({ length: this.initialHandSize }, () => this.randomDeckCard());
      const shuffledActs = [...ACT_IDS].sort(() => Math.random() - 0.5).slice(0, 2);
      p.acts = shuffledActs.map((id) => this.makeActCard(id));
    });

    const payload = {
      board: this.board.exportBoardData(),
      players: this.players.map((p, idx) => ({
        name: p.name,
        hand: p.hand,
        acts: p.acts,
        avatar: cfgs[idx]?.avatar || null,
        charSkin: cfgs[idx]?.charSkin || 'char_default',
      })),
    };
    this.online.startMatch(payload);
    this.finishOnlineSetup();
  }

  startOnlineAsGuest(payload) {
    const cfgs = payload.players.map((p) => ({
      name: p.name,
      isAI: false,
      avatar: p.avatar || null,
      charSkin: p.charSkin || 'char_default',
    }));
    this.resetSession(cfgs, 'online', payload.board?.maxTiles || 64);
    this.dice.hideImmediately();
    this.gameScene.hideLandingRing();
    this.board.loadBoardData(payload.board);

    this.players.forEach((p, idx) => {
      p.hand = payload.players[idx].hand || [];
      p.acts = payload.players[idx].acts || [];
    });

    this.finishOnlineSetup();
  }

  finishOnlineSetup() {
    this.dom.winModal.classList.add('hidden');
    this.dom.choiceModal.classList.add('hidden');
    this.dom.curePrompt.classList.add('hidden');
    this.dom.tutorialHud.classList.add('hidden');
    this.dom.btnFinishNow.classList.add('hidden');
    document.body.classList.remove('phase-build');
    document.getElementById('btn-toggle-mobile-status')?.classList.remove('hidden');
    this.dom.buildToolbar.classList.add('hidden');
    this.dom.playersPanel.classList.remove('hidden');
    this.dom.ailmentsPanel.classList.remove('hidden');
    this.dom.rollControls.classList.remove('hidden');

    this.syncAllPawnPositions();
    this.focusCameraBehindActive();
    musicPlayer.setLevel(1);
    this.updatePlayProgress();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
    this.showHandBriefly();
    this.showCenterAlert(
      `🌐 เริ่มเกมออนไลน์ (${this.players.length} คน • ${this.board.maxTiles} ช่อง)!`,
      `ตาแรกเป็นของ ${this.activePlayer.name}`,
      true,
      2200
    );
    this.beginTurnFlow(this.sessionId);
  }

  async dealInitialCards() {
    const sid = this.sessionId;
    await sleep(260);

    // Deal 3 initial herbal cards to every player + 2 unique Northern food cards in multiplayer
    this.players.forEach((p) => {
      if (this.isMulti) {
        const shuffled = [...ACT_IDS].sort(() => Math.random() - 0.5).slice(0, 2);
        p.acts = shuffled.map((id) => this.makeActCard(id));
      }
    });

    for (let i = 0; i < this.initialHandSize; i++) {
      if (sid !== this.sessionId) return;
      this.players.forEach((p) => p.hand.push(this.randomDeckCard()));
      soundFX.playCardDraw();
      this.renderHand();
      await sleep(90);
    }
    if (sid !== this.sessionId) return;
    this.showHandBriefly();
  }

  randomDeckCard() {
    const template = CARD_DECK[Math.floor(Math.random() * CARD_DECK.length)];
    return { ...template, uid: `${template.id}_${Math.random().toString(36).slice(2, 8)}` };
  }

  makeActCard(id) {
    const def = ACT_CARDS[id] || ACT_CARDS.laab;
    return { ...def, uid: `act_${def.id}_${Math.random().toString(36).slice(2, 8)}` };
  }

  randomActCard() {
    const id = ACT_IDS[Math.floor(Math.random() * ACT_IDS.length)];
    return this.makeActCard(id);
  }

  // Randomly draw between Herbal cards and Northern Food/Prank cards (when playing vs AI or friends!)
  drawRandomMixedCard(p) {
    if (!this.isMulti) {
      return { kind: 'herb', card: this.randomDeckCard() };
    }
    const herbFull = p.hand.length >= this.maxHandSize;
    const actFull = p.acts.length >= MAX_ACTS;

    // Higher chance to get a prank/food card when player is low/out of them!
    let actChance = 0.45;
    if (p.acts.length === 0) actChance = 0.55;
    else if (actFull && !herbFull) actChance = 0.25;
    else if (herbFull && !actFull) actChance = 0.65;

    if (Math.random() < actChance) {
      return { kind: 'act', card: this.randomActCard() };
    }
    return { kind: 'herb', card: this.randomDeckCard() };
  }

  awardPoints(p, amount, reason = '') {
    if (amount <= 0) return;
    p.score += amount;
    this.renderPlayersPanel();
    if (reason && !p.isAI) {
      soundFX.playGood();
    }
  }

  onBuildChanged({ placedCount, maxTiles, nextDef, isComplete }) {
    if (!isComplete) {
      if (this.dom.buildCountBadge) {
        this.dom.buildCountBadge.textContent = `${placedCount}/${maxTiles}`;
      }
      this.dom.btnUndoTile.disabled = placedCount === 0;

      if (nextDef) {
        this.dom.nextTileImg.src = nextDef.texture;
        this.dom.nextTileName.textContent = nextDef.name;
      }
    }
  }

  onBuildComplete() {
    if (this.gameMode === 'tutorial') return;
    document.body.classList.remove('phase-build');
    document.getElementById('btn-toggle-mobile-status')?.classList.remove('hidden');
    this.dom.buildToolbar.classList.add('hidden');
    this.dom.ailmentsPanel.classList.remove('hidden');
    this.dom.playersPanel.classList.toggle('hidden', !this.isMulti);
    this.dom.rollControls.classList.remove('hidden');

    this.syncAllPawnPositions();
    this.focusCameraBehindActive();

    this.updatePlayProgress();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
    this.updateRollButtonState();

    this.dom.phaseSubtitle.textContent = this.isMulti
      ? `${this.gameMode === 'solo' ? 'โหมด Solo vs AI' : 'โหมดหลายคน'} (${this.board.maxTiles} ช่อง) — ตาของ ${this.activePlayer.name}`
      : `โหมด Solo (${this.board.maxTiles} ช่อง) — กด Spacebar หรือปุ่มทอยลูกเต๋า`;

    if (!this.online?.active) {
      this.showCenterAlert(
        `สร้างกระดานครบ ${this.board.maxTiles} ช่องแล้ว!`,
        `ตาของ ${this.activePlayer.name} — เริ่มลุยได้เลย!`,
        true,
        2200
      );
      this.beginTurnFlow(this.sessionId);
    }
  }

  focusCameraBehindActive() {
    const p = this.activePlayer;
    if (!p || this.board.path.length === 0) return;
    const nextIdx = Math.min(this.board.path.length - 1, p.tileIndex + 1);
    const nextPos = this.board.path[nextIdx]?.worldPos || null;
    this.gameScene.focusBehindPlayer(this.currentTurn, nextPos);
  }

  syncAllPawnPositions() {
    if (this.board.path.length === 0) return;
    const indices = this.players.map((p) => p.tileIndex);
    this.players.forEach((p, idx) => {
      const tile = this.board.path[p.tileIndex];
      const pawn = this.gameScene.playerPawns[idx];
      if (!tile || !pawn) return;
      const off = this.gameScene.getPawnTileOffset(idx, indices);
      pawn.position.set(tile.worldPos.x + off.x, tile.worldPos.y, tile.worldPos.z + off.z);
      pawn.visible = true;
    });
  }

  updatePlayProgress() {
    const total = Math.max(1, this.board.path.length);
    const maxTile = Math.max(...this.players.map((pl) => pl.tileIndex));
    musicPlayer.setLevel(maxTile >= Math.floor(total * 0.7) ? 2 : 1);
  }

  updateRollButtonState() {
    const blockedByInterrupt = this.interruptActive;
    const canAct =
      this.board.isBuildComplete &&
      !this.isGameOver &&
      !this.isBusy &&
      !blockedByInterrupt &&
      this.canLocalControl();
    this.dom.btnRollDice.disabled = !canAct;
    if (this.dom.btnDrawTurn) {
      this.dom.btnDrawTurn.disabled = !canAct;
    }

    if (blockedByInterrupt) {
      this.dom.rollBtnTitle.textContent = `ช่วงป่วน (${this.interruptRemaining} วิ)`;
      this.dom.rollBtnSub.textContent = 'รอเพื่อนกดข้ามหรือหมดเวลา...';
    } else if (this.activePlayer?.isAI) {
      this.dom.rollBtnTitle.textContent = `🤖 ${this.activePlayer.name} กำลังคิด...`;
      this.dom.rollBtnSub.textContent = 'AI กำลังเล่นในรอบนี้';
    } else if (this.online?.active && !this.canLocalControl()) {
      this.dom.rollBtnTitle.textContent = `รอ ${this.activePlayer.name}`;
      this.dom.rollBtnSub.textContent = `กำลังรอ ${this.activePlayer.name} เล่น...`;
    } else if (this.isMulti) {
      this.dom.rollBtnTitle.textContent = `ทอยลูกเต๋า (${this.activePlayer.name})`;
      this.dom.rollBtnSub.textContent = this.activePlayer.boost
        ? `⚡ มีข้าวนึ่ง +${this.activePlayer.boost} แต้ม!`
        : 'กด Spacebar หรือคลิก';
    } else {
      this.dom.rollBtnTitle.textContent = 'ทอยลูกเต๋า';
      this.dom.rollBtnSub.textContent = 'กด Spacebar หรือคลิก';
    }
  }

  // ==================== ONLINE 10-SECOND OFF-TURN PRANK WINDOW ====================
  playerHasUsableOffTurnPrank(p) {
    if (!p || p.finished || p.isAI || p.hasAllergy) return false;
    return p.acts.some(
      (a) => a.kind === 'prank' && this.getValidActTargets(a.id, p.index).length > 0
    );
  }

  clearInterruptWindow() {
    this.interruptActive = false;
    this.interruptSkippedSeats.clear();
    if (this.interruptTimerId) {
      clearInterval(this.interruptTimerId);
      this.interruptTimerId = null;
    }
    if (this.dom?.interruptBar) {
      this.dom.interruptBar.classList.add('hidden');
    }
    // Close any lingering off-turn prank target picker when the 10s window expires!
    if (this.isPickingInterruptTarget && this.dom?.choiceModal) {
      this.isPickingInterruptTarget = false;
      this.dom.choiceModal.classList.add('hidden');
    }
    if (this.interruptResolver) {
      const r = this.interruptResolver;
      this.interruptResolver = null;
      r();
    }
  }

  startInterruptWindow(sid) {
    if (!this.online?.active) return Promise.resolve();

    // Only open the 10s prank window if AT LEAST ONE off-turn player actually holds a usable PRANK card!
    const eligiblePrankers = this.players.filter(
      (p) => p.index !== this.currentTurn && this.playerHasUsableOffTurnPrank(p)
    );
    if (eligiblePrankers.length === 0) {
      this.isBusy = false;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      // Unlock busy flag immediately so off-turn players CAN play prank cards during the 10s window!
      this.isBusy = false;
      this.interruptActive = true;
      this.interruptRemaining = 10;
      this.interruptSkippedSeats = new Set();
      this.interruptResolver = resolve;

      // Auto-skip off-turn players who don't have any usable prank cards (or are AI bots)
      this.players.forEach((p) => {
        if (p.index !== this.currentTurn && !p.finished && !this.playerHasUsableOffTurnPrank(p)) {
          this.interruptSkippedSeats.add(p.index);
        }
      });

      const isMyTurn = this.online.isMyTurn(this.currentTurn);
      const myPlayer = this.players[this.online.mySeat];
      const iCanPrank = !isMyTurn && this.playerHasUsableOffTurnPrank(myPlayer);

      this.dom.interruptBar.classList.remove('hidden');
      this.dom.btnSkipInterrupt.classList.toggle('hidden', !iCanPrank);
      this.dom.btnSkipInterrupt.disabled = false;
      this.dom.btnSkipInterrupt.textContent = '⏭️ กดข้าม (ไม่ป่วน)';
      this.updateInterruptUI();
      this.updateRollButtonState();

      // Pop open the hand onto the Food/Prank tab ONLY if this off-turn player has usable prank cards!
      if (iCanPrank) {
        this.setMobileHandTab('acts');
        this.setHandExpanded(true);
      }
      this.renderHand();

      this.interruptTimerId = setInterval(() => {
        if (sid !== this.sessionId) {
          this.clearInterruptWindow();
          return;
        }
        // Only pause countdown while a prank animation is actively running (not if someone sits AFK in target modal!)
        if (this.isBusy) return;

        this.interruptRemaining--;
        this.updateInterruptUI();
        if (this.interruptRemaining <= 0) {
          this.finishInterruptWindow();
        }
      }, 1000);
    });
  }

  updateInterruptUI() {
    const isMyTurn = this.online?.isMyTurn(this.currentTurn);
    const waitingNames = this.players
      .filter((p) => p.index !== this.currentTurn && !p.finished && !this.interruptSkippedSeats.has(p.index))
      .map((p) => p.name);
    const myPlayer = this.players[this.online?.mySeat];
    const iCanPrank = !isMyTurn && this.playerHasUsableOffTurnPrank(myPlayer) && !this.interruptSkippedSeats.has(myPlayer?.index);

    this.dom.interruptCount.textContent = `${this.interruptRemaining} วิ`;
    if (isMyTurn) {
      this.dom.interruptText.textContent = `⏳ รอ ${waitingNames.join(', ') || 'เพื่อน'} ตัดสินใจป่วนหรือกดข้าม...`;
    } else if (iCanPrank) {
      this.dom.interruptText.textContent = `😈 ช่วงป่วน ${this.activePlayer.name}! กดใช้การ์ดแกล้งตอนนี้ หรือกดข้าม`;
    } else {
      this.dom.interruptText.textContent = `⏳ รอ ${waitingNames.join(', ') || 'เพื่อน'} ตัดสินใจช่วงป่วน...`;
    }
    this.updateRollButtonState();
  }

  skipInterruptLocal() {
    if (!this.interruptActive || !this.online?.active) return;
    soundFX.playButtonClick();
    this.dom.btnSkipInterrupt.disabled = true;
    this.dom.btnSkipInterrupt.textContent = '✓ กดข้ามแล้ว';
    this.online.sendAction({ type: 'skipInterrupt' });
    this.recordInterruptSkip(this.online.mySeat);
  }

  recordInterruptSkip(seatIndex) {
    if (!this.interruptActive) return;
    this.interruptSkippedSeats.add(seatIndex);
    const otherSeats = this.players
      .filter((p) => p.index !== this.currentTurn && !p.finished)
      .map((p) => p.index);
    if (otherSeats.every((s) => this.interruptSkippedSeats.has(s))) {
      this.finishInterruptWindow();
    }
  }

  finishInterruptWindow() {
    this.clearInterruptWindow();
    this.updateRollButtonState();
    this.renderHand();
  }

  // ==================== TURN ENTRY & SMART AI ====================
  async beginTurnFlow(sid) {
    if (sid !== this.sessionId || this.isGameOver) return;
    this.turnEventLog = [];

    // Online 10-second off-turn prank window before active player rolls
    if (this.online?.active) {
      await this.startInterruptWindow(sid);
      if (sid !== this.sessionId || this.isGameOver) return;
    }

    this.unlockTurn();

    // Run AI turn locally in Solo vs AI, OR on Host when a disconnected online player was taken over by a bot!
    if (this.activePlayer?.isAI && (!this.online?.active || this.online.role === 'host')) {
      await this.runAITurn(sid);
    }
  }

  handleOnlinePlayerLeft(name, seatIdx) {
    const p = typeof seatIdx === 'number' ? this.players[seatIdx] : this.players.find((pl) => pl.name === name);
    if (!p || p.disconnected) return;
    p.disconnected = true;
    p.isAI = true;
    if (!p.name.includes('(บอทแทน)')) p.name = `${p.name} (บอทแทน)`;
    this.renderPlayersPanel();
    this.showCenterAlert(`⚠️ ${name} ออกจากห้อง`, 'บอทจะเล่นแทนเพื่อไม่ให้เกมค้าง!', false, 2600);

    // If this disconnected player was holding up an interrupt window, auto-skip them
    if (this.interruptActive) {
      this.recordInterruptSkip(p.index);
    }

    // If Host sees it's currently this disconnected player's turn, immediately take over as bot!
    if (this.online?.role === 'host' && this.currentTurn === p.index && !this.isGameOver && !this.interruptActive && !this.isBusy) {
      this.runAITurn(this.sessionId);
    }
  }

  async runAITurn(sid) {
    const ai = this.activePlayer;
    if (!ai || !ai.isAI || sid !== this.sessionId || this.isGameOver) return;

    this.isBusy = true;
    this.updateRollButtonState();
    await sleep(650);
    if (sid !== this.sessionId || this.isGameOver) return;

    // 1. AI cures its own ailments if holding matching herbal card (+100 pts!)
    for (let attempt = 0; attempt < 2; attempt++) {
      const cureIdx = ai.hand.findIndex((c) => this.canCardCurePlayer(c, ai));
      if (cureIdx === -1) break;
      const card = ai.hand[cureIdx];
      const res = this.applyCureEffect(ai, card.cureEffect);
      if (res.cured) {
        this.consumeHerbWithoutRefill(ai, cureIdx, card.name, res.symptomName);
        await sleep(750);
        if (sid !== this.sessionId) return;
      } else {
        break;
      }
    }

    // 2. AI strategically plays a Northern Thai food card to hinder leaders or buff itself (blocked by Allergy)!
    if (this.isMulti && !ai.hasAllergy && !ai.playedActThisTurn && ai.acts.length > 0) {
      let chosenActIdx = -1;
      let chosenTarget = -1;

      for (let i = 0; i < ai.acts.length; i++) {
        const act = ai.acts[i];
        const targets = this.getValidActTargets(act.id, ai.index);
        if (targets.length === 0) continue;

        if (act.kind === 'prank') {
          // Target the furthest-ahead non-finished opponent!
          const sorted = [...targets]
            .filter((ti) => !this.players[ti].finished)
            .sort((a, b) => this.players[b].tileIndex - this.players[a].tileIndex);
          if (sorted.length > 0) {
            if (act.id === 'samrap' && this.players[sorted[0]].tileIndex <= ai.tileIndex + 3) continue;
            chosenActIdx = i;
            chosenTarget = sorted[0];
            break;
          }
        } else if (act.id === 'namphrik' || act.id === 'khaonueng' || (act.id === 'kaengkhae' && targets.includes(ai.index))) {
          chosenActIdx = i;
          chosenTarget = ai.index;
          break;
        }
      }

      if (chosenActIdx !== -1 && chosenTarget !== -1) {
        this.isBusy = false;
        await this.executeActCard(chosenActIdx, chosenTarget, true, null, ai.index);
        if (sid !== this.sessionId || this.isGameOver) return;
        await sleep(600);
      }
    }

    // 3. Smart AI: if stuck with persistent ailment and lacking cure (including Allergy!), sometimes Draw instead of Roll!
    const needCureCard = this.hasAnyAilment(ai) && !ai.hand.some((c) => this.canCardCurePlayer(c, ai));
    if (needCureCard && ai.hand.length < this.maxHandSize && Math.random() < 0.45) {
      this.isBusy = false;
      await this.chooseDrawCardInsteadOfRoll(true);
      return;
    }

    // 4. AI rolls the 3D dice!
    this.isBusy = false;
    await this.rollDiceTurn(null, true);
  }

  // ==================== SIDEBAR: PLAYERS & AILMENTS ====================
  renderPlayersPanel() {
    if (!this.isMulti) return;
    this.dom.playersList.innerHTML = this.players
      .map((p, idx) => {
        const isTurn = idx === this.currentTurn && !this.isGameOver;
        const badges = [];
        if (p.finished) badges.push(`🏁#${p.finishRank}`);
        if (p.shield) badges.push('🛡️');
        if (p.boost) badges.push(`⚡+${p.boost}`);
        if (this.hasAnyAilment(p)) badges.push('🤒');
        const tag = p.isAI ? ' 🤖' : this.online?.active && idx === this.online.mySeat ? ' (คุณ)' : '';
        return `
          <div class="player-row-card${isTurn ? ' active-turn' : ''}${p.finished ? ' finished-row' : ''}">
            <div class="player-row-left">
              <span class="player-color-swatch" style="background:${p.color}"></span>
              <span class="player-row-name">${isTurn ? '▶ ' : ''}${p.name}${tag}</span>
            </div>
            <div class="player-row-meta">
              <span>${badges.join('')}</span>
              <span class="pts-chip">${p.score}pt</span>
              <span>#${p.tileIndex + 1}</span>
            </div>
          </div>`;
      })
      .join('');

    // If human finished in Solo vs AI and only AI remains, offer shortcut to Scoreboard
    const humanDoneAiLeft =
      this.gameMode === 'solo' &&
      this.players[0]?.finished &&
      this.players.some((p) => p.isAI && !p.finished) &&
      !this.isGameOver;
    this.dom.btnFinishNow.classList.toggle('hidden', !humanDoneAiLeft);
  }

  hasAnyAilment(p) {
    return (
      p.hasAllergy ||
      p.hasFoodPoison ||
      p.hasCapMoveToOne ||
      p.requireOddRoll ||
      p.requireEvenRoll ||
      p.skipNextTurn
    );
  }

  renderAilments() {
    // Always show YOUR OWN status in Online & Solo-vs-AI (and active player's status in Local Pass&Play)!
    const p = this.viewedPlayer || this.activePlayer;
    this.dom.ailmentsPanelTitle.textContent = this.online?.active || this.gameMode === 'solo'
      ? `🩺 สถานะของคุณ (${p.name})`
      : this.isMulti
        ? `🩺 สถานะ: ${p.name}`
        : '🩺 สถานะร่างกาย';

    const items = [];
    if (p.hasAllergy) items.push({ title: `🤧 ${p.allergyName} (ห้ามใช้การ์ดอื่น • ยังจั่วได้)`, cure: 'แก้ด้วย: ผักหวานป่า (+100 แต้ม)' });
    if (p.hasFoodPoison) items.push({ title: `🤢 ${p.foodPoisonName} (ทอย -${p.foodPoisonPenalty})`, cure: 'แก้ด้วย: ผักเฮือด (+100 แต้ม)' });
    if (p.hasCapMoveToOne) items.push({ title: `🤒 ${p.capMoveName} (เดินได้แค่ 1 ช่อง)`, cure: 'แก้ด้วย: ผักฮอบแฮบ (+100 แต้ม)' });
    if (p.requireOddRoll) items.push({ title: `😵 ${p.oddEvenName} (ต้องทอยเลขคี่)`, cure: 'แก้ด้วย: ผักกูด (+100 แต้ม)' });
    if (p.requireEvenRoll) items.push({ title: `💫 ${p.oddEvenName} (ต้องทอยเลขคู่)`, cure: 'แก้ด้วย: ผักกูด (+100 แต้ม)' });
    if (p.skipNextTurn) items.push({ title: `⏸️ ${p.skipTurnName} (ข้าม 1 เทิร์น)`, cure: 'แก้ด้วย: ผักเชียงดา (+100 แต้ม)' });

    const buffLines = [];
    if (p.shield) buffLines.push('🛡️ เกราะน้ำพริกหนุ่ม');
    if (p.boost) buffLines.push(`⚡ ข้าวนึ่ง +${p.boost}`);

    if (items.length === 0) {
      this.dom.ailmentsList.innerHTML = `<div class="status-healthy">💚 ร่างกายแข็งแรงปกติ${buffLines.length ? '<br><small>' + buffLines.join(' • ') + '</small>' : ''}</div>`;
    } else {
      this.dom.ailmentsList.innerHTML =
        (buffLines.length ? `<div class="status-healthy" style="margin-bottom:4px"><small>${buffLines.join(' • ')}</small></div>` : '') +
        items
          .map(
            (a) => `
          <div class="ailment-pill">
            <div class="ailment-pill-title">${a.title}</div>
            <div class="ailment-pill-cure">${a.cure}</div>
          </div>`
          )
          .join('');
    }

    // Keep mobile compact status pill synced — show exact ailment name directly when afflicted!
    const mobBtn = document.getElementById('btn-toggle-mobile-status');
    const mobSum = document.getElementById('mobile-status-summary');
    if (mobBtn) mobBtn.classList.toggle('has-ailment', items.length > 0);
    if (mobSum && p) {
      if (items.length === 0) {
        mobSum.textContent = `👤 ${p.name} #${p.tileIndex + 1} • ${p.score} แต้ม • 💚 ปกติ`;
      } else if (items.length === 1) {
        mobSum.textContent = `${items[0].title} • ${items[0].cure.replace(' (+100 แต้ม)', '')}`;
      } else {
        mobSum.textContent = `⚠️ ติด ${items.length} อาการ: ${items[0].title} (แตะดูทั้งหมด)`;
      }
    }
  }

  // ==================== HAND UI ====================
  toggleHand() {
    soundFX.playButtonClick();
    if (this.briefPopTimer) {
      clearTimeout(this.briefPopTimer);
      this.briefPopTimer = null;
    }
    this.setHandExpanded(!this.handExpanded);
  }

  setHandExpanded(expanded) {
    this.handExpanded = expanded;
    this.dom.handDrawer.classList.toggle('collapsed', !expanded);
    document.body.classList.toggle('hand-open', expanded);
    this.dom.handToggleText.textContent = expanded ? '▼ พับเก็บ' : '▲ ดูการ์ด';
  }

  showHandBriefly() {
    if (this.handExpanded) return;
    this.setHandExpanded(true);
    if (this.briefPopTimer) clearTimeout(this.briefPopTimer);
    this.briefPopTimer = setTimeout(() => {
      if (!this.spotlightCureType) this.setHandExpanded(false);
      this.briefPopTimer = null;
    }, 2200);
  }

  canCardCurePlayer(card, p) {
    if (!this.board.isBuildComplete || this.isGameOver) return false;
    if (this.spotlightCureType && p === this.activePlayer) {
      return card.cureEffect === this.spotlightCureType;
    }
    if (p.hasAllergy) return card.cureEffect === CureType.CureAllergy;
    switch (card.cureEffect) {
      case CureType.CureFoodPoison: return p.hasFoodPoison;
      case CureType.CureFever: return p.hasCapMoveToOne;
      case CureType.CureAnemia: return p.requireOddRoll || p.requireEvenRoll;
      case CureType.CureSkipTurn: return p.skipNextTurn;
      case CureType.CureAllergy: return p.hasAllergy;
      default: return false;
    }
  }

  renderHand() {
    const p = this.viewedPlayer;
    if (!p) return;
    const isActiveViewer = p === this.activePlayer && this.canLocalControl();
    // In online interrupt window, off-turn players CAN play Northern prank/food cards to disrupt!
    const canOffTurnInterrupt =
      this.online?.active && this.interruptActive && p.index === this.online.mySeat && p.index !== this.currentTurn && !p.finished;

    this.dom.handCountBadge.textContent = `${p.hand.length}/${this.maxHandSize}`;
    const tabHerbCount = document.getElementById('tab-herb-count');
    const tabActCount = document.getElementById('tab-act-count');
    const handMobileTabs = document.getElementById('hand-mobile-tabs');
    if (tabHerbCount) tabHerbCount.textContent = `${p.hand.length}/${this.maxHandSize}`;
    this.dom.cardHandList.innerHTML = '';

    const hasSpotlight = Boolean(this.spotlightCureType) && isActiveViewer;
    if (hasSpotlight) {
      this.setMobileHandTab('herbs');
    } else if (canOffTurnInterrupt && p.acts.length > 0) {
      this.setMobileHandTab('acts');
    }

    p.hand.forEach((card, index) => {
      const el = document.createElement('div');
      const isSpotlightMatch = hasSpotlight && card.cureEffect === this.spotlightCureType;
      const curable = isActiveViewer && this.canCardCurePlayer(card, p);
      const isJustDrawn = this.lastDrawnCardUids?.has(card.uid);

      let classes = 'herb-card';
      if (isSpotlightMatch) classes += ' spotlight-cure';
      else if (hasSpotlight) classes += ' dimmed-card';
      else if (curable) classes += ' can-cure';
      if (isJustDrawn) classes += ' just-drawn';

      el.className = classes;
      el.title = `${card.name} — แก้: ${card.curesLabel}`;
      el.innerHTML = `
        <img src="${card.image}" alt="${card.name}" />
        ${isSpotlightMatch || curable ? '<span class="herb-card-badge">ใช้รักษา +100!</span>' : isJustDrawn ? '<span class="herb-card-badge new-card-badge">✨ จั่วได้ใหม่!</span>' : ''}
      `;
      el.addEventListener('click', () => {
        if (this.pendingCureResolver && isSpotlightMatch) {
          const resolve = this.pendingCureResolver;
          this.pendingCureResolver = null;
          resolve({ use: true, cardIndex: index });
          return;
        }
        this.tryUseHerbCard(index);
      });
      this.dom.cardHandList.appendChild(el);
    });

    if (this.isMulti) {
      this.dom.actCountBadge.classList.remove('hidden');
      this.dom.actCountBadge.textContent = `🍲 ${p.acts.length}/${MAX_ACTS}`;
      if (tabActCount) tabActCount.textContent = `${p.acts.length}/${MAX_ACTS}`;
      if (handMobileTabs) handMobileTabs.classList.remove('hidden');
      this.dom.actHandDivider.classList.toggle('hidden', p.acts.length === 0);
      this.dom.actHandList.classList.toggle('hidden', p.acts.length === 0);
      this.dom.actHandList.innerHTML = '';

      if (p.acts.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'act-empty-msg';
        emptyMsg.textContent = 'ยังไม่มีการ์ดอาหาร/แกล้งในมือ (จะได้รับเพิ่มทุก 3 เทิร์น หรือจากช่องลูกหม่อน)';
        this.dom.actHandList.appendChild(emptyMsg);
      }

      p.acts.forEach((act, idx) => {
        // Allergy locks USING any food/prank card (while still allowing DRAWING cards!)
        const usableOnTurn =
          isActiveViewer &&
          !this.isBusy &&
          !this.interruptActive &&
          !p.hasAllergy &&
          !p.playedActThisTurn &&
          this.getValidActTargets(act.id, p.index).length > 0;
        // Off-turn 10s interrupt window ONLY allows PRANK cards (buff cards are for your own turn!)
        const usableOffTurn =
          canOffTurnInterrupt &&
          act.kind === 'prank' &&
          !this.isBusy &&
          !p.hasAllergy &&
          !this.interruptSkippedSeats.has(p.index) &&
          this.getValidActTargets(act.id, p.index).length > 0;

        const usable = usableOnTurn || usableOffTurn;
        const isJustDrawn = this.lastDrawnCardUids?.has(act.uid);

        const el = document.createElement('div');
        el.className = `act-card ${act.kind}${usable ? '' : ' disabled-act'}${usableOffTurn ? ' spotlight-cure' : ''}${isJustDrawn ? ' just-drawn' : ''}`;
        el.title = `${act.name}: ${act.text} (${act.fact})`;
        el.innerHTML = `
          <span class="act-kind-pill ${act.kind}">${act.kind === 'prank' ? '😈 แกล้ง' : '💚 ช่วย'}</span>
          ${isJustDrawn ? '<span class="herb-card-badge new-card-badge">✨ ใหม่!</span>' : ''}
          <img class="act-card-img" src="${ACT_IMAGES[act.id]}" alt="${act.name}" />
          <div class="act-card-body">
            <div class="act-card-title">${act.name}</div>
            <div class="act-card-desc">${act.text}</div>
          </div>
        `;
        el.addEventListener('click', () => {
          if (!usable) {
            soundFX.playError();
            if (p.hasAllergy) {
              this.showCenterAlert('ภูมิแพ้กำเริบ!', 'ห้ามใช้การ์ดอื่นจนกว่าจะใช้ "ผักหวานป่า" (แต่ยังกดจั่วการ์ดหาผักหวานป่าได้!)', false, 2300);
            } else if (canOffTurnInterrupt && act.kind !== 'prank') {
              this.showCenterAlert('ช่วงป่วนใช้ได้เฉพาะการ์ดแกล้ง', 'การ์ดช่วย (💚) ใช้ได้เฉพาะในตาของตัวเองครับ', false, 1900);
            } else {
              this.showCenterAlert('ยังใช้การ์ดนี้ไม่ได้', 'ใช้ได้ตาละ 1 ใบก่อนทอย (หรือการ์ดแกล้งในช่วงป่วน 10 วิของโหมดออนไลน์)', false, 1800);
            }
            return;
          }
          this.promptPlayActCard(idx, p.index, usableOffTurn);
        });
        this.dom.actHandList.appendChild(el);
      });
    } else {
      this.dom.actCountBadge.classList.add('hidden');
      if (handMobileTabs) handMobileTabs.classList.add('hidden');
      this.setMobileHandTab('herbs');
      this.dom.actHandDivider.classList.add('hidden');
      this.dom.actHandList.classList.add('hidden');
    }
  }

  setMobileHandTab(tab) {
    const drawer = this.dom.handDrawer;
    if (!drawer) return;
    drawer.dataset.activeTab = tab;
    const tHerb = document.getElementById('tab-herb-cards');
    const tAct = document.getElementById('tab-act-cards');
    if (tHerb) tHerb.classList.toggle('active', tab === 'herbs');
    if (tAct) tAct.classList.toggle('active', tab === 'acts');
  }

  // ==================== HERB CURE LOGIC (+100 POINTS!) ====================
  tryUseHerbCard(cardIndex, fromRemote = false) {
    if (!this.board.isBuildComplete || this.isGameOver || this.isBusy) return;
    if (!fromRemote && !this.canLocalControl()) {
      this.showCenterAlert('ยังไม่ถึงตาคุณ', `ตอนนี้เป็นตาของ ${this.activePlayer.name} ครับ`, false, 1600);
      return;
    }

    const p = this.activePlayer;
    const card = p.hand[cardIndex];
    if (!card) return;

    if (p.hasAllergy && card.cureEffect !== CureType.CureAllergy) {
      soundFX.playError();
      this.showCenterAlert('ภูมิแพ้กำเริบ!', "ต้องใช้การ์ด 'ผักหวานป่า' แก้ภูมิแพ้ก่อนเท่านั้น", false, 2300);
      return;
    }

    const res = this.applyCureEffect(p, card.cureEffect);
    if (res.cured) {
      if (!fromRemote && this.online?.active) {
        this.online.sendAction({ type: 'cure', cardIndex });
      }
      this.consumeHerbWithoutRefill(p, cardIndex, card.name, res.symptomName);
    } else if (card.cureEffect === CureType.CureBack5) {
      soundFX.playError();
      this.showCenterAlert('การ์ดผักแค', 'ใช้ป้องกันได้ทันทีเมื่อตกช่อง "ตาจ้า" หรือ "จุกเสียด" ครับ', false, 2200);
    } else {
      soundFX.playError();
      this.showCenterAlert('ใช้การ์ดไม่ได้', 'การ์ดไม่ตรงกับอาการ หรือร่างกายปกติดีอยู่แล้ว!', false, 1900);
    }
  }

  applyCureEffect(p, cureEffect) {
    switch (cureEffect) {
      case CureType.CureFoodPoison:
        if (p.hasFoodPoison) { p.hasFoodPoison = false; p.foodPoisonPenalty = 2; return { cured: true, symptomName: p.foodPoisonName }; }
        break;
      case CureType.CureFever:
        if (p.hasCapMoveToOne) { p.hasCapMoveToOne = false; return { cured: true, symptomName: p.capMoveName }; }
        break;
      case CureType.CureAnemia:
        if (p.requireOddRoll || p.requireEvenRoll) { p.requireOddRoll = false; p.requireEvenRoll = false; return { cured: true, symptomName: p.oddEvenName }; }
        break;
      case CureType.CureSkipTurn:
        if (p.skipNextTurn) { p.skipNextTurn = false; return { cured: true, symptomName: p.skipTurnName }; }
        break;
      case CureType.CureAllergy:
        if (p.hasAllergy) { p.hasAllergy = false; return { cured: true, symptomName: p.allergyName }; }
        break;
    }
    return { cured: false, symptomName: '' };
  }

  // Using a herbal card does NOT auto-refill! Player chooses later between Draw or Roll!
  consumeHerbWithoutRefill(p, cardIndex, cardName, symptomName) {
    p.cured++;
    this.awardPoints(p, SCORE_VALUES.CURE_AILMENT);
    p.hand.splice(cardIndex, 1);
    soundFX.playCure();
    this.markTutorialStep('cured');
    this.recordTurnEvent(`ใช้ ${cardName} รักษา${symptomName} (+${SCORE_VALUES.CURE_AILMENT} แต้ม)`);
    this.showCenterAlert(
      `✨ รักษา${symptomName}หายแล้ว! (+${SCORE_VALUES.CURE_AILMENT} แต้ม)`,
      `${p.name} ใช้ "${cardName}" สำเร็จ (เหลือการ์ดผัก ${p.hand.length} ใบ — เลือกจั่วเพิ่มหรือทอยเต๋าได้)`,
      true,
      2500
    );
    this.updatePlayProgress();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
  }

  // Turn action alternative to Rolling Dice: Draw a herbal card (or discard 1 herb/prank card if hand is full) — uses up the roll for this turn!
  async chooseDrawCardInsteadOfRoll(fromRemoteOrAI = false, syncedPayload = null) {
    if (!this.board.isBuildComplete || this.isGameOver || this.isBusy) return;
    if (!fromRemoteOrAI && (this.interruptActive || !this.canLocalControl())) return;

    const sid = this.sessionId;
    const p = this.activePlayer;
    // Note: Allergy blocks USING other cards, NOT drawing cards — players can always draw to find ผักหวานป่า!

    // In Online mode, ONLY the active player's machine runs authoritative Draw/Discard logic and broadcasts turnSync!
    if (fromRemoteOrAI && syncedPayload && this.online?.active) {
      if (syncedPayload.mode === 'draw' || syncedPayload.mode === 'discardDraw') {
        const cardKind = syncedPayload.cardKind || 'herb';
        const kindLabel = cardKind === 'act' ? 'การ์ดอาหาร/แกล้ง' : 'การ์ดผัก';
        soundFX.playCardDraw();
        this.showCenterAlert(`🃏 ${p.name} เลือกจั่ว${kindLabel} (+1 ใบ)`, 'ใช้เทิร์นนี้แทนการทอยลูกเต๋า', true, 1800);
      }
      return;
    }

    const herbFull = p.hand.length >= this.maxHandSize;
    const actFull = !this.isMulti || p.acts.length >= MAX_ACTS;

    // If at least one deck has space, draw randomly between Herbal & Prank/Food cards!
    if (!herbFull || !actFull) {
      this.isBusy = true;
      this.updateRollButtonState();

      let draw = this.drawRandomMixedCard(p);
      // If the rolled category is full while the other category still has room, draw into the open slot
      if (draw.kind === 'herb' && herbFull && !actFull) {
        draw = { kind: 'act', card: this.randomActCard() };
      } else if (draw.kind === 'act' && actFull && !herbFull) {
        draw = { kind: 'herb', card: this.randomDeckCard() };
      }

      if (!fromRemoteOrAI && this.online?.active) {
        this.online.sendAction({ type: 'drawTurn', payload: { mode: 'draw', cardKind: draw.kind, newCard: draw.card } });
      }

      if (draw.kind === 'act') p.acts.push(draw.card);
      else p.hand.push(draw.card);

      this.lastDrawnCardUids.add(draw.card.uid);
      soundFX.playCardDraw();
      if (!p.isAI) {
        this.setMobileHandTab(draw.kind === 'act' ? 'acts' : 'herbs');
        this.renderHand();
        this.showHandBriefly();
        const tray = document.querySelector('.hand-tray');
        if (tray) tray.scrollLeft = tray.scrollWidth;
      } else {
        this.renderHand();
      }

      const kindLabel = draw.kind === 'act'
        ? (draw.card.kind === 'prank' ? 'การ์ดแกล้ง' : 'การ์ดช่วยอาหารเหนือ')
        : 'การ์ดผัก';
      this.showCenterAlert(
        `🃏 ${p.name} เลือกจั่วการ์ด (+1 ใบ)`,
        `สุ่มได้${kindLabel} "${draw.card.name}" (ใช้เทิร์นนี้แทนการทอยลูกเต๋า)`,
        true,
        2200
      );
      setTimeout(() => { this.lastDrawnCardUids.clear(); this.renderHand(); }, 2400);
      await sleep(850);
      await this.finishPlayerTurn(sid);
      return;
    }

    // Both Herbal hand (5/5) AND Food/Prank hand (3/3) are FULL -> choose 1 card to discard & draw a new card into that slot!
    this.isBusy = true;
    this.updateRollButtonState();
    const chosen = await this.promptDiscardForTurnDraw(p, sid);
    if (sid !== this.sessionId) return;

    if (!chosen) {
      // Cancelled -> player can still roll!
      this.unlockTurn();
      return;
    }

    const cardKind = chosen.kind === 'act' ? 'act' : 'herb';
    const newCard = cardKind === 'act' ? this.randomActCard() : this.randomDeckCard();
    if (this.online?.active) {
      this.online.sendAction({
        type: 'drawTurn',
        payload: { mode: 'discardDraw', discardKind: chosen.kind, discardIdx: chosen.idx, cardKind, newCard },
      });
    }

    let discardedName = '';
    if (chosen.kind === 'act') {
      const [rem] = p.acts.splice(chosen.idx, 1);
      discardedName = rem?.name || 'การ์ดอาหาร';
      p.acts.push(newCard);
    } else {
      const [rem] = p.hand.splice(chosen.idx, 1);
      discardedName = rem?.name || 'การ์ดผัก';
      p.hand.push(newCard);
    }
    this.lastDrawnCardUids.add(newCard.uid);
    soundFX.playCardDraw();
    this.setMobileHandTab(cardKind === 'act' ? 'acts' : 'herbs');
    this.renderHand();
    this.showHandBriefly();
    this.showCenterAlert(
      `🃏 ทิ้ง "${discardedName}" แล้วจั่ว "${newCard.name}"!`,
      'จบเทิร์นนี้ (ไม่สามารถทอยลูกเต๋าในรอบนี้ได้)',
      true,
      2300
    );
    setTimeout(() => { this.lastDrawnCardUids.clear(); this.renderHand(); }, 2400);
    await sleep(850);
    await this.finishPlayerTurn(sid);
  }

  promptDiscardForTurnDraw(p, sid) {
    return new Promise((resolve) => {
      if (sid !== this.sessionId) return resolve(null);
      this.dom.choiceTitle.textContent = '🃏 มือเต็มแล้ว — เลือกทิ้งการ์ด 1 ใบเพื่อจั่วใหม่';
      this.dom.choiceDesc.textContent = 'เลือกทิ้งการ์ดผักเพื่อจั่วผักใหม่ หรือทิ้งการ์ดอาหาร/แกล้งเพื่อจั่วอาหาร/แกล้งใหม่ 1 ใบ (เมื่อจั่วแล้วจะทอยเต๋าในรอบนี้ไม่ได้)';
      this.dom.choiceCards.innerHTML = '';
      this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-cancel-discard">ยกเลิก (กลับไปทอยลูกเต๋า)</button>`;

      p.hand.forEach((c, idx) => {
        const el = document.createElement('div');
        el.className = 'modal-card-option';
        el.innerHTML = `<img src="${c.image}" alt="${c.name}" /><div class="modal-card-caption">ทิ้ง ${c.name}</div>`;
        el.onclick = () => {
          soundFX.playCardSelect();
          this.dom.choiceModal.classList.add('hidden');
          resolve({ kind: 'herb', idx });
        };
        this.dom.choiceCards.appendChild(el);
      });

      if (this.isMulti && p.acts.length > 0) {
        p.acts.forEach((a, idx) => {
          const el = document.createElement('div');
          el.className = 'modal-card-option';
          el.innerHTML = `<img src="${ACT_IMAGES[a.id]}" alt="${a.name}" style="height:130px" /><div class="modal-card-caption">ทิ้ง 🍲 ${a.name}</div>`;
          el.onclick = () => {
            soundFX.playCardSelect();
            this.dom.choiceModal.classList.add('hidden');
            resolve({ kind: 'act', idx });
          };
          this.dom.choiceCards.appendChild(el);
        });
      }

      document.getElementById('btn-cancel-discard').onclick = () => {
        soundFX.playButtonClick();
        this.dom.choiceModal.classList.add('hidden');
        resolve(null);
      };
      this.dom.choiceModal.classList.remove('hidden');
    });
  }

  // ==================== NORTHERN FOOD ACTION CARDS ====================
  getValidActTargets(actId, actorIdx) {
    const def = ACT_CARDS[actId];
    const actor = this.players[actorIdx];
    const targets = [];
    this.players.forEach((t, idx) => {
      if (t.finished) return;
      if (def.target === 'other' && idx === actorIdx) return;
      if (def.target === 'self' && idx !== actorIdx) return;
      let ok = false;
      switch (actId) {
        case 'laab': ok = !t.hasFoodPoison; break;
        case 'khaep': ok = t.tileIndex > 0; break;
        case 'kad': ok = t.hand.length > 0 && actor.hand.length < this.maxHandBonus; break;
        case 'samrap': ok = t.tileIndex !== actor.tileIndex; break;
        case 'kaengkhae': ok = this.hasAnyAilment(t); break;
        case 'namphrik': ok = !t.shield; break;
        case 'khaonueng': ok = !t.boost; break;
        case 'khantok': ok = t.hand.length < this.maxHandBonus || actor.hand.length < this.maxHandBonus; break;
      }
      if (ok) targets.push(idx);
    });
    return targets;
  }

  promptPlayActCard(actIndex, actorIdx = this.currentTurn, isOffTurnInterrupt = false) {
    const actor = this.players[actorIdx];
    const act = actor.acts[actIndex];
    if (!act || actor.hasAllergy) return;
    if (isOffTurnInterrupt && (!this.interruptActive || act.kind !== 'prank')) return;
    const validTargets = this.getValidActTargets(act.id, actorIdx);
    if (validTargets.length === 0) return;

    this.isPickingInterruptTarget = Boolean(isOffTurnInterrupt);
    soundFX.playCardSelect();
    this.dom.choiceTitle.textContent = `🍲 ${act.name} (${act.kind === 'prank' ? 'การ์ดแกล้ง' : 'การ์ดช่วย'})`;
    this.dom.choiceDesc.textContent = act.text;
    this.dom.choiceCards.innerHTML = `
      <div class="fact-box">💡 <strong>เกร็ดโภชนาการล้านนา:</strong> ${act.fact}</div>
      <div class="target-btn-list" id="act-target-list"></div>
    `;
    this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-cancel-act">ยกเลิก</button>`;

    const listEl = document.getElementById('act-target-list');
    validTargets.forEach((tIdx) => {
      const t = this.players[tIdx];
      const btn = document.createElement('button');
      btn.className = 'target-player-btn';
      btn.innerHTML = `
        <span><span class="player-color-swatch" style="display:inline-block;vertical-align:middle;margin-right:8px;background:${t.color}"></span>${t.name}${tIdx === actorIdx ? ' (ตัวเอง)' : ''}</span>
        <span>ช่อง #${t.tileIndex + 1}${t.shield && act.kind === 'prank' ? ' 🛡️' : ''}</span>
      `;
      btn.onclick = () => {
        this.isPickingInterruptTarget = false;
        this.dom.choiceModal.classList.add('hidden');
        if (isOffTurnInterrupt && !this.interruptActive) {
          soundFX.playError();
          this.showCenterAlert('หมดช่วงป่วน 10 วินาทีแล้ว!', 'ไม่สามารถใช้การ์ดแกล้งย้อนหลังได้', false, 1800);
          return;
        }
        this.executeActCard(actIndex, tIdx, false, null, actorIdx, isOffTurnInterrupt);
      };
      listEl.appendChild(btn);
    });

    document.getElementById('btn-cancel-act').onclick = () => {
      soundFX.playButtonClick();
      this.isPickingInterruptTarget = false;
      this.dom.choiceModal.classList.add('hidden');
    };
    this.dom.choiceModal.classList.remove('hidden');
  }

  async executeActCard(actIndex, targetIndex, fromRemote = false, syncedMeta = null, actorIdx = this.currentTurn, isOffTurnInterrupt = false) {
    const sid = this.sessionId;
    const actor = this.players[actorIdx];
    const target = this.players[targetIndex];
    const act = actor?.acts[actIndex];
    if (!act || !target) return;
    if (!fromRemote && actor.hasAllergy) return;
    if (!fromRemote && isOffTurnInterrupt && !this.interruptActive) return;

    this.isBusy = true;
    this.updateRollButtonState();

    const meta = syncedMeta || {
      stealIdx: target.hand.length ? Math.floor(Math.random() * target.hand.length) : 0,
      cardForActor: this.randomDeckCard(),
      cardForTarget: this.randomDeckCard(),
    };
    if (!fromRemote && this.online?.active) {
      this.online.sendAction({ type: 'act', actorIdx, actIndex, targetIndex, meta, isOffTurnInterrupt });
    }

    actor.acts.splice(actIndex, 1);
    actor.actsPlayed++;
    this.awardPoints(actor, SCORE_VALUES.PLAY_FOOD_CARD);
    if (!isOffTurnInterrupt) {
      actor.playedActThisTurn = true;
    } else if (this.online?.active) {
      // Mark this seat as having acted during the interrupt window (don't finish window until animation completes!)
      this.interruptSkippedSeats.add(actorIdx);
      if (actorIdx === this.online.mySeat) {
        this.dom.btnSkipInterrupt.disabled = true;
        this.dom.btnSkipInterrupt.textContent = '✓ ใช้การ์ดป่วนแล้ว';
      }
    }

    if (act.kind === 'prank' && target.shield) {
      target.shield = false;
      soundFX.playCure();
      this.showCenterAlert(
        '🛡️ น้ำพริกหนุ่มผักนึ่งป้องกันไว้ได้!',
        `เกราะของ ${target.name} กันการ์ด "${act.name}" จาก ${actor.name} สำเร็จ!`,
        true,
        2400
      );
      await sleep(650);
    } else {
      switch (act.id) {
        case 'laab':
          target.hasFoodPoison = true;
          target.foodPoisonPenalty = 2;
          target.foodPoisonName = 'อาหารเป็นพิษ (โดนแกล้งลาบดิบ)';
          soundFX.playBad();
          this.showCenterAlert(`😈 ${actor.name} ใช้ลาบดิบแกล้ง ${target.name}!`, `${target.name} ติดอาหารเป็นพิษ (-2 แต้มทุกตาจนกว่าจะใช้ผักเฮือดแก้!)`, false, 2400);
          this.renderPlayersPanel();
          this.renderAilments();
          // Trigger urgent 8-second countdown cure reaction if victim holds ผักเฮือด!
          if (!target.isAI) {
            await sleep(550);
            await this.offerAilmentCureIfAvailable({
              pIdx: targetIndex,
              ailmentTitle: 'โดนแกล้ง! อาหารเป็นพิษ (ลาบดิบ)',
              ailmentDesc: 'รีบหยิบการ์ด "ผักเฮือด" มาแก้ก่อนหมดเวลา! (ไม่งั้นจะติด -2 แต้มทุกตาจนกว่าจะแก้)',
              requiredCure: CureType.CureFoodPoison,
              sid,
              countdownSeconds: 8,
            });
          }
          break;

        case 'khaep': {
          soundFX.playBad();
          const back = Math.min(3, target.tileIndex);
          this.showCenterAlert(`😈 ${actor.name} ใช้แคบหมูถุงใหญ่! (+50 แต้ม)`, `${target.name} ตัวหนัก ถอยหลัง ${back} ช่อง!`, false, 2100);
          await sleep(450);
          await this.movePlayerSteps(targetIndex, -back, true, sid, 1, false);
          if (sid !== this.sessionId) return;
          break;
        }

        case 'kad': {
          if (target.hand.length > 0) {
            const idx = Math.min(meta.stealIdx || 0, target.hand.length - 1);
            const [stolen] = target.hand.splice(idx, 1);
            actor.hand.push(stolen);
            soundFX.playCardDraw();
            this.showCenterAlert(`😈 ${actor.name} ใช้แอ่วกาดเช้า! (+50 แต้ม)`, `หยิบการ์ด "${stolen.name}" จากมือของ ${target.name}`, false, 2300);
          }
          break;
        }

        case 'samrap': {
          const oldA = actor.tileIndex;
          const oldT = target.tileIndex;
          actor.tileIndex = oldT;
          target.tileIndex = oldA;
          soundFX.playTargetHighlight();
          this.showCenterAlert(`🔀 ${actor.name} ใช้สลับสำรับ! (+50 แต้ม)`, `สลับตำแหน่งกับ ${target.name} ทันที!`, false, 2200);
          this.syncAllPawnPositions();
          await sleep(500);
          break;
        }

        case 'kaengkhae':
          target.hasFoodPoison = false;
          target.foodPoisonPenalty = 2;
          target.hasCapMoveToOne = false;
          target.requireOddRoll = false;
          target.requireEvenRoll = false;
          target.hasAllergy = false;
          target.skipNextTurn = false;
          soundFX.playCure();
          this.showCenterAlert(`🍲 ${actor.name} ใช้แกงแค! (+50 แต้ม)`, `รักษาอาการป่วยทั้งหมดของ ${target.name} หายสนิท!`, true, 2300);
          break;

        case 'namphrik':
          target.shield = true;
          soundFX.playGood();
          this.showCenterAlert(`🛡️ ${actor.name} ใช้น้ำพริกหนุ่มผักนึ่ง! (+50 แต้ม)`, 'ได้เกราะป้องกันการ์ดแกล้ง 1 ครั้ง', true, 2200);
          break;

        case 'khaonueng':
          target.boost = 2;
          soundFX.playGood();
          this.showCenterAlert(`⚡ ${actor.name} ใช้ข้าวนึ่ง! (+50 แต้ม)`, `${target.name} ทอยลูกเต๋าครั้งหน้า +2 แต้ม!`, true, 2200);
          break;

        case 'khantok':
          if (actor.hand.length < this.maxHandBonus) actor.hand.push(meta.cardForActor || this.randomDeckCard());
          if (target.hand.length < this.maxHandBonus) target.hand.push(meta.cardForTarget || this.randomDeckCard());
          soundFX.playGood();
          this.showCenterAlert(`🍲 ${actor.name} ใช้ล้อมวงขันโตก! (+50 แต้ม)`, `${actor.name} และ ${target.name} ได้การ์ดสมุนไพรเพิ่มคนละ 1 ใบ!`, true, 2300);
          break;
      }
    }

    this.isBusy = false;
    this.updatePlayProgress();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
    this.updateRollButtonState();

    // Broadcast mid-turn state patch after local actor finishes executing a prank/food card so all clients stay 100% synced
    if (!fromRemote && this.online?.active) {
      this.online.sendAction({ type: 'statePatch', snapshot: this.exportSyncSnapshot() });
    }

    // Now that the off-turn prank animation is finished, close interrupt window if all off-turn seats are done!
    if (isOffTurnInterrupt && this.online?.active && this.interruptActive) {
      this.recordInterruptSkip(actorIdx);
    }
  }

  // ==================== DICE & MOVEMENT ====================
  computeDestinationIndex(startIndex, deltaSteps) {
    if (deltaSteps === 0 || this.board.path.length === 0) return startIndex;
    let idx = startIndex;
    let dir = deltaSteps > 0 ? 1 : -1;
    const total = Math.abs(deltaSteps);
    for (let i = 0; i < total; i++) {
      let next = idx + dir;
      if (next < 0) { next = 0; dir = 1; }
      else if (next >= this.board.path.length) { dir = -1; next = Math.max(0, idx + dir); }
      idx = next;
    }
    return idx;
  }

  async rollDiceTurn(forcedRoll = null, fromRemote = false, remoteSeat = null) {
    if (!this.board.isBuildComplete || this.isGameOver) return;
    if (!fromRemote) {
      if (this.isBusy || this.dice.isRolling || this.dice.isLocked) return;
      if (this.interruptActive || !this.canLocalControl()) return;
    } else {
      // Remote roll from the authoritative active player: never drop it due to lingering animation state!
      this.dice.hideImmediately();
      this.gameScene.hideLandingRing();
      if (typeof remoteSeat === 'number' && remoteSeat >= 0 && remoteSeat < this.players.length) {
        this.currentTurn = remoteSeat;
        this.gameScene.setActivePlayer(remoteSeat);
      }
    }

    const sid = this.sessionId;
    this.isBusy = true;
    this.updateRollButtonState();

    const rollValue = forcedRoll ?? rollFairDie1to6();
    const pIdx = this.currentTurn;
    if ((!fromRemote || (this.online?.role === 'host' && this.activePlayer?.isAI)) && this.online?.active) {
      this.online.sendAction({ type: 'roll', seat: pIdx, rolled: rollValue });
    }

    this.markTutorialStep('rolled');

    const pawn = this.gameScene.playerPawns[pIdx];
    const origin = pawn ? pawn.position.clone() : new THREE.Vector3(0, 0.5, 0);

    const rolled = await this.dice.roll(origin, rollValue);
    if (sid !== this.sessionId) return;
    if (rolled == null) {
      if (!fromRemote) this.unlockTurn();
      return;
    }

    this.dice.isLocked = true;
    this.activePlayer.rolls++;
    this.showDiceBadge(rolled);

    await this.handleRolledValue(pIdx, rolled, sid, fromRemote);
  }

  recordTurnEvent(msg) {
    if (!msg) return;
    if (!this.turnEventLog) this.turnEventLog = [];
    if (this.turnEventLog.length < 3) this.turnEventLog.push(msg);
  }

  hideDiceBadge() {
    if (this.diceBadgeTimer) {
      clearTimeout(this.diceBadgeTimer);
      this.diceBadgeTimer = null;
    }
    this.dom.diceBadge?.classList.add('hidden');
  }

  showDiceBadge(val) {
    this.dom.diceResultNum.textContent = String(val);
    this.dom.diceBadge.classList.remove('hidden');
    if (this.diceBadgeTimer) clearTimeout(this.diceBadgeTimer);
    this.diceBadgeTimer = setTimeout(() => {
      this.dom.diceBadge.classList.add('hidden');
    }, 2600);
  }

  async handleRolledValue(pIdx, diceValue, sid, fromRemote = false) {
    const p = this.players[pIdx];
    const isHostControllingBot = this.online?.active && this.online.role === 'host' && p.isAI;
    const isRemoteObserver = fromRemote && this.online?.active && pIdx !== this.online.mySeat && !isHostControllingBot;

    if (p.skipNextTurn) {
      p.skipNextTurn = false;
      soundFX.playBad();
      this.recordTurnEvent('ติดสถานะข้ามเทิร์น (งดเดิน)');
      this.showCenterAlert(`${p.name} ติดสถานะข้ามเทิร์น!`, `ตานี้ถูกงดเดิน (แต้มลูกเต๋า ${diceValue} เป็นโมฆะ)`, false, 2200);
      this.renderPlayersPanel();
      this.renderAilments();
      if (!isRemoteObserver) await this.finishPlayerTurn(sid);
      return;
    }

    // Persistent Odd Roll requirement (remains until cured with ผักกูด!)
    if (p.requireOddRoll) {
      if (diceValue % 2 === 0) {
        soundFX.playBad();
        this.recordTurnEvent(`โลหิตจาง ทอยได้ ${diceValue} (เลขคู่) เดินไม่ได้`);
        this.showCenterAlert('เดินไม่ได้! (โลหิตจางยังไม่หาย)', `${p.name} ทอยได้ ${diceValue} (เลขคู่) ต้องได้ 'เลขคี่' หรือใช้ผักกูดแก้!`, false, 2300);
        if (!isRemoteObserver) await this.finishPlayerTurn(sid);
        return;
      }
    }

    // Persistent Even Roll requirement (remains until cured with ผักกูด!)
    if (p.requireEvenRoll) {
      if (diceValue % 2 !== 0) {
        soundFX.playBad();
        this.recordTurnEvent(`หน้ามืด ทอยได้ ${diceValue} (เลขคี่) เดินไม่ได้`);
        this.showCenterAlert('เดินไม่ได้! (หน้ามืดยังไม่หาย)', `${p.name} ทอยได้ ${diceValue} (เลขคี่) ต้องได้ 'เลขคู่' หรือใช้ผักกูดแก้!`, false, 2300);
        if (!isRemoteObserver) await this.finishPlayerTurn(sid);
        return;
      }
    }

    let stepsToMove = diceValue;
    if (p.boost > 0) {
      stepsToMove += p.boost;
      const b = p.boost;
      p.boost = 0;
      this.showCenterAlert(`⚡ ข้าวนึ่งทำงาน (+${b})!`, `จาก ${diceValue} แต้ม กลายเป็นเดิน ${stepsToMove} ช่อง!`, true, 1600);
    }

    // Persistent Fever / CapMoveToOne (keeps capping movement to 1 until cured with ผักฮอบแฮบ!)
    if (p.hasCapMoveToOne) {
      stepsToMove = 1;
      this.showCenterAlert(`🤒 ติดอาการ${p.capMoveName} (ยังไม่หาย!)`, 'เดินได้เพียง 1 ช่องจนกว่าจะใช้ "ผักฮอบแฮบ" แก้!', false, 1800);
    } else if (p.hasFoodPoison) {
      // Persistent Food Poison (keeps subtracting penalty until cured with ผักเฮือด!)
      const pen = p.foodPoisonPenalty;
      stepsToMove = Math.max(0, stepsToMove - pen);
      this.showCenterAlert(`🤢 ${p.foodPoisonName} (-${pen} แต้ม!)`, `เหลือเดินได้ ${stepsToMove} ช่อง (ติดค้างจนกว่าจะใช้ "ผักเฮือด" แก้!)`, false, 1800);
    }

    // Remote observers animate the pawn hop visually, then wait for authoritative turnSync from active player!
    await this.movePlayerSteps(pIdx, stepsToMove, !isRemoteObserver, sid, 0, !isRemoteObserver);
  }

  async movePlayerSteps(pIdx, deltaSteps, checkTileEffects, sid, chainDepth = 0, endTurnAfter = true) {
    if (sid !== this.sessionId) return;
    const p = this.players[pIdx];
    const pawn = this.gameScene.playerPawns[pIdx];

    if (deltaSteps === 0 || this.board.path.length === 0) {
      if (endTurnAfter) await this.finishPlayerTurn(sid);
      return;
    }

    const myMoveToken = ++this.moveAnimToken;

    const destIdx = this.computeDestinationIndex(p.tileIndex, deltaSteps);
    const destTile = this.board.path[destIdx];
    if (destTile) {
      this.gameScene.showLandingRing(destTile.worldPos);
      soundFX.playTargetHighlight();
      await sleep(380);
      if (sid !== this.sessionId || myMoveToken !== this.moveAnimToken) return;
    }

    let direction = deltaSteps > 0 ? 1 : -1;
    const totalSteps = Math.abs(deltaSteps);
    const hopDuration = 205;
    const hopHeight = 1.65;

    for (let step = 0; step < totalSteps; step++) {
      if (sid !== this.sessionId || myMoveToken !== this.moveAnimToken) return;

      let nextIndex = p.tileIndex + direction;
      if (nextIndex < 0) { nextIndex = 0; direction = 1; }
      if (nextIndex >= this.board.path.length) {
        direction = -1;
        nextIndex = Math.max(0, p.tileIndex + direction);
        this.showCenterAlert('แต้มเกินเส้นชัย!', 'ตัวละครเด้งถอยหลังกลับ', false, 1400);
      }

      const startPos = pawn.position.clone();
      p.tileIndex = nextIndex;
      p.stepsWalked++;

      const indices = this.players.map((pl) => pl.tileIndex);
      const off = this.gameScene.getPawnTileOffset(pIdx, indices);
      const tilePos = this.board.path[nextIndex].worldPos;
      const targetPos = new THREE.Vector3(tilePos.x + off.x, tilePos.y, tilePos.z + off.z);

      // Face cartoon character in direction of hop!
      const dx = targetPos.x - startPos.x;
      const dz = targetPos.z - startPos.z;
      if (Math.hypot(dx, dz) > 0.05) {
        pawn.rotation.y = Math.atan2(dx, dz);
      }

      soundFX.playHop(step);
      await this.animatePawnHop(pawn, startPos, targetPos, hopDuration, hopHeight, sid, myMoveToken);
      if (sid !== this.sessionId || myMoveToken !== this.moveAnimToken) return;

      this.syncAllPawnPositions();
      this.updatePlayProgress();
      this.renderPlayersPanel();
      await sleep(65);
    }

    await sleep(220);
    if (sid !== this.sessionId || myMoveToken !== this.moveAnimToken) return;
    this.gameScene.hideLandingRing();

    const landedTile = this.board.path[p.tileIndex];
    if (landedTile && landedTile.def.isGoal) {
      if (checkTileEffects) {
        await this.handlePlayerReachedGoal(p, sid);
      }
      return;
    }

    if (checkTileEffects && chainDepth < 5) {
      await this.resolveLandedTile(pIdx, landedTile, sid, chainDepth, endTurnAfter);
    } else if (endTurnAfter) {
      await this.finishPlayerTurn(sid);
    }
  }

  animatePawnHop(pawn, startPos, endPos, durationMs, hopHeight, sid, moveToken = this.moveAnimToken) {
    return new Promise((resolve) => {
      if (pawn.userData) pawn.userData.isHopping = true;
      const startTime = performance.now();
      const stepFrame = (now) => {
        if (sid !== this.sessionId || moveToken !== this.moveAnimToken) {
          if (pawn.userData) pawn.userData.isHopping = false;
          return resolve();
        }
        const t = Math.min(1, (now - startTime) / durationMs);
        const pos = new THREE.Vector3().lerpVectors(startPos, endPos, t);
        pos.y += Math.sin(t * Math.PI) * hopHeight;
        pawn.position.copy(pos);
        if (t < 1) requestAnimationFrame(stepFrame);
        else {
          pawn.position.copy(endPos);
          if (pawn.userData) pawn.userData.isHopping = false;
          resolve();
        }
      };
      requestAnimationFrame(stepFrame);
    });
  }

  // ==================== GOAL REACHED & SCOREBOARD WHEN ALL FINISH ====================
  async handlePlayerReachedGoal(p, sid) {
    if (!p.finished) {
      p.finished = true;
      this.finishedCount++;
      p.finishRank = this.finishedCount;
      const rankBonus = SCORE_VALUES.FINISH_RANK_BONUS[p.finishRank - 1] || 50;
      this.awardPoints(p, rankBonus);
      soundFX.playWin();
      this.markTutorialStep('finished');
      this.gameScene.triggerPinkGuy(); // Funny celebration cameo!

      this.showCenterAlert(
        `🏁 ${p.name} เข้าเส้นชัยอันดับที่ ${p.finishRank}!`,
        `ได้รับโบนัสเข้าเส้นชัย +${rankBonus} แต้ม (รวม ${p.score} แต้ม)`,
        true,
        2600
      );
      this.renderPlayersPanel();
      await sleep(1200);
      if (sid !== this.sessionId) return;
    }

    // Check if EVERY player has finished!
    const allFinished = this.players.every((pl) => pl.finished);
    if (allFinished) {
      if (this.online?.active && this.currentTurn === this.online.mySeat) {
        this.isGameOver = true;
        this.onlineTurnSeq++;
        this.online.sendAction({ type: 'turnSync', snapshot: this.exportSyncSnapshot() });
      }
      this.showScoreboard();
    } else {
      await this.finishPlayerTurn(sid);
    }
  }

  forceShowScoreboard() {
    if (this.isGameOver) return;
    this.showScoreboard();
  }

  showScoreboard() {
    this.isGameOver = true;
    this.isBusy = false;
    this.dice.isLocked = true;
    this.clearInterruptWindow();
    this.updateRollButtonState();
    soundFX.playWin();

    // Rank by total score descending (tie-break by finishRank)
    const ranked = [...this.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ra = a.finishRank || 99;
      const rb = b.finishRank || 99;
      return ra - rb;
    });

    const topWinner = ranked[0];
    this.dom.winTitle.textContent =
      this.gameMode === 'tutorial'
        ? '🎓 ผ่านโหมดฝึกสอนแล้ว!'
        : this.isMulti
          ? `🏆 แชมป์คะแนนสูงสุด: ${topWinner.name}!`
          : `🏆 เข้าเส้นชัยแล้ว! (${topWinner.score} แต้ม)`;

    this.dom.winSummary.textContent =
      this.gameMode === 'tutorial'
        ? 'คุณเรียนรู้กติกาครบถ้วนแล้ว พร้อมลงสนามจริง!'
        : 'สรุปคะแนนรวมของทุกคนหลังจบการแข่งขัน (แก้สถานะ +100, ไม่เปลี่ยนการ์ด +100, เข้าเส้นชัยรับโบนัส)';

    const medals = ['🥇', '🥈', '🥉', '🎖️'];
    this.dom.scoreboardTable.innerHTML = ranked
      .map(
        (p, i) => `
        <div class="sb-row${i === 0 ? ' sb-first' : ''}">
          <div class="sb-left">
            <span class="sb-medal">${medals[i] || '🏅'}</span>
            <span class="player-color-swatch" style="background:${p.color}"></span>
            <div>
              <strong>${p.name}${p.isAI ? ' 🤖' : ''}</strong>
              <small>เข้าเส้นชัย #${p.finishRank || '-'} • แก้อาการ ${p.cured} ครั้ง • ไม่เปลี่ยนการ์ด ${p.keepHandCount} ครั้ง</small>
            </div>
          </div>
          <div class="sb-score">${p.score} <span>แต้ม</span></div>
        </div>`
      )
      .join('');

    // Deposit human player's points into persistent localStorage Bank for Skin Shop (NEVER in Tutorial mode!)
    if (this.gameMode === 'tutorial') {
      this.dom.winBankMsg.textContent = `🎓 โหมดฝึกสอนไม่สะสมแต้มซื้อสกิน • เล่นโหมด Solo หรือ Online เพื่อเก็บแต้มปลดล็อกสกินได้เลย! (แต้มสะสมปัจจุบัน: ${profileManager.data.points} แต้ม)`;
    } else {
      const myPlayer = this.online?.active && this.online.mySeat >= 0
        ? this.players[this.online.mySeat]
        : this.players[0];
      const earned = myPlayer ? myPlayer.score : 0;
      if (earned > 0) {
        profileManager.addPoints(earned);
      }
      this.dom.winBankMsg.textContent = `💰 สะสมเข้ากระเป๋า +${earned} แต้ม • แต้มสะสมทั้งหมดของคุณ: ${profileManager.data.points} แต้ม (ใช้ปลดล็อกสกินได้ที่หน้าแรก!)`;
    }
    this.dom.winModal.classList.remove('hidden');
  }

  // ==================== CURE PROMPT + HAND SPOTLIGHT (WITH OPTIONAL PRANK COUNTDOWN!) ====================
  async offerAilmentCureIfAvailable({ pIdx, ailmentTitle, ailmentDesc, requiredCure, sid, isInstantBack5 = false, countdownSeconds = 0 }) {
    if (sid !== this.sessionId) return false;
    const p = this.players[pIdx];

    if (p.hasAllergy && requiredCure !== CureType.CureAllergy) {
      soundFX.playAilmentAlert();
      this.showCenterAlert(`⚠️ ${p.name}: ${ailmentTitle}`, `${ailmentDesc} (ติดภูมิแพ้ ต้องใช้ผักหวานป่าก่อน)`, false, 2400);
      return false;
    }

    const matchIdx = p.hand.findIndex((c) => c.cureEffect === requiredCure);

    // AI auto-cures immediately if holding matching card!
    if (p.isAI) {
      if (matchIdx !== -1) {
        const usedCard = p.hand[matchIdx];
        if (!isInstantBack5) this.applyCureEffect(p, requiredCure);
        this.consumeHerbWithoutRefill(p, matchIdx, usedCard.name, ailmentTitle);
        await sleep(650);
        return true;
      }
      soundFX.playAilmentAlert();
      this.showCenterAlert(`⚠️ ${p.name}: ${ailmentTitle}`, ailmentDesc, false, 2100);
      return false;
    }

    const isLocallyControlled = !this.online?.active || pIdx === this.online.mySeat;
    if (matchIdx === -1 || !isLocallyControlled) {
      soundFX.playAilmentAlert();
      this.showCenterAlert(`⚠️ ${p.name}: ${ailmentTitle}`, ailmentDesc, false, 2400);
      return false;
    }

    const matchCard = p.hand[matchIdx];
    soundFX.playAilmentAlert();

    this.spotlightCureType = requiredCure;
    this.setHandExpanded(true);
    this.renderHand();

    this.dom.curePromptTitle.textContent = `⚠️ ${p.name}: ${ailmentTitle}`;
    this.dom.curePromptDesc.textContent = ailmentDesc;
    this.dom.curePromptImg.src = matchCard.image;
    this.dom.curePromptCardName.textContent = `การ์ด: ${matchCard.name} (+${SCORE_VALUES.CURE_AILMENT} แต้ม!)`;
    this.dom.curePromptCardSub.textContent = isInstantBack5
      ? 'ใช้ตอนนี้เพื่อป้องกันการถอยหลังทันทีและรับ +100 แต้ม!'
      : 'คุณมีการ์ดนี้ในมือ! กดใช้รักษาทันทีเพื่อรับ +100 แต้ม (ไม่เติมการ์ดอัตโนมัติ)';
    this.dom.btnCureNow.textContent = `✨ ใช้ ${matchCard.name} รักษาเลย (+100)`;
    this.dom.btnCureLater.textContent = isInstantBack5 ? 'ไม่ใช้ (ยอมถอยหลัง)' : 'เก็บการ์ดไว้ก่อน';

    let timerHandle = null;
    if (countdownSeconds > 0 && this.dom.curePromptTimer) {
      let left = countdownSeconds;
      this.dom.curePromptTimer.textContent = `⏱️ รีบแก้ใน ${left} วิ!`;
      this.dom.curePromptTimer.classList.remove('hidden');
      timerHandle = setInterval(() => {
        left--;
        soundFX.playButtonClick();
        if (left > 0) {
          this.dom.curePromptTimer.textContent = `⏱️ รีบแก้ใน ${left} วิ!`;
        } else {
          clearInterval(timerHandle);
          timerHandle = null;
          if (this.pendingCureResolver) {
            const r = this.pendingCureResolver;
            this.pendingCureResolver = null;
            r({ use: false });
          }
        }
      }, 1000);
    } else if (this.dom.curePromptTimer) {
      this.dom.curePromptTimer.classList.add('hidden');
    }

    const decision = await new Promise((resolve) => {
      this.pendingCureResolver = resolve;
      this.dom.btnCureNow.onclick = () => {
        if (!this.pendingCureResolver) return;
        const r = this.pendingCureResolver;
        this.pendingCureResolver = null;
        r({ use: true, cardIndex: matchIdx });
      };
      this.dom.btnCureLater.onclick = () => {
        if (!this.pendingCureResolver) return;
        const r = this.pendingCureResolver;
        this.pendingCureResolver = null;
        r({ use: false });
      };
      this.dom.curePrompt.classList.remove('hidden');
    });

    if (timerHandle) clearInterval(timerHandle);
    if (this.dom.curePromptTimer) this.dom.curePromptTimer.classList.add('hidden');
    this.dom.curePrompt.classList.add('hidden');
    this.spotlightCureType = null;

    if (sid !== this.sessionId) return false;

    if (decision.use) {
      const idx = decision.cardIndex ?? matchIdx;
      const usedCard = p.hand[idx];
      if (this.online?.active) {
        this.online.sendAction({ type: 'cure', cardIndex: idx });
      }
      if (!isInstantBack5) this.applyCureEffect(p, requiredCure);
      this.consumeHerbWithoutRefill(p, idx, usedCard.name, ailmentTitle);
      return true;
    } else {
      soundFX.playButtonClick();
      this.renderHand();
      return false;
    }
  }

  async resolveLandedTile(pIdx, tile, sid, chainDepth = 0, endTurnAfter = true) {
    const p = this.players[pIdx];
    if (!tile || tile.def.effectType === TileEffectType.None) {
      if (endTurnAfter) await this.finishPlayerTurn(sid);
      return;
    }

    const title = tile.def.name || 'สถานะผิดปกติ';
    const floorMod = tile.floorEffect;
    const multiplier = floorMod === FloorEffectType.DoubleEffect ? 2 : 1;
    const isInverted = floorMod === FloorEffectType.InvertGoodToBad;
    const x2Tag = multiplier > 1 ? '[×2] ' : '';
    this.recordTurnEvent(`ตกช่อง ${isInverted ? '🔮[พลิกผัน] ' : x2Tag}${title}`);

    switch (tile.def.effectType) {
      case TileEffectType.FoodPoisonMinus2:
        if (isInverted) {
          soundFX.playGood();
          this.showCenterAlert(`🔮 [พลิกผัน] ${title}`, 'กลายเป็นเดินหน้าเพิ่ม 2 ช่อง!', true, 1800);
          await sleep(500);
          await this.movePlayerSteps(pIdx, 2, true, sid, chainDepth + 1, endTurnAfter);
          return;
        }
        p.hasFoodPoison = true;
        p.foodPoisonPenalty = 2 * multiplier;
        p.foodPoisonName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: `${x2Tag}${title}`,
          ailmentDesc: `ทอยลูกเต๋าครั้งต่อไป -${p.foodPoisonPenalty} แต้ม!`,
          requiredCure: CureType.CureFoodPoison,
          sid,
        });
        break;

      case TileEffectType.CapMoveToOne:
        if (isInverted) {
          soundFX.playGood();
          this.showCenterAlert(`🔮 [พลิกผัน] ${title}`, 'กลายเป็นเดินหน้าเพิ่ม 2 ช่อง!', true, 1800);
          await sleep(500);
          await this.movePlayerSteps(pIdx, 2, true, sid, chainDepth + 1, endTurnAfter);
          return;
        }
        p.hasCapMoveToOne = true;
        p.capMoveName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: title,
          ailmentDesc: 'ทอยได้เท่าไหร่ เดินได้ไม่เกิน 1 ช่อง!',
          requiredCure: CureType.CureFever,
          sid,
        });
        break;

      case TileEffectType.RequireOddRoll:
        if (isInverted) {
          soundFX.playGood();
          await this.grantDrawCards(pIdx, 1, `🔮 [พลิกผัน] ${title}`, 'กลายเป็นได้จั่วการ์ดเพิ่ม 1 ใบ!', sid);
          break;
        }
        p.requireOddRoll = true;
        p.oddEvenName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: title,
          ailmentDesc: 'ต้องทอยให้ได้ "เลขคี่" เท่านั้นจึงจะเดินได้!',
          requiredCure: CureType.CureAnemia,
          sid,
        });
        break;

      case TileEffectType.RequireEvenRoll:
        if (isInverted) {
          soundFX.playGood();
          await this.grantDrawCards(pIdx, 1, `🔮 [พลิกผัน] ${title}`, 'กลายเป็นได้จั่วการ์ดเพิ่ม 1 ใบ!', sid);
          break;
        }
        p.requireEvenRoll = true;
        p.oddEvenName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: title,
          ailmentDesc: 'ต้องทอยให้ได้ "เลขคู่" เท่านั้นจึงจะเดินได้!',
          requiredCure: CureType.CureAnemia,
          sid,
        });
        break;

      case TileEffectType.AllergyBlockCard:
        if (isInverted) {
          soundFX.playGood();
          await this.grantDrawCards(pIdx, 1, `🔮 [พลิกผัน] ${title}`, 'กลายเป็นได้จั่วการ์ดเพิ่ม 1 ใบ!', sid);
          break;
        }
        p.hasAllergy = true;
        p.allergyName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: title,
          ailmentDesc: 'ติดสถานะภูมิแพ้! ห้ามใช้การ์ดอื่นจนกว่าจะใช้ "ผักหวานป่า" (แต่ยังจั่วการ์ดได้!)',
          requiredCure: CureType.CureAllergy,
          sid,
        });
        break;

      case TileEffectType.SkipOneTurn:
        if (isInverted) {
          soundFX.playGood();
          this.showCenterAlert(`🔮 [พลิกผัน] ${title}`, `${p.name} ได้ทอยลูกเต๋าฟรีอีกครั้ง!`, true, 1800);
          await sleep(1000);
          if (sid !== this.sessionId) return;
          this.unlockTurn();
          if (p.isAI) await this.runAITurn(sid);
          else if (this.canLocalControl()) this.rollDiceTurn();
          return;
        }
        p.skipNextTurn = true;
        p.skipTurnName = title;
        this.renderPlayersPanel();
        this.renderAilments();
        await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: title,
          ailmentDesc: 'หยุดเดิน 1 เทิร์นในรอบถัดไป!',
          requiredCure: CureType.CureSkipTurn,
          sid,
        });
        break;

      case TileEffectType.MoveBack5IfUncured: {
        if (isInverted) {
          const forwardSteps = 5 * multiplier;
          soundFX.playGood();
          this.showCenterAlert(`🔮 [พลิกผัน] ${title}`, `กลายเป็นเดินหน้าเพิ่ม ${forwardSteps} ช่อง!`, true, 1800);
          await sleep(500);
          await this.movePlayerSteps(pIdx, forwardSteps, true, sid, chainDepth + 1, endTurnAfter);
          return;
        }

        const backSteps = 5 * multiplier;
        const cured = await this.offerAilmentCureIfAvailable({
          pIdx,
          ailmentTitle: `${x2Tag}${title}`,
          ailmentDesc: `หากไม่แก้ทันที จะต้องเดินถอยหลัง ${backSteps} ช่อง!`,
          requiredCure: CureType.CureBack5,
          sid,
          isInstantBack5: true,
        });
        if (sid !== this.sessionId) return;
        if (cured) {
          if (endTurnAfter) await this.finishPlayerTurn(sid);
          return;
        }

        await sleep(450);
        await this.movePlayerSteps(pIdx, -backSteps, true, sid, chainDepth + 1, endTurnAfter);
        return;
      }

      case TileEffectType.Draw1Card:
        if (isInverted) {
          p.skipNextTurn = true;
          p.skipTurnName = 'พลิกผันหยุดเดิน';
          this.renderPlayersPanel();
          this.renderAilments();
          await this.offerAilmentCureIfAvailable({
            pIdx,
            ailmentTitle: `🔮 [พลิกผัน] ${title}`,
            ailmentDesc: 'กลายเป็นหยุดเดิน 1 เทิร์น!',
            requiredCure: CureType.CureSkipTurn,
            sid,
          });
        } else {
          const drawCount = 1 * multiplier;
          soundFX.playGood();
          await this.grantDrawCards(pIdx, drawCount, `${x2Tag}${title}`, `${p.name} ตกช่องจั่วการ์ด ${drawCount} ใบ!`, sid);
        }
        break;

      case TileEffectType.MoveForward3: {
        if (isInverted) {
          const backSteps = -3 * multiplier;
          soundFX.playBad();
          this.showCenterAlert(`🔮 [พลิกผัน] ${title}`, `กลายเป็นถอยหลัง ${Math.abs(backSteps)} ช่อง!`, false, 1800);
          await sleep(500);
          await this.movePlayerSteps(pIdx, backSteps, true, sid, chainDepth + 1, endTurnAfter);
          return;
        }
        const forwardSteps = 3 * multiplier;
        soundFX.playGood();
        this.showCenterAlert(`${x2Tag}${title}`, `เดินหน้าเพิ่ม ${forwardSteps} ช่องทันที!`, true, 1800);
        await sleep(500);
        await this.movePlayerSteps(pIdx, forwardSteps, true, sid, chainDepth + 1, endTurnAfter);
        return;
      }

      case TileEffectType.Look3Pick1Card:
        if (isInverted) {
          p.skipNextTurn = true;
          p.skipTurnName = 'พลิกผันหยุดเดิน';
          this.renderPlayersPanel();
          this.renderAilments();
          await this.offerAilmentCureIfAvailable({
            pIdx,
            ailmentTitle: `🔮 [พลิกผัน] ${title}`,
            ailmentDesc: 'กลายเป็นหยุดเดิน 1 เทิร์น!',
            requiredCure: CureType.CureSkipTurn,
            sid,
          });
        } else if (p.isAI) {
          // AI either picks a food card or skips for +100 pts!
          if (this.isMulti && p.acts.length < MAX_ACTS) {
            p.acts.push(this.makeActCard(ACT_IDS[Math.floor(Math.random() * ACT_IDS.length)]));
          } else {
            p.keepHandCount++;
            this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
            this.showCenterAlert(`💎 ${p.name} ไม่เปลี่ยนการ์ด (+100 แต้ม!)`, 'ได้โบนัสความมั่นใจในมือเดิม!', true, 1800);
          }
        } else if (!this.online?.active || pIdx === this.online.mySeat) {
          // Players CAN still draw/pick cards under Allergy so they can hunt for ผักหวานป่า!
          soundFX.playGood();
          await this.promptLook3Pick1(pIdx, sid);
        }
        break;

      case TileEffectType.RollAgain:
        if (isInverted) {
          p.skipNextTurn = true;
          p.skipTurnName = 'พลิกผันหยุดเดิน';
          this.renderPlayersPanel();
          this.renderAilments();
          await this.offerAilmentCureIfAvailable({
            pIdx,
            ailmentTitle: `🔮 [พลิกผัน] ${title}`,
            ailmentDesc: 'กลายเป็นหยุดเดิน 1 เทิร์น!',
            requiredCure: CureType.CureSkipTurn,
            sid,
          });
          break;
        }
        soundFX.playGood();
        this.showCenterAlert(title, `${p.name} ได้ทอยลูกเต๋าฟรีอีกครั้ง!`, true, 1700);
        await sleep(950);
        if (sid !== this.sessionId) return;
        this.unlockTurn();
        if (p.isAI) await this.runAITurn(sid);
        else if (this.canLocalControl()) this.rollDiceTurn();
        return;
    }

    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
    if (endTurnAfter) await this.finishPlayerTurn(sid);
  }

  async finishPlayerTurn(sid) {
    if (sid !== this.sessionId || this.isGameOver) return;

    // In Online mode, ONLY the current active player (or Host controlling a disconnected bot) advances the turn!
    const isHostRunningBot = this.online?.active && this.online.role === 'host' && this.activePlayer?.isAI;
    if (this.online?.active && this.currentTurn !== this.online.mySeat && !isHostRunningBot) {
      return;
    }

    // Hide previous roll badge immediately on turn end so it never lingers into next turn!
    this.hideDiceBadge();
    const prevPlayerName = this.activePlayer?.name || '';
    const eventSummary = (this.turnEventLog && this.turnEventLog.length > 0)
      ? `${prevPlayerName}: ${this.turnEventLog.join(' → ')}`
      : '';

    if (this.players.every((pl) => pl.finished)) {
      if (this.online?.active) {
        this.isGameOver = true;
        this.onlineTurnSeq++;
        this.online.sendAction({ type: 'turnSync', snapshot: this.exportSyncSnapshot('', eventSummary) });
      }
      this.showScoreboard();
      return;
    }

    if (this.isMulti) {
      await sleep(480);
      if (sid !== this.sessionId || this.isGameOver) return;

      // Advance to next unfinished player
      let tries = 0;
      do {
        this.currentTurn = (this.currentTurn + 1) % this.players.length;
        tries++;
      } while (this.players[this.currentTurn].finished && tries <= this.players.length);

      const nextP = this.activePlayer;
      nextP.playedActThisTurn = false;
      nextP.turns++;

      let bonusActMsg = '';
      if (nextP.turns % 3 === 0 && nextP.acts.length < MAX_ACTS) {
        const newAct = this.makeActCard(ACT_IDS[Math.floor(Math.random() * ACT_IDS.length)]);
        nextP.acts.push(newAct);
        bonusActMsg = ` • ได้การ์ดอาหาร "${newAct.name}" เพิ่ม!`;
        soundFX.playCardDraw();
      }

      // Broadcast authoritative turnSync snapshot to ALL other online players so turns & state can NEVER desync!
      if (this.online?.active) {
        this.onlineTurnSeq++;
        this.online.sendAction({
          type: 'turnSync',
          snapshot: this.exportSyncSnapshot(bonusActMsg, eventSummary),
        });
      }

      // Smoothly swing camera behind the new active player!
      this.focusCameraBehindActive();
      this.dom.phaseSubtitle.textContent = `${this.gameMode === 'solo' ? 'โหมด Solo vs AI' : 'โหมดหลายคน'} (${this.board.maxTiles} ช่อง) — ตาของ ${nextP.name}`;
      this.updatePlayProgress();
      this.renderPlayersPanel();
      this.renderAilments();
      this.renderHand();
      this.showCenterAlert(`🎯 ตาของ ${nextP.name}`, `ช่องปัจจุบัน #${nextP.tileIndex + 1}${bonusActMsg}`, true, 1700);
    }

    await this.beginTurnFlow(sid);
  }

  // ==================== AUTHORITATIVE ONLINE STATE SNAPSHOT SYNC ====================
  exportSyncSnapshot(bonusActMsg = '', eventSummary = '') {
    return {
      turnSeq: this.onlineTurnSeq,
      currentTurn: this.currentTurn,
      finishedCount: this.finishedCount,
      isGameOver: this.isGameOver,
      bonusActMsg,
      eventSummary,
      players: this.players.map((p) => ({
        name: p.name,
        isAI: !!p.isAI,
        disconnected: !!p.disconnected,
        tileIndex: p.tileIndex,
        score: p.score,
        cured: p.cured,
        keepHandCount: p.keepHandCount,
        actsPlayed: p.actsPlayed,
        stepsWalked: p.stepsWalked,
        rolls: p.rolls,
        turns: p.turns,
        finished: p.finished,
        finishRank: p.finishRank,
        playedActThisTurn: p.playedActThisTurn,
        shield: p.shield,
        boost: p.boost,
        hasFoodPoison: p.hasFoodPoison,
        foodPoisonPenalty: p.foodPoisonPenalty,
        foodPoisonName: p.foodPoisonName,
        hasCapMoveToOne: p.hasCapMoveToOne,
        capMoveName: p.capMoveName,
        requireOddRoll: p.requireOddRoll,
        requireEvenRoll: p.requireEvenRoll,
        oddEvenName: p.oddEvenName,
        hasAllergy: p.hasAllergy,
        allergyName: p.allergyName,
        skipNextTurn: p.skipNextTurn,
        skipTurnName: p.skipTurnName,
        hand: p.hand,
        acts: p.acts,
      })),
    };
  }

  applySyncSnapshot(snap) {
    if (!snap || !Array.isArray(snap.players)) return;
    if (typeof snap.turnSeq === 'number') {
      this.onlineTurnSeq = Math.max(this.onlineTurnSeq, snap.turnSeq);
    }
    this.currentTurn = Math.max(0, Math.min(snap.currentTurn ?? 0, this.players.length - 1));
    this.finishedCount = snap.finishedCount ?? this.finishedCount;

    snap.players.forEach((sp, idx) => {
      const p = this.players[idx];
      if (!p || !sp) return;
      if (sp.name) p.name = sp.name;
      if (typeof sp.isAI === 'boolean') p.isAI = sp.isAI;
      if (typeof sp.disconnected === 'boolean') p.disconnected = sp.disconnected;
      p.tileIndex = sp.tileIndex ?? p.tileIndex;
      p.score = sp.score ?? p.score;
      p.cured = sp.cured ?? p.cured;
      p.keepHandCount = sp.keepHandCount ?? p.keepHandCount;
      p.actsPlayed = sp.actsPlayed ?? p.actsPlayed;
      p.stepsWalked = sp.stepsWalked ?? p.stepsWalked;
      p.rolls = sp.rolls ?? p.rolls;
      p.turns = sp.turns ?? p.turns;
      p.finished = !!sp.finished;
      p.finishRank = sp.finishRank ?? null;
      p.playedActThisTurn = !!sp.playedActThisTurn;
      p.shield = !!sp.shield;
      p.boost = sp.boost ?? 0;
      p.hasFoodPoison = !!sp.hasFoodPoison;
      p.foodPoisonPenalty = sp.foodPoisonPenalty ?? 2;
      p.foodPoisonName = sp.foodPoisonName || '';
      p.hasCapMoveToOne = !!sp.hasCapMoveToOne;
      p.capMoveName = sp.capMoveName || '';
      p.requireOddRoll = !!sp.requireOddRoll;
      p.requireEvenRoll = !!sp.requireEvenRoll;
      p.oddEvenName = sp.oddEvenName || '';
      p.hasAllergy = !!sp.hasAllergy;
      p.allergyName = sp.allergyName || '';
      p.skipNextTurn = !!sp.skipNextTurn;
      p.skipTurnName = sp.skipTurnName || '';
      if (Array.isArray(sp.hand)) p.hand = sp.hand;
      if (Array.isArray(sp.acts)) p.acts = sp.acts;
    });

    this.syncAllPawnPositions();
    this.updatePlayProgress();
    this.renderPlayersPanel();
    this.renderAilments();
    this.renderHand();
  }

  async grantDrawCards(pIdx, count, title, desc, sid) {
    const p = this.players[pIdx];
    // Note: Players CAN still draw cards when afflicted with Allergy so they can find ผักหวานป่า!

    const isLocal = !p.isAI && (!this.online?.active || pIdx === this.online.mySeat);
    const drawnLabels = [];

    for (let i = 0; i < count; i++) {
      if (sid !== this.sessionId) return;
      const draw = this.drawRandomMixedCard(p);

      if (draw.kind === 'act') {
        const newAct = draw.card;
        if (p.acts.length < MAX_ACTS) {
          p.acts.push(newAct);
          const tag = newAct.kind === 'prank' ? '😈 ' : '🍲 ';
          drawnLabels.push(`${tag}${newAct.name}`);
          this.lastDrawnCardUids.add(newAct.uid);
          soundFX.playCardDraw();

          if (isLocal) {
            this.setMobileHandTab('acts');
            this.renderHand();
            this.showHandBriefly();
            const tray = document.querySelector('.hand-tray');
            if (tray) tray.scrollLeft = tray.scrollWidth;
          } else {
            this.renderHand();
          }

          this.showCenterAlert(
            `🃏 ${title}`,
            `${p.name} สุ่มจั่วได้ "${drawnLabels.join('", "')}" เข้ามือทันที! (อาหาร/แกล้ง ${p.acts.length}/${MAX_ACTS} ใบ)`,
            true,
            2300
          );
          await sleep(isLocal ? 950 : 650);
        } else if (p.isAI) {
          p.keepHandCount++;
          this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
          this.showCenterAlert(`💎 ${p.name} การ์ดอาหารเต็ม ไม่เปลี่ยน (+100 แต้ม!)`, desc, true, 1800);
          await sleep(650);
        } else if (isLocal) {
          this.showCenterAlert(`🃏 ${title}`, `${p.name} สุ่มได้ "${newAct.name}" (การ์ดอาหารเต็ม เลือกสลับหรือรับ +100 แต้ม!)`, true, 2200);
          await this.promptSwapFullActs(pIdx, newAct, sid);
        }
      } else {
        const newCard = draw.card;
        if (p.hand.length < this.maxHandSize) {
          p.hand.push(newCard);
          drawnLabels.push(`🌿 ${newCard.name}`);
          this.lastDrawnCardUids.add(newCard.uid);
          soundFX.playCardDraw();

          if (isLocal) {
            this.setMobileHandTab('herbs');
            this.renderHand();
            this.showHandBriefly();
            const tray = document.querySelector('.hand-tray');
            if (tray) tray.scrollLeft = tray.scrollWidth;
          } else {
            this.renderHand();
          }

          this.showCenterAlert(
            `🃏 ${title}`,
            `${p.name} สุ่มจั่วได้ "${drawnLabels.join('", "')}" เข้ามือทันที! (ผัก ${p.hand.length}/${this.maxHandSize} ใบ)`,
            true,
            2300
          );
          await sleep(isLocal ? 950 : 650);
        } else if (p.isAI) {
          p.keepHandCount++;
          this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
          this.showCenterAlert(`💎 ${p.name} มือเต็มไม่เปลี่ยนการ์ด (+100 แต้ม!)`, desc, true, 1800);
          await sleep(650);
        } else if (isLocal) {
          this.showCenterAlert(`🃏 ${title}`, `${p.name} สุ่มได้ "${newCard.name}" (การ์ดผักเต็ม เลือกสลับหรือรับ +100 แต้ม!)`, true, 2200);
          await this.promptSwapFullHand(pIdx, newCard, sid);
        }
      }
    }

    // Clear "new" highlight after a moment
    if (drawnLabels.length > 0) {
      setTimeout(() => {
        this.lastDrawnCardUids.clear();
        this.renderHand();
      }, 2400);
    }
  }

  promptSwapFullActs(pIdx, incomingAct, sid) {
    const p = this.players[pIdx];
    return new Promise((resolve) => {
      if (sid !== this.sessionId) return resolve();
      this.dom.choiceTitle.textContent = `🍲 การ์ดอาหาร/แกล้งเต็มแล้ว (${MAX_ACTS}/${MAX_ACTS})`;
      this.dom.choiceDesc.innerHTML = `
        <div class="incoming-card-preview">
          <img src="${ACT_IMAGES[incomingAct.id]}" alt="${incomingAct.name}" />
          <div>
            <strong>สุ่มจั่วได้: ${incomingAct.kind === 'prank' ? '😈 ' : '💚 '}${incomingAct.name}</strong>
            <span>${incomingAct.text}</span>
            <small>เลือกทิ้งการ์ดอาหารในมือ 1 ใบเพื่อรับใบนี้ หรือเก็บชุดเดิมรับ +100 แต้ม!</small>
          </div>
        </div>
      `;
      this.dom.choiceCards.innerHTML = '';
      this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-keep-acts">💎 เก็บชุดเดิมไม่เปลี่ยน (+100 แต้ม!)</button>`;

      p.acts.forEach((oldAct, idx) => {
        const el = document.createElement('div');
        el.className = 'modal-card-option';
        el.innerHTML = `
          <img src="${ACT_IMAGES[oldAct.id]}" alt="${oldAct.name}" style="height:130px" />
          <div class="modal-card-caption">ทิ้ง ${oldAct.name}</div>
        `;
        el.onclick = () => {
          soundFX.playCardSelect();
          p.acts.splice(idx, 1, incomingAct);
          this.lastDrawnCardUids.add(incomingAct.uid);
          this.dom.choiceModal.classList.add('hidden');
          this.setMobileHandTab('acts');
          this.renderHand();
          this.showHandBriefly();
          this.showCenterAlert('สลับการ์ดอาหารสำเร็จ!', `รับการ์ด "${incomingAct.name}" เข้ามือแล้ว`, true, 1900);
          setTimeout(() => { this.lastDrawnCardUids.clear(); this.renderHand(); }, 2400);
          resolve();
        };
        this.dom.choiceCards.appendChild(el);
      });

      document.getElementById('btn-keep-acts').onclick = () => {
        this.dom.choiceModal.classList.add('hidden');
        p.keepHandCount++;
        this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
        soundFX.playGood();
        this.showCenterAlert(`💎 เก็บการ์ดชุดเดิม! (+${SCORE_VALUES.KEEP_HAND_NO_CHANGE} แต้ม)`, 'ได้โบนัสไม่เปลี่ยนการ์ดบนมือ!', true, 2000);
        resolve();
      };
      this.dom.choiceModal.classList.remove('hidden');
    });
  }

  // ==================== LOOK 3 PICK 1 & SWAP (+100 IF NO CHANGE!) ====================
  promptLook3Pick1(pIdx, sid) {
    const p = this.players[pIdx];
    return new Promise((resolve) => {
      if (this.isMulti) {
        const options = [...ACT_IDS].sort(() => Math.random() - 0.5).slice(0, 3).map((id) => this.makeActCard(id));
        this.dom.choiceTitle.textContent = '🫐 ลูกหม่อน / มัลเบอร์รี (การ์ดอาหารเหนือ)';
        this.dom.choiceDesc.textContent = `${p.name} เลือกการ์ดอาหารเหนือ 1 ใบ หรือกดไม่เปลี่ยนเพื่อรับ +100 แต้ม!`;
        this.dom.choiceCards.innerHTML = '';
        this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-skip-pick">💎 ไม่รับ / ไม่เปลี่ยนการ์ด (+100 แต้ม!)</button>`;

        options.forEach((act) => {
          const el = document.createElement('div');
          el.className = 'modal-card-option';
          el.innerHTML = `
            <img src="${ACT_IMAGES[act.id]}" alt="${act.name}" style="height:130px" />
            <div class="modal-card-caption"><strong>${act.name}</strong><br><small>${act.text}</small></div>
          `;
          el.onclick = () => {
            soundFX.playCardSelect();
            this.dom.choiceModal.classList.add('hidden');
            if (p.acts.length >= MAX_ACTS) p.acts.shift();
            p.acts.push(act);
            this.setMobileHandTab('acts');
            this.renderHand();
            this.showHandBriefly();
            this.showCenterAlert('ได้รับการ์ดอาหารเหนือ!', `${p.name} เลือกรับ "${act.name}"`, true, 1700);
            resolve();
          };
          this.dom.choiceCards.appendChild(el);
        });

        document.getElementById('btn-skip-pick').onclick = () => {
          this.dom.choiceModal.classList.add('hidden');
          p.keepHandCount++;
          this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
          soundFX.playGood();
          this.showCenterAlert(`💎 ไม่เปลี่ยนการ์ด! (+${SCORE_VALUES.KEEP_HAND_NO_CHANGE} แต้ม)`, `${p.name} ได้โบนัสจากการเก็บชุดเดิม!`, true, 2000);
          resolve();
        };
        this.dom.choiceModal.classList.remove('hidden');
        return;
      }

      const options = [this.randomDeckCard(), this.randomDeckCard(), this.randomDeckCard()];
      this.dom.choiceTitle.textContent = '🫐 ลูกหม่อน / มัลเบอร์รี';
      this.dom.choiceDesc.textContent = 'เลือกการ์ดสมุนไพร 1 ใบ หรือกดไม่รับเลยเพื่อรับ +100 แต้ม!';
      this.dom.choiceCards.innerHTML = '';
      this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-skip-pick">💎 ไม่เปลี่ยนการ์ด (+100 แต้ม!)</button>`;

      options.forEach((card) => {
        const el = document.createElement('div');
        el.className = 'modal-card-option';
        el.innerHTML = `
          <img src="${card.image}" alt="${card.name}" />
          <div class="modal-card-caption">${card.name}</div>
        `;
        el.onclick = async () => {
          soundFX.playCardSelect();
          this.dom.choiceModal.classList.add('hidden');
          if (p.hand.length < this.maxHandSize) {
            p.hand.push(card);
            this.lastDrawnCardUids.add(card.uid);
            this.setMobileHandTab('herbs');
            this.renderHand();
            this.showHandBriefly();
            const tray = document.querySelector('.hand-tray');
            if (tray) tray.scrollLeft = tray.scrollWidth;
            this.showCenterAlert('จั่วการ์ดสำเร็จ!', `ได้รับการ์ด "${card.name}" เข้ามือแล้ว`, true, 1900);
            setTimeout(() => { this.lastDrawnCardUids.clear(); this.renderHand(); }, 2400);
          } else {
            await this.promptSwapFullHand(pIdx, card, sid);
          }
          resolve();
        };
        this.dom.choiceCards.appendChild(el);
      });

      document.getElementById('btn-skip-pick').onclick = () => {
        this.dom.choiceModal.classList.add('hidden');
        p.keepHandCount++;
        this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
        soundFX.playGood();
        this.showCenterAlert(`💎 ไม่เปลี่ยนการ์ด! (+${SCORE_VALUES.KEEP_HAND_NO_CHANGE} แต้ม)`, 'ได้โบนัสจากการไม่เปลี่ยนการ์ดบนมือ!', true, 2000);
        resolve();
      };
      this.dom.choiceModal.classList.remove('hidden');
    });
  }

  promptSwapFullHand(pIdx, incomingCard, sid) {
    const p = this.players[pIdx];
    return new Promise((resolve) => {
      if (sid !== this.sessionId) return resolve();
      this.dom.choiceTitle.textContent = '🃏 การ์ดบนมือเต็มแล้ว (5/5)';
      this.dom.choiceDesc.innerHTML = `
        <div class="incoming-card-preview">
          <img src="${incomingCard.image}" alt="${incomingCard.name}" />
          <div>
            <strong>จั่วได้: ${incomingCard.name}</strong>
            <span>แก้: ${incomingCard.curesLabel}</span>
            <small>เลือกทิ้งการ์ดในมือ 1 ใบเพื่อรับใบนี้ หรือเก็บชุดเดิมรับ +100 แต้ม!</small>
          </div>
        </div>
      `;
      this.dom.choiceCards.innerHTML = '';
      this.dom.choiceActions.innerHTML = `<button class="secondary-btn" id="btn-keep-hand">💎 เก็บการ์ดเดิมไม่เปลี่ยน (+100 แต้ม!)</button>`;

      p.hand.forEach((oldCard, idx) => {
        const el = document.createElement('div');
        el.className = 'modal-card-option';
        el.innerHTML = `
          <img src="${oldCard.image}" alt="${oldCard.name}" />
          <div class="modal-card-caption">ทิ้ง ${oldCard.name}</div>
        `;
        el.onclick = () => {
          soundFX.playCardSelect();
          p.hand.splice(idx, 1, incomingCard);
          this.lastDrawnCardUids.add(incomingCard.uid);
          this.dom.choiceModal.classList.add('hidden');
          this.setMobileHandTab('herbs');
          this.renderHand();
          this.showHandBriefly();
          this.showCenterAlert('สลับการ์ดสำเร็จ!', `รับการ์ด "${incomingCard.name}" เข้ามือแล้ว`, true, 1900);
          setTimeout(() => { this.lastDrawnCardUids.clear(); this.renderHand(); }, 2400);
          resolve();
        };
        this.dom.choiceCards.appendChild(el);
      });

      document.getElementById('btn-keep-hand').onclick = () => {
        this.dom.choiceModal.classList.add('hidden');
        p.keepHandCount++;
        this.awardPoints(p, SCORE_VALUES.KEEP_HAND_NO_CHANGE);
        soundFX.playGood();
        this.showCenterAlert(`💎 เก็บการ์ดชุดเดิม! (+${SCORE_VALUES.KEEP_HAND_NO_CHANGE} แต้ม)`, 'ได้โบนัสไม่เปลี่ยนการ์ดบนมือ!', true, 2000);
        resolve();
      };
      this.dom.choiceModal.classList.remove('hidden');
    });
  }

  // ==================== ONLINE REMOTE ACTIONS ====================
  handleRemoteAction(msg) {
    if (!msg || this.isGameOver) return;
    if (msg.type === 'skipInterrupt') {
      this.recordInterruptSkip(msg.seat);
    } else if (msg.type === 'roll') {
      this.clearInterruptWindow();
      this.rollDiceTurn(msg.rolled, true, msg.seat);
    } else if (msg.type === 'drawTurn') {
      this.clearInterruptWindow();
      this.chooseDrawCardInsteadOfRoll(true, msg.payload);
    } else if (msg.type === 'cure') {
      const p = this.players[msg.seat] || this.activePlayer;
      const card = p.hand[msg.cardIndex];
      if (card) {
        const res = this.applyCureEffect(p, card.cureEffect);
        this.consumeHerbWithoutRefill(p, msg.cardIndex, card.name, res.symptomName || 'อาการ');
      }
    } else if (msg.type === 'act') {
      this.executeActCard(msg.actIndex, msg.targetIndex, true, msg.meta, msg.actorIdx ?? msg.seat, !!msg.isOffTurnInterrupt);
    } else if (msg.type === 'statePatch' && msg.snapshot) {
      this.moveAnimToken++;
      this.applySyncSnapshot(msg.snapshot);
      this.updateRollButtonState();
    } else if (msg.type === 'turnSync' && msg.snapshot) {
      const snap = msg.snapshot;
      if (typeof snap.turnSeq === 'number' && snap.turnSeq <= this.onlineTurnSeq) return;

      // Cancel any lingering background-tab hop loop / roll / interrupt / dice-badge UI before snapping authoritatively!
      this.moveAnimToken++;
      this.clearInterruptWindow();
      this.hideDiceBadge();
      this.dice.hideImmediately();
      this.gameScene.hideLandingRing();
      this.dom.choiceModal.classList.add('hidden');
      this.dom.curePrompt.classList.add('hidden');
      this.spotlightCureType = null;

      this.applySyncSnapshot(snap);

      if (snap.isGameOver || this.players.every((pl) => pl.finished)) {
        this.showScoreboard();
        return;
      }

      const nextP = this.activePlayer;
      this.focusCameraBehindActive();
      this.dom.phaseSubtitle.textContent = `โหมดหลายคน (${this.board.maxTiles} ช่อง) — ตาของ ${nextP.name}`;
      const alertTitle = snap.eventSummary ? `📢 ${snap.eventSummary}` : `🎯 ตาของ ${nextP.name}`;
      const alertSub = snap.eventSummary
        ? `ถัดไป: ตาของ ${nextP.name} (ช่อง #${nextP.tileIndex + 1})${snap.bonusActMsg || ''}`
        : `ช่องปัจจุบัน #${nextP.tileIndex + 1}${snap.bonusActMsg || ''}`;
      this.showCenterAlert(alertTitle, alertSub, true, 2600);
      this.beginTurnFlow(this.sessionId);
    }
  }

  unlockTurn() {
    this.isBusy = false;
    this.dice.isLocked = false;
    this.updateRollButtonState();
    this.renderHand();
  }

  showCenterAlert(title, desc = '', isGood = true, durationMs = 2300) {
    this.dom.centerAlertIcon.textContent = isGood ? '✨' : '⚠️';
    this.dom.centerAlertTitle.textContent = title;
    this.dom.centerAlertDesc.textContent = desc;
    this.dom.centerAlertDesc.classList.toggle('hidden', !desc);

    this.dom.centerAlertCard.classList.remove('good', 'bad');
    this.dom.centerAlertCard.classList.add(isGood ? 'good' : 'bad');
    this.dom.centerAlert.classList.remove('hidden');

    this.dom.centerAlertCard.style.animation = 'none';
    void this.dom.centerAlertCard.offsetWidth;
    this.dom.centerAlertCard.style.animation = '';

    if (this.alertTimer) clearTimeout(this.alertTimer);
    this.alertTimer = setTimeout(() => {
      this.dom.centerAlert.classList.add('hidden');
    }, durationMs);
  }
}
