// World, spot, time-of-day, weather, and fight tuning constants for Sunbreak Fjord.

export const CASTS_PER_DAY = 12;

export const WORLD_LAYOUT = {
  waterlineRatio: 0.36,
  pierRightRatio: 0.22,
  pierDeckOffsetY: -22,
  anglerOffsetX: -36,
  minCastDistanceRatio: 0.14,
  maxCastDistanceRatio: 0.72,
};

export const FIGHT_TUNING = {
  chargeSpeed: 0.92,
  biteMinDelaySec: 1.5,
  biteMaxDelaySec: 3.6,
  nibbleDurationSec: 1.15,
  strikeWindowSec: 1.45,
  perfectStrikeWindowSec: 0.48,
  tensionRiseBase: 30,
  tensionCoolBase: 28,
  dragBrakePenaltyCool: 12,
  snapThreshold: 100,
  slackEscapeSec: 3.2,
  breachCounterWindowSec: 1.65,
};

export const SPOTS = [
  {
    id: 'birch-pier',
    name: 'Birch Pier',
    subtitle: 'Sunlit Turquoise Shallows',
    unlockCost: 0,
    maxDepthM: 18,
    minDepthM: 2,
    waterTop: '#2cb5b8',
    waterMid: '#157d8c',
    waterDeep: '#093f52',
    sandColor: '#d9c598',
    rockColor: '#4c5f69',
    foliageColor: '#3a7b58',
    description: 'Cedar pilings over clear limestone shelves where trout and fjord salmon patrol bright sandbars.',
  },
  {
    id: 'kelp-sound',
    name: 'Kelp Sound',
    subtitle: 'Emerald Cathedral Drop',
    unlockCost: 180,
    maxDepthM: 32,
    minDepthM: 5,
    waterTop: '#1da990',
    waterMid: '#0e6d68',
    waterDeep: '#06333a',
    sandColor: '#9fb89a',
    rockColor: '#364d56',
    foliageColor: '#256b4d',
    description: 'Basalt sea stacks and towering ribbon-kelp groves hiding emerald wrasse and jade ling.',
  },
  {
    id: 'glacier-shelf',
    name: 'Glacier Shelf',
    subtitle: 'Crystalline Cyan Ice Basin',
    unlockCost: 420,
    maxDepthM: 48,
    minDepthM: 8,
    waterTop: '#4ac7e0',
    waterMid: '#1979a8',
    waterDeep: '#082c54',
    sandColor: '#b7cedb',
    rockColor: '#55728c',
    foliageColor: '#2e6e84',
    description: 'Sun-pierced glacial ice shelves sheltering iridescent arctic char and armored crown sturgeon.',
  },
  {
    id: 'sunken-lighthouse',
    name: 'Sunken Lighthouse',
    subtitle: 'Copper Dusk & Lantern Trench',
    unlockCost: 850,
    maxDepthM: 65,
    minDepthM: 12,
    waterTop: '#2c6f8e',
    waterMid: '#163c5e',
    waterDeep: '#071529',
    sandColor: '#6d7782',
    rockColor: '#293245',
    foliageColor: '#1f545c',
    description: 'A flooded brass beacon glowing in deep currents where pelagic rarities and sun-oarfish rise at dusk.',
  },
];

export const TIMES_OF_DAY = [
  {
    id: 'morning',
    name: 'Sunbreak',
    skyTop: '#4c96d7',
    skyMid: '#8ecae6',
    skyHorizon: '#f8e6ba',
    sunColor: '#fff4cf',
    sunElevation: 0.24,
    rayAlpha: 0.24,
    valueMult: 1.0,
    rareMult: 1.0,
  },
  {
    id: 'high-sun',
    name: 'High Sun',
    skyTop: '#2d82ce',
    skyMid: '#72bee8',
    skyHorizon: '#dff2f8',
    sunColor: '#fffbe6',
    sunElevation: 0.14,
    rayAlpha: 0.30,
    valueMult: 1.05,
    rareMult: 1.05,
  },
  {
    id: 'amber-ebb',
    name: 'Amber Ebb',
    skyTop: '#3e6b9c',
    skyMid: '#c4866b',
    skyHorizon: '#f6cb86',
    sunColor: '#ffd98e',
    sunElevation: 0.30,
    rayAlpha: 0.22,
    valueMult: 1.15,
    rareMult: 1.25,
  },
  {
    id: 'cobalt-dusk',
    name: 'Cobalt Dusk',
    skyTop: '#192a51',
    skyMid: '#524973',
    skyHorizon: '#df8b68',
    sunColor: '#ffb77d',
    sunElevation: 0.34,
    rayAlpha: 0.16,
    valueMult: 1.25,
    rareMult: 1.45,
  },
];

export const WEATHERS = [
  {
    id: 'clear',
    name: 'Clear Calm',
    waveAmp: 4.0,
    windX: 0.0,
    mistAlpha: 0.0,
    rainCount: 0,
    biteSpeedMult: 1.0,
    valueMult: 1.0,
  },
  {
    id: 'chop',
    name: 'Brisk Chop',
    waveAmp: 7.5,
    windX: 0.18,
    mistAlpha: 0.06,
    rainCount: 0,
    biteSpeedMult: 1.12,
    valueMult: 1.1,
  },
  {
    id: 'sunshower',
    name: 'Sunshower',
    waveAmp: 5.5,
    windX: -0.12,
    mistAlpha: 0.10,
    rainCount: 44,
    biteSpeedMult: 1.22,
    valueMult: 1.2,
  },
];

export function getSpotById(spotId) {
  return SPOTS.find((s) => s.id === spotId) ?? SPOTS[0];
}

export function getTimeForCast(castIndex) {
  if (castIndex < 3) return TIMES_OF_DAY[0];
  if (castIndex < 6) return TIMES_OF_DAY[1];
  if (castIndex < 9) return TIMES_OF_DAY[2];
  return TIMES_OF_DAY[3];
}

export function getWeatherById(weatherId) {
  return WEATHERS.find((w) => w.id === weatherId) ?? WEATHERS[0];
}
