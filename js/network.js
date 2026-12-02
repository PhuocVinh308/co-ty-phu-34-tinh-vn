// ============================================================================
// WEBRTC P2P (PEERJS 1.5.4) - HOST-AUTHORITATIVE STAR TOPOLOGY & HOST MIGRATION
// ============================================================================

import { GAME_CONFIG, PHASES } from './data.js?v=39';
import { GameRoomController } from './engine.js?v=44';

const ICE_CONFIG = {
  iceServers: [
    // STUN servers (kết nối trực tiếp nhanh nhất khi cùng mạng / NAT mở)
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:openrelay.metered.ca:80' },
    // TURN relay servers (bắt buộc để vượt NAT đối xứng, 4G/5G Viettel/VNPT/Mobi & Wi-Fi chặn P2P)
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turns:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 8,
};

const PEER_OPTIONS = {
  config: ICE_CONFIG,
  pingInterval: 5000, // Giữ kết nối signaling server không bị rớt khi chờ bạn vào phòng
  debug: 1,
};

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function hostPeerIdFor(roomCode, epoch) {
  return `ctp34vn-${roomCode.toUpperCase()}-e${epoch}`;
}

function generatePlayerId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export class P2PNetworkManager {
  constructor({ onState = () => {}, onStatus = () => {}, onError = () => {}, onVoiceChange = () => {}, onStreamsChange = () => {} }) {
    this.onState = onState;
    this.onStatus = onStatus;
    this.onError = onError;
    this.onVoiceChange = onVoiceChange;
    this.onStreamsChange = onStreamsChange;

    this.mode = null; // 'online' | 'offline'
    this.isHost = false;
    this.roomCode = null;
    this.myPlayerId = generatePlayerId();
    this.myProfile = { name: 'Người chơi', colorId: 'red' };

    this.peer = null;
    this.engine = null;
    this.latestState = null;

    // Host: Map<peerId, { conn, playerId }>
    this.guestConns = new Map();
    // Guest: DataConnection to Host
    this.hostConn = null;

    // Real-Time Voice & Video Call WebRTC Mesh
    this.localStream = null;
    this.voiceActive = false;
    this.voiceMuted = false;
    this.camActive = false;
    this.voiceCalls = new Map(); // remotePeerId -> { call, stream, audioEl }

    this._heartbeatTimer = null;
    this._lastHostHeardAt = 0;
    this._migrating = false;
    this._intentionalClose = false;
    this._pingMs = null;
  }

  getPingMs() {
    return this._pingMs;
  }

  // --------------------------------------------------------------------------
  // CHẾ ĐỘ OFFLINE (PASS & PLAY / BOT)
  // --------------------------------------------------------------------------

  startOfflineRoom({ humanPlayers, botCount = 1, settings = null }) {
    this.disconnect();
    this.mode = 'offline';
    this.isHost = true;
    this.roomCode = 'LOCAL';
    this.myPlayerId = humanPlayers[0]?.id || generatePlayerId();

    this.engine = new GameRoomController({
      roomCode: this.roomCode,
      hostId: this.myPlayerId,
      mode: 'offline',
      onStateChange: (snapshot) => {
        this.latestState = snapshot;
        this.onState(snapshot);
      },
    });

    if (settings) {
      this.engine.dispatchAction(this.myPlayerId, { type: 'UPDATE_SETTINGS', payload: settings });
    }

    for (const hp of humanPlayers) {
      this.engine.addPlayer({
        id: hp.id,
        name: hp.name,
        colorId: hp.colorId,
        isBot: false,
        customTokenImage: hp.customTokenImage || null,
      });
    }
    for (let i = 0; i < botCount; i++) {
      this.engine.dispatchAction(this.myPlayerId, { type: 'ADD_BOT' });
    }

    this.latestState = this.engine.getSnapshot();
    this.onStatus({ connected: true, role: 'OFFLINE', label: 'Chế độ Offline (Local)' });
    this.onState(this.latestState);
    return this.latestState;
  }

  // --------------------------------------------------------------------------
  // TẠO PHÒNG WEBRTC (HOST)
  // --------------------------------------------------------------------------

  async createOnlineRoom({ name, colorId, customTokenImage = null }) {
    this.disconnect();
    if (typeof window.Peer === 'undefined') {
      this.onError('Chưa tải được thư viện PeerJS. Vui lòng kiểm tra kết nối mạng.');
      return false;
    }

    this.mode = 'online';
    this.isHost = true;
    this._intentionalClose = false;
    this.roomCode = generateRoomCode();
    this.myPlayerId = generatePlayerId();
    this.myProfile = { name, colorId, customTokenImage };

    this.onStatus({ connected: false, role: 'HOST', label: `Đang khởi tạo phòng ${this.roomCode}...` });

    const peerId = hostPeerIdFor(this.roomCode, 0);
    return new Promise((resolve) => {
      const peer = new window.Peer(peerId, PEER_OPTIONS);
      this.peer = peer;

      let resolved = false;
      const initTimeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          this.onError('Máy chủ kết nối WebRTC phản hồi chậm. Vui lòng thử bấm "Tạo phòng" lại.');
          resolve(false);
        }
      }, 15000);

      peer.on('open', () => {
        if (resolved) return;
        resolved = true;
        clearTimeout(initTimeout);
        this.engine = new GameRoomController({
          roomCode: this.roomCode,
          hostId: this.myPlayerId,
          mode: 'online',
          onStateChange: (snapshot) => this._onHostStateUpdate(snapshot),
        });
        this.engine.addPlayer({ id: this.myPlayerId, name, colorId, isBot: false, customTokenImage });
        this._bindHostPeerEvents(peer);
        this._bindVoiceCallHandler(peer);
        this.onStatus({
          connected: true,
          role: 'HOST',
          label: `Chủ phòng • Mã: ${this.roomCode}`,
          epoch: 0,
        });
        resolve(true);
      });

      // Tự động nối lại signaling server nếu tab Host bị rớt mạng nhẹ hoặc chuyển tab
      peer.on('disconnected', () => {
        if (!this._intentionalClose && !peer.destroyed) {
          try { peer.reconnect(); } catch (_) {}
        }
      });

      peer.on('error', (err) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(initTimeout);
          this.onError(`Lỗi WebRTC (Host): ${err.message || err.type}`);
          resolve(false);
        }
      });
    });
  }

  _bindHostPeerEvents(peer) {
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.guestConns.set(conn.peer, { conn, playerId: null });
      });

      conn.on('data', (msg) => {
        this._handleHostMessage(conn, msg);
      });

      conn.on('close', () => {
        const entry = this.guestConns.get(conn.peer);
        this.guestConns.delete(conn.peer);
        if (entry?.playerId && this.engine) {
          this.engine.removePlayer(entry.playerId);
        }
      });

      conn.on('error', () => {
        this.guestConns.delete(conn.peer);
      });
    });
  }

  _handleHostMessage(conn, msg) {
    if (!msg || !this.engine) return;

    if (msg.type === 'PING') {
      if (conn.open) conn.send({ type: 'PONG', ts: msg.ts });
      return;
    }

    if (msg.type === 'JOIN') {
      const res = this.engine.addPlayer({
        id: msg.playerId,
        name: msg.name,
        colorId: msg.colorId,
        isBot: false,
        customTokenImage: msg.customTokenImage || null,
      });
      if (!res.ok) {
        conn.send({ type: 'ACTION_ERROR', error: res.error });
        return;
      }
      this.guestConns.set(conn.peer, { conn, playerId: msg.playerId });
      conn.send({ type: 'STATE_SYNC', state: this.engine.getSnapshot() });
      return;
    }

    if (msg.type === 'REJOIN') {
      this.guestConns.set(conn.peer, { conn, playerId: msg.playerId });
      this.engine.markPlayerConnected(msg.playerId, true);
      conn.send({ type: 'STATE_SYNC', state: this.engine.getSnapshot() });
      return;
    }

    if (msg.type === 'LEAVE') {
      const entry = this.guestConns.get(conn.peer);
      const pid = entry?.playerId || msg.playerId;
      this.guestConns.delete(conn.peer);
      if (pid) this.engine.removePlayer(pid);
      return;
    }

    if (msg.type === 'CLIENT_ACTION') {
      const entry = this.guestConns.get(conn.peer);
      const senderId = entry?.playerId || msg.playerId;
      const res = this.engine.dispatchAction(senderId, msg.action);
      if (!res.ok && conn.open) {
        conn.send({ type: 'ACTION_ERROR', error: res.error });
      }
    }
  }

  _onHostStateUpdate(snapshot) {
    this.latestState = snapshot;
    for (const { conn } of this.guestConns.values()) {
      if (conn.open) {
        try {
          conn.send({ type: 'STATE_SYNC', state: snapshot });
        } catch (_) {}
      }
    }
    this._syncVoiceMesh(snapshot);
    this.onState(snapshot);
  }

  // --------------------------------------------------------------------------
  // VÀO PHÒNG WEBRTC (GUEST)
  // --------------------------------------------------------------------------

  async joinOnlineRoom({ roomCode, name, colorId, customTokenImage = null, epoch = 0 }) {
    this.disconnect();
    if (typeof window.Peer === 'undefined') {
      this.onError('Chưa tải được thư viện PeerJS. Vui lòng kiểm tra kết nối mạng.');
      return false;
    }

    const code = roomCode.trim().toUpperCase();
    if (code.length < 4) {
      this.onError('Mã phòng không hợp lệ.');
      return false;
    }

    this.mode = 'online';
    this.isHost = false;
    this._intentionalClose = false;
    this.roomCode = code;
    this.myPlayerId = generatePlayerId();
    this.myProfile = { name, colorId, customTokenImage };

    this.onStatus({ connected: false, role: 'GUEST', label: `Đang kết nối phòng ${code}...` });

    return new Promise((resolve) => {
      const peer = new window.Peer(`ctp34vn-g-${this.myPlayerId}`, PEER_OPTIONS);
      this.peer = peer;
      let resolved = false;
      let retryCount = 0;

      const finish = (ok) => {
        if (!resolved) {
          resolved = true;
          resolve(ok);
        }
      };

      peer.on('open', () => {
        this._bindVoiceCallHandler(peer);
        this._connectToHost(hostPeerIdFor(code, epoch), false, finish);
      });

      peer.on('disconnected', () => {
        if (!this._intentionalClose && !peer.destroyed) {
          try { peer.reconnect(); } catch (_) {}
        }
      });

      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable' && retryCount < 2 && !resolved) {
          retryCount += 1;
          const tryEpoch = retryCount === 2 ? epoch + 1 : epoch;
          this.onStatus({ connected: false, role: 'GUEST', label: `Đang thử lại phòng ${code} (${retryCount}/2)...` });
          setTimeout(() => {
            if (!this._intentionalClose && !peer.destroyed && !resolved) {
              this._connectToHost(hostPeerIdFor(code, tryEpoch), false, finish);
            }
          }, 1200);
          return;
        }
        const hint =
          err.type === 'peer-unavailable'
            ? `Không tìm thấy phòng ${code}. Hãy đảm bảo Chủ phòng vẫn đang mở tab phòng chờ (không đóng/tải lại trang) và nhập đúng mã 5 ký tự.`
            : `Không thể kết nối phòng ${code}: ${err.message || err.type}`;
        this.onError(hint);
        finish(false);
      });
    });
  }

  _connectToHost(targetPeerId, isRejoin = false, resolveInit = null) {
    if (!this.peer || this.peer.destroyed) return;

    // Dùng serialization: 'json' để tương thích tuyệt đối giữa iOS Safari, Android Chrome, Windows & macOS
    const conn = this.peer.connect(targetPeerId, { reliable: true, serialization: 'json' });
    this.hostConn = conn;

    let opened = false;
    const openTimeout = setTimeout(() => {
      if (!opened && resolveInit) {
        try { conn.close(); } catch (_) {}
        this.onError(`Hết thời gian kết nối tới phòng ${this.roomCode}. Hãy kiểm tra Chủ phòng vẫn đang mở trang và thử kết nối lại.`);
        resolveInit(false);
      }
    }, 22000);

    conn.on('open', () => {
      opened = true;
      clearTimeout(openTimeout);
      this._migrating = false;
      this._lastHostHeardAt = Date.now();
      this._startGuestHeartbeat();

      if (isRejoin) {
        conn.send({ type: 'REJOIN', playerId: this.myPlayerId });
      } else {
        conn.send({
          type: 'JOIN',
          playerId: this.myPlayerId,
          name: this.myProfile.name,
          colorId: this.myProfile.colorId,
          customTokenImage: this.myProfile.customTokenImage || null,
        });
      }

      this.onStatus({
        connected: true,
        role: 'GUEST',
        label: `Đã vào phòng ${this.roomCode}`,
      });
      if (resolveInit) resolveInit(true);
    });

    conn.on('data', (msg) => {
      this._lastHostHeardAt = Date.now();
      if (!msg) return;
      if (msg.type === 'PONG') {
        this._pingMs = Math.max(1, Date.now() - (msg.ts || Date.now()));
        return;
      }
      if (msg.type === 'STATE_SYNC' && msg.state) {
        this.latestState = msg.state;
        this._syncVoiceMesh(msg.state);
        this.onState(msg.state);
        return;
      }
      if (msg.type === 'ACTION_ERROR' && msg.error) {
        this.onError(msg.error);
      }
    });

    conn.on('close', () => {
      clearTimeout(openTimeout);
      if (!this._intentionalClose && this.latestState && !this._migrating) {
        this._initiateHostMigration();
      }
    });

    conn.on('error', () => {
      clearTimeout(openTimeout);
      if (!this._intentionalClose && this.latestState && !this._migrating) {
        this._initiateHostMigration();
      }
    });
  }

  _startGuestHeartbeat() {
    this._stopHeartbeat();
    this._heartbeatTimer = setInterval(() => {
      if (this.isHost || this.mode !== 'online' || this._intentionalClose) {
        this._stopHeartbeat();
        return;
      }
      const elapsed = Date.now() - this._lastHostHeardAt;
      if (elapsed > GAME_CONFIG.HOST_TIMEOUT_MS) {
        this._stopHeartbeat();
        this._initiateHostMigration();
        return;
      }
      if (this.hostConn && this.hostConn.open) {
        try {
          this.hostConn.send({ type: 'PING', ts: Date.now() });
        } catch (_) {}
      }
    }, GAME_CONFIG.HEARTBEAT_INTERVAL_MS);
  }

  _stopHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
  }

  // --------------------------------------------------------------------------
  // HOST MIGRATION TỰ ĐỘNG (MẤT HOST > 4.5s)
  // --------------------------------------------------------------------------

  _initiateHostMigration() {
    if (this._migrating || !this.latestState || this._intentionalClose) return;
    this._migrating = true;
    this._stopHeartbeat();

    const st = this.latestState;
    const oldHostId = st.hostId;
    const order = st.turnOrder || [];
    const oldIdx = Math.max(0, order.indexOf(oldHostId));

    // Chọn client kế tiếp trong turnOrder (không phải bot, không phải host cũ)
    let nextHostId = null;
    for (let i = 1; i <= order.length; i++) {
      const candidateId = order[(oldIdx + i) % order.length];
      const cand = st.players[candidateId];
      if (cand && !cand.isBot && candidateId !== oldHostId) {
        nextHostId = candidateId;
        break;
      }
    }

    if (!nextHostId) {
      this.onError('Chủ phòng đã ngắt kết nối và không còn người chơi nào để chuyển quyền Host.');
      return;
    }

    const nextEpoch = (st.hostEpoch || 0) + 1;
    const nextPeerId = hostPeerIdFor(this.roomCode, nextEpoch);

    if (nextHostId === this.myPlayerId) {
      // Nâng cấp bản thân thành Host mới
      this.onStatus({
        connected: false,
        role: 'HOST',
        label: `Mất Host cũ — Đang nâng cấp thành Host mới (Epoch #${nextEpoch})...`,
      });

      if (this.peer && !this.peer.destroyed) {
        try { this.peer.destroy(); } catch (_) {}
      }

      const newPeer = new window.Peer(nextPeerId, PEER_OPTIONS);
      this.peer = newPeer;
      this.isHost = true;
      this.guestConns.clear();

      newPeer.on('open', () => {
        this._migrating = false;
        this.engine = GameRoomController.restoreFromState(
          this.latestState,
          this.myPlayerId,
          (snapshot) => this._onHostStateUpdate(snapshot)
        );
        this.engine.markPlayerConnected(oldHostId, false);
        this._bindHostPeerEvents(newPeer);
        this._bindVoiceCallHandler(newPeer);
        if (this.voiceActive) {
          this.sendAction({
            type: 'UPDATE_VOICE',
            payload: { voicePeerId: newPeer.id, voiceActive: true, voiceMuted: this.voiceMuted },
          });
        }
        this.onStatus({
          connected: true,
          role: 'HOST',
          label: `Chủ phòng mới (Epoch #${nextEpoch}) • Mã: ${this.roomCode}`,
          epoch: nextEpoch,
        });
        this.onState(this.engine.getSnapshot());
      });

      newPeer.on('error', (err) => {
        this.onError(`Lỗi nâng cấp Host mới: ${err.message || err.type}`);
      });
    } else {
      // Chờ Host mới sẵn sàng rồi kết nối lại
      const nextHostName = st.players[nextHostId]?.name || 'Host mới';
      this.onStatus({
        connected: false,
        role: 'GUEST',
        label: `Đang chuyển kết nối sang Host mới (${nextHostName}, Epoch #${nextEpoch})...`,
      });

      let attempts = 0;
      const tryReconnect = () => {
        if (this._intentionalClose || this.isHost) return;
        attempts += 1;
        this._connectToHost(nextPeerId, true, (ok) => {
          if (!ok && attempts < 6) {
            setTimeout(tryReconnect, 1200);
          }
        });
      };
      setTimeout(tryReconnect, 1000);
    }
  }

  // --------------------------------------------------------------------------
  // GỬI ACTION (HOST CHẠY TRỰC TIẾP, GUEST GỬI QUA WEBRTC)
  // --------------------------------------------------------------------------

  sendAction(action) {
    if (this.mode === 'offline' || this.isHost) {
      if (!this.engine) return;
      const res = this.engine.dispatchAction(this.myPlayerId, action);
      if (!res.ok && res.error) {
        this.onError(res.error);
      }
      return;
    }

    if (this.hostConn && this.hostConn.open) {
      this.hostConn.send({
        type: 'CLIENT_ACTION',
        playerId: this.myPlayerId,
        action,
      });
    } else {
      this.onError('Đang mất kết nối với Chủ phòng...');
    }
  }

  // --------------------------------------------------------------------------
  // WEBRTC P2P REAL-TIME VOICE & VIDEO CALL (FULL MESH OVER PEERJS)
  // --------------------------------------------------------------------------

  _emitMediaChange() {
    this.onVoiceChange({ active: this.voiceActive, muted: this.voiceMuted, cam: this.camActive });
    const remotes = [];
    for (const [remotePeerId, entry] of this.voiceCalls.entries()) {
      if (entry.stream) {
        remotes.push({ peerId: remotePeerId, stream: entry.stream });
      }
    }
    this.onStreamsChange({
      localStream: this.localStream,
      camActive: this.camActive,
      voiceMuted: this.voiceMuted,
      remotes,
    });
  }

  async toggleVoiceMic() {
    if (this.mode !== 'online' || !this.peer || this.peer.destroyed) {
      this.onError('Call Real-Time chỉ khả dụng trong phòng chơi Online WebRTC.');
      return { active: false, muted: false, cam: false };
    }

    // Nếu đã bật Call -> bật/tắt tiếng nhanh (Mute/Unmute)
    if (this.voiceActive && this.localStream) {
      this.voiceMuted = !this.voiceMuted;
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.voiceMuted;
      }
      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer.id, voiceActive: true, voiceMuted: this.voiceMuted, camActive: this.camActive },
      });
      this._emitMediaChange();
      return { active: true, muted: this.voiceMuted, cam: this.camActive };
    }

    // Lần đầu bật Voice -> xin quyền micro
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError('Trình duyệt không hỗ trợ micro (cần truy cập qua HTTPS).');
      return { active: false, muted: false, cam: false };
    }

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.voiceActive = true;
      this.voiceMuted = false;
      this.camActive = false;

      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer.id, voiceActive: true, voiceMuted: false, camActive: false },
      });

      if (this.latestState) {
        this._syncVoiceMesh(this.latestState, true);
      }
      this._emitMediaChange();
      return { active: true, muted: false, cam: false };
    } catch (err) {
      this.onError(`Không thể mở micro: ${err.message || 'Bạn chưa cấp quyền Micro.'}`);
      return { active: false, muted: false, cam: false };
    }
  }

  async toggleVideoCam() {
    if (this.mode !== 'online' || !this.peer || this.peer.destroyed) {
      this.onError('Video Call chỉ khả dụng trong phòng chơi Online WebRTC.');
      return { active: false, muted: false, cam: false };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError('Trình duyệt không hỗ trợ Camera (cần HTTPS).');
      return { active: false, muted: false, cam: false };
    }

    // Nếu đã có video track -> bật/tắt camera tức thì
    const existingVid = this.localStream?.getVideoTracks?.() || [];
    if (this.voiceActive && existingVid.length > 0) {
      this.camActive = !this.camActive;
      for (const t of existingVid) t.enabled = this.camActive;
      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer.id, voiceActive: true, voiceMuted: this.voiceMuted, camActive: this.camActive },
      });
      this._emitMediaChange();
      return { active: true, muted: this.voiceMuted, cam: this.camActive };
    }

    // Xin quyền cả Camera (320x240 tiết kiệm băng thông) + Micro và kết nối lại các peer
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } },
      });
      if (this.localStream) {
        for (const t of this.localStream.getTracks()) {
          try { t.stop(); } catch (_) {}
        }
      }
      this.localStream = newStream;
      this.voiceActive = true;
      this.voiceMuted = false;
      this.camActive = true;

      // Đóng các cuộc gọi audio-only cũ để gọi lại kèm hình ảnh Video Call
      for (const [, entry] of this.voiceCalls.entries()) {
        try { entry.call.close(); } catch (_) {}
        if (entry.audioEl) entry.audioEl.remove();
      }
      this.voiceCalls.clear();

      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer.id, voiceActive: true, voiceMuted: false, camActive: true },
      });

      if (this.latestState) {
        this._syncVoiceMesh(this.latestState, true);
      }
      this._emitMediaChange();
      return { active: true, muted: false, cam: true };
    } catch (err) {
      this.onError(`Không thể mở Camera: ${err.message || 'Bạn chưa cấp quyền Camera/Micro.'}`);
      return { active: this.voiceActive, muted: this.voiceMuted, cam: false };
    }
  }

  leaveVoiceChat() {
    this.voiceActive = false;
    this.voiceMuted = false;
    this.camActive = false;
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try { track.stop(); } catch (_) {}
      }
      this.localStream = null;
    }
    for (const [, entry] of this.voiceCalls.entries()) {
      try { entry.call.close(); } catch (_) {}
      if (entry.audioEl) entry.audioEl.remove();
    }
    this.voiceCalls.clear();

    if (this.mode === 'online' && this.latestState) {
      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: null, voiceActive: false, voiceMuted: false, camActive: false },
      });
    }
    this._emitMediaChange();
  }

  _bindVoiceCallHandler(peer) {
    peer.on('call', (call) => {
      try {
        call.answer(this.localStream || undefined);
      } catch (_) {}
      this._attachVoiceCall(call);
    });
  }

  _syncVoiceMesh(state, forceCallAll = false) {
    if (this.mode !== 'online' || !this.voiceActive || !this.localStream || !this.peer || this.peer.destroyed) {
      return;
    }
    const myPeerId = this.peer.id;
    const activeVoicePeers = new Set();

    for (const p of Object.values(state.players || {})) {
      if (!p || p.isBot || p.id === this.myPlayerId || !p.voiceActive || !p.voicePeerId) continue;
      activeVoicePeers.add(p.voicePeerId);

      if (!this.voiceCalls.has(p.voicePeerId) && (forceCallAll || myPeerId < p.voicePeerId)) {
        try {
          const call = this.peer.call(p.voicePeerId, this.localStream);
          if (call) this._attachVoiceCall(call);
        } catch (_) {}
      }
    }

    let changed = false;
    for (const [remotePeerId, entry] of this.voiceCalls.entries()) {
      if (!activeVoicePeers.has(remotePeerId)) {
        try { entry.call.close(); } catch (_) {}
        if (entry.audioEl) entry.audioEl.remove();
        this.voiceCalls.delete(remotePeerId);
        changed = true;
      }
    }
    if (changed) this._emitMediaChange();
  }

  _attachVoiceCall(call) {
    const remotePeerId = call.peer;
    if (this.voiceCalls.has(remotePeerId)) {
      const old = this.voiceCalls.get(remotePeerId);
      if (old.audioEl) old.audioEl.remove();
    }

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const entry = { call, stream: null, audioEl };
    this.voiceCalls.set(remotePeerId, entry);

    call.on('stream', (remoteStream) => {
      entry.stream = remoteStream;
      // Chỉ dùng hidden audioEl nếu không có video track (nếu có video track thì video tile sẽ phát kèm âm thanh)
      if (remoteStream.getVideoTracks().length === 0) {
        audioEl.srcObject = remoteStream;
        audioEl.play().catch(() => {});
      } else {
        audioEl.srcObject = null;
      }
      this._emitMediaChange();
    });

    const cleanup = () => {
      if (this.voiceCalls.get(remotePeerId)?.call === call) {
        audioEl.remove();
        this.voiceCalls.delete(remotePeerId);
        this._emitMediaChange();
      }
    };
    call.on('close', cleanup);
    call.on('error', cleanup);
  }

  notifyLeaving() {
    if (this.mode === 'online' && !this.isHost && this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send({ type: 'LEAVE', playerId: this.myPlayerId });
      } catch (_) {}
    }
  }

  disconnect() {
    this.notifyLeaving();
    this.leaveVoiceChat();
    this._intentionalClose = true;
    this._migrating = false;
    this._stopHeartbeat();

    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (_) {}
      this.hostConn = null;
    }
    for (const { conn } of this.guestConns.values()) {
      try { conn.close(); } catch (_) {}
    }
    this.guestConns.clear();
    if (this.peer && !this.peer.destroyed) {
      try { this.peer.destroy(); } catch (_) {}
    }
    this.peer = null;
    this.latestState = null;
  }
}
