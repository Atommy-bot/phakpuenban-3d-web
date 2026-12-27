// Reliable Cross-Device Online Room Multiplayer (2-4 players across 4G/5G/Wi-Fi, iOS/Android/PC)
// Uses TLS WebSocket MQTT Relay (no WebRTC NAT/CGNAT blocking!) with multi-broker failover,
// automatic join retries, mobile app-switch reconnect, and message deduplication.

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081',
];

const TOPIC_PREFIX = 'phak3d/v2/room/';
const ABSOLUTE_MAX_SEATS = 6;

const genRoomCode = () => String(10000 + Math.floor(Math.random() * 90000));
const genId = () =>
  `p3d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
const cleanName = (v, fallback) => {
  const s = String(v || '').trim().slice(0, 14);
  return s || fallback;
};

export class OnlineManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.client = null;
    this.clientId = genId();
    this.role = null; // 'host' | 'guest' | null
    this.code = null;
    this.topic = null;
    this.mySeat = -1;
    this.maxSeats = ABSOLUTE_MAX_SEATS;
    this.tileCount = 64;
    this.seats = []; // [{ clientId, name, avatar, charSkin, lastSeen }]
    this.started = false;
    this.joined = false;
    this.brokerIndex = 0;
    this.lastTurnSnapshot = null;

    this.joinRetryTimer = null;
    this.joinAttempts = 0;
    this.heartbeatTimer = null;
    this.connectTimeout = null;
    this.seenMsgIds = new Set();
    this.sessionSeq = 0;

    // Auto-recover when user switches back from LINE/Messenger or wakes phone screen
    this._onVisibility = () => {
      if (document.visibilityState === 'visible' && this.active && this.client) {
        if (!this.client.connected) {
          try { this.client.reconnect(); } catch {}
        } else if (this.role === 'host' && !this.started) {
          this.emitLobby();
        } else if (this.role === 'guest' && this.started) {
          // Request latest authoritative turn snapshot in case messages were missed while phone slept!
          this.publish({ t: 'resync_req' });
        }
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('pagehide', () => {
      if (this.active && this.client && this.topic && this.client.connected) {
        try { this.publish({ t: this.role === 'host' ? 'host_close' : 'leave' }); } catch {}
      }
    });
  }

  get active() {
    return this.role !== null;
  }

  isMyTurn(turnIndex) {
    if (!this.active) return true;
    return turnIndex === this.mySeat;
  }

  clearTimers() {
    if (this.joinRetryTimer) { clearInterval(this.joinRetryTimer); this.joinRetryTimer = null; }
    if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
    if (this.connectTimeout) { clearTimeout(this.connectTimeout); this.connectTimeout = null; }
  }

  close() {
    this.sessionSeq++;
    this.clearTimers();

    if (this.client && this.topic && this.client.connected) {
      try {
        this.publish({ t: this.role === 'host' ? 'host_close' : 'leave' });
      } catch {}
    }

    if (this.client) {
      const old = this.client;
      this.client = null;
      setTimeout(() => {
        try { old.end(true); } catch {}
      }, 120);
    }

    this.role = null;
    this.code = null;
    this.topic = null;
    this.mySeat = -1;
    this.seats = [];
    this.started = false;
    this.joined = false;
    this.lastTurnSnapshot = null;
    this.joinAttempts = 0;
    this.seenMsgIds.clear();
  }

  publish(payload) {
    if (!this.client || !this.topic || !this.client.connected) return false;
    const msgId = `${this.clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const envelope = {
      ...payload,
      from: this.clientId,
      msgId,
    };
    this.seenMsgIds.add(msgId);
    if (this.seenMsgIds.size > 400) {
      const first = this.seenMsgIds.values().next().value;
      this.seenMsgIds.delete(first);
    }
    try {
      this.client.publish(this.topic, JSON.stringify(envelope), { qos: 1, retain: false });
      return true;
    } catch {
      return false;
    }
  }

  connectToBroker(sid, brokerIdx, onReady) {
    if (sid !== this.sessionSeq) return;
    if (typeof window.mqtt === 'undefined') {
      this.cb.onError?.('ไม่สามารถโหลดระบบออนไลน์ได้ กรุณารีเฟรชหน้าและตรวจอินเทอร์เน็ต');
      return;
    }

    if (this.client) {
      try { this.client.end(true); } catch {}
      this.client = null;
    }

    this.brokerIndex = brokerIdx;
    const url = BROKERS[brokerIdx];
    this.clientId = genId();

    const client = window.mqtt.connect(url, {
      clientId: this.clientId,
      clean: true,
      keepalive: 25,
      reconnectPeriod: 2000,
      connectTimeout: 5500,
    });
    this.client = client;

    let didConnectOnce = false;
    this.connectTimeout = setTimeout(() => {
      if (sid !== this.sessionSeq || didConnectOnce) return;
      try { client.end(true); } catch {}
      if (brokerIdx + 1 < BROKERS.length) {
        this.cb.onStatus?.(`กำลังสลับเซิร์ฟเวอร์สำรอง (${brokerIdx + 2}/${BROKERS.length})...`);
        this.connectToBroker(sid, brokerIdx + 1, onReady);
      } else {
        this.cb.onError?.('เชื่อมต่อเซิร์ฟเวอร์ออนไลน์ไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่');
        this.close();
      }
    }, 6000);

    client.on('connect', () => {
      if (sid !== this.sessionSeq || this.client !== client) return;
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;

      client.subscribe(this.topic, { qos: 1 }, (err) => {
        if (sid !== this.sessionSeq || this.client !== client) return;
        if (err) {
          this.cb.onError?.('ไม่สามารถสมัครเข้าช่องสัญญาณห้องได้ กรุณาลองใหม่');
          return;
        }
        if (!didConnectOnce) {
          didConnectOnce = true;
          onReady();
        } else if (this.role === 'host' && !this.started) {
          this.emitLobby();
        } else if (this.role === 'guest' && this.started) {
          this.publish({ t: 'resync_req' });
        }
      });
    });

    client.on('message', (_topic, buf) => {
      if (sid !== this.sessionSeq || this.client !== client) return;
      let msg;
      try {
        const text = typeof buf === 'string' ? buf : new TextDecoder().decode(buf);
        msg = JSON.parse(text);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.from === this.clientId) return;
      if (msg.msgId) {
        if (this.seenMsgIds.has(msg.msgId)) return;
        this.seenMsgIds.add(msg.msgId);
      }
      if (msg.to && msg.to !== this.clientId) return;

      if (this.role === 'host') this.handleHostMessage(msg);
      else if (this.role === 'guest') this.handleGuestMessage(msg);
    });

    client.on('error', () => {
      // Handled gracefully by connectTimeout failover or auto-reconnect
    });
  }

  // ==================== HOST ====================
  createRoom(hostName, maxSeats = ABSOLUTE_MAX_SEATS, tileCount = 64, avatarInfo = null) {
    this.close();
    const sid = this.sessionSeq;
    this.role = 'host';
    this.mySeat = 0;
    this.maxSeats = Math.max(2, Math.min(ABSOLUTE_MAX_SEATS, Math.round(Number(maxSeats) || ABSOLUTE_MAX_SEATS)));
    this.tileCount = Math.max(12, Math.min(192, Math.round(Number(tileCount) || 64)));
    this.code = genRoomCode();
    this.topic = `${TOPIC_PREFIX}${this.code}`;
    this.seats = [{
      clientId: null,
      name: cleanName(hostName, 'ผู้เล่น 1'),
      avatar: avatarInfo?.avatar || null,
      charSkin: avatarInfo?.charSkin || 'char_default',
      lastSeen: Date.now(),
    }];

    this.cb.onStatus?.('กำลังสร้างห้องออนไลน์...');
    this.connectToBroker(sid, 0, () => {
      this.seats[0].clientId = this.clientId;
      this.cb.onStatus?.(null);
      this.emitLobby();
      this.startHeartbeat(sid);
    });
  }

  handleHostMessage(msg) {
    // Update lastSeen for known guests
    const senderIdx = this.seats.findIndex((s) => s.clientId === msg.from);
    if (senderIdx > 0) {
      this.seats[senderIdx].lastSeen = Date.now();
    }

    if (msg.t === 'join') {
      // Duplicate join retry from an already-seated guest -> just re-emit lobby!
      if (senderIdx > 0) {
        this.emitLobby();
        return;
      }
      if (this.started) {
        this.publish({ t: 'reject', to: msg.from, reason: 'ห้องนี้เริ่มเกมไปแล้ว' });
        return;
      }
      if (this.seats.length >= this.maxSeats) {
        this.publish({ t: 'reject', to: msg.from, reason: `ห้องเต็มแล้ว (สูงสุด ${this.maxSeats} คน)` });
        return;
      }
      const seatIndex = this.seats.length;
      this.seats.push({
        clientId: msg.from,
        name: cleanName(msg.name, `ผู้เล่น ${seatIndex + 1}`),
        avatar: msg.avatar || null,
        charSkin: msg.charSkin || 'char_default',
        lastSeen: Date.now(),
      });
      this.emitLobby();
      return;
    }

    if (msg.t === 'leave' && senderIdx > 0) {
      const leftName = this.seats[senderIdx].name;
      if (!this.started) {
        this.seats.splice(senderIdx, 1);
        this.emitLobby();
      } else if (!this.seats[senderIdx].disconnected) {
        this.seats[senderIdx].disconnected = true;
        this.publish({ t: 'player_left', seat: senderIdx, name: leftName });
        this.cb.onPlayerDisconnected?.(leftName, senderIdx);
      }
      return;
    }

    if (msg.t === 'ping' && senderIdx > 0) {
      this.publish({ t: 'pong', to: msg.from });
      return;
    }

    if (msg.t === 'resync_req' && senderIdx > 0 && this.lastTurnSnapshot) {
      this.publish({ t: 'action', type: 'turnSync', to: msg.from, snapshot: this.lastTurnSnapshot });
      return;
    }

    if (msg.t === 'action' && senderIdx > 0) {
      if ((msg.type === 'turnSync' || msg.type === 'statePatch') && msg.snapshot) {
        this.lastTurnSnapshot = msg.snapshot;
      }
      const packet = { ...msg, seat: senderIdx };
      delete packet.from;
      delete packet.msgId;
      this.cb.onRemoteAction?.(packet);
    }
  }

  emitLobby() {
    if (this.role !== 'host') return;
    const players = this.seats.map((s) => s.name);
    const seatMap = {};
    this.seats.forEach((s, i) => {
      if (s.clientId) seatMap[s.clientId] = i;
    });
    this.publish({ t: 'lobby', code: this.code, players, seatMap, maxSeats: this.maxSeats, tileCount: this.tileCount });
    this.cb.onLobbyUpdate?.({ code: this.code, players, maxSeats: this.maxSeats, tileCount: this.tileCount, isHost: true, mySeat: 0 });
  }

  // ==================== GUEST ====================
  joinRoom(codeInput, guestName, avatarInfo = null) {
    this.close();
    const code = String(codeInput || '').replace(/\D/g, '').slice(0, 5);
    if (code.length !== 5) {
      this.cb.onError?.('กรุณากรอกเลขห้อง 5 หลักให้ครบครับ');
      return;
    }

    const sid = this.sessionSeq;
    this.role = 'guest';
    this.code = code;
    this.topic = `${TOPIC_PREFIX}${code}`;
    this.joined = false;
    this.joinAttempts = 0;
    const name = cleanName(guestName, 'ผู้เล่น');

    this.cb.onStatus?.(`กำลังเชื่อมต่อห้อง ${code}...`);

    this.connectToBroker(sid, 0, () => {
      const sendJoin = () => {
        if (sid !== this.sessionSeq || this.joined) return;
        this.joinAttempts++;
        if (this.joinAttempts > 7) {
          this.clearTimers();
          this.cb.onError?.(
            `ไม่พบห้อง ${code} (ตรวจเลข 5 หลักอีกครั้ง และให้เจ้าของห้องเปิดหน้าห้องรอไว้)`
          );
          this.close();
          return;
        }
        this.cb.onStatus?.(
          this.joinAttempts === 1
            ? `กำลังขอเข้าห้อง ${code}...`
            : `กำลังรอเจ้าของห้อง ${code} ตอบรับ (${this.joinAttempts}/7)...`
        );
        this.publish({
          t: 'join',
          name,
          avatar: avatarInfo?.avatar || null,
          charSkin: avatarInfo?.charSkin || 'char_default',
        });
      };

      sendJoin();
      this.joinRetryTimer = setInterval(sendJoin, 1800);
    });
  }

  handleGuestMessage(msg) {
    if (msg.t === 'reject') {
      this.clearTimers();
      this.cb.onError?.(msg.reason || 'เข้าห้องไม่ได้');
      this.close();
      return;
    }

    if (msg.t === 'host_close') {
      this.clearTimers();
      if (this.started) {
        this.cb.onHostClosedMatch?.();
      } else {
        this.cb.onError?.('เจ้าของห้องปิดห้องแล้ว');
      }
      this.close();
      return;
    }

    if (msg.t === 'player_left') {
      this.cb.onPlayerDisconnected?.(msg.name || 'ผู้เล่น', msg.seat);
      return;
    }

    if (msg.t === 'lobby') {
      const mySeat = msg.seatMap?.[this.clientId];
      if (typeof mySeat !== 'number') return;
      this.joined = true;
      this.mySeat = mySeat;
      if (this.joinRetryTimer) {
        clearInterval(this.joinRetryTimer);
        this.joinRetryTimer = null;
      }
      this.seats = (msg.players || []).map((n) => ({ name: n }));
      this.maxSeats = msg.maxSeats || ABSOLUTE_MAX_SEATS;
      this.tileCount = msg.tileCount || 64;
      this.cb.onStatus?.(null);
      this.cb.onLobbyUpdate?.({
        code: msg.code || this.code,
        players: msg.players || [],
        maxSeats: this.maxSeats,
        tileCount: this.tileCount,
        isHost: false,
        mySeat,
      });
      if (!this.heartbeatTimer) this.startHeartbeat(this.sessionSeq);
      return;
    }

    if (msg.t === 'start') {
      if (!this.joined) return;
      this.started = true;
      this.cb.onOnlineStart?.(msg.payload);
      return;
    }

    if (msg.t === 'action') {
      if (!this.joined) return;
      if (msg.seat === this.mySeat) return;
      this.cb.onRemoteAction?.(msg);
    }
  }

  startHeartbeat(sid) {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (sid !== this.sessionSeq || !this.active) {
        clearInterval(this.heartbeatTimer);
        return;
      }
      if (this.role === 'guest' && this.joined) {
        this.publish({ t: 'ping' });
      } else if (this.role === 'host' && this.started) {
        // Detect silently dropped guests (closed app / dead battery) after 35s silence -> AI bot takeover!
        const now = Date.now();
        this.seats.forEach((s, idx) => {
          if (idx > 0 && !s.disconnected && s.lastSeen && now - s.lastSeen > 35000) {
            s.disconnected = true;
            this.publish({ t: 'player_left', seat: idx, name: s.name });
            this.cb.onPlayerDisconnected?.(s.name, idx);
          }
        });
      }
    }, 8000);
  }

  // Host broadcasts full board + initial decks/players to start online match
  startMatch(payload) {
    if (this.role !== 'host') return;
    this.started = true;
    this.publish({ t: 'start', payload });
  }

  sendAction(actionObj) {
    if (!this.active) return;
    if (this.role === 'host' && (actionObj.type === 'turnSync' || actionObj.type === 'statePatch') && actionObj.snapshot) {
      this.lastTurnSnapshot = actionObj.snapshot;
    }
    this.publish({ t: 'action', seat: this.mySeat, ...actionObj });
  }
}
