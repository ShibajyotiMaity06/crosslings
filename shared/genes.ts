export const personalities = ['Brave', 'Curious', 'Greedy', 'Kind', 'Mischievous', 'Lazy'] as const
export const forms = ['Dumpling', 'Bean', 'Cub', 'Pear'] as const
export const ears = ['Fox', 'Hare', 'Bear', 'Petal', 'Puppy', 'Mouse'] as const
export const markings = ['Blaze', 'Speckles', 'Stripes', 'Mask', 'Cloud', 'Star'] as const
export const coats = [
  'Apricot',
  'Mint',
  'Ube',
  'Peach',
  'Lagoon',
  'Honey',
  'Midnight',
  'Cocoa',
  'Cloud',
  'Cherry',
  'Jade',
  'Orchid',
] as const
export const tails = ['Brush', 'Pom', 'Plume', 'Ring'] as const
export const eyeColors = ['Hazel', 'Jade', 'Sapphire', 'Amber', 'Violet'] as const
export const features = {
  coat: coats.length,
  body: forms.length,
  ears: ears.length,
  eyes: eyeColors.length,
  tail: tails.length,
  pattern: markings.length,
  legs: 3,
  voice: 24,
  personality: personalities.length,
}
export type Genes = Record<keyof typeof features, number>
export const loci = Object.keys(features) as (keyof Genes)[]
export function randomGenes(rng: () => number = Math.random) {
  const g = {} as Genes
  for (const k of loci) g[k] = Math.floor(rng() * features[k])
  return g
}
export const mascot: Genes = {
  coat: 0,
  body: 0,
  ears: 0,
  eyes: 0,
  pattern: 0,
  tail: 0,
  legs: 1,
  voice: 9,
  personality: 1,
}
export function seedRandom(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function hash(s: string) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
