import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/stadium.css';
import './styles/analytics.css';
import './styles/scene3d.css';
import './styles/map.css';

import {
  fetchAnalytics,
  fetchBlockSeats,
  fetchStadiumDetail,
  fetchStadiums,
  fetchTickets,
  purchaseTicket,
  resetDemoData,
} from './api/client.js';
import {
  applyClubTheme,
  clearMyTicketCodes,
  escapeHtml,
  getState,
  rememberMyTicketCode,
  renderClubLogo,
  saveAuthUser,
  setState,
  subscribe,
} from './state/store.js';

import { DEMO_CREDENTIALS, renderLoginGate } from './components/LoginGate.js';
import { renderNavbar } from './components/Navbar.js';
import {
  bindClubCards3DTilt,
  ensureMatchdayCountdownTicker,
  renderMatchdayTickerBar,
  updateMatchdayTickerPreview,
} from './components/MatchdayTickerBar.js';
import {
  renderClubSelectorStep,
  renderMatchSelectorStep,
} from './components/ClubMatchSelector.js';
import { bindStadiumMapTooltip, renderStadiumMap2D } from './components/StadiumMap2D.js';
import { renderSeatSelector } from './components/SeatSelector.js';
import { renderTicketCheckout } from './components/TicketCheckout.js';
import {
  hydratePassoligQrCode,
  renderDigitalPassoligCard,
} from './components/DigitalPassoligCard.js';
import { hydrateTicketListQrCodes, renderMyTicketsView } from './components/MyTicketsView.js';
import { renderAnalyticsDashboard } from './components/AnalyticsDashboard.js';
import { StadiumScene } from './three/StadiumScene.js';
import { StadiumLeafletMap } from './map/StadiumLeafletMap.js';
import { applyClubBackground, initAssetManifest } from './utils/assetLoader.js';
import { soundEngine } from './utils/soundEngine.js';

const appRoot = document.getElementById('app');
let activeStadiumScene = null;
let activeStandaloneMap = null;

function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span style="font-weight:800; color:${type === 'error' ? '#f87171' : '#4ade80'};">
      ${type === 'error' ? '!' : '✓'}
    </span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
    setTimeout(() => toast.remove(), 220);
  }, 3600);
}

function launch3DScene(context, initialMode = 'gta') {
  if (activeStadiumScene) {
    activeStadiumScene.dispose();
    activeStadiumScene = null;
  }

  setState({ launch3DPickerContext: null, inspectTicket: null });
  document.body.style.overflow = 'hidden';
  activeStadiumScene = new StadiumScene(
    { ...context, initialMode },
    {
      onExit: () => {
        activeStadiumScene = null;
        document.body.style.overflow = '';
      },
    }
  );
}

async function open3DForTicket(ticket, directMode = null) {
  if (!ticket) return;
  try {
    let detail = getState().stadiumDetail;
    if (!detail || detail.stadium?.code !== ticket.stadium_code) {
      detail = await fetchStadiumDetail(ticket.stadium_code);
    }

    const blocks = detail.blocks || [];
    const targetBlock =
      blocks.find((b) => b.id === ticket.block_id || b.code === ticket.block_code) || {
        id: ticket.block_id,
        code: ticket.block_code,
        name: ticket.block_name,
        tribune_name: ticket.tribune_name,
        gate_name: ticket.gate_name,
        tier: ticket.tier,
        category: ticket.category,
        angle_deg: ticket.angle_deg,
        elevation_m: ticket.elevation_m,
        distance_m: ticket.distance_m,
      };

    const ctx = {
      stadium: detail.stadium,
      match: {
        home_team: ticket.home_team,
        away_team: ticket.away_team,
        league: ticket.league,
        match_date: ticket.match_date,
      },
      blocks,
      targetBlock,
      seat: {
        row_label: ticket.row_label,
        seat_number: ticket.seat_number,
      },
      ticketCode: ticket.ticket_code,
    };

    applyClubTheme(ticket.stadium_code);

    if (directMode === 'gta' || directMode === 'aerial') {
      launch3DScene(ctx, directMode);
    } else {
      setState({
        inspectTicket: null,
        launch3DPickerContext: ctx,
      });
    }
  } catch (err) {
    showToast(err.message || '3D stadyum verileri yüklenemedi.', 'error');
  }
}

function open3DForCurrentSelection(directMode = null) {
  const state = getState();
  const detail = state.stadiumDetail;
  if (!detail?.stadium) {
    showToast('3D stadyumu açmak için önce bir kulüp seçiniz.', 'error');
    return;
  }

  const targetBlock = state.selectedBlock || detail.blocks?.[0];
  if (!targetBlock) return;

  const match = state.selectedMatch || detail.matches?.[0] || null;
  const seat = state.selectedSeat || { row_label: 'A', seat_number: 5 };

  const ctx = {
    stadium: detail.stadium,
    match,
    blocks: detail.blocks || [],
    targetBlock,
    seat,
    ticketCode: null,
  };

  if (directMode === 'gta' || directMode === 'aerial') {
    launch3DScene(ctx, directMode);
  } else {
    setState({
      inspectTicket: null,
      launch3DPickerContext: ctx,
    });
  }
}

function openStadiumLocationMap() {
  const state = getState();
  const detail = state.stadiumDetail;
  if (!detail?.stadium) {
    showToast('Konum haritasını açmak için önce bir kulüp seçiniz.', 'error');
    return;
  }

  if (activeStandaloneMap) {
    activeStandaloneMap.dispose();
    activeStandaloneMap = null;
  }

  const targetBlock = state.selectedBlock || detail.blocks?.[0] || null;
  activeStandaloneMap = new StadiumLeafletMap({
    stadium: detail.stadium,
    blocks: detail.blocks || [],
    targetBlock,
    playerPosition: { x: 0, z: 108 },
    playerHeadingRad: Math.PI,
    mode: 'exterior',
    onClose: () => {
      activeStandaloneMap = null;
    },
  });
}

function renderStepper(state) {
  const canGoStep2 = Boolean(state.selectedClubCode && state.stadiumDetail);
  const canGoStep3 = Boolean(canGoStep2 && state.selectedMatch) || Boolean(state.purchasedTicket);

  const steps = [
    {
      num: 1,
      label: '1. Adım',
      title: 'Kulüp Seçimi',
      enabled: true,
      done: state.step > 1,
    },
    {
      num: 2,
      label: '2. Adım',
      title: 'Maç Seçimi',
      enabled: canGoStep2,
      done: state.step > 2,
    },
    {
      num: 3,
      label: '3. Adım',
      title: 'Tribün, Koltuk & Bilet',
      enabled: canGoStep3,
      done: Boolean(state.purchasedTicket),
    },
  ];

  return `
    <div class="stepper" role="tablist" aria-label="Bilet Satın Alma Adımları">
      ${steps
        .map(
          (s) => `
        <button
          type="button"
          class="step-item ${state.step === s.num ? 'active' : ''} ${s.done ? 'done' : ''} ${
            s.enabled ? 'clickable' : ''
          }"
          data-action="goto-step"
          data-step="${s.num}"
          ${s.enabled ? '' : 'disabled'}
        >
          <div class="step-num">${s.done && state.step !== s.num ? '✓' : s.num}</div>
          <div>
            <div class="step-label">${s.label}</div>
            <div class="step-title">${s.title}</div>
          </div>
        </button>
      `
        )
        .join('')}
    </div>
  `;
}

function renderBuyTab(state) {
  const activeStadium = state.stadiumDetail?.stadium;

  const heroHtml = `
    <div class="section-hero">
      <div>
        <div class="hero-eyebrow">
          ${
            activeStadium && state.step > 1
              ? `${renderClubLogo(activeStadium.code, activeStadium.club_name, 'xs')}<span>${escapeHtml(
                  activeStadium.club_name
                )} • ${escapeHtml(activeStadium.name)}</span>`
              : 'PassoStad 3D • İnteraktif Stadyum Biletleme'
          }
        </div>
        <h1 class="hero-title">
          ${
            state.step === 1
              ? 'Takımını Seç, Stadyum Atmosferine Gir'
              : state.step === 2
              ? `${escapeHtml(activeStadium?.club_name || '')} Yaklaşan Karşılaşmaları`
              : state.purchasedTicket
              ? 'Dijital Passolig Maç Biletiniz Hazır'
              : `${escapeHtml(state.selectedMatch?.home_team || '')} vs ${escapeHtml(
                  state.selectedMatch?.away_team || ''
                )}`
          }
        </h1>
        <p class="hero-desc">
          ${
            state.step === 1
              ? 'Dört büyük kulüpten birini seçerek o takımın gerçek stadyumuna geçin ve maç biletinizi 3D görüş eşliğinde ayırtın.'
              : state.step === 2
              ? 'İzlemek istediğiniz karşılaşmayı seçip tribün krokisine ve koltuk önizlemesine geçin.'
              : state.purchasedTicket
              ? 'QR kodlu dijital Passolig biletiniz oluşturuldu. Doğrudan 3D stadyuma girip kapınızdan koltuğunuza yürüyebilirsiniz.'
              : 'Tribün bloğunuzu ve koltuğunuzu seçin; dilerseniz 3D yürüyüş veya kuş bakışı ile görüş açınızı hemen inceleyin.'
          }
        </p>
      </div>
    </div>
  `;

  let stepContent = '';
  if (state.step === 1) {
    stepContent = renderClubSelectorStep(state);
  } else if (state.step === 2) {
    stepContent = renderMatchSelectorStep(state);
  } else if (state.purchasedTicket) {
    stepContent = renderTicketCheckout(state);
  } else {
    stepContent = `
      <div class="stadium-workspace">
        ${renderStadiumMap2D(state)}
        ${renderSeatSelector(state)}
      </div>
    `;
  }

  return `
    ${heroHtml}
    ${renderStepper(state)}
    ${stepContent}
  `;
}

function renderInspectTicketModal(ticket) {
  if (!ticket) return '';
  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop" role="dialog" aria-modal="true" aria-label="Dijital Passolig Kartı">
      <div class="modal-card" style="max-width:860px;">
        <div class="panel-header" style="margin-bottom:16px;">
          <div>
            <h2 class="panel-title">Dijital Passolig Maç Bileti</h2>
            <p class="panel-subtitle">Bilet Kodu: ${escapeHtml(ticket.ticket_code)}</p>
          </div>
          <button type="button" class="btn btn-secondary" data-action="close-modals" style="padding:8px 12px;">
            ✕ Kapat
          </button>
        </div>
        ${renderDigitalPassoligCard(ticket, { showNewTicketBtn: false })}
      </div>
    </div>
  `;
}

function render3DModePickerModal(ctx) {
  if (!ctx) return '';
  const { stadium, targetBlock, seat } = ctx;
  const seatLabel = seat ? `Sıra ${seat.row_label} • Koltuk #${seat.seat_number}` : '';
  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop" role="dialog" aria-modal="true" aria-label="3D Stadyum Deneyim Modu">
      <div class="modal-card" style="max-width:680px;">
        <div class="panel-header" style="margin-bottom:8px;">
          <div style="display:flex; align-items:center; gap:12px;">
            ${renderClubLogo(stadium.code, stadium.club_name, 'sm')}
            <div>
              <h2 class="panel-title">3D Stadyum Deneyimini Seçin</h2>
              <p class="panel-subtitle">
                ${escapeHtml(stadium.name)} • Blok ${escapeHtml(targetBlock.code)} (${escapeHtml(
    targetBlock.tribune_name
  )} ${escapeHtml(targetBlock.tier)})${seatLabel ? ` • ${escapeHtml(seatLabel)}` : ''}
              </p>
            </div>
          </div>
          <button type="button" class="btn btn-secondary" data-action="close-modals" style="padding:7px 12px;">
            ✕
          </button>
        </div>

        <div class="mode-picker-grid">
          <button type="button" class="mode-picker-card" data-action="launch-3d-mode" data-mode="gta">
            <span class="mode-picker-tag">GTA MODU • WASD + MİNİMAP</span>
            <div class="mode-picker-title">Dışarıdan Yürüyerek Git (GTA Modu)</div>
            <p class="mode-picker-desc">
              Lego taraftar karakterinle dış meydandan başla, biletindeki <strong>${escapeHtml(
                targetBlock.gate_name
              )}</strong> turnikesinden Passolig okutup koltuğuna yürü.
            </p>
          </button>

          <button type="button" class="mode-picker-card" data-action="launch-3d-mode" data-mode="aerial">
            <span class="mode-picker-tag">GSAP SCROLLTRIGGER • 4 AŞAMA</span>
            <div class="mode-picker-title">Kuş Bakışından Koltuğa Yaklaş (GSAP)</div>
            <p class="mode-picker-desc">
              Stadyum kuş bakışından tribüne, bloğa ve insan gözü koltuk görüşüne fare kaydırma veya 6 saniyelik otomatik oynatmayla sinematik süzül.
            </p>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderApp(state) {
  if (!state.authUser) {
    appRoot.innerHTML = renderLoginGate(state);
    return;
  }

  let mainView = '';
  if (state.activeTab === 'buy') {
    mainView = renderBuyTab(state);
  } else if (state.activeTab === 'tickets') {
    mainView = renderMyTicketsView(state);
  } else {
    mainView = renderAnalyticsDashboard(state);
  }

  appRoot.innerHTML = `
    <div class="app-shell">
      ${renderNavbar(state)}
      ${renderMatchdayTickerBar(state)}
      <main class="main-content">
        ${mainView}
      </main>
      <footer class="footer">
        <span>© 2026 PassoStad 3D • İnteraktif Stadyum Biletleme ve 3D Koltuk Görüş Platformu</span>
        <span>Galatasaray • Fenerbahçe • Beşiktaş • Trabzonspor</span>
      </footer>
    </div>
    ${state.inspectTicket ? renderInspectTicketModal(state.inspectTicket) : ''}
    ${state.launch3DPickerContext ? render3DModePickerModal(state.launch3DPickerContext) : ''}
  `;

  ensureMatchdayCountdownTicker();

  if (state.activeTab === 'buy' && state.step === 1 && state.stadiums.length) {
    bindClubCards3DTilt(appRoot, {
      onHoverClub: (code) => {
        applyClubBackground(code);
        updateMatchdayTickerPreview(code, getState().stadiums);
      },
      onLeaveGrid: () => {
        const cur = getState();
        applyClubBackground(cur.selectedClubCode || null);
        updateMatchdayTickerPreview(cur.selectedClubCode || null, cur.stadiums);
      },
    });
  }

  if (state.activeTab === 'buy' && state.step === 3 && !state.purchasedTicket && state.stadiumDetail?.blocks) {
    bindStadiumMapTooltip(appRoot, state.stadiumDetail.blocks);
  }

  if (state.activeTab === 'buy' && state.step === 3 && state.purchasedTicket) {
    hydratePassoligQrCode(appRoot, state.purchasedTicket);
  }
  if (state.inspectTicket) {
    hydratePassoligQrCode(appRoot, state.inspectTicket);
  }
  if (state.activeTab === 'tickets' && state.tickets?.length) {
    hydrateTicketListQrCodes(appRoot, state.tickets);
  }
}

// === Veri Yükleme Aksiyonları ===
async function loadStadiums() {
  setState({ loadingStadiums: true });
  try {
    const data = await fetchStadiums();
    setState({ stadiums: data.stadiums || [], loadingStadiums: false });
  } catch (err) {
    setState({ loadingStadiums: false });
    showToast(err.message || 'Stadyumlar yüklenemedi.', 'error');
  }
}

async function selectClub(code) {
  applyClubTheme(code);
  setState({
    selectedClubCode: code,
    step: 2,
    loadingStadiumDetail: true,
    selectedMatch: null,
    selectedBlock: null,
    seats: [],
    selectedSeat: null,
    purchasedTicket: null,
    purchaseError: null,
  });

  try {
    const detail = await fetchStadiumDetail(code);
    setState({
      stadiumDetail: detail,
      loadingStadiumDetail: false,
    });
  } catch (err) {
    setState({ loadingStadiumDetail: false });
    showToast(err.message || 'Stadyum detayları alınamadı.', 'error');
  }
}

async function selectBlock(blockId) {
  const state = getState();
  const block = state.stadiumDetail?.blocks?.find((b) => String(b.id) === String(blockId));
  if (!block) return;

  setState({
    selectedBlock: block,
    loadingSeats: true,
    selectedSeat: null,
    purchaseError: null,
  });

  try {
    const data = await fetchBlockSeats(block.id);
    setState({
      selectedBlock: data.block,
      seats: data.seats || [],
      loadingSeats: false,
    });
  } catch (err) {
    setState({ loadingSeats: false });
    showToast(err.message || 'Blok koltukları yüklenemedi.', 'error');
  }
}

async function loadTicketsList() {
  const state = getState();
  setState({ loadingTickets: true });
  try {
    const data = await fetchTickets({
      stadium: state.ticketFilterStadium,
      search: state.ticketSearch,
      limit: 60,
    });
    setState({ tickets: data.tickets || [], loadingTickets: false });
  } catch (err) {
    setState({ loadingTickets: false });
    showToast(err.message || 'Bilet listesi alınamadı.', 'error');
  }
}

async function loadAnalyticsData() {
  setState({ loadingAnalytics: true });
  try {
    const data = await fetchAnalytics();
    setState({ analytics: data, loadingAnalytics: false });
  } catch (err) {
    setState({ loadingAnalytics: false });
    showToast(err.message || 'Analitik verileri yüklenemedi.', 'error');
  }
}

function findTicketByCode(ticketCode) {
  const state = getState();
  if (state.purchasedTicket?.ticket_code === ticketCode) return state.purchasedTicket;
  if (state.inspectTicket?.ticket_code === ticketCode) return state.inspectTicket;
  return state.tickets.find((t) => t.ticket_code === ticketCode) || null;
}

// === Merkezi Olay Delegasyonu ===
appRoot.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.getAttribute('data-action');
  const state = getState();

  if (action === 'autofill-login') {
    const userInp = appRoot.querySelector('#login-username');
    const passInp = appRoot.querySelector('#login-password');
    if (userInp) userInp.value = DEMO_CREDENTIALS.username;
    if (passInp) passInp.value = DEMO_CREDENTIALS.password;
    const submitBtn = appRoot.querySelector('.login-submit-btn');
    if (submitBtn) submitBtn.focus();
    return;
  }

  if (action === 'logout') {
    if (activeStadiumScene) {
      activeStadiumScene.dispose();
      activeStadiumScene = null;
      document.body.style.overflow = '';
    }
    if (activeStandaloneMap) {
      activeStandaloneMap.dispose();
      activeStandaloneMap = null;
    }
    saveAuthUser(null);
    applyClubTheme(null);
    setState({
      authUser: null,
      loginError: null,
      activeTab: 'buy',
      step: 1,
      selectedClubCode: null,
      stadiumDetail: null,
      selectedMatch: null,
      selectedBlock: null,
      selectedSeat: null,
      purchasedTicket: null,
      inspectTicket: null,
      launch3DPickerContext: null,
    });
    showToast('Oturum kapatıldı.');
    return;
  }

  if (action === 'go-home') {
    applyClubTheme(null);
    setState({
      activeTab: 'buy',
      step: 1,
      selectedClubCode: null,
      stadiumDetail: null,
      selectedMatch: null,
      selectedBlock: null,
      selectedSeat: null,
      purchasedTicket: null,
      inspectTicket: null,
      launch3DPickerContext: null,
    });
    return;
  }

  if (action === 'switch-tab') {
    const tab = target.getAttribute('data-tab');
    setState({ activeTab: tab, inspectTicket: null });
    if (tab === 'tickets') {
      await loadTicketsList();
    } else if (tab === 'analytics') {
      await loadAnalyticsData();
    }
    return;
  }

  if (action === 'select-club') {
    const code = target.getAttribute('data-code');
    await selectClub(code);
    return;
  }

  if (action === 'select-match') {
    const matchId = Number(target.getAttribute('data-match-id'));
    const match = state.stadiumDetail?.matches?.find((m) => m.id === matchId);
    if (!match) return;
    setState({
      selectedMatch: match,
      step: 3,
      selectedBlock: null,
      seats: [],
      selectedSeat: null,
      purchasedTicket: null,
      purchaseError: null,
    });
    const firstBlock = state.stadiumDetail?.blocks?.[0];
    if (firstBlock) {
      await selectBlock(firstBlock.id);
    }
    return;
  }

  if (action === 'goto-step') {
    const stepNum = Number(target.getAttribute('data-step'));
    if (stepNum === 1) {
      applyClubTheme(null);
      setState({ step: 1, selectedClubCode: null, stadiumDetail: null, purchasedTicket: null });
    } else if (stepNum === 2 || stepNum === 3) {
      setState({ step: stepNum, purchaseError: null });
    }
    return;
  }

  if (action === 'back-to-step1') {
    applyClubTheme(null);
    setState({ step: 1, selectedClubCode: null, stadiumDetail: null, purchasedTicket: null });
    return;
  }

  if (action === 'back-to-step2') {
    setState({ step: 2, purchaseError: null, purchasedTicket: null });
    return;
  }

  if (action === 'select-block') {
    const blockId = target.getAttribute('data-block-id');
    await selectBlock(blockId);
    return;
  }

  if (action === 'select-seat') {
    const seatId = Number(target.getAttribute('data-seat-id'));
    const seat = state.seats.find((s) => s.id === seatId);
    if (!seat || seat.status === 'sold') return;
    setState({
      selectedSeat: state.selectedSeat?.id === seat.id ? null : seat,
      purchaseError: null,
    });
    return;
  }

  if (action === 'proceed-to-checkout') {
    if (!state.selectedSeat) return;
    setState({ step: 3, purchasedTicket: null, purchaseError: null });
    return;
  }

  if (action === 'start-new-purchase') {
    applyClubTheme(null);
    setState({
      activeTab: 'buy',
      step: 1,
      selectedClubCode: null,
      stadiumDetail: null,
      selectedMatch: null,
      selectedBlock: null,
      seats: [],
      selectedSeat: null,
      purchasedTicket: null,
      purchaseError: null,
    });
    await loadStadiums();
    return;
  }

  if (action === 'open-3d-ticket') {
    const code = target.getAttribute('data-ticket-code');
    const ticket = findTicketByCode(code);
    await open3DForTicket(ticket, null);
    return;
  }

  if (action === 'open-3d-ticket-mode') {
    const code = target.getAttribute('data-ticket-code');
    const mode = target.getAttribute('data-mode') || 'gta';
    const ticket = findTicketByCode(code);
    await open3DForTicket(ticket, mode);
    return;
  }

  if (action === 'open-3d-preview') {
    open3DForCurrentSelection(null);
    return;
  }

  if (action === 'open-3d-direct') {
    const mode = target.getAttribute('data-mode') || 'gta';
    open3DForCurrentSelection(mode);
    return;
  }

  if (action === 'open-stadium-map') {
    openStadiumLocationMap();
    return;
  }

  if (action === 'launch-3d-mode') {
    const mode = target.getAttribute('data-mode') || 'gta';
    if (state.launch3DPickerContext) {
      launch3DScene(state.launch3DPickerContext, mode);
    }
    return;
  }

  if (action === 'inspect-ticket') {
    const code = target.getAttribute('data-ticket-code');
    const ticket = findTicketByCode(code);
    if (ticket) {
      applyClubTheme(ticket.stadium_code);
      setState({ inspectTicket: ticket, launch3DPickerContext: null });
    }
    return;
  }

  if (action === 'close-modals') {
    setState({ inspectTicket: null, launch3DPickerContext: null });
    return;
  }

  if (action === 'close-modal-backdrop' && event.target === target) {
    setState({ inspectTicket: null, launch3DPickerContext: null });
    return;
  }

  if (action === 'filter-tickets-stadium') {
    const code = target.getAttribute('data-code');
    setState({ ticketFilterStadium: code });
    await loadTicketsList();
    return;
  }

  if (action === 'refresh-analytics') {
    await loadAnalyticsData();
    showToast('Analitik verileri güncellendi.');
    return;
  }

  if (action === 'reset-demo') {
    const confirmed = window.confirm(
      'Tüm demo bilet ve koltuk verileri başlangıç durumuna sıfırlanacaktır. Onaylıyor musunuz?'
    );
    if (!confirmed) return;

    try {
      await resetDemoData();
      clearMyTicketCodes();
      setState({
        selectedMatch: null,
        selectedBlock: null,
        seats: [],
        selectedSeat: null,
        purchasedTicket: null,
      });
      await Promise.all([loadStadiums(), loadAnalyticsData(), loadTicketsList()]);
      showToast('Demo verileri başarıyla başlangıç durumuna sıfırlandı.');
    } catch (err) {
      showToast(err.message || 'Demo verileri sıfırlanamadı.', 'error');
    }
    return;
  }
});

appRoot.addEventListener('keydown', async (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    const blockEl = event.target.closest('[data-action="select-block"]');
    if (blockEl) {
      event.preventDefault();
      await selectBlock(blockEl.getAttribute('data-block-id'));
    }
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !activeStadiumScene) {
    const state = getState();
    if (state.inspectTicket || state.launch3DPickerContext) {
      setState({ inspectTicket: null, launch3DPickerContext: null });
    }
  }
});

appRoot.addEventListener('submit', async (event) => {
  if (event.target.id === 'login-gate-form') {
    event.preventDefault();
    const formData = new FormData(event.target);
    const username = String(formData.get('username') || '').trim().toLowerCase();
    const password = String(formData.get('password') || '').trim();

    if (username === DEMO_CREDENTIALS.username && password === DEMO_CREDENTIALS.password) {
      const user = {
        username: DEMO_CREDENTIALS.username,
        fullName: DEMO_CREDENTIALS.fullName,
      };
      saveAuthUser(user);
      setState({ authUser: user, loginError: null });
      soundEngine.playTicketConfirmed();
      showToast(`Hoş geldiniz, ${user.fullName}!`);
    } else {
      setState({
        loginError: 'Kullanıcı adı veya şifre hatalı. Demo bilgilerle otomatik doldurabilirsiniz.',
      });
    }
    return;
  }

  if (event.target.id === 'tickets-search-form') {
    event.preventDefault();
    const formData = new FormData(event.target);
    setState({ ticketSearch: String(formData.get('search') || '').trim() });
    await loadTicketsList();
    return;
  }

  if (event.target.id === 'ticket-purchase-form') {
    event.preventDefault();
    const state = getState();
    if (!state.selectedMatch || !state.selectedSeat) return;

    const formData = new FormData(event.target);
    const buyerName = String(formData.get('buyer_name') || '').trim();
    const buyerPassoligNo = String(formData.get('buyer_passolig_no') || '').trim();

    if (buyerName.length < 3) {
      setState({
        purchaseError: 'Lütfen en az 3 karakter uzunluğunda geçerli bir Ad Soyad giriniz.',
      });
      return;
    }

    if (!/^[0-9]{11}$/.test(buyerPassoligNo) && !/^[A-Za-z0-9-]{6,20}$/.test(buyerPassoligNo)) {
      setState({
        purchaseError: 'Lütfen 11 haneli T.C. Kimlik No veya geçerli bir Passolig Kart No giriniz.',
      });
      return;
    }

    setState({ purchasing: true, purchaseError: null });

    try {
      const response = await purchaseTicket({
        match_id: state.selectedMatch.id,
        seat_id: state.selectedSeat.id,
        buyer_name: buyerName,
        buyer_passolig_no: buyerPassoligNo,
      });

      const createdTicket = response.ticket;
      rememberMyTicketCode(createdTicket.ticket_code);

      setState({
        purchasing: false,
        purchasedTicket: createdTicket,
        selectedSeat: null,
      });

      soundEngine.playTicketConfirmed();
      showToast(`Biletiniz oluşturuldu: ${createdTicket.ticket_code}`);

      loadStadiums();
      if (state.selectedClubCode) {
        fetchStadiumDetail(state.selectedClubCode)
          .then((detail) => setState({ stadiumDetail: detail }))
          .catch(() => {});
      }
    } catch (err) {
      setState({
        purchasing: false,
        purchaseError: err.message || 'Bilet satın alınırken bir hata oluştu.',
      });
      showToast(err.message || 'Bilet satın alma başarısız.', 'error');

      if (err.status === 409 && state.selectedBlock) {
        await selectBlock(state.selectedBlock.id);
      }
    }
  }
});

subscribe(renderApp);
renderApp(getState());
initAssetManifest().then(() => {
  applyClubBackground(getState().selectedClubCode);
  renderApp(getState());
});
loadStadiums();
