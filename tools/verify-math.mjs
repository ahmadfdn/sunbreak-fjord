// Mathematical & state-machine verification for Sunbreak Fjord (normal play + break-ui stress cases).

import assert from 'node:assert/strict';
import { CASTS_PER_DAY, SPOTS } from '../game/src/config.js';
import { SPECIES, pickSpeciesForCast, rollSpecimenMetrics } from '../game/src/species.js';
import { LURES, REELS, RODS, getEffectiveTackleStats } from '../game/src/tackle.js';
import {
  advanceCastTime,
  buyTackleItem,
  computeLedgerTotals,
  createInitialState,
  createRng,
  formatWeightKg,
  recordCatch,
  sellUnsoldHaul,
  startNextDay,
  unlockOrTravelSpot,
} from '../game/src/state.js';
import { attemptHookset, beginCharge, createWorldSim, releaseCast, stepWorldPhysics } from '../game/src/physics.js';

function assertMathInvariants(state, label) {
  const t = computeLedgerTotals(state);
  const sumWeight = state.dayLog.reduce((s, e) => s + e.weightDeciKg, 0);
  const sumGross = state.dayLog.reduce((s, e) => s + e.valueGold, 0);
  const sumUnsold = state.dayLog.filter((e) => !e.sold).reduce((s, e) => s + e.valueGold, 0);
  const sumSold = state.dayLog.filter((e) => e.sold).reduce((s, e) => s + e.valueGold, 0);

  assert.equal(t.catchCount, state.dayLog.length, `${label}: catchCount mismatch`);
  assert.equal(t.totalWeightDeciKg, sumWeight, `${label}: weight mismatch`);
  assert.equal(t.dayGrossGold, sumGross, `${label}: dayGrossGold mismatch`);
  assert.equal(t.unsoldGold, sumUnsold, `${label}: unsoldGold mismatch`);
  assert.equal(t.soldGold, sumSold, `${label}: soldGold mismatch`);
  assert.equal(t.dayGrossGold, t.unsoldGold + t.soldGold, `${label}: gross != unsold + sold`);
  assert.equal(t.dayNetGold, t.dayGrossGold - t.daySpentGold, `${label}: net != gross - spent`);
  assert.ok(Number.isInteger(t.purseGold) && t.purseGold >= 0, `${label}: purseGold invalid`);
  assert.ok(!Number.isNaN(t.dayNetGold), `${label}: NaN dayNetGold`);
}

function testEconomyAndLedger() {
  const state = createInitialState(42);
  assertMathInvariants(state, 'initial');
  assert.equal(state.maxCasts, CASTS_PER_DAY);

  // Record 3 catches, sell 2, spend on rod, record 1 more
  recordCatch(state, SPECIES[0], { weightDeciKg: 11, lengthCm: 28, valueGold: 26 });
  recordCatch(state, SPECIES[1], { weightDeciKg: 27, lengthCm: 44, valueGold: 52 }, { perfectStrike: true });
  assertMathInvariants(state, 'after 2 catches');

  const sold = sellUnsoldHaul(state);
  assert.equal(sold.count, 2);
  assert.equal(sold.payout, 78);
  assert.equal(state.purseGold, 60 + 78);
  assertMathInvariants(state, 'after sell');

  const rodRes = buyTackleItem(state, 'rod', RODS[1].id);
  assert.equal(rodRes.ok, true);
  assert.equal(state.purseGold, 138 - RODS[1].cost);
  assert.equal(state.daySpentGold, RODS[1].cost);
  assertMathInvariants(state, 'after buying rod');

  recordCatch(state, SPECIES[3], { weightDeciKg: 88, lengthCm: 92, valueGold: 165 });
  const t = computeLedgerTotals(state);
  assert.equal(t.catchCount, 3);
  assert.equal(t.totalWeightDeciKg, 126);
  assert.equal(formatWeightKg(t.totalWeightDeciKg), '12.6 kg');
  assert.equal(t.dayGrossGold, 243);
  assert.equal(t.dayNetGold, 243 - RODS[1].cost);
  assert.equal(t.biggestCatch.speciesId, SPECIES[3].id);

  // Day rollover automatically settles unsold haul
  const prevPurse = state.purseGold;
  const unsoldBefore = t.unsoldGold;
  startNextDay(state, createRng(99));
  assert.equal(state.day, 2);
  assert.equal(state.castIndex, 0);
  assert.equal(state.dayLog.length, 0);
  assert.equal(state.purseGold, prevPurse + unsoldBefore);
  assert.equal(state.daySpentGold, 0);
  assertMathInvariants(state, 'day 2 start');
}

function testPhysicsSimulation() {
  const state = createInitialState(77);
  const world = createWorldSim(77, 1280, 720);

  assert.equal(beginCharge(world, state), true);
  for (let i = 0; i < 15; i++) {
    stepWorldPhysics(world, state, { reelHeld: false, brakeHeld: false, dipPressed: false }, 0.03, 1280, 720, null);
  }
  assert.equal(releaseCast(world, state, 1280, 720, null), true);
  assert.equal(state.phase, 'casting');

  let hooked = false;
  for (let step = 0; step < 800; step++) {
    const fg = world.fight;
    const tRatio = fg ? fg.tension / fg.maxTension : 0;
    const input = {
      reelHeld: state.phase === 'fighting' && fg?.behavior === 'gliding' && tRatio < 0.78,
      brakeHeld: state.phase === 'fighting' && fg?.behavior === 'surging' && tRatio < 0.72,
      dipPressed: state.phase === 'fighting' && fg?.behavior === 'breaching',
    };
    stepWorldPhysics(world, state, input, 0.03, 1280, 720, null);
    if (state.phase === 'strike' && !hooked) {
      hooked = attemptHookset(world, state, 1280, 720, null);
      assert.equal(hooked, true);
    }
    if (hooked && (state.phase === 'caught' || state.phase === 'idle')) break;
  }

  assert.ok(hooked, 'Cast should reach strike and hook a fish');
  assert.equal(state.phase, 'caught', `Expected fish to be caught with disciplined reeling, got ${state.phase}`);
  assert.equal(state.castIndex, 1);
  assert.equal(state.dayLog.length, 1);
  assertMathInvariants(state, 'after simulated fight');
}

function testWorstCaseStress() {
  const state = createInitialState(123);
  state.purseGold = 999999;
  for (const spot of SPOTS) unlockOrTravelSpot(state, spot.id);
  for (const rod of RODS) buyTackleItem(state, 'rod', rod.id);
  for (const reel of REELS) buyTackleItem(state, 'reel', reel.id);
  for (const lure of LURES) buyTackleItem(state, 'lure', lure.id);

  const rng = createRng(555);
  for (let i = 0; i < 60; i++) {
    const sp = SPECIES[i % SPECIES.length];
    const m = rollSpecimenMetrics(sp, { valueMult: 1.25 }, { valueMult: 1.2 }, true, rng);
    recordCatch(state, sp, m, { perfectStrike: true });
    if (i % 7 === 0) sellUnsoldHaul(state);
  }
  assertMathInvariants(state, 'worst-case 60 catches');
  const stats = getEffectiveTackleStats(state);
  assert.ok(stats.tensionCap > 100);
  const picked = pickSpeciesForCast('sunken-lighthouse', 0.8, 'cobalt-dusk', 'glow-squid', 2.0, rng);
  assert.equal(picked.spotId, 'sunken-lighthouse');
  assert.equal(advanceCastTime(state), false);
}

testEconomyAndLedger();
testPhysicsSimulation();
testWorstCaseStress();
console.log('verify-math: all economy, physics, and worst-case invariants passed.');
