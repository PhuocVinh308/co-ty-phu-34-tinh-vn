// ============================================================================
// MAIN BOOTSTRAPPER - LOBBY, URL INVITE, AUDIO HOOKS & GAME LOOP
// ============================================================================

import { PHASES, TOKEN_OPTIONS, formatMoney } from './data.js?v=39';
import { sound } from './audio.js?v=27';
import { P2PNetworkManager } from './network.js?v=43';
import { GameUI } from './ui.js?v=43';

let selectedColorId = TOKEN_OPTIONS[0].id;
let customTokenDataUrl = null;
let lastAudioSeq = 0;
let boardRotZ = 0;
let autoRotate3D = true;

function applyBoardRotZ(deg) {
  boardRotZ = deg;
  const vp = document.getElementById('board-viewport');
  if (vp) vp.style.setProperty('--board-rot-z', `${boardRotZ}deg`);
}

function rotateBoardShortestTo(targetMod360) {
  const curMod = ((boardRotZ % 360) + 360) % 360;
  const tgtMod = ((targetMod360 % 360) + 360) % 360;
  let diff = tgtMod - curMod;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  applyBoardRotZ(boardRotZ + diff);
}

function syncAutoRotate3D(state) {
  const vp = document.getElementById('board-viewport');
  if (!vp || !vp.classList.contains('view-3d') || !autoRotate3D || !state) return;
  let focusId = net.myPlayerId;
  if (net.mode === 'offline') {
    const curId = state.turnOrder?.[state.currentTurnIndex];
    const curP = state.players?.[curId];
    if (curP && !curP.isBot && !curP.bankrupt) focusId = curId;
  }
  const me = state.players?.[focusId];
  if (!me || me.bankrupt) return;
  const pos = me.position ?? 0;
  let targetAngle = 0;
  if (pos >= 11 && pos <= 21) targetAngle = -90;
  else if (pos >= 22 && pos <= 32) targetAngle = -180;
  else if (pos >= 33 && pos <= 43) targetAngle = -270;
  rotateBoardShortestTo(targetAngle);
}

function updateAutoRotBtnUI() {
  const btn = document.getElementById('btn-rot-auto');
  if (!btn) return;
  btn.classList.toggle('bg-emerald-600', autoRotate3D);
  btn.classList.toggle('text-white', autoRotate3D);
  btn.classList.toggle('bg-slate-700', !autoRotate3D);
  btn.classList.toggle('text-slate-300', !autoRotate3D);
}

function showToast(msg, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  const styles = {
    info: 'bg-slate-800 border-slate-600 text-white',
    success: 'bg-emerald-700 border-emerald-400 text-white',
    warn: 'bg-amber-600 border-amber-300 text-slate-950 font-bold',
    error: 'bg-rose-700 border-rose-400 text-white',
  };
  el.className = `px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold shadow-2xl transition-all ${styles[type] || styles.info}`;
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

function playSoundForEvent(state) {
  const ev = state?.lastEvent;
  if (!ev || ev.seq <= lastAudioSeq) return;
  lastAudioSeq = ev.seq;

  switch (ev.type) {
    case 'DICE_ROLLED':
      sound.diceRoll();
      break;
    case 'PROVINCE_BOUGHT':
      sound.buySuccess();
      break;
    case 'HOUSE_BUILT':
      sound.buildHouse();
      break;
    case 'RECEIVE_MONEY':
      sound.receiveMoney();
      break;
    case 'PAY_MONEY':
      sound.payMoney();
      break;
    case 'CARD_DRAWN':
      sound.cardFlip();
      break;
    case 'AUCTION_BID':
      sound.auctionBid();
      break;
    case 'SENT_TO_JAIL':
      sound.jailAlarm();
      break;
    case 'PLAYER_BANKRUPT':
      sound.bankrupt();
      break;
    case 'GAME_OVER':
      sound.winFanfare();
      break;
    case 'PLAYER_LEFT':
      if (ev.payload?.name && ev.payload?.playerId !== net.myPlayerId) {
        showToast(`🚪 ${ev.payload.name} đã rời khỏi phòng!`, 'warn');
      }
      break;
    default:
      break;
  }
}

const ui = new GameUI({
  onAction: (action) => {
    sound.click();
    net.sendAction(action);
  },
});

const net = new P2PNetworkManager({
  onState: (state) => {
    playSoundForEvent(state);
    renderScreenForState(state);
  },
  onStatus: (status) => {
    const badge = document.getElementById('hud-network-status');
    if (badge) {
      badge.textContent = status.label;
      badge.className = `text-[11px] font-bold px-2.5 py-1 rounded-full ${
        status.connected ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
      }`;
    }
    if (status.epoch > 0) {
      showToast(status.label, 'warn');
    }
  },
  onError: (errMsg) => {
    showToast(errMsg, 'error');
  },
  onVoiceChange: ({ active, muted, cam }) => {
    syncVoiceButtons(active, muted, cam);
  },
  onStreamsChange: (media) => {
    renderVideoCallDock(media);
  },
});

function syncVoiceButtons(active, muted, cam) {
  const hudBtn = document.getElementById('btn-toggle-voice');
  const camBtn = document.getElementById('btn-toggle-cam');
  const leaveBtn = document.getElementById('btn-leave-voice');
  const waitBtn = document.getElementById('btn-waiting-voice');
  const waitCamBtn = document.getElementById('btn-waiting-cam');

  const label = !active ? '🎙️ Bật Voice' : muted ? '🔇 Đang tắt Mic' : '🎙️ Mic: BẬT';
  const camLabel = cam ? '📹 Cam: BẬT' : '📹 Video Call';

  if (hudBtn) {
    hudBtn.textContent = label;
    hudBtn.className = `px-2.5 py-1 rounded-lg text-xs font-black shadow transition ${
      !active
        ? 'bg-slate-800 hover:bg-emerald-700 border border-emerald-500/40 text-emerald-300'
        : muted
        ? 'bg-amber-600 hover:bg-amber-500 text-slate-950'
        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
    }`;
  }
  if (camBtn) {
    camBtn.textContent = camLabel;
    camBtn.className = `px-2.5 py-1 rounded-lg text-xs font-black shadow transition ${
      cam
        ? 'bg-sky-600 hover:bg-sky-500 text-white'
        : 'bg-slate-800 hover:bg-sky-700 border border-sky-500/40 text-sky-300'
    }`;
  }
  if (leaveBtn) leaveBtn.classList.toggle('hidden', !active);
  if (waitBtn) waitBtn.textContent = label;
  if (waitCamBtn) waitCamBtn.textContent = camLabel;
}

function renderVideoCallDock({ localStream, camActive, remotes = [] }) {
  const dock = document.getElementById('video-call-dock');
  const grid = document.getElementById('video-call-grid');
  if (!dock || !grid) return;

  const hasLocalVideo = Boolean(localStream && camActive && localStream.getVideoTracks().length > 0);
  const remoteVideos = remotes.filter((r) => r.stream && r.stream.getVideoTracks().length > 0);

  if (!hasLocalVideo && remoteVideos.length === 0) {
    dock.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  dock.classList.remove('hidden');
  grid.innerHTML = '';

  const makeTile = (label, stream, isLocal) => {
    const wrap = document.createElement('div');
    wrap.className = 'relative w-36 h-28 rounded-xl overflow-hidden bg-slate-900 border border-slate-700 shadow-lg';
    const vid = document.createElement('video');
    vid.autoplay = true;
    vid.playsInline = true;
    vid.muted = isLocal;
    vid.srcObject = stream;
    vid.className = `w-full h-full object-cover ${isLocal ? 'scale-x-[-1]' : ''}`;
    vid.play().catch(() => {});

    const badge = document.createElement('div');
    badge.className = 'absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white truncate max-w-[92%]';
    badge.textContent = label;

    wrap.appendChild(vid);
    wrap.appendChild(badge);
    return wrap;
  };

  if (hasLocalVideo) {
    const myName = net.latestState?.players?.[net.myPlayerId]?.name || 'Bạn';
    grid.appendChild(makeTile(`${myName} (Bạn)`, localStream, true));
  }

  for (const r of remoteVideos) {
    const remotePlayer = Object.values(net.latestState?.players || {}).find((p) => p.voicePeerId === r.peerId);
    grid.appendChild(makeTile(remotePlayer?.name || 'Người chơi', r.stream, false));
  }
}

function renderScreenForState(state) {
  const lobbyScreen = document.getElementById('lobby-screen');
  const waitingScreen = document.getElementById('waiting-room-screen');
  const gameScreen = document.getElementById('game-screen');

  if (!state) {
    lobbyScreen.classList.remove('hidden');
    waitingScreen.classList.add('hidden');
    gameScreen.classList.add('hidden');
    return;
  }

  if (state.phase === PHASES.WAITING_LOBBY) {
    lobbyScreen.classList.add('hidden');
    waitingScreen.classList.remove('hidden');
    gameScreen.classList.add('hidden');
    renderWaitingRoom(state);
  } else {
    lobbyScreen.classList.add('hidden');
    waitingScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');

    const hudCode = document.getElementById('hud-room-code');
    if (hudCode) {
      hudCode.textContent = state.mode === 'online' ? `PHÒNG: ${state.roomCode} (E${state.hostEpoch})` : 'OFFLINE LOCAL';
    }
    const hudCopyBtn = document.getElementById('btn-hud-copy-link');
    if (hudCopyBtn) {
      hudCopyBtn.classList.toggle('hidden', state.mode !== 'online');
    }
    const hudVoiceBtn = document.getElementById('btn-toggle-voice');
    if (hudVoiceBtn) {
      hudVoiceBtn.classList.toggle('hidden', state.mode !== 'online');
    }
    const hudCamBtn = document.getElementById('btn-toggle-cam');
    if (hudCamBtn) {
      hudCamBtn.classList.toggle('hidden', state.mode !== 'online');
    }

    ui.render(state, {
      myPlayerId: net.myPlayerId,
      isHost: net.isHost,
      mode: net.mode,
      onStepHop: (stepIdx) => sound.stepHop(stepIdx),
    });
    syncAutoRotate3D(state);
  }
}

function readLobbySettings() {
  const auctionVal = Number(document.getElementById('cfg-auction')?.value ?? 10);
  return {
    startingMoney: Number(document.getElementById('cfg-starting-money')?.value || 500),
    goSalary: Number(document.getElementById('cfg-go-salary')?.value || 200),
    bailCost: Number(document.getElementById('cfg-bail-cost')?.value || 100),
    buildRule: document.getElementById('cfg-build-rule')?.value || 'vn_traditional',
    rentMultiplier: Number(document.getElementById('cfg-rent-mult')?.value || 1),
    enableAuction: auctionVal > 0,
    auctionTimerSec: auctionVal > 0 ? auctionVal : 10,
  };
}

function renderWaitingRoom(state) {
  const codeEl = document.getElementById('waiting-room-code');
  if (codeEl) codeEl.textContent = state.roomCode;

  const s = state.settings || {};
  const ruleNames = {
    vn_traditional: 'Truyền thống VN',
    free_fast: 'Tự do (Nhanh)',
    monopoly_strict: 'Quốc tế (Đủ bộ màu)',
  };
  const summaryEl = document.getElementById('waiting-settings-summary');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="font-black text-amber-400 uppercase tracking-wider text-[10.5px] mb-1.5">⚙️ Cấu hình phòng hiện tại</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
        <div>💰 Vốn: <strong class="text-amber-300">${formatMoney(s.startingMoney || 500)}</strong></div>
        <div>🏁 Xuất phát: <strong class="text-emerald-300">+${formatMoney(s.goSalary || 200)}</strong></div>
        <div>💸 Thuê: <strong class="text-white">${s.rentMultiplier || 1}x</strong></div>
        <div>🏗️ Xây nhà: <strong class="text-white">${ruleNames[s.buildRule] || 'Truyền thống VN'}</strong></div>
        <div>🔒 Bảo lãnh: <strong class="text-white">${formatMoney(s.bailCost ?? 100)}</strong></div>
        <div>🔨 Đấu giá: <strong class="text-white">${s.enableAuction === false ? 'Tắt' : `Bật (${s.auctionTimerSec || 10}s)`}</strong></div>
      </div>
    `;
  }

  const listEl = document.getElementById('waiting-players-list');
  if (listEl) {
    listEl.innerHTML = state.turnOrder
      .map((pid) => {
        const p = state.players[pid];
        if (!p) return '';
        const canRemoveBot = p.isBot && (net.isHost || state.mode === 'offline');
        return `
          <div class="flex items-center justify-between p-3 rounded-xl bg-slate-800/90 border border-slate-700">
            <div class="flex items-center gap-3">
              ${
                p.tokenImage
                  ? `<img src="${p.tokenImage}" alt="${p.name}" class="w-10 h-10 rounded-full object-cover border-2 bg-white shadow" style="border-color:${p.color}" />`
                  : `<span class="w-9 h-9 rounded-full flex items-center justify-center text-white font-black shadow" style="background:${p.color}">${p.icon}</span>`
              }
              <div>
                <div class="font-bold text-white text-sm flex items-center gap-1.5">
                  ${p.name}
                  ${pid === state.hostId ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 font-black">HOST</span>' : ''}
                  ${p.isBot ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-300 font-black">BOT AI</span>' : ''}
                </div>
                <div class="text-xs text-slate-400">Vốn khởi điểm: ${formatMoney(state.settings?.startingMoney || 500)}</div>
              </div>
            </div>
            ${
              canRemoveBot
                ? `<button data-remove-bot="${pid}" class="px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold">Xóa</button>`
                : '<span class="text-xs font-bold text-emerald-400">Sẵn sàng</span>'
            }
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-remove-bot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        net.sendAction({ type: 'REMOVE_BOT', payload: { botId: btn.dataset.removeBot } });
      });
    });
  }

  const hostControls = document.getElementById('waiting-host-controls');
  const guestNotice = document.getElementById('waiting-guest-notice');
  const isController = net.isHost || state.mode === 'offline';
  if (hostControls) hostControls.classList.toggle('hidden', !isController);
  if (guestNotice) guestNotice.classList.toggle('hidden', isController);

  const inviteWrap = document.getElementById('waiting-invite-wrap');
  if (inviteWrap) inviteWrap.classList.toggle('hidden', state.mode !== 'online');
}

function getInviteUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set('room', net.roomCode || '');
  return url.toString();
}

function copyInviteLink() {
  const link = getInviteUrl();
  if (navigator.clipboard) {
    navigator.clipboard.writeText(link).then(
      () => showToast(`Đã sao chép link mời phòng ${net.roomCode}!`, 'success'),
      () => showToast(`Mã phòng của bạn: ${net.roomCode}`, 'info')
    );
  } else {
    showToast(`Mã phòng của bạn: ${net.roomCode}`, 'info');
  }
}

function initLobbyUI() {
  // Color picker
  const picker = document.getElementById('color-picker');
  if (picker) {
    const renderColors = () => {
      picker.innerHTML = TOKEN_OPTIONS.map(
        (t) => `
          <button type="button" data-color-id="${t.id}" class="flex flex-col items-center gap-1 p-1.5 rounded-xl border transition ${
            selectedColorId === t.id
              ? 'border-amber-400 bg-amber-500/20 scale-105 shadow-lg'
              : 'border-slate-700 bg-slate-800/70 hover:border-slate-500'
          }">
            <img src="${t.image}" alt="${t.name}" class="w-12 h-12 rounded-full object-cover border-2 bg-white shadow" style="border-color:${t.color}" onerror="this.style.display='none'" />
            <span class="text-[9.5px] font-bold text-slate-200 leading-tight text-center">${t.name}</span>
          </button>
        `
      ).join('');
      picker.querySelectorAll('[data-color-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.click();
          selectedColorId = btn.dataset.colorId;
          renderColors();
        });
      });
    };
    renderColors();
  }

  // Kiểm tra URL ?room=XXXXX
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  const joinInput = document.getElementById('input-room-code');
  if (urlRoom && joinInput) {
    joinInput.value = urlRoom.toUpperCase().slice(0, 5);
    showToast(`Đã điền sẵn mã phòng mời: ${joinInput.value}. Nhập tên rồi bấm Vào phòng!`, 'info');
  }

  const getPlayerName = () => {
    const raw = document.getElementById('input-player-name')?.value?.trim();
    return raw || 'Tỷ Phú Việt';
  };

  // Tạo phòng WebRTC
  document.getElementById('btn-create-room')?.addEventListener('click', async () => {
    sound.click();
    const btn = document.getElementById('btn-create-room');
    btn.disabled = true;
    btn.textContent = 'Đang tạo phòng WebRTC...';
    const ok = await net.createOnlineRoom({
      name: getPlayerName(),
      colorId: selectedColorId,
      customTokenImage: customTokenDataUrl,
    });
    btn.disabled = false;
    btn.textContent = '🌐 Tạo phòng WebRTC';
    if (ok) {
      net.sendAction({ type: 'UPDATE_SETTINGS', payload: readLobbySettings() });
      showToast(`Tạo phòng ${net.roomCode} thành công!`, 'success');
    }
  });

  // Vào phòng WebRTC
  document.getElementById('btn-join-room')?.addEventListener('click', async () => {
    sound.click();
    const code = document.getElementById('input-room-code')?.value?.trim().toUpperCase();
    if (!code) {
      showToast('Vui lòng nhập mã phòng 5 ký tự.', 'warn');
      return;
    }
    const btn = document.getElementById('btn-join-room');
    btn.disabled = true;
    btn.textContent = 'Đang kết nối...';
    await net.joinOnlineRoom({
      roomCode: code,
      name: getPlayerName(),
      colorId: selectedColorId,
      customTokenImage: customTokenDataUrl,
    });
    btn.disabled = false;
    btn.textContent = '🔗 Vào phòng';
  });

  // Chơi thử Offline (Pass & Play / Bot)
  document.getElementById('btn-offline-play')?.addEventListener('click', () => {
    sound.click();
    const humansCount = Number(document.getElementById('offline-humans')?.value || 1);
    const botsCount = Number(document.getElementById('offline-bots')?.value || 2);
    const mainName = getPlayerName();

    const humanPlayers = [];
    for (let i = 0; i < humansCount; i++) {
      const col = i === 0 ? selectedColorId : TOKEN_OPTIONS[(i + 1) % TOKEN_OPTIONS.length].id;
      humanPlayers.push({
        id: `local_p_${i + 1}`,
        name: i === 0 ? mainName : `Người chơi ${i + 1}`,
        colorId: col,
        customTokenImage: i === 0 ? customTokenDataUrl : null,
      });
    }
    if (humanPlayers.length + botsCount < 2) {
      showToast('Cần ít nhất 2 người chơi (Người + Bot).', 'warn');
      return;
    }

    net.startOfflineRoom({ humanPlayers, botCount: botsCount, settings: readLobbySettings() });
    // Bắt đầu ngay vào bàn cờ để trải nghiệm tức thì!
    net.sendAction({ type: 'START_GAME' });
    showToast('Đã khởi tạo ván Offline!', 'success');
  });

  // Waiting room buttons
  document.getElementById('btn-copy-invite')?.addEventListener('click', () => {
    sound.click();
    copyInviteLink();
  });
  document.getElementById('btn-hud-copy-link')?.addEventListener('click', () => {
    sound.click();
    copyInviteLink();
  });
  document.getElementById('btn-add-bot')?.addEventListener('click', () => {
    sound.click();
    net.sendAction({ type: 'ADD_BOT' });
  });
  document.getElementById('btn-start-game')?.addEventListener('click', () => {
    sound.click();
    net.sendAction({ type: 'START_GAME' });
  });
  document.getElementById('btn-leave-waiting')?.addEventListener('click', () => {
    sound.click();
    net.disconnect();
    renderScreenForState(null);
  });
  document.getElementById('btn-leave-game')?.addEventListener('click', () => {
    sound.click();
    net.disconnect();
    renderScreenForState(null);
  });

  // Mute toggle
  document.getElementById('btn-toggle-sound')?.addEventListener('click', (e) => {
    const muted = sound.toggleMute();
    e.currentTarget.textContent = muted ? '🔇 Tắt âm' : '🔊 Âm thanh';
  });

  // WebRTC Voice Chat controls
  const handleToggleVoice = async () => {
    sound.click();
    const res = await net.toggleVoiceMic();
    if (res.active && !res.muted) {
      showToast('Đã bật Voice Chat! Cả phòng có thể nghe thấy bạn 🎙️', 'success');
    } else if (res.active && res.muted) {
      showToast('Đã tạm tắt micro (Mute).', 'info');
    }
  };
  const handleToggleCam = async () => {
    sound.click();
    const res = await net.toggleVideoCam();
    if (res.cam) {
      showToast('Đã bật Video Call Real-Time! 📹', 'success');
    } else if (res.active) {
      showToast('Đã tạm tắt Camera (vẫn giữ Voice).', 'info');
    }
  };
  document.getElementById('btn-toggle-voice')?.addEventListener('click', handleToggleVoice);
  document.getElementById('btn-waiting-voice')?.addEventListener('click', handleToggleVoice);
  document.getElementById('btn-toggle-cam')?.addEventListener('click', handleToggleCam);
  document.getElementById('btn-waiting-cam')?.addEventListener('click', handleToggleCam);
  document.getElementById('btn-leave-voice')?.addEventListener('click', () => {
    sound.click();
    net.leaveVoiceChat();
    showToast('Đã ngắt cuộc gọi.', 'info');
  });

  document.getElementById('btn-minimize-call')?.addEventListener('click', (e) => {
    const grid = document.getElementById('video-call-grid');
    if (!grid) return;
    const collapsed = grid.classList.toggle('hidden');
    e.currentTarget.textContent = collapsed ? 'Mở rộng' : 'Thu gọn';
  });

  // Mở Sổ Bằng Khoán (Portfolio)
  document.getElementById('btn-open-deeds')?.addEventListener('click', () => {
    sound.click();
    ui.openDeedPortfolio();
  });

  // Mở Bảng Xây Nhà & Quản Lý Đất
  document.getElementById('btn-open-build')?.addEventListener('click', () => {
    sound.click();
    ui.openBuildManager();
  });

  // Chat phòng trực tiếp (P2P + Offline)
  const sendChatText = (rawText) => {
    const text = String(rawText || '').trim();
    if (!text) return;
    sound.click();
    const st = net.latestState;
    const asPlayerId =
      net.mode === 'offline' && st
        ? st.turnOrder.find((id) => !st.players[id]?.isBot) || net.myPlayerId
        : net.myPlayerId;
    net.sendAction({ type: 'SEND_CHAT', asPlayerId, payload: { text } });
  };

  document.getElementById('chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    if (!input) return;
    sendChatText(input.value);
    input.value = '';
  });

  document.querySelectorAll('[data-quick-chat]').forEach((btn) => {
    btn.addEventListener('click', () => sendChatText(btn.dataset.quickChat));
  });

  // Thanh biểu cảm nhanh (Emote Speech Bubbles đồng bộ P2P)
  document.querySelectorAll('#emote-bar [data-emote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      const text = btn.dataset.emote;
      const st = net.latestState;
      const asPlayerId =
        net.mode === 'offline' && st
          ? st.turnOrder.find((id) => !st.players[id]?.isBot) || net.myPlayerId
          : net.myPlayerId;
      net.sendAction({ type: 'SEND_EMOTE', asPlayerId, payload: { text } });
    });
  });

  // Bật/Tắt Toàn màn hình (Fullscreen API)
  const fsBtn = document.getElementById('btn-toggle-fullscreen');
  const syncFsLabel = () => {
    if (!fsBtn) return;
    const isFs = Boolean(document.fullscreenElement);
    fsBtn.textContent = isFs ? '🗗 Thoát Full' : '⛶ Toàn màn hình';
  };
  fsBtn?.addEventListener('click', () => {
    sound.click();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        showToast('Trình duyệt không hỗ trợ chế độ toàn màn hình tự động (bạn có thể nhấn F11).', 'warn');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', syncFsLabel);

  // Bật/Tắt Góc nhìn bàn cờ 2.5D Isometric + Xoay 3D cá nhân
  document.getElementById('btn-toggle-3d')?.addEventListener('click', (e) => {
    sound.click();
    const vp = document.getElementById('board-viewport');
    const rotCtrl = document.getElementById('controls-3d-rotate');
    if (!vp) return;
    const is3d = vp.classList.toggle('view-3d');
    e.currentTarget.textContent = is3d ? '📐 Góc nhìn 2D' : '📐 Góc nhìn 3D';
    e.currentTarget.classList.toggle('bg-amber-500', is3d);
    e.currentTarget.classList.toggle('text-slate-950', is3d);
    e.currentTarget.classList.toggle('bg-indigo-600', !is3d);
    e.currentTarget.classList.toggle('text-white', !is3d);
    if (rotCtrl) {
      rotCtrl.classList.toggle('hidden', !is3d);
      rotCtrl.classList.toggle('flex', is3d);
    }
    if (is3d) {
      syncAutoRotate3D(net.state);
    } else {
      applyBoardRotZ(0);
    }
  });

  document.getElementById('btn-rot-left')?.addEventListener('click', () => {
    sound.click();
    autoRotate3D = false;
    updateAutoRotBtnUI();
    applyBoardRotZ(boardRotZ - 90);
  });

  document.getElementById('btn-rot-right')?.addEventListener('click', () => {
    sound.click();
    autoRotate3D = false;
    updateAutoRotBtnUI();
    applyBoardRotZ(boardRotZ + 90);
  });

  document.getElementById('btn-rot-reset')?.addEventListener('click', () => {
    sound.click();
    autoRotate3D = false;
    updateAutoRotBtnUI();
    rotateBoardShortestTo(0);
  });

  document.getElementById('btn-rot-auto')?.addEventListener('click', () => {
    sound.click();
    autoRotate3D = !autoRotate3D;
    updateAutoRotBtnUI();
    if (autoRotate3D) {
      syncAutoRotate3D(net.state);
      showToast('🎯 Đã bật tự xoay bàn cờ 3D theo vị trí quân của bạn!', 'success');
    } else {
      showToast('✋ Đã chuyển sang xoay 3D thủ công (dùng nút ⟲ ⟳ hoặc kéo chuột phải).', 'info');
    }
  });

  // Cho phép giữ chuột phải (hoặc kéo vùng trống quanh bàn cờ) để xoay bàn 3D tự do theo góc cá nhân
  const vpEl = document.getElementById('board-viewport');
  if (vpEl) {
    let dragging = false;
    let startX = 0;
    let startRot = 0;
    vpEl.addEventListener('contextmenu', (e) => {
      if (vpEl.classList.contains('view-3d')) e.preventDefault();
    });
    vpEl.addEventListener('pointerdown', (e) => {
      if (!vpEl.classList.contains('view-3d')) return;
      const isRightBtn = e.button === 2;
      const isOutsideTile = e.target === vpEl;
      if (!isRightBtn && !isOutsideTile) return;
      dragging = true;
      startX = e.clientX;
      startRot = boardRotZ;
      autoRotate3D = false;
      updateAutoRotBtnUI();
      vpEl.classList.add('dragging-3d');
      vpEl.setPointerCapture?.(e.pointerId);
    });
    vpEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      applyBoardRotZ(startRot + dx * 0.45);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      vpEl.classList.remove('dragging-3d');
    };
    vpEl.addEventListener('pointerup', endDrag);
    vpEl.addEventListener('pointercancel', endDrag);
  }

  // Báo rời phòng ngay lập tức nếu người chơi đóng tab / tải lại trang
  window.addEventListener('beforeunload', () => {
    net.notifyLeaving();
  });

  // Hiển thị ping định kỳ cho Guest
  setInterval(() => {
    const pingEl = document.getElementById('hud-ping');
    if (!pingEl) return;
    if (net.mode === 'online' && !net.isHost && net.getPingMs() !== null) {
      pingEl.textContent = `${net.getPingMs()}ms`;
      pingEl.classList.remove('hidden');
    } else {
      pingEl.classList.add('hidden');
    }
  }, 2000);
}

function initCustomCharacterCreator() {
  const modal = document.getElementById('custom-char-modal');
  const canvas = document.getElementById('custom-char-canvas');
  if (!modal || !canvas) return;
  const ctx = canvas.getContext('2d');

  const EMOJIS = ['😎', '🤠', '🦁', '🐯', '🐼', '🦊', '🐸', '🐱', '🐶', '🤖', '👽', '🥷', '🧙', '🚀'];
  const HATS = [
    { id: '', label: 'Không' },
    { id: '👑', label: '👑 Vương miện' },
    { id: '🎩', label: '🎩 Mũ ảo thuật' },
    { id: '🎓', label: '🎓 Cử nhân' },
    { id: '🎀', label: '🎀 Nơ' },
    { id: '⚡', label: '⚡ Sét' },
    { id: '🔥', label: '🔥 Lửa' },
  ];

  let draftColorId = selectedColorId;
  let draftEmoji = '😎';
  let draftHat = '👑';
  let uploadedImg = null;

  const drawPreview = () => {
    const token = TOKEN_OPTIONS.find((t) => t.id === draftColorId) || TOKEN_OPTIONS[0];
    ctx.clearRect(0, 0, 160, 160);

    // 1. Bóng mềm dưới chân đế 3D
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(80, 140, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Chân đế tròn 3D bóng theo màu quân cờ
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(80, 134, 50, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = token.color;
    ctx.beginPath();
    ctx.ellipse(80, 127, 50, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Viền sáng trên mặt đế
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(80, 126, 46, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. Thân nhân vật (Ảnh upload cắt tròn trong huy hiệu HOẶC Emoji 3D)
    if (uploadedImg) {
      const cx = 80, cy = 74, r = 46;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.fillStyle = token.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const scale = Math.max((r * 2) / uploadedImg.width, (r * 2) / uploadedImg.height);
      const dw = uploadedImg.width * scale;
      const dh = uploadedImg.height * scale;
      ctx.drawImage(uploadedImg, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.save();
      ctx.font = '74px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(draftEmoji, 80, 86);
      if (draftHat) {
        ctx.font = '38px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.fillText(draftHat, 80, 32);
      }
      ctx.restore();
    }
  };

  const renderSelectors = () => {
    const baseWrap = document.getElementById('custom-base-colors');
    if (baseWrap) {
      baseWrap.innerHTML = TOKEN_OPTIONS.map(
        (t) => `<button type="button" data-cb="${t.id}" class="w-8 h-8 rounded-full border-2 transition ${
          draftColorId === t.id ? 'border-white scale-115 ring-2 ring-amber-400' : 'border-slate-700 opacity-75'
        }" style="background:${t.color}" title="${t.name}"></button>`
      ).join('');
      baseWrap.querySelectorAll('[data-cb]').forEach((b) => {
        b.addEventListener('click', () => {
          draftColorId = b.dataset.cb;
          renderSelectors();
          drawPreview();
        });
      });
    }

    const emojiWrap = document.getElementById('custom-emoji-grid');
    if (emojiWrap) {
      emojiWrap.innerHTML = EMOJIS.map(
        (em) => `<button type="button" data-ce="${em}" class="h-9 rounded-lg text-lg flex items-center justify-center border transition ${
          draftEmoji === em ? 'bg-fuchsia-600/40 border-fuchsia-400 scale-105' : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
        }">${em}</button>`
      ).join('');
      emojiWrap.querySelectorAll('[data-ce]').forEach((b) => {
        b.addEventListener('click', () => {
          draftEmoji = b.dataset.ce;
          uploadedImg = null;
          document.getElementById('btn-reset-upload')?.classList.add('hidden');
          renderSelectors();
          drawPreview();
        });
      });
    }

    const hatWrap = document.getElementById('custom-hat-grid');
    if (hatWrap) {
      hatWrap.innerHTML = HATS.map(
        (h) => `<button type="button" data-ch="${h.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
          draftHat === h.id ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-800 text-slate-300 border-slate-700'
        }">${h.label}</button>`
      ).join('');
      hatWrap.querySelectorAll('[data-ch]').forEach((b) => {
        b.addEventListener('click', () => {
          draftHat = b.dataset.ch;
          renderSelectors();
          drawPreview();
        });
      });
    }
  };

  document.getElementById('custom-char-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        uploadedImg = img;
        document.getElementById('btn-reset-upload')?.classList.remove('hidden');
        drawPreview();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('btn-reset-upload')?.addEventListener('click', () => {
    uploadedImg = null;
    document.getElementById('custom-char-file').value = '';
    document.getElementById('btn-reset-upload')?.classList.add('hidden');
    drawPreview();
  });

  document.getElementById('btn-open-custom-char')?.addEventListener('click', () => {
    sound.click();
    draftColorId = selectedColorId;
    modal.classList.remove('hidden');
    renderSelectors();
    drawPreview();
  });

  document.getElementById('btn-close-custom-char')?.addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  document.getElementById('btn-save-custom-char')?.addEventListener('click', () => {
    sound.click();
    // Xuất gọn 128x128 PNG/WebP nhẹ (<25KB) để đồng bộ nhanh qua WebRTC P2P
    const out = document.createElement('canvas');
    out.width = 128;
    out.height = 128;
    out.getContext('2d').drawImage(canvas, 0, 0, 128, 128);
    customTokenDataUrl = out.toDataURL('image/webp', 0.85);
    selectedColorId = draftColorId;

    const banner = document.getElementById('custom-char-active-banner');
    const thumb = document.getElementById('custom-char-thumb');
    if (thumb) thumb.src = customTokenDataUrl;
    if (banner) banner.classList.remove('hidden');

    modal.classList.add('hidden');
    showToast('Đã lưu Nhân Vật Custom! Cả phòng sẽ thấy quân cờ này ✨', 'success');
  });

  document.getElementById('btn-clear-custom-char')?.addEventListener('click', () => {
    customTokenDataUrl = null;
    document.getElementById('custom-char-active-banner')?.classList.add('hidden');
    showToast('Đã quay về quân cờ 3D mặc định.', 'info');
  });
}

initLobbyUI();
initCustomCharacterCreator();

// ============================================================================
// CONSOLE HELPER: BUFF(amount) | BUFF(amount, playerNumber)
// - BUFF(100)    -> cộng 100 cho bản thân (hoặc người đang tới lượt ở chế độ Offline)
// - BUFF(100, 1) -> cộng 100 cho người chơi số 1 (theo thứ tự danh sách 1, 2, 3...)
// ============================================================================
function consoleBuff(amount, playerNumber) {
  const st = net.latestState;
  if (!st) {
    console.warn('[BUFF] Chưa vào ván game.');
    return;
  }
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt === 0) {
    console.warn('[BUFF] Cách dùng: BUFF(100) hoặc BUFF(100, 1)');
    return;
  }

  const order = st.turnOrder?.length ? st.turnOrder : Object.keys(st.players || {});
  let asPlayerId = net.myPlayerId;
  if (net.mode === 'offline' && playerNumber === undefined) {
    const curId = st.turnOrder?.[st.currentTurnIndex];
    if (curId && st.players?.[curId]) asPlayerId = curId;
  }

  const payload = { amount: amt };
  if (playerNumber !== undefined && playerNumber !== null) {
    const idx = Math.floor(Number(playerNumber)) - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= order.length) {
      console.warn(`[BUFF] Không có người chơi số ${playerNumber}. Danh sách hiện tại:`, order.map((id, i) => `${i + 1}: ${st.players[id]?.name}`));
      return;
    }
    payload.playerIndex = Number(playerNumber);
  }

  const targetId = payload.playerIndex ? order[Math.floor(payload.playerIndex) - 1] : asPlayerId;
  const target = st.players?.[targetId];

  net.sendAction({ type: 'BUFF_MONEY', asPlayerId, payload });
  console.log(`[BUFF] ${amt > 0 ? '+' : ''}${amt} cho ${target?.name || targetId} (${formatMoney((target?.money || 0) + amt)})`);
}

window.BUFF = consoleBuff;
window.buff = consoleBuff;
