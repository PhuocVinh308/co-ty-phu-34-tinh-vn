// ============================================================================
// HOST-AUTHORITATIVE GAME ENGINE & 10-PHASE STATE MACHINE
// ============================================================================

import {
  GAME_CONFIG,
  STATION_RENTS,
  STATION_GROUP,
  UTILITY_MULTIPLIERS,
  UTILITY_GROUP,
  PHASES,
  GROUPS,
  TILES,
  CHANCE_CARDS,
  CHEST_CARDS,
  CARD_MAP,
  TOKEN_OPTIONS,
  formatMoney,
} from './data.js?v=39';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nowTimeStr() {
  const d = new Date();
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export class GameRoomController {
  constructor({ roomCode, hostId, mode = 'online', onStateChange = () => {} }) {
    this.onStateChange = onStateChange;
    this._phaseTimer = null;
    this._botTimer = null;
    this._destroyed = false;

    const properties = {};
    for (const tile of TILES) {
      if (tile.type === 'province' || tile.type === 'station' || tile.type === 'utility') {
        properties[tile.id] = { ownerId: null, houses: 0, mortgaged: false };
      }
    }

    this.state = {
      roomCode,
      hostEpoch: 0,
      hostId,
      mode,
      settings: {
        startingMoney: GAME_CONFIG.STARTING_MONEY,
        goSalary: GAME_CONFIG.GO_SALARY,
        bailCost: GAME_CONFIG.BAIL_COST,
        buildRule: 'vn_traditional', // 'vn_traditional' | 'free_fast' | 'monopoly_strict'
        enableAuction: false,
        requireLapOneToBuy: true,
        auctionTimerSec: 10,
        rentMultiplier: 1,
      },
      phase: PHASES.WAITING_LOBBY,
      phaseDeadline: null,
      stateVersion: 1,
      turnOrder: [],
      currentTurnIndex: 0,
      players: {},
      properties,
      bank: {
        houses: GAME_CONFIG.MAX_HOUSES_BANK,
        hotels: GAME_CONFIG.MAX_HOTELS_BANK,
      },
      dice: [1, 1],
      hasRolled: false,
      extraTurn: false,
      builtThisTurn: false,
      landedOwnTileId: null,
      pendingMove: null,
      pendingBuy: null,
      auction: null,
      activeCard: null,
      debt: null,
      trade: null,
      chanceQueue: shuffle(CHANCE_CARDS.map((c) => c.id)),
      chestQueue: shuffle(CHEST_CARDS.map((c) => c.id)),
      logs: [],
      chatMessages: [],
      lastEvent: { type: 'INIT', payload: null, seq: 1 },
      winnerId: null,
    };
  }

  static restoreFromState(snapshot, newHostId, onStateChange) {
    const ctrl = new GameRoomController({
      roomCode: snapshot.roomCode,
      hostId: newHostId,
      mode: snapshot.mode || 'online',
      onStateChange,
    });
    ctrl.state = JSON.parse(JSON.stringify(snapshot));
    ctrl.state.hostEpoch = (ctrl.state.hostEpoch || 0) + 1;
    ctrl.state.hostId = newHostId;
    ctrl.state.stateVersion = (ctrl.state.stateVersion || 0) + 1;
    ctrl._log(`Host Migration thành công! Chủ phòng mới: ${ctrl.state.players[newHostId]?.name || newHostId} (Epoch #${ctrl.state.hostEpoch}).`, 'warn');
    ctrl._emit('HOST_MIGRATED', { newHostId, hostEpoch: ctrl.state.hostEpoch });
    ctrl._rescheduleTimersFromState();
    return ctrl;
  }

  destroy() {
    this._destroyed = true;
    this._clearTimers();
  }

  _clearTimers() {
    if (this._phaseTimer) {
      clearTimeout(this._phaseTimer);
      this._phaseTimer = null;
    }
    if (this._botTimer) {
      clearTimeout(this._botTimer);
      this._botTimer = null;
    }
  }

  _rescheduleTimersFromState() {
    this._clearTimers();
    if (this._destroyed) return;

    if (this.state.phase === PHASES.MOVING_ANIMATION && this.state.pendingMove) {
      const remaining = this.state.phaseDeadline
        ? Math.max(250, this.state.phaseDeadline - Date.now())
        : 500;
      this._phaseTimer = setTimeout(() => this._completeMove(), remaining);
    } else if (this.state.phase === PHASES.AUCTION_ACTIVE && this.state.auction) {
      const remaining = this.state.phaseDeadline
        ? Math.max(500, this.state.phaseDeadline - Date.now())
        : GAME_CONFIG.AUCTION_TIMER_MS;
      this._phaseTimer = setTimeout(() => this._finalizeAuction(), remaining);
    } else if (this.state.phase === PHASES.POST_ROLL_IDLE) {
      const remaining = this.state.phaseDeadline
        ? Math.max(500, this.state.phaseDeadline - Date.now())
        : 60000;
      this._phaseTimer = setTimeout(() => this._onPostRollTimeout(), remaining);
    }

    this._scheduleBotIfNeeded();
  }

  getSnapshot() {
    return JSON.parse(JSON.stringify(this.state));
  }

  _log(text, tone = 'info') {
    this.state.logs.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      time: nowTimeStr(),
      text,
      tone,
    });
    if (this.state.logs.length > 80) {
      this.state.logs.length = 80;
    }
  }

  _emit(eventType = 'STATE_UPDATE', payload = null) {
    this.state.stateVersion += 1;
    this.state.lastEvent = { type: eventType, payload, seq: this.state.stateVersion };
    if (!this._destroyed) {
      this.onStateChange(this.getSnapshot());
    }
  }

  // --------------------------------------------------------------------------
  // QUẢN LÝ NGƯỜI CHƠI TRONG SẢNH
  // --------------------------------------------------------------------------

  addPlayer({ id, name, colorId, isBot = false, customTokenImage = null }) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) {
      return { ok: false, error: 'Trận đấu đã bắt đầu.' };
    }
    if (this.state.turnOrder.length >= 6) {
      return { ok: false, error: 'Phòng đã đủ tối đa 6 người chơi.' };
    }
    if (this.state.players[id]) {
      this.state.players[id].connected = true;
      this._emit('PLAYER_RECONNECTED', { playerId: id });
      return { ok: true };
    }

    const usedColors = new Set(Object.values(this.state.players).map((p) => p.color));
    let token = TOKEN_OPTIONS.find((t) => t.id === colorId && !usedColors.has(t.color));
    if (!token) {
      token = TOKEN_OPTIONS.find((t) => !usedColors.has(t.color)) || TOKEN_OPTIONS[0];
    }

    const safeCustomImg =
      typeof customTokenImage === 'string' &&
      customTokenImage.startsWith('data:image/') &&
      customTokenImage.length <= 80000
        ? customTokenImage
        : null;

    this.state.players[id] = {
      id,
      name: (name || 'Người chơi').trim().slice(0, 18),
      color: token.color,
      colorId: token.id,
      icon: token.icon,
      tokenImage: safeCustomImg || token.image || null,
      money: this.state.settings?.startingMoney ?? GAME_CONFIG.STARTING_MONEY,
      position: 0,
      lapsCompleted: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      bankrupt: false,
      isBot,
      connected: true,
      doublesCount: 0,
      voicePeerId: null,
      voiceActive: false,
      voiceMuted: false,
      camActive: false,
    };
    this.state.turnOrder.push(id);
    this._log(`${this.state.players[id].name} đã tham gia phòng.`, 'success');
    this._emit('PLAYER_JOINED', { playerId: id });
    return { ok: true };
  }

  removePlayer(playerId) {
    const p = this.state.players[playerId];
    if (!p) return;
    const name = p.name;

    if (this.state.phase === PHASES.WAITING_LOBBY) {
      delete this.state.players[playerId];
      this.state.turnOrder = this.state.turnOrder.filter((id) => id !== playerId);
      this._log(`🚪 ${name} đã rời khỏi phòng chờ.`, 'warn');
      this._emit('PLAYER_LEFT', { playerId, name });
    } else {
      if (!p.connected) return; // Tránh báo trùng 2 lần
      p.connected = false;
      p.voiceActive = false;
      p.camActive = false;
      this._log(`🚪 ${name} đã rời khỏi trận đấu!`, 'danger');
      this._pushChat({ id: 'system', name: 'Hệ thống', color: '#f43f5e' }, `🚪 ${name} đã rời khỏi phòng!`);
      this._emit('PLAYER_LEFT', { playerId, name });

      // Nếu đúng lúc tới lượt người vừa rời thì tự chuyển lượt để phòng không bị treo
      if (this.getCurrentPlayerId() === playerId && this.state.phase !== PHASES.GAME_OVER) {
        this.state.pendingBuy = null;
        this.state.activeCard = null;
        this.state.pendingMove = null;
        this.state.debt = null;
        this._clearTimers();
        const othersConnected = this.getActivePlayers().filter((pl) => pl.id !== playerId && (pl.connected || pl.isBot));
        if (othersConnected.length > 0) {
          this._advanceTurn();
        }
      }
    }
  }

  markPlayerConnected(playerId, connected) {
    if (this.state.players[playerId]) {
      this.state.players[playerId].connected = connected;
      this._emit('PLAYER_CONNECTION', { playerId, connected });
    }
  }

  getCurrentPlayerId() {
    return this.state.turnOrder[this.state.currentTurnIndex] || null;
  }

  getCurrentPlayer() {
    return this.state.players[this.getCurrentPlayerId()] || null;
  }

  getActivePlayers() {
    return this.state.turnOrder
      .map((id) => this.state.players[id])
      .filter((p) => p && !p.bankrupt);
  }

  // --------------------------------------------------------------------------
  // BỘ ĐIỀU PHỐI ACTION TỪ CLIENT (GUEST HOẶC HOST)
  // --------------------------------------------------------------------------

  dispatchAction(senderId, action) {
    if (!action || !action.type) return { ok: false, error: 'Action không hợp lệ.' };

    // Trong chế độ offline Pass & Play, cho phép điều khiển người chơi đang tới lượt hoặc người liên quan
    const actorId = this.state.mode === 'offline' && action.asPlayerId ? action.asPlayerId : senderId;

    switch (action.type) {
      case 'START_GAME':
        return this._handleStartGame(actorId);
      case 'UPDATE_SETTINGS':
        return this._handleUpdateSettings(actorId, action.payload || {});
      case 'UPDATE_LOBBY_PLAYER':
        return this._handleUpdateLobbyPlayer(actorId, action.payload || {});
      case 'ADD_BOT':
        return this._handleAddBot(actorId);
      case 'REMOVE_BOT':
        return this._handleRemoveBot(actorId, action.payload?.botId);
      case 'ROLL_DICE':
        return this._handleRollDice(actorId);
      case 'BUY_PROVINCE':
        return this._handleBuyProvince(actorId);
      case 'DECLINE_BUY':
        return this._handleDeclineBuy(actorId);
      case 'PLACE_BID':
        return this._handlePlaceBid(actorId, action.payload?.amount);
      case 'PASS_AUCTION':
        return this._handlePassAuction(actorId);
      case 'BUILD_HOUSE':
        return this._handleBuildHouse(actorId, action.payload?.tileId);
      case 'SELL_HOUSE':
        return this._handleSellHouse(actorId, action.payload?.tileId);
      case 'MORTGAGE':
        return this._handleMortgage(actorId, action.payload?.tileId);
      case 'UNMORTGAGE':
        return this._handleUnmortgage(actorId, action.payload?.tileId);
      case 'PROPOSE_TRADE':
        return this._handleProposeTrade(actorId, action.payload || {});
      case 'ACCEPT_TRADE':
        return this._handleAcceptTrade(actorId);
      case 'REJECT_TRADE':
        return this._handleRejectTrade(actorId);
      case 'ACK_CARD':
        return this._handleAckCard(actorId);
      case 'PAY_BAIL':
        return this._handlePayBail(actorId);
      case 'USE_JAIL_CARD':
        return this._handleUseJailCard(actorId);
      case 'PAY_DEBT':
        return this._handlePayDebt(actorId);
      case 'DECLARE_BANKRUPTCY':
        return this._handleDeclareBankruptcy(actorId);
      case 'END_TURN':
        return this._handleEndTurn(actorId);
      case 'SEND_EMOTE':
        return this._handleSendEmote(actorId, action.payload?.text);
      case 'SEND_CHAT':
        return this._handleSendChat(actorId, action.payload?.text);
      case 'UPDATE_VOICE':
        return this._handleUpdateVoice(actorId, action.payload || {});
      default:
        return { ok: false, error: `Không hỗ trợ action: ${action.type}` };
    }
  }

  _handleUpdateVoice(playerId, { voicePeerId, voiceActive, voiceMuted, camActive }) {
    const p = this.state.players[playerId];
    if (!p) return { ok: false };
    if (voicePeerId !== undefined) p.voicePeerId = voicePeerId;
    if (voiceActive !== undefined) p.voiceActive = Boolean(voiceActive);
    if (voiceMuted !== undefined) p.voiceMuted = Boolean(voiceMuted);
    if (camActive !== undefined) p.camActive = Boolean(camActive);
    this._emit('VOICE_UPDATED', { playerId, voiceActive: p.voiceActive, voiceMuted: p.voiceMuted, camActive: p.camActive });
    return { ok: true };
  }

  _handleSendEmote(playerId, text) {
    const p = this.state.players[playerId];
    if (!p || !text) return { ok: false };
    const clean = String(text).trim().slice(0, 28);
    if (!clean) return { ok: false };
    this._pushChat(p, clean);
    this._emit('PLAYER_EMOTE', { playerId, text: clean });
    return { ok: true };
  }

  _handleSendChat(playerId, text) {
    const p = this.state.players[playerId];
    if (!p || !text) return { ok: false };
    const clean = String(text).trim().slice(0, 120);
    if (!clean) return { ok: false };
    this._pushChat(p, clean);
    this._emit('PLAYER_EMOTE', { playerId, text: clean.slice(0, 28) });
    return { ok: true };
  }

  _pushChat(player, text) {
    if (!this.state.chatMessages) this.state.chatMessages = [];
    this.state.chatMessages.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      name: player.name,
      color: player.color,
      time: nowTimeStr().slice(0, 5),
      text,
    });
    if (this.state.chatMessages.length > 60) {
      this.state.chatMessages.shift();
    }
  }

  // --------------------------------------------------------------------------
  // LOBBY HANDLERS
  // --------------------------------------------------------------------------

  _handleUpdateSettings(actorId, partial) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) return { ok: false, error: 'Chỉ cấu hình trước khi bắt đầu.' };
    if (actorId !== this.state.hostId && this.state.mode !== 'offline') {
      return { ok: false, error: 'Chỉ chủ phòng mới được chỉnh cấu hình.' };
    }
    const s = this.state.settings;
    if (partial.startingMoney !== undefined) {
      s.startingMoney = Math.max(100, Math.min(50000, Number(partial.startingMoney) || 500));
      for (const p of Object.values(this.state.players)) {
        p.money = s.startingMoney;
      }
    }
    if (partial.goSalary !== undefined) {
      s.goSalary = Math.max(50, Math.min(2000, Number(partial.goSalary) || 200));
    }
    if (partial.bailCost !== undefined) {
      s.bailCost = Math.max(0, Math.min(1000, Number(partial.bailCost) || 100));
    }
    if (['vn_traditional', 'free_fast', 'monopoly_strict'].includes(partial.buildRule)) {
      s.buildRule = partial.buildRule;
    }
    if (partial.enableAuction !== undefined) {
      s.enableAuction = Boolean(partial.enableAuction);
    }
    if (partial.requireLapOneToBuy !== undefined) {
      s.requireLapOneToBuy = Boolean(partial.requireLapOneToBuy);
    }
    if (partial.auctionTimerSec !== undefined) {
      s.auctionTimerSec = Math.max(5, Math.min(30, Number(partial.auctionTimerSec) || 10));
    }
    if (partial.rentMultiplier !== undefined) {
      s.rentMultiplier = Math.max(0.5, Math.min(3, Number(partial.rentMultiplier) || 1));
    }
    this._emit('SETTINGS_UPDATED', { settings: s });
    return { ok: true };
  }

  _handleUpdateLobbyPlayer(playerId, { name, colorId }) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) return { ok: false, error: 'Game đã chạy.' };
    const p = this.state.players[playerId];
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (name && name.trim()) p.name = name.trim().slice(0, 18);
    if (colorId) {
      const token = TOKEN_OPTIONS.find((t) => t.id === colorId);
      const taken = Object.values(this.state.players).some((o) => o.id !== playerId && o.colorId === colorId);
      if (token && !taken) {
        p.color = token.color;
        p.colorId = token.id;
        p.icon = token.icon;
        p.tokenImage = token.image || null;
      }
    }
    this._emit('LOBBY_UPDATED');
    return { ok: true };
  }

  _handleAddBot(actorId) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) return { ok: false, error: 'Game đã chạy.' };
    if (actorId !== this.state.hostId && this.state.mode !== 'offline') {
      return { ok: false, error: 'Chỉ chủ phòng mới được thêm Bot.' };
    }
    const botNum = Object.values(this.state.players).filter((p) => p.isBot).length + 1;
    const botNames = ['Tỷ Phú AI', 'Đại Gia AI', 'Ông Trùm AI', 'Vua Địa Ốc', 'Chiến Thần AI'];
    const name = botNames[(botNum - 1) % botNames.length];
    return this.addPlayer({ id: `bot_${Date.now()}_${botNum}`, name, isBot: true });
  }

  _handleRemoveBot(actorId, botId) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) return { ok: false, error: 'Game đã chạy.' };
    if (actorId !== this.state.hostId && this.state.mode !== 'offline') {
      return { ok: false, error: 'Chỉ chủ phòng mới được xóa Bot.' };
    }
    if (this.state.players[botId]?.isBot) {
      this.removePlayer(botId);
    }
    return { ok: true };
  }

  _handleStartGame(actorId) {
    if (this.state.phase !== PHASES.WAITING_LOBBY) return { ok: false, error: 'Trận đấu đã bắt đầu.' };
    if (actorId !== this.state.hostId && this.state.mode !== 'offline') {
      return { ok: false, error: 'Chỉ chủ phòng mới có thể bắt đầu.' };
    }
    if (this.state.turnOrder.length < 2) {
      return { ok: false, error: 'Cần ít nhất 2 người chơi (hoặc thêm Bot) để bắt đầu.' };
    }

    this.state.turnOrder = shuffle(this.state.turnOrder);
    this.state.currentTurnIndex = 0;
    this.state.phase = PHASES.PRE_ROLL;
    this.state.hasRolled = false;
    this.state.extraTurn = false;
    const first = this.getCurrentPlayer();
    this._log(`Trận đấu bắt đầu! Thứ tự đi đầu tiên: ${first.name}.`, 'success');
    this._emit('GAME_STARTED');
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // JAIL ACTIONS (PRE_ROLL)
  // --------------------------------------------------------------------------

  _handlePayBail(playerId) {
    if (this.state.phase !== PHASES.PRE_ROLL || playerId !== this.getCurrentPlayerId()) {
      return { ok: false, error: 'Không thể nộp tiền bảo lãnh lúc này.' };
    }
    const p = this.state.players[playerId];
    const bailCost = this.state.settings?.bailCost ?? GAME_CONFIG.BAIL_COST;
    if (!p.inJail) return { ok: false, error: 'Bạn không ở trong Tạm Giam.' };
    if (p.money < bailCost) {
      return { ok: false, error: `Cần ${formatMoney(bailCost)} để bảo lãnh.` };
    }
    p.money -= bailCost;
    p.inJail = false;
    p.jailTurns = 0;
    this._log(`${p.name} nộp ${formatMoney(bailCost)} bảo lãnh ra khỏi Tạm Giam!`, 'info');
    this._emit('PAY_MONEY', { playerId, amount: bailCost });
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  _handleUseJailCard(playerId) {
    if (this.state.phase !== PHASES.PRE_ROLL || playerId !== this.getCurrentPlayerId()) {
      return { ok: false, error: 'Không thể dùng Lệnh ân xá lúc này.' };
    }
    const p = this.state.players[playerId];
    if (!p.inJail) return { ok: false, error: 'Bạn không ở trong Tạm Giam.' };
    if (p.jailCards <= 0) return { ok: false, error: 'Bạn không có thẻ Lệnh ân xá.' };
    p.jailCards -= 1;
    p.inJail = false;
    p.jailTurns = 0;
    this._log(`${p.name} sử dụng thẻ Lệnh Ân Xá để tự do!`, 'success');
    this._emit('JAIL_CARD_USED', { playerId });
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // ROLL DICE & MOVEMENT
  // --------------------------------------------------------------------------

  _handleRollDice(playerId) {
    if (this.state.phase !== PHASES.PRE_ROLL || playerId !== this.getCurrentPlayerId()) {
      return { ok: false, error: 'Chưa tới lượt tung xúc xắc của bạn.' };
    }
    const p = this.state.players[playerId];
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const sum = d1 + d2;
    const isDouble = d1 === d2;
    this.state.dice = [d1, d2];
    this.state.hasRolled = true;

    // Đang trong Tạm Giam
    if (p.inJail) {
      if (isDouble) {
        p.inJail = false;
        p.jailTurns = 0;
        p.doublesCount = 0;
        this.state.extraTurn = false;
        this._log(`${p.name} tung được đôi [${d1}-${d2}] và thoát khỏi Tạm Giam! Di chuyển ${sum} ô.`, 'success');
        this._startMove(playerId, sum, true);
        return { ok: true };
      }
      p.jailTurns += 1;
      if (p.jailTurns >= GAME_CONFIG.MAX_JAIL_TURNS) {
        const bailCost = this.state.settings?.bailCost ?? GAME_CONFIG.BAIL_COST;
        this._log(`${p.name} tung [${d1}-${d2}] (lượt 3 trong tù) — bắt buộc nộp ${formatMoney(bailCost)} bảo lãnh!`, 'warn');
        this._chargePlayer(playerId, 'bank', bailCost, 'Nộp bảo lãnh bắt buộc sau 3 lượt Tạm Giam', {
          type: 'JAIL_RELEASE_MOVE',
          steps: sum,
        });
        return { ok: true };
      }
      this._log(`${p.name} tung [${d1}-${d2}] không ra đôi (lượt ${p.jailTurns}/${GAME_CONFIG.MAX_JAIL_TURNS} trong Tạm Giam).`, 'warn');
      this._enterPostRollIdle('DICE_ROLLED', { playerId, dice: [d1, d2], stayedInJail: true });
      return { ok: true };
    }

    // Bình thường (không trong tù)
    if (isDouble) {
      p.doublesCount += 1;
      if (p.doublesCount >= 3) {
        p.doublesCount = 0;
        this.state.extraTurn = false;
        this._log(`${p.name} tung đôi [${d1}-${d2}] 3 lần liên tiếp — vào thẳng Tạm Giam!`, 'danger');
        this._sendToJail(playerId, true);
        return { ok: true };
      }
      this.state.extraTurn = true;
      this._log(`${p.name} tung được ĐÔI [${d1}-${d2}] (tổng ${sum}) — được thêm 1 lượt tung!`, 'success');
    } else {
      p.doublesCount = 0;
      this.state.extraTurn = false;
      this._log(`${p.name} tung xúc xắc được [${d1}-${d2}] (tổng ${sum}).`, 'info');
    }

    this._startMove(playerId, sum, true);
    return { ok: true };
  }

  _startMove(playerId, steps, collectGo = true) {
    const p = this.state.players[playerId];
    const from = p.position;
    const direction = steps >= 0 ? 1 : -1;
    const absSteps = Math.abs(steps);
    const to = (from + steps + GAME_CONFIG.BOARD_SIZE * 2) % GAME_CONFIG.BOARD_SIZE;
    const duration = absSteps * GAME_CONFIG.STEP_ANIMATION_MS + 300;

    this.state.phase = PHASES.MOVING_ANIMATION;
    this.state.phaseDeadline = Date.now() + duration;
    this.state.pendingMove = {
      playerId,
      from,
      to,
      steps: absSteps,
      direction,
      collectGo,
    };

    this._emit('DICE_ROLLED', { playerId, dice: this.state.dice, move: this.state.pendingMove });
    this._clearTimers();
    this._phaseTimer = setTimeout(() => this._completeMove(), duration);
  }

  _completeMove() {
    this._phaseTimer = null;
    const move = this.state.pendingMove;
    if (!move || this.state.phase !== PHASES.MOVING_ANIMATION) return;

    const p = this.state.players[move.playerId];
    this.state.pendingMove = null;
    this.state.phaseDeadline = null;

    if (!p || p.bankrupt) {
      this._advanceTurn();
      return;
    }

    // Kiểm tra đi qua hoặc dừng tại Xuất Phát (ô 0) khi đi tiến
    if (move.collectGo && move.direction > 0) {
      const passedGo = move.from + move.steps >= GAME_CONFIG.BOARD_SIZE;
      if (passedGo) {
        const salary = this.state.settings?.goSalary ?? GAME_CONFIG.GO_SALARY;
        p.money += salary;
        p.lapsCompleted = (p.lapsCompleted || 0) + 1;
        const unlockNote = p.lapsCompleted === 1 && this.state.settings?.requireLapOneToBuy !== false
          ? ' — Đã hết Vòng 1, mở khóa quyền MUA ĐẤT!'
          : '';
        this._log(`${p.name} qua ô XUẤT PHÁT (Vòng ${p.lapsCompleted}), nhận +${formatMoney(salary)}${unlockNote}`, 'success');
      }
    }

    p.position = move.to;
    this._resolveLanding(p.id, p.position);
  }

  _resolveLanding(playerId, tileId) {
    const p = this.state.players[playerId];
    const tile = TILES[tileId];

    if (tile.type === 'go' || tile.type === 'free_parking' || tile.type === 'jail') {
      if (tile.type === 'jail') {
        this._log(`${p.name} ghé Thăm Tù tại ô 11.`, 'info');
      } else if (tile.type === 'free_parking') {
        this._log(`${p.name} dừng nghỉ tại Trạm Dừng Chân Xuyên Việt.`, 'info');
      }
      this._afterTileResolution();
      return;
    }

    if (tile.type === 'go_to_jail') {
      this._log(`${p.name} rơi vào ô VÀO TÙ! Chuyển thẳng sang Tạm Giam (ô 11).`, 'danger');
      this._sendToJail(playerId, true);
      return;
    }

    if (tile.type === 'tax') {
      this._log(`${p.name} phải nộp ${formatMoney(tile.amount)} (${tile.name}).`, 'warn');
      this._chargePlayer(playerId, 'bank', tile.amount, tile.name, { type: 'AFTER_TILE' });
      return;
    }

    if (tile.type === 'chance' || tile.type === 'chest') {
      // Rút ngẫu nhiên hoàn toàn (random) từ bộ 16 thẻ Cơ Hội / Khí Vận
      const pool = tile.type === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
      const card = pool[Math.floor(Math.random() * pool.length)];
      this.state.activeCard = { playerId, cardId: card.id, deck: tile.type };
      this.state.phase = PHASES.CARD_RESOLUTION;
      this._log(`${p.name} bốc ngẫu nhiên thẻ ${tile.type === 'chance' ? 'Cơ Hội' : 'Khí Vận'}: "${card.title}"`, 'info');
      this._emit('CARD_DRAWN', { playerId, cardId: card.id, deck: tile.type });
      this._scheduleBotIfNeeded();
      return;
    }

    if (tile.type === 'province' || tile.type === 'station' || tile.type === 'utility') {
      const prop = this.state.properties[tile.id];
      if (!prop.ownerId) {
        if (this.state.settings?.requireLapOneToBuy !== false && (p.lapsCompleted || 0) < 1) {
          this._log(`${p.name} ghé ${tile.name} (đang Vòng 1 — cần hoàn thành Vòng 1 qua Xuất Phát mới được mua).`, 'info');
          this._afterTileResolution();
          return;
        }
        this.state.pendingBuy = { playerId, tileId: tile.id, mode: 'BUY' };
        this.state.phase = PHASES.BUY_OR_PASS;
        this._emit('LANDED_UNOWNED', { playerId, tileId: tile.id });
        this._scheduleBotIfNeeded();
        return;
      }

      if (prop.ownerId === playerId) {
        if (tile.type === 'station' || tile.type === 'utility') {
          this._log(`${p.name} dừng tại cơ sở của mình: ${tile.name}.`, 'info');
          this._afterTileResolution();
          return;
        }
        this.state.landedOwnTileId = tile.id;
        if (!prop.mortgaged && prop.houses < 5 && !this.state.builtThisTurn) {
          this.state.pendingBuy = { playerId, tileId: tile.id, mode: 'UPGRADE' };
          this.state.phase = PHASES.BUY_OR_PASS;
          this._log(`${p.name} dừng lại tỉnh nhà ${tile.name} — có thể xây tối đa 1 cấp!`, 'info');
          this._emit('LANDED_OWN_PROVINCE', { playerId, tileId: tile.id });
          this._scheduleBotIfNeeded();
          return;
        }
        this._log(`${p.name} ghé thăm tỉnh nhà ${tile.name}.`, 'info');
        this._afterTileResolution();
        return;
      }

      if (prop.mortgaged) {
        this._log(`${tile.name} đang bị thế chấp — ${p.name} không phải trả tiền thuê.`, 'info');
        this._afterTileResolution();
        return;
      }

      const owner = this.state.players[prop.ownerId];
      const rent = this.calculateRent(tile.id);
      this._log(`${p.name} dừng tại ${tile.name} (của ${owner.name}) — tiền thuê ${formatMoney(rent)}.`, 'warn');
      this._chargePlayer(playerId, owner.id, rent, `Tiền thuê đất tại ${tile.name}`, { type: 'AFTER_TILE' });
    }
  }

  _sendToJail(playerId, endTurnImmediately = true) {
    const p = this.state.players[playerId];
    p.position = GAME_CONFIG.JAIL_TILE;
    p.inJail = true;
    p.jailTurns = 0;
    p.doublesCount = 0;
    this.state.extraTurn = false;
    this.state.pendingMove = null;
    this.state.phaseDeadline = null;
    this._emit('SENT_TO_JAIL', { playerId });
    if (endTurnImmediately) {
      this._advanceTurn();
    } else {
      this.state.phase = PHASES.POST_ROLL_IDLE;
      this._scheduleBotIfNeeded();
    }
  }

  _afterTileResolution() {
    if (this._checkGameOver()) return;
    const p = this.getCurrentPlayer();
    if (!p || p.bankrupt) {
      this._advanceTurn();
      return;
    }
    if (this.state.extraTurn && !p.inJail) {
      this.state.extraTurn = false;
      this.state.hasRolled = false;
      this.state.builtThisTurn = false;
      this.state.landedOwnTileId = null;
      this.state.phaseDeadline = null;
      this.state.phase = PHASES.PRE_ROLL;
      this._log(`${p.name} được tung tiếp xúc xắc do vừa tung đôi!`, 'success');
      this._emit('EXTRA_TURN', { playerId: p.id });
      this._scheduleBotIfNeeded();
    } else {
      this._enterPostRollIdle('TURN_IDLE', { playerId: p.id });
    }
  }

  // --------------------------------------------------------------------------
  // BUY OR AUCTION
  // --------------------------------------------------------------------------

  _handleBuyProvince(playerId) {
    if (this.state.phase !== PHASES.BUY_OR_PASS || this.state.pendingBuy?.playerId !== playerId) {
      return { ok: false, error: 'Không trong trạng thái mua/xây.' };
    }
    const { tileId, mode } = this.state.pendingBuy;
    const p = this.state.players[playerId];
    const tile = TILES[tileId];

    // Trường hợp vào ô tỉnh nhà -> Xây nhà / nâng cấp ngay
    if (mode === 'UPGRADE') {
      const check = this.canBuildHouse(playerId, tileId);
      if (!check.ok) return { ok: false, error: check.reason };
      const prop = this.state.properties[tileId];
      p.money -= tile.houseCost;
      if (prop.houses === 4) {
        prop.houses = 5;
        this.state.bank.hotels -= 1;
        this.state.bank.houses = Math.min(GAME_CONFIG.MAX_HOUSES_BANK, this.state.bank.houses + 4);
        this._log(`${p.name} nâng cấp 1 Tổ hợp tại ${tile.name} (-${formatMoney(tile.houseCost)})!`, 'success');
      } else {
        prop.houses += 1;
        this.state.bank.houses -= 1;
        this._log(`${p.name} xây Chi nhánh #${prop.houses} tại ${tile.name} (-${formatMoney(tile.houseCost)})!`, 'success');
      }
      this.state.pendingBuy = null;
      this.state.builtThisTurn = true;
      this._emit('HOUSE_BUILT', { playerId, tileId, houses: prop.houses });
      this._afterTileResolution();
      return { ok: true };
    }

    if (p.money < tile.price) {
      return { ok: false, error: `Bạn không đủ ${formatMoney(tile.price)} để mua ${tile.name}.` };
    }

    p.money -= tile.price;
    this.state.properties[tile.id].ownerId = playerId;
    this.state.pendingBuy = null;
    this._log(`${p.name} đã mua ${tile.name} với giá ${formatMoney(tile.price)}!`, 'success');
    this._emit('PROVINCE_BOUGHT', { playerId, tileId: tile.id, price: tile.price });
    this._afterTileResolution();
    return { ok: true };
  }

  _handleDeclineBuy(playerId) {
    if (this.state.phase !== PHASES.BUY_OR_PASS || this.state.pendingBuy?.playerId !== playerId) {
      return { ok: false, error: 'Không trong trạng thái mua/xây.' };
    }
    const { tileId, mode } = this.state.pendingBuy;
    const tile = TILES[tileId];
    this.state.pendingBuy = null;

    // Nếu là bỏ qua xây nhà trên tỉnh nhà -> không đấu giá, tiếp tục lượt
    if (mode === 'UPGRADE') {
      this._log(`${this.state.players[playerId].name} bỏ qua xây nhà tại ${tile.name}.`, 'info');
      this._afterTileResolution();
      return { ok: true };
    }

    if (this.state.settings?.enableAuction === false) {
      this._log(`${this.state.players[playerId].name} bỏ qua mua ${tile.name}.`, 'info');
      this._afterTileResolution();
      return { ok: true };
    }

    this._log(`${this.state.players[playerId].name} từ chối mua ${tile.name} — MỞ ĐẤU GIÁ TOÀN BÀN!`, 'warn');
    this._startAuction(tileId);
    return { ok: true };
  }

  _startAuction(tileId) {
    const timerMs = (this.state.settings?.auctionTimerSec || 10) * 1000;
    this.state.phase = PHASES.AUCTION_ACTIVE;
    this.state.phaseDeadline = Date.now() + timerMs;
    this.state.auction = {
      tileId,
      highestBid: 0,
      highestBidderId: null,
      minNextBid: GAME_CONFIG.AUCTION_START_BID,
      passedIds: [],
    };
    this._emit('AUCTION_STARTED', { tileId });
    this._clearTimers();
    this._phaseTimer = setTimeout(() => this._finalizeAuction(), timerMs);
    this._scheduleBotIfNeeded();
  }

  _handlePlaceBid(playerId, amount) {
    if (this.state.phase !== PHASES.AUCTION_ACTIVE || !this.state.auction) {
      return { ok: false, error: 'Không có phiên đấu giá nào đang diễn ra.' };
    }
    const p = this.state.players[playerId];
    const auc = this.state.auction;
    if (!p || p.bankrupt) return { ok: false, error: 'Người chơi không hợp lệ.' };
    if (auc.passedIds.includes(playerId)) return { ok: false, error: 'Bạn đã bỏ lượt đấu giá này.' };
    if (auc.highestBidderId === playerId) return { ok: false, error: 'Bạn đang là người trả giá cao nhất.' };

    const bid = Number(amount);
    if (!Number.isFinite(bid) || bid < auc.minNextBid) {
      return { ok: false, error: `Giá đấu tối thiểu là ${formatMoney(auc.minNextBid)}.` };
    }
    if (bid > p.money) {
      return { ok: false, error: 'Số tiền đấu giá vượt quá tiền mặt hiện có.' };
    }

    const timerMs = (this.state.settings?.auctionTimerSec || 10) * 1000;
    auc.highestBid = bid;
    auc.highestBidderId = playerId;
    auc.minNextBid = bid + GAME_CONFIG.AUCTION_BID_STEP;
    this.state.phaseDeadline = Date.now() + timerMs;

    const tile = TILES[auc.tileId];
    this._log(`${p.name} trả giá ${formatMoney(bid)} cho ${tile.name}!`, 'info');
    this._emit('AUCTION_BID', { playerId, amount: bid });

    // Kiểm tra xem tất cả người chơi khác đã bỏ cuộc chưa
    const activeIds = this.getActivePlayers().map((pl) => pl.id);
    const remainingOthers = activeIds.filter((id) => id !== playerId && !auc.passedIds.includes(id));
    if (remainingOthers.length === 0) {
      this._finalizeAuction();
      return { ok: true };
    }

    this._clearTimers();
    this._phaseTimer = setTimeout(() => this._finalizeAuction(), timerMs);
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  _handlePassAuction(playerId) {
    if (this.state.phase !== PHASES.AUCTION_ACTIVE || !this.state.auction) {
      return { ok: false, error: 'Không có phiên đấu giá nào.' };
    }
    const auc = this.state.auction;
    if (auc.highestBidderId === playerId) {
      return { ok: false, error: 'Bạn đang dẫn đầu giá, không thể bỏ cuộc.' };
    }
    if (!auc.passedIds.includes(playerId)) {
      auc.passedIds.push(playerId);
      this._log(`${this.state.players[playerId]?.name} bỏ lượt đấu giá.`, 'info');
    }

    const activeIds = this.getActivePlayers().map((pl) => pl.id);
    const nonPassed = activeIds.filter((id) => !auc.passedIds.includes(id));

    if (nonPassed.length === 0 || (nonPassed.length === 1 && auc.highestBidderId === nonPassed[0])) {
      this._finalizeAuction();
    } else {
      this._emit('AUCTION_PASS', { playerId });
      this._scheduleBotIfNeeded();
    }
    return { ok: true };
  }

  _finalizeAuction() {
    this._clearTimers();
    const auc = this.state.auction;
    if (!auc || this.state.phase !== PHASES.AUCTION_ACTIVE) return;

    const tile = TILES[auc.tileId];
    this.state.auction = null;
    this.state.phaseDeadline = null;

    if (auc.highestBidderId && auc.highestBid > 0) {
      const winner = this.state.players[auc.highestBidderId];
      if (winner && !winner.bankrupt && winner.money >= auc.highestBid) {
        winner.money -= auc.highestBid;
        this.state.properties[tile.id].ownerId = winner.id;
        this._log(`Đấu giá kết thúc! ${winner.name} thắng ${tile.name} với giá ${formatMoney(auc.highestBid)}!`, 'success');
        this._emit('PROVINCE_BOUGHT', { playerId: winner.id, tileId: tile.id, price: auc.highestBid });
      }
    } else {
      this._log(`Đấu giá ${tile.name} kết thúc không có người mua.`, 'info');
      this._emit('AUCTION_ENDED_EMPTY', { tileId: tile.id });
    }

    this._afterTileResolution();
  }

  // --------------------------------------------------------------------------
  // CARD RESOLUTION
  // --------------------------------------------------------------------------

  _handleAckCard(playerId) {
    if (this.state.phase !== PHASES.CARD_RESOLUTION || this.state.activeCard?.playerId !== playerId) {
      return { ok: false, error: 'Không có thẻ cần xác nhận.' };
    }
    const { cardId } = this.state.activeCard;
    const card = CARD_MAP[cardId];
    const p = this.state.players[playerId];
    this.state.activeCard = null;

    switch (card.action) {
      case 'COLLECT': {
        p.money += card.amount;
        this._log(`${p.name} nhận +${formatMoney(card.amount)} từ thẻ "${card.title}".`, 'success');
        this._emit('RECEIVE_MONEY', { playerId, amount: card.amount });
        this._afterTileResolution();
        break;
      }
      case 'PAY': {
        this._chargePlayer(playerId, 'bank', card.amount, card.title, { type: 'AFTER_TILE' });
        break;
      }
      case 'MOVE_TO': {
        let steps = (card.target - p.position + GAME_CONFIG.BOARD_SIZE) % GAME_CONFIG.BOARD_SIZE;
        if (steps === 0) steps = GAME_CONFIG.BOARD_SIZE;
        this._startMove(playerId, steps, card.collectGo !== false);
        break;
      }
      case 'MOVE_REL': {
        this._startMove(playerId, card.steps, false);
        break;
      }
      case 'GO_TO_JAIL': {
        this._log(`${p.name} bị đưa thẳng vào Tạm Giam do thẻ "${card.title}"!`, 'danger');
        this._sendToJail(playerId, true);
        break;
      }
      case 'JAIL_CARD': {
        p.jailCards += 1;
        this._log(`${p.name} nhận được 1 thẻ Lệnh Ân Xá!`, 'success');
        this._emit('RECEIVE_MONEY', { playerId });
        this._afterTileResolution();
        break;
      }
      case 'REPAIR': {
        let houses = 0;
        let hotels = 0;
        for (const [tid, prop] of Object.entries(this.state.properties)) {
          if (prop.ownerId === playerId) {
            if (prop.houses === 5) hotels += 1;
            else houses += prop.houses;
          }
        }
        const total = houses * card.perHouse + hotels * card.perHotel;
        if (total === 0) {
          this._log(`${p.name} chưa có công trình nào nên miễn phí sửa chữa.`, 'info');
          this._afterTileResolution();
        } else {
          this._log(`${p.name} phải trả ${formatMoney(total)} (${houses} Chi nhánh, ${hotels} Tổ hợp).`, 'warn');
          this._chargePlayer(playerId, 'bank', total, card.title, { type: 'AFTER_TILE' });
        }
        break;
      }
      case 'PAY_ALL': {
        const others = this.getActivePlayers().filter((o) => o.id !== playerId);
        const total = others.length * card.amount;
        if (total === 0) {
          this._afterTileResolution();
        } else {
          this._chargePlayer(playerId, 'all_others', total, card.title, {
            type: 'PAY_ALL_OTHERS',
            perPlayer: card.amount,
          });
        }
        break;
      }
      case 'COLLECT_ALL': {
        const others = this.getActivePlayers().filter((o) => o.id !== playerId);
        let collected = 0;
        for (const o of others) {
          const paid = Math.min(o.money, card.amount);
          o.money -= paid;
          p.money += paid;
          collected += paid;
        }
        this._log(`${p.name} thu tổng cộng +${formatMoney(collected)} từ các người chơi khác!`, 'success');
        this._emit('RECEIVE_MONEY', { playerId, amount: collected });
        this._afterTileResolution();
        break;
      }
      default:
        this._afterTileResolution();
    }
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // RENT, MONOPOLY, BUILDING, MORTGAGE
  // --------------------------------------------------------------------------

  hasMonopoly(playerId, groupId) {
    const group = GROUPS[groupId];
    if (!group) return false;
    return group.tiles.every((tid) => this.state.properties[tid]?.ownerId === playerId);
  }

  countOwnedStations(playerId) {
    return STATION_GROUP.tiles.filter((tid) => this.state.properties[tid]?.ownerId === playerId).length;
  }

  countOwnedUtilities(playerId) {
    return UTILITY_GROUP.tiles.filter((tid) => this.state.properties[tid]?.ownerId === playerId).length;
  }

  calculateRent(tileId) {
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    if (!tile || !prop || !prop.ownerId || prop.mortgaged) return 0;
    const mult = this.state.settings?.rentMultiplier || 1;
    if (tile.type === 'station') {
      const count = Math.max(1, Math.min(4, this.countOwnedStations(prop.ownerId)));
      return Math.round(STATION_RENTS[count - 1] * mult);
    }
    if (tile.type === 'utility') {
      const count = Math.max(1, Math.min(2, this.countOwnedUtilities(prop.ownerId)));
      const diceSum = (this.state.dice?.[0] || 1) + (this.state.dice?.[1] || 1);
      return Math.round(diceSum * UTILITY_MULTIPLIERS[count - 1] * mult);
    }
    if (tile.type !== 'province') return 0;
    if (prop.houses > 0) {
      return Math.round(tile.rent[prop.houses] * mult);
    }
    const isMonopoly = this.hasMonopoly(prop.ownerId, tile.group);
    const base = isMonopoly ? tile.rent[0] * 2 : tile.rent[0];
    return Math.round(base * mult);
  }

  canBuildHouse(playerId, tileId) {
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    const p = this.state.players[playerId];
    if (!tile || tile.type !== 'province' || !prop || !p || p.bankrupt) return { ok: false, reason: 'Ô không hợp lệ.' };
    if (prop.ownerId !== playerId) return { ok: false, reason: 'Bạn không sở hữu tỉnh này.' };
    if (prop.mortgaged) return { ok: false, reason: 'Tỉnh này đang bị thế chấp.' };
    if (prop.houses >= 5) return { ok: false, reason: 'Đã đạt cấp tối đa (1 Tổ hợp).' };

    const rule = this.state.settings?.buildRule || 'vn_traditional';
    if (rule === 'vn_traditional') {
      if (this.state.builtThisTurn) {
        return { ok: false, reason: 'Mỗi lượt chỉ được xây tối đa 1 cấp.' };
      }
      if (p.position !== tileId || this.state.landedOwnTileId !== tileId) {
        return { ok: false, reason: 'Phải đi qua và dừng lại đúng ô của mình từ lần thứ 2 trở đi mới được xây.' };
      }
    } else if (rule === 'monopoly_strict') {
      if (!this.hasMonopoly(playerId, tile.group)) {
        return { ok: false, reason: 'Cần sở hữu đủ toàn bộ cụm vùng màu.' };
      }
      const groupTiles = GROUPS[tile.group].tiles;
      if (groupTiles.some((tid) => this.state.properties[tid].mortgaged)) {
        return { ok: false, reason: 'Có tỉnh trong vùng đang bị thế chấp.' };
      }
    }

    if (prop.houses === 4) {
      if (this.state.bank.hotels <= 0) return { ok: false, reason: 'Ngân hàng đã hết Tổ hợp (tối đa 12).' };
    } else {
      if (this.state.bank.houses <= 0) return { ok: false, reason: 'Ngân hàng đã hết Chi nhánh (tối đa 32).' };
    }

    if (p.money < tile.houseCost) {
      return { ok: false, reason: `Không đủ tiền (cần ${formatMoney(tile.houseCost)}).` };
    }
    return { ok: true };
  }

  canSellHouse(playerId, tileId) {
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    if (!tile || tile.type !== 'province' || !prop || prop.ownerId !== playerId) {
      return { ok: false, reason: 'Bạn không sở hữu tỉnh này.' };
    }
    if (prop.houses <= 0) return { ok: false, reason: 'Chưa có công trình để bán.' };
    return { ok: true };
  }

  canMortgage(playerId, tileId) {
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    if (!tile || (tile.type !== 'province' && tile.type !== 'station' && tile.type !== 'utility') || !prop || prop.ownerId !== playerId) {
      return { ok: false, reason: 'Bạn không sở hữu ô này.' };
    }
    if (prop.mortgaged) return { ok: false, reason: 'Ô này đã được thế chấp.' };
    if (prop.houses > 0) {
      return { ok: false, reason: 'Phải bán hết công trình trên tỉnh này trước khi thế chấp.' };
    }
    return { ok: true };
  }

  canUnmortgage(playerId, tileId) {
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    const p = this.state.players[playerId];
    if (!tile || (tile.type !== 'province' && tile.type !== 'station' && tile.type !== 'utility') || !prop || !p || prop.ownerId !== playerId) {
      return { ok: false, reason: 'Không hợp lệ.' };
    }
    if (!prop.mortgaged) return { ok: false, reason: 'Tỉnh không bị thế chấp.' };
    const cost = Math.ceil(tile.price * 0.55);
    if (p.money < cost) return { ok: false, reason: `Cần ${formatMoney(cost)} để chuộc lại.` };
    return { ok: true, cost };
  }

  _isManageAllowed(playerId, allowInDebt = false) {
    if (allowInDebt && this.state.phase === PHASES.DEBT_RESOLUTION && this.state.debt?.debtorId === playerId) {
      return true;
    }
    if (
      (this.state.phase === PHASES.PRE_ROLL || this.state.phase === PHASES.POST_ROLL_IDLE) &&
      this.getCurrentPlayerId() === playerId
    ) {
      return true;
    }
    return false;
  }

  _handleBuildHouse(playerId, tileId) {
    if (!this._isManageAllowed(playerId, false)) {
      return { ok: false, error: 'Chỉ được xây công trình trong lượt của bạn.' };
    }
    const check = this.canBuildHouse(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const p = this.state.players[playerId];
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];

    p.money -= tile.houseCost;
    if (prop.houses === 4) {
      prop.houses = 5;
      this.state.bank.hotels -= 1;
      this.state.bank.houses = Math.min(GAME_CONFIG.MAX_HOUSES_BANK, this.state.bank.houses + 4);
      this._log(`${p.name} nâng cấp 1 Tổ hợp tại ${tile.name} (-${formatMoney(tile.houseCost)})!`, 'success');
    } else {
      prop.houses += 1;
      this.state.bank.houses -= 1;
      this._log(`${p.name} xây Chi nhánh #${prop.houses} tại ${tile.name} (-${formatMoney(tile.houseCost)}).`, 'success');
    }
    this.state.builtThisTurn = true;
    this._emit('HOUSE_BUILT', { playerId, tileId, houses: prop.houses });
    return { ok: true };
  }

  _handleSellHouse(playerId, tileId) {
    if (!this._isManageAllowed(playerId, true)) {
      return { ok: false, error: 'Không thể bán công trình lúc này.' };
    }
    const check = this.canSellHouse(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const p = this.state.players[playerId];
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    const refund = Math.floor(tile.houseCost * 0.5);

    if (prop.houses === 5) {
      prop.houses = 4;
      this.state.bank.hotels += 1;
      this.state.bank.houses = Math.max(0, this.state.bank.houses - 4);
      this._log(`${p.name} bán 1 Tổ hợp tại ${tile.name}, thu về +${formatMoney(refund)}.`, 'warn');
    } else {
      prop.houses -= 1;
      this.state.bank.houses = Math.min(GAME_CONFIG.MAX_HOUSES_BANK, this.state.bank.houses + 1);
      this._log(`${p.name} bán 1 Chi nhánh tại ${tile.name}, thu về +${formatMoney(refund)}.`, 'warn');
    }
    p.money += refund;
    this._emit('RECEIVE_MONEY', { playerId, amount: refund });
    return { ok: true };
  }

  _handleMortgage(playerId, tileId) {
    if (!this._isManageAllowed(playerId, true)) {
      return { ok: false, error: 'Không thể thế chấp lúc này.' };
    }
    const check = this.canMortgage(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const p = this.state.players[playerId];
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];
    const payout = Math.floor(tile.price * 0.5);

    prop.mortgaged = true;
    p.money += payout;
    this._log(`${p.name} thế chấp ${tile.name}, nhận +${formatMoney(payout)}.`, 'warn');
    this._emit('RECEIVE_MONEY', { playerId, amount: payout });
    return { ok: true };
  }

  _handleUnmortgage(playerId, tileId) {
    if (!this._isManageAllowed(playerId, false)) {
      return { ok: false, error: 'Chỉ được chuộc đất trong lượt của bạn.' };
    }
    const check = this.canUnmortgage(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const p = this.state.players[playerId];
    const tile = TILES[tileId];
    const prop = this.state.properties[tileId];

    p.money -= check.cost;
    prop.mortgaged = false;
    this._log(`${p.name} chuộc lại ${tile.name} với giá ${formatMoney(check.cost)}.`, 'success');
    this._emit('PAY_MONEY', { playerId, amount: check.cost });
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // DEBT RESOLUTION & BANKRUPTCY
  // --------------------------------------------------------------------------

  computeMaxLiquidatable(playerId) {
    const p = this.state.players[playerId];
    if (!p) return 0;
    let total = p.money;
    for (const [tidStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === playerId) {
        const tile = TILES[Number(tidStr)];
        if (prop.houses > 0) {
          total += prop.houses * Math.floor(tile.houseCost * 0.5);
        }
        if (!prop.mortgaged) {
          total += Math.floor(tile.price * 0.5);
        }
      }
    }
    return total;
  }

  _chargePlayer(debtorId, creditorId, amount, reason, resumeContext) {
    const debtor = this.state.players[debtorId];
    if (!debtor || debtor.bankrupt) {
      this._afterTileResolution();
      return;
    }

    if (debtor.money >= amount) {
      this._settlePayment(debtorId, creditorId, amount, reason, resumeContext);
      return;
    }

    const maxLiq = this.computeMaxLiquidatable(debtorId);
    if (maxLiq < amount) {
      this._log(
        `${debtor.name} nợ ${formatMoney(amount)} (${reason}) nhưng tổng tài sản thanh lý tối đa chỉ có ${formatMoney(maxLiq)} — PHÁ SẢN TỰ ĐỘNG!`,
        'danger'
      );
      this._executeBankruptcy(debtorId, creditorId);
      return;
    }

    this.state.debt = { debtorId, creditorId, amount, reason, resumeContext };
    this.state.phase = PHASES.DEBT_RESOLUTION;
    this._log(
      `${debtor.name} thiếu tiền trả nợ ${formatMoney(amount)} (${reason}) — cần bán nhà hoặc thế chấp tài sản!`,
      'danger'
    );
    this._emit('DEBT_STARTED', { debtorId, amount });
    this._scheduleBotIfNeeded();
  }

  _handlePayDebt(playerId) {
    if (this.state.phase !== PHASES.DEBT_RESOLUTION || this.state.debt?.debtorId !== playerId) {
      return { ok: false, error: 'Không có khoản nợ cần thanh toán.' };
    }
    const debt = this.state.debt;
    const p = this.state.players[playerId];
    if (p.money < debt.amount) {
      return { ok: false, error: `Cần thêm ${formatMoney(debt.amount - p.money)} để trả nợ.` };
    }
    this.state.debt = null;
    this._settlePayment(debt.debtorId, debt.creditorId, debt.amount, debt.reason, debt.resumeContext);
    return { ok: true };
  }

  _handleDeclareBankruptcy(playerId) {
    if (this.state.phase !== PHASES.DEBT_RESOLUTION || this.state.debt?.debtorId !== playerId) {
      return { ok: false, error: 'Không thể tuyên bố phá sản lúc này.' };
    }
    const debt = this.state.debt;
    this.state.debt = null;
    this._log(`${this.state.players[playerId].name} tuyên bố phá sản!`, 'danger');
    this._executeBankruptcy(playerId, debt.creditorId);
    return { ok: true };
  }

  _settlePayment(debtorId, creditorId, amount, reason, resumeContext) {
    const debtor = this.state.players[debtorId];
    debtor.money -= amount;

    if (creditorId === 'all_others' && resumeContext?.perPlayer) {
      const others = this.getActivePlayers().filter((o) => o.id !== debtorId);
      for (const o of others) {
        o.money += resumeContext.perPlayer;
      }
      this._log(`${debtor.name} đã chi trả ${formatMoney(amount)} (${reason}).`, 'warn');
    } else if (creditorId !== 'bank' && this.state.players[creditorId]) {
      this.state.players[creditorId].money += amount;
      this._log(`${debtor.name} trả ${formatMoney(amount)} cho ${this.state.players[creditorId].name}.`, 'warn');
    } else {
      this._log(`${debtor.name} nộp ${formatMoney(amount)} vào Ngân sách (${reason}).`, 'warn');
    }

    this._emit('PAY_MONEY', { playerId: debtorId, amount });

    if (resumeContext?.type === 'JAIL_RELEASE_MOVE') {
      debtor.inJail = false;
      debtor.jailTurns = 0;
      this._startMove(debtorId, resumeContext.steps, true);
    } else {
      this._afterTileResolution();
    }
  }

  _executeBankruptcy(debtorId, creditorId) {
    const debtor = this.state.players[debtorId];
    debtor.bankrupt = true;
    debtor.inJail = false;
    const leftoverCash = Math.max(0, debtor.money);
    debtor.money = 0;

    const creditor = creditorId && creditorId !== 'bank' && creditorId !== 'all_others'
      ? this.state.players[creditorId]
      : null;

    if (creditor && !creditor.bankrupt) {
      creditor.money += leftoverCash;
      creditor.jailCards += debtor.jailCards;
      debtor.jailCards = 0;
      for (const prop of Object.values(this.state.properties)) {
        if (prop.ownerId === debtorId) {
          // Chuyển nhà về ngân hàng quy đổi tiền cho chủ nợ nếu còn
          if (prop.houses > 0) {
            if (prop.houses === 5) this.state.bank.hotels += 1;
            else this.state.bank.houses = Math.min(GAME_CONFIG.MAX_HOUSES_BANK, this.state.bank.houses + prop.houses);
            prop.houses = 0;
          }
          prop.ownerId = creditor.id;
        }
      }
      this._log(`Toàn bộ bất động sản của ${debtor.name} được chuyển giao cho ${creditor.name}.`, 'danger');
    } else {
      debtor.jailCards = 0;
      for (const prop of Object.values(this.state.properties)) {
        if (prop.ownerId === debtorId) {
          if (prop.houses > 0) {
            if (prop.houses === 5) this.state.bank.hotels += 1;
            else this.state.bank.houses = Math.min(GAME_CONFIG.MAX_HOUSES_BANK, this.state.bank.houses + prop.houses);
          }
          prop.ownerId = null;
          prop.houses = 0;
          prop.mortgaged = false;
        }
      }
      this._log(`Tài sản của ${debtor.name} đã được thu hồi về Ngân hàng.`, 'danger');
    }

    this.state.debt = null;
    this.state.extraTurn = false;
    this._emit('PLAYER_BANKRUPT', { playerId: debtorId });

    if (!this._checkGameOver()) {
      this._advanceTurn();
    }
  }

  _checkGameOver() {
    const active = this.getActivePlayers();
    if (active.length <= 1 && this.state.phase !== PHASES.WAITING_LOBBY) {
      this.state.phase = PHASES.GAME_OVER;
      this.state.winnerId = active[0]?.id || null;
      this._clearTimers();
      this._log(`CHIẾN THẮNG! ${active[0]?.name || 'Không xác định'} trở thành Tỷ Phú Số 1 Việt Nam!`, 'success');
      this._emit('GAME_OVER', { winnerId: this.state.winnerId });
      return true;
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // TRADE NEGOTIATION
  // --------------------------------------------------------------------------

  _handleProposeTrade(fromId, payload) {
    if (
      (this.state.phase !== PHASES.PRE_ROLL && this.state.phase !== PHASES.POST_ROLL_IDLE) ||
      this.getCurrentPlayerId() !== fromId
    ) {
      return { ok: false, error: 'Chỉ được đề nghị giao dịch trong lượt của bạn.' };
    }
    const {
      toId,
      offerCash = 0,
      offerTiles = [],
      offerJailCards = 0,
      requestCash = 0,
      requestTiles = [],
      requestJailCards = 0,
    } = payload;

    const from = this.state.players[fromId];
    const to = this.state.players[toId];
    if (!from || !to || to.bankrupt || fromId === toId) {
      return { ok: false, error: 'Đối tác giao dịch không hợp lệ.' };
    }
    if (offerCash < 0 || requestCash < 0 || offerCash > from.money || requestCash > to.money) {
      return { ok: false, error: 'Số tiền giao dịch không hợp lệ.' };
    }
    if (offerJailCards < 0 || offerJailCards > from.jailCards || requestJailCards < 0 || requestJailCards > to.jailCards) {
      return { ok: false, error: 'Số thẻ Lệnh ân xá không hợp lệ.' };
    }

    const validateTiles = (tids, ownerId) => {
      for (const tid of tids) {
        const prop = this.state.properties[tid];
        const tile = TILES[tid];
        if (!prop || prop.ownerId !== ownerId) return false;
        // Không giao dịch vùng đang có nhà xây
        if (GROUPS[tile.group].tiles.some((id) => this.state.properties[id].houses > 0)) return false;
      }
      return true;
    };

    if (!validateTiles(offerTiles, fromId) || !validateTiles(requestTiles, toId)) {
      return { ok: false, error: 'Tỉnh giao dịch phải thuộc quyền sở hữu và không có công trình trong vùng.' };
    }

    if (
      offerCash === 0 && offerTiles.length === 0 && offerJailCards === 0 &&
      requestCash === 0 && requestTiles.length === 0 && requestJailCards === 0
    ) {
      return { ok: false, error: 'Giao dịch không thể rỗng.' };
    }

    this.state.trade = {
      id: `tr_${Date.now()}`,
      fromId,
      toId,
      offerCash: Math.floor(offerCash),
      offerTiles: [...new Set(offerTiles)],
      offerJailCards: Math.floor(offerJailCards),
      requestCash: Math.floor(requestCash),
      requestTiles: [...new Set(requestTiles)],
      requestJailCards: Math.floor(requestJailCards),
      returnPhase: this.state.phase,
    };
    this.state.phase = PHASES.TRADE_NEGOTIATION;
    this._log(`${from.name} gửi đề nghị giao dịch tới ${to.name}.`, 'info');
    this._emit('TRADE_PROPOSED', { fromId, toId });
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  _handleAcceptTrade(actorId) {
    if (this.state.phase !== PHASES.TRADE_NEGOTIATION || !this.state.trade) {
      return { ok: false, error: 'Không có giao dịch đang chờ.' };
    }
    const tr = this.state.trade;
    if (actorId !== tr.toId) {
      return { ok: false, error: 'Chỉ người nhận đề nghị mới có thể chấp nhận.' };
    }

    const from = this.state.players[tr.fromId];
    const to = this.state.players[tr.toId];

    from.money = from.money - tr.offerCash + tr.requestCash;
    to.money = to.money - tr.requestCash + tr.offerCash;
    from.jailCards = from.jailCards - tr.offerJailCards + tr.requestJailCards;
    to.jailCards = to.jailCards - tr.requestJailCards + tr.offerJailCards;

    for (const tid of tr.offerTiles) this.state.properties[tid].ownerId = to.id;
    for (const tid of tr.requestTiles) this.state.properties[tid].ownerId = from.id;

    this.state.phase = tr.returnPhase;
    this.state.trade = null;
    this._log(`Giao dịch giữa ${from.name} và ${to.name} đã được CHẤP NHẬN!`, 'success');
    this._emit('TRADE_ACCEPTED', { fromId: from.id, toId: to.id });
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  _handleRejectTrade(actorId) {
    if (this.state.phase !== PHASES.TRADE_NEGOTIATION || !this.state.trade) {
      return { ok: false, error: 'Không có giao dịch đang chờ.' };
    }
    const tr = this.state.trade;
    if (actorId !== tr.toId && actorId !== tr.fromId) {
      return { ok: false, error: 'Bạn không liên quan đến giao dịch này.' };
    }
    const from = this.state.players[tr.fromId];
    const to = this.state.players[tr.toId];
    this.state.phase = tr.returnPhase;
    this.state.trade = null;
    this._log(`Giao dịch giữa ${from.name} và ${to.name} đã bị từ chối/hủy.`, 'warn');
    this._emit('TRADE_REJECTED');
    this._scheduleBotIfNeeded();
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // END TURN
  // --------------------------------------------------------------------------

  _enterPostRollIdle(eventType = 'TURN_IDLE', payload = null) {
    this.state.phase = PHASES.POST_ROLL_IDLE;
    this.state.phaseDeadline = Date.now() + 60000;
    this._clearTimers();
    this._phaseTimer = setTimeout(() => this._onPostRollTimeout(), 60000);
    this._emit(eventType, payload);
    this._scheduleBotIfNeeded();
  }

  _onPostRollTimeout() {
    this._phaseTimer = null;
    if (this.state.phase !== PHASES.POST_ROLL_IDLE) return;
    const cur = this.getCurrentPlayer();
    this._log(`⏱️ Quá 60 giây không thao tác — tự động kết thúc lượt của ${cur?.name || 'người chơi'}!`, 'warn');
    this._advanceTurn();
  }

  _handleEndTurn(playerId) {
    if (this.state.phase !== PHASES.POST_ROLL_IDLE || playerId !== this.getCurrentPlayerId()) {
      return { ok: false, error: 'Không thể kết thúc lượt lúc này.' };
    }
    this._advanceTurn();
    return { ok: true };
  }

  _advanceTurn() {
    this._clearTimers();
    this.state.phaseDeadline = null;
    if (this._checkGameOver()) return;
    const n = this.state.turnOrder.length;
    let nextIdx = this.state.currentTurnIndex;
    for (let i = 1; i <= n; i++) {
      const idx = (this.state.currentTurnIndex + i) % n;
      const p = this.state.players[this.state.turnOrder[idx]];
      if (p && !p.bankrupt && (p.connected || p.isBot)) {
        nextIdx = idx;
        break;
      }
    }
    this.state.currentTurnIndex = nextIdx;
    this.state.phase = PHASES.PRE_ROLL;
    this.state.hasRolled = false;
    this.state.extraTurn = false;
    this.state.builtThisTurn = false;
    this.state.landedOwnTileId = null;
    const nextP = this.getCurrentPlayer();
    nextP.doublesCount = 0;
    this._log(`Đến lượt của ${nextP.name}.`, 'info');
    this._emit('TURN_CHANGED', { playerId: nextP.id });
    this._scheduleBotIfNeeded();
  }

  // --------------------------------------------------------------------------
  // AI BOT CONTROLLER (CHO CHẾ ĐỘ OFFLINE HOẶC BOT TRONG PHÒNG)
  // --------------------------------------------------------------------------

  _scheduleBotIfNeeded() {
    if (this._botTimer) {
      clearTimeout(this._botTimer);
      this._botTimer = null;
    }
    if (this._destroyed) return;
    const phase = this.state.phase;
    if (phase === PHASES.WAITING_LOBBY || phase === PHASES.MOVING_ANIMATION || phase === PHASES.GAME_OVER) {
      return;
    }

    // Xác định bot nào cần hành động
    let actingBotId = null;
    if (phase === PHASES.AUCTION_ACTIVE && this.state.auction) {
      const auc = this.state.auction;
      const candidateBots = this.getActivePlayers().filter(
        (p) => p.isBot && !auc.passedIds.includes(p.id) && auc.highestBidderId !== p.id
      );
      if (candidateBots.length > 0) {
        actingBotId = candidateBots[0].id;
      }
    } else if (phase === PHASES.TRADE_NEGOTIATION && this.state.trade) {
      const target = this.state.players[this.state.trade.toId];
      if (target?.isBot) actingBotId = target.id;
    } else if (phase === PHASES.DEBT_RESOLUTION && this.state.debt) {
      const debtor = this.state.players[this.state.debt.debtorId];
      if (debtor?.isBot) actingBotId = debtor.id;
    } else {
      const cur = this.getCurrentPlayer();
      if (cur?.isBot) actingBotId = cur.id;
    }

    if (!actingBotId) return;

    this._botTimer = setTimeout(() => {
      this._runBotStep(actingBotId);
    }, 900);
  }

  _runBotStep(botId) {
    const bot = this.state.players[botId];
    if (!bot || bot.bankrupt) return;

    switch (this.state.phase) {
      case PHASES.PRE_ROLL: {
        if (bot.inJail) {
          if (bot.jailCards > 0) {
            this.dispatchAction(botId, { type: 'USE_JAIL_CARD', asPlayerId: botId });
            return;
          }
          if (bot.money >= 500) {
            this.dispatchAction(botId, { type: 'PAY_BAIL', asPlayerId: botId });
            return;
          }
        }
        this.dispatchAction(botId, { type: 'ROLL_DICE', asPlayerId: botId });
        break;
      }
      case PHASES.BUY_OR_PASS: {
        const { tileId, mode } = this.state.pendingBuy;
        const tile = TILES[tileId];
        if (mode === 'UPGRADE') {
          if (this.canBuildHouse(botId, tileId).ok && bot.money >= tile.houseCost + 180) {
            this.dispatchAction(botId, { type: 'BUY_PROVINCE', asPlayerId: botId });
          } else {
            this.dispatchAction(botId, { type: 'DECLINE_BUY', asPlayerId: botId });
          }
          break;
        }
        if (bot.money >= tile.price + 120) {
          this.dispatchAction(botId, { type: 'BUY_PROVINCE', asPlayerId: botId });
        } else {
          this.dispatchAction(botId, { type: 'DECLINE_BUY', asPlayerId: botId });
        }
        break;
      }
      case PHASES.AUCTION_ACTIVE: {
        const auc = this.state.auction;
        const tile = TILES[auc.tileId];
        const maxWilling = Math.min(bot.money - 100, Math.floor(tile.price * 0.9));
        if (auc.minNextBid <= maxWilling && auc.minNextBid <= bot.money) {
          this.dispatchAction(botId, { type: 'PLACE_BID', asPlayerId: botId, payload: { amount: auc.minNextBid } });
        } else {
          this.dispatchAction(botId, { type: 'PASS_AUCTION', asPlayerId: botId });
        }
        break;
      }
      case PHASES.CARD_RESOLUTION: {
        this.dispatchAction(botId, { type: 'ACK_CARD', asPlayerId: botId });
        break;
      }
      case PHASES.DEBT_RESOLUTION: {
        const debt = this.state.debt;
        if (bot.money >= debt.amount) {
          this.dispatchAction(botId, { type: 'PAY_DEBT', asPlayerId: botId });
          return;
        }
        // Bán nhà trước, rồi thế chấp đất
        for (const [tidStr, prop] of Object.entries(this.state.properties)) {
          const tid = Number(tidStr);
          if (prop.ownerId === botId && this.canSellHouse(botId, tid).ok) {
            this.dispatchAction(botId, { type: 'SELL_HOUSE', asPlayerId: botId, payload: { tileId: tid } });
            this._scheduleBotIfNeeded();
            return;
          }
        }
        for (const [tidStr, prop] of Object.entries(this.state.properties)) {
          const tid = Number(tidStr);
          if (prop.ownerId === botId && this.canMortgage(botId, tid).ok) {
            this.dispatchAction(botId, { type: 'MORTGAGE', asPlayerId: botId, payload: { tileId: tid } });
            this._scheduleBotIfNeeded();
            return;
          }
        }
        this.dispatchAction(botId, { type: 'DECLARE_BANKRUPTCY', asPlayerId: botId });
        break;
      }
      case PHASES.TRADE_NEGOTIATION: {
        const tr = this.state.trade;
        const offerVal = tr.offerCash + tr.offerTiles.reduce((s, id) => s + TILES[id].price, 0) + tr.offerJailCards * 100;
        const reqVal = tr.requestCash + tr.requestTiles.reduce((s, id) => s + TILES[id].price, 0) + tr.requestJailCards * 100;
        if (offerVal >= reqVal * 0.95) {
          this.dispatchAction(botId, { type: 'ACCEPT_TRADE', asPlayerId: botId });
        } else {
          this.dispatchAction(botId, { type: 'REJECT_TRADE', asPlayerId: botId });
        }
        break;
      }
      case PHASES.POST_ROLL_IDLE: {
        // Bot chỉ xây nhà khi đi vào ô tỉnh nhà (mode UPGRADE) hoặc tối đa 1 nhà khi đã có Độc quyền
        this.dispatchAction(botId, { type: 'END_TURN', asPlayerId: botId });
        break;
      }
      default:
        break;
    }
  }
}
