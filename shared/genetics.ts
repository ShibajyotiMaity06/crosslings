import { inheritance as I, rules as R, type Biome } from './config'
import { features, loci, type Genes } from './genes'
import type { Save, Pet } from './life'
import { capacity } from './membership'

export type Genome = { genes: Genes; hiddenGenes: Genes; native: Biome; hiddenNative: Biome }
export type Relative = {
  id: string
  name: string
  nick: string
  island: Biome
  generation: number
  parents: string[]
  genes: Genes
  native: Biome
  wild?: boolean
}
export type Egg = {
  id: string
  ready: number
  parents: string[]
  generation: number
  genome: Genome
  name: string
  surprise: boolean
}
type Random = () => number
export function genome(p: Pet, island: Biome): Genome {
  return {
    genes: p.genes,
    hiddenGenes: p.hiddenGenes ?? p.genes,
    native: p.native ?? island,
    hiddenNative: p.hiddenNative ?? p.native ?? island,
  }
}
function pick<T>(v: readonly T[], rng: Random) {
  return v[Math.floor(rng() * v.length)]
}
function child(x: Genome, y: Genome, rng: Random) {
  const genes = {} as Genes,
    hiddenGenes = {} as Genes
  let maternal = 0
  for (const key of loci) {
    const a = pick([x.genes[key], x.hiddenGenes[key]], rng)
    const b = pick([y.genes[key], y.hiddenGenes[key]], rng)
    const left = rng() < 0.5
    maternal = maternal * 2 + Number(left)
    genes[key] = left ? a : b
    hiddenGenes[key] = left ? b : a
  }
  const v = pick([x.native, x.hiddenNative], rng),
    w = pick([y.native, y.hiddenNative], rng)
  const left = rng() < 0.5
  const g: Genome = { genes, hiddenGenes, native: left ? v : w, hiddenNative: left ? w : v }
  const surprise = rng() < I.mutation
  if (surprise) {
    const k = rng() < 0.5 ? 'coat' : 'body'
    const possible = Array.from({ length: features[k] }, (_, i) => i).filter(
      (i) => i !== x.genes[k] && i !== y.genes[k] && i !== genes[k],
    )
    genes[k] = pick(possible, rng)
  }
  return { genome: g, surprise, maternal }
}
export function siblings(x: Genome, y: Genome, rng: Random) {
  const a = child(x, y, rng),
    b = child(x, y, rng)
  // Keep different parental combinations, without rerolling the 3% surprise.
  // Genetically identical parents can still produce lookalike siblings.
  const same = loci.every((k) => a.genome.genes[k] === b.genome.genes[k])
  if ((same && a.genome.native === b.genome.native) || a.maternal === b.maternal) {
    const distinct = loci.filter(
      (k) => x.genes[k] !== y.genes[k] && !(b.surprise && (k === 'coat' || k === 'body')),
    )
    const key = pick(distinct.length ? distinct : (['voice'] as const), rng)
    const bit = 1 << (loci.length - 1 - loci.indexOf(key))
    const left =
      (a.genome.genes[key] !== x.genes[key] && a.genome.genes[key] === y.genes[key]) ||
      (!(a.maternal & bit) && x.genes[key] === y.genes[key])
    b.genome.genes[key] = left ? x.genes[key] : y.genes[key]
    b.genome.hiddenGenes[key] = left ? y.genes[key] : x.genes[key]
    b.maternal = left ? b.maternal | bit : b.maternal & ~bit
    if (!distinct.length && x.native !== y.native)
      b.genome.native = a.genome.native === x.native ? y.native : x.native
  }
  return [a, b]
}
export function remember(save: Save, p: Pet) {
  save.family ??= {}
  save.family[p.id] ??= {
    id: p.id,
    name: p.name,
    nick: save.nick,
    island: save.biome,
    generation: p.generation ?? 1,
    parents: p.parents || [],
    genes: p.genes,
    native: p.native ?? save.biome,
  }
}
function trace(s: Save, id: string, into: Record<string, Relative>) {
  const person = s.family?.[id]
  if (!person || into[id]) return
  into[id] = person
  for (const parent of person.parents) trace(s, parent, into)
}
export function makeEggs(a: Save, b: Save, t: number, op: string, rng: Random) {
  const parents = [a, b].map((s) => s.pets.find((p) => p.id === s.active)!)
  const twins = siblings(genome(parents[0], a.biome), genome(parents[1], b.biome), rng)
  const ancestors: Record<string, Relative> = {}
  for (const [i, s] of [a, b].entries()) {
    remember(s, parents[i])
    trace(s, s.active, ancestors)
  }
  for (const [i, s] of [a, b].entries()) {
    s.family = { ...ancestors, ...s.family }
    parents[i].lastEgg = t
    const egg: Egg = {
      id: s.id + '-' + op,
      parents: parents.map((p) => p.id),
      ready: t + I.incubation,
      generation: Math.max(...parents.map((p) => p.generation ?? 1)) + 1,
      name: pick(I.names, rng),
      genome: twins[i].genome,
      surprise: twins[i].surprise,
    }
    s.eggs = [...(s.eggs || []), egg]
  }
}
export function hatchReady(s: Save, t: number, freed = false) {
  if (!s.eggs?.length) return
  s.eggs = s.eggs.filter((e) => {
    if (t < e.ready || s.pets.length >= capacity(s, t)) return true
    const born = freed ? t : e.ready
    const pet: Pet = {
      id: e.id,
      name: e.name,
      home: s.id,
      location: s.id,
      parents: e.parents,
      born,
      updated: born,
      generation: e.generation,
      ...e.genome,
      surprise: e.surprise,
      hidden: false,
      trustAt: 0,
      sleeping: false,
      meters: { ...R.initial },
    }
    s.pets.push(pet)
    remember(s, pet)
    return false
  })
}
