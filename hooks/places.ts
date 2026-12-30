import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Everyone, Here, Place, Places, Placing, Scope } from '../types'
import { holds, isSame, keeper } from './keeper'
import type { Access } from './keeper'
import { everyoneFrom } from './wardrobe'

/**
 * Costumes for one folder, or for one session only. Each keeps its own, whether it is in use or not, and what is picked for all
 * sessions is never touched by that. The closest one that is in use counts: this session's, then this folder's, and then what all
 * sessions have, which is in `closet.ts`. All of that is off until somebody ticks it, and until then nobody looks where he is.
 */
const places = atom({ plugin: 'busy-clawd-games', key: 'places' } as const, null as Places | null)
/** Which folder and which session this is. */
const here = atom({ plugin: 'busy-clawd-games', key: 'here' } as const, null as Here | null)

// ---- The rules ----

export const NOWHERE_YET: Places = { isOn: false, folder: {}, session: {} }
/** So many of each are kept, the ones that were changed last. */
const MOST = 200
/** Longer than any path. */
const LONGEST = 1000
const latest = (all: readonly (readonly [string, Place])[]): Record<string, Place> => Object.fromEntries([...all].sort((a, b) => b[1].at - a[1].at).slice(0, MOST))
const placeFrom = (kept: unknown): Place | undefined => {
  if (typeof kept !== 'object' || kept === null) return undefined
  const { everyone, isUsed, at } = kept as Partial<Record<keyof Place, unknown>>

  return { everyone: everyoneFrom(everyone), isUsed: isUsed === true, at: typeof at === 'number' && Number.isFinite(at) ? at : 0 }
}
const allFrom = (kept: unknown): Record<string, Place> =>
  typeof kept !== 'object' || kept === null
    ? {}
    : latest(
        Object.entries(kept).flatMap(([key, one]) => {
          const place = placeFrom(one)
          return place === undefined || key.length > LONGEST ? [] : [[key, place] as const]
        }),
      )
/** What was kept, whatever else may be in there. */
export const placesFrom = (kept: unknown): Places => {
  if (typeof kept !== 'object' || kept === null) return NOWHERE_YET
  const { isOn, folder, session } = kept as Partial<Record<keyof Places, unknown>>

  return { isOn: isOn === true, folder: allFrom(folder), session: allFrom(session) }
}
const ofThis = (all: Record<string, Place>, key: string | undefined): Place | undefined => (key !== undefined && Object.hasOwn(all, key) ? all[key] : undefined)
/** The same with this done to it. Done twice it is as if done once. */
export const placing = (now: Places, step: Placing): Places => {
  if (step.is === 'switched') return { ...now, isOn: step.isOn }
  const put = (scope: 'folder' | 'session', key: string, place: Place): Places => ({ ...now, [scope]: latest([...Object.entries(now[scope]).filter(([other]) => other !== key), [key, place]]) })
  if (step.is === 'moved') {
    const last = ofThis(now.session, step.from)
    return last === undefined ? now : put('session', step.to, { ...last, at: step.at })
  }
  const { scope, key, at } = step
  const was = ofThis(now[scope], key)
  if (step.is === 'dressed') return put(scope, key, { everyone: everyoneFrom(step.everyone), isUsed: was?.isUsed === true, at })

  // Used before anything was picked there, it is what they had on until then.
  const next = put(scope, key, { everyone: was?.everyone ?? everyoneFrom(step.everyone), isUsed: step.isUsed, at })
  const other = step.isUsed ? ofThis(next.session, step.insteadOf) : undefined

  return step.insteadOf === undefined || other === undefined ? next : { ...next, session: { ...next.session, [step.insteadOf]: { ...other, isUsed: false } } }
}
/** Whose costume counts, and which that is. For all sessions it isn't in here. */
export const closest = (all: Places, { folder, session }: Here): { scope: Scope; everyone?: Everyone } => {
  const [ofSession, ofFolder] = [ofThis(all.session, session), ofThis(all.folder, folder)]
  if (!all.isOn) return { scope: 'all' }
  if (ofSession?.isUsed === true) return { scope: 'session', everyone: ofSession.everyone }

  return ofFolder?.isUsed === true ? { scope: 'folder', everyone: ofFolder.everyone } : { scope: 'all' }
}
/** A folder by one name, however it is written: Windows takes either slash, and large and small letters alike. */
export const folderKey = (path: string): string => {
  const plain = path.replaceAll('\\', '/').replace(/(?<=[^/:])\/+$/, '')

  return /^([a-z]:|\/\/)/i.test(plain) ? plain.toLowerCase() : plain
}
/** What a folder is called. */
export const folderName = (path: string): string => path.split(/[\\/]/).findLast(part => part !== '') ?? path

// ---- What is kept ----

const kept = keeper<Places, Placing>({ from: placesFrom, merge: (all, step) => placing(placesFrom(all), step) })
function held($: EngineInterface): Access<Places, Placing> {
  return holds<Places, Placing>($, 'places', () => read($, places), latest => update($, places, latest))
}
/**
 * The folder is the one its repository is in, also in a worktree of that, or else the one the session was started in. Whatever
 * can't be found out isn't there to pick for.
 */
async function findOut($: EngineInterface): Promise<Here> {
  const [repo, root, session] = await Promise.all([$.session.repo().catch(() => null), $.session.root().catch(() => undefined), $.session.id().catch(() => undefined)])
  const folder = repo?.root ?? root

  return { ...(folder && { folder: folderKey(folder), name: folderName(folder) }), ...(session && { session }) }
}
/** Where he is. Nothing can be written while something is drawn, so whoever draws only looks. */
async function hereNow($: EngineInterface): Promise<Here> {
  return (await read($, here)) ?? findOut($)
}
/** Sees whether this is another folder or session by now, but only once somebody goes by that. */
async function lookWhere($: EngineInterface): Promise<Here> {
  const [was, now] = [await read($, here), await findOut($)]
  if (!isSame(was, now)) await update($, here, () => now)

  return now
}
export async function lookAtPlaces($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
  if (kept.known().now.isOn) await lookWhere($)
}
/** After `/clear` there is another session in the same window. To whoever sits there it is still this one, so what they wear stays on. */
export async function carryOn($: EngineInterface): Promise<void> {
  if (!kept.known().now.isOn) return
  const was = await hereNow($)
  const now = await lookWhere($)
  if (was.session !== undefined && now.session !== undefined && was.session !== now.session) await kept.keep(held($), { is: 'moved', from: was.session, to: now.session, at: await $.clock.now() })
}

// ---- What is picked ----

/** What they wear here because of that, or nothing if it is what they wear in all sessions. */
export async function placedNow($: EngineInterface): Promise<Everyone | undefined> {
  const all = await kept.now(held($))

  return all.isOn ? closest(all, await hereNow($)).everyone : undefined
}
/** How all of that stands, for the window: what was picked for this folder and this session, if anything, and whose counts. */
export type Standing = { isOn: boolean; here: Here; counts: Scope; folder?: Place | undefined; session?: Place | undefined }
export async function standingNow($: EngineInterface): Promise<Standing> {
  const all = await kept.now(held($))
  if (!all.isOn) return { isOn: false, here: {}, counts: 'all' }
  const at = await hereNow($)

  return { isOn: true, here: at, counts: closest(all, at).scope, folder: ofThis(all.folder, at.folder), session: ofThis(all.session, at.session) }
}
export async function switchPlaces($: EngineInterface, isOn: boolean): Promise<void> {
  if (isOn) await lookWhere($)
  await kept.keep(held($), { is: 'switched', isOn })
}
async function put($: EngineInterface, scope: 'folder' | 'session', step: (key: string, at: number) => Placing): Promise<void> {
  const key = (await lookWhere($))[scope]
  if (key !== undefined) await kept.keep(held($), step(key, await $.clock.now()))
}
/** Has them wear this in this folder or session, once it is in use. */
export async function dressPlace($: EngineInterface, scope: 'folder' | 'session', everyone: Everyone): Promise<void> {
  await put($, scope, (key, at) => ({ is: 'dressed', scope, key, everyone, at }))
}
/**
 * Has what was picked for it count from now on, or not. `everyone` is for when nothing was picked there yet. The folder's can only count
 * here instead of this session's. The other way round nothing is done to the folder's, because other sessions there go by it.
 */
export async function usePlace($: EngineInterface, scope: 'folder' | 'session', isUsed: boolean, everyone: Everyone): Promise<void> {
  const { session } = await hereNow($)
  await put($, scope, (key, at) => ({ is: 'used', scope, key, isUsed, everyone, at, ...(scope === 'folder' && isUsed && session !== undefined && { insteadOf: session }) }))
}
