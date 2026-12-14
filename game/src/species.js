// 20 original fjord species with spot/time/lure affinities, fight traits, and anatomical palettes.

function defineSpecies(
  id, name, spotId, rarity, trophy, depthBand, preferredTimes, preferredLures,
  [minDeciKg, maxDeciKg], [minLengthCm, maxLengthCm], baseValue,
  [stamina, surgePower, breachChance], [bodyShape, tailShape],
  [back, flank, belly, fin, accent, pattern],
) {
  return {
    id, name, spotId, rarity, trophy, depthBand, preferredTimes, preferredLures,
    minDeciKg, maxDeciKg, minLengthCm, maxLengthCm, baseValue,
    stamina, surgePower, breachChance, bodyShape, tailShape,
    palette: { back, flank, belly, fin, accent, pattern },
  };
}

export const SPECIES = [
  // Birch Pier (5)
  defineSpecies('silver-sprat', 'Silver Fjord Sprat', 'birch-pier', 'Common', false, [0.14, 0.42], ['morning', 'high-sun'], ['feather-jig', 'brass-spoon'], [6, 14], [20, 34], 22, [54, 0.85, 0.08], ['sleek', 'forked'], ['#417d9a', '#b5dae6', '#f2f8fa', '#7cb5c9', '#e2f3f7', 'sheen']),
  defineSpecies('birch-trout', 'Speckled Birch Trout', 'birch-pier', 'Common', false, [0.22, 0.58], ['morning', 'amber-ebb'], ['feather-jig', 'kelp-spinner'], [15, 34], [34, 54], 44, [74, 1.0, 0.24], ['trout', 'fan'], ['#3e6d5d', '#c7b887', '#f5ebd1', '#d47f4a', '#d94f3d', 'speckled']),
  defineSpecies('tidepool-sea-trout', 'Tidepool Sea-Trout', 'birch-pier', 'Common', false, [0.16, 0.48], ['high-sun', 'morning'], ['feather-jig', 'kelp-spinner'], [18, 38], [38, 58], 48, [78, 1.04, 0.28], ['trout', 'forked'], ['#336878', '#9bc9c7', '#f5f2e6', '#d88e52', '#ffd178', 'speckled']),
  defineSpecies('copper-char', 'Copperstream Grayling', 'birch-pier', 'Uncommon', false, [0.35, 0.72], ['high-sun', 'amber-ebb'], ['kelp-spinner', 'brass-spoon'], [24, 48], [42, 64], 68, [92, 1.12, 0.28], ['sail', 'forked'], ['#566485', '#d8a67c', '#f9e7cf', '#d97b43', '#6ec4c7', 'bars']),
  defineSpecies('gilded-salmon', 'Gilded Fjord Salmon', 'birch-pier', 'Trophy', true, [0.42, 0.84], ['amber-ebb', 'morning'], ['brass-spoon', 'kelp-spinner'], [54, 108], [72, 106], 135, [130, 1.32, 0.46], ['salmon', 'forked'], ['#2d5c6e', '#e5a84c', '#fcedc7', '#d66838', '#ffd978', 'gilded']),

  // Kelp Sound (5)
  defineSpecies('ribbon-wrasse', 'Emerald Ribbon Wrasse', 'kelp-sound', 'Common', false, [0.18, 0.50], ['morning', 'high-sun'], ['kelp-spinner', 'feather-jig'], [16, 35], [32, 50], 56, [82, 1.05, 0.14], ['deep', 'fan'], ['#1d6958', '#45b58a', '#d2f0d4', '#e89d41', '#7ff0d2', 'stripes']),
  defineSpecies('moonstone-scup', 'Moonstone Kelp Perch', 'kelp-sound', 'Common', false, [0.22, 0.56], ['morning', 'cobalt-dusk'], ['feather-jig', 'kelp-spinner'], [20, 42], [34, 52], 64, [86, 1.08, 0.16], ['deep', 'forked'], ['#34637a', '#7eb5c9', '#edf5f7', '#e0a458', '#ffe399', 'bars']),
  defineSpecies('reef-pollock', 'Tidecrest Pollock', 'kelp-sound', 'Common', false, [0.32, 0.68], ['high-sun', 'amber-ebb'], ['brass-spoon', 'kelp-spinner'], [28, 62], [48, 76], 82, [105, 1.18, 0.20], ['salmon', 'forked'], ['#234a54', '#75a39e', '#e4eeea', '#52807a', '#b7dcd4', 'sheen']),
  defineSpecies('amber-rockfish', 'Sunlit Amber Rockfish', 'kelp-sound', 'Uncommon', false, [0.46, 0.85], ['amber-ebb', 'cobalt-dusk'], ['kelp-spinner', 'glow-squid'], [38, 76], [46, 72], 112, [118, 1.24, 0.16], ['deep', 'fan'], ['#943a2b', '#e07a3f', '#fae0b4', '#e5a84c', '#ffd36b', 'bars']),
  defineSpecies('jade-ling', 'Jade Kelp Ling', 'kelp-sound', 'Trophy', true, [0.55, 0.90], ['amber-ebb', 'cobalt-dusk'], ['kelp-spinner', 'glow-squid'], [72, 138], [84, 122], 195, [152, 1.38, 0.36], ['long', 'fan'], ['#144d47', '#2ea889', '#c6f0df', '#4cd6aa', '#ffe184', 'speckled']),

  // Glacier Shelf (5)
  defineSpecies('frost-smelt', 'Crystal Frost Smelt', 'glacier-shelf', 'Common', false, [0.16, 0.48], ['morning', 'high-sun'], ['feather-jig', 'brass-spoon'], [14, 32], [30, 48], 74, [88, 1.08, 0.18], ['sleek', 'forked'], ['#327ba8', '#9be2f5', '#f2fbff', '#7cd1eb', '#ffffff', 'sheen']),
  defineSpecies('ice-veil-sculpin', 'Ice-Veil Glacier Sculpin', 'glacier-shelf', 'Common', false, [0.38, 0.76], ['high-sun', 'cobalt-dusk'], ['kelp-spinner', 'glow-squid'], [24, 48], [38, 58], 96, [102, 1.16, 0.12], ['deep', 'fan'], ['#2d5678', '#6da7cc', '#e1f4fc', '#5bb8d9', '#b8f2ff', 'bars']),
  defineSpecies('frostfin-char', 'Frostfin Arctic Char', 'glacier-shelf', 'Uncommon', false, [0.28, 0.68], ['morning', 'amber-ebb'], ['brass-spoon', 'glow-squid'], [36, 78], [52, 82], 138, [128, 1.28, 0.34], ['trout', 'forked'], ['#1e5078', '#64b8d9', '#f4996c', '#e86843', '#ffe9b8', 'speckled']),
  defineSpecies('azure-halibut', 'Glacier Wing Flounder', 'glacier-shelf', 'Rare', false, [0.58, 0.90], ['high-sun', 'cobalt-dusk'], ['glow-squid', 'kelp-spinner'], [62, 118], [64, 96], 185, [148, 1.34, 0.10], ['deep', 'fan'], ['#2d4b6e', '#7ea6cc', '#dcebf7', '#5280a8', '#b8e2f8', 'stripes']),
  defineSpecies('crown-sturgeon', 'Glacier Crown Sturgeon', 'glacier-shelf', 'Trophy', true, [0.60, 0.92], ['amber-ebb', 'cobalt-dusk'], ['glow-squid', 'brass-spoon'], [98, 176], [102, 146], 265, [178, 1.46, 0.42], ['sturgeon', 'shark'], ['#223e5e', '#6792b5', '#dae9f2', '#9ecfe8', '#f7d883', 'armored']),

  // Sunken Lighthouse (5)
  defineSpecies('lantern-mackerel', 'Lanternback Mackerel', 'sunken-lighthouse', 'Common', false, [0.18, 0.54], ['amber-ebb', 'cobalt-dusk'], ['brass-spoon', 'glow-squid'], [24, 52], [42, 68], 116, [112, 1.25, 0.28], ['sleek', 'forked'], ['#1b355c', '#4682b4', '#d7ecf7', '#f0b85b', '#ffd978', 'stripes']),
  defineSpecies('gilded-cutlass', 'Gilded Trench Cutlass', 'sunken-lighthouse', 'Uncommon', false, [0.28, 0.68], ['cobalt-dusk', 'amber-ebb'], ['brass-spoon', 'glow-squid'], [40, 82], [68, 108], 164, [138, 1.35, 0.34], ['long', 'forked'], ['#254166', '#8ec2de', '#f2f7fa', '#e5a84c', '#ffe78a', 'gilded']),
  defineSpecies('cobalt-dorado', 'Cobalt Crest Dorado', 'sunken-lighthouse', 'Rare', false, [0.30, 0.72], ['high-sun', 'amber-ebb'], ['brass-spoon', 'kelp-spinner'], [58, 112], [76, 115], 215, [158, 1.42, 0.52], ['sail', 'forked'], ['#1e4a8a', '#45b6c4', '#f2ca52', '#f0943e', '#ffe77a', 'gilded']),
  defineSpecies('beacon-grenadier', 'Brass-Eye Grenadier', 'sunken-lighthouse', 'Rare', false, [0.58, 0.90], ['cobalt-dusk', 'morning'], ['glow-squid', 'kelp-spinner'], [72, 132], [78, 116], 245, [168, 1.40, 0.14], ['deep', 'fan'], ['#242347', '#53588f', '#9ba9d4', '#d9964e', '#ffcf70', 'luminous']),
  defineSpecies('sun-oarfish', 'Sovereign Sun-Oarfish', 'sunken-lighthouse', 'Trophy', true, [0.64, 0.94], ['cobalt-dusk', 'amber-ebb'], ['glow-squid', 'brass-spoon'], [114, 196], [122, 168], 340, [205, 1.54, 0.48], ['long', 'ribbon'], ['#1b3b6f', '#9fd7f0', '#f4f8ff', '#eb4d3d', '#ffd56b', 'luminous']),
];

export function getSpeciesById(id) {
  return SPECIES.find((sp) => sp.id === id) ?? SPECIES[0];
}

export function getSpotSpecies(spotId) {
  return SPECIES.filter((sp) => sp.spotId === spotId);
}

export function pickSpeciesForCast(spotId, depthNorm, timeId, lureId, rarityBonus, rng) {
  const candidates = getSpotSpecies(spotId);
  const weights = candidates.map((sp) => {
    let w = sp.trophy ? 1.15 * rarityBonus : sp.rarity === 'Rare' ? 1.65 * rarityBonus : sp.rarity === 'Uncommon' ? 2.4 : 3.2;
    const [dMin, dMax] = sp.depthBand;
    if (depthNorm >= dMin && depthNorm <= dMax) w *= 2.2;
    else {
      const dist = depthNorm < dMin ? dMin - depthNorm : depthNorm - dMax;
      w *= Math.max(0.28, 1 - dist * 1.4);
    }
    if (sp.preferredTimes.includes(timeId)) w *= 1.45;
    if (sp.preferredLures.includes(lureId)) w *= 1.65;
    return Math.max(0.1, w);
  });

  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function rollSpecimenMetrics(species, timeObj, weatherObj, tideObj, perfectStrike, rng) {
  const sizeRoll = 0.22 + rng() * 0.78;
  const weightDeciKg = Math.round(species.minDeciKg + (species.maxDeciKg - species.minDeciKg) * sizeRoll);
  const lengthCm = Math.round(species.minLengthCm + (species.maxLengthCm - species.minLengthCm) * sizeRoll);
  const sizeBonus = 0.85 + sizeRoll * 0.42;
  const tideMult = tideObj?.valueMult ?? 1.0;
  const valueGold = Math.max(
    10,
    Math.round(species.baseValue * sizeBonus * timeObj.valueMult * weatherObj.valueMult * tideMult * (perfectStrike ? 1.12 : 1.0)),
  );
  return { weightDeciKg, lengthCm, valueGold };
}
