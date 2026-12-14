// Deterministic screenshot & stress-test staging using real game state, physics, and renderers.

import { getWaterlineBaseY, getPierEdgeX, getRodHandlePos, emitParticles, emitRipple, sampleWaveY } from './physics.js';
import { getSpeciesById } from './species.js';
import { buyTackleItem, recordCatch, sellUnsoldHaul, unlockOrTravelSpot } from './state.js';
import { getWeatherById } from './config.js';
import { getEffectiveTackleStats } from './tackle.js';

function seedSplashArc(world, cx, surfY, count) {
  for (let i = 0; i < count; i++) {
    const p = i / Math.max(1, count - 1);
    const spread = (p - 0.5) * 76;
    const arcH = Math.sin(p * Math.PI) * 34 + (i % 3) * 8;
    world.particles.push({
      type: 'droplet', x: cx + spread, y: surfY - arcH, vx: spread * 1.1, vy: -40,
      size: 2.4 + (i % 4) * 1.1, life: 0.14, maxLife: 0.65, color: i % 2 === 0 ? '#ffffff' : '#d8f6ff', gravity: 420,
    });
  }
}

function logCatch(state, speciesId, weightDeciKg, lengthCm, valueGold, perfectStrike = false) {
  recordCatch(state, getSpeciesById(speciesId), { weightDeciKg, lengthCm, valueGold }, { perfectStrike });
}

export function applyShotStage(shotName, world, state, ui, viewW, viewH) {
  const waterY = getWaterlineBaseY(viewH);
  const pierX = getPierEdgeX(viewW);
  const weather = getWeatherById(state.weatherId);

  if (shotName === 'fight') {
    state.castIndex = 6;
    state.weatherId = 'clear';
    state.purseGold = 240;
    logCatch(state, 'birch-trout', 28, 48, 54, true);
    logCatch(state, 'copper-char', 39, 58, 86);
    sellUnsoldHaul(state);
    buyTackleItem(state, 'rod', 'birch-fly');
    buyTackleItem(state, 'lure', 'kelp-spinner');
    logCatch(state, 'birch-trout', 31, 51, 62);
    logCatch(state, 'silver-sprat', 12, 30, 28);
    logCatch(state, 'copper-char', 42, 61, 94, true);

    const salmon = getSpeciesById('gilded-salmon');
    const fishX = Math.round(pierX + (viewW - pierX) * 0.56);
    const fishY = waterY + 132;
    state.phase = 'fighting';
    world.clock = 3.2;
    world.rodBend = 0.68;
    world.anglerLean = -0.32;
    world.fight = {
      species: salmon, metrics: { weightDeciKg: 94, lengthCm: 98, valueGold: 186 }, perfectStrike: true,
      behavior: 'surging', behaviorTimer: 1.1, tension: 82, maxTension: 112, stamina: 52, maxStamina: salmon.stamina,
      distance: fishX - pierX, startDistance: viewW * 0.58, slackTimer: 0,
      fishX, fishY, fishAngle: Math.PI - 0.18, fishSpinePhase: 1.2,
      breachArcT: 0, breachStartX: fishX, breachStartY: fishY, breachCountered: false,
    };
    const stats = getEffectiveTackleStats(state);
    const handle = getRodHandlePos(viewW, viewH);
    const rodLen = 108 + stats.rod.castRangeMult * 12;
    const tipX = handle.x + rodLen * (0.86 - world.rodBend * 0.18);
    const tipY = handle.y - rodLen * (0.56 - world.rodBend * 0.85);
    const endX = fishX + Math.cos(Math.PI - 0.18) * 33 * 1.72;
    const endY = fishY + Math.sin(Math.PI - 0.18) * 33 * 1.72;
    const tCut = Math.max(0.05, Math.min(0.95, (waterY - tipY) / Math.max(1, endY - tipY)));
    const entryX = Math.round(tipX + (endX - tipX) * tCut);
    const surfY = sampleWaveY(entryX, world.clock, weather, viewH);
    seedSplashArc(world, entryX, surfY, 20);
    emitRipple(world, entryX, surfY, 64, 'rgba(255, 244, 195, 0.88)');
    for (let w = 1; w <= 8; w++) {
      world.particles.push({ type: 'wake', x: fishX + 54 + w * 14, y: fishY + w * 2.2 + (w % 2 === 0 ? 4 : -4), vx: 20, vy: 0, size: 5.5 - w * 0.45, life: w * 0.04, maxLife: 0.7, color: 'rgba(225, 252, 255, 0.55)', gravity: 0 });
    }
  } else if (shotName === 'glacier') {
    state.castIndex = 3;
    state.weatherId = 'clear';
    state.purseGold = 1600;
    unlockOrTravelSpot(state, 'glacier-shelf');
    buyTackleItem(state, 'rod', 'glacier-carbon');
    buyTackleItem(state, 'reel', 'fjord-drag');
    buyTackleItem(state, 'lure', 'brass-spoon');
    logCatch(state, 'frost-smelt', 26, 42, 88);
    logCatch(state, 'frostfin-char', 64, 74, 162);

    const bx = Math.round(pierX + (viewW - pierX) * 0.45);
    const surfY = sampleWaveY(bx, world.clock, weather, viewH);
    state.phase = 'strike';
    world.clock = 5.4;
    world.rodBend = 0.34;
    world.bobber.x = bx;
    world.bobber.y = waterY + 148;
    world.bobber.depthNorm = 0.38;
    world.bobber.strikeTimer = 0.85;
    world.bobber.perfectWindow = 0.25;
    world.bobber.strikeProgress = 0.68;
    world.bobber.hookedSpecies = getSpeciesById('crown-sturgeon');
    seedSplashArc(world, bx, surfY, 20);
    emitRipple(world, bx, surfY, 64, 'rgba(255, 224, 125, 0.94)');
  } else if (shotName === 'catch') {
    state.castIndex = 10;
    state.weatherId = 'sunshower';
    state.purseGold = 3200;
    unlockOrTravelSpot(state, 'sunken-lighthouse');
    buyTackleItem(state, 'rod', 'sovereign-splitcane');
    buyTackleItem(state, 'reel', 'chronometer-winch');
    buyTackleItem(state, 'lure', 'glow-squid');
    logCatch(state, 'lantern-mackerel', 44, 62, 146);
    logCatch(state, 'cobalt-dorado', 96, 102, 268, true);
    logCatch(state, 'sun-oarfish', 174, 156, 465, true);

    state.phase = 'caught';
    world.clock = 7.1;
    world.rodBend = 0.14;
    const surfY = sampleWaveY(pierX + 46, world.clock, weather, viewH);
    emitParticles(world, 'sparkle', pierX + 54, surfY - 26, 18, { minSpeed: 40, speedSpan: 110, color: '#ffe484', gravity: 35 });
    emitRipple(world, pierX + 46, surfY, 64, 'rgba(255, 228, 132, 0.85)');
  } else if (shotName === 'ledger') {
    state.castIndex = 4;
    state.weatherId = 'chop';
    state.purseGold = 680;
    unlockOrTravelSpot(state, 'kelp-sound');
    buyTackleItem(state, 'rod', 'birch-fly');
    buyTackleItem(state, 'reel', 'kelp-geared');
    buyTackleItem(state, 'lure', 'kelp-spinner');
    logCatch(state, 'ribbon-wrasse', 29, 44, 72);
    logCatch(state, 'reef-pollock', 54, 69, 104);
    sellUnsoldHaul(state);
    logCatch(state, 'amber-rockfish', 68, 66, 142, true);
    logCatch(state, 'jade-ling', 124, 114, 268, true);
    logCatch(state, 'ribbon-wrasse', 32, 47, 78);
    state.activePanel = 'ledger';
    ui.setShopTab('rods');
  } else if (shotName === 'worst') {
    state.castIndex = 11;
    state.purseGold = 999999;
    unlockOrTravelSpot(state, 'sunken-lighthouse');
    for (let i = 0; i < 24; i++) logCatch(state, 'sun-oarfish', 196, 168, 520, true);
    state.activePanel = 'ledger';
  }
}
