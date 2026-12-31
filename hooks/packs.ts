import { CREWS } from './crews'
import { isOwn, packOf } from './format'
import { GAMES } from './games'
import type { Look } from '../types'
import { WARDROBE } from './wardrobe'

/**
 * The packs that his wardrobe is sorted into. What he comes with is in two of them: Basic has the teams that most people will want and
 * everything those wear, and Extra has all the rest. The others are folders that somebody has among their costumes, by their names.
 */
export type Pack = { id: string; name: string }
const [BASIC, EXTRA] = [{ id: 'basic', name: 'Basic' }, { id: 'extra', name: 'Extra' }] as const
/** Those that are files in the mod as well. The games are only in `games.ts`. */
export const BESIDES_GAMES: readonly Pack[] = [BASIC, EXTRA]
/** Each game is a pack, and everything in it has the game before its name, as in `elden-ring/ranni`. */
export const HIS: readonly Pack[] = [...GAMES.map(({ id, name }) => ({ id, name })), ...BESIDES_GAMES]
const gameOf = (id: string): string | undefined => GAMES.find(game => id.startsWith(`${game.id}/`))?.id
const BASIC_TEAMS: readonly string[] = ['gentlemen', 'builders', 'business', 'hospital', 'kitchen', 'pirates', 'court']

/** A folder of somebody's own. */
export const ownPack = (folder: string): string => `own:${folder}`
/** The folder that a pack is, or `null` for one of his. */
export const folderOf = (pack: string): string | null => (HIS.some(({ id }) => id === pack) ? null : pack.slice(ownPack('').length))

type Slot = keyof Look
const SLOTS = ['hat', 'clothes', 'accessory'] as const
let basics: ReadonlySet<string> | undefined
/** All that somebody in one of the basic teams has on. */
const basicThings = (): ReadonlySet<string> =>
  (basics ??= new Set(BASIC_TEAMS.flatMap(id => (CREWS[id] === undefined ? [] : [CREWS[id].him, ...CREWS[id].minis])).flatMap(look => SLOTS.map(slot => `${slot}/${look[slot]}`))))
/** Somebody's own in a folder called Basic or Extra are in that pack of his. */
const hisOr = (id: string, isBasic: boolean): string => {
  const folder = isOwn(id) ? (packOf(id) ?? '') : (gameOf(id) ?? (isBasic ? BASIC.id : EXTRA.id))

  return HIS.some(his => his.id === folder) ? folder : ownPack(folder)
}
export const packOfTeam = (id: string): string => hisOr(id, BASIC_TEAMS.includes(id))
export const packOfThing = (slot: Slot, id: string): string => hisOr(id, basicThings().has(`${slot}/${id}`))

// ---- As files ----

/** What a thing or a team of his is called as a file, in the folder that goes by the name of its pack. */
export const slugOf = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/[\p{M}'’]/gu, '')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '-')
    .replace(/^-|-$/g, '')
const named = (slot: Slot | 'team', id: string): string => slugOf((slot === 'team' ? CREWS[id]?.name : WARDROBE[slot][id]?.name) ?? id)
const TAKING_TURNS = ['hat', 'clothes', 'accessory', 'character', 'team'] as const
/** Two of them may have the same name, such as a team and what it wears. Then the later one says what it is as well. */
export const fileFor = (slot: Slot | 'team', id: string): string => {
  const name = named(slot, id)
  const before = TAKING_TURNS.slice(0, TAKING_TURNS.indexOf(slot))
  const isTaken = before.some(other => Object.keys(other === 'team' ? CREWS : WARDROBE[other]).some(one => !isOwn(one) && named(other, one) === name))

  return isTaken ? `${name}-${slot}` : name
}
