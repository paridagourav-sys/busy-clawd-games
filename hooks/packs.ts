import { CREWS } from './crews'
import { isOwn, packOf } from './format'
import { GAMES } from './games'
import type { Look } from '../types'

/**
 * The packs that his wardrobe is sorted into. What he comes with is in two of them: Basic has the teams that most people will want and
 * everything those wear, and Extra has all the rest. The others are folders that somebody has among their costumes, by their names.
 */
export type Pack = { id: string; name: string }
const [BASIC, EXTRA] = [{ id: 'basic', name: 'Basic' }, { id: 'extra', name: 'Extra' }] as const
/** Each game is a pack, and everything in it has the game before its name, as in `elden-ring/ranni`. */
export const HIS: readonly Pack[] = [...GAMES.map(({ id, name }) => ({ id, name })), BASIC, EXTRA]
const gameOf = (id: string): string | undefined => GAMES.find(game => id.startsWith(`${game.id}/`))?.id
const BASIC_TEAMS: readonly string[] = ['gentlemen', 'builders', 'business', 'hospital', 'kitchen', 'pirates', 'court']

/** A folder of somebody's own, so that one may be called Basic as well. */
export const ownPack = (folder: string): string => `own:${folder}`
/** The folder that a pack is, or `null` for one of his. */
export const folderOf = (pack: string): string | null => (HIS.some(({ id }) => id === pack) ? null : pack.slice(ownPack('').length))

type Slot = keyof Look
const SLOTS = ['hat', 'clothes', 'accessory'] as const
let basics: ReadonlySet<string> | undefined
/** All that somebody in one of the basic teams has on. */
const basicThings = (): ReadonlySet<string> =>
  (basics ??= new Set(BASIC_TEAMS.flatMap(id => (CREWS[id] === undefined ? [] : [CREWS[id].him, ...CREWS[id].minis])).flatMap(look => SLOTS.map(slot => `${slot}/${look[slot]}`))))
const hisOr = (id: string, isBasic: boolean): string => (isOwn(id) ? ownPack(packOf(id) ?? '') : gameOf(id) !== undefined ? (gameOf(id) as string) : isBasic ? BASIC.id : EXTRA.id)
export const packOfTeam = (id: string): string => hisOr(id, BASIC_TEAMS.includes(id))
export const packOfThing = (slot: Slot, id: string): string => hisOr(id, basicThings().has(`${slot}/${id}`))
