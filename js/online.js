// PeerJS WebRTC 5-digit Online Room Multiplayer (2-4 players across devices)
// Uses global Peer loaded via CDN script in index.html

const ROOM_PREFIX = 'phak3d-room-';
const MAX_SEATS = 4;

const genRoomCode = () => String(10000 + Math.floor(Math.random() * 90000));
const cleanName = (v, fallback) => {
  const s = String(v || '').trim().slice(0, 14);
  return s || fallback;
};

export class OnlineManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.peer = null;
    this.role = null; // 'host' | 'guest' | null
    this.code = null;
    this.mySeat = -1;
    this.seats = []; // [{ name, conn }]
    this.hostConn = null;
    this.started = false;
  }

  get active() {
    return this.role !== null;
  }

  isMyTurn(turnIndex) {
    if (!this.active) return true;
    return turnIndex === this.mySeat;
  }

  close() {
    if (this.hostConn) {
      try { this.hostConn.close(); } catch {}
      this.hostConn = null;
    }
    this.seats.forEach((s) => {
      if (s.conn) {
        try { s.conn.close(); } catch {}
      }
    });
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.role = null;
    this.code = null;
    this.mySeat = -1;
    this.seats = [];
    this.started = false;
  }

  createRoom(hostName) {
    this.close();
    if (typeof window.Peer === 'undefined') {
      this.cb.onError?.('ไม่สามารถโหลดระบบออนไลน์ (PeerJS) ได้ กรุณาตรวจอินเทอร์เน็ต');
      return;
    }

    this.role = 'host';
    this.mySeat = 0;
    this.code = genRoomCode();
    this.seats = [{ name: cleanName(hostName, 'ผู้เล่น 1'), conn: null }];

    this.cb.onStatus?.('กำลังสร้างห้องออนไลน์...');
    this.openHostPeer();
  }

  openHostPeer() {
    const peer = new window.Peer(ROOM_PREFIX + this.code);
    this.peer = peer;

    peer.on('open', () => {
      this.cb.onStatus?.(null);
      this.emitLobby();
    });

    peer.on('connection', (conn) => {
      conn.on('data', (msg) => this.handleHostMessage(conn, msg));
      conn.on('close', () => this.handleGuestDisconnect(conn));
      conn.on('error', () => this.handleGuestDisconnect(conn));
    });

    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        peer.destroy();
        this.code = genRoomCode();
        this.openHostPeer();
        return;
      }
      this.cb.onError?.('เชื่อมต่อเซิร์ฟเวอร์ห้องไม่ได้ กรุณาลองใหม่');
    });
  }

  handleHostMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.t === 'join') {
      if (this.started) {
        conn.send({ t: 'reject', reason: 'ห้องนี้เริ่มเกมไปแล้ว' });
        return;
      }
      if (this.seats.length >= MAX_SEATS) {
        conn.send({ t: 'reject', reason: 'ห้องเต็มแล้ว (สูงสุด 4 คน)' });
        return;
      }
      const seatIndex = this.seats.length;
      this.seats.push({
        name: cleanName(msg.name, `ผู้เล่น ${seatIndex + 1}`),
        conn,
      });
      this.emitLobby();
      return;
    }

    // Relay gameplay actions from guests to everyone (including host)
    if (msg.t === 'action') {
      const senderSeat = this.seats.findIndex((s) => s.conn === conn);
      if (senderSeat === -1) return;
      const packet = { ...msg, seat: senderSeat };
      this.broadcast(packet, conn);
      this.cb.onRemoteAction?.(packet);
    }
  }

  handleGuestDisconnect(conn) {
    const idx = this.seats.findIndex((s) => s.conn === conn);
    if (idx === -1) return;
    if (!this.started) {
      this.seats.splice(idx, 1);
      this.emitLobby();
    } else {
      this.seats[idx].conn = null;
      this.cb.onPlayerDisconnected?.(this.seats[idx].name);
    }
  }

  emitLobby() {
    const names = this.seats.map((s) => s.name);
    this.seats.forEach((s, i) => {
      if (s.conn && s.conn.open) {
        s.conn.send({ t: 'lobby', code: this.code, players: names, seat: i });
      }
    });
    this.cb.onLobbyUpdate?.({ code: this.code, players: names, isHost: true, mySeat: 0 });
  }

  joinRoom(codeInput, guestName) {
    this.close();
    if (typeof window.Peer === 'undefined') {
      this.cb.onError?.('ไม่สามารถโหลดระบบออนไลน์ (PeerJS) ได้ กรุณาตรวจอินเทอร์เน็ต');
      return;
    }

    const code = String(codeInput || '').replace(/\D/g, '').slice(0, 5);
    if (code.length !== 5) {
      this.cb.onError?.('กรุณากรอกเลขห้อง 5 หลักให้ครบครับ');
      return;
    }

    this.role = 'guest';
    this.code = code;
    const name = cleanName(guestName, 'ผู้เล่น');
    this.cb.onStatus?.(`กำลังเชื่อมต่อห้อง ${code}...`);

    const peer = new window.Peer();
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(ROOM_PREFIX + code, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        conn.send({ t: 'join', name });
      });

      conn.on('data', (msg) => this.handleGuestMessage(msg));
      conn.on('close', () => {
        if (this.role === 'guest') {
          this.cb.onError?.('การเชื่อมต่อกับเจ้าของห้องขาดหาย');
        }
      });
      conn.on('error', () => {
        this.cb.onError?.('ไม่สามารถเชื่อมต่อห้องนี้ได้');
      });
    });

    peer.on('error', () => {
      this.cb.onError?.('หาห้องไม่เจอ หรืออินเทอร์เน็ตมีปัญหา');
    });
  }

  handleGuestMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'reject') {
      this.cb.onError?.(msg.reason || 'เข้าห้องไม่ได้');
      this.close();
      return;
    }
    if (msg.t === 'lobby') {
      this.mySeat = msg.seat;
      this.cb.onStatus?.(null);
      this.cb.onLobbyUpdate?.({
        code: msg.code,
        players: msg.players,
        isHost: false,
        mySeat: msg.seat,
      });
      return;
    }
    if (msg.t === 'start') {
      this.started = true;
      this.cb.onOnlineStart?.(msg.payload);
      return;
    }
    if (msg.t === 'action') {
      this.cb.onRemoteAction?.(msg);
    }
  }

  // Host broadcasts full board + initial decks/players to start online match
  startMatch(payload) {
    if (this.role !== 'host') return;
    this.started = true;
    this.broadcast({ t: 'start', payload });
  }

  broadcast(msg, exceptConn = null) {
    this.seats.forEach((s) => {
      if (s.conn && s.conn.open && s.conn !== exceptConn) {
        s.conn.send(msg);
      }
    });
  }

  sendAction(actionObj) {
    if (!this.active) return;
    const packet = { t: 'action', seat: this.mySeat, ...actionObj };
    if (this.role === 'host') {
      this.broadcast(packet);
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(packet);
    }
  }
}
