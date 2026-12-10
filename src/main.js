import { STATIONS, LINEAR_STEPS, POWER_PLANTS, RAC_TRAINER, QUICK_EXTRAS, PRIZE_GOAL } from './data.js';
import { sound } from './audio.js';
import { LabControls } from './controls.js';
import { LabWorld } from './world.js';
import { ModalManager } from './minigames.js';

const ICON_SOUND_ON = `
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
`;

const ICON_SOUND_OFF = `
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="22" y1="9" x2="16" y2="15" />
    <line x1="16" y1="9" x2="22" y2="15" />
  </svg>
`;

const webglContainer = document.getElementById('webgl-container');
const startScreen = document.getElementById('start-screen');
const btnEnterLab = document.getElementById('btn-enter-lab');
const loadingWrap = document.getElementById('loading-status-wrap');
const loadingText = document.getElementById('loading-status-text');
const loadingPct = document.getElementById('loading-pct');
const loadingFill = document.getElementById('loading-fill');

const hudLayer = document.getElementById('hud-layer');
const linearStepper = document.getElementById('linear-stepper');
const stepDotPrize = document.getElementById('step-dot-prize');
const hudTimerText = document.getElementById('hud-timer-text');
const missionBanner = document.getElementById('mission-banner');
const missionKicker = document.getElementById('mission-kicker');
const missionInstruction = document.getElementById('mission-instruction');
const btnAutoWalk = document.getElementById('btn-auto-walk');
const btnToggleExhibits = document.getElementById('btn-toggle-exhibits');
const exhibitsBar = document.getElementById('exhibits-bar');
const btnToggleExplore = document.getElementById('btn-toggle-explore');
const quickJumpBar = document.getElementById('quick-jump-bar');

const joystickZone = document.getElementById('joystick-zone');
const joystickThumb = document.getElementById('joystick-thumb');
const btnInteract = document.getElementById('btn-interact');
const interactLabel = document.getElementById('interact-label');
const toastBanner = document.getElementById('toast-banner');

const btnIdCard = document.getElementById('btn-id-card');
const btnMute = document.getElementById('btn-mute');
const btnResetTour = document.getElementById('btn-reset-tour');

const world = new LabWorld(webglContainer);

function makePrizeCode() {
  return `UPHSD-ME-${Math.floor(100 + Math.random() * 899)}`;
}

let assetsReady = false;
let isStarted = false;
let isWorldPaused = false;
let completedStations = new Set();
let currentLinearIdx = 0;
let freeExploreUnlocked = false;
let timerSeconds = 0;
let timerFrozen = false;
let favoriteTrack = 'robotics';
let latheAccuracy = 0;
let visitorName = '';
let prizeCode = makePrizeCode();
let currentTarget = null;
let toastTimer = null;

// Spawn cleanly in ME Lab looking straight at Engine/Robot/Turbine & Boiler vista
const SPAWN_POS = { x: -1.6, y: 1.65, z: 3.4 };

btnEnterLab.disabled = true;
btnEnterLab.textContent = 'Loading 3D workshop...';

world.loadAssets((pct, file) => {
  loadingPct.textContent = `${pct}%`;
  loadingFill.style.width = `${pct}%`;
  loadingText.textContent = pct >= 100 ? 'Workshop ready.' : `Loading ${file}...`;
  if (pct >= 100 && !assetsReady) {
    assetsReady = true;
    btnEnterLab.disabled = false;
    btnEnterLab.textContent = 'Start Challenge';
    setTimeout(() => loadingWrap.classList.add('hidden'), 500);
  }
});

function formatTime(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(Math.floor(secs % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function showToast(msg) {
  toastBanner.textContent = msg;
  toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 3200);
}

function getLinearCompletedCount() {
  return LINEAR_STEPS.filter((s) => completedStations.has(s.id)).length;
}

function syncLinearProgress() {
  const nextIncomplete = LINEAR_STEPS.findIndex((s) => !completedStations.has(s.id));
  currentLinearIdx = nextIncomplete === -1 ? LINEAR_STEPS.length : nextIncomplete;

  const activeStep = LINEAR_STEPS[currentLinearIdx];
  if (activeStep) {
    world.setActiveMissionStep(activeStep.id);
    missionKicker.textContent = `STEP ${activeStep.stepNum} OF ${PRIZE_GOAL}`;
    missionInstruction.textContent = activeStep.prompt;
    btnAutoWalk.textContent = 'Go There';
  } else {
    world.setActiveMissionStep(null);
    missionKicker.textContent = 'ALL 4 STEPS COMPLETE';
    missionInstruction.textContent = 'Tap Claim Prize to open your booth completion screen.';
    btnAutoWalk.textContent = 'Claim Prize';
  }

  linearStepper.querySelectorAll('.step-dot[data-step]').forEach((dot) => {
    const idx = Number(dot.dataset.step);
    const stId = LINEAR_STEPS[idx].id;
    dot.classList.toggle('done', completedStations.has(stId));
    dot.classList.toggle('active', idx === currentLinearIdx);
  });

  const won = getLinearCompletedCount() >= PRIZE_GOAL;
  stepDotPrize.classList.toggle('unlocked', won);
  if (won) {
    btnToggleExplore.classList.remove('hidden');
  }

  quickJumpBar.querySelectorAll('.jump-pill').forEach((pill) => {
    pill.classList.toggle('completed', completedStations.has(pill.dataset.jumpId));
  });
}

function handleInteract(target) {
  if (!target) return;
  if (target.type === 'station') {
    if (target.id === 'centerpiece') modals.openCenterpiece();
    else if (target.id === 'thermo') modals.openThermo();
    else if (target.id === 'lathe') modals.openLathe();
    else if (target.id === 'gears') modals.openGears();
    else if (target.id === 'cnc') modals.openCnc();
    else if (target.id === 'tools_caliper') modals.openCaliper();
    else if (target.id === 'bender') modals.openBender();
  } else if (target.type === 'powerplant') {
    modals.openPowerPlant(target.id);
  } else if (target.type === 'hvac') {
    modals.openRacTrainer();
  } else if (target.type === 'myth') {
    modals.openMythBusters(target.id);
  } else if (target.type === 'poster') {
    modals.openPoster(target.id);
  } else if (target.type === 'npc') {
    modals.openNpc(target.id);
  } else if (target.type === 'barricade') {
    modals.openBarricade();
  }
}

function resetForNextStudent() {
  modals.close();
  completedStations.clear();
  currentLinearIdx = 0;
  freeExploreUnlocked = false;
  timerSeconds = 0;
  timerFrozen = false;
  latheAccuracy = 0;
  visitorName = '';
  favoriteTrack = 'robotics';
  prizeCode = makePrizeCode();
  quickJumpBar.classList.add('hidden');
  exhibitsBar.classList.add('hidden');
  btnToggleExplore.classList.add('hidden');
  missionBanner.classList.remove('hidden');
  world.resetStationMarkers();
  controls.reset(SPAWN_POS, 0, -0.04);
  isStarted = false;
  controls.setEnabled(false);
  hudLayer.classList.add('hidden');
  startScreen.classList.remove('hidden');
  syncLinearProgress();
  sound.playClick();
}

const controls = new LabControls({
  canvasContainer: webglContainer,
  joystickZone,
  joystickThumb,
  onTapScene: (clientX, clientY) => {
    if (modals.isOpen()) return;
    const picked = world.pickAtScreenPoint(clientX, clientY);
    if (picked) handleInteract(picked);
  },
  onInteractKey: () => {
    if (modals.isOpen()) return;
    if (currentTarget) handleInteract(currentTarget);
  }
});

const modals = new ModalManager({
  backdrop: document.getElementById('modal-backdrop'),
  titleEl: document.getElementById('modal-title'),
  badgeEl: document.getElementById('modal-badge'),
  bodyEl: document.getElementById('modal-body'),
  closeBtn: document.getElementById('btn-modal-close'),
  world,
  onPauseWorld: (paused) => {
    isWorldPaused = paused;
    controls.setEnabled(isStarted && !paused && !modals.isOpen());
  },
  onStationComplete: (stationId, meta = {}) => {
    completedStations.add(stationId);
    world.markStationCompleted(stationId);
    if (meta.favoriteTrack) favoriteTrack = meta.favoriteTrack;
    if (meta.latheAccuracy) latheAccuracy = Math.max(latheAccuracy, meta.latheAccuracy);

    if (getLinearCompletedCount() >= PRIZE_GOAL && !timerFrozen) {
      timerFrozen = true;
      sound.playCompleteFanfare();
    }
    syncLinearProgress();
  },
  onAdvanceLinear: () => {
    if (getLinearCompletedCount() >= PRIZE_GOAL) {
      controls.setEnabled(false);
      modals.openPrizeWin();
      return;
    }
    const nextStep = LINEAR_STEPS[currentLinearIdx];
    if (nextStep) {
      controls.glideTo(nextStep.jumpPos, nextStep.jumpYaw, nextStep.jumpPitch, 0.75);
      showToast(`Moving to ${nextStep.title}`);
    }
  },
  onResetBooth: resetForNextStudent,
  onUnlockFreeExplore: () => {
    freeExploreUnlocked = true;
    btnToggleExplore.classList.remove('hidden');
    quickJumpBar.classList.remove('hidden');
    showToast('Free Explore unlocked. Try CNC, Caliper, Bender, or Barricade.');
  },
  onGetStats: () => ({
    completedLinearCount: getLinearCompletedCount(),
    completedCount: completedStations.size,
    latheAccuracy,
    favoriteTrack,
    formattedTime: formatTime(timerSeconds),
    visitorName,
    prizeCode,
    setVisitorName: (n) => { visitorName = n; }
  })
});

const origClose = modals.close.bind(modals);
modals.close = () => {
  origClose();
  controls.setEnabled(isStarted);
};

[...STATIONS, ...QUICK_EXTRAS].forEach((item) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'jump-pill';
  btn.dataset.jumpId = item.id;
  btn.textContent = item.shortLabel;
  btn.addEventListener('click', () => {
    sound.playClick();
    controls.glideTo(item.jumpPos, item.jumpYaw, item.jumpPitch, 0.65);
    if (item.id === 'officers') setTimeout(() => { if (!modals.isOpen()) modals.openOfficers(); }, 680);
    else if (item.id === 'myths') setTimeout(() => { if (!modals.isOpen()) modals.openMythBusters(); }, 680);
    else if (item.id === 'boss') setTimeout(() => { if (!modals.isOpen()) modals.openBarricade(); }, 680);
  });
  quickJumpBar.appendChild(btn);
});

[...POWER_PLANTS, RAC_TRAINER].forEach((item) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'jump-pill exhibit-pill';
  btn.dataset.exhibitId = item.id;
  btn.textContent = item.shortLabel;
  btn.addEventListener('click', () => {
    sound.playClick();
    controls.glideTo(item.jumpPos, item.jumpYaw, item.jumpPitch, 0.65);
    exhibitsBar.classList.add('hidden');
    showToast(`Moved to ${item.title}`);
  });
  exhibitsBar.appendChild(btn);
});

btnToggleExhibits.addEventListener('click', () => {
  exhibitsBar.classList.toggle('hidden');
  sound.playClick();
});

btnAutoWalk.addEventListener('click', () => {
  if (getLinearCompletedCount() >= PRIZE_GOAL) {
    controls.setEnabled(false);
    modals.openPrizeWin();
    return;
  }
  const activeStep = LINEAR_STEPS[currentLinearIdx];
  if (activeStep) {
    sound.playClick();
    controls.glideTo(activeStep.jumpPos, activeStep.jumpYaw, activeStep.jumpPitch, 0.75);
  }
});

stepDotPrize.addEventListener('click', () => {
  if (getLinearCompletedCount() >= PRIZE_GOAL) {
    controls.setEnabled(false);
    modals.openPrizeWin();
  }
});

btnToggleExplore.addEventListener('click', () => {
  freeExploreUnlocked = !freeExploreUnlocked;
  quickJumpBar.classList.toggle('hidden', !freeExploreUnlocked);
  sound.playClick();
});

btnEnterLab.addEventListener('click', () => {
  if (!assetsReady) return;
  sound.unlock();
  sound.playSuccess();
  isStarted = true;
  startScreen.classList.add('hidden');
  hudLayer.classList.remove('hidden');
  controls.reset(SPAWN_POS, 0, -0.04);
  controls.setEnabled(true);
  syncLinearProgress();
  showToast('Follow the floor arrows or tap Go There.');
});

btnInteract.addEventListener('click', () => {
  if (currentTarget) handleInteract(currentTarget);
});

btnIdCard.addEventListener('click', () => {
  controls.setEnabled(false);
  modals.openIdCard();
});

btnMute.addEventListener('click', () => {
  const nextMuted = !sound.muted;
  sound.setMuted(nextMuted);
  btnMute.innerHTML = nextMuted ? ICON_SOUND_OFF : ICON_SOUND_ON;
});

btnResetTour.addEventListener('click', resetForNextStudent);
window.addEventListener('resize', () => world.resize());
window.addEventListener('orientationchange', () => setTimeout(() => world.resize(), 150));

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (isStarted && !timerFrozen && !modals.isOpen()) {
    timerSeconds += dt;
    hudTimerText.textContent = formatTime(timerSeconds);
  }

  if (isWorldPaused) return;

  if (isStarted) {
    controls.update(dt, (x, z) => world.clampPosition(x, z));
    const nearest = world.findNearestInteractable(controls.pos);
    currentTarget = nearest;
    if (nearest && !modals.isOpen()) {
      interactLabel.textContent = nearest.label;
      btnInteract.classList.remove('hidden');
    } else {
      btnInteract.classList.add('hidden');
    }
  }

  world.render(now * 0.001, dt, controls, !isStarted);
}

syncLinearProgress();
requestAnimationFrame(animate);
