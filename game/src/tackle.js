// Rods, reels, lures, and tackle calculation helpers for Sunbreak Fjord.

export const RODS = [
  {
    id: 'ashwood-rod',
    name: 'Ashwood Pier Rod',
    cost: 0,
    castRangeMult: 1.0,
    tensionCapBonus: 0,
    flexStrength: 1.0,
    color: '#9c6639',
    tipColor: '#f0b860',
    description: 'Supple split-ash rod suited for coastal shallows.',
  },
  {
    id: 'birch-fly',
    name: 'Cedar Flex Rod',
    cost: 120,
    castRangeMult: 1.14,
    tensionCapBonus: 12,
    flexStrength: 1.12,
    color: '#b85a3a',
    tipColor: '#ffd478',
    description: 'Longer cedar blank absorbs sudden kelp runs.',
  },
  {
    id: 'glacier-carbon',
    name: 'Glacier Carbon Rod',
    cost: 340,
    castRangeMult: 1.28,
    tensionCapBonus: 26,
    flexStrength: 1.25,
    color: '#467a99',
    tipColor: '#8ae3f7',
    description: 'High-modulus fjord rod built for deep ice drops.',
  },
  {
    id: 'sovereign-splitcane',
    name: 'Sovereign Brass Rod',
    cost: 680,
    castRangeMult: 1.42,
    tensionCapBonus: 42,
    flexStrength: 1.4,
    color: '#c98e38',
    tipColor: '#fff1a8',
    description: 'Masterwork brass-ferrule rod engineered for trench leviathans.',
  },
];

export const REELS = [
  {
    id: 'brass-spool',
    name: 'Harbor Brass Reel',
    cost: 0,
    reelPower: 1.0,
    coolRateMult: 1.0,
    description: 'Reliable single-action drum with light click drag.',
  },
  {
    id: 'kelp-geared',
    name: 'Tidegear Winch',
    cost: 140,
    reelPower: 1.18,
    coolRateMult: 1.15,
    description: '2:1 planetary spool recovers line swiftly in calm windows.',
  },
  {
    id: 'fjord-drag',
    name: 'Arctic Disc Drag',
    cost: 380,
    reelPower: 1.34,
    coolRateMult: 1.32,
    description: 'Sealed cork-and-steel brake sheds surge heat rapidly.',
  },
  {
    id: 'chronometer-winch',
    name: 'Chronometer Winch',
    cost: 740,
    reelPower: 1.54,
    coolRateMult: 1.5,
    description: 'Precision twin-bearing winch for deep pelagic hauls.',
  },
];

export const LURES = [
  {
    id: 'feather-jig',
    name: 'Gulls-Down Jig',
    cost: 0,
    sinkRate: 0.24,
    rarityMult: 1.0,
    biteBonus: 1.12,
    color: '#f5f2e6',
    accent: '#e06346',
    description: 'Light feather jig that dances near bright upper strata.',
  },
  {
    id: 'kelp-spinner',
    name: 'Emerald Spinner',
    cost: 85,
    sinkRate: 0.34,
    rarityMult: 1.18,
    biteBonus: 1.18,
    color: '#47c797',
    accent: '#ffd873',
    description: 'Flashing willow blade that calls wrasse, trout, and ling.',
  },
  {
    id: 'brass-spoon',
    name: 'Sunbreak Spoon',
    cost: 210,
    sinkRate: 0.44,
    rarityMult: 1.34,
    biteBonus: 1.15,
    color: '#ebaa3f',
    accent: '#fff3c4',
    description: 'Heavy hammered brass lure casting far and sinking clean.',
  },
  {
    id: 'glow-squid',
    name: 'Lantern Squid',
    cost: 460,
    sinkRate: 0.56,
    rarityMult: 1.6,
    biteBonus: 1.24,
    color: '#73e8f5',
    accent: '#ff9666',
    description: 'Phosphor deep-trench lure irresistible to sturgeon and oarfish.',
  },
];

export function getRodById(id) {
  return RODS.find((r) => r.id === id) ?? RODS[0];
}

export function getReelById(id) {
  return REELS.find((r) => r.id === id) ?? REELS[0];
}

export function getLureById(id) {
  return LURES.find((l) => l.id === id) ?? LURES[0];
}

export function getEffectiveTackleStats(state) {
  const rod = getRodById(state.equippedRodId);
  const reel = getReelById(state.equippedReelId);
  const lure = getLureById(state.equippedLureId);
  return {
    rod,
    reel,
    lure,
    castRangeMult: rod.castRangeMult,
    tensionCap: 100 + rod.tensionCapBonus,
    reelPower: reel.reelPower * rod.flexStrength,
    coolRateMult: reel.coolRateMult,
    sinkRate: lure.sinkRate,
    rarityMult: lure.rarityMult,
    biteBonus: lure.biteBonus,
  };
}

export function canPurchaseItem(state, category, item) {
  const owned =
    category === 'rod'
      ? state.ownedRods.includes(item.id)
      : category === 'reel'
        ? state.ownedReels.includes(item.id)
        : state.ownedLures.includes(item.id);
  return owned || state.purseGold >= item.cost;
}

export function canUnlockSpot(state, spot) {
  return state.unlockedSpots.includes(spot.id) || state.purseGold >= spot.unlockCost;
}
