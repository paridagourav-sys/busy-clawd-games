import type { Look } from '../types'
import { characterOf, hisCharacterOf } from './characters'
import { CREWS } from './crews'
import type { Crew } from './crews'
import { isOwn, ownId, packOf } from './format'
import type { Member, Team } from './format'
import { WARDROBE } from './wardrobe'

/**
 * Teams that somebody put together in a file: him and his minis, each by the name of a costume or of single things. They stand with
 * the built-in ones, and so they are picked, kept and scheduled like those. The things have to hang there before a team is put together.
 */
const SLOTS = ['hat', 'clothes', 'accessory'] as const
const [HE, NO_HIM, NO_MINI] = ['he', 'is a character for the place of a mini and not for his: that takes “clawd” in its file', 'is a character for his place and not for that of a mini: that takes “animations” in its file'] as const
type Slot = (typeof SLOTS)[number]

/** A costume by the name of its file: one from the same pack, unless the name of another stands before it, as in `space/robot`. */
const fileOf = (name: string, pack: string): string => {
  const [file = '', other = pack] = name.split('/').reverse()

  return ownId(file, other)
}
/** Only the letters and digits of it, as nobody types the curly mark in “Chef’s hat”. */
const bare = (name: string): string => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** A single thing by the name of a file, or by what the wardrobe calls it. */
const thingBy = (slot: Slot, name: string, pack: string): string | undefined => {
  const rack: Readonly<Record<string, { name: string }>> = WARDROBE[slot]
  const file = fileOf(name, pack)

  return Object.hasOwn(rack, file) ? file : Object.entries(rack).find(([id, one]) => !isOwn(id) && (bare(one.name) === bare(name) || id === name))?.[0]
}
const CALLED: Readonly<Record<Slot, string>> = { hat: 'no hat', clothes: 'no clothes', accessory: 'no accessory' }
/** What someone in a team has on, and what of it isn't there. */
const lookFor = (member: Member, pack: string, isHim: boolean): { look: Look; missing: string[] } => {
  if (typeof member === 'string') {
    const id = fileOf(member, pack)
    if (Object.hasOwn(WARDROBE.character, id)) return (isHim ? hisCharacterOf : characterOf)({ character: id }) === undefined ? { look: {}, missing: [`“${member}” ${isHim ? NO_HIM : NO_MINI}`] } : { look: { character: id }, missing: [] }
    const slots = SLOTS.filter(slot => Object.hasOwn(WARDROBE[slot], id))

    return { look: Object.fromEntries(slots.map(slot => [slot, id])), missing: slots.length > 0 ? [] : [`there is no costume “${member}”`] }
  }
  const found = SLOTS.map(slot => ({ slot, name: member[slot], id: member[slot] === undefined ? undefined : thingBy(slot, member[slot], pack) }))

  return {
    look: Object.fromEntries(found.flatMap(({ slot, id }) => (id === undefined ? [] : [[slot, id]]))),
    missing: found.flatMap(({ slot, name, id }) => (name === undefined || id !== undefined ? [] : [`there is ${CALLED[slot]} “${name}”`])),
  }
}

/** Has these stand with the teams, instead of whichever of somebody's stood there before. Whoever is to wear something that isn't there has nothing on instead. */
export const gather = (teams: Readonly<Record<string, Team>>): { teams: Readonly<Record<string, Crew>>; missing: readonly { id: string; says: string }[] } => {
  Object.keys(CREWS).filter(isOwn).forEach(id => delete CREWS[id])
  const missing: { id: string; says: string }[] = []
  const all = Object.entries(teams).map(([id, { name, him, minis }]): [string, Crew] => {
    const dress = (member: Member, who: string): Look => {
      const { look, missing: its } = lookFor(member, packOf(id) ?? '', who === HE)
      its.forEach(says => missing.push({ id, says: `${says}, so ${who} ${Object.keys(look).length === 0 ? 'has nothing on' : 'goes without'}` }))
      return look
    }
    const his = dress(him, HE)
    const looks = minis.map((mini, i) => dress(mini, `mini ${i + 1}`))
    // With fewer than five of them they take turns.
    const at = (i: number): Look => looks[i % looks.length] ?? {}

    return [id, { name, him: his, minis: [at(0), at(1), at(2), at(3), at(4)] }]
  })
  all.forEach(([id, crew]) => (CREWS[id] = crew))

  return { teams: Object.fromEntries(all), missing }
}
/** For Claude, which can't see the wardrobe: what there is in a slot that something was missing for. */
export const namesFor = (says: readonly string[]): string[] =>
  SLOTS.filter(slot => says.some(one => one.includes(CALLED[slot]))).map(slot => `For “${slot}” there are: ${Object.entries(WARDROBE[slot]).map(([id, { name }]) => (isOwn(id) ? id.slice(id.indexOf(':') + 1) : name)).join(', ')}.`)
