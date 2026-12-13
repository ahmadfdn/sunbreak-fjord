// Deterministic PRNG, single-source-of-truth state, and ledger math helpers.

import { CASTS_PER_DAY, WEATHERS, getSpotById, getTimeForCast, getWeatherById } from './config.js';
import { getSpeciesById } from './species.js';
import { LURES, REELS, RODS, getLureById, getReelById, getRodById } from './tackle.js';

export function createRng(seed) {
  let a = (Number(seed) || 42) >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialState(seed = 42) {
  const rng = createRng(seed);
  const weather = WEATHERS[Math.floor(rng() * WEATHERS.length)];
  return {
    seed: Number(seed) || 42,
    day: 1,
    castIndex: 0,
    maxCasts: CASTS_PER_DAY,
    spotId: 'birch-pier',
    weatherId: weather.id,
    purseGold: 60,
    lifetimeEarnedGold: 0,
    lifetimeSpentGold: 0,
    daySpentGold: 0,
    equippedRodId: 'ashwood-rod',
    equippedReelId: 'brass-spool',
    equippedLureId: 'feather-jig',
    ownedRods: ['ashwood-rod'],
    ownedReels: ['brass-spool'],
    ownedLures: ['feather-jig'],
    unlockedSpots: ['birch-pier'],
    dayLog: [],
    almanac: {},
    nextCatchUid: 1,
    activePanel: null, // null | 'ledger' | 'shop' | 'summary'
    lastCatch: null,
    statusBanner: null,
    muted: false,
    phase: 'idle', // idle | charging | casting | sinking | nibble | strike | fighting | caught | escaped | summary
  };
}

export function computeLedgerTotals(state) {
  let totalWeightDeciKg = 0;
  let unsoldCount = 0;
  let unsoldGold = 0;
  let soldCount = 0;
  let soldGold = 0;
  let trophyCount = 0;
  let biggestCatch = null;
  const distinctSpecies = new Set();

  for (const entry of state.dayLog) {
    totalWeightDeciKg += entry.weightDeciKg;
    distinctSpecies.add(entry.speciesId);
    if (entry.trophy) trophyCount += 1;
    if (entry.sold) {
      soldCount += 1;
      soldGold += entry.valueGold;
    } else {
      unsoldCount += 1;
      unsoldGold += entry.valueGold;
    }
    if (
      !biggestCatch ||
      entry.weightDeciKg > biggestCatch.weightDeciKg ||
      (entry.weightDeciKg === biggestCatch.weightDeciKg && entry.valueGold > biggestCatch.valueGold)
    ) {
      biggestCatch = entry;
    }
  }

  const dayGrossGold = unsoldGold + soldGold;
  const dayNetGold = dayGrossGold - state.daySpentGold;

  return {
    catchCount: state.dayLog.length,
    totalWeightDeciKg,
    unsoldCount,
    unsoldGold,
    soldCount,
    soldGold,
    dayGrossGold,
    daySpentGold: state.daySpentGold,
    dayNetGold,
    purseGold: state.purseGold,
    trophyCount,
    uniqueSpeciesToday: distinctSpecies.size,
    almanacCount: Object.keys(state.almanac).length,
    biggestCatch,
  };
}

export function formatWeightKg(deciKg) {
  return `${(deciKg / 10).toFixed(1)} kg`;
}

export function recordCatch(state, species, metrics, extra = {}) {
  const spot = getSpotById(state.spotId);
  const time = getTimeForCast(state.castIndex);
  const entry = {
    uid: state.nextCatchUid++,
    speciesId: species.id,
    name: species.name,
    rarity: species.rarity,
    trophy: Boolean(species.trophy),
    spotId: spot.id,
    spotName: spot.name,
    timeName: time.name,
    weightDeciKg: metrics.weightDeciKg,
    lengthCm: metrics.lengthCm,
    valueGold: metrics.valueGold,
    perfectStrike: Boolean(extra.perfectStrike),
    sold: false,
  };
  state.dayLog.push(entry);
  state.lastCatch = entry;

  const prev = state.almanac[species.id];
  if (!prev) {
    state.almanac[species.id] = {
      count: 1,
      bestDeciKg: entry.weightDeciKg,
      bestLengthCm: entry.lengthCm,
      bestValueGold: entry.valueGold,
    };
  } else {
    prev.count += 1;
    if (entry.weightDeciKg > prev.bestDeciKg) prev.bestDeciKg = entry.weightDeciKg;
    if (entry.lengthCm > prev.bestLengthCm) prev.bestLengthCm = entry.lengthCm;
    if (entry.valueGold > prev.bestValueGold) prev.bestValueGold = entry.valueGold;
  }

  return entry;
}

export function sellUnsoldHaul(state) {
  let payout = 0;
  let count = 0;
  for (const entry of state.dayLog) {
    if (!entry.sold) {
      entry.sold = true;
      payout += entry.valueGold;
      count += 1;
    }
  }
  if (count > 0) {
    state.purseGold += payout;
    state.lifetimeEarnedGold += payout;
  }
  return { count, payout };
}

export function buyTackleItem(state, category, itemId) {
  const list = category === 'rod' ? RODS : category === 'reel' ? REELS : LURES;
  const item = list.find((it) => it.id === itemId);
  if (!item) return { ok: false, reason: 'missing' };

  const owned =
    category === 'rod'
      ? state.ownedRods
      : category === 'reel'
        ? state.ownedReels
        : state.ownedLures;

  if (!owned.includes(item.id)) {
    if (state.purseGold < item.cost) return { ok: false, reason: 'funds' };
    state.purseGold -= item.cost;
    state.daySpentGold += item.cost;
    state.lifetimeSpentGold += item.cost;
    owned.push(item.id);
  }

  if (category === 'rod') state.equippedRodId = item.id;
  else if (category === 'reel') state.equippedReelId = item.id;
  else state.equippedLureId = item.id;

  return { ok: true, item };
}

export function unlockOrTravelSpot(state, spotId) {
  const spot = getSpotById(spotId);
  if (!state.unlockedSpots.includes(spot.id)) {
    if (state.purseGold < spot.unlockCost) return { ok: false, reason: 'funds' };
    state.purseGold -= spot.unlockCost;
    state.daySpentGold += spot.unlockCost;
    state.lifetimeSpentGold += spot.unlockCost;
    state.unlockedSpots.push(spot.id);
  }
  state.spotId = spot.id;
  return { ok: true, spot };
}

export function advanceCastTime(state) {
  if (state.castIndex < state.maxCasts) {
    state.castIndex += 1;
  }
  return state.castIndex >= state.maxCasts;
}

export function startNextDay(state, rng) {
  // Settle any unsold haul automatically at wharf closing before clearing the day ledger.
  sellUnsoldHaul(state);
  state.day += 1;
  state.castIndex = 0;
  state.daySpentGold = 0;
  state.dayLog = [];
  state.lastCatch = null;
  state.activePanel = null;
  state.phase = 'idle';
  const weather = WEATHERS[Math.floor((rng ? rng() : Math.random()) * WEATHERS.length)];
  state.weatherId = weather.id;
}

export function getActiveGearLabels(state) {
  return {
    spot: getSpotById(state.spotId),
    time: getTimeForCast(state.castIndex),
    weather: getWeatherById(state.weatherId),
    rod: getRodById(state.equippedRodId),
    reel: getReelById(state.equippedReelId),
    lure: getLureById(state.equippedLureId),
    speciesCount: Object.keys(state.almanac).length,
    sampleSpecies: getSpeciesById(state.dayLog[0]?.speciesId ?? 'silver-sprat'),
  };
}
