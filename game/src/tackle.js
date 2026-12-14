// Rods, reels, lures, and tackle calculation helpers for Sunbreak Fjord.

function gear(id, name, cost, description, props) {
  return { id, name, cost, description, ...props };
}

export const RODS = [
  gear('ashwood-rod', 'Ashwood Pier Rod', 0, 'Supple split-ash rod suited for coastal shallows.', { castRangeMult: 1.0, tensionCapBonus: 0, flexStrength: 1.0, color: '#9c6639', tipColor: '#f0b860' }),
  gear('birch-fly', 'Cedar Flex Rod', 120, 'Longer cedar blank absorbs sudden kelp runs.', { castRangeMult: 1.14, tensionCapBonus: 12, flexStrength: 1.12, color: '#b85a3a', tipColor: '#ffd478' }),
  gear('glacier-carbon', 'Glacier Carbon Rod', 340, 'High-modulus fjord rod built for deep ice drops.', { castRangeMult: 1.28, tensionCapBonus: 26, flexStrength: 1.25, color: '#467a99', tipColor: '#8ae3f7' }),
  gear('sovereign-splitcane', 'Sovereign Brass Rod', 680, 'Masterwork brass-ferrule rod engineered for trench leviathans.', { castRangeMult: 1.42, tensionCapBonus: 42, flexStrength: 1.4, color: '#c98e38', tipColor: '#fff1a8' }),
];

export const REELS = [
  gear('brass-spool', 'Harbor Brass Reel', 0, 'Reliable single-action drum with light click drag.', { reelPower: 1.0, coolRateMult: 1.0 }),
  gear('kelp-geared', 'Tidegear Winch', 140, '2:1 planetary spool recovers line swiftly in calm windows.', { reelPower: 1.18, coolRateMult: 1.15 }),
  gear('fjord-drag', 'Arctic Disc Drag', 380, 'Sealed cork-and-steel brake sheds surge heat rapidly.', { reelPower: 1.34, coolRateMult: 1.32 }),
  gear('chronometer-winch', 'Chronometer Winch', 740, 'Precision twin-bearing winch for deep pelagic hauls.', { reelPower: 1.54, coolRateMult: 1.5 }),
];

export const LURES = [
  gear('feather-jig', 'Gulls-Down Jig', 0, 'Light feather jig that dances near bright upper strata.', { sinkRate: 0.24, rarityMult: 1.0, biteBonus: 1.12, color: '#f5f2e6', accent: '#e06346' }),
  gear('kelp-spinner', 'Emerald Spinner', 85, 'Flashing willow blade that calls wrasse, trout, and ling.', { sinkRate: 0.34, rarityMult: 1.18, biteBonus: 1.18, color: '#47c797', accent: '#ffd873' }),
  gear('brass-spoon', 'Sunbreak Spoon', 210, 'Heavy hammered brass lure casting far and sinking clean.', { sinkRate: 0.44, rarityMult: 1.34, biteBonus: 1.15, color: '#ebaa3f', accent: '#fff3c4' }),
  gear('glow-squid', 'Lantern Squid', 460, 'Phosphor deep-trench lure irresistible to sturgeon and oarfish.', { sinkRate: 0.56, rarityMult: 1.6, biteBonus: 1.24, color: '#73e8f5', accent: '#ff9666' }),
];

export function getRodById(id) { return RODS.find((r) => r.id === id) ?? RODS[0]; }
export function getReelById(id) { return REELS.find((r) => r.id === id) ?? REELS[0]; }
export function getLureById(id) { return LURES.find((l) => l.id === id) ?? LURES[0]; }

export function getEffectiveTackleStats(state) {
  const rod = getRodById(state.equippedRodId);
  const reel = getReelById(state.equippedReelId);
  const lure = getLureById(state.equippedLureId);
  return {
    rod, reel, lure,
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
  const owned = category === 'rod' ? state.ownedRods : category === 'reel' ? state.ownedReels : state.ownedLures;
  return owned.includes(item.id) || state.purseGold >= item.cost;
}

export function canUnlockSpot(state, spot) {
  return state.unlockedSpots.includes(spot.id) || state.purseGold >= spot.unlockCost;
}
