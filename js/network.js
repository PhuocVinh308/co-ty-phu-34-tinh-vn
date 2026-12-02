// ============================================================================
// ONLINE MULTIPLAYER OVER WSS MQTT (XUYÊN MỌI MẠNG WI-FI / 4G / 5G / NAT)
// + HOST-AUTHORITATIVE STAR TOPOLOGY, AUTO HOST MIGRATION & WEBRTC VOICE/VIDEO
// ============================================================================

import { GAME_CONFIG, PHASES } from './data.js?v=39';
import { GameRoomController } from './engine.js?v=44';

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 6,
};

const PEER_OPTIONS = {
  config: ICE_CONFIG,
  pingInterval: 5000,
};

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generatePlayerId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function roomTopics(roomCode) {
  const code = roomCode.trim().toUpperCase();
  const base = `ctp34vn/v1/${code}`;
  return {
    toHost: `${base}/to_host`,
    state: `${base}/state`,
    direct: (pid) => `${base}/p/${pid}`,
  };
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
    this.myPlayerId = null;
    this.myProfile = { name: 'Tỷ Phú', colorId: 'red', customTokenImage: null };

    this.mqtt = null;
    this.topics = null;
    this.engine = null; // Chỉ có trên Host hoặc Offline
    this.latestState = null;

    // Heartbeat & Host Migration
    this._heartbeatTimer = null;
    this._lastHostHeardAt = 0;
    this._pingMs = 0;
    this._migrating = false;
    this._intentionalClose = false;
    this._joinRetryTimer = null;

    // WebRTC Voice & Video Call (PeerJS khởi tạo riêng khi bật Mic/Cam)
    this.peer = null;
    this.voiceActive = false;
    this.voiceMuted = false;
    this.camActive = false;
    this.localStream = null;
    this.voiceCalls = new Map(); // remotePeerId -> { call, stream, audioEl }
  }

  getPingMs() {
    return this._pingMs;
  }

  // --------------------------------------------------------------------------
  // KẾT NỐI BROKER MQTT OVER WSS (TỰ ĐỘNG FALLBACK NẾU BROKER 1 CHẬM)
  // --------------------------------------------------------------------------

  async _connectMqtt({ clientId, will = null }) {
    if (typeof window.mqtt === 'undefined') {
      throw new Error('Chưa tải được thư viện MQTT.js. Vui lòng kiểm tra kết nối mạng.');
    }

    let lastErr = null;
    for (let i = 0; i < MQTT_BROKERS.length; i++) {
      const url = MQTT_BROKERS[i];
      try {
        const client = await new Promise((resolve, reject) => {
          let settled = false;
          const opts = {
            clientId,
            clean: true,
            connectTimeout: 6500,
            keepalive: 25,
            reconnectPeriod: 2000,
          };
          if (will) opts.will = will;

          const c = window.mqtt.connect(url, opts);

          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              try { c.end(true); } catch (_) {}
              reject(new Error(`Timeout kết nối ${url}`));
            }
          }, 7000);

          c.on('connect', () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(c);
            }
          });

          c.on('error', (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              try { c.end(true); } catch (_) {}
              reject(err || new Error(`Lỗi kết nối ${url}`));
            }
          });
        });
        return client;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('Không thể kết nối máy chủ phòng chơi.');
  }

  _publish(topic, payloadObj) {
    if (!this.mqtt || !this.mqtt.connected) return false;
    try {
      this.mqtt.publish(topic, JSON.stringify(payloadObj), { qos: 0, retain: false });
      return true;
    } catch (_) {
      return false;
    }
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
  // TẠO PHÒNG ONLINE (HOST) — XUYÊN MỌI MẠNG QUA WSS
  // --------------------------------------------------------------------------

  async createOnlineRoom({ name, colorId, customTokenImage = null }) {
    this.disconnect();

    this.mode = 'online';
    this.isHost = true;
    this._intentionalClose = false;
    this.roomCode = generateRoomCode();
    this.myPlayerId = generatePlayerId();
    this.myProfile = { name, colorId, customTokenImage };
    this.topics = roomTopics(this.roomCode);

    this.onStatus({ connected: false, role: 'HOST', label: `Đang khởi tạo phòng ${this.roomCode}...` });

    try {
      const client = await this._connectMqtt({
        clientId: `ctp34h_${this.roomCode}_${Math.random().toString(36).slice(2, 7)}`,
      });
      this.mqtt = client;

      this.engine = new GameRoomController({
        roomCode: this.roomCode,
        hostId: this.myPlayerId,
        mode: 'online',
        onStateChange: (snapshot) => this._onHostStateUpdate(snapshot),
      });
      this.engine.addPlayer({ id: this.myPlayerId, name, colorId, isBot: false, customTokenImage });

      this._bindHostMqttEvents(client);

      this.onStatus({
        connected: true,
        role: 'HOST',
        label: `Chủ phòng • Mã: ${this.roomCode}`,
        epoch: 0,
      });

      this._onHostStateUpdate(this.engine.getSnapshot());
      return true;
    } catch (err) {
      this.onError(`Không thể tạo phòng: ${err.message || 'Vui lòng thử lại.'}`);
      this.disconnect();
      return false;
    }
  }

  _bindHostMqttEvents(client) {
    client.subscribe(this.topics.toHost, { qos: 0 });

    client.on('reconnect', () => {
      if (!this._intentionalClose && this.isHost) {
        this.onStatus({ connected: true, role: 'HOST', label: `Đang giữ kết nối phòng ${this.roomCode}...` });
      }
    });

    client.on('connect', () => {
      if (!this._intentionalClose && this.isHost && this.topics) {
        client.subscribe(this.topics.toHost, { qos: 0 });
        this.onStatus({
          connected: true,
          role: 'HOST',
          label: `Chủ phòng • Mã: ${this.roomCode}`,
          epoch: this.engine?.state?.hostEpoch || 0,
        });
        if (this.engine) {
          this._publish(this.topics.state, { type: 'STATE_SYNC', state: this.engine.getSnapshot() });
        }
      }
    });

    client.on('message', (topic, payloadBuf) => {
      if (!this.isHost || !this.engine || topic !== this.topics.toHost) return;
      let msg = null;
      try {
        msg = JSON.parse(payloadBuf.toString());
      } catch (_) {
        return;
      }
      this._handleHostMessage(msg);
    });
  }

  _handleHostMessage(msg) {
    if (!msg || !this.engine) return;
    const senderId = msg.playerId;

    if (msg.type === 'PING' && senderId) {
      this._publish(this.topics.direct(senderId), { type: 'PONG', ts: msg.ts });
      return;
    }

    if (msg.type === 'JOIN' && senderId) {
      // Nếu người chơi đã ở trong phòng rồi (do retry JOIN) -> gửi lại state luôn
      if (this.engine.state.players[senderId]) {
        this.engine.markPlayerConnected(senderId, true);
        this._publish(this.topics.state, { type: 'STATE_SYNC', state: this.engine.getSnapshot() });
        return;
      }

      const res = this.engine.addPlayer({
        id: senderId,
        name: msg.name,
        colorId: msg.colorId,
        isBot: false,
        customTokenImage: msg.customTokenImage || null,
      });
      if (!res.ok) {
        this._publish(this.topics.direct(senderId), { type: 'ACTION_ERROR', error: res.error });
        return;
      }
      this._publish(this.topics.state, { type: 'STATE_SYNC', state: this.engine.getSnapshot() });
      return;
    }

    if (msg.type === 'REJOIN' && senderId) {
      this.engine.markPlayerConnected(senderId, true);
      this._publish(this.topics.state, { type: 'STATE_SYNC', state: this.engine.getSnapshot() });
      return;
    }

    if (msg.type === 'LEAVE' && senderId) {
      if (this.engine.state.players[senderId]) {
        this.engine.removePlayer(senderId);
      }
      return;
    }

    if (msg.type === 'CLIENT_ACTION' && senderId && msg.action) {
      const res = this.engine.dispatchAction(senderId, msg.action);
      if (!res.ok && res.error) {
        this._publish(this.topics.direct(senderId), { type: 'ACTION_ERROR', error: res.error });
      }
    }
  }

  _onHostStateUpdate(snapshot) {
    this.latestState = snapshot;
    if (this.mode === 'online' && this.topics) {
      // Cắt gọn lịch sử logs khi phát qua mạng để gói tin nhẹ và đồng bộ tức thì
      const wireState =
        snapshot.logs && snapshot.logs.length > 25
          ? { ...snapshot, logs: snapshot.logs.slice(0, 25) }
          : snapshot;
      this._publish(this.topics.state, { type: 'STATE_SYNC', state: wireState });
    }
    this._syncVoiceMesh(snapshot);
    this.onState(snapshot);
  }

  // --------------------------------------------------------------------------
  // VÀO PHÒNG ONLINE (GUEST) — XUYÊN MỌI MẠNG WI-FI / 4G / 5G
  // --------------------------------------------------------------------------

  async joinOnlineRoom({ roomCode, name, colorId, customTokenImage = null }) {
    this.disconnect();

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
    this.topics = roomTopics(code);

    this.onStatus({ connected: false, role: 'GUEST', label: `Đang kết nối phòng ${code}...` });

    try {
      const client = await this._connectMqtt({
        clientId: `ctp34g_${code}_${Math.random().toString(36).slice(2, 7)}`,
        will: {
          topic: this.topics.toHost,
          payload: JSON.stringify({ type: 'LEAVE', playerId: this.myPlayerId }),
          qos: 0,
          retain: false,
        },
      });
      this.mqtt = client;

      return await new Promise((resolve) => {
        let joined = false;
        let attempts = 0;

        const finish = (ok) => {
          if (this._joinRetryTimer) {
            clearInterval(this._joinRetryTimer);
            this._joinRetryTimer = null;
          }
          resolve(ok);
        };

        const myDirectTopic = this.topics.direct(this.myPlayerId);
        client.subscribe([this.topics.state, myDirectTopic], { qos: 0 }, () => {
          const sendJoin = () => {
            if (joined || this._intentionalClose) return;
            attempts += 1;
            this._publish(this.topics.toHost, {
              type: 'JOIN',
              playerId: this.myPlayerId,
              name: this.myProfile.name,
              colorId: this.myProfile.colorId,
              customTokenImage: this.myProfile.customTokenImage || null,
            });
            if (attempts >= 5 && !joined) {
              this.onError(`Không tìm thấy phòng ${code}. Hãy đảm bảo Chủ phòng đang mở phòng chờ và nhập đúng mã 5 ký tự.`);
              finish(false);
              this.disconnect();
            }
          };

          sendJoin();
          this._joinRetryTimer = setInterval(sendJoin, 2000);
        });

        client.on('connect', () => {
          if (!this._intentionalClose && !this.isHost && this.topics) {
            client.subscribe([this.topics.state, myDirectTopic], { qos: 0 });
            if (joined) {
              this._publish(this.topics.toHost, { type: 'REJOIN', playerId: this.myPlayerId });
            }
          }
        });

        client.on('message', (topic, payloadBuf) => {
          if (this.isHost) return;
          let msg = null;
          try {
            msg = JSON.parse(payloadBuf.toString());
          } catch (_) {
            return;
          }
          if (!msg) return;

          this._lastHostHeardAt = Date.now();

          if (topic === myDirectTopic) {
            if (msg.type === 'PONG') {
              this._pingMs = Math.max(1, Date.now() - (msg.ts || Date.now()));
              return;
            }
            if (msg.type === 'ACTION_ERROR' && msg.error) {
              this.onError(msg.error);
              if (!joined) {
                finish(false);
                this.disconnect();
              }
              return;
            }
          }

          if (topic === this.topics.state && msg.type === 'STATE_SYNC' && msg.state) {
            const st = msg.state;
            if (!joined) {
              if (!st.players || !st.players[this.myPlayerId]) return;
              joined = true;
              this._migrating = false;
              this._startGuestHeartbeat();
              this.onStatus({
                connected: true,
                role: 'GUEST',
                label: `Đã vào phòng ${this.roomCode}`,
              });
              finish(true);
            }
            this.latestState = st;
            this._syncVoiceMesh(st);
            this.onState(st);
          }
        });
      });
    } catch (err) {
      this.onError(`Không thể kết nối phòng ${code}: ${err.message || 'Vui lòng thử lại.'}`);
      this.disconnect();
      return false;
    }
  }

  _startGuestHeartbeat() {
    this._stopHeartbeat();
    this._lastHostHeardAt = Date.now();
    this._heartbeatTimer = setInterval(() => {
      if (this.isHost || this.mode !== 'online' || this._intentionalClose) {
        this._stopHeartbeat();
        return;
      }

      if (this.mqtt && this.mqtt.connected && this.topics) {
        this._publish(this.topics.toHost, { type: 'PING', playerId: this.myPlayerId, ts: Date.now() });
      }

      const silentMs = Date.now() - this._lastHostHeardAt;
      if (silentMs > GAME_CONFIG.HOST_TIMEOUT_MS + 4000 && this.latestState && !this._migrating) {
        this._initiateHostMigration();
      }
    }, 4000);
  }

  _stopHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
  }

  // --------------------------------------------------------------------------
  // HOST MIGRATION TỰ ĐỘNG KHI CHỦ PHÒNG RỚT MẠNG
  // --------------------------------------------------------------------------

  _initiateHostMigration() {
    if (!this.latestState || this._migrating || this._intentionalClose) return;
    this._migrating = true;
    this._stopHeartbeat();

    const snap = this.latestState;
    const oldHostId = snap.hostId;
    const newEpoch = (snap.hostEpoch || 0) + 1;

    const order = snap.turnOrder.length > 0 ? snap.turnOrder : Object.keys(snap.players);
    let nextHostId = null;
    for (const candidateId of order) {
      const cand = snap.players[candidateId];
      if (cand && !cand.isBot && !cand.bankrupt && candidateId !== oldHostId) {
        nextHostId = candidateId;
        break;
      }
    }

    if (!nextHostId) {
      this.onError('Chủ phòng đã ngắt kết nối và không còn người chơi kế nhiệm.');
      this._migrating = false;
      return;
    }

    if (nextHostId === this.myPlayerId) {
      this.isHost = true;
      this.engine = new GameRoomController({
        roomCode: this.roomCode,
        hostId: this.myPlayerId,
        mode: 'online',
        onStateChange: (s) => this._onHostStateUpdate(s),
      });
      this.engine.loadSnapshot(snap, this.myPlayerId, newEpoch);
      this.engine.markPlayerConnected(oldHostId, false);
      this.engine.addLog('⚡ Chủ phòng cũ mất kết nối! Đã tự động chuyển quyền Chủ phòng mới.', 'warn');

      if (this.mqtt) {
        this._bindHostMqttEvents(this.mqtt);
      }

      this._migrating = false;
      this.onStatus({
        connected: true,
        role: 'HOST',
        label: `Chủ phòng mới • Mã: ${this.roomCode}`,
        epoch: newEpoch,
      });
      this._onHostStateUpdate(this.engine.getSnapshot());
    } else {
      this.onStatus({
        connected: false,
        role: 'MIGRATING',
        label: 'Đang đồng bộ với Chủ phòng mới...',
      });
      setTimeout(() => {
        if (!this._intentionalClose && !this.isHost && this.topics) {
          this._publish(this.topics.toHost, { type: 'REJOIN', playerId: this.myPlayerId });
          this._migrating = false;
          this._lastHostHeardAt = Date.now();
          this._startGuestHeartbeat();
        }
      }, 1500);
    }
  }

  // --------------------------------------------------------------------------
  // GỬI ACTION (HOST CHẠY TRỰC TIẾP, GUEST GỬI QUA WSS MQTT)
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

    if (this.mqtt && this.mqtt.connected && this.topics) {
      this._publish(this.topics.toHost, {
        type: 'CLIENT_ACTION',
        playerId: this.myPlayerId,
        action,
      });
    } else {
      this.onError('Đang kết nối lại với phòng chơi...');
    }
  }

  notifyLeaving() {
    if (this.mode !== 'online' || !this.topics) return;
    if (!this.isHost && this.mqtt && this.mqtt.connected) {
      this._publish(this.topics.toHost, { type: 'LEAVE', playerId: this.myPlayerId });
    } else if (this.isHost && this.engine && this.myPlayerId) {
      this.engine.removePlayer(this.myPlayerId);
    }
  }

  disconnect() {
    this._intentionalClose = true;
    this._stopHeartbeat();
    if (this._joinRetryTimer) {
      clearInterval(this._joinRetryTimer);
      this._joinRetryTimer = null;
    }
    this.leaveVoiceChat();

    if (this.mqtt) {
      try {
        if (!this.isHost && this.mqtt.connected && this.topics && this.myPlayerId) {
          this._publish(this.topics.toHost, { type: 'LEAVE', playerId: this.myPlayerId });
        }
        this.mqtt.end(true);
      } catch (_) {}
      this.mqtt = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    this.latestState = null;
    this.topics = null;
    this.isHost = false;
    this.mode = null;
    this.roomCode = null;
    this._migrating = false;
  }

  // --------------------------------------------------------------------------
  // WEBRTC P2P REAL-TIME VOICE & VIDEO CALL (KHỞI TẠO KHI NGƯỜI DÙNG BẬT CALL)
  // --------------------------------------------------------------------------

  async _ensureVoicePeer() {
    if (this.peer && !this.peer.destroyed && this.peer.id) return this.peer;
    if (typeof window.Peer === 'undefined') {
      throw new Error('Chưa tải được thư viện WebRTC Call.');
    }
    return new Promise((resolve, reject) => {
      const peerId = `ctp34vc-${this.roomCode}-${this.myPlayerId}`;
      const peer = new window.Peer(peerId, PEER_OPTIONS);
      this.peer = peer;
      let done = false;
      const t = setTimeout(() => {
        if (!done) {
          done = true;
          reject(new Error('Máy chủ Voice/Video phản hồi chậm.'));
        }
      }, 10000);
      peer.on('open', () => {
        if (!done) {
          done = true;
          clearTimeout(t);
          this._bindVoiceCallHandler(peer);
          resolve(peer);
        }
      });
      peer.on('error', (err) => {
        if (!done) {
          done = true;
          clearTimeout(t);
          reject(err);
        }
      });
    });
  }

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
    if (this.mode !== 'online') {
      this.onError('Call Real-Time chỉ khả dụng trong phòng chơi Online.');
      return { active: false, muted: false, cam: false };
    }

    if (this.voiceActive && this.localStream) {
      this.voiceMuted = !this.voiceMuted;
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.voiceMuted;
      }
      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer?.id || null, voiceActive: true, voiceMuted: this.voiceMuted, camActive: this.camActive },
      });
      this._emitMediaChange();
      return { active: true, muted: this.voiceMuted, cam: this.camActive };
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError('Trình duyệt không hỗ trợ micro (cần truy cập qua HTTPS).');
      return { active: false, muted: false, cam: false };
    }

    try {
      const peer = await this._ensureVoicePeer();
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this.voiceActive = true;
      this.voiceMuted = false;
      this.camActive = false;

      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: peer.id, voiceActive: true, voiceMuted: false, camActive: false },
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
    if (this.mode !== 'online') {
      this.onError('Video Call chỉ khả dụng trong phòng chơi Online.');
      return { active: false, muted: false, cam: false };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onError('Trình duyệt không hỗ trợ Camera (cần HTTPS).');
      return { active: false, muted: false, cam: false };
    }

    const existingVid = this.localStream?.getVideoTracks?.() || [];
    if (this.voiceActive && existingVid.length > 0) {
      this.camActive = !this.camActive;
      for (const t of existingVid) t.enabled = this.camActive;
      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: this.peer?.id || null, voiceActive: true, voiceMuted: this.voiceMuted, camActive: this.camActive },
      });
      this._emitMediaChange();
      return { active: true, muted: this.voiceMuted, cam: this.camActive };
    }

    try {
      const peer = await this._ensureVoicePeer();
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

      for (const [, entry] of this.voiceCalls.entries()) {
        try { entry.call.close(); } catch (_) {}
        if (entry.audioEl) entry.audioEl.remove();
      }
      this.voiceCalls.clear();

      this.sendAction({
        type: 'UPDATE_VOICE',
        payload: { voicePeerId: peer.id, voiceActive: true, voiceMuted: false, camActive: true },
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

    if (this.mode === 'online' && this.latestState && this.mqtt?.connected) {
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
}
