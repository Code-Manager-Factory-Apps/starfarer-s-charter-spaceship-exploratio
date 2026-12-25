import { SECTORS, PLANETS, FACTIONS } from './worldData.js';
import {
  loadState,
  saveState,
  resetState,
  getGloryRank,
  getFlagship,
  getEffectiveShipStats,
  applyEffects,
  warpToSector,
  applyHullDisabled,
  resolveThirdStrikeBailout,
} from './state.js';
import { pickSpaceEncounter } from './cardsData.js';
import {
  initAudio,
  unlockAudio,
  isMuted,
  toggleMute,
  setEngineThrust,
  playSfx,
} from './audio.js';
import { SpaceEngine } from './spaceEngine.js';
import * as planetUI from './planetUI.js';
import * as panelsUI from './panelsUI.js';

// DOM References
const canvas = document.getElementById('spaceCanvas');
const hudSectorBadge = document.getElementById('hudSectorBadge');
const hudRankBadge = document.getElementById('hudRankBadge');
const hudCredits = document.getElementById('hudCredits');
const hudGlory = document.getElementById('hudGlory');
const hudFleetCount = document.getElementById('hudFleetCount');
const hudHullFill = document.getElementById('hudHullFill');
const hudHullText = document.getElementById('hudHullText');
const hudShieldFill = document.getElementById('hudShieldFill');
const hudShieldText = document.getElementById('hudShieldText');
const hudSpeed = document.getElementById('hudSpeed');
const hudTicker = document.getElementById('hudTicker');

const hudTargetCard = document.getElementById('hudTargetCard');
const hudTargetName = document.getElementById('hudTargetName');
const hudTargetFaction = document.getElementById('hudTargetFaction');
const hudTargetDist = document.getElementById('hudTargetDist');
const hudTargetShieldFill = document.getElementById('hudTargetShieldFill');
const hudTargetHullFill = document.getElementById('hudTargetHullFill');
const hudTargetStats = document.getElementById('hudTargetStats');

const promptLand = document.getElementById('promptLand');
const promptLandName = document.getElementById('promptLandName');
const promptGate = document.getElementById('promptGate');
const promptGateName = document.getElementById('promptGateName');
const promptSkirmish = document.getElementById('promptSkirmish');
const promptSkirmishTitle = document.getElementById('promptSkirmishTitle');
const btnJoinSideA = document.getElementById('btnJoinSideA');
const btnJoinSideB = document.getElementById('btnJoinSideB');

const hudBattleBar = document.getElementById('hudBattleBar');
const hudBattleStatus = document.getElementById('hudBattleStatus');
const btnBattleFocus = document.getElementById('btnBattleFocus');
const btnBattleRetreat = document.getElementById('btnBattleRetreat');

const btnMute = document.getElementById('btnMute');
const muteIcon = document.getElementById('muteIcon');
const btnMenu = document.getElementById('btnMenu');
const btnChart = document.getElementById('btnChart');
const btnFleet = document.getElementById('btnFleet');
const btnLog = document.getElementById('btnLog');

const btnThrust = document.getElementById('btnThrust');
const btnFire = document.getElementById('btnFire');
const btnInteract = document.getElementById('btnInteract');
const btnFocusFire = document.getElementById('btnFocusFire');
const btnCycleTarget = document.getElementById('btnCycleTarget');

const touchJoystick = document.getElementById('touchJoystick');
const joystickBase = document.getElementById('joystickBase');
const joystickKnob = document.getElementById('joystickKnob');

const planetOverlay = document.getElementById('planetOverlay');
const panelOverlay = document.getElementById('panelOverlay');
const resultModal = document.getElementById('resultModal');
const resultBadge = document.getElementById('resultBadge');
const resultTitle = document.getElementById('resultTitle');
const resultSpeaker = document.getElementById('resultSpeaker');
const resultBody = document.getElementById('resultBody');
const resultDeltas = document.getElementById('resultDeltas');
const resultChoices = document.getElementById('resultChoices');
const btnResultContinue = document.getElementById('btnResultContinue');

const warpOverlay = document.getElementById('warpOverlay');
const warpLabel = document.getElementById('warpLabel');

// Application State
let state = loadState();
let engine = null;
let nearbyPlanet = null;
let nearbyGate = null;
let nearbySkirmish = null;
let activePanel = null; // 'chart' | 'fleet' | 'log' | 'menu' | null
let activePlanetId = null;
let modalContinueHandler = null;
let modalLocked = false;
let encounterCooldown = 28; // seconds of unpaused flight before checking encounters

// Input State
const keys = new Set();
const inputState = {
  thrust: 0,
  turn: 0,
  fire: false,
  aimScreenX: null,
  aimScreenY: null,
  aimActive: false,
  touchThrust: false,
  touchFire: false,
  joyX: 0,
  joyY: 0,
  joyActive: false,
};

let joystickPointerId = null;
let lastHudTick = null;

/**
 * Unlock Web Audio on first user interaction.
 */
function handleFirstGesture() {
  unlockAudio();
}

window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
window.addEventListener('keydown', handleFirstGesture, { once: true, passive: true });

/**
 * Add a transient ticker message to the HUD.
 */
export function addTicker(text, kind = 'info') {
  if (!hudTicker || !text) return;
  const item = document.createElement('div');
  item.className = `ticker-item ${kind}`;
  item.textContent = text;
  hudTicker.prepend(item);
  while (hudTicker.children.length > 4) {
    hudTicker.lastElementChild.remove();
  }
  setTimeout(() => {
    item.style.opacity = '0';
    item.style.transition = 'opacity 0.3s ease';
    setTimeout(() => item.remove(), 320);
  }, 3600);
}

/**
 * Check if any blocking overlay or modal is open and pause the space simulation.
 */
function isAnyOverlayOpen() {
  return (
    !planetOverlay.classList.contains('hidden') ||
    !panelOverlay.classList.contains('hidden') ||
    !resultModal.classList.contains('hidden') ||
    !warpOverlay.classList.contains('hidden')
  );
}

function syncPauseState() {
  const paused = isAnyOverlayOpen();
  engine?.setPaused?.(paused);
  if (paused) {
    setEngineThrust(0, true);
    inputState.fire = false;
    inputState.touchFire = false;
    inputState.touchThrust = false;
    btnFire.classList.remove('active');
    btnThrust.classList.remove('active');
  }
}

/**
 * Refresh HUD numbers from current state & latest engine telemetry.
 */
function updateHud(hudData = lastHudTick) {
  if (hudData) lastHudTick = hudData;

  const sector = SECTORS[state.sectorId];
  const rank = getGloryRank(state.glory);
  const flagship = getFlagship(state);
  const effStats = flagship ? getEffectiveShipStats(state, flagship) : { maxHull: 100, maxShield: 60 };

  const hull = hudData?.hull ?? flagship?.hull ?? effStats.maxHull;
  const maxHull = hudData?.maxHull ?? effStats.maxHull;
  const shield = hudData?.shield ?? flagship?.shield ?? effStats.maxShield;
  const maxShield = hudData?.maxShield ?? effStats.maxShield;
  const speed = Math.round(hudData?.speed ?? 0);

  hudSectorBadge.textContent = sector ? sector.name : state.sectorId;
  hudRankBadge.textContent = rank ? rank.title : 'Captain';
  hudCredits.textContent = Math.round(state.credits).toLocaleString();
  hudGlory.textContent = Math.round(state.glory).toLocaleString();
  hudFleetCount.textContent = `${state.fleet.length}/4`;

  const hullPct = Math.max(0, Math.min(100, maxHull > 0 ? (hull / maxHull) * 100 : 0));
  const shieldPct = Math.max(0, Math.min(100, maxShield > 0 ? (shield / maxShield) * 100 : 0));

  hudHullFill.style.width = `${hullPct.toFixed(1)}%`;
  hudHullText.textContent = `${Math.ceil(hull)}/${Math.round(maxHull)}`;
  hudShieldFill.style.width = `${shieldPct.toFixed(1)}%`;
  hudShieldText.textContent = `${Math.ceil(shield)}/${Math.round(maxShield)}`;
  hudSpeed.textContent = String(speed);

  // Target info
  const target = hudData?.target || null;
  if (target) {
    hudTargetCard.classList.remove('hidden');
    hudTargetName.textContent = target.name || 'Hostile';
    const fac = FACTIONS[target.factionId];
    hudTargetFaction.textContent = fac ? fac.name : (target.factionId || '');
    hudTargetDist.textContent = `${Math.round(target.distance ?? 0)}u`;
    const tHullPct = Math.max(0, Math.min(100, target.maxHull ? (target.hull / target.maxHull) * 100 : 0));
    const tShldPct = Math.max(0, Math.min(100, target.maxShield ? (target.shield / target.maxShield) * 100 : 0));
    hudTargetHullFill.style.width = `${tHullPct.toFixed(1)}%`;
    hudTargetShieldFill.style.width = `${tShldPct.toFixed(1)}%`;
    hudTargetStats.textContent = `H ${Math.ceil(target.hull ?? 0)} · S ${Math.ceil(target.shield ?? 0)}`;
  } else {
    hudTargetCard.classList.add('hidden');
  }

  // Battle bar
  if (hudData?.inBattle) {
    hudBattleBar.classList.remove('hidden');
    const enemiesLeft = hudData.enemiesRemaining ?? '';
    hudBattleStatus.textContent = enemiesLeft !== '' ? `Battle · ${enemiesLeft} Hostiles` : 'Battle Active';
  } else {
    hudBattleBar.classList.add('hidden');
  }

  // Mute icon
  updateMuteButton();
}

function updateMuteButton() {
  const muted = isMuted();
  muteIcon.textContent = muted ? '🔇' : '🔊';
  btnMute.setAttribute('aria-pressed', String(muted));
}

function saveAndRefresh() {
  saveState(state);
  engine?.syncState?.(state);
  updateHud();
}

/**
 * Persistent Continue-gated modal for results, space encounters, and hull disabled recovery.
 * Never auto-dismisses.
 */
function showResultModal({
  badge = 'EVENT',
  badgeKind = 'info',
  title = 'Transmission',
  speaker = '',
  body = '',
  deltas = [],
  choices = null,
  continueLabel = 'Continue',
  onContinue = null,
}) {
  modalLocked = true;
  resultBadge.textContent = badge;
  resultBadge.className = `modal-badge ${badgeKind}`;
  resultTitle.textContent = title;

  if (speaker) {
    resultSpeaker.textContent = speaker;
    resultSpeaker.classList.remove('hidden');
  } else {
    resultSpeaker.classList.add('hidden');
  }

  resultBody.textContent = body;
  renderDeltas(deltas);

  resultChoices.innerHTML = '';
  if (Array.isArray(choices) && choices.length > 0) {
    resultChoices.classList.remove('hidden');
    btnResultContinue.classList.add('hidden');
    choices.forEach((choice) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      const canAfford = !choice.costCredits || state.credits >= choice.costCredits;
      btn.disabled = !canAfford;

      const labelEl = document.createElement('span');
      labelEl.className = 'choice-label';
      labelEl.textContent = choice.label;
      btn.appendChild(labelEl);

      if (choice.hint || choice.costCredits) {
        const hintEl = document.createElement('span');
        hintEl.className = 'choice-hint';
        hintEl.textContent = choice.costCredits
          ? `${choice.hint ? choice.hint + ' · ' : ''}Cost: ${choice.costCredits} CR`
          : choice.hint;
        btn.appendChild(hintEl);
      }

      btn.addEventListener('click', () => {
        playSfx('uiBlip');
        if (choice.costCredits) {
          state.credits = Math.max(0, state.credits - choice.costCredits);
        }
        const fxResult = choice.effects ? applyEffects(state, choice.effects) : { deltas: [] };
        if (choice.costCredits) {
          fxResult.deltas = [
            { label: 'Credits', value: `-${choice.costCredits}`, kind: 'neg' },
            ...(fxResult.deltas || []),
          ];
        }
        saveAndRefresh();

        resultChoices.classList.add('hidden');
        resultBody.textContent = choice.resultText || 'Action completed.';
        renderDeltas(fxResult.deltas || []);
        btnResultContinue.textContent = continueLabel;
        btnResultContinue.classList.remove('hidden');

        modalContinueHandler = () => {
          if (fxResult.battleSpec) {
            engine?.startBattle?.(fxResult.battleSpec);
          }
          onContinue?.(fxResult);
        };
      });

      resultChoices.appendChild(btn);
    });
  } else {
    resultChoices.classList.add('hidden');
    btnResultContinue.textContent = continueLabel;
    btnResultContinue.classList.remove('hidden');
    modalContinueHandler = onContinue;
  }

  resultModal.classList.remove('hidden');
  syncPauseState();
}

function renderDeltas(deltas) {
  resultDeltas.innerHTML = '';
  if (!Array.isArray(deltas) || deltas.length === 0) {
    resultDeltas.classList.add('hidden');
    return;
  }
  resultDeltas.classList.remove('hidden');
  deltas.forEach((d) => {
    const pill = document.createElement('span');
    pill.className = `delta-pill ${d.kind || 'info'}`;
    pill.textContent = `${d.label}: ${d.value}`;
    resultDeltas.appendChild(pill);
  });
}

btnResultContinue.addEventListener('click', () => {
  playSfx('uiBlip');
  const handler = modalContinueHandler;
  modalContinueHandler = null;
  modalLocked = false;
  resultModal.classList.add('hidden');
  syncPauseState();
  handler?.();
  saveAndRefresh();
});

/**
 * Open Full-Screen Planet Interface (Slice 7).
 */
function openPlanet(planetId) {
  const planet = PLANETS[planetId];
  if (!planet) return;
  closePanels();
  activePlanetId = planetId;
  playSfx('dock');
  planetOverlay.classList.remove('hidden');
  syncPauseState();

  const openFn =
    planetUI.openPlanetUI ||
    planetUI.renderPlanetUI ||
    planetUI.mountPlanetUI ||
    planetUI.default;

  if (typeof openFn === 'function') {
    openFn(planetOverlay, state, planetId, createAppBridge());
  } else {
    planetOverlay.innerHTML = `
      <div class="modal-card" style="margin: 40px auto;">
        <h2>${planet.name}</h2>
        <p>${planet.tagline}</p>
        <button id="fallbackClosePlanet" class="primary-btn" type="button">Return to Space</button>
      </div>`;
    document.getElementById('fallbackClosePlanet')?.addEventListener('click', closePlanet);
  }
}

function closePlanet() {
  activePlanetId = null;
  planetOverlay.classList.add('hidden');
  planetOverlay.innerHTML = '';
  saveAndRefresh();
  syncPauseState();
}

/**
 * Open Chart / Fleet / Log / Menu Panel (Slice 8).
 */
function openPanel(panelName) {
  if (!panelName) return;
  if (activePanel === panelName && !panelOverlay.classList.contains('hidden')) {
    closePanels();
    return;
  }
  if (!planetOverlay.classList.contains('hidden')) {
    closePlanet();
  }
  activePanel = panelName;
  playSfx('uiBlip');
  panelOverlay.classList.remove('hidden');
  syncPauseState();

  const openFn =
    panelsUI.openPanel ||
    panelsUI.renderPanel ||
    panelsUI.mountPanel ||
    panelsUI.default;

  if (typeof openFn === 'function') {
    openFn(panelOverlay, state, panelName, createAppBridge());
  } else {
    panelOverlay.innerHTML = `
      <div class="modal-card" style="margin: 40px auto;">
        <h2 style="text-transform: capitalize;">${panelName}</h2>
        <p>Panel module loading...</p>
        <button id="fallbackClosePanel" class="primary-btn" type="button">Close</button>
      </div>`;
    document.getElementById('fallbackClosePanel')?.addEventListener('click', closePanels);
  }
}

function closePanels() {
  activePanel = null;
  panelOverlay.classList.add('hidden');
  panelOverlay.innerHTML = '';
  saveAndRefresh();
  syncPauseState();
}

/**
 * Warp to another sector or planet with warp animation.
 */
function performWarp(targetSectorId, targetPlanetId = null) {
  const sector = SECTORS[targetSectorId];
  if (!sector) return;
  closePanels();
  closePlanet();

  warpLabel.textContent = `Jumping to ${sector.name}...`;
  warpOverlay.classList.remove('hidden');
  syncPauseState();
  playSfx('warp');

  setTimeout(() => {
    const res = warpToSector(state, targetSectorId, targetPlanetId);
    saveAndRefresh();
    warpOverlay.classList.add('hidden');
    syncPauseState();

    if (res?.ok) {
      addTicker(`Arrived in ${sector.name}`, 'info');
    } else if (res?.msg) {
      addTicker(res.msg, 'neg');
    }
  }, 850);
}

/**
 * Bridge object passed to PlanetUI and PanelsUI.
 */
function createAppBridge() {
  return {
    getState: () => state,
    saveAndRefresh,
    updateHud,
    closePlanet,
    closePanels,
    openPanel,
    openPlanet,
    warpTo: performWarp,
    showResultModal,
    addTicker,
    playSfx,
    isMuted,
    toggleMute: () => {
      const m = toggleMute();
      updateMuteButton();
      return m;
    },
    startBattle: (spec) => {
      closePlanet();
      closePanels();
      engine?.startBattle?.(spec);
    },
    resetGame: () => {
      state = resetState();
      closePanels();
      closePlanet();
      saveAndRefresh();
      addTicker('New Charter started', 'info');
    },
  };
}

// Contextual Prompts & Actions
function handleInteract() {
  if (isAnyOverlayOpen()) return;
  if (nearbyPlanet) {
    openPlanet(nearbyPlanet.id);
  } else if (nearbyGate) {
    performWarp(nearbyGate.toSectorId);
  }
}

function updateInteractButton() {
  if (nearbyPlanet) {
    btnInteract.disabled = false;
    btnInteract.textContent = 'LAND';
  } else if (nearbyGate) {
    btnInteract.disabled = false;
    btnInteract.textContent = 'JUMP';
  } else {
    btnInteract.disabled = true;
    btnInteract.textContent = 'LAND';
  }
}

promptLand.addEventListener('click', () => nearbyPlanet && openPlanet(nearbyPlanet.id));
promptGate.addEventListener('click', () => nearbyGate && performWarp(nearbyGate.toSectorId));
btnInteract.addEventListener('click', handleInteract);

btnJoinSideA.addEventListener('click', () => {
  if (!nearbySkirmish) return;
  playSfx('alert');
  engine?.joinSkirmish?.(nearbySkirmish, 'sideA');
  promptSkirmish.classList.add('hidden');
});

btnJoinSideB.addEventListener('click', () => {
  if (!nearbySkirmish) return;
  playSfx('alert');
  engine?.joinSkirmish?.(nearbySkirmish, 'sideB');
  promptSkirmish.classList.add('hidden');
});

btnFocusFire.addEventListener('click', () => {
  playSfx('focus');
  engine?.focusTarget?.();
});

btnCycleTarget.addEventListener('click', () => {
  playSfx('uiBlip');
  engine?.cycleTarget?.();
});

btnBattleFocus.addEventListener('click', () => {
  playSfx('focus');
  engine?.focusTarget?.();
});

btnBattleRetreat.addEventListener('click', () => {
  playSfx('warp');
  engine?.retreat?.();
});

// Navigation & Utility Buttons
btnMute.addEventListener('click', () => {
  toggleMute();
  updateMuteButton();
});

btnMenu.addEventListener('click', () => openPanel('menu'));
btnChart.addEventListener('click', () => openPanel('chart'));
btnFleet.addEventListener('click', () => openPanel('fleet'));
btnLog.addEventListener('click', () => openPanel('log'));

// Touch Action Buttons (Thrust & Fire)
function bindHoldButton(btn, onDown, onUp) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    onDown();
  });
  const end = () => onUp();
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('lostpointercapture', end);
}

bindHoldButton(
  btnThrust,
  () => {
    inputState.touchThrust = true;
    btnThrust.classList.add('active');
  },
  () => {
    inputState.touchThrust = false;
    btnThrust.classList.remove('active');
  }
);

bindHoldButton(
  btnFire,
  () => {
    inputState.touchFire = true;
    btnFire.classList.add('active');
  },
  () => {
    inputState.touchFire = false;
    btnFire.classList.remove('active');
  }
);

// Virtual Joystick (Pointer Events, touch-action: none)
function updateJoystickFromPointer(clientX, clientY) {
  const rect = joystickBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxRadius = rect.width * 0.42;

  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius && dist > 0) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }

  joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  inputState.joyX = dx / maxRadius;
  inputState.joyY = dy / maxRadius;
}

function resetJoystick() {
  joystickPointerId = null;
  inputState.joyActive = false;
  inputState.joyX = 0;
  inputState.joyY = 0;
  joystickKnob.style.transform = 'translate(0px, 0px)';
}

touchJoystick.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  joystickPointerId = e.pointerId;
  inputState.joyActive = true;
  touchJoystick.setPointerCapture?.(e.pointerId);
  updateJoystickFromPointer(e.clientX, e.clientY);
});

touchJoystick.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joystickPointerId) return;
  updateJoystickFromPointer(e.clientX, e.clientY);
});

touchJoystick.addEventListener('pointerup', (e) => {
  if (e.pointerId === joystickPointerId) resetJoystick();
});

touchJoystick.addEventListener('pointercancel', (e) => {
  if (e.pointerId === joystickPointerId) resetJoystick();
});

// Canvas Mouse Aim & Click-to-Fire
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    inputState.aimScreenX = e.clientX;
    inputState.aimScreenY = e.clientY;
    inputState.aimActive = true;
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button === 0 && !isAnyOverlayOpen()) {
    inputState.aimScreenX = e.clientX;
    inputState.aimScreenY = e.clientY;
    inputState.aimActive = true;
    inputState.touchFire = true;
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') {
    inputState.touchFire = false;
  }
});

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'Tab') {
    e.preventDefault();
    if (!modalLocked && planetOverlay.classList.contains('hidden')) {
      openPanel('chart');
    }
    return;
  }

  if (code === 'Escape') {
    if (modalLocked) return; // Continue-gated modals cannot be dismissed with Esc
    if (!planetOverlay.classList.contains('hidden')) {
      closePlanet();
    } else if (!panelOverlay.classList.contains('hidden')) {
      closePanels();
    } else {
      openPanel('menu');
    }
    return;
  }

  if (isAnyOverlayOpen()) return;

  if (code === 'KeyE') {
    handleInteract();
    return;
  }
  if (code === 'KeyF') {
    openPanel('fleet');
    return;
  }
  if (code === 'KeyL') {
    openPanel('log');
    return;
  }
  if (code === 'KeyM') {
    toggleMute();
    updateMuteButton();
    return;
  }

  keys.add(code);
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  resetJoystick();
  inputState.touchFire = false;
  inputState.touchThrust = false;
});

/**
 * Compute combined keyboard + touch input and feed SpaceEngine each frame.
 */
function pollInputs() {
  const up = keys.has('KeyW') || keys.has('ArrowUp') || inputState.touchThrust;
  const down = keys.has('KeyS') || keys.has('ArrowDown');
  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');

  let thrust = (up ? 1 : 0) - (down ? 0.5 : 0);
  let turn = (right ? 1 : 0) - (left ? 1 : 0);

  if (inputState.joyActive) {
    const mag = Math.hypot(inputState.joyX, inputState.joyY);
    if (mag > 0.14) {
      thrust = Math.max(thrust, Math.min(1, mag));
      inputState.joyAngle = Math.atan2(inputState.joyY, inputState.joyX);
    }
  } else {
    inputState.joyAngle = null;
  }

  const fire = keys.has('Space') || inputState.touchFire;

  inputState.thrust = Math.max(-0.5, Math.min(1, thrust));
  inputState.turn = Math.max(-1, Math.min(1, turn));
  inputState.fire = fire;

  const paused = isAnyOverlayOpen();
  setEngineThrust(paused ? 0 : Math.max(0, inputState.thrust), paused);
  engine?.setInput?.(inputState);
}

/**
 * Initialize SpaceEngine with full callbacks.
 */
function startSpaceEngine() {
  engine = new SpaceEngine(canvas, state, {
    onHudTick: (hud) => {
      updateHud(hud);
    },
    onLandPrompt: (planet) => {
      nearbyPlanet = planet || null;
      if (planet) {
        promptLandName.textContent = planet.name;
        promptLand.classList.remove('hidden');
      } else {
        promptLand.classList.add('hidden');
      }
      updateInteractButton();
    },
    onGatePrompt: (gate) => {
      nearbyGate = gate || null;
      if (gate) {
        const dest = SECTORS[gate.toSectorId];
        promptGateName.textContent = dest ? dest.name : gate.label;
        promptGate.classList.remove('hidden');
      } else {
        promptGate.classList.add('hidden');
      }
      updateInteractButton();
    },
    onSkirmishPrompt: (sk) => {
      nearbySkirmish = sk || null;
      if (sk) {
        const facA = FACTIONS[sk.sideA]?.name || sk.sideA;
        const facB = FACTIONS[sk.sideB]?.name || sk.sideB;
        promptSkirmishTitle.textContent = `${facA} vs ${facB} Skirmish`;
        btnJoinSideA.textContent = `Join ${facA}`;
        btnJoinSideB.textContent = `Join ${facB}`;
        promptSkirmish.classList.remove('hidden');
      } else {
        promptSkirmish.classList.add('hidden');
      }
    },
    onBattleEnd: (res) => {
      if (!res) return;
      const victory = res.outcome === 'victory';
      playSfx(victory ? 'victory' : 'alert');

      const deltas = [];
      if (res.credits) {
        state.credits += res.credits;
        deltas.push({ label: 'Credits', value: `+${res.credits}`, kind: 'pos' });
      }
      if (res.glory) {
        state.glory += res.glory;
        deltas.push({ label: 'Glory', value: `+${res.glory}`, kind: 'pos' });
      }
      if (res.factionRep) {
        const fx = applyEffects(state, { factionRep: res.factionRep });
        deltas.push(...(fx.deltas || []));
      }
      if (victory) {
        state.stats.battlesWon = (state.stats.battlesWon || 0) + 1;
      }
      saveAndRefresh();

      showResultModal({
        badge: victory ? 'VICTORY' : 'ENGAGEMENT',
        badgeKind: victory ? 'victory' : 'info',
        title: res.title || (victory ? 'Battle Won' : 'Disengaged'),
        body: res.summary || (victory ? 'Hostile forces defeated.' : 'You broke off from the engagement.'),
        deltas,
      });
    },
    onPlayerDisabled: () => {
      playSfx('defeat');
      const res = applyHullDisabled(state);
      saveAndRefresh();

      if (res.isThirdStrike) {
        showResultModal({
          badge: 'CRITICAL LOSS',
          badgeKind: 'danger',
          title: 'Flagship Disabled (3rd Loss)',
          body: `${res.summaryText}\n\nThe Charter Guild offers an emergency bailout to refit your flagship at ${res.portName}.`,
          deltas: res.deltas || [],
          continueLabel: 'Accept Emergency Refit',
          onContinue: () => {
            const bailout = resolveThirdStrikeBailout(state);
            saveAndRefresh();
            addTicker('Emergency refit completed', 'gold');
            if (bailout?.deltas?.length) {
              addTicker(`${bailout.deltas[0].label}: ${bailout.deltas[0].value}`, 'info');
            }
          },
        });
      } else {
        showResultModal({
          badge: 'SHIP DISABLED',
          badgeKind: 'danger',
          title: 'Hull Integrity Lost',
          body: res.summaryText,
          deltas: res.deltas || [],
          continueLabel: `Tow to ${res.portName}`,
        });
      }
    },
    onTicker: (msg, kind) => addTicker(msg, kind),
  });

  engine.start?.();
}

// Main Orchestration Loop (Input polling + Periodic Space Encounters + Autosave)
let lastTime = performance.now();
let autosaveTimer = 0;

function frameLoop(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  pollInputs();

  if (!isAnyOverlayOpen()) {
    autosaveTimer += dt;
    if (autosaveTimer >= 8) {
      autosaveTimer = 0;
      saveState(state);
    }

    encounterCooldown -= dt;
    if (encounterCooldown <= 0) {
      encounterCooldown = 38 + Math.random() * 20;
      const inBattle = Boolean(lastHudTick?.inBattle);
      if (!inBattle && !nearbyPlanet && !nearbyGate) {
        const card = pickSpaceEncounter(state, state.sectorId);
        if (card) {
          playSfx('alert');
          showResultModal({
            badge: 'DEEP SPACE ENCOUNTER',
            badgeKind: 'info',
            title: card.title,
            speaker: card.speaker ? `${card.speaker}${card.role ? ' · ' + card.role : ''}` : '',
            body: card.body,
            choices: card.choices,
          });
        }
      }
    }
  }

  requestAnimationFrame(frameLoop);
}

// Boot
initAudio();
updateHud();
startSpaceEngine();
requestAnimationFrame(frameLoop);
