// ============================================================================
// MAIN BOOTSTRAPPER - LOBBY, URL INVITE, AUDIO HOOKS & GAME LOOP
// ============================================================================

import { PHASES, TOKEN_OPTIONS, formatMoney } from './data.js?v=20';
import { sound } from './audio.js?v=27';
import { P2PNetworkManager } from './network.js?v=33';
import { GameUI } from './ui.js?v=33';

let selectedColorId = TOKEN_OPTIONS[0].id;
let lastAudioSeq = 0;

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
    const ok = await net.createOnlineRoom({ name: getPlayerName(), colorId: selectedColorId });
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
    await net.joinOnlineRoom({ roomCode: code, name: getPlayerName(), colorId: selectedColorId });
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

  // Bật/Tắt Góc nhìn bàn cờ 2.5D Isometric
  document.getElementById('btn-toggle-3d')?.addEventListener('click', (e) => {
    sound.click();
    const vp = document.getElementById('board-viewport');
    if (!vp) return;
    const is3d = vp.classList.toggle('view-3d');
    e.currentTarget.textContent = is3d ? '📐 Góc nhìn 2D' : '📐 Góc nhìn 3D';
    e.currentTarget.classList.toggle('bg-amber-500', is3d);
    e.currentTarget.classList.toggle('text-slate-950', is3d);
    e.currentTarget.classList.toggle('bg-indigo-600', !is3d);
    e.currentTarget.classList.toggle('text-white', !is3d);
  });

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

initLobbyUI();
