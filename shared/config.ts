export const bridge = {
  warningMs: 5000,
  graceMs: 20_000,
  strokeMs: 6000,
  startMs: 220,
  walkMs: 2000,
  sessionMs: 86_400_000,
  maxPhones: 2,
  edgeZone: 0.17,
  swipeLength: 32,
  motionThreshold: 1.75,
  gravityAngle: 0.91,
  stillMs: 900,
  syncPings: 5,
  syncPeriodMs: 60_000,
  reconnectMs: 1500,
} as const

export const hour = 3_600_000
export const day = 24 * hour
export const inheritance = {
  minimumHearts: 3,
  incubation: 8 * hour,
  mutation: 0.03,
  names: [
    'Juniper',
    'Nim',
    'Fern',
    'Boba',
    'Puddle',
    'Saffron',
    'Pepper',
    'Echo',
    'Taro',
    'Bramble',
    'Pip',
    'Coco',
    'Bean',
    'Kiwi',
    'Basil',
    'Pearl',
  ],
} as const
export const meetup = {
  maxPhones: 5,
  roomMs: day,
  returnMs: day,
  postcardMs: 4 * hour,
  offerMs: 60_000,
  maxHearts: 5,
  dailyHearts: 2,
  shareFood: 16,
  meetingBond: 10,
  dashMs: 810,
  maxCards: 24,
  guestFeedCooldown: 2000,
  maxGuests: 8,
  farawayMs: day,
  linkBytes: 24,
  pollMs: 16000,
  guestPollMs: 30000,
} as const
export const outfits = ['None', 'Sun hat', 'Flower crown', 'Blue bow'] as const
export type Outfit = (typeof outfits)[number]
export const moderation = {
  recent: 24,
  blocked: 150,
  dailyReports: 8,
  reportLife: day * 30,
  reasons: ['Nickname', 'Unwanted visits', 'Unfair play', 'Other safety concern'],
} as const
export const security = {
  sessionSeconds: 60 * 60 * 24 * 180,
  recoveryLength: 24,
  maxBody: 2048,
  timeoutMs: 12_000,
  stripeTimeoutMs: 5500,
  signatureToleranceSeconds: 300,
  webhookBytes: 262_144,
}
export const membership = {
  styles: ['rose', 'lunar', 'cedar'] as const,
  previewMs: 28 * day,
}
export type Thread = (typeof membership.styles)[number]
export const biomes = [
  'Jungle',
  'Snow',
  'Desert',
  'Ocean',
  'Volcano',
  'Mushroom',
  'Sky',
  'Swamp',
] as const
export type Biome = (typeof biomes)[number]
export const nativeTrait: Record<Biome, string> = {
  Jungle: 'Dewleaf',
  Snow: 'Frost star',
  Desert: 'Sunstone',
  Ocean: 'Sea pearl',
  Volcano: 'Ember crest',
  Mushroom: 'Spore cap',
  Sky: 'Cloud tuft',
  Swamp: 'Lily bud',
}
export const resources = ['berries', 'wood', 'stone', 'shells'] as const
export type Resource = (typeof resources)[number]
export const buildings = ['nest', 'pond', 'garden', 'fence', 'trap', 'watchtower', 'toys'] as const
export type Building = (typeof buildings)[number]
export const needs = ['Food', 'Energy', 'Fun', 'Friendship'] as const
export type Need = (typeof needs)[number]
export const rules = {
  day,
  warm: 30_000,
  eggCount: 3,
  adultDay: 4,
  capacity: 3,
  memberCapacity: 6,
  nickMin: 2,
  nickMax: 15,
  initial: { Food: 62, Energy: 78, Fun: 63, Friendship: 45 },
  initialStock: { berries: 2, wood: 1, stone: 1, shells: 0 },
  decay: { Food: 98, Energy: 84, Fun: 88, Friendship: 70 },
  sleepPerSecond: 1.5,
  maxNeed: 100,
  sulkAt: 6,
  patienceMs: 30_000,
  feed: 29,
  feedBond: 5,
  pet: 5,
  petBond: 6,
  play: 22,
  playCost: 5,
  playBond: 6,
  petCooldown: 3600,
  playCooldown: 4500,
  feedCooldown: 1800,
  minActionMs: 240,
  regrow: { berries: 19_000, wood: 30_000, stone: 36_000, shells: 46_000 },
  harvest: { berries: 2, wood: 2, stone: 2, shells: 1 },
  gardenBonus: 2,
  toysBonus: 10,
  nestBonus: 0.6,
  pondBonus: 4,
  price: {
    nest: { wood: 2, stone: 1 },
    pond: { stone: 4, shells: 1 },
    garden: { wood: 4, berries: 3 },
    fence: { wood: 5, stone: 2 },
    trap: { wood: 4, stone: 3 },
    watchtower: { wood: 8, stone: 5, shells: 2 },
    toys: { wood: 2, shells: 2 },
  } as Record<Building, Partial<Record<Resource, number>>>,
  spots: {
    berries: [-227, -5],
    wood: [238, -2],
    stone: [-185, 138],
    shells: [144, 198],
  },
  plots: {
    nest: [-116, -65],
    pond: [219, 99],
    garden: [-270, 83],
    fence: [-71, 157],
    trap: [306, 42],
    watchtower: [-308, 23],
    toys: [42, 145],
  },
  light: { sunrise: 6, dawn: 7, evening: 18, dusk: 20 },
} as const

export const strideLength = 58

export const raid = {
  perPair: 3,
  maxShells: 10,
  initialDecor: 1,
  runMs: 3900,
  packMs: 1850,
  fenceDelay: 1100,
  trapDamage: 1,
  dropAt: 4,
  trapMs: 25000,
  dodgeMs: 1100,
  cooldown: { coconut: 5000, wind: 3100, tackle: 4300, dodge: 2150, shake: 520 },
  hit: { coconut: 2, wind: 1, tackle: 1, shake: 2 },
  blowThreshold: 0.09,
  tiltThreshold: 4.3,
  shakeThreshold: 6,
  listenMs: 4400,
} as const

export const memories = {
  limit: 48,
  grudgeMs: day * 7,
  habitMax: 12,
  personalityAt: 5,
  habitCooldown: 60000,
  nightCycleMs: 5100,
} as const

/** Distances are metres in the 3D landscape. No exploration state awards inventory. */
export const range = {
  edge: 1024,
  shore: 960,
  spawn: [0, 300],
  // Optional, local sightseeing starts. Each route has a real world-space
  // position, lens direction, light and first suggested destination.
  overlooks: {
    Jungle: { x: 365, z: -115, yaw: -0.17, pitch: 0.1, heading: 0.15, light: 0.045, aim: 10 },
    Snow: { x: -507, z: -552, yaw: -0.36, pitch: -0.19, heading: 1.44, light: 0.99, aim: 5 },
    Desert: { x: 0, z: 300, yaw: -0.065, pitch: -0.087, heading: -0.99, light: 0.086, aim: 1 },
    Ocean: { x: -13, z: 205, yaw: 0.22, pitch: 0.12, heading: 0.41, light: 0.1, aim: 2 },
    Volcano: { x: -86, z: 192, yaw: -0.1, pitch: 0.086, heading: -1.03, light: 0.19, aim: 1 },
    Mushroom: { x: -73, z: 166, yaw: 0.16, pitch: 0.06, heading: 0.02, light: 0.97, aim: 2 },
    Sky: { x: 0, z: 300, yaw: 0.1, pitch: 0.097, heading: 2.21, light: 0.073, aim: 1 },
    Swamp: { x: -69, z: 164, yaw: -0.04, pitch: 0.12, heading: 0.13, light: 0.24, aim: 2 },
  },
  photo: {
    wide: 0.8,
    tele: 2.2,
    minRise: -1.4,
    maxRise: 2,
    maxShift: 0.5,
    normalStep: 0.05,
    frameStep: 0.01,
    keyPan: 0.053,
    // A reserved album ID well outside the permanent map indexes.
    trailPrint: 10000,
    albumEdge: 960,
    minDistance: 2.3,
    maxDistance: 9,
    minTilt: -0.44,
    maxTilt: 0.92,
    mobilePixels: 1710000,
    desktopPixels: 3150000,
    lowPixels: 970000,
    longEdge: 2400,
  },
  walk: 5,
  sprint: 12,
  swim: 4.5,
  jump: 5.5,
  gravity: 16,
  discover: 10,
  reach: 5.5,
  trailWidth: 2.1,
  bodyRadius: 0.372,
  trailTime: 85,
  pace: {
    sampleMs: 80,
    clearance: 0.47,
    fadeAt: 28,
    hiddenAt: 43,
    splitSeconds: 3.5,
  },
  places: [
    ['Pinewatch', 0, 300, 'Your camp overlooks the lake.'],
    ['Wayfarer’s Arch', -13, 250, 'Follow the old road through the arch.'],
    ['Stag Point', -86, 192, 'Across the strait, lights still burn in the keep.'],
    ['The Drowned Keep', 73, 45, 'The highest tower survives the flood.'],
    ['Whitewater', 365, -115, 'The river cut through the eastern forest.'],
    ['Frostspire', 155, -622, 'A beacon above the tree line.'],
    ['Mistvale', -374, -275, 'Low clouds collect in the western pass.'],
    ['The Red Cliffs', -655, 144, 'Raptors circle the windward cliffs.'],
    ['Driftwood Bay', -351, 772, 'The last shelter before the open sea.'],
    ['Ashen Circle', 411, 512, 'A ring of standing stones in the high grass.'],
    ['Eastwatch', 743, 120, 'An abandoned outpost at the edge of the woods.'],
    ['Wolf’s Rest', -507, -552, 'Fresh tracks in the snow.'],
  ] as const,
  roads: [
    [0, 1],
    [1, 2],
    [2, 7],
    [7, 6],
    [6, 11],
    [11, 5],
    [5, 4],
    [4, 10],
    [10, 9],
    [9, 0],
    [0, 8],
    [8, 7],
    [4, 3],
    [3, 2],
  ],
  run: [
    [0, 289],
    [-8, 270],
    [-13, 250],
    [-34, 231],
    [-58, 212],
    [-86, 192],
  ],
} as const

export const festival = {
  inviteMs: 60000,
  introMs: 2500,
  nextPulseMs: 1350,
  weakSpotMs: 2000,
  openMs: 6500,
  pulses: 3,
  teams: { hollow: [3, 4], football: [2, 2], race: [2, 5], hide: [2, 5], rescue: [2, 2] },
  rescue: {
    duration: 55000,
    warm: 5000,
    pulse: 9500,
    names: ['Kelp', 'Finch', 'Noodle', 'Teak', 'Kite', 'River', 'Ripple', 'Marble'],
    recent: 6,
  },
  hide: {
    spots: ['nest', 'garden', 'watchtower'],
    chooseMs: 40000,
    seekMs: 48000,
    pauseMs: 750,
    extraTries: 1,
  },
  race: { margin: 0.21, screenMs: 4650, beatMs: 1560, window: 0.245, bonusMs: 670, burstMs: 480 },
  football: {
    goals: 3,
    lanes: 3,
    serveMs: 8600,
    flightMs: 2450,
    minFlightMs: 1530,
    fasterMs: 155,
    tackleMs: 850,
    returnDelayMs: 290,
    goalMs: 2080,
  },
  weekend: [6, 0],
  weekendFirst: 6,
  relic: [109, -104],
} as const

export const wonders = {
  spring: {
    name: 'Hot spring',
    pair: ['Volcano', 'Snow'],
    story:
      'A stream of melted snow slips beneath the lava shelf. It bubbles up warm enough to bathe in.',
  },
  oasis: {
    name: 'Oasis',
    pair: ['Ocean', 'Desert'],
    story:
      'Salt wind shakes the palms. Between their roots, a pool of clear water breaks through the sand.',
  },
  spores: {
    name: 'Floating spores',
    pair: ['Mushroom', 'Sky'],
    story:
      'The smallest caps open first. Their blue spores drift upwards until the night has twice as many stars.',
  },
  frog: {
    name: 'Giant frog',
    pair: ['Jungle', 'Swamp'],
    story:
      'The lily pads tremble. A pair of amber eyes blink open, and a deep croak rolls across both shores.',
  },
} as const satisfies Record<string, { name: string; pair: readonly [Biome, Biome]; story: string }>
export type Wonder = keyof typeof wonders
export const wonderKeys = Object.keys(wonders) as Wonder[]

export const training = {
  repeats: 3,
  pauseMs: 1200,
  price: 1,
  spinTime: 1.35,
  radius: 55,
  points: 52,
  minimum: 12,
  grid: 255,
  minSpan: 0.34,
  roundness: 0.62,
  maxDrift: 0.27,
  coverage: 0.84,
  minHz: 740,
  maxHz: 3300,
  peak: 137,
  contrast: 26,
  holdMs: 210,
  listenMs: 5800,
  fft: 2048,
} as const

export const almanac = {
  epoch: Date.UTC(2026, 11, 23),
  length: 28 * day,
  supply: 1,
  feeds: 22,
  friendship: 4,
  specialEvery: 3,
  colors: [
    {
      name: 'Frostwake',
      climate: 'Diamond dust',
      crop: 'Frost pear',
      asset: 'pear',
      tint: 0xc8edff,
      text: 'Overnight frost leaves tiny stars on the skin of the pears.',
    },
    {
      name: 'First bloom',
      climate: 'Petal showers',
      crop: 'Bloom cherries',
      asset: 'cherry',
      tint: 0xffb7b9,
      text: 'Wild cherries ripen just before the last of the petals fall.',
    },
    {
      name: 'High sun',
      climate: 'Golden haze',
      crop: 'Sunfruit',
      asset: 'sunfruit',
      tint: 0xffd869,
      text: 'The golden dust on the wind is pollen from the sunfruit trees.',
    },
    {
      name: 'Emberleaf',
      climate: 'Copper gusts',
      crop: 'Copper squash',
      asset: 'squash',
      tint: 0xe67930,
      text: 'A copper wind blows through the vines and uncovers the first ripe squash.',
    },
  ],
} as const
