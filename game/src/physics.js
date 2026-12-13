// World simulation, cast ballistics, ambient shoal AI, run/rest/breach fight physics, and particles.

import { FIGHT_TUNING, WORLD_LAYOUT, getSpotById, getTimeForCast, getWeatherById } from './config.js';
import { getSpotSpecies, pickSpeciesForCast, rollSpecimenMetrics } from './species.js';
import { advanceCastTime, createRng, recordCatch } from './state.js';
import { getEffectiveTackleStats } from './tackle.js';

export function getPierEdgeX(viewW) {
  return Math.round(viewW * WORLD_LAYOUT.pierRightRatio);
}

export function getWaterlineBaseY(viewH) {
  return Math.round(viewH * WORLD_LAYOUT.waterlineRatio);
}

export function getRodHandlePos(viewW, viewH) {
  const pierX = getPierEdgeX(viewW);
  const waterY = getWaterlineBaseY(viewH);
  return {
    x: pierX + WORLD_LAYOUT.anglerOffsetX + 26,
    y: waterY + WORLD_LAYOUT.pierDeckOffsetY - 40,
  };
}

export function sampleWaveY(x, clock, weather, viewH) {
  const baseY = getWaterlineBaseY(viewH);
  const amp = weather ? weather.waveAmp : 4.2;
  const primary = Math.sin(x * 0.015 + clock * 1.9) * amp;
  const secondary = Math.sin(x * 0.033 - clock * 2.7) * (amp * 0.42);
  const chop = Math.cos(x * 0.068 + clock * 4.1) * (amp * 0.16);
  return baseY + primary + secondary + chop;
}

export function createWorldSim(seed = 42, viewW = 1280, viewH = 720) {
  const rng = createRng(seed + 101);
  const world = {
    clock: 1.4,
    rng,
    charge: 0,
    chargeDir: 1,
    aimBias: 0.55,
    castFlight: null,
    bobber: {
      x: getPierEdgeX(viewW) + 210,
      y: getWaterlineBaseY(viewH) + 80,
      targetX: getPierEdgeX(viewW) + 210,
      depthNorm: 0.35,
      waitTimer: 0,
      nibbleTimer: 0,
      strikeTimer: 0,
      perfectWindow: 0,
      hookedSpecies: null,
      sinkTargetDepth: 0.45,
      bobPhase: 0,
    },
    fight: null,
    ambientFish: [],
    particles: [],
    bubbles: [],
    callouts: [],
    cameraShake: 0,
    rodBend: 0.08,
    anglerLean: 0,
    reelSpinAngle: 0,
    lastSpotId: null,
  };
  populateAmbientShoal(world, 'birch-pier', viewW, viewH);
  seedAmbientBubbles(world, viewW, viewH);
  return world;
}

export function seedAmbientBubbles(world, viewW, viewH) {
  world.bubbles = [];
  const baseY = getWaterlineBaseY(viewH);
  const pierX = getPierEdgeX(viewW);
  for (let i = 0; i < 28; i++) {
    world.bubbles.push({
      x: pierX + 40 + world.rng() * (viewW - pierX - 60),
      y: baseY + 30 + world.rng() * (viewH - baseY - 50),
      r: 1.8 + world.rng() * 3.8,
      vy: 18 + world.rng() * 26,
      wobble: world.rng() * Math.PI * 2,
      alpha: 0.18 + world.rng() * 0.34,
    });
  }
}

export function populateAmbientShoal(world, spotId, viewW, viewH) {
  const speciesList = getSpotSpecies(spotId);
  const baseY = getWaterlineBaseY(viewH);
  const waterSpan = Math.max(200, viewH - baseY - 46);
  const pierX = getPierEdgeX(viewW);
  world.ambientFish = [];
  world.lastSpotId = spotId;

  const count = 12;
  for (let i = 0; i < count; i++) {
    const sp = speciesList[i % speciesList.length];
    const [dMin, dMax] = sp.depthBand;
    const depthNorm = dMin + world.rng() * (dMax - dMin);
    const dir = world.rng() > 0.48 ? 1 : -1;
    const scale = sp.trophy ? 0.85 + world.rng() * 0.25 : 0.48 + world.rng() * 0.38;
    world.ambientFish.push({
      id: i + 1,
      species: sp,
      x: pierX + 90 + world.rng() * (viewW - pierX - 160),
      y: baseY + 28 + depthNorm * waterSpan,
      vx: dir * (22 + world.rng() * 26),
      dir,
      depthNorm,
      scale,
      spinePhase: world.rng() * Math.PI * 2,
      bobOffset: world.rng() * Math.PI * 2,
      curious: false,
      isTarget: false,
    });
  }
}

export function emitParticles(world, type, x, y, count, opts = {}) {
  for (let i = 0; i < count; i++) {
    const angle = opts.angle ?? (-Math.PI / 2 + (world.rng() - 0.5) * (opts.spread ?? 1.5));
    const speed = (opts.minSpeed ?? 60) + world.rng() * (opts.speedSpan ?? 160);
    world.particles.push({
      type,
      x: x + (world.rng() - 0.5) * (opts.jitterX ?? 12),
      y: y + (world.rng() - 0.5) * (opts.jitterY ?? 6),
      vx: Math.cos(angle) * speed + (opts.vxBias ?? 0),
      vy: Math.sin(angle) * speed + (opts.vyBias ?? 0),
      size: (opts.minSize ?? 3) + world.rng() * (opts.sizeSpan ?? 5),
      life: 0,
      maxLife: (opts.minLife ?? 0.45) + world.rng() * (opts.lifeSpan ?? 0.55),
      color: opts.color ?? '#ffffff',
      gravity: opts.gravity ?? (type === 'droplet' || type === 'splash' ? 480 : 0),
    });
  }
}

export function emitRipple(world, x, y, maxRadius = 42, color = 'rgba(245, 252, 255, 0.72)') {
  world.particles.push({
    type: 'ripple',
    x,
    y,
    vx: 0,
    vy: 0,
    size: 6,
    maxRadius,
    life: 0,
    maxLife: 0.9,
    color,
    gravity: 0,
  });
}

export function addCallout(world, text, x, y, color = '#fff7d6') {
  world.callouts.push({
    text,
    x,
    y,
    vy: -34,
    life: 0,
    maxLife: 1.5,
    color,
  });
}

export function beginCharge(world, state) {
  if (state.phase !== 'idle' || state.activePanel) return false;
  if (state.castIndex >= state.maxCasts) {
    state.phase = 'summary';
    state.activePanel = 'summary';
    return false;
  }
  state.phase = 'charging';
  world.charge = 0.08;
  world.chargeDir = 1;
  return true;
}

export function releaseCast(world, state, viewW, viewH, audio) {
  if (state.phase !== 'charging') return false;
  const stats = getEffectiveTackleStats(state);
  const weather = getWeatherById(state.weatherId);
  const pierX = getPierEdgeX(viewW);
  const waterSpanX = Math.max(360, viewW - pierX - 110);
  const minDist = waterSpanX * WORLD_LAYOUT.minCastDistanceRatio;
  const maxDist = Math.min(waterSpanX * 0.94, waterSpanX * WORLD_LAYOUT.maxCastDistanceRatio * stats.castRangeMult);
  const power = Math.max(0.12, Math.min(1, world.charge));
  const targetX = Math.min(
    viewW - 88,
    Math.max(pierX + 95, pierX + minDist + (maxDist - minDist) * power + weather.windX * 48),
  );
  const handle = getRodHandlePos(viewW, viewH);
  const startX = handle.x + 88;
  const startY = handle.y - 44;
  const landingY = sampleWaveY(targetX, world.clock, weather, viewH);

  world.castFlight = {
    startX,
    startY,
    endX: targetX,
    endY: landingY,
    t: 0,
    duration: 0.56 + power * 0.28,
    arcHeight: 92 + power * 105,
  };
  world.bobber.x = startX;
  world.bobber.y = startY;
  world.bobber.targetX = targetX;
  world.bobber.depthNorm = 0.02;
  world.bobber.sinkTargetDepth = Math.min(0.88, 0.22 + power * 0.52 + stats.sinkRate * 0.22);
  world.bobber.hookedSpecies = null;
  state.phase = 'casting';
  audio?.playCastWhoosh();
  return true;
}

export function attemptHookset(world, state, viewW, viewH, audio) {
  if (state.phase === 'nibble') {
    // Pulled slightly early: small ripple, wait resets or misses gently
    addCallout(world, 'Too Early!', world.bobber.x, getWaterlineBaseY(viewH) - 18, '#ffd49b');
    emitRipple(world, world.bobber.x, getWaterlineBaseY(viewH), 34);
    world.bobber.waitTimer = 1.1;
    state.phase = 'sinking';
    return false;
  }
  if (state.phase !== 'strike') return false;

  const species = world.bobber.hookedSpecies;
  if (!species) return false;
  const timeObj = getTimeForCast(state.castIndex);
  const weatherObj = getWeatherById(state.weatherId);
  const perfectStrike = world.bobber.perfectWindow > 0;
  const metrics = rollSpecimenMetrics(species, timeObj, weatherObj, perfectStrike, world.rng);
  const stats = getEffectiveTackleStats(state);
  const pierX = getPierEdgeX(viewW);
  const startDist = Math.max(120, world.bobber.x - pierX);

  world.fight = {
    species,
    metrics,
    perfectStrike,
    behavior: 'gliding',
    behaviorTimer: 1.55,
    tension: 34,
    maxTension: stats.tensionCap,
    stamina: species.stamina,
    maxStamina: species.stamina,
    distance: startDist,
    startDistance: startDist,
    slackTimer: 0,
    fishX: world.bobber.x,
    fishY: world.bobber.y,
    fishAngle: -0.25,
    fishSpinePhase: 0,
    breachArcT: 0,
    breachStartX: world.bobber.x,
    breachStartY: world.bobber.y,
    breachCountered: false,
    surgeWarnTimer: 0,
  };

  state.phase = 'fighting';
  world.cameraShake = perfectStrike ? 7 : 4.5;
  emitParticles(world, 'splash', world.bobber.x, getWaterlineBaseY(viewH), 16, {
    minSpeed: 90,
    speedSpan: 170,
    color: '#eefaff',
  });
  emitRipple(world, world.bobber.x, getWaterlineBaseY(viewH), 56);
  addCallout(
    world,
    perfectStrike ? 'PERFECT HOOKSET!' : 'HOOKED!',
    world.bobber.x,
    getWaterlineBaseY(viewH) - 26,
    perfectStrike ? '#ffe382' : '#ffffff',
  );
  audio?.playStrikeSplash();
  return true;
}

export function stepWorldPhysics(world, state, input, dt, viewW, viewH, audio, onDayFinish) {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  world.clock += clampedDt;
  world.cameraShake = Math.max(0, world.cameraShake - clampedDt * 18);

  if (world.lastSpotId !== state.spotId) {
    populateAmbientShoal(world, state.spotId, viewW, viewH);
    seedAmbientBubbles(world, viewW, viewH);
  }

  const weather = getWeatherById(state.weatherId);
  const spot = getSpotById(state.spotId);
  const stats = getEffectiveTackleStats(state);
  const waterY = getWaterlineBaseY(viewH);
  const waterSpanY = Math.max(200, viewH - waterY - 46);
  const pierX = getPierEdgeX(viewW);

  updateBubblesAndParticles(world, clampedDt, waterY, viewW, viewH);
  updateAmbientFish(world, state, clampedDt, pierX, waterY, waterSpanY, viewW);

  let targetRodBend = 0.08;
  let targetLean = 0;

  if (state.phase === 'charging') {
    world.charge += world.chargeDir * FIGHT_TUNING.chargeSpeed * clampedDt;
    if (world.charge >= 1) {
      world.charge = 1;
      world.chargeDir = -1;
    } else if (world.charge <= 0.1) {
      world.charge = 0.1;
      world.chargeDir = 1;
    }
    targetRodBend = -0.26 * world.charge;
    targetLean = -0.14 * world.charge;
  } else if (state.phase === 'casting' && world.castFlight) {
    const f = world.castFlight;
    f.t += clampedDt / f.duration;
    const p = Math.min(1, f.t);
    const arc = 4 * p * (1 - p) * f.arcHeight;
    world.bobber.x = f.startX + (f.endX - f.startX) * p;
    world.bobber.y = f.startY + (f.endY - f.startY) * p - arc;
    targetRodBend = 0.34 * (1 - p);
    targetLean = 0.12 * (1 - p);

    if (p >= 1) {
      world.castFlight = null;
      const surfaceY = sampleWaveY(world.bobber.x, world.clock, weather, viewH);
      world.bobber.y = surfaceY + 8;
      world.bobber.depthNorm = 0.04;
      world.bobber.waitTimer =
        (FIGHT_TUNING.biteMinDelaySec +
          world.rng() * (FIGHT_TUNING.biteMaxDelaySec - FIGHT_TUNING.biteMinDelaySec)) /
        (weather.biteSpeedMult * stats.biteBonus);
      state.phase = 'sinking';
      emitParticles(world, 'splash', world.bobber.x, surfaceY, 12, {
        minSpeed: 55,
        speedSpan: 110,
        color: '#effaff',
      });
      emitRipple(world, world.bobber.x, surfaceY, 44);
      audio?.playWaterPlop(false);
    }
  } else if (state.phase === 'sinking') {
    world.bobber.bobPhase += clampedDt * 2.8;
    const targetD = world.bobber.sinkTargetDepth;
    world.bobber.depthNorm += (targetD - world.bobber.depthNorm) * Math.min(1, clampedDt * (1.2 + stats.sinkRate * 2));
    world.bobber.y = waterY + 18 + world.bobber.depthNorm * waterSpanY;
    if (input.reelHeld) {
      // Gentle retrieve slowly draws lure closer & shallower
      world.bobber.x = Math.max(pierX + 82, world.bobber.x - 42 * clampedDt);
      world.bobber.depthNorm = Math.max(0.12, world.bobber.depthNorm - 0.06 * clampedDt);
      world.reelSpinAngle += clampedDt * 8;
    }
    world.bobber.waitTimer -= clampedDt;
    if (world.bobber.waitTimer <= 0) {
      const timeObj = getTimeForCast(state.castIndex);
      const picked = pickSpeciesForCast(
        spot.id,
        world.bobber.depthNorm,
        timeObj.id,
        stats.lure.id,
        timeObj.rareMult * stats.rarityMult,
        world.rng,
      );
      world.bobber.hookedSpecies = picked;
      world.bobber.nibbleTimer = FIGHT_TUNING.nibbleDurationSec;
      state.phase = 'nibble';
      emitRipple(world, world.bobber.x, sampleWaveY(world.bobber.x, world.clock, weather, viewH), 28);
      audio?.playNibbleTick();
    }
  } else if (state.phase === 'nibble') {
    world.bobber.bobPhase += clampedDt * 8.5;
    world.bobber.nibbleTimer -= clampedDt;
    world.bobber.y = waterY + 18 + world.bobber.depthNorm * waterSpanY + Math.sin(world.clock * 24) * 4;
    if (Math.floor((world.bobber.nibbleTimer + clampedDt) * 3) !== Math.floor(world.bobber.nibbleTimer * 3)) {
      emitRipple(world, world.bobber.x, sampleWaveY(world.bobber.x, world.clock, weather, viewH), 26);
    }
    if (world.bobber.nibbleTimer <= 0) {
      world.bobber.strikeTimer = FIGHT_TUNING.strikeWindowSec;
      world.bobber.perfectWindow = FIGHT_TUNING.perfectStrikeWindowSec;
      state.phase = 'strike';
      const surfaceY = sampleWaveY(world.bobber.x, world.clock, weather, viewH);
      emitParticles(world, 'splash', world.bobber.x, surfaceY, 10, {
        minSpeed: 70,
        speedSpan: 110,
      });
      emitRipple(world, world.bobber.x, surfaceY, 50, 'rgba(255, 224, 125, 0.92)');
      audio?.playWaterPlop(true);
    }
  } else if (state.phase === 'strike') {
    world.bobber.strikeTimer -= clampedDt;
    world.bobber.perfectWindow = Math.max(0, world.bobber.perfectWindow - clampedDt);
    world.bobber.y = waterY + 26 + world.bobber.depthNorm * waterSpanY + Math.sin(world.clock * 32) * 6;
    targetRodBend = 0.24;
    if (world.bobber.strikeTimer <= 0) {
      // Missed strike
      addCallout(world, 'Bite Slipped!', world.bobber.x, waterY - 22, '#ffd0a1');
      finishCastAndAdvance(world, state, 'idle', onDayFinish);
    }
  } else if (state.phase === 'fighting' && world.fight) {
    const fg = world.fight;
    fg.behaviorTimer -= clampedDt;
    fg.fishSpinePhase += clampedDt * (fg.behavior === 'surging' ? 16 : fg.behavior === 'breaching' ? 14 : 7.5);

    if (fg.behaviorTimer <= 0) {
      const roll = world.rng();
      if (fg.behavior === 'gliding') {
        if (roll < fg.species.breachChance && fg.distance > 110) {
          fg.behavior = 'breaching';
          fg.behaviorTimer = FIGHT_TUNING.breachCounterWindowSec;
          fg.breachArcT = 0;
          fg.breachStartX = fg.fishX;
          fg.breachStartY = Math.max(waterY + 46, fg.fishY);
          fg.breachCountered = false;
          emitParticles(world, 'splash', fg.fishX, waterY, 18, { minSpeed: 100, speedSpan: 190 });
          emitRipple(world, fg.fishX, waterY, 64);
          audio?.playBreachSplash();
        } else {
          fg.behavior = 'surging';
          fg.behaviorTimer = 1.2 + world.rng() * 1.1;
          addCallout(world, 'SURGE — EASE!', fg.fishX, Math.max(waterY + 26, fg.fishY - 34), '#ffbe82');
        }
      } else {
        fg.behavior = 'gliding';
        fg.behaviorTimer = 1.55 + world.rng() * 1.1;
      }
    }

    const reeling = Boolean(input.reelHeld);
    const dragBrake = Boolean(input.brakeHeld);
    const dipCounter = Boolean(input.dipPressed || input.brakeHeld);

    if (fg.behavior === 'gliding') {
      if (reeling) {
        fg.tension += (FIGHT_TUNING.tensionRiseBase * 0.48) * clampedDt;
        fg.distance -= (82 * stats.reelPower) * clampedDt;
        fg.stamina -= (18 * stats.reelPower) * clampedDt;
        world.reelSpinAngle += clampedDt * 13;
      } else {
        fg.tension -= (FIGHT_TUNING.tensionCoolBase * stats.coolRateMult) * clampedDt;
        fg.distance += 8 * clampedDt;
      }
      fg.fishX = pierX + fg.distance;
      const targetFishY = waterY + 42 + (fg.distance / Math.max(200, fg.startDistance)) * waterSpanY * 0.56;
      fg.fishY += (targetFishY - fg.fishY) * Math.min(1, clampedDt * 4) + Math.sin(world.clock * 4) * 18 * clampedDt;
      fg.fishAngle = reeling ? Math.PI + 0.12 : Math.PI - 0.18;
    } else if (fg.behavior === 'surging') {
      const surgeForce = fg.species.surgePower;
      if (reeling) {
        // Fighting directly into a surge spikes tension fast
        fg.tension += (FIGHT_TUNING.tensionRiseBase * 1.65 * surgeForce) * clampedDt;
        fg.distance -= 14 * clampedDt;
        world.reelSpinAngle += clampedDt * 5;
      } else if (dragBrake) {
        fg.tension += (fg.tension > 58 ? -12 : 4) * clampedDt;
        fg.distance += (14 * surgeForce) * clampedDt;
        fg.stamina -= 19 * clampedDt;
      } else {
        fg.tension -= (FIGHT_TUNING.tensionCoolBase * stats.coolRateMult) * clampedDt;
        fg.distance += (36 * surgeForce) * clampedDt;
        fg.stamina -= 7 * clampedDt;
      }
      fg.distance = Math.min(viewW - pierX - 66, fg.distance);
      fg.fishX = pierX + fg.distance;
      fg.fishY += Math.sin(world.clock * 11) * 44 * clampedDt;
      fg.fishY = Math.max(waterY + 34, Math.min(viewH - 54, fg.fishY));
      fg.fishAngle = 0.08 * Math.sin(world.clock * 14);
      if (world.rng() < 0.45) {
        emitParticles(world, 'wake', fg.fishX - 18, fg.fishY, 1, {
          angle: Math.PI,
          minSpeed: 30,
          speedSpan: 50,
          minSize: 3,
          sizeSpan: 4,
          color: 'rgba(218, 252, 255, 0.55)',
          gravity: -15,
        });
      }
    } else if (fg.behavior === 'breaching') {
      fg.breachArcT = Math.min(1, fg.breachArcT + clampedDt / FIGHT_TUNING.breachCounterWindowSec);
      const arcSin = Math.sin(fg.breachArcT * Math.PI);
      fg.fishX = fg.breachStartX - fg.breachArcT * 46;
      fg.fishY = waterY + 26 - arcSin * 118;
      fg.fishAngle = Math.PI + (fg.breachArcT - 0.5) * 1.4;

      if (dipCounter && !fg.breachCountered) {
        fg.breachCountered = true;
        fg.stamina -= 26;
        fg.tension = Math.max(18, fg.tension - 16);
        fg.distance = Math.max(30, fg.distance - 36);
        addCallout(world, 'TIP DIPPED! -STAMINA', fg.fishX, fg.fishY - 24, '#9ff7cb');
      } else if (reeling) {
        fg.tension += (FIGHT_TUNING.tensionRiseBase * 1.35) * clampedDt;
      } else if (!fg.breachCountered) {
        fg.tension += (FIGHT_TUNING.tensionRiseBase * 0.55) * clampedDt;
      }

      if (fg.breachArcT >= 1) {
        emitParticles(world, 'splash', fg.fishX, waterY, 14, { minSpeed: 70, speedSpan: 130 });
        emitRipple(world, fg.fishX, waterY, 54);
        fg.behavior = 'gliding';
        fg.behaviorTimer = 1.65;
      }
    }

    fg.tension = Math.max(0, fg.tension);
    fg.stamina = Math.max(0, fg.stamina);
    if (fg.tension < 6) {
      fg.slackTimer += clampedDt;
    } else {
      fg.slackTimer = Math.max(0, fg.slackTimer - clampedDt * 2);
    }

    const tensionRatio = Math.min(1, fg.tension / fg.maxTension);
    targetRodBend = 0.25 + tensionRatio * 0.65 + (dipCounter ? -0.18 : 0);
    targetLean = -0.14 - tensionRatio * 0.22;
    audio?.updateFightAudio(reeling, tensionRatio, fg.behavior);

    if (fg.tension >= fg.maxTension) {
      world.cameraShake = 9;
      addCallout(world, 'LINE SNAPPED!', fg.fishX, Math.max(waterY - 24, fg.fishY - 28), '#ff9c8a');
      audio?.playSnapTwang();
      world.fight = null;
      finishCastAndAdvance(world, state, 'escaped', onDayFinish);
    } else if (fg.slackTimer >= FIGHT_TUNING.slackEscapeSec) {
      addCallout(world, 'SLACK — HOOK SLIPPED', fg.fishX, Math.max(waterY - 24, fg.fishY - 28), '#ffd59c');
      world.fight = null;
      finishCastAndAdvance(world, state, 'escaped', onDayFinish);
    } else if (fg.distance <= 32 || fg.stamina <= 0) {
      const landed = recordCatch(state, fg.species, fg.metrics, { perfectStrike: fg.perfectStrike });
      emitParticles(world, 'splash', pierX + 36, waterY, 22, { minSpeed: 90, speedSpan: 190 });
      emitParticles(world, 'sparkle', pierX + 40, waterY - 24, 16, {
        minSpeed: 40,
        speedSpan: 110,
        color: '#ffe484',
        gravity: 40,
      });
      emitRipple(world, pierX + 36, waterY, 68, 'rgba(255, 228, 132, 0.85)');
      world.cameraShake = fg.species.trophy ? 8 : 5;
      audio?.playCatchChord(fg.species.trophy);
      world.fight = null;
      finishCastAndAdvance(world, state, 'caught', onDayFinish, landed);
    }
  }

  world.rodBend += (targetRodBend - world.rodBend) * Math.min(1, clampedDt * 11);
  world.anglerLean += (targetLean - world.anglerLean) * Math.min(1, clampedDt * 8);
}

function finishCastAndAdvance(world, state, resultPhase, onDayFinish, landedCatch = null) {
  const dayFinished = advanceCastTime(state);
  if (resultPhase === 'caught' && landedCatch) {
    state.phase = 'caught';
  } else if (dayFinished) {
    state.phase = 'summary';
    state.activePanel = 'summary';
    onDayFinish?.();
  } else {
    state.phase = 'idle';
  }
}

function updateBubblesAndParticles(world, dt, waterY, viewW, viewH) {
  const pierX = getPierEdgeX(viewW);
  for (const b of world.bubbles) {
    b.y -= b.vy * dt;
    b.x += Math.sin(world.clock * 2.4 + b.wobble) * 10 * dt;
    if (b.y < waterY + 10) {
      b.y = viewH - 18 - world.rng() * 30;
      b.x = pierX + 40 + world.rng() * (viewW - pierX - 60);
    }
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      world.particles.splice(i, 1);
      continue;
    }
    if (p.type !== 'ripple') {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  for (let i = world.callouts.length - 1; i >= 0; i--) {
    const c = world.callouts[i];
    c.life += dt;
    c.y += c.vy * dt;
    c.vy *= 0.96;
    if (c.life >= c.maxLife) world.callouts.splice(i, 1);
  }
}

function updateAmbientFish(world, state, dt, pierX, waterY, waterSpanY, viewW) {
  const bobberActive = state.phase === 'sinking' || state.phase === 'nibble' || state.phase === 'strike';
  for (const fish of world.ambientFish) {
    fish.spinePhase += dt * (fish.curious ? 8.5 : 4.2);
    if (bobberActive && Math.abs(fish.x - world.bobber.x) < 170 && Math.abs(fish.y - world.bobber.y) < 120) {
      fish.curious = true;
      const dx = world.bobber.x - fish.x;
      const dy = world.bobber.y - fish.y;
      fish.dir = dx >= 0 ? 1 : -1;
      fish.x += Math.sign(dx) * Math.min(Math.abs(dx), 36 * dt);
      fish.y += Math.sign(dy) * Math.min(Math.abs(dy), 26 * dt);
    } else {
      fish.curious = false;
      fish.x += fish.vx * dt;
      fish.y += Math.sin(world.clock * 1.3 + fish.bobOffset) * 8 * dt;
      if (fish.x < pierX + 64) {
        fish.x = pierX + 64;
        fish.vx = Math.abs(fish.vx);
        fish.dir = 1;
      } else if (fish.x > viewW - 56) {
        fish.x = viewW - 56;
        fish.vx = -Math.abs(fish.vx);
        fish.dir = -1;
      }
      const minY = waterY + 28;
      const maxY = waterY + waterSpanY - 12;
      fish.y = Math.max(minY, Math.min(maxY, fish.y));
    }
  }
}
