// Main entry loop, keyboard & mouse input bindings, DPR canvas sizing, and shot bootstrap.

import { createAudioEngine } from './audio.js';
import { getWaterlineBaseY, attemptHookset, beginCharge, createWorldSim, populateAmbientShoal, releaseCast, stepWorldPhysics } from './physics.js';
import { drawDiegeticIndicators, drawRodAndLine } from './render-fish.js';
import { renderSkyScene } from './render-sky.js';
import { renderParticlesAndCallouts, renderWaterScene } from './render-water.js';
import { applyShotStage } from './shots.js';
import { buyTackleItem, createInitialState, sellUnsoldHaul, startNextDay, unlockOrTravelSpot } from './state.js';
import { LURES } from './tackle.js';
import { createUiController } from './ui.js';

const canvas = document.getElementById('fjord-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '42') || 42;
const shotName = params.get('shot');

const state = createInitialState(seed);
const audio = createAudioEngine();
let viewW = window.innerWidth || 1280;
let viewH = window.innerHeight || 720;
const world = createWorldSim(seed, viewW, viewH);

const input = {
  reelHeld: false,
  brakeHeld: false,
  dipPressed: false,
};

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = Math.max(480, window.innerWidth || 1280);
  viewH = Math.max(360, window.innerHeight || 720);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const ui = createUiController({
  onOpenLedger() {
    audio.unlock();
    state.activePanel = 'ledger';
    renderAllHud();
  },
  onCloseLedger() {
    state.activePanel = null;
    renderAllHud();
  },
  onLedgerClosedNative() {
    if (state.activePanel === 'ledger') {
      state.activePanel = null;
      renderAllHud();
    }
  },
  onToggleMute() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    renderAllHud();
  },
  onDismissCatch() {
    if (state.castIndex >= state.maxCasts) {
      state.phase = 'summary';
      state.activePanel = 'summary';
    } else {
      state.phase = 'idle';
    }
    renderAllHud();
  },
  onSellHaul() {
    const res = sellUnsoldHaul(state);
    if (res.count > 0) {
      audio.playCoinSell();
      ui.announce(`Sold ${res.count} catches for ${res.payout} gold`);
    }
    renderAllHud();
  },
  onEndDay() {
    state.phase = 'summary';
    state.activePanel = 'summary';
    renderAllHud();
  },
  onNextDay() {
    startNextDay(state, world.rng);
    populateAmbientShoal(world, state.spotId, viewW, viewH);
    renderAllHud();
  },
  onSelectLure(lureId) {
    audio.unlock();
    const res = buyTackleItem(state, 'lure', lureId);
    if (res.ok) ui.announce(`Equipped ${res.item.name}`);
    renderAllHud();
  },
  onBuyItem(cat, itemId) {
    const res = buyTackleItem(state, cat, itemId);
    if (res.ok) {
      audio.playCoinSell();
      ui.announce(`Equipped ${res.item.name}`);
    }
    renderAllHud();
  },
  onTravelSpot(spotId) {
    const res = unlockOrTravelSpot(state, spotId);
    if (res.ok) {
      populateAmbientShoal(world, state.spotId, viewW, viewH);
      ui.announce(`Chartered to ${res.spot.name}`);
    }
    renderAllHud();
  },
  onRequestRender() {
    renderAllHud();
  },
});

function renderAllHud() {
  ui.renderHud(state);
}

function handlePrimaryDown() {
  audio.unlock();
  if (state.activePanel) return;
  if (state.phase === 'caught') {
    if (state.castIndex >= state.maxCasts) {
      state.phase = 'summary';
      state.activePanel = 'summary';
    } else {
      state.phase = 'idle';
    }
    renderAllHud();
    return;
  }
  if (state.phase === 'idle') {
    beginCharge(world, state);
  } else if (state.phase === 'nibble' || state.phase === 'strike') {
    attemptHookset(world, state, viewW, viewH, audio);
    renderAllHud();
  } else if (state.phase === 'sinking' || state.phase === 'fighting') {
    input.reelHeld = true;
  }
}

function handlePrimaryUp() {
  input.reelHeld = false;
  if (state.phase === 'charging') {
    releaseCast(world, state, viewW, viewH, audio);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    input.brakeHeld = true;
    input.dipPressed = true;
    return;
  }
  if (e.button === 0) handlePrimaryDown();
});

window.addEventListener('pointerup', (e) => {
  if (e.button === 2) {
    input.brakeHeld = false;
    input.dipPressed = false;
    return;
  }
  if (e.button === 0) handlePrimaryUp();
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.code === 'Space') {
    if (state.activePanel) return;
    e.preventDefault();
    if (!e.repeat) handlePrimaryDown();
  } else if (e.key === 'Shift') {
    input.brakeHeld = true;
  } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
    input.dipPressed = true;
  } else if (e.key === 'l' || e.key === 'L' || e.key === 'b' || e.key === 'B') {
    if (state.activePanel === 'summary') return;
    state.activePanel = state.activePanel === 'ledger' ? null : 'ledger';
    renderAllHud();
  } else if (e.key === 'm' || e.key === 'M') {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    renderAllHud();
  } else if (e.key >= '1' && e.key <= '4' && !state.activePanel) {
    const lure = LURES[Number(e.key) - 1];
    if (lure) {
      buyTackleItem(state, 'lure', lure.id);
      renderAllHud();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.code === 'Space') {
    handlePrimaryUp();
  } else if (e.key === 'Shift') {
    input.brakeHeld = false;
  } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
    input.dipPressed = false;
  }
});

window.addEventListener('resize', () => {
  resizeCanvas();
  populateAmbientShoal(world, state.spotId, viewW, viewH);
});

resizeCanvas();

if (shotName) {
  applyShotStage(shotName, world, state, ui, viewW, viewH);
  populateAmbientShoal(world, state.spotId, viewW, viewH);
  renderAllHud();
  const skyBuf = renderSkyScene(ctx, world, state, viewW, viewH);
  renderWaterScene(ctx, skyBuf, world, state, viewW, viewH);
  drawRodAndLine(ctx, world, state, viewW, viewH);
  renderParticlesAndCallouts(ctx, world);
  drawDiegeticIndicators(ctx, world, state, viewW, viewH);
  window.__SUNBREAK_READY = true;
} else {
  renderAllHud();
  window.__SUNBREAK_READY = true;
  let lastTs = performance.now();
  let lastPhase = state.phase;
  let lastCast = state.castIndex;

  const frame = (ts) => {
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    if (!state.activePanel) {
      stepWorldPhysics(world, state, input, dt, viewW, viewH, audio, () => renderAllHud());
      if (state.phase !== lastPhase || state.castIndex !== lastCast) {
        lastPhase = state.phase;
        lastCast = state.castIndex;
        renderAllHud();
      }
    }

    const skyBuf = renderSkyScene(ctx, world, state, viewW, viewH);
    renderWaterScene(ctx, skyBuf, world, state, viewW, viewH);
    drawRodAndLine(ctx, world, state, viewW, viewH);
    renderParticlesAndCallouts(ctx, world);
    drawDiegeticIndicators(ctx, world, state, viewW, viewH);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
