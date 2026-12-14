// Deterministic PRNG, Harbor Market Orders, and single-source-of-truth ledger math.

import { CASTS_PER_DAY, WEATHERS, getSpotById, getTideForCast, getTimeForCast, getWeatherById } from './config.js';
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

export function generateDayOrders(day = 1) {
  const mult = 1 + (day - 1) * 0.15;
  return [
    { id: 'ord-weight', title: 'Wharf Smokehouse', desc: 'Land 10.0 kg total catch', kind: 'weight', target: 100, progress: 0, bonusGold: Math.round(75 * mult), completed: false, paid: false },
    { id: 'ord-species', title: 'Naturalist Guild', desc: 'Log 3 distinct species today', kind: 'species', target: 3, progress: 0, bonusGold: Math.round(85 * mult), completed: false, paid: false },
    { id: 'ord-trophy', title: 'Harbor Charter', desc: 'Land 1 Trophy specimen', kind: 'trophy', target: 1, progress: 0, bonusGold: Math.round(120 * mult), completed: false, paid: false },
  ];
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
    dayOrders: generateDayOrders(1),
    almanac: {},
    nextCatchUid: 1,
    activePanel: null,
    lastCatch: null,
    muted: false,
    phase: 'idle',
  };
}

export function evaluateOrders(state) {
  let weightSum = 0;
  let trophyCount = 0;
  const speciesSet = new Set();
  for (const e of state.dayLog) {
    weightSum += e.weightDeciKg;
    speciesSet.add(e.speciesId);
    if (e.trophy) trophyCount += 1;
  }
  for (const ord of state.dayOrders) {
    ord.progress = ord.kind === 'weight' ? weightSum : ord.kind === 'species' ? speciesSet.size : trophyCount;
    if (ord.progress >= ord.target) ord.completed = true;
  }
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
    if (!biggestCatch || entry.weightDeciKg > biggestCatch.weightDeciKg || (entry.weightDeciKg === biggestCatch.weightDeciKg && entry.valueGold > biggestCatch.valueGold)) {
      biggestCatch = entry;
    }
  }

  let unpaidOrdersGold = 0;
  let paidOrdersGold = 0;
  let completedOrdersCount = 0;
  for (const ord of state.dayOrders || []) {
    if (ord.completed) {
      completedOrdersCount += 1;
      if (ord.paid) paidOrdersGold += ord.bonusGold;
      else unpaidOrdersGold += ord.bonusGold;
    }
  }

  const dayCatchGold = unsoldGold + soldGold;
  const orderBonusGold = unpaidOrdersGold + paidOrdersGold;
  const dayGrossGold = dayCatchGold + orderBonusGold;
  const dayNetGold = dayGrossGold - state.daySpentGold;
  const pendingClaimGold = unsoldGold + unpaidOrdersGold;

  return {
    catchCount: state.dayLog.length,
    totalWeightDeciKg,
    unsoldCount,
    unsoldGold,
    soldCount,
    soldGold,
    dayCatchGold,
    orderBonusGold,
    unpaidOrdersGold,
    paidOrdersGold,
    completedOrdersCount,
    dayGrossGold,
    daySpentGold: state.daySpentGold,
    dayNetGold,
    pendingClaimGold,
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
    state.almanac[species.id] = { count: 1, bestDeciKg: entry.weightDeciKg, bestLengthCm: entry.lengthCm, bestValueGold: entry.valueGold };
  } else {
    prev.count += 1;
    if (entry.weightDeciKg > prev.bestDeciKg) prev.bestDeciKg = entry.weightDeciKg;
    if (entry.lengthCm > prev.bestLengthCm) prev.bestLengthCm = entry.lengthCm;
    if (entry.valueGold > prev.bestValueGold) prev.bestValueGold = entry.valueGold;
  }

  evaluateOrders(state);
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
  let orderPayout = 0;
  for (const ord of state.dayOrders || []) {
    if (ord.completed && !ord.paid) {
      ord.paid = true;
      orderPayout += ord.bonusGold;
    }
  }
  const totalPayout = payout + orderPayout;
  if (totalPayout > 0) {
    state.purseGold += totalPayout;
    state.lifetimeEarnedGold += totalPayout;
  }
  return { count, payout: totalPayout, fishPayout: payout, orderPayout };
}

export function buyTackleItem(state, category, itemId) {
  const list = category === 'rod' ? RODS : category === 'reel' ? REELS : LURES;
  const item = list.find((it) => it.id === itemId);
  if (!item) return { ok: false, reason: 'missing' };

  const owned = category === 'rod' ? state.ownedRods : category === 'reel' ? state.ownedReels : state.ownedLures;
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
  if (state.castIndex < state.maxCasts) state.castIndex += 1;
  return state.castIndex >= state.maxCasts;
}

export function startNextDay(state, rng) {
  sellUnsoldHaul(state);
  state.day += 1;
  state.castIndex = 0;
  state.daySpentGold = 0;
  state.dayLog = [];
  state.dayOrders = generateDayOrders(state.day);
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
    tide: getTideForCast(state.castIndex),
    weather: getWeatherById(state.weatherId),
    rod: getRodById(state.equippedRodId),
    reel: getReelById(state.equippedReelId),
    lure: getLureById(state.equippedLureId),
    speciesCount: Object.keys(state.almanac).length,
  };
}
