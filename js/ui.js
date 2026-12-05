// ============================================================================
// UI RENDERER: BÀN CỜ 12x12, MODALS TỰ ĐỘNG THEO PHASE, TITLE DEED & TRADE
// ============================================================================

import { sound } from './audio.js?v=27';
import {
  GAME_CONFIG,
  STATION_RENTS,
  STATION_GROUP,
  UTILITY_MULTIPLIERS,
  UTILITY_GROUP,
  PHASES,
  GROUPS,
  TILES,
  CARD_MAP,
  TOKEN_OPTIONS,
  getTileGridPosition,
  getTileImagePath,
  formatMoney,
} from './data.js?v=39';

function getTileGroup(tile) {
  if (!tile) return null;
  if (tile.type === 'station') return STATION_GROUP;
  if (tile.type === 'utility') return UTILITY_GROUP;
  return tile.group ? GROUPS[tile.group] : null;
}

function isOwnableTile(tile) {
  return Boolean(tile && (tile.type === 'province' || tile.type === 'station' || tile.type === 'utility'));
}

function getSpecialTileIcon(tile) {
  if (tile.type === 'station') {
    if (tile.id === 7) return '⚓ ';
    if (tile.id === 16) return '🏖️ ';
    if (tile.id === 28) return '🌸 ';
    return '✈️ ';
  }
  if (tile.type === 'utility') {
    return tile.id === 4 ? '⚡ ' : '💧 ';
  }
  return '';
}

const DICE_PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Góc xoay 3D chuẩn cho từng mặt xúc xắc (thêm chút góc nghiêng nhẹ để thấy rõ khối lập phương 3D)
const DICE_FACE_ROT = {
  1: { x: -16, y: 18 },
  2: { x: 74, y: 18 },
  3: { x: -16, y: -72 },
  4: { x: -16, y: 108 },
  5: { x: -106, y: 18 },
  6: { x: -16, y: 198 },
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderDiceFaceHTML(faceNum) {
  const pips = DICE_PIPS[faceNum] || [4];
  const isRedFace = faceNum === 1 || faceNum === 4;
  let cells = '';
  for (let i = 0; i < 9; i++) {
    cells += pips.includes(i)
      ? `<span class="dice-pip ${isRedFace ? 'red' : ''}"></span>`
      : `<span></span>`;
  }
  return `<div class="dice-face dice-face-${faceNum}">${cells}</div>`;
}

function buildDiceCubeHTML(idx) {
  const faces = [1, 2, 3, 4, 5, 6].map((n) => renderDiceFaceHTML(n)).join('');
  return `
    <div class="dice-scene" id="dice-scene-${idx}">
      <div class="dice-shadow"></div>
      <div class="dice-jump-wrap">
        <div class="dice-cube" id="dice-cube-${idx}">${faces}</div>
      </div>
    </div>
  `;
}

export class GameUI {
  constructor({ onAction, onOpenTitleDeed }) {
    this.onAction = onAction;
    this.onOpenTitleDeed = onOpenTitleDeed;

    this.state = null;
    this.myPlayerId = null;
    this.isHost = false;
    this.mode = 'offline';

    // Vị trí hiển thị tạm thời của quân cờ để làm hiệu ứng nhảy 220ms/ô
    this.visualPositions = {};
    this.hoppingPlayerId = null;
    this._moveAnimInterval = null;
    this._auctionTickInterval = null;
    this._turnTimerInterval = null;

    // Trade composer local state
    this.tradeDraft = null;
    this.selectedDeedTileId = null;
    this.deedFlippedBack = false;
    this.portfolioOpen = false;
    this.portfolioFilter = 'mine';
    this.buildModalOpen = false;
    this.hoveredTileId = null;
    this.offlineBidAsId = null;
    this._diceSpinCount = 0;
    this._lastDiceRollSeq = 0;
    this._lastFxSeq = 0;
    this.activeSpeech = {};

    // Bộ đệm DOM & dirty-check giúp tránh querySelector và re-render thừa -> 60fps mượt mà
    this._tileDom = {};
    this._jailPawnsLayer = null;
    this._tileRenderCache = {};
    this._occupiedPawnLayers = new Set();
    this._lastPawnSig = '';
    this._lastLogSig = '';
    this._lastChatSig = '';

    this._buildStaticBoard();
    this._init3DDice();
  }

  _init3DDice() {
    const diceEl = document.getElementById('center-dice');
    if (diceEl) {
      diceEl.innerHTML = `${buildDiceCubeHTML(0)}${buildDiceCubeHTML(1)}`;
      diceEl.addEventListener('click', () => {
        if (!this.state || this.state.phase !== PHASES.PRE_ROLL) return;
        const curId = this.state.turnOrder[this.state.currentTurnIndex];
        if (this._canActAs(curId)) {
          this.onAction({ type: 'ROLL_DICE', asPlayerId: curId });
        }
      });
    }
  }

  _buildStaticBoard() {
    const board = document.getElementById('monopoly-board');
    if (!board) return;

    // Giữ lại .board-center đã có sẵn trong HTML
    const existingTiles = board.querySelectorAll('.tile');
    existingTiles.forEach((el) => el.remove());
    this._tileDom = {};
    this._tileRenderCache = {};
    this._jailPawnsLayer = null;

    for (const tile of TILES) {
      const pos = getTileGridPosition(tile.id);
      const artPath = getTileImagePath(tile.id);
      const artTag = artPath
        ? `<img src="${artPath}" alt="${esc(tile.name)}" class="tile-art-bg" loading="lazy" decoding="async" onerror="this.style.display='none'" />`
        : '';

      const el = document.createElement('div');
      el.className = `tile tile-side-${pos.side}`;
      el.dataset.tileId = tile.id;
      el.style.gridRow = String(pos.row);
      el.style.gridColumn = String(pos.col);

      if (tile.type === 'go') {
        el.classList.add('tile-corner', 'tile-corner-go');
        el.innerHTML = `
          ${artTag}
          <div class="tile-corner-label">BẮT ĐẦU</div>
          <div class="tile-corner-sub text-rose-700">⬅ +200 tỷ</div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (tile.type === 'jail') {
        el.classList.add('tile-corner', 'tile-corner-jail');
        el.innerHTML = `
          <div class="jail-layout">
            <div class="jail-visit-left">THĂM TÙ</div>
            <div class="jail-cell">
              ${artTag}
              <div class="relative z-[2] bg-slate-900/85 text-amber-300 text-[7.5px] font-black px-1 rounded">TẠM GIAM</div>
              <div class="pawns-layer" data-pawns-jail="true"></div>
            </div>
            <div class="jail-visit-bottom">
              <span>THĂM</span>
              <div class="pawns-layer" data-pawns="${tile.id}"></div>
            </div>
          </div>
        `;
      } else if (tile.type === 'free_parking') {
        el.classList.add('tile-corner', 'tile-corner-free');
        el.innerHTML = `
          ${artTag}
          <div class="tile-corner-label">🅿️ MIỄN PHÍ</div>
          <div class="tile-corner-sub text-amber-800">Bãi đỗ xe</div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (tile.type === 'go_to_jail') {
        el.classList.add('tile-corner', 'tile-corner-gotojail');
        el.innerHTML = `
          ${artTag}
          <div class="tile-corner-label text-teal-200">👮 VÀO TÙ</div>
          <div class="tile-corner-sub text-teal-900">Tới ô 11</div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (tile.type === 'chance') {
        el.classList.add('tile-chance');
        el.innerHTML = `
          <div class="tile-body justify-center gap-1">
            <div class="mini-card-tile chance"></div>
            <div class="text-[8.5px] font-black text-amber-900 uppercase tracking-tight leading-none">Cơ Hội</div>
          </div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (tile.type === 'chest') {
        el.classList.add('tile-chest');
        el.innerHTML = `
          <div class="tile-body justify-center gap-1">
            <div class="mini-card-tile chest"></div>
            <div class="text-[8.5px] font-black text-emerald-900 uppercase tracking-tight leading-none">Khí Vận</div>
          </div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (tile.type === 'tax') {
        el.classList.add('tile-tax');
        el.innerHTML = `
          <div class="tile-body justify-center">
            <div class="text-xs sm:text-sm leading-none">🏛️</div>
            <div class="tile-name text-rose-800">${esc(tile.shortName)}</div>
            <div class="tile-price bg-rose-700/90 text-white">-${tile.amount}t</div>
          </div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;
      } else if (isOwnableTile(tile)) {
        const group = getTileGroup(tile);
        const iconPrefix = getSpecialTileIcon(tile);
        const isSpecial = tile.type === 'station' || tile.type === 'utility';
        el.classList.add('board-tile');
        if (isSpecial) el.classList.add('tile-special');
        el.dataset.group = group.id;
        const artImg = artPath
          ? `<img src="${artPath}" alt="${esc(tile.name)}" class="tile-art" loading="lazy" decoding="async" onerror="this.style.display='none'" />`
          : '<div class="flex-1"></div>';

        // Bố cục dọc thống nhất cho MỌI ô tỉnh, 4 Điểm Đặc Biệt & 2 Nhà Máy Điện/Nước
        el.innerHTML = `
          <div class="tile-clip">
            <div class="tile-region-bar" style="background:${group.color}" data-region-bar="${tile.id}"></div>
            <div class="tile-name" title="${esc(tile.name)}">${iconPrefix}${esc(tile.shortName)}</div>
            ${artImg}
            <div class="tile-price" data-price="${tile.id}">${tile.price}t</div>
          </div>
          <div data-buildings="${tile.id}"></div>
          <div class="pawns-layer" data-pawns="${tile.id}"></div>
        `;

        // Hover Region Highlight + cập nhật Thẻ Tỉnh Đang Xem (Hover Inspector) ở cột phải
        el.addEventListener('mouseenter', () => {
          document.querySelectorAll(`.tile[data-group="${group.id}"]`).forEach((tEl) => {
            tEl.classList.add('region-highlight');
          });
          this.hoveredTileId = tile.id;
          this._renderHoverInspector(tile.id);
        });
        el.addEventListener('mouseleave', () => {
          document.querySelectorAll(`.tile[data-group="${group.id}"]`).forEach((tEl) => {
            tEl.classList.remove('region-highlight');
          });
        });
      }

      el.addEventListener('click', () => {
        if (isOwnableTile(tile)) {
          this.openTitleDeed(tile.id);
        }
      });

      board.appendChild(el);

      // Lưu cache DOM của từng ô để render không cần querySelector lặp lại
      this._tileDom[tile.id] = {
        el,
        bar: el.querySelector(`[data-region-bar="${tile.id}"]`),
        bWrap: el.querySelector(`[data-buildings="${tile.id}"]`),
        priceEl: el.querySelector(`[data-price="${tile.id}"]`),
        pawnsLayer: el.querySelector(`[data-pawns="${tile.id}"]`),
      };
      if (tile.type === 'jail') {
        this._jailPawnsLayer = el.querySelector('[data-pawns-jail="true"]');
      }
    }
  }

  // --------------------------------------------------------------------------
  // CẬP NHẬT TOÀN BỘ GIAO DIỆN KHI NHẬN STATE MỚI
  // --------------------------------------------------------------------------

  render(state, { myPlayerId, isHost, mode, onStepHop }) {
    const prevState = this.state;
    this.state = state;
    this.myPlayerId = myPlayerId;
    this.isHost = isHost;
    this.mode = mode;

    // Đồng bộ vị trí hiển thị quân cờ
    for (const p of Object.values(state.players)) {
      if (this.visualPositions[p.id] === undefined) {
        this.visualPositions[p.id] = p.position;
      }
    }

    // Nếu đang MOVING_ANIMATION và là sự kiện mới -> chạy hiệu ứng nhảy 220ms/ô
    if (
      state.phase === PHASES.MOVING_ANIMATION &&
      state.pendingMove &&
      prevState?.lastEvent?.seq !== state.lastEvent?.seq
    ) {
      this._startPawnHopAnimation(state.pendingMove, onStepHop);
    } else if (state.phase !== PHASES.MOVING_ANIMATION) {
      this._stopPawnHopAnimation();
      for (const p of Object.values(state.players)) {
        this.visualPositions[p.id] = p.position;
      }
    }

    this._renderBoardTiles();
    this._renderPawns();
    this._handleInteractiveFx(state);
    this._renderCenterControls();
    this._renderSidebarPlayers();
    this._renderLeaderboardAndChat();
    this._renderLogs();
    this._renderPhaseModals();

    if (this.selectedDeedTileId !== null) {
      this._renderTitleDeedModal(this.selectedDeedTileId);
    }
    if (this.portfolioOpen) {
      this._renderDeedPortfolio();
    }
    if (this.buildModalOpen) {
      this._renderBuildManager();
    }
    if (this.hoveredTileId !== null) {
      this._renderHoverInspector(this.hoveredTileId);
    }
  }

  // Người chơi mà client hiện tại được phép điều khiển
  _getControlledPlayerId(forPlayerId = null) {
    if (!this.state) return this.myPlayerId;
    if (this.mode === 'offline') {
      if (forPlayerId && this.state.players[forPlayerId] && !this.state.players[forPlayerId].isBot) {
        return forPlayerId;
      }
      const cur = this.state.players[this.state.turnOrder[this.state.currentTurnIndex]];
      if (cur && !cur.isBot) return cur.id;
    }
    return this.myPlayerId;
  }

  _canActAs(targetPlayerId) {
    if (!this.state || !targetPlayerId) return false;
    const target = this.state.players[targetPlayerId];
    if (!target || target.isBot || target.bankrupt) return false;
    if (this.mode === 'offline') return true;
    return targetPlayerId === this.myPlayerId;
  }

  // --------------------------------------------------------------------------
  // HIỆU ỨNG QUÂN CỜ NHẢY 220ms / Ô
  // --------------------------------------------------------------------------

  _startPawnHopAnimation(move, onStepHop) {
    this._stopPawnHopAnimation();
    let currentPos = move.from;
    let stepped = 0;
    this.visualPositions[move.playerId] = currentPos;
    this.hoppingPlayerId = move.playerId;

    this._moveAnimInterval = setInterval(() => {
      stepped += 1;
      currentPos = (currentPos + move.direction + GAME_CONFIG.BOARD_SIZE) % GAME_CONFIG.BOARD_SIZE;
      this.visualPositions[move.playerId] = currentPos;
      this._renderPawns();
      this._pingTile(currentPos);
      if (onStepHop) onStepHop(stepped);

      if (stepped >= move.steps) {
        this._stopPawnHopAnimation();
      }
    }, GAME_CONFIG.STEP_ANIMATION_MS);
  }

  _pingTile(tileId) {
    const el = this._tileDom[tileId]?.el;
    if (!el) return;
    el.classList.remove('tile-ping');
    void el.offsetWidth;
    el.classList.add('tile-ping');
  }

  _spawnFloatingFx(tileId, text, tone = 'emerald') {
    const el = this._tileDom[tileId]?.el;
    if (!el) return;
    const toneStyles = {
      emerald: 'background:#059669; color:#ffffff; border:1.5px solid #6ee7b7;',
      rose: 'background:#e11d48; color:#ffffff; border:1.5px solid #fda4af;',
      amber: 'background:#d97706; color:#ffffff; border:1.5px solid #fde68a;',
    };
    const fx = document.createElement('div');
    fx.className = 'floating-fx';
    fx.style.cssText = toneStyles[tone] || toneStyles.amber;
    fx.textContent = text;
    el.appendChild(fx);
    setTimeout(() => fx.remove(), 1550);
  }

  _showSpeechBubble(playerId, text) {
    this.activeSpeech[playerId] = { text, expiresAt: Date.now() + 3000 };
    this._renderPawns();
    setTimeout(() => {
      if (this.activeSpeech[playerId] && Date.now() >= this.activeSpeech[playerId].expiresAt - 50) {
        delete this.activeSpeech[playerId];
        this._renderPawns();
      }
    }, 3050);
  }

  _triggerBoardShake(withRedFlash = true) {
    const wrap = document.querySelector('.board-wrapper');
    if (wrap) {
      wrap.classList.remove('board-shake');
      void wrap.offsetWidth;
      wrap.classList.add('board-shake');
      setTimeout(() => wrap.classList.remove('board-shake'), 520);
    }
    if (withRedFlash) {
      const vig = document.createElement('div');
      vig.className = 'danger-vignette';
      document.body.appendChild(vig);
      setTimeout(() => vig.remove(), 680);
    }
  }

  _spawnConfetti(intensity = 'normal') {
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:95;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const colors = ['#facc15', '#ef4444', '#10b981', '#38bdf8', '#f472b6', '#a855f7', '#ffffff'];
    const count = intensity === 'grand' ? 140 : 85;
    const pieces = [];

    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const startX = intensity === 'grand' ? (fromLeft ? canvas.width * 0.15 : canvas.width * 0.85) : canvas.width * 0.5;
      const startY = intensity === 'grand' ? canvas.height * 0.72 : canvas.height * 0.42;
      const angle = intensity === 'grand'
        ? (fromLeft ? -Math.PI * 0.35 : -Math.PI * 0.65) + (Math.random() - 0.5) * 0.7
        : -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
      const speed = 7 + Math.random() * 11;
      pieces.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[i % colors.length],
        life: 1,
      });
    }

    const startTime = performance.now();
    const duration = intensity === 'grand' ? 3200 : 2300;

    const tick = (now) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fade = elapsed > duration * 0.7 ? Math.max(0, 1 - (elapsed - duration * 0.7) / (duration * 0.3)) : 1;

      for (const p of pieces) {
        p.vy += 0.28; // trọng lực
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < duration) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    };
    requestAnimationFrame(tick);
  }

  _handleInteractiveFx(state) {
    const ev = state?.lastEvent;
    if (!ev || ev.seq <= this._lastFxSeq) return;
    this._lastFxSeq = ev.seq;

    const p = ev.payload?.playerId ? state.players[ev.payload.playerId] : null;
    if (ev.type === 'PLAYER_EMOTE' && ev.payload?.playerId && ev.payload?.text) {
      this._showSpeechBubble(ev.payload.playerId, ev.payload.text);
    } else if (ev.type === 'PROVINCE_BOUGHT' && ev.payload?.tileId !== undefined) {
      this._spawnFloatingFx(ev.payload.tileId, `🏠 Mua -${ev.payload.price}t`, 'amber');
      if (p?.isBot) this._showSpeechBubble(p.id, 'Chốt đơn ngay! 😎');
    } else if (ev.type === 'HOUSE_BUILT' && ev.payload?.tileId !== undefined) {
      const isHotel = ev.payload.houses === 5;
      const lbl = isHotel ? '👑 TỔ HỢP 5 SAO!' : `🏗️ +1 Lầu (#${ev.payload.houses})`;
      this._spawnFloatingFx(ev.payload.tileId, lbl, 'emerald');
      if (isHotel) this._spawnConfetti('normal');
      if (p?.isBot) this._showSpeechBubble(p.id, isHotel ? 'Lên Tổ hợp 5 sao! 👑' : 'Xây nhà lên đời! 🔥');
    } else if (ev.type === 'RECEIVE_MONEY' && p && ev.payload?.amount) {
      this._spawnFloatingFx(p.position, `+${ev.payload.amount}t`, 'emerald');
    } else if (ev.type === 'PAY_MONEY' && p && ev.payload?.amount) {
      this._spawnFloatingFx(p.position, `-${ev.payload.amount}t`, 'rose');
      if (ev.payload.amount >= 200) {
        this._triggerBoardShake(true);
      }
      if (p.isBot && ev.payload.amount >= 100) this._showSpeechBubble(p.id, 'Ối đau ví quá! 😱');
    } else if (ev.type === 'SENT_TO_JAIL') {
      this._triggerBoardShake(true);
    } else if (ev.type === 'PLAYER_BANKRUPT') {
      this._triggerBoardShake(true);
    } else if (ev.type === 'GAME_OVER') {
      this._spawnConfetti('grand');
    }
  }

  _stopPawnHopAnimation() {
    if (this._moveAnimInterval) {
      clearInterval(this._moveAnimInterval);
      this._moveAnimInterval = null;
    }
    this.hoppingPlayerId = null;
  }

  // --------------------------------------------------------------------------
  // RENDER TILES, HOUSES, OWNERS, PAWNS
  // --------------------------------------------------------------------------

  _renderBoardTiles() {
    const st = this.state;
    if (!st) return;

    const currentPlayer = st.players[st.turnOrder[st.currentTurnIndex]];
    const activePos = currentPlayer && !currentPlayer.bankrupt ? currentPlayer.position : -1;

    for (const tile of TILES) {
      const dom = this._tileDom[tile.id];
      if (!dom) continue;
      const { el, bar, bWrap, priceEl } = dom;
      const isActive = activePos === tile.id;

      if (!isOwnableTile(tile)) {
        const key = isActive ? '1' : '0';
        if (this._tileRenderCache[tile.id] !== key) {
          this._tileRenderCache[tile.id] = key;
          el.classList.toggle('tile-active-land', isActive);
        }
        continue;
      }

      const prop = st.properties[tile.id];
      const owner = prop.ownerId ? st.players[prop.ownerId] : null;
      const isSpecial = tile.type === 'station' || tile.type === 'utility';
      let priceText = `${tile.price}t`;
      if (owner) {
        if (prop.mortgaged) {
          priceText = 'CẦM';
        } else if (tile.type === 'utility') {
          const uCnt = Math.max(1, Math.min(2, UTILITY_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === prop.ownerId).length));
          priceText = `${UTILITY_MULTIPLIERS[uCnt - 1]}×🎲`;
        } else {
          priceText = `${this._calcRentPreview(tile.id)}t`;
        }
      }

      const sig = `${isActive ? 1 : 0}|${owner?.id || ''}|${owner?.colorId || ''}|${prop.mortgaged ? 1 : 0}|${prop.houses}|${priceText}`;
      if (this._tileRenderCache[tile.id] === sig) continue;
      this._tileRenderCache[tile.id] = sig;

      el.classList.toggle('tile-active-land', isActive);
      el.classList.toggle('tile-mortgaged', Boolean(prop.mortgaged));

      // Dải màu vùng: chứa huy hiệu chủ sở hữu (ô tỉnh có sao vàng VN; ô đặc biệt nền trắng)
      if (bar) {
        if (owner) {
          bar.innerHTML = `<span class="owner-badge" style="background:${owner.color}; border-color:${isSpecial ? '#0f172a' : '#ffffff'}" title="Chủ sở hữu: ${esc(owner.name)}"></span>`;
        } else if (isSpecial) {
          bar.innerHTML = `<span class="text-[7px] font-black tracking-tight text-slate-500 uppercase leading-none">${tile.type === 'station' ? 'ĐẶC BIỆT' : 'ĐIỆN • NƯỚC'}</span>`;
        } else {
          bar.innerHTML = `<span class="text-[8px] text-amber-300 leading-none drop-shadow">★</span>`;
        }
      }

      // Mô hình Nhà 3D đồng bộ màu quân cờ chủ sở hữu (chỉ re-render khi số tầng hoặc chủ đổi)
      const bKey = `${prop.houses}_${owner?.colorId || 'none'}`;
      if (bWrap && bWrap.dataset.renderedHouses !== bKey) {
        bWrap.dataset.renderedHouses = bKey;
        bWrap.innerHTML = this._renderTileBuildings(prop.houses, owner);
      }

      // Giá hoặc tiền thuê (luôn hiển thị đủ 3 chữ số với tabular-nums)
      if (priceEl) {
        priceEl.textContent = priceText;
        if (owner) {
          priceEl.style.background = prop.mortgaged ? '#b91c1c' : '#0f172a';
          priceEl.style.color = prop.mortgaged ? '#ffffff' : '#fde047';
        } else {
          priceEl.style.background = isSpecial ? '#ffffff' : '#1e293b';
          priceEl.style.color = isSpecial ? '#0f172a' : '#f8fafc';
        }
      }
    }
  }

  _renderTileBuildings(houses, owner = null) {
    if (!houses || houses <= 0) return '';
    const lvl = Math.min(5, Math.max(1, houses));
    const colorId = owner?.colorId || 'red';
    const ownerColor = owner?.color || '#e11d48';
    const title = lvl === 5 ? `1 Tổ hợp (${owner?.name || ''})` : `${lvl} Chi nhánh (${owner?.name || ''})`;
    const badge = lvl === 5 ? '👑' : `C${lvl}`;
    return `
      <div class="buildings-container" title="${esc(title)}">
        <div class="building-3d-wrap building-lvl-${lvl} building-color-${colorId}" style="--b-owner-color:${ownerColor}">
          <img src="./assets/buildings/level_${lvl}.png" alt="${esc(title)}" class="building-3d-img" />
          <span class="building-lvl-badge">${badge}</span>
        </div>
      </div>
    `;
  }

  _renderHoverInspector(tileId) {
    const box = document.getElementById('hover-inspector');
    if (!box || !this.state) return;
    const tile = TILES[tileId];
    if (!isOwnableTile(tile)) return;

    const st = this.state;
    const prop = st.properties[tileId];
    const isStation = tile.type === 'station';
    const isUtility = tile.type === 'utility';
    const group = getTileGroup(tile);
    const owner = prop.ownerId ? st.players[prop.ownerId] : null;
    const art = getTileImagePath(tileId);
    const isMonopoly = !isStation && !isUtility && owner && group.tiles.every((id) => st.properties[id].ownerId === owner.id);
    const ownedStations = isStation && owner ? STATION_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === owner.id).length : 0;
    const ownedUtilities = isUtility && owner ? UTILITY_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === owner.id).length : 0;

    const rentRows = isStation
      ? STATION_RENTS.map(
          (r, idx) =>
            `<div class="flex justify-between ${ownedStations === idx + 1 ? 'text-sky-300 font-bold' : 'text-slate-300'}"><span>✈️ Sở hữu ${idx + 1} Điểm Đặc Biệt</span><span>${formatMoney(r)}</span></div>`
        ).join('') +
        `<div class="border-t border-slate-800 pt-1 mt-1 flex justify-between text-[10px] text-slate-400">
          <span>Giá mua: <strong class="text-white">${formatMoney(tile.price)}</strong></span>
          <span>Thế chấp: <strong class="text-white">${formatMoney(Math.floor(tile.price * 0.5))}</strong></span>
        </div>`
      : isUtility
      ? `<div class="flex justify-between ${ownedUtilities === 1 ? 'text-amber-300 font-bold' : 'text-slate-300'}"><span>⚡ Sở hữu 1 Nhà Máy</span><span>${UTILITY_MULTIPLIERS[0]} × tổng xúc xắc</span></div>
         <div class="flex justify-between ${ownedUtilities === 2 ? 'text-emerald-400 font-bold' : 'text-slate-300'}"><span>⚡💧 Độc quyền cả 2 Nhà Máy</span><span>${UTILITY_MULTIPLIERS[1]} × tổng xúc xắc</span></div>
         <div class="border-t border-slate-800 pt-1 mt-1 flex justify-between text-[10px] text-slate-400">
           <span>Giá mua: <strong class="text-white">${formatMoney(tile.price)}</strong></span>
           <span>Thế chấp: <strong class="text-white">${formatMoney(Math.floor(tile.price * 0.5))}</strong></span>
         </div>`
      : `<div class="flex justify-between ${prop.houses === 0 && !isMonopoly ? 'text-amber-300 font-bold' : 'text-slate-300'}"><span>Đất trống</span><span>${formatMoney(tile.rent[0])}</span></div>
         <div class="flex justify-between ${prop.houses === 0 && isMonopoly ? 'text-emerald-400 font-bold' : 'text-slate-300'}"><span>Độc quyền (x2)</span><span>${formatMoney(tile.rent[0] * 2)}</span></div>
         <div class="flex justify-between ${prop.houses === 1 ? 'text-amber-300 font-bold' : 'text-slate-400'}"><span>🏠 1 Chi nhánh</span><span>${formatMoney(tile.rent[1])}</span></div>
         <div class="flex justify-between ${prop.houses === 2 ? 'text-amber-300 font-bold' : 'text-slate-400'}"><span>🏠 2 Chi nhánh</span><span>${formatMoney(tile.rent[2])}</span></div>
         <div class="flex justify-between ${prop.houses === 3 ? 'text-amber-300 font-bold' : 'text-slate-400'}"><span>🏠 3 Chi nhánh</span><span>${formatMoney(tile.rent[3])}</span></div>
         <div class="flex justify-between ${prop.houses === 4 ? 'text-amber-300 font-bold' : 'text-slate-400'}"><span>🏠 4 Chi nhánh</span><span>${formatMoney(tile.rent[4])}</span></div>
         <div class="flex justify-between ${prop.houses === 5 ? 'text-rose-400 font-bold' : 'text-slate-400'}"><span>🏨 1 Tổ hợp</span><span>${formatMoney(tile.rent[5])}</span></div>
         <div class="border-t border-slate-800 pt-1 mt-1 flex justify-between text-[10px] text-slate-400">
           <span>Giá xây: <strong class="text-white">${formatMoney(tile.houseCost)}</strong></span>
           <span>Thế chấp: <strong class="text-white">${formatMoney(Math.floor(tile.price * 0.5))}</strong></span>
         </div>`;

    box.innerHTML = `
      <div class="space-y-2.5">
        <div class="rounded-xl overflow-hidden border border-slate-700">
          <div class="px-3 py-2 text-white flex items-center justify-between" style="background:${group.color}">
            <div class="min-w-0">
              <div class="text-[9.5px] font-extrabold uppercase tracking-wider opacity-90 truncate">${esc(group.name)}</div>
              <div class="text-sm font-black truncate">${esc(tile.name)}</div>
            </div>
            <span class="shrink-0 text-xs font-black bg-black/30 px-2 py-0.5 rounded-lg">${formatMoney(tile.price)}</span>
          </div>
          <div class="p-2.5 bg-slate-950/70 flex gap-2.5 items-center">
            ${art ? `<img src="${art}" data-zoom-tile="${tileId}" alt="${esc(tile.name)}" title="Click để xem ảnh lớn toàn màn hình" class="w-16 h-16 rounded-xl object-contain bg-[#f5efe0] border border-slate-700 shrink-0 cursor-zoom-in hover:scale-105 transition" onerror="this.style.display='none'" />` : ''}
            <div class="text-[11px] space-y-1 min-w-0">
              <div class="text-slate-200 leading-snug"><strong class="text-amber-300">🏛️</strong> ${esc(tile.landmark)}</div>
              <div class="text-slate-300 leading-snug"><strong class="text-emerald-300">${isStation ? '✈️' : '🍜'}</strong> ${esc(tile.specialty)}</div>
              <div class="text-[10.5px] pt-0.5">
                Chủ: ${
                  owner
                    ? `<strong class="text-white">${esc(owner.name)}</strong> ${prop.mortgaged ? '<span class="text-rose-400">(THẾ CHẤP)</span>' : ''}`
                    : '<span class="text-emerald-400 font-bold">Chưa có chủ</span>'
                }
              </div>
            </div>
          </div>
        </div>

        <div class="bg-slate-950/60 rounded-xl p-2.5 border border-slate-800 space-y-0.5 text-[11px]">
          ${rentRows}
        </div>
      </div>
    `;

    box.querySelector('[data-zoom-tile]')?.addEventListener('click', () => {
      this.openImageLightbox(tileId);
    });
  }

  openImageLightbox(tileId) {
    const tile = TILES[tileId];
    const art = getTileImagePath(tileId);
    if (!tile || !art) return;
    let lb = document.getElementById('image-lightbox-root');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = 'image-lightbox-root';
      lb.className = 'fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out';
      document.body.appendChild(lb);
    }
    const group = getTileGroup(tile);
    lb.classList.remove('hidden');
    lb.innerHTML = `
      <div class="max-w-xl w-full bg-slate-900 border-2 border-amber-400/70 rounded-3xl overflow-hidden shadow-2xl card-flip-in cursor-default" id="lightbox-card">
        <div class="px-4 py-3 text-white flex items-center justify-between" style="background:${group?.color || '#1e293b'}">
          <div>
            ${group ? `<div class="text-[10px] font-bold uppercase tracking-widest opacity-90">${esc(group.name)}</div>` : ''}
            <div class="text-xl font-black">${esc(tile.name)}</div>
          </div>
          <button id="btn-close-lightbox" class="w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white font-bold">✕</button>
        </div>
        <div class="bg-[#f5efe0] p-3 flex items-center justify-center">
          <img src="${art}" alt="${esc(tile.name)}" class="w-full max-h-[65vh] object-contain rounded-2xl shadow-lg" />
        </div>
        ${
          tile.landmark
            ? `<div class="p-3.5 bg-slate-950 text-xs text-slate-300 space-y-1">
                <div><strong class="text-amber-300">🏛️ Địa danh:</strong> ${esc(tile.landmark)}</div>
                <div><strong class="text-emerald-300">🍜 Đặc sản:</strong> ${esc(tile.specialty)}</div>
              </div>`
            : ''
        }
      </div>
    `;
    const close = () => {
      lb.classList.add('hidden');
      lb.innerHTML = '';
    };
    lb.onclick = (e) => {
      if (e.target === lb) close();
    };
    lb.querySelector('#btn-close-lightbox')?.addEventListener('click', close);
  }

  _calcRentPreview(tileId) {
    const st = this.state;
    const tile = TILES[tileId];
    const prop = st.properties[tileId];
    if (!prop?.ownerId || prop.mortgaged) return 0;
    const mult = st.settings?.rentMultiplier || 1;
    if (tile.type === 'station') {
      const cnt = Math.max(1, Math.min(4, STATION_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === prop.ownerId).length));
      return Math.round(STATION_RENTS[cnt - 1] * mult);
    }
    if (tile.type === 'utility') {
      const cnt = Math.max(1, Math.min(2, UTILITY_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === prop.ownerId).length));
      const diceSum = (st.dice?.[0] || 3) + (st.dice?.[1] || 4);
      return Math.round(diceSum * UTILITY_MULTIPLIERS[cnt - 1] * mult);
    }
    if (prop.houses > 0) return Math.round(tile.rent[prop.houses] * mult);
    const group = GROUPS[tile.group];
    const monopoly = group.tiles.every((id) => st.properties[id].ownerId === prop.ownerId);
    return Math.round((monopoly ? tile.rent[0] * 2 : tile.rent[0]) * mult);
  }

  _renderPawns() {
    const st = this.state;
    if (!st) return;

    const curId = st.turnOrder[st.currentTurnIndex];
    const sigParts = [curId || '', this.hoppingPlayerId || ''];
    for (const pid of st.turnOrder) {
      const p = st.players[pid];
      if (!p || p.bankrupt) continue;
      const pos = this.visualPositions[pid] ?? p.position;
      sigParts.push(`${pid}:${pos}:${p.inJail ? 1 : 0}:${this.activeSpeech[pid]?.text || ''}`);
    }
    const sig = sigParts.join('|');
    if (sig === this._lastPawnSig) return;
    this._lastPawnSig = sig;

    // Chỉ xóa đúng các ô từng có quân cờ (1-6 ô thay vì quét cả 45 ô)
    for (const layer of this._occupiedPawnLayers) {
      layer.innerHTML = '';
    }
    this._occupiedPawnLayers.clear();

    for (const pid of st.turnOrder) {
      const p = st.players[pid];
      if (!p || p.bankrupt) continue;
      const pos = this.visualPositions[pid] ?? p.position;
      const container =
        p.inJail && pos === GAME_CONFIG.JAIL_TILE
          ? this._jailPawnsLayer
          : this._tileDom[pos]?.pawnsLayer;
      if (!container) continue;

      const pawn = document.createElement('div');
      const isCur = pid === curId;
      pawn.className = `player-token ${isCur ? 'active-turn' : ''} ${this.hoppingPlayerId === pid ? 'pawn-hop' : ''}`;
      pawn.title = `${p.name} (${formatMoney(p.money)})`;

      const nameplate = isCur
        ? `<div class="token-nameplate">▼ ${esc(p.name.split(' ')[0])}</div>`
        : '';
      const speech = this.activeSpeech[pid]
        ? `<div class="token-speech-bubble">${esc(this.activeSpeech[pid].text)}</div>`
        : '';

      if (p.tokenImage) {
        pawn.innerHTML = `${speech}${nameplate}<img src="${p.tokenImage}" alt="${esc(p.name)}" decoding="async" onerror="this.outerHTML='<span class=\\'player-token-fallback\\' style=\\'background:${p.color}\\'>${p.icon}</span>'" />`;
      } else {
        pawn.innerHTML = `${speech}${nameplate}<span class="player-token-fallback" style="background:${p.color}">${p.icon}</span>`;
      }
      container.appendChild(pawn);
      this._occupiedPawnLayers.add(container);
    }
  }

  // --------------------------------------------------------------------------
  // TRUNG TÂM BÀN CỜ: XÚC XẮC 3D, HÀNH ĐỘNG & TRẠNG THÁI NGÂN HÀNG
  // --------------------------------------------------------------------------

  _renderCenterControls() {
    const st = this.state;
    if (!st) return;

    const curId = st.turnOrder[st.currentTurnIndex];
    const cur = st.players[curId];
    const isRolling = st.phase === PHASES.MOVING_ANIMATION;

    // Dice 3D lập phương 6 mặt thật: tung xoay đa trục + nảy rơi đúng mặt kết quả
    const diceEl = document.getElementById('center-dice');
    if (diceEl && !document.getElementById('dice-cube-0')) {
      this._init3DDice();
    }
    const isNewRoll = st.lastEvent?.type === 'DICE_ROLLED' && st.lastEvent?.seq !== this._lastDiceRollSeq;
    if (isNewRoll) {
      this._lastDiceRollSeq = st.lastEvent.seq;
      this._diceSpinCount += 1;
    }

    for (let i = 0; i < 2; i++) {
      const val = st.dice[i] || 1;
      const base = DICE_FACE_ROT[val] || DICE_FACE_ROT[1];
      const spinTurns = this._diceSpinCount * 720;
      const tiltZ = i === 0 ? -7 : 9;
      const cube = document.getElementById(`dice-cube-${i}`);
      const scene = document.getElementById(`dice-scene-${i}`);
      if (cube) {
        const rx = base.x + spinTurns * (i === 0 ? 1 : -1);
        const ry = base.y + spinTurns * (i === 0 ? 1 : 1) + (i === 1 ? -30 : 0);
        cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${tiltZ}deg)`;
      }
      if (scene && isNewRoll) {
        scene.classList.remove('is-rolling');
        void scene.offsetWidth; // Force reflow để chạy lại hiệu ứng tung nảy
        scene.classList.add('is-rolling');
      }
    }

    // Bank stock (không giới hạn — hiển thị số công trình đã xây trên bàn)
    const bankEl = document.getElementById('bank-stock');
    if (bankEl) {
      let builtHouses = 0;
      let builtHotels = 0;
      for (const prop of Object.values(st.properties || {})) {
        if (prop.houses === 5) builtHotels += 1;
        else if (prop.houses > 0) builtHouses += prop.houses;
      }
      bankEl.innerHTML = `
        <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold" title="Không giới hạn Chi nhánh">🏠 Chi nhánh: ${builtHouses} • ∞</span>
        <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold" title="Không giới hạn Tổ hợp">🏨 Tổ hợp: ${builtHotels} • ∞</span>
      `;
    }

    // Turn banner
    const turnEl = document.getElementById('center-turn-banner');
    if (turnEl && cur) {
      const phaseNames = {
        WAITING_LOBBY: 'Đang chờ bắt đầu',
        PRE_ROLL: cur.inJail ? 'Đang bị Tạm Giam' : 'Chờ tung xúc xắc',
        MOVING_ANIMATION: 'Đang di chuyển...',
        BUY_OR_PASS: 'Quyết định mua tỉnh',
        AUCTION_ACTIVE: 'Đang đấu giá toàn bàn!',
        CARD_RESOLUTION: 'Đang lật thẻ bài',
        DEBT_RESOLUTION: 'Thanh lý tài sản trả nợ',
        TRADE_NEGOTIATION: 'Đang thương lượng giao dịch',
        POST_ROLL_IDLE: 'Quản lý đất hoặc Kết thúc lượt',
        GAME_OVER: 'Trận đấu kết thúc',
      };
      const avatarHtml = cur.tokenImage
        ? `<img src="${cur.tokenImage}" alt="${esc(cur.name)}" class="w-8 h-8 rounded-full object-cover border-2 shadow bg-white shrink-0" style="border-color:${cur.color}" />`
        : `<span class="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shadow" style="background:${cur.color}">${cur.icon}</span>`;
      turnEl.innerHTML = `
        <div class="flex items-center gap-2">
          ${avatarHtml}
          <div class="text-left leading-tight">
            <div class="text-xs sm:text-sm font-black text-slate-900">${esc(cur.name)} ${cur.isBot ? '<span class="text-[10px] px-1 bg-slate-200 rounded">BOT</span>' : ''}</div>
            <div class="text-[10px] sm:text-xs font-semibold text-amber-700">${phaseNames[st.phase] || st.phase}</div>
          </div>
        </div>
      `;
    }

    // Action buttons
    const actionsEl = document.getElementById('center-actions');
    if (!actionsEl || !cur) return;

    const canAct = this._canActAs(curId);
    if (diceEl) {
      diceEl.classList.toggle('can-roll-dice', st.phase === PHASES.PRE_ROLL && canAct);
    }
    const buildableCount = this._countBuildableTiles(curId);
    const buildBadge = buildableCount > 0
      ? `<span class="ml-1 px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">${buildableCount}</span>`
      : '';
    let html = '';

    const bailCost = st.settings?.bailCost ?? GAME_CONFIG.BAIL_COST;

    if (this._turnTimerInterval) {
      clearInterval(this._turnTimerInterval);
      this._turnTimerInterval = null;
    }

    if (st.phase === PHASES.PRE_ROLL && canAct) {
      if (cur.inJail) {
        html += `<button data-act="ROLL_DICE" class="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold shadow transition">🎲 Tung đôi thoát tù (${cur.jailTurns + 1}/3)</button>`;
        if (cur.money >= bailCost) {
          html += `<button data-act="PAY_BAIL" class="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold shadow transition">💸 Nộp bảo lãnh (${formatMoney(bailCost)})</button>`;
        }
        if (cur.jailCards > 0) {
          html += `<button data-act="USE_JAIL_CARD" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow transition">📜 Dùng Lệnh Ân Xá</button>`;
        }
      } else {
        html += `<button data-act="ROLL_DICE" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-sm font-black shadow-lg transition transform active:scale-95">🎲 TUNG XÚC XẮC</button>`;
      }
      html += `<button data-open-build="true" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow transition">🏗️ Xây nhà${buildBadge}</button>`;
    } else if (st.phase === PHASES.POST_ROLL_IDLE && canAct) {
      const remSec = st.phaseDeadline ? Math.max(0, Math.ceil((st.phaseDeadline - Date.now()) / 1000)) : 60;
      html += `<button data-act="END_TURN" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-sm font-black shadow-lg transition">✅ KẾT THÚC LƯỢT (<span class="end-turn-cd">${remSec}s</span>)</button>`;
      html += `<button data-open-build="true" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow transition">🏗️ Xây nhà${buildBadge}</button>`;
    } else if (st.phase === PHASES.MOVING_ANIMATION) {
      html = `<span class="text-xs font-bold text-slate-300 md:text-slate-600 animate-pulse">Quân cờ đang di chuyển...</span>`;
    } else if (st.phase === PHASES.POST_ROLL_IDLE && st.phaseDeadline) {
      const remSec = Math.max(0, Math.ceil((st.phaseDeadline - Date.now()) / 1000));
      html = `<span class="text-xs font-semibold text-slate-300 md:text-slate-600">Đang chờ ${esc(cur.name)} kết thúc lượt (<strong class="end-turn-cd text-amber-400 md:text-amber-700">${remSec}s</strong>)...</span>`;
    } else {
      html = `<span class="text-xs font-semibold text-slate-300 md:text-slate-500">Đang chờ ${esc(cur.name)} thao tác...</span>`;
    }

    const targets = [actionsEl];
    const mobActionsEl = document.getElementById('mobile-actions');
    if (mobActionsEl) targets.push(mobActionsEl);

    for (const container of targets) {
      container.innerHTML = html;
      container.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.onAction({ type: btn.dataset.act, asPlayerId: curId });
        });
      });
      const buildBtn = container.querySelector('[data-open-build]');
      if (buildBtn) {
        buildBtn.addEventListener('click', () => this.openBuildManager());
      }
    }

    if (st.phase === PHASES.POST_ROLL_IDLE && st.phaseDeadline) {
      this._turnTimerInterval = setInterval(() => {
        const cds = document.querySelectorAll('.end-turn-cd');
        if (cds.length === 0 || !this.state?.phaseDeadline) {
          clearInterval(this._turnTimerInterval);
          this._turnTimerInterval = null;
          return;
        }
        const rem = Math.max(0, Math.ceil((this.state.phaseDeadline - Date.now()) / 1000));
        cds.forEach((el) => {
          el.textContent = `${rem}s`;
        });
      }, 500);
    }
  }

  // --------------------------------------------------------------------------
  // SIDEBAR DANH SÁCH NGƯỜI CHƠI & NHẬT KÝ
  // --------------------------------------------------------------------------

  _renderSidebarPlayers() {
    const container = document.getElementById('players-list');
    if (!container || !this.state) return;
    const st = this.state;
    const curId = st.turnOrder[st.currentTurnIndex];

    container.innerHTML = st.turnOrder
      .map((pid) => {
        const p = st.players[pid];
        if (!p) return '';
        const owned = Object.entries(st.properties)
          .filter(([, prop]) => prop.ownerId === pid)
          .map(([tid]) => TILES[Number(tid)]);
        const isCurrent = pid === curId && st.phase !== PHASES.GAME_OVER;
        const isMe = pid === this.myPlayerId;

        return `
          <div data-locate-player="${pid}" class="p-2.5 rounded-xl border cursor-pointer transition hover:border-amber-400/60 ${
            p.bankrupt
              ? 'bg-slate-900/40 border-slate-800 opacity-50'
              : isCurrent
              ? 'bg-amber-500/15 border-amber-400/70 shadow-lg'
              : 'bg-slate-900/70 border-slate-700/70'
          }">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                ${
                  p.tokenImage
                    ? `<img src="${p.tokenImage}" alt="${esc(p.name)}" class="w-9 h-9 rounded-full object-cover border-2 bg-white shrink-0 shadow" style="border-color:${p.color}" />`
                    : `<span class="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0 shadow" style="background:${p.color}">${p.icon}</span>`
                }
                <div class="min-w-0 flex-1">
                  <div class="text-xs sm:text-sm font-bold text-white flex items-center gap-1 min-w-0">
                    <span class="truncate" title="${esc(p.name)}">${esc(p.name)}</span>
                    ${isMe && this.mode === 'online' ? '<span class="shrink-0 text-[9px] px-1 py-0.5 rounded bg-emerald-500/30 text-emerald-300">BẠN</span>' : ''}
                    ${pid === st.hostId && this.mode === 'online' ? '<span class="shrink-0 text-[9px] px-1 py-0.5 rounded bg-amber-500/30 text-amber-300">HOST</span>' : ''}
                    ${p.isBot ? '<span class="shrink-0 text-[9px] px-1 py-0.5 rounded bg-sky-500/30 text-sky-300">AI</span>' : ''}
                    ${!p.connected && !p.isBot && !p.bankrupt ? '<span class="shrink-0 text-[9px] px-1 py-0.5 rounded bg-rose-500/30 text-rose-300 font-bold">🚪 Đã rời</span>' : ''}
                    ${p.voiceActive ? `<span class="shrink-0 text-[10px] px-1 py-0.5 rounded ${p.voiceMuted ? 'bg-slate-700 text-slate-400' : 'bg-emerald-500/30 text-emerald-300 animate-pulse'}" title="${p.voiceMuted ? 'Đang tắt mic' : 'Đang bật Voice Chat'}">${p.voiceMuted ? '🔇' : '🎙️'}</span>` : ''}
                  </div>
                  <div class="text-[10px] text-slate-400">
                    ${p.bankrupt ? '💀 Phá sản' : p.inJail ? `🔒 Tạm giam (${p.jailTurns}/3)` : `📍 ${esc(TILES[p.position]?.shortName || '')}`}
                    ${!p.bankrupt && st.settings?.requireLapOneToBuy !== false && (p.lapsCompleted || 0) < 1 ? ' • <span class="text-amber-400 font-bold">Vòng 1</span>' : ''}
                    ${p.jailCards > 0 ? ` • 📜x${p.jailCards}` : ''}
                  </div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <div class="text-xs sm:text-sm font-black text-amber-300">${formatMoney(p.money)}</div>
                <div class="text-[10px] text-slate-400">${owned.length} tỉnh</div>
              </div>
            </div>
            ${
              owned.length > 0
                ? `<div class="flex flex-wrap gap-1 mt-2">
                    ${owned
                      .map((t) => {
                        const prop = st.properties[t.id];
                        const col = getTileGroup(t)?.color || '#475569';
                        return `<button data-open-deed="${t.id}" class="text-[9px] px-1.5 py-0.5 rounded font-bold text-white shadow-sm hover:brightness-110 transition ${
                          prop.mortgaged ? 'opacity-45 line-through' : ''
                        }" style="background:${col}" title="${esc(t.name)}">${esc(t.shortName)}${
                          prop.houses === 5 ? ' 🏨' : prop.houses > 0 ? ` (${prop.houses})` : ''
                        }</button>`;
                      })
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-open-deed]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openTitleDeed(Number(btn.dataset.openDeed));
      });
    });

    container.querySelectorAll('[data-locate-player]').forEach((card) => {
      card.addEventListener('click', () => {
        const pid = card.dataset.locatePlayer;
        const p = this.state?.players?.[pid];
        if (p && !p.bankrupt) {
          this._pingTile(p.position);
          if (isOwnableTile(TILES[p.position])) {
            this.hoveredTileId = p.position;
            this._renderHoverInspector(p.position);
          }
        }
      });
    });

    // Cập nhật dải tiền người chơi siêu gọn trên điện thoại (#mobile-players-strip)
    const strip = document.getElementById('mobile-players-strip');
    if (strip) {
      strip.innerHTML = st.turnOrder
        .map((pid) => {
          const p = st.players[pid];
          if (!p) return '';
          const isCur = pid === curId;
          const shortName = p.name.length > 9 ? `${p.name.slice(0, 8)}…` : p.name;
          return `
            <button data-mob-locate="${pid}" class="flex items-center gap-1.5 px-2 py-0.5 rounded-full border shrink-0 transition ${
              p.bankrupt
                ? 'opacity-40 bg-slate-900 border-slate-800'
                : isCur
                ? 'bg-amber-500/20 border-amber-400 shadow'
                : 'bg-slate-900/90 border-slate-700'
            }">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
              <span class="text-[10.5px] font-bold text-white whitespace-nowrap">${esc(shortName)}</span>
              <span class="text-[10.5px] font-black text-amber-300 tabular-nums whitespace-nowrap">${Math.round(p.money)}t</span>
            </button>
          `;
        })
        .join('');
      strip.querySelectorAll('[data-mob-locate]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = this.state?.players?.[btn.dataset.mobLocate];
          if (p && !p.bankrupt) this._pingTile(p.position);
        });
      });
    }
  }

  _computeNetWorth(playerId) {
    const st = this.state;
    const p = st?.players?.[playerId];
    if (!p || p.bankrupt) return 0;
    let total = p.money;
    for (const [tidStr, prop] of Object.entries(st.properties)) {
      if (prop.ownerId === playerId) {
        const tile = TILES[Number(tidStr)];
        total += prop.mortgaged ? Math.floor(tile.price * 0.5) : tile.price;
        total += prop.houses * tile.houseCost;
      }
    }
    return total;
  }

  _renderLeaderboardAndChat() {
    const lbEl = document.getElementById('networth-leaderboard');
    if (lbEl && this.state) {
      const st = this.state;
      const ranked = st.turnOrder
        .map((id) => ({ p: st.players[id], nw: this._computeNetWorth(id) }))
        .filter((x) => x.p)
        .sort((a, b) => b.nw - a.nw);
      const topNw = Math.max(1, ranked[0]?.nw || 1);
      const medals = ['🥇', '🥈', '🥉', '4.', '5.', '6.'];

      lbEl.innerHTML = ranked
        .map(({ p, nw }, idx) => {
          const pct = Math.max(6, Math.round((nw / topNw) * 100));
          return `
            <div class="space-y-1 ${p.bankrupt ? 'opacity-45' : ''}">
              <div class="flex items-center justify-between text-[11px]">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="shrink-0">${medals[idx] || ''}</span>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span>
                  <span class="font-bold text-white truncate">${esc(p.name)}</span>
                </div>
                <span class="font-black text-amber-300 shrink-0 tabular-nums">${formatMoney(nw)}</span>
              </div>
              <div class="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500" style="width:${pct}%; background:${p.color}"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const chatEl = document.getElementById('chat-messages');
    if (chatEl && this.state) {
      const msgs = this.state.chatMessages || [];
      const lastMsg = msgs[msgs.length - 1];
      const chatSig = `${msgs.length}_${lastMsg?.time || ''}_${lastMsg?.text || ''}`;
      if (chatSig !== this._lastChatSig) {
        this._lastChatSig = chatSig;
        if (msgs.length === 0) {
          chatEl.innerHTML = `<div class="text-center text-[11px] text-slate-500 py-4">Chưa có tin nhắn nào. Gửi lời chào đến cả phòng nhé! 👋</div>`;
        } else {
          chatEl.innerHTML = msgs
            .map(
              (m) => `
                <div class="bg-slate-950/70 border border-slate-800/80 rounded-xl px-2.5 py-1.5 leading-snug">
                  <div class="flex items-center justify-between gap-1 mb-0.5">
                    <span class="font-black text-[10.5px] truncate" style="color:${m.color}">${esc(m.name)}</span>
                    <span class="text-[9px] text-slate-500 shrink-0">${m.time}</span>
                  </div>
                  <div class="text-[11.5px] text-slate-200 break-words">${esc(m.text)}</div>
                </div>
              `
            )
            .join('');
          chatEl.scrollTop = chatEl.scrollHeight;
        }
      }
    }
  }

  _getLogIcon(text) {
    const t = (text || '').toLowerCase();
    if (t.includes('tung')) return '🎲';
    if (t.includes('mua') || t.includes('xây') || t.includes('nâng cấp')) return '🏠';
    if (t.includes('thuê') || t.includes('thuế') || t.includes('nộp') || t.includes('trả')) return '💸';
    if (t.includes('thẻ') || t.includes('cơ hội') || t.includes('khí vận')) return '🃏';
    if (t.includes('đấu giá') || t.includes('trả giá')) return '🔨';
    if (t.includes('giao dịch')) return '🤝';
    if (t.includes('tạm giam') || t.includes('vào tù')) return '🚓';
    if (t.includes('chiến thắng')) return '🏆';
    if (t.includes('phá sản')) return '💀';
    if (t.includes('xuất phát')) return '🏁';
    return '📌';
  }

  _renderLogs() {
    const logEl = document.getElementById('center-logs');
    if (!logEl || !this.state) return;
    const logs = this.state.logs || [];
    const top = logs[0];
    const logSig = `${logs.length}_${top?.time || ''}_${top?.text || ''}`;
    if (logSig === this._lastLogSig) return;
    this._lastLogSig = logSig;

    const toneClass = {
      info: 'text-slate-200',
      success: 'text-emerald-300 font-semibold',
      warn: 'text-amber-300 font-semibold',
      danger: 'text-rose-300 font-bold',
    };
    // Hiển thị theo thứ tự thời gian (mới nhất ở dưới) & cuộn tức thì không gây reflow mượt giả
    const ordered = [...logs.slice(0, 28)].reverse();
    logEl.innerHTML = ordered
      .map(
        (l) =>
          `<div class="text-[10.5px] leading-snug py-0.5 border-b border-slate-700/50 flex items-start gap-1 ${toneClass[l.tone] || 'text-slate-200'}"><span class="shrink-0">${this._getLogIcon(l.text)}</span><span><span class="text-[9px] text-slate-400 mr-1">[${l.time}]</span>${esc(l.text)}</span></div>`
      )
      .join('');
    logEl.scrollTop = logEl.scrollHeight;

    // Cập nhật dải 1 dòng nhật ký đáy màn hình điện thoại
    const mobLog = document.getElementById('mobile-last-log');
    if (mobLog && top) {
      mobLog.textContent = `${this._getLogIcon(top.text)} ${top.text}`;
    }
  }

  // --------------------------------------------------------------------------
  // 4 MODAL TỰ ĐỘNG THEO PHASE + GAME OVER
  // --------------------------------------------------------------------------

  _renderPhaseModals() {
    const host = document.getElementById('phase-modal-root');
    if (!host || !this.state) return;

    if (this._auctionTickInterval) {
      clearInterval(this._auctionTickInterval);
      this._auctionTickInterval = null;
    }

    const st = this.state;

    if (st.phase === PHASES.BUY_OR_PASS && st.pendingBuy) {
      this._renderBuyModal(host);
    } else if (st.phase === PHASES.AUCTION_ACTIVE && st.auction) {
      this._renderAuctionModal(host);
    } else if (st.phase === PHASES.CARD_RESOLUTION && st.activeCard) {
      this._renderCardModal(host);
    } else if (st.phase === PHASES.DEBT_RESOLUTION && st.debt) {
      this._renderDebtModal(host);
    } else if (st.phase === PHASES.TRADE_NEGOTIATION && st.trade) {
      this._renderTradeReviewModal(host);
    } else if (st.phase === PHASES.GAME_OVER) {
      this._renderGameOverModal(host);
    } else {
      host.innerHTML = '';
      host.classList.add('hidden');
    }
  }

  _renderBuyModal(host) {
    const st = this.state;
    const { playerId, tileId, mode } = st.pendingBuy;
    const p = st.players[playerId];
    const tile = TILES[tileId];
    const prop = st.properties[tileId];
    const isStation = tile.type === 'station';
    const isUtility = tile.type === 'utility';
    const group = getTileGroup(tile);
    const artPath = getTileImagePath(tile.id);
    const canAct = this._canActAs(playerId);
    const isUpgrade = mode === 'UPGRADE';

    if (isUpgrade) {
      const nextLevel = prop.houses + 1;
      const nextLabel = nextLevel === 5 ? '🏨 1 Tổ hợp' : `🏠 ${nextLevel} Chi nhánh`;
      const curRent = this._calcRentPreview(tile.id);
      const nextRent = tile.rent[nextLevel];
      const elig = this._getBuildEligibility(playerId, tile.id);

      host.classList.remove('hidden');
      host.innerHTML = `
        <div class="deed-paper rounded-2xl max-w-md w-full overflow-hidden card-flip-in">
          <div class="p-3.5 text-white flex items-center justify-between" style="background:${group.color}">
            <div>
              <div class="text-[10px] uppercase tracking-widest font-extrabold opacity-90">🏗️ VỀ THĂM TỈNH NHÀ • ${esc(group.name)}</div>
              <div class="text-xl font-black">${esc(tile.name)}</div>
            </div>
            <div class="bg-black/25 px-2.5 py-1 rounded-xl text-right">
              <div class="text-[9px] uppercase opacity-80">Phí xây</div>
              <div class="text-sm font-black">${formatMoney(tile.houseCost)}</div>
            </div>
          </div>
          <div class="p-4 space-y-3">
            <div class="flex gap-3 items-center">
              ${
                artPath
                  ? `<img src="${artPath}" alt="${esc(tile.name)}" class="w-24 h-24 rounded-xl object-cover border-2 border-amber-300/70 shadow-md shrink-0" onerror="this.style.display='none'" />`
                  : ''
              }
              <div class="text-xs space-y-1.5 text-slate-700">
                <div class="font-bold text-slate-900">Nâng cấp lên: <span class="text-emerald-700">${nextLabel}</span></div>
                <div>Tiền thuê hiện tại: <strong>${formatMoney(curRent)}</strong></div>
                <div>Tiền thuê sau khi xây: <strong class="text-emerald-700 text-sm">${formatMoney(nextRent)}</strong></div>
              </div>
            </div>

            <div class="text-xs text-slate-600 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2 flex justify-between">
              <span>Chủ sở hữu: <strong class="text-slate-900">${esc(p.name)}</strong></span>
              <span>Tiền mặt: <strong class="text-emerald-700">${formatMoney(p.money)}</strong></span>
            </div>
            ${!elig.ok ? `<div class="text-xs text-rose-600 font-bold text-center">⚠️ ${esc(elig.reason)}</div>` : ''}
            ${
              canAct
                ? `<div class="flex gap-2 pt-1">
                    <button id="btn-buy-now" ${!elig.ok ? 'disabled' : ''} class="flex-1 py-2.5 rounded-xl font-black text-sm transition ${
                      elig.ok
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                        : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    }">🏗️ Xây ${nextLabel} (${formatMoney(tile.houseCost)})</button>
                    <button id="btn-decline-buy" class="px-4 py-2.5 rounded-xl bg-slate-600 hover:bg-slate-500 text-white font-bold text-sm shadow transition">Bỏ qua</button>
                  </div>`
                : `<div class="text-center text-xs text-amber-700 font-bold py-2">Đang chờ ${esc(p.name)} quyết định xây nhà...</div>`
            }
          </div>
        </div>
      `;

      host.querySelector('#btn-buy-now')?.addEventListener('click', () => {
        this.onAction({ type: 'BUY_PROVINCE', asPlayerId: playerId });
      });
      host.querySelector('#btn-decline-buy')?.addEventListener('click', () => {
        this.onAction({ type: 'DECLINE_BUY', asPlayerId: playerId });
      });
      return;
    }

    const canAfford = p.money >= tile.price;

    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="deed-paper rounded-2xl max-w-md w-full overflow-hidden card-flip-in">
        <div class="p-3.5 text-white flex items-center justify-between" style="background:${group.color}">
          <div>
            <div class="text-[10px] uppercase tracking-widest font-extrabold opacity-90">BẰNG KHOÁN • ${esc(group.name)}</div>
            <div class="text-xl font-black">${esc(tile.name)}</div>
          </div>
          <div class="bg-black/25 px-2.5 py-1 rounded-xl text-right">
            <div class="text-[9px] uppercase opacity-80">Giá mua</div>
            <div class="text-sm font-black">${formatMoney(tile.price)}</div>
          </div>
        </div>
        <div class="p-4 space-y-3">
          <div class="flex gap-3 items-center">
            ${
              artPath
                ? `<img src="${artPath}" alt="${esc(tile.name)}" class="w-24 h-24 rounded-xl object-cover border-2 border-amber-300/70 shadow-md shrink-0" onerror="this.style.display='none'" />`
                : ''
            }
            <div class="text-xs space-y-1.5 text-slate-700">
              <div><strong class="text-slate-900">🏛️ Địa danh:</strong> ${esc(tile.landmark)}</div>
              <div><strong class="text-slate-900">🍜 Đặc sản:</strong> ${esc(tile.specialty)}</div>
              <div class="flex gap-2 pt-0.5 text-[11px]">
                ${
                  isStation
                    ? `<span class="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold">Thuê: 50 → 100 → 200 → 400 tỷ</span>`
                    : isUtility
                    ? `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">Thuê: 10×🎲 (1 nhà máy) • 25×🎲 (cả 2)</span>`
                    : `<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Thuê: ${formatMoney(tile.rent[0])}</span>
                       <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">Độc quyền: ${formatMoney(tile.rent[0] * 2)}</span>`
                }
              </div>
            </div>
          </div>

          <div class="text-xs text-slate-600 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2 flex justify-between">
            <span>Người đứng ô: <strong class="text-slate-900">${esc(p.name)}</strong></span>
            <span>Tiền mặt: <strong class="text-emerald-700">${formatMoney(p.money)}</strong></span>
          </div>
          ${
            canAct
              ? `<div class="flex gap-2 pt-1">
                  <button id="btn-buy-now" ${!canAfford ? 'disabled' : ''} class="flex-1 py-2.5 rounded-xl font-black text-sm transition ${
                    canAfford
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  }">📜 Mua Bằng Khoán (${formatMoney(tile.price)})</button>
                  <button id="btn-decline-buy" class="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black text-sm shadow-lg transition">${st.settings?.enableAuction === false ? 'Bỏ qua' : '🔨 Đấu giá'}</button>
                </div>`
              : `<div class="text-center text-xs text-amber-700 font-bold py-2">Đang chờ ${esc(p.name)} quyết định...</div>`
          }
        </div>
      </div>
    `;

    host.querySelector('#btn-buy-now')?.addEventListener('click', () => {
      this.onAction({ type: 'BUY_PROVINCE', asPlayerId: playerId });
    });
    host.querySelector('#btn-decline-buy')?.addEventListener('click', () => {
      this.onAction({ type: 'DECLINE_BUY', asPlayerId: playerId });
    });
  }

  _renderAuctionModal(host) {
    const st = this.state;
    const auc = st.auction;
    const tile = TILES[auc.tileId];
    const group = getTileGroup(tile);
    const highestBidder = auc.highestBidderId ? st.players[auc.highestBidderId] : null;

    // Chọn người đặt giá (Online = chính mình; Offline = chọn giữa các người chơi human chưa pass)
    const activeHumans = st.turnOrder
      .map((id) => st.players[id])
      .filter((p) => p && !p.bankrupt && !p.isBot);

    let actingId = this.myPlayerId;
    if (this.mode === 'offline') {
      if (!this.offlineBidAsId || !activeHumans.some((h) => h.id === this.offlineBidAsId)) {
        const eligible = activeHumans.find((h) => !auc.passedIds.includes(h.id) && h.id !== auc.highestBidderId);
        this.offlineBidAsId = eligible?.id || activeHumans[0]?.id || this.myPlayerId;
      }
      actingId = this.offlineBidAsId;
    }

    const me = st.players[actingId];
    const isPassed = auc.passedIds.includes(actingId);
    const isLeading = auc.highestBidderId === actingId;
    const canBid = me && !me.bankrupt && !me.isBot && !isPassed && !isLeading;

    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="bg-slate-900 border-2 border-amber-500/70 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div class="p-4 text-white flex items-center justify-between" style="background:${group.color}">
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wider">🔨 ĐẤU GIÁ TOÀN BÀN</div>
            <div class="text-xl font-black">${esc(tile.name)} <span class="text-xs font-semibold opacity-90">(Gốc ${formatMoney(tile.price)})</span></div>
          </div>
          <div class="bg-black/35 px-3 py-1.5 rounded-xl text-center">
            <div class="text-[10px] opacity-80">Còn lại</div>
            <div id="auction-countdown" class="text-lg font-black text-amber-300">10.0s</div>
          </div>
        </div>
        <div class="h-1.5 bg-slate-800">
          <div id="auction-progress" class="h-full bg-amber-400 transition-all duration-100" style="width:100%"></div>
        </div>

        <div class="p-4 space-y-3 text-slate-200">
          <div class="bg-slate-800/90 rounded-xl p-3 flex items-center justify-between border border-slate-700">
            <div>
              <div class="text-xs text-slate-400">Giá cao nhất hiện tại</div>
              <div class="text-2xl font-black text-amber-400">${auc.highestBid > 0 ? formatMoney(auc.highestBid) : 'Chưa có (Khởi điểm 10 tỷ)'}</div>
            </div>
            <div class="text-right">
              <div class="text-xs text-slate-400">Người dẫn đầu</div>
              <div class="text-sm font-bold text-white">${highestBidder ? esc(highestBidder.name) : '—'}</div>
            </div>
          </div>

          ${
            this.mode === 'offline' && activeHumans.length > 1
              ? `<div class="flex flex-wrap items-center gap-1.5 text-xs">
                  <span class="text-slate-400">Đặt giá với tư cách:</span>
                  ${activeHumans
                    .map(
                      (h) =>
                        `<button data-switch-bidder="${h.id}" class="px-2 py-1 rounded-lg font-bold border transition ${
                          h.id === actingId ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-800 text-slate-300 border-slate-700'
                        }">${esc(h.name)} (${formatMoney(h.money)})</button>`
                    )
                    .join('')}
                </div>`
              : ''
          }

          <div class="flex flex-wrap gap-1.5 text-[11px]">
            ${st.turnOrder
              .map((id) => {
                const pl = st.players[id];
                if (!pl || pl.bankrupt) return '';
                const passed = auc.passedIds.includes(id);
                const lead = auc.highestBidderId === id;
                return `<span class="px-2 py-0.5 rounded-full font-bold ${
                  lead ? 'bg-emerald-600 text-white' : passed ? 'bg-slate-800 text-slate-500 line-through' : 'bg-slate-700 text-slate-200'
                }">${esc(pl.name)}${lead ? ' 👑' : ''}</span>`;
              })
              .join('')}
          </div>

          ${
            canBid
              ? `<div class="space-y-2 pt-1">
                  <div class="grid grid-cols-3 gap-2">
                    ${[0, 10, 40]
                      .map((extra) => {
                        const val = auc.minNextBid + extra;
                        const ok = me.money >= val;
                        return `<button data-bid="${val}" ${!ok ? 'disabled' : ''} class="py-2 rounded-xl text-xs font-black transition ${
                          ok ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }">Trả ${formatMoney(val)}</button>`;
                      })
                      .join('')}
                  </div>
                  <div class="flex gap-2">
                    <input id="custom-bid-input" type="number" min="${auc.minNextBid}" step="10" value="${auc.minNextBid}" class="w-32 px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-sm font-bold text-white" />
                    <button id="btn-custom-bid" class="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm">Trả giá tùy chọn</button>
                    <button id="btn-pass-auction" class="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs sm:text-sm">Bỏ lượt</button>
                  </div>
                </div>`
              : `<div class="text-center text-xs py-2 font-semibold ${isLeading ? 'text-emerald-400' : 'text-slate-400'}">
                  ${isLeading ? 'Bạn đang dẫn đầu phiên đấu giá!' : isPassed ? 'Bạn đã bỏ lượt đấu giá này.' : 'Đang theo dõi phiên đấu giá...'}
                </div>`
          }
        </div>
      </div>
    `;

    host.querySelectorAll('[data-switch-bidder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.offlineBidAsId = btn.dataset.switchBidder;
        this._renderAuctionModal(host);
      });
    });

    host.querySelectorAll('[data-bid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'PLACE_BID', asPlayerId: actingId, payload: { amount: Number(btn.dataset.bid) } });
      });
    });

    host.querySelector('#btn-custom-bid')?.addEventListener('click', () => {
      const val = Number(host.querySelector('#custom-bid-input')?.value || auc.minNextBid);
      this.onAction({ type: 'PLACE_BID', asPlayerId: actingId, payload: { amount: val } });
    });

    host.querySelector('#btn-pass-auction')?.addEventListener('click', () => {
      this.onAction({ type: 'PASS_AUCTION', asPlayerId: actingId });
    });

    // Live countdown bar
    const totalMs = (this.state?.settings?.auctionTimerSec || 10) * 1000;
    const updateTimer = () => {
      const rem = Math.max(0, (this.state?.phaseDeadline || Date.now()) - Date.now());
      const cdEl = document.getElementById('auction-countdown');
      const barEl = document.getElementById('auction-progress');
      if (cdEl) cdEl.textContent = `${(rem / 1000).toFixed(1)}s`;
      if (barEl) barEl.style.width = `${Math.min(100, (rem / totalMs) * 100)}%`;
    };
    updateTimer();
    this._auctionTickInterval = setInterval(updateTimer, 100);
  }

  _getCardEffectBadge(card) {
    switch (card.action) {
      case 'COLLECT':
        return { label: `+${formatMoney(card.amount)}`, cls: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50' };
      case 'PAY':
        return { label: `-${formatMoney(card.amount)}`, cls: 'bg-rose-500/25 text-rose-300 border-rose-400/50' };
      case 'COLLECT_ALL':
        return { label: `+${formatMoney(card.amount)} / người`, cls: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50' };
      case 'PAY_ALL':
        return { label: `-${formatMoney(card.amount)} / người`, cls: 'bg-rose-500/25 text-rose-300 border-rose-400/50' };
      case 'MOVE_TO':
        return { label: `✈️ Tới ${TILES[card.target]?.shortName || ''}`, cls: 'bg-sky-500/25 text-sky-300 border-sky-400/50' };
      case 'MOVE_REL':
        return { label: `↩️ Lùi ${Math.abs(card.steps)} ô`, cls: 'bg-amber-500/25 text-amber-300 border-amber-400/50' };
      case 'GO_TO_JAIL':
        return { label: '🚓 Vào Tạm Giam', cls: 'bg-rose-600/35 text-rose-200 border-rose-400/60' };
      case 'JAIL_CARD':
        return { label: '📜 Giữ Lệnh Ân Xá', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60' };
      case 'REPAIR':
        return { label: `🔧 ${card.perHouse}t/nhà • ${card.perHotel}t/tổ hợp`, cls: 'bg-orange-500/25 text-orange-200 border-orange-400/50' };
      default:
        return { label: '✨ Sự kiện đặc biệt', cls: 'bg-slate-700 text-slate-200 border-slate-500' };
    }
  }

  _renderCardModal(host) {
    const st = this.state;
    const { playerId, cardId, deck } = st.activeCard;
    const card = CARD_MAP[cardId];
    const p = st.players[playerId];
    const isChance = deck === 'chance';
    const deckKey = isChance ? 'chance' : 'chest';
    const canAct = this._canActAs(playerId);
    const badge = this._getCardEffectBadge(card);

    // 10 tia lấp lánh bung tỏa quanh lá bài khi lật
    const sparkles = [
      [-130, -140], [130, -135], [-160, -20], [165, -15], [-125, 130],
      [135, 125], [0, -175], [0, 175], [-85, -165], [90, 160],
    ]
      .map(
        ([tx, ty], i) =>
          `<span class="card-sparkle" style="--tx:${tx}px; --ty:${ty}px; animation-delay:${0.18 + i * 0.03}s;"></span>`
      )
      .join('');

    // 16 lá bài xòe cánh quạt hình cung cân đối (-32° -> +32°)
    const fanCardsHtml = Array.from({ length: 16 })
      .map((_, i) => {
        const norm = (i - 7.5) / 7.5; // -1 .. +1
        const rot = (norm * 32).toFixed(1);
        const dropY = Math.round(norm * norm * 36);
        return `<button type="button" data-pick-card="${i}" class="pick-card-btn ${deckKey}" style="--fan-rot:${rot}deg; --fan-y:${dropY}px; z-index:${i + 1};" title="Bốc lá bài #${i + 1}"></button>`;
      })
      .join('');

    host.classList.remove('hidden');
    host.innerHTML = `
      <div id="card-reveal-stage" class="card-reveal-stage">
        <!-- Giai đoạn 1: Xào bài sơn mài -->
        <div class="shuffle-deck-overlay">
          <div class="shuffle-pile">
            <div class="shuffle-card ${deckKey}"></div>
            <div class="shuffle-card ${deckKey}"></div>
            <div class="shuffle-card ${deckKey}"></div>
            <div class="shuffle-card ${deckKey}"></div>
            <div class="shuffle-card ${deckKey}"></div>
          </div>
          <div class="mt-4 px-4 py-1.5 rounded-full bg-slate-950/85 border border-amber-400/70 text-amber-300 text-xs font-black tracking-wider shadow-xl animate-pulse">
            🃏 Đang xào 30 lá bài ${isChance ? 'Cơ Hội' : 'Khí Vận'}...
          </div>
        </div>

        <!-- Giai đoạn 2: Xòe cả 16 lá cánh quạt cho người chơi tự chọn bốc -->
        <div class="pick-fan-overlay">
          <div class="pick-fan-row">${fanCardsHtml}</div>
          <div class="mt-2 px-5 py-2 rounded-full bg-slate-950/90 border border-amber-300 text-amber-200 text-xs sm:text-sm font-black tracking-wide shadow-2xl">
            ${canAct ? '👆 Chọn 1 lá từ bộ 30 thẻ để bốc!' : `⏳ Đang chờ ${esc(p.name)} bốc bài...`}
          </div>
        </div>

        <div class="card-sunburst ${deckKey}"></div>
        ${sparkles}
        <div class="card-3d-inner">
          <!-- MẶT SAU THẺ BÀI SƠN MÀI CAO CẤP (HIỆN LÚC MỚI RÚT) -->
          <div class="card-face card-face-back ${deckKey}">
            <div class="card-back-frame">
              <div class="px-4 py-1 rounded-full bg-slate-950/75 border border-amber-300/80 text-amber-200 text-sm font-black tracking-widest shadow-lg">
                ${isChance ? 'THẺ CƠ HỘI' : 'THẺ KHÍ VẬN'}
              </div>
              <div class="text-[10px] font-bold uppercase tracking-widest text-white/90 drop-shadow">Đang lật thẻ...</div>
            </div>
          </div>

          <!-- MẶT TRƯỚC THẺ BÀI GIẤY MỸ THUẬT VIỀN VÀNG (HIỆN SAU KHI LẬT 180°) -->
          <div class="card-face card-face-front">
            <div class="card-front-banner ${deckKey}">
              <span class="px-3.5 py-1 rounded-full bg-slate-950/75 border border-amber-300/80 text-amber-200 text-[11px] font-black uppercase tracking-widest shadow">
                ${isChance ? '✦ THẺ CƠ HỘI ✦' : '✦ THẺ KHÍ VẬN ✦'}
              </span>
            </div>

            <div class="p-5 text-center space-y-2.5 my-auto">
              <div class="inline-block px-3.5 py-1 rounded-full border text-xs font-black shadow-sm ${
                card.action === 'COLLECT' || card.action === 'COLLECT_ALL' || card.action === 'JAIL_CARD'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                  : card.action === 'PAY' || card.action === 'PAY_ALL' || card.action === 'GO_TO_JAIL' || card.action === 'REPAIR'
                  ? 'bg-rose-100 text-rose-800 border-rose-400'
                  : 'bg-amber-100 text-amber-900 border-amber-400'
              }">
                ${esc(badge.label)}
              </div>
              <div class="text-lg font-black text-slate-900 leading-snug">${esc(card.title)}</div>
              <p class="text-[13px] text-slate-700 leading-relaxed font-medium">${esc(card.text)}</p>
              <div class="text-[11px] text-slate-500 pt-1">Người rút: <strong class="text-slate-900">${esc(p.name)}</strong></div>
            </div>

            <div class="p-4 pt-0">
              ${
                canAct
                  ? `<button id="btn-ack-card" class="w-full py-3 rounded-xl font-black text-sm shadow-lg transition transform active:scale-95 ${
                      isChance
                        ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white'
                        : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white'
                    }">✨ Xác nhận &amp; Thực hiện</button>`
                  : `<div class="text-center text-xs text-amber-800 py-2 font-bold">Đang chờ ${esc(p.name)} xác nhận thẻ...</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    // 3 giai đoạn: Xào bài (0-850ms) -> Xòe 3 lá cho người chơi tự bấm bốc -> Lật 3D 180° bung hào quang
    let picked = false;
    const revealPickedCard = () => {
      if (picked) return;
      picked = true;
      const stage = document.getElementById('card-reveal-stage');
      if (!stage) return;
      stage.classList.remove('is-picking');
      stage.classList.add('is-dealt');
      sound.click();
      setTimeout(() => {
        const stEl = document.getElementById('card-reveal-stage');
        if (stEl) {
          stEl.classList.add('is-flipped');
          sound.cardFlip();
        }
      }, 280);
    };

    host.querySelectorAll('[data-pick-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (canAct) revealPickedCard();
      });
    });

    sound.cardShuffle();
    requestAnimationFrame(() => {
      setTimeout(() => {
        const stage = document.getElementById('card-reveal-stage');
        if (stage && !picked) {
          stage.classList.add('is-picking');
          // Nếu là Bot hoặc người xem thì tự mở sau 650ms
          if (!canAct) {
            setTimeout(revealPickedCard, 650);
          }
        }
      }, 850);
    });

    host.querySelector('#btn-ack-card')?.addEventListener('click', () => {
      this.onAction({ type: 'ACK_CARD', asPlayerId: playerId });
    });
  }

  _renderDebtModal(host) {
    const st = this.state;
    const debt = st.debt;
    const debtor = st.players[debt.debtorId];
    const creditorName =
      debt.creditorId === 'bank'
        ? 'Ngân hàng'
        : debt.creditorId === 'all_others'
        ? 'Các người chơi khác'
        : st.players[debt.creditorId]?.name || 'Chủ nợ';
    const canAct = this._canActAs(debt.debtorId);
    const shortfall = Math.max(0, debt.amount - debtor.money);
    const readyToPay = debtor.money >= debt.amount;

    const ownedProps = Object.entries(st.properties)
      .filter(([, prop]) => prop.ownerId === debt.debtorId)
      .map(([tid, prop]) => ({ tile: TILES[Number(tid)], prop }));

    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="bg-slate-900 border-2 border-rose-500 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div class="p-4 bg-rose-700 text-white">
          <div class="text-xs font-bold uppercase tracking-wider">⚠️ THANH LÝ TÀI SẢN TRẢ NỢ</div>
          <div class="text-xl font-black">${esc(debtor.name)} nợ ${formatMoney(debt.amount)}</div>
          <div class="text-xs opacity-90">Lý do: ${esc(debt.reason)} • Chủ nợ: ${esc(creditorName)}</div>
        </div>
        <div class="p-4 space-y-3 text-slate-200">
          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="bg-slate-800 p-2.5 rounded-xl">
              <div class="text-slate-400">Tiền mặt hiện có</div>
              <div class="text-lg font-black ${readyToPay ? 'text-emerald-400' : 'text-amber-300'}">${formatMoney(debtor.money)}</div>
            </div>
            <div class="bg-slate-800 p-2.5 rounded-xl">
              <div class="text-slate-400">Còn thiếu</div>
              <div class="text-lg font-black ${readyToPay ? 'text-emerald-400' : 'text-rose-400'}">${formatMoney(shortfall)}</div>
            </div>
          </div>

          ${
            canAct
              ? `<div class="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  ${ownedProps
                    .map(({ tile, prop }) => {
                      const sellRefund = Math.floor(tile.houseCost * 0.5);
                      const mortPayout = Math.floor(tile.price * 0.5);
                      return `
                        <div class="flex items-center justify-between gap-2 bg-slate-800/80 p-2 rounded-xl border border-slate-700 text-xs">
                          <div class="flex items-center gap-2 min-w-0">
                            <span class="w-3 h-3 rounded-full shrink-0" style="background:${getTileGroup(tile)?.color || '#475569'}"></span>
                            <div class="truncate">
                              <span class="font-bold text-white">${esc(tile.name)}</span>
                              <span class="text-[10px] text-slate-400 ml-1">${
                                prop.mortgaged ? '(Đã thế chấp)' : prop.houses === 5 ? '🏨 1 Tổ hợp' : prop.houses > 0 ? `🏠 x${prop.houses}` : 'Đất trống'
                              }</span>
                            </div>
                          </div>
                          <div class="flex gap-1.5 shrink-0">
                            ${
                              prop.houses > 0
                                ? `<button data-debt-sell="${tile.id}" class="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px]">Bán nhà (+${sellRefund}t)</button>`
                                : ''
                            }
                            ${
                              !prop.mortgaged && prop.houses === 0
                                ? `<button data-debt-mort="${tile.id}" class="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px]">Thế chấp (+${mortPayout}t)</button>`
                                : ''
                            }
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
                <div class="flex gap-2 pt-1">
                  <button id="btn-pay-debt" ${!readyToPay ? 'disabled' : ''} class="flex-1 py-2.5 rounded-xl font-black text-sm ${
                    readyToPay ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                  }">✅ Thanh toán nợ (${formatMoney(debt.amount)})</button>
                  <button id="btn-declare-bankrupt" class="px-4 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-white font-bold text-xs">Phá sản</button>
                </div>`
              : `<div class="text-center text-xs text-amber-300 py-2">Đang chờ ${esc(debtor.name)} thanh lý tài sản...</div>`
          }
        </div>
      </div>
    `;

    host.querySelectorAll('[data-debt-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'SELL_HOUSE', asPlayerId: debt.debtorId, payload: { tileId: Number(btn.dataset.debtSell) } });
      });
    });
    host.querySelectorAll('[data-debt-mort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'MORTGAGE', asPlayerId: debt.debtorId, payload: { tileId: Number(btn.dataset.debtMort) } });
      });
    });
    host.querySelector('#btn-pay-debt')?.addEventListener('click', () => {
      this.onAction({ type: 'PAY_DEBT', asPlayerId: debt.debtorId });
    });
    host.querySelector('#btn-declare-bankrupt')?.addEventListener('click', () => {
      this.onAction({ type: 'DECLARE_BANKRUPTCY', asPlayerId: debt.debtorId });
    });
  }

  _renderTradeReviewModal(host) {
    const st = this.state;
    const tr = st.trade;
    const from = st.players[tr.fromId];
    const to = st.players[tr.toId];
    const canRespond = this._canActAs(tr.toId);
    const canCancel = this._canActAs(tr.fromId);

    const renderList = (cash, tiles, jailCards) => `
      <div class="space-y-1 text-xs">
        <div class="font-bold text-amber-300">💰 Tiền mặt: ${formatMoney(cash)}</div>
        ${jailCards > 0 ? `<div class="font-bold text-emerald-300">📜 Lệnh Ân Xá: x${jailCards}</div>` : ''}
        <div class="flex flex-wrap gap-1 pt-1">
          ${
            tiles.length > 0
              ? tiles
                  .map((tid) => `<span class="px-2 py-0.5 rounded text-[11px] font-bold text-white" style="background:${getTileGroup(TILES[tid])?.color || '#475569'}">${esc(TILES[tid].name)}</span>`)
                  .join('')
              : '<span class="text-slate-500">Không có tỉnh nào</span>'
          }
        </div>
      </div>
    `;

    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="bg-slate-900 border-2 border-indigo-500 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div class="p-4 bg-indigo-700 text-white">
          <div class="text-xs font-bold uppercase tracking-wider">🤝 THƯƠNG LƯỢNG GIAO DỊCH</div>
          <div class="text-lg font-black">${esc(from.name)} ⇄ ${esc(to.name)}</div>
        </div>
        <div class="p-4 space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-slate-800 p-3 rounded-xl border border-slate-700">
              <div class="text-xs font-black text-emerald-400 mb-2">${esc(from.name)} ĐƯA RA</div>
              ${renderList(tr.offerCash, tr.offerTiles, tr.offerJailCards)}
            </div>
            <div class="bg-slate-800 p-3 rounded-xl border border-slate-700">
              <div class="text-xs font-black text-sky-400 mb-2">${esc(to.name)} ĐỔI LẠI</div>
              ${renderList(tr.requestCash, tr.requestTiles, tr.requestJailCards)}
            </div>
          </div>
          <div class="flex gap-2">
            ${
              canRespond
                ? `<button id="btn-accept-trade" class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm">✅ Chấp nhận</button>
                   <button id="btn-reject-trade" class="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm">❌ Từ chối</button>`
                : canCancel
                ? `<button id="btn-reject-trade" class="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm">Hủy đề nghị</button>`
                : `<div class="w-full text-center text-xs text-slate-400">Đang chờ ${esc(to.name)} phản hồi...</div>`
            }
          </div>
        </div>
      </div>
    `;

    host.querySelector('#btn-accept-trade')?.addEventListener('click', () => {
      this.onAction({ type: 'ACCEPT_TRADE', asPlayerId: tr.toId });
    });
    host.querySelector('#btn-reject-trade')?.addEventListener('click', () => {
      this.onAction({ type: 'REJECT_TRADE', asPlayerId: canRespond ? tr.toId : tr.fromId });
    });
  }

  _renderGameOverModal(host) {
    const st = this.state;
    const winner = st.players[st.winnerId];
    const canRestart = this.isHost || st.mode === 'offline';
    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="bg-slate-900 border-2 border-amber-400 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl card-flip-in">
        <div class="text-5xl">🏆</div>
        <div class="text-xs font-black uppercase tracking-widest text-amber-400">CHÚC MỪNG TỶ PHÚ SỐ 1 VIỆT NAM</div>
        <div class="text-3xl font-black text-white">${esc(winner?.name || 'Người chiến thắng')}</div>
        <div class="text-sm text-emerald-400 font-bold">Tài sản tiền mặt: ${formatMoney(winner?.money || 0)}</div>
        <div class="space-y-2 pt-1">
          ${
            canRestart
              ? `<button id="btn-restart-gameover" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg transition">🔄 Chơi lại ván mới</button>`
              : `<div class="text-xs text-slate-400 py-1">⏳ Chờ chủ phòng bấm <strong>Chơi lại</strong>...</div>`
          }
          <button id="btn-back-lobby-gameover" class="w-full py-2.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-black text-sm transition">Quay về Sảnh chính</button>
        </div>
      </div>
    `;
    host.querySelector('#btn-restart-gameover')?.addEventListener('click', () => {
      this.onAction({ type: 'RESTART_GAME' });
    });
    host.querySelector('#btn-back-lobby-gameover')?.addEventListener('click', () => {
      window.location.href = window.location.pathname;
    });
  }

  closeAllLocalModals() {
    this.closeTitleDeed();
    this.closeDeedPortfolio();
    this.closeBuildManager();
    this.tradeDraft = null;
    const tradeModal = document.getElementById('trade-modal-root');
    if (tradeModal) {
      tradeModal.innerHTML = '';
      tradeModal.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // BẰNG KHOÁN QUYỀN SỞ HỮU ĐẤT (TITLE DEED CARD MODAL - LẬT MẶT TRƯỚC/SAU)
  // --------------------------------------------------------------------------

  openTitleDeed(tileId) {
    this.selectedDeedTileId = tileId;
    this.deedFlippedBack = Boolean(this.state?.properties?.[tileId]?.mortgaged);
    this._renderTitleDeedModal(tileId);
  }

  closeTitleDeed() {
    this.selectedDeedTileId = null;
    this.deedFlippedBack = false;
    const modal = document.getElementById('deed-modal-root');
    if (modal) {
      modal.innerHTML = '';
      modal.classList.add('hidden');
    }
  }

  _renderTitleDeedModal(tileId) {
    const modal = document.getElementById('deed-modal-root');
    if (!modal || !this.state) return;
    const tile = TILES[tileId];
    if (!isOwnableTile(tile)) return;

    const st = this.state;
    const prop = st.properties[tileId];
    const isStation = tile.type === 'station';
    const isUtility = tile.type === 'utility';
    const group = getTileGroup(tile);
    const artPath = getTileImagePath(tileId);
    const owner = prop.ownerId ? st.players[prop.ownerId] : null;
    const mortgageVal = Math.floor(tile.price * 0.5);
    const unmortgageCost = Math.ceil(tile.price * 0.55);
    const isMonopoly = !isStation && !isUtility && owner && group.tiles.every((id) => st.properties[id].ownerId === owner.id);
    const ownedStations = isStation && owner ? STATION_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === owner.id).length : 0;
    const ownedUtilities = isUtility && owner ? UTILITY_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === owner.id).length : 0;

    const curId = st.turnOrder[st.currentTurnIndex];
    const isOwnerTurn =
      owner &&
      this._canActAs(owner.id) &&
      ((curId === owner.id && (st.phase === PHASES.PRE_ROLL || st.phase === PHASES.POST_ROLL_IDLE)) ||
        (st.phase === PHASES.DEBT_RESOLUTION && st.debt?.debtorId === owner.id));

    modal.classList.remove('hidden');
    modal.innerHTML = `
      <div class="deed-paper rounded-2xl max-w-md w-full overflow-hidden card-flip-in">
        <div class="p-3.5 text-white flex justify-between items-start" style="background:${group.color}">
          <div>
            <div class="text-[10px] font-black uppercase tracking-widest opacity-90">BẰNG KHOÁN QUYỀN SỞ HỮU • ${esc(group.name)}</div>
            <div class="text-2xl font-black leading-tight">${esc(tile.name)}</div>
            <div class="text-[11px] opacity-90">Ô số #${tile.id} • Giá gốc ${formatMoney(tile.price)}</div>
          </div>
          <div class="flex items-center gap-1.5">
            <button id="btn-flip-deed" class="px-2.5 py-1 rounded-lg bg-black/25 hover:bg-black/45 text-white text-[11px] font-bold" title="Lật xem mặt sau Thế Chấp">🔄 ${this.deedFlippedBack ? 'Mặt trước' : 'Mặt sau'}</button>
            <button id="btn-close-deed" class="w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 flex items-center justify-center text-white font-bold">✕</button>
          </div>
        </div>

        ${
          this.deedFlippedBack
            ? `<div class="p-6 text-center space-y-4">
                <div class="inline-block deed-stamp-mortgaged text-base">
                  ${prop.mortgaged ? 'ĐÃ THẾ CHẤP NGÂN HÀNG' : 'MẶT SAU THẾ CHẤP'}
                </div>
                <div class="text-sm font-black text-slate-800">${esc(tile.name)}</div>
                <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 text-xs text-slate-700">
                  <div class="flex justify-between"><span>Giá trị cầm cố nhận được (50%):</span><strong class="text-emerald-700">${formatMoney(mortgageVal)}</strong></div>
                  <div class="flex justify-between"><span>Phí chuộc lại Bằng Khoán (55%):</span><strong class="text-rose-700">${formatMoney(unmortgageCost)}</strong></div>
                  <p class="text-[11px] text-slate-500 pt-2 border-t border-amber-200">
                    Khi Bằng Khoán đang bị thế chấp, chủ sở hữu không được thu tiền thuê đất và không thể xây công trình trên cụm vùng này cho đến khi chuộc lại.
                  </p>
                </div>
                ${
                  isOwnerTurn && prop.mortgaged && st.phase !== PHASES.DEBT_RESOLUTION
                    ? `<button id="deed-unmort" class="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs shadow">🔓 Chuộc lại Bằng Khoán (-${formatMoney(unmortgageCost)})</button>`
                    : isOwnerTurn && !prop.mortgaged && prop.houses === 0
                    ? `<button id="deed-mort" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow">🏦 Thế chấp ngay (+${formatMoney(mortgageVal)})</button>`
                    : ''
                }
              </div>`
            : `<div class="p-4 space-y-3 text-xs text-slate-800">
                <div class="flex gap-3 items-center">
                  ${
                    artPath
                      ? `<img src="${artPath}" data-zoom-deed="${tileId}" alt="${esc(tile.name)}" title="Click để xem ảnh lớn toàn màn hình" class="w-24 h-24 rounded-xl object-contain bg-[#f5efe0] border-2 border-amber-300/80 shadow-md shrink-0 cursor-zoom-in hover:scale-105 transition ${prop.mortgaged ? 'grayscale opacity-70' : ''}" onerror="this.style.display='none'" />`
                      : ''
                  }
                  <div class="space-y-1.5 min-w-0">
                    <div class="leading-snug"><strong class="text-slate-900">🏛️ Địa danh:</strong> ${esc(tile.landmark)}</div>
                    <div class="leading-snug"><strong class="text-slate-900">🍜 Đặc sản:</strong> ${esc(tile.specialty)}</div>
                    <div class="flex items-center gap-1.5 pt-0.5">
                      <span class="text-slate-500">Chủ sở hữu:</span>
                      ${
                        owner
                          ? `<span class="inline-flex items-center gap-1 font-black text-slate-900"><span class="w-2.5 h-2.5 rounded-full" style="background:${owner.color}"></span>${esc(owner.name)}</span>`
                          : '<span class="font-bold text-emerald-700">Ngân hàng (Chưa có chủ)</span>'
                      }
                    </div>
                  </div>
                </div>

                <div class="bg-white/80 rounded-xl p-3 border border-amber-200/90 space-y-1 shadow-inner">
                  ${
                    isStation
                      ? STATION_RENTS.map(
                          (r, idx) =>
                            `<div class="flex justify-between ${ownedStations === idx + 1 ? 'text-sky-700 font-black' : ''}"><span>✈️ Sở hữu ${idx + 1} Điểm Đặc Biệt</span><span>${formatMoney(r)}</span></div>`
                        ).join('') +
                        `<div class="border-t border-amber-200 pt-1.5 mt-1.5 flex justify-between text-slate-600">
                          <span>Giá mua: <strong class="text-slate-900">${formatMoney(tile.price)}</strong></span>
                          <span>Thế chấp: <strong class="text-slate-900">${formatMoney(mortgageVal)}</strong></span>
                        </div>`
                      : isUtility
                      ? `<div class="flex justify-between ${ownedUtilities === 1 ? 'text-amber-700 font-black' : ''}"><span>⚡ Sở hữu 1 Nhà Máy</span><span>${UTILITY_MULTIPLIERS[0]} × tổng xúc xắc</span></div>
                         <div class="flex justify-between ${ownedUtilities === 2 ? 'text-emerald-700 font-black' : ''}"><span>⚡💧 Độc quyền cả 2 Nhà Máy</span><span>${UTILITY_MULTIPLIERS[1]} × tổng xúc xắc</span></div>
                         <div class="border-t border-amber-200 pt-1.5 mt-1.5 flex justify-between text-slate-600">
                           <span>Giá mua: <strong class="text-slate-900">${formatMoney(tile.price)}</strong></span>
                           <span>Thế chấp: <strong class="text-slate-900">${formatMoney(mortgageVal)}</strong></span>
                         </div>`
                      : `<div class="flex justify-between ${prop.houses === 0 && !isMonopoly ? 'text-amber-700 font-black' : ''}"><span>Tiền thuê đất trống</span><span>${formatMoney(tile.rent[0])}</span></div>
                         <div class="flex justify-between ${prop.houses === 0 && isMonopoly ? 'text-emerald-700 font-black' : ''}"><span>Đủ bộ vùng màu (Độc quyền x2)</span><span>${formatMoney(tile.rent[0] * 2)}</span></div>
                         <div class="flex justify-between ${prop.houses === 1 ? 'text-amber-700 font-black' : ''}"><span>🏠 1 Chi nhánh</span><span>${formatMoney(tile.rent[1])}</span></div>
                         <div class="flex justify-between ${prop.houses === 2 ? 'text-amber-700 font-black' : ''}"><span>🏠 2 Chi nhánh</span><span>${formatMoney(tile.rent[2])}</span></div>
                         <div class="flex justify-between ${prop.houses === 3 ? 'text-amber-700 font-black' : ''}"><span>🏠 3 Chi nhánh</span><span>${formatMoney(tile.rent[3])}</span></div>
                         <div class="flex justify-between ${prop.houses === 4 ? 'text-amber-700 font-black' : ''}"><span>🏠 4 Chi nhánh</span><span>${formatMoney(tile.rent[4])}</span></div>
                         <div class="flex justify-between ${prop.houses === 5 ? 'text-rose-700 font-black' : ''}"><span>🏨 1 Tổ hợp</span><span>${formatMoney(tile.rent[5])}</span></div>
                         <div class="border-t border-amber-200 pt-1.5 mt-1.5 flex justify-between text-slate-600">
                           <span>Giá xây mỗi cấp: <strong class="text-slate-900">${formatMoney(tile.houseCost)}</strong></span>
                           <span>Thế chấp: <strong class="text-slate-900">${formatMoney(mortgageVal)}</strong></span>
                         </div>`
                  }
                </div>

                ${
                  isOwnerTurn
                    ? `<div class="grid grid-cols-2 gap-2 pt-0.5">
                        ${
                          !isStation && !isUtility && st.phase !== PHASES.DEBT_RESOLUTION && !prop.mortgaged && prop.houses < 5
                            ? `<button id="deed-build" class="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow">🏗️ ${prop.houses === 4 ? 'Nâng cấp Tổ hợp' : 'Xây Chi nhánh'} (${tile.houseCost}t)</button>`
                            : ''
                        }
                        ${
                          prop.houses > 0
                            ? `<button id="deed-sell" class="py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold shadow">🔨 Bán nhà (+${Math.floor(tile.houseCost * 0.5)}t)</button>`
                            : ''
                        }
                        ${
                          !prop.mortgaged && prop.houses === 0
                            ? `<button id="deed-mort" class="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow">🏦 Thế chấp (+${mortgageVal}t)</button>`
                            : ''
                        }
                        ${
                          prop.mortgaged && st.phase !== PHASES.DEBT_RESOLUTION
                            ? `<button id="deed-unmort" class="py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold shadow">🔓 Chuộc đất (-${unmortgageCost}t)</button>`
                            : ''
                        }
                      </div>`
                    : ''
                }
              </div>`
        }
      </div>
    `;

    modal.querySelector('#btn-close-deed')?.addEventListener('click', () => this.closeTitleDeed());
    modal.querySelector('[data-zoom-deed]')?.addEventListener('click', () => this.openImageLightbox(tileId));
    modal.querySelector('#btn-flip-deed')?.addEventListener('click', () => {
      this.deedFlippedBack = !this.deedFlippedBack;
      this._renderTitleDeedModal(tileId);
    });
    modal.querySelector('#deed-build')?.addEventListener('click', () => {
      this.onAction({ type: 'BUILD_HOUSE', asPlayerId: owner.id, payload: { tileId } });
    });
    modal.querySelector('#deed-sell')?.addEventListener('click', () => {
      this.onAction({ type: 'SELL_HOUSE', asPlayerId: owner.id, payload: { tileId } });
    });
    modal.querySelector('#deed-mort')?.addEventListener('click', () => {
      this.onAction({ type: 'MORTGAGE', asPlayerId: owner.id, payload: { tileId } });
    });
    modal.querySelector('#deed-unmort')?.addEventListener('click', () => {
      this.onAction({ type: 'UNMORTGAGE', asPlayerId: owner.id, payload: { tileId } });
    });
  }

  // --------------------------------------------------------------------------
  // SỔ BẰNG KHOÁN (PORTFOLIO VIEWER CHO 34 TỈNH/THÀNH)
  // --------------------------------------------------------------------------

  openDeedPortfolio(filter = 'mine') {
    this.portfolioOpen = true;
    this.portfolioFilter = filter;
    this._renderDeedPortfolio();
  }

  closeDeedPortfolio() {
    this.portfolioOpen = false;
    const modal = document.getElementById('portfolio-modal-root');
    if (modal) {
      modal.innerHTML = '';
      modal.classList.add('hidden');
    }
  }

  _renderDeedPortfolio() {
    const modal = document.getElementById('portfolio-modal-root');
    if (!modal || !this.state) return;

    const st = this.state;
    const myId = this._getControlledPlayerId();
    const provinces = TILES.filter((t) => isOwnableTile(t));

    const filtered = provinces.filter((t) => {
      const prop = st.properties[t.id];
      if (this.portfolioFilter === 'mine') return prop.ownerId === myId;
      if (this.portfolioFilter === 'unowned') return !prop.ownerId;
      return true;
    });

    modal.classList.remove('hidden');
    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div class="p-4 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="text-xs font-black uppercase tracking-wider text-amber-400">📜 SỔ BẰNG KHOÁN 34 TỈNH VIỆT NAM</div>
            <div class="text-xs text-slate-400">Nhấn vào bất kỳ Bằng Khoán nào để xem chi tiết, lật mặt thế chấp hoặc xây công trình</div>
          </div>
          <div class="flex items-center gap-2">
            <button data-pf-tab="mine" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.portfolioFilter === 'mine' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}">Của tôi</button>
            <button data-pf-tab="all" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.portfolioFilter === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}">Tất cả 34 Tỉnh</button>
            <button data-pf-tab="unowned" class="px-3 py-1.5 rounded-lg text-xs font-bold ${this.portfolioFilter === 'unowned' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}">Chưa có chủ</button>
            <button id="btn-close-portfolio" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-bold">✕</button>
          </div>
        </div>

        <div class="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          ${
            filtered.length === 0
              ? `<div class="col-span-full text-center py-12 text-slate-400 text-sm">Chưa có Bằng Khoán nào trong mục này.</div>`
              : filtered
                  .map((t) => {
                    const prop = st.properties[t.id];
                    const group = getTileGroup(t);
                    const owner = prop.ownerId ? st.players[prop.ownerId] : null;
                    const art = getTileImagePath(t.id);
                    const rentLabel =
                      t.type === 'utility'
                        ? owner
                          ? `${UTILITY_MULTIPLIERS[Math.max(1, Math.min(2, UTILITY_GROUP.tiles.filter((id) => st.properties[id]?.ownerId === owner.id).length)) - 1]}×🎲`
                          : '10×🎲'
                        : t.type === 'station'
                        ? formatMoney(owner ? this._calcRentPreview(t.id) : STATION_RENTS[0])
                        : formatMoney(owner ? this._calcRentPreview(t.id) : t.rent[0]);
                    return `
                      <button data-pf-deed="${t.id}" class="deed-paper rounded-xl overflow-hidden text-left hover:scale-[1.02] transition flex flex-col">
                        <div class="px-2.5 py-1.5 text-white flex items-center justify-between" style="background:${group.color}">
                          <span class="font-black text-xs truncate">${esc(t.name)}</span>
                          <span class="text-[10px] font-bold opacity-90">${t.price}t</span>
                        </div>
                        <div class="relative h-24 w-full bg-amber-50 overflow-hidden">
                          ${art ? `<img src="${art}" alt="${esc(t.name)}" class="w-full h-full object-cover ${prop.mortgaged ? 'grayscale opacity-60' : ''}" loading="lazy" onerror="this.style.display='none'" />` : ''}
                          ${prop.mortgaged ? '<div class="absolute inset-0 flex items-center justify-center"><span class="bg-rose-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded">THẾ CHẤP</span></div>' : ''}
                        </div>
                        <div class="p-2 text-[10.5px] space-y-0.5 bg-[#fffdf7]">
                          <div class="flex justify-between font-bold text-slate-700">
                            <span>Thuê hiện tại:</span>
                            <span class="text-emerald-700">${rentLabel}</span>
                          </div>
                          <div class="flex justify-between items-center text-[10px] text-slate-500">
                            <span class="truncate">${owner ? esc(owner.name) : 'Chưa có chủ'}</span>
                            <span>${prop.houses === 5 ? '🏨' : prop.houses > 0 ? `🏠x${prop.houses}` : ''}</span>
                          </div>
                        </div>
                      </button>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    modal.querySelector('#btn-close-portfolio')?.addEventListener('click', () => this.closeDeedPortfolio());
    modal.querySelectorAll('[data-pf-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.portfolioFilter = btn.dataset.pfTab;
        this._renderDeedPortfolio();
      });
    });
    modal.querySelectorAll('[data-pf-deed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.openTitleDeed(Number(btn.dataset.pfDeed));
      });
    });
  }

  // --------------------------------------------------------------------------
  // BẢNG XÂY NHÀ & QUẢN LÝ BẤT ĐỘNG SẢN (BUILD MANAGER MODAL)
  // --------------------------------------------------------------------------

  _getBuildEligibility(playerId, tileId) {
    const st = this.state;
    const p = st.players[playerId];
    const tile = TILES[tileId];
    const prop = st.properties[tileId];
    if (!p || !tile || !prop || prop.ownerId !== playerId) return { ok: false, reason: 'Không sở hữu' };
    if (prop.mortgaged) return { ok: false, reason: 'Tỉnh đang bị thế chấp' };
    if (prop.houses >= 5) return { ok: false, reason: 'Đã đạt cấp tối đa (Tổ hợp)' };

    const rule = st.settings?.buildRule || 'vn_traditional';
    if (rule === 'vn_traditional') {
      if (st.builtThisTurn) return { ok: false, reason: 'Mỗi lượt chỉ xây tối đa 1 cấp' };
      if (p.position !== tileId || st.landedOwnTileId !== tileId) {
        return { ok: false, reason: 'Cần dừng lại ô này (từ lần thứ 2 trở đi) mới được xây' };
      }
    } else if (rule === 'monopoly_strict') {
      const groupTiles = GROUPS[tile.group].tiles;
      const ownedInGroup = groupTiles.filter((id) => st.properties[id].ownerId === playerId).length;
      if (ownedInGroup < groupTiles.length) {
        return { ok: false, reason: `Cần đủ bộ màu (${ownedInGroup}/${groupTiles.length} tỉnh)` };
      }
      if (groupTiles.some((id) => st.properties[id].mortgaged)) {
        return { ok: false, reason: 'Có tỉnh trong vùng đang thế chấp' };
      }
    }

    if (p.money < tile.houseCost) return { ok: false, reason: `Thiếu tiền (cần ${formatMoney(tile.houseCost)})` };

    return { ok: true, reason: '' };
  }

  _countBuildableTiles(playerId) {
    if (!this.state || !playerId) return 0;
    let count = 0;
    for (const [tidStr, prop] of Object.entries(this.state.properties)) {
      if (prop.ownerId === playerId && this._getBuildEligibility(playerId, Number(tidStr)).ok) {
        count++;
      }
    }
    return count;
  }

  openBuildManager() {
    this.buildModalOpen = true;
    this._renderBuildManager();
  }

  closeBuildManager() {
    this.buildModalOpen = false;
    const modal = document.getElementById('build-modal-root');
    if (modal) {
      modal.innerHTML = '';
      modal.classList.add('hidden');
    }
  }

  _renderBuildManager() {
    const modal = document.getElementById('build-modal-root');
    if (!modal || !this.state) return;

    const st = this.state;
    const myId = this._getControlledPlayerId();
    const me = st.players[myId];
    const curId = st.turnOrder[st.currentTurnIndex];
    const isMyTurn =
      me &&
      this._canActAs(myId) &&
      curId === myId &&
      (st.phase === PHASES.PRE_ROLL || st.phase === PHASES.POST_ROLL_IDLE);

    // Nhóm các tỉnh người chơi đang sở hữu theo từng vùng màu
    const ownedGroups = Object.values(GROUPS)
      .map((g) => {
        const myTiles = g.tiles.filter((id) => st.properties[id].ownerId === myId);
        return { group: g, myTiles, isMonopoly: myTiles.length === g.tiles.length };
      })
      .filter((entry) => entry.myTiles.length > 0);

    modal.classList.remove('hidden');
    modal.innerHTML = `
      <div class="bg-slate-900 border border-emerald-500/50 rounded-2xl max-w-3xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        <div class="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div class="text-xs font-black uppercase tracking-wider text-emerald-400">🏗️ XÂY NHÀ & QUẢN LÝ BẤT ĐỘNG SẢN</div>
            <div class="text-xs text-slate-400 mt-0.5">
              ${esc(me?.name || '')} • Tiền mặt: <strong class="text-amber-300">${formatMoney(me?.money || 0)}</strong>
              ${!isMyTurn ? ' • <span class="text-rose-400 font-bold">Chỉ được xây/chuộc trong lượt của bạn</span>' : ''}
            </div>
          </div>
          <button id="btn-close-build" class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-bold">✕</button>
        </div>

        <div class="p-4 overflow-y-auto space-y-4">
          <div class="text-xs bg-slate-800/80 border border-slate-700 rounded-xl p-3 text-slate-300 leading-relaxed">
            <strong class="text-amber-300">Luật Truyền Thống Việt Nam:</strong> Phải đi qua và <strong>dừng lại đúng ô của mình từ lần thứ 2 trở đi</strong>, mỗi lượt chỉ xây tối đa <strong>1 cấp</strong> ngay tại ô vừa dừng chân. Không bắt buộc xây đồng đều — gom đủ bộ màu giúp <strong>nhân đôi (x2) tiền thuê đất trống</strong>.
          </div>

          ${
            ownedGroups.length === 0
              ? `<div class="text-center py-10 text-slate-400 text-sm">Bạn chưa sở hữu tỉnh nào. Hãy tung xúc xắc và mua đất trước nhé!</div>`
              : ownedGroups
                  .map(({ group, myTiles, isMonopoly }) => {
                    return `
                      <div class="bg-slate-800/60 border rounded-2xl overflow-hidden ${isMonopoly ? 'border-emerald-500/60' : 'border-slate-700'}">
                        <div class="px-3.5 py-2 text-white flex items-center justify-between" style="background:${group.color}">
                          <span class="font-black text-xs sm:text-sm">${esc(group.name)}</span>
                          <span class="text-[11px] font-black px-2 py-0.5 rounded-full bg-black/30">
                            ${isMonopoly ? `✅ ĐỘC QUYỀN (${myTiles.length}/${group.tiles.length}) — ĐƯỢC XÂY NHÀ` : `Chưa đủ bộ (${myTiles.length}/${group.tiles.length} tỉnh)`}
                          </span>
                        </div>
                        <div class="p-3 space-y-2">
                          ${myTiles
                            .map((tid) => {
                              const tile = TILES[tid];
                              const prop = st.properties[tid];
                              const art = getTileImagePath(tid);
                              const elig = this._getBuildEligibility(myId, tid);
                              const canBuildNow = isMyTurn && elig.ok;
                              const canSellNow = isMyTurn && prop.houses > 0;
                              const canMortNow = isMyTurn && !prop.mortgaged && prop.houses === 0;
                              const canUnmortNow = isMyTurn && prop.mortgaged;
                              const unmortCost = Math.ceil(tile.price * 0.55);

                              return `
                                <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 bg-slate-900/80 p-2.5 rounded-xl border border-slate-700/80">
                                  <div class="flex items-center gap-2.5 min-w-0">
                                    ${art ? `<img src="${art}" class="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-600" onerror="this.style.display='none'" />` : ''}
                                    <div class="min-w-0">
                                      <div class="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
                                        ${esc(tile.name)}
                                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-bold">
                                          ${prop.mortgaged ? 'THẾ CHẤP' : prop.houses === 5 ? '🏨 1 Tổ hợp' : prop.houses > 0 ? `🏠 ${prop.houses} Chi nhánh` : 'Đất trống'}
                                        </span>
                                      </div>
                                      <div class="text-[11px] text-slate-400">
                                        Tiền thuê: <strong class="text-emerald-400">${formatMoney(this._calcRentPreview(tid))}</strong> • Giá xây: <strong class="text-white">${formatMoney(tile.houseCost)}</strong>
                                      </div>
                                      ${!elig.ok && !prop.mortgaged ? `<div class="text-[10px] text-amber-400/90 mt-0.5">ℹ️ ${esc(elig.reason)}</div>` : ''}
                                    </div>
                                  </div>

                                  <div class="flex flex-wrap gap-1.5 shrink-0">
                                    <button data-bm-build="${tid}" ${!canBuildNow ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg text-[11px] font-black transition ${
                                      canBuildNow ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                    }">🏗️ ${prop.houses === 4 ? 'Lên Tổ hợp' : 'Xây nhà'} (-${tile.houseCost}t)</button>
                                    ${
                                      prop.houses > 0
                                        ? `<button data-bm-sell="${tid}" ${!canSellNow ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                                            canSellNow ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                          }">Bán (+${Math.floor(tile.houseCost * 0.5)}t)</button>`
                                        : ''
                                    }
                                    ${
                                      !prop.mortgaged && prop.houses === 0
                                        ? `<button data-bm-mort="${tid}" ${!canMortNow ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                                            canMortNow ? 'bg-indigo-600 hover:bg-indigo-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                          }">Thế chấp (+${Math.floor(tile.price * 0.5)}t)</button>`
                                        : ''
                                    }
                                    ${
                                      prop.mortgaged
                                        ? `<button data-bm-unmort="${tid}" ${!canUnmortNow ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                                            canUnmortNow ? 'bg-sky-600 hover:bg-sky-500 text-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                          }">Chuộc (-${unmortCost}t)</button>`
                                        : ''
                                    }
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    modal.querySelector('#btn-close-build')?.addEventListener('click', () => this.closeBuildManager());
    modal.querySelectorAll('[data-bm-build]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'BUILD_HOUSE', asPlayerId: myId, payload: { tileId: Number(btn.dataset.bmBuild) } });
      });
    });
    modal.querySelectorAll('[data-bm-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'SELL_HOUSE', asPlayerId: myId, payload: { tileId: Number(btn.dataset.bmSell) } });
      });
    });
    modal.querySelectorAll('[data-bm-mort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'MORTGAGE', asPlayerId: myId, payload: { tileId: Number(btn.dataset.bmMort) } });
      });
    });
    modal.querySelectorAll('[data-bm-unmort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onAction({ type: 'UNMORTGAGE', asPlayerId: myId, payload: { tileId: Number(btn.dataset.bmUnmort) } });
      });
    });
  }

  // --------------------------------------------------------------------------
  // TRADE COMPOSER MODAL
  // --------------------------------------------------------------------------

  openTradeComposer(fromId) {
    const st = this.state;
    const partners = st.turnOrder
      .map((id) => st.players[id])
      .filter((p) => p && !p.bankrupt && p.id !== fromId);
    if (partners.length === 0) return;

    this.tradeDraft = {
      fromId,
      toId: partners[0].id,
      offerCash: 0,
      offerTiles: [],
      offerJailCards: 0,
      requestCash: 0,
      requestTiles: [],
      requestJailCards: 0,
    };
    this._renderTradeComposer();
  }

  closeTradeComposer() {
    this.tradeDraft = null;
    const modal = document.getElementById('trade-modal-root');
    if (modal) {
      modal.innerHTML = '';
      modal.classList.add('hidden');
    }
  }

  _renderTradeComposer() {
    const modal = document.getElementById('trade-modal-root');
    if (!modal || !this.tradeDraft || !this.state) return;

    const st = this.state;
    const d = this.tradeDraft;
    const from = st.players[d.fromId];
    const to = st.players[d.toId];
    const partners = st.turnOrder
      .map((id) => st.players[id])
      .filter((p) => p && !p.bankrupt && p.id !== d.fromId);

    const tradableTiles = (pid) =>
      Object.entries(st.properties)
        .filter(([tid, prop]) => {
          if (prop.ownerId !== pid) return false;
          const tile = TILES[Number(tid)];
          if (tile.type !== 'province') return true;
          return !GROUPS[tile.group].tiles.some((id) => st.properties[id].houses > 0);
        })
        .map(([tid]) => TILES[Number(tid)]);

    const fromTiles = tradableTiles(d.fromId);
    const toTiles = tradableTiles(d.toId);

    modal.classList.remove('hidden');
    modal.innerHTML = `
      <div class="bg-slate-900 border border-indigo-500 rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl">
        <div class="p-4 bg-indigo-700 text-white flex justify-between items-center">
          <div class="font-black text-base">🤝 TẠO ĐỀ NGHỊ GIAO DỊCH</div>
          <button id="btn-close-trade" class="w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 font-bold">✕</button>
        </div>
        <div class="p-4 space-y-3 text-xs text-slate-200">
          <div class="flex items-center gap-2">
            <span class="text-slate-400 font-bold">Chọn đối tác:</span>
            <select id="trade-partner-select" class="flex-1 bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-white font-bold">
              ${partners.map((p) => `<option value="${p.id}" ${p.id === d.toId ? 'selected' : ''}>${esc(p.name)} (${formatMoney(p.money)})</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="bg-slate-800/80 p-3 rounded-xl border border-slate-700 space-y-2">
              <div class="font-black text-emerald-400">${esc(from.name)} ĐƯA RA</div>
              <div>
                <label class="text-slate-400">Tiền mặt (tối đa ${from.money}t)</label>
                <input id="offer-cash" type="number" min="0" max="${from.money}" step="10" value="${d.offerCash}" class="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-white font-bold" />
              </div>
              <div class="max-h-36 overflow-y-auto space-y-1">
                ${
                  fromTiles.length > 0
                    ? fromTiles
                        .map(
                          (t) => `<label class="flex items-center gap-2 p-1 rounded hover:bg-slate-700/50 cursor-pointer">
                            <input type="checkbox" data-offer-tile="${t.id}" ${d.offerTiles.includes(t.id) ? 'checked' : ''} />
                            <span class="w-2.5 h-2.5 rounded-full" style="background:${getTileGroup(t)?.color || '#475569'}"></span>
                            <span>${esc(t.name)}</span>
                          </label>`
                        )
                        .join('')
                    : '<div class="text-slate-500 italic">Không có tỉnh trống để đổi</div>'
                }
              </div>
            </div>

            <div class="bg-slate-800/80 p-3 rounded-xl border border-slate-700 space-y-2">
              <div class="font-black text-sky-400">${esc(to.name)} ĐỔI LẠI</div>
              <div>
                <label class="text-slate-400">Tiền mặt (tối đa ${to.money}t)</label>
                <input id="req-cash" type="number" min="0" max="${to.money}" step="10" value="${d.requestCash}" class="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-600 text-white font-bold" />
              </div>
              <div class="max-h-36 overflow-y-auto space-y-1">
                ${
                  toTiles.length > 0
                    ? toTiles
                        .map(
                          (t) => `<label class="flex items-center gap-2 p-1 rounded hover:bg-slate-700/50 cursor-pointer">
                            <input type="checkbox" data-req-tile="${t.id}" ${d.requestTiles.includes(t.id) ? 'checked' : ''} />
                            <span class="w-2.5 h-2.5 rounded-full" style="background:${getTileGroup(t)?.color || '#475569'}"></span>
                            <span>${esc(t.name)}</span>
                          </label>`
                        )
                        .join('')
                    : '<div class="text-slate-500 italic">Không có tỉnh trống để đổi</div>'
                }
              </div>
            </div>
          </div>

          <button id="btn-submit-trade" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm">Gửi đề nghị giao dịch</button>
        </div>
      </div>
    `;

    modal.querySelector('#btn-close-trade')?.addEventListener('click', () => this.closeTradeComposer());
    modal.querySelector('#trade-partner-select')?.addEventListener('change', (e) => {
      this.tradeDraft.toId = e.target.value;
      this.tradeDraft.requestTiles = [];
      this.tradeDraft.requestCash = 0;
      this._renderTradeComposer();
    });

    modal.querySelector('#btn-submit-trade')?.addEventListener('click', () => {
      const offerCash = Number(modal.querySelector('#offer-cash')?.value || 0);
      const requestCash = Number(modal.querySelector('#req-cash')?.value || 0);
      const offerTiles = [...modal.querySelectorAll('[data-offer-tile]:checked')].map((el) => Number(el.dataset.offerTile));
      const requestTiles = [...modal.querySelectorAll('[data-req-tile]:checked')].map((el) => Number(el.dataset.reqTile));

      this.onAction({
        type: 'PROPOSE_TRADE',
        asPlayerId: d.fromId,
        payload: {
          toId: d.toId,
          offerCash,
          offerTiles,
          offerJailCards: 0,
          requestCash,
          requestTiles,
          requestJailCards: 0,
        },
      });
      this.closeTradeComposer();
    });
  }
}
