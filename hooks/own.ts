import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Everyone, Look } from '../types'
import { actFrom, hintsForAct, isOwn, isTeam, MOST_TEXT, ownId, packOf, wearableFrom } from './format'
import type { Act, Costume, Found, Team } from './format'
import { plain } from './json'
import { isAsking, stampOf } from './parcel'
import type { Handed, Parcel } from './parcel'
import { lettersOf, sheetOf, sheetOfAct, sheetOfTeam } from './proof'
import './arcade'
import { KIND_OF, teach } from './puppet'
import { tickedOf } from './repertoire'
import type { Chosen, Kind } from './repertoire'
import { hangUp, hintsFor } from './tailor'
import { gather, namesFor } from './teams'
import type { Crew } from './crews'
import { WARDROBE } from './wardrobe'

/**
 * Costumes and animations that people made themselves, each a file in a folder of theirs. A folder among the costumes is a pack,
 * which goes by the folder's name. Here they are found and read, and hung in his wardrobe and added to what he can do. `format.ts` says what may be in one, and `parcel.ts` how it gets to his drawing.
 */

// ---- Where they are ----

/**
 * The folder with everything of one's own: Claude Code's settings folder, or wherever that was moved to. It is outside the mod, so an
 * update leaves it alone, and it is the same for every session on this computer. Nothing else decides where it is.
 */
export async function ownFolder($: EngineInterface): Promise<string> {
  const [moved, user, home] = await Promise.all([$.env.get('CLAUDE_CONFIG_DIR'), $.env.get('USERPROFILE'), $.env.get('HOME')])
  const settings = moved || `${user || home || '~'}/.claude`

  return tidy(`${settings}/busy-clawd`)
}
/** A path as this computer writes it. */
const tidy = (path: string): string => (/^[a-z]:|\\/i.test(path) ? path.replace(/[\\/]+/g, '\\') : path.replace(/\/{2,}/g, '/'))
export const KINDS_OF_FILE = ['costumes', 'animations'] as const
export type KindOfFile = (typeof KINDS_OF_FILE)[number]

// ---- What is there ----

/** Files looked at in each folder, and packs, by their names. */
const [MOST_FILES, MOST_PACKS] = [100, 30] as const
/** What the costumes are called that are in no folder of their own. */
const LOOSE = 'Yours'
export type Pack = { id: string; name: string }
/** One that nothing can be made of, and why. A team `isThere` all the same if only something that it names isn't. */
export type Broken = { kind: KindOfFile; file: string; says: string; isThere?: boolean }
export type Own = { folder: string; packs: readonly Pack[]; costumes: Readonly<Record<string, Costume>>; teams: Readonly<Record<string, Crew>>; acts: Readonly<Record<string, Act>>; broken: readonly Broken[] }
let own: Own = { folder: '', packs: [], costumes: {}, teams: {}, acts: {}, broken: [] }
/** What is there by now, for where nothing can be waited for. */
export const ownHere = (): Own => own
/** What the pack is called that this hangs in, as its folder is spelled. */
export const packNameOf = (id: string): string => (packOf(id) || undefined) === undefined ? LOOSE.toLowerCase() : (own.packs.find(pack => pack.id === packOf(id))?.name ?? packOf(id) ?? '')
/** Changes whenever something else is there, so that whatever is drawn by it is drawn again. */
const seen = atom({ plugin: 'busy-clawd-games', key: 'own' } as const, '')

type Read = Found<Costume | Team> | Found<Act>
/** What was made of each file, and how it stood then. Only one that was changed since is read again. */
let made = new Map<string, { as: string; found: Read }>()
let last: string | undefined

type Listed = { name: string; kind: string; size: number; mtimeMs: number; isLink: boolean }
type File = { name: string; as: string; size: number; isLink: boolean }
/** One of the two folders, or a pack in the first of them, with the files in it. */
type Shelf = { kind: KindOfFile; pack: string; at: string; files: readonly File[] }
const byName = ({ name: one }: { name: string }, { name: other }: { name: string }): number => (one < other ? -1 : 1)
const isFolder = ({ name, kind, isLink }: Listed): boolean => !name.startsWith('.') && (kind === 'dir' || (isLink && !/\.json$/i.test(name)))
/** What there is in a folder, or why that can't be said. One that isn't there is empty. */
async function listIn($: EngineInterface, at: string): Promise<readonly Listed[]> {
  return $.fs.list(at).catch((error: unknown) => {
    if (/ENOENT|ENOTDIR/.test(String(error))) return []
    throw error
  })
}
const filesOf = (all: readonly Listed[]): File[] =>
  all
    .filter(({ name, kind, isLink }) => /\.json$/i.test(name) && !name.startsWith('.') && (kind === 'file' || isLink))
    .map(({ name, size, mtimeMs, isLink }) => ({ name, as: `${size}.${mtimeMs}`, size, isLink }))
    .sort(byName)
/** All folders with something in them, as they are spelled. Nobody has to have any, so that is asked in a way that doesn't fail. */
async function shelvesIn($: EngineInterface, folder: string): Promise<{ shelves: Shelf[]; tooMany: number }> {
  if (!(await $.fs.exists(folder))) return { shelves: [], tooMany: 0 }
  const top = await $.fs.list(folder)
  const two = await Promise.all(
    KINDS_OF_FILE.flatMap(kind =>
      top.filter(one => one.name.toLowerCase() === kind && (one.kind === 'dir' || one.isLink)).slice(0, 1).map(async ({ name }) => ({ kind, at: `${folder}/${name}`, all: await listIn($, `${folder}/${name}`) })),
    ),
  )
  const inside = two.flatMap(({ kind, at, all }) => (kind === 'costumes' ? all.filter(isFolder).sort(byName).map(({ name }) => ({ kind, pack: name, at: `${at}/${name}` })) : []))
  const packs = await Promise.all(inside.slice(0, MOST_PACKS).map(async pack => ({ ...pack, files: filesOf(await listIn($, pack.at)) })))

  return {
    shelves: [...two.map(({ all, ...shelf }) => ({ ...shelf, pack: '', files: filesOf(all) })), ...packs].filter(({ files }) => files.length > 0),
    tooMany: inside.length > MOST_PACKS ? inside.length : 0,
  }
}
async function readOne($: EngineInterface, kind: KindOfFile, path: string, { size, isLink }: { size: number; isLink: boolean }): Promise<Read> {
  if (isLink) return { wrong: 'it is only a link. Put the file itself here' }
  // One that can't be right isn't even opened.
  if (size > MOST_TEXT * 4) return { wrong: `it is too long: ${MOST_TEXT} characters is the most` }
  const text = await $.fs.read(path).catch(() => undefined)

  return text === undefined ? { wrong: 'it can’t be opened' } : (kind === 'costumes' ? wearableFrom : actFrom)(text)
}

const WELL_NAMED = 'its name may only have letters, digits, spaces, - and _ in it'
/** A file as it is spoken of, with its pack if it is in one. */
const called = (file: string, pack = ''): string => plain(pack === '' ? file : `${pack}/${file}`, 90)

let looking: Promise<void> | undefined
/** Sees what is there now. Nothing is read that hasn't changed, so this may be asked for often. If the folder can't be read, all stays as it was. */
export async function lookAtOwn($: EngineInterface, isDrawing = false): Promise<void> {
  looking ??= look($).finally(() => (looking = undefined))
  await looking
  // Nothing can be told while something is being drawn, but what is drawn then has it already. Whoever has nothing of their own is told nothing.
  const { costumes, teams, acts, broken } = own
  const now = [costumes, teams, acts, broken].every(all => Object.keys(all).length === 0) ? '' : (last ?? '')
  if (!isDrawing && (await read($, seen)) !== now) await update($, seen, () => now)
}
async function look($: EngineInterface): Promise<void> {
  const folder = await ownFolder($)
  const { shelves, tooMany } = await shelvesIn($, folder)
  const now = stampOf(JSON.stringify([folder, shelves, tooMany]))
  if (now === last) return
  const next: typeof made = new Map()
  const [wearables, acts, broken]: [Record<string, Costume | Team>, Record<string, Act>, Broken[]] = [{}, {}, []]
  /** The files they are from, for what is said about a team. */
  const fileOf: Record<string, string> = {}
  const packs = new Map<string, Pack>()
  if (tooMany > 0) broken.push({ kind: 'costumes', file: `${tooMany} packs`, says: `only the first ${MOST_PACKS} by name are looked at` })
  for (const { kind, pack, at, files } of shelves) {
    if (pack !== '' && !isOwn(ownId(pack))) {
      broken.push({ kind, file: called(pack), says: WELL_NAMED })
      continue
    }
    if (kind === 'costumes') {
      const id = packOf(ownId('x', pack)) ?? ''
      if (!packs.has(id)) packs.set(id, { id, name: pack === '' ? LOOSE : pack })
    }
    if (files.length > MOST_FILES) broken.push({ kind, file: called(`${files.length} files`, pack), says: `only the first ${MOST_FILES} by name are looked at` })
    const into: Record<string, unknown> = kind === 'costumes' ? wearables : acts
    for (const { name, as, ...file } of files.slice(0, MOST_FILES)) {
      const path = `${at}/${name}`
      const id = ownId(name, pack)
      const no = (says: string): void => void broken.push({ kind, file: called(name, pack), says })
      if (!isOwn(id)) no(WELL_NAMED)
      else if (Object.hasOwn(into, id)) no('there is another one with the same name')
      else {
        const before = made.get(path)
        const found = before?.as === as ? before.found : await readOne($, kind, path, file)
        next.set(path, { as, found })
        if ('wrong' in found) no(found.wrong)
        else {
          into[id] = found.is
          if (kind === 'costumes') fileOf[id] = called(name, pack)
        }
      }
    }
  }
  made = next
  const read = Object.entries(wearables)
  const costumes = Object.fromEntries(read.flatMap(([id, one]) => (isTeam(one) ? [] : [[id, one]])))
  hangUp(costumes)
  // Only now is it known who there is for a team.
  const { teams, missing } = gather(Object.fromEntries(read.flatMap(([id, one]) => (isTeam(one) ? [[id, one]] : []))))
  missing.forEach(({ id, says }) => broken.push({ kind: 'costumes', file: fileOf[id] ?? id, says, isThere: true }))
  own = { folder, packs: [...packs.values()], costumes, teams, acts, broken }
  last = now
  teach(acts)
}

/** How long his first picture waits for the folder, in milliseconds. */
const PATIENCE = 400
let hasWaited = false
/** Waits for the first look at it, but not for long. After that nothing ever waits, and whatever is drawn by it is drawn again when something changes. */
export async function ownNow($: EngineInterface): Promise<Own> {
  await read($, seen)
  if (last !== undefined || hasWaited) return own
  hasWaited = true
  let wait: { cancel: () => void } | undefined
  await Promise.race([lookAtOwn($, true).catch(() => undefined), new Promise<void>(done => (wait = $.clock.after(PATIENCE, done)))])
  wait?.cancel()

  return own
}

// ---- What his drawing gets of it ----

/** The most that is handed over, in characters. The app takes 100,000 with everything else. */
const MOST_HANDED = 60_000
const SLOTS = ['hat', 'clothes', 'accessory'] as const
/** Only what hangs there. What somebody picked stays picked, but there is nothing to draw while its file is away. */
const withoutMissing = (look: Look): Look =>
  SLOTS.every(slot => look[slot] === undefined || Object.hasOwn(WARDROBE[slot], look[slot])) ? look : Object.fromEntries(Object.entries(look).filter(([slot, id]) => Object.hasOwn(WARDROBE[slot as keyof Look], id)))

/** What was last to be handed over, for a drawing that asks. */
let packed: { own: string; parcel: Parcel } | undefined
const pack = ({ him, minis }: Everyone, chosen: Chosen): string | undefined => {
  const worn = new Set([him, ...minis].flatMap(look => SLOTS.flatMap(slot => look[slot] ?? [])).filter(isOwn))
  const ticked = Object.values<Kind>(KIND_OF).flatMap(kind => tickedOf(kind, chosen).map(({ id }) => id).filter(isOwn))
  const parcel = { costumes: Object.fromEntries([...worn].sort().flatMap(id => (own.costumes[id] === undefined ? [] : [[id, own.costumes[id]]]))), acts: {} as Record<string, Act> }
  let room = MOST_HANDED - JSON.stringify(parcel).length
  for (const id of ticked) {
    const act = own.acts[id]
    room -= JSON.stringify(act)?.length ?? 0
    if (act !== undefined && room > 0) parcel.acts[id] = act
  }
  if (Object.keys(parcel.costumes).length + Object.keys(parcel.acts).length === 0) return undefined
  const stamp = stampOf(JSON.stringify(parcel))
  if (packed?.own !== stamp) packed = { own: stamp, parcel }

  return stamp
}
/** What everyone wears as far as it is there, and the stamp of what of it is one's own, if any is. */
export async function ownFor($: EngineInterface, everyone: Everyone, chosen: Chosen): Promise<{ everyone: Everyone; own?: string }> {
  await ownNow($)
  const { him, minis } = everyone
  const [a, b, c, d, e] = minis.map(withoutMissing)
  const there: Everyone = [him, ...minis].every(look => withoutMissing(look) === look) ? everyone : { him: withoutMissing(him), minis: [a ?? {}, b ?? {}, c ?? {}, d ?? {}, e ?? {}] }
  const stamp = pack(there, chosen)

  return { everyone: there, ...(stamp !== undefined && { own: stamp }) }
}
/** What a drawing gets that asks for it, or nothing if it said something else. */
export const handOver = (data: unknown): Handed | undefined => (isAsking(data) ? (packed ?? {}) : undefined)

// ---- As Claude writes one ----

/** What tells Claude how to make one, in `skills/make`. */
const SKILL = 'busy-clawd-games:make'
const IS_ONE = /[\\/]busy-clawd[\\/](costumes([\\/][^\\/]+)?|animations)[\\/][^\\/]+\.json$/i
const slashed = (path: string): string => path.replace(/[\\/]+/g, '/')
/** What Claude reads once it has written such a file: what is wrong with it, or how it looks. */
async function lookOver($: EngineInterface, path: string): Promise<string | undefined> {
  const folder = await ownFolder($)
  const from = (kind: KindOfFile): string => `${slashed(folder)}/${kind}/`
  const kind = KINDS_OF_FILE.find(one => slashed(path).toLowerCase().startsWith(from(one).toLowerCase()))
  if (kind === undefined) return undefined
  const [file = '', pack = '', ...further] = slashed(path).slice(from(kind).length).split('/').reverse()
  if (further.length > 0 || (kind === 'animations' && pack !== '')) return undefined
  // One that is under way may have begun before the file was there.
  await looking?.catch(() => undefined)
  await lookAtOwn($).catch(() => undefined)
  const about = own.broken.filter(one => one.kind === kind && (one.file === called(file, pack) || (pack !== '' && one.file === called(pack))))
  const wrong = about.find(({ isThere }) => isThere !== true)
  if (wrong !== undefined) return `busy-clawd can’t use this file yet. ${wrong.says}`
  const id = ownId(file, pack)
  const [costume, team, act] = [own.costumes[id], own.teams[id], own.acts[id]]
  const picture = tidy(`${folder}/pictures/${pack}/${file.replace(/\.json$/i, '')}.png`)
  const keep = (bytes: string): Promise<string> => $.fs.write(picture, { base64: bytes }).then(() => `A picture of it is in ${picture}`, () => '')
  if (kind === 'costumes' && costume !== undefined) {
    const look: Look = Object.fromEntries(SLOTS.filter(slot => costume[slot] !== undefined).map(slot => [slot, id]))
    const saved = await keep(sheetOf(look))

    return ['busy-clawd has it, and nothing is wrong with it.', ...hintsFor(costume), 'This is him in it, a letter for each of his pixels (x is his skin, i his eyes):', ...lettersOf(look, costume.colors), saved && `${saved}: from the front and the back, at his computer and on a mini, on dark and on light.`].filter(Boolean).join('\n')
  }
  if (kind === 'costumes' && team !== undefined) {
    const saved = await keep(sheetOfTeam(team))

    return [about.length === 0 ? 'busy-clawd has it, and nothing is wrong with it.' : 'busy-clawd has it, but not all of it is there.', ...about.map(({ says }) => says), ...namesFor(about.map(({ says }) => says)), saved && `${saved}, on dark and on light.`].filter(Boolean).join('\n')
  }
  if (kind === 'animations' && act !== undefined) {
    const { turns } = KIND_OF[act.when]
    const saved = await keep(sheetOfAct(act.when, turns.findIndex(turn => turn.id === id)))

    return ['busy-clawd has it, and nothing is wrong with it.', ...hintsForAct(act), saved && `${saved}: twelve moments of it, from left to right and from top to bottom.`].filter(Boolean).join('\n')
  }

  return undefined
}
/** Hears it when Claude reads how to make one, and when it writes a file of this kind, and no other. It only adds where the folder is, and how that file looks, to what Claude is told. */
export const hearOwn = (on: On): void => {
  on('skill.prompt', { skill: SKILL }, async ($, e, next) => {
    const done = await next(e)
    const folder = await ownFolder($).catch(() => '~/.claude/busy-clawd')

    return { ...done, text: done.text.replace(/\{\{folder\}\}([\w/]*)/g, (_, rest: string) => tidy(folder + rest)) }
  })

  on('tool.call', { tool: ['Write', 'Edit'], file_path: IS_ONE }, async ($, e, next) => {
    const done = await next(e)
    if (done.deny !== undefined || done.isError === true) return done
    const says = await lookOver($, String((e as { file_path?: unknown }).file_path)).catch(() => undefined)

    return says === undefined ? done : { ...done, context: [...(done.context ?? []), says] }
  })
}
