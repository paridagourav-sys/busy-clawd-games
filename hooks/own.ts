import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Everyone, Look } from '../types'
import { CAPS } from './caps'
import { actFrom, hintsForAct, hintsForCli, isOwn, isTeam, MOST_TEXT, ownId, packOf, wearableFrom } from './format'
import type { Act, Costume, Found, Surface, Team } from './format'
import { plain } from './json'
import { isAsking, stampOf } from './parcel'
import type { Handed, Parcel } from './parcel'
import { lettersOf, momentsOf, png, sheetOfCharacter, sheetOfTeam, viewsOf } from './proof'
import { KIND_OF, teach } from './puppet'
import { tickedOf } from './repertoire'
import type { Chosen } from './repertoire'
import { hangUp, hintsFor } from './tailor'
import { gather, namesFor } from './teams'
import type { Crew } from './crews'
import { asChanged, compare, hisPack, isUntouched, laidOut, layOut, pathFor } from './shelf'
import type { Laid } from './shelf'
import { terminal } from './terminal'
import { WARDROBE } from './wardrobe'

/**
 * Costumes and animations that people made themselves, each a file in a folder of theirs. There are folders for the app and VS Code, and folders
 * for a terminal, and neither has anything to do with the other. One among the costumes is a pack, which goes by the folder's name. Here they are found and read, and hung in his wardrobe and added to what he can do. `format.ts` says what may be in one, and `parcel.ts` how it gets to his drawing.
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
/** What they are called in each place. The two from before there was one for each are still looked into: all that was in there was for the app. */
const FOLDERS: Readonly<Record<Surface, Readonly<Record<KindOfFile, readonly [now: string, ...before: string[]]>>>> = {
  desktop: { costumes: ['costumes-desktop', 'costumes'], animations: ['animations-desktop', 'animations'] },
  cli: { costumes: ['costumes-cli'], animations: ['animations-cli'] },
}
/** Where this session is. */
const surfaceHere = (): Surface => (terminal.isHere ? 'cli' : 'desktop')

// ---- What is there ----

/** Files looked at in each folder, and packs, by their names. */
const [MOST_FILES, MOST_PACKS] = [100, 30] as const
/** What the costumes are called that are in no folder of their own. */
const LOOSE = 'Yours'
export type Pack = { id: string; name: string; at: string }
/** One that nothing can be made of, and why. A team `isThere` all the same if only something that it names isn't. */
export type Broken = { kind: KindOfFile; file: string; says: string; isThere?: boolean }
/** `at` is where each kind of them is, or would be, for where this session is. */
export type Own = { folder: string; at: Readonly<Record<KindOfFile, string>>; packs: readonly Pack[]; costumes: Readonly<Record<string, Costume>>; teams: Readonly<Record<string, Crew>>; acts: Readonly<Record<string, Act>>; broken: readonly Broken[] }
let own: Own = { folder: '', at: { costumes: '', animations: '' }, packs: [], costumes: {}, teams: {}, acts: {}, broken: [] }
/** What is there by now, for where nothing can be waited for. */
export const ownHere = (): Own => own
/** What the pack is called that this hangs in, as its folder is spelled. */
export const packNameOf = (id: string): string => (packOf(id) || undefined) === undefined ? LOOSE.toLowerCase() : (own.packs.find(pack => pack.id === packOf(id))?.name ?? packOf(id) ?? '')
/** Changes whenever something else is there, so that whatever is drawn by it is drawn again. */
const seen = atom({ plugin: 'busy-clawd', key: 'own' } as const, '')

type Read = Found<Costume | Team> | Found<Act>
/** What was made of each file, and how it stood then. Only one that was changed since is read again. */
let made: Kept = new Map()
let last: string | undefined

type Listed = { name: string; kind: string; size: number; mtimeMs: number; isLink: boolean }
type File = { name: string; as: string; size: number; isLink: boolean }
/** One of the two folders, or a pack in the first of them, with the files in it. */
type Shelf = { kind: KindOfFile; pack: string; at: string; files: readonly File[] }
/** Whether a file in a pack of his is still as it was put there. */
const isHis = (laid: Laid, surface: Surface, pack: string, { name, as }: File): boolean => {
  const his = hisPack(pack)

  return his !== undefined && isUntouched(laid, pathFor(surface, his, name), as)
}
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
async function shelvesIn($: EngineInterface, folder: string, surface: Surface): Promise<{ shelves: Shelf[]; at: Record<KindOfFile, string>; tooMany: number }> {
  const { costumes, animations } = FOLDERS[surface]
  const at = { costumes: `${folder}/${costumes[0]}`, animations: `${folder}/${animations[0]}` }
  if (!(await $.fs.exists(folder))) return { shelves: [], at, tooMany: 0 }
  const top = await $.fs.list(folder)
  const two = await Promise.all(
    KINDS_OF_FILE.flatMap(kind =>
      FOLDERS[surface][kind].flatMap(called =>
        top.filter(one => one.name.toLowerCase() === called && (one.kind === 'dir' || one.isLink)).slice(0, 1).map(async ({ name }) => ({ kind, at: `${folder}/${name}`, all: await listIn($, `${folder}/${name}`) })),
      ),
    ),
  )
  // The first that is there, which is the new one if somebody has both.
  KINDS_OF_FILE.forEach(kind => (at[kind] = two.find(one => one.kind === kind)?.at ?? at[kind]))
  const inside = two.flatMap(({ kind, at, all }) => (kind === 'costumes' ? all.filter(isFolder).sort(byName).map(({ name }) => ({ kind, pack: name, at: `${at}/${name}` })) : []))
  const packs = await Promise.all(inside.slice(0, MOST_PACKS).map(async pack => ({ ...pack, files: filesOf(await listIn($, pack.at)) })))

  return {
    shelves: [...two.map(({ all, ...shelf }) => ({ ...shelf, pack: '', files: filesOf(all) })), ...packs].filter(({ files }) => files.length > 0),
    at,
    tooMany: inside.length > MOST_PACKS ? inside.length : 0,
  }
}
async function readOne($: EngineInterface, kind: KindOfFile, surface: Surface, path: string, { size, isLink }: { size: number; isLink: boolean }): Promise<Read> {
  if (isLink) return { wrong: 'it is only a link. Put the file itself here' }
  // One that can't be right isn't even opened.
  if (size > MOST_TEXT * 4) return { wrong: `it is too long: ${MOST_TEXT} characters is the most` }
  const text = await $.fs.read(path).catch(() => undefined)

  return text === undefined ? { wrong: 'it can’t be opened' } : (kind === 'costumes' ? wearableFrom : actFrom)(text, surface)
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
/** All that there is for one place, as it is in the files. */
type There = Pick<Own, 'folder' | 'at' | 'packs' | 'acts' | 'broken'> & { surface: Surface; costumes: Readonly<Record<string, Costume>>; teams: Readonly<Record<string, Team>>; fileOf: Readonly<Record<string, string>> }
type Kept = Map<string, { as: string; found: Read }>
/** Reads all of it. What `was` read before and hasn't changed is taken from there, and `next` gets all that is there now. */
async function readAll($: EngineInterface, folder: string, surface: Surface, { shelves, at: places, tooMany }: Awaited<ReturnType<typeof shelvesIn>>, was: Kept, next: Kept): Promise<There> {
  const [wearables, acts, broken]: [Record<string, Costume | Team>, Record<string, Act>, Broken[]] = [{}, {}, []]
  /** The files they are from, for what is said about a team. */
  const fileOf: Record<string, string> = {}
  const packs = new Map<string, Pack>()
  if (tooMany > 0) broken.push({ kind: 'costumes', file: `${tooMany} collections`, says: `only the first ${MOST_PACKS} by name are looked at` })
  for (const { kind, pack, at, files } of shelves) {
    if (pack !== '' && !isOwn(ownId(pack))) {
      broken.push({ kind, file: called(pack), says: WELL_NAMED })
      continue
    }
    if (kind === 'costumes' && hisPack(pack) === undefined) {
      const id = packOf(ownId('x', pack)) ?? ''
      if (!packs.has(id)) packs.set(id, { id, name: pack === '' ? LOOSE : pack, at })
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
        const before = was.get(path)
        const found = before?.as === as ? before.found : await readOne($, kind, surface, path, file)
        next.set(path, { as, found })
        if ('wrong' in found) no(found.wrong)
        else {
          into[id] = found.is
          if (kind === 'costumes') fileOf[id] = called(name, pack)
        }
      }
    }
  }
  const read = Object.entries(wearables)

  return {
    folder,
    surface,
    at: { costumes: tidy(places.costumes), animations: tidy(places.animations) },
    packs: [...packs.values()].map(pack => ({ ...pack, at: tidy(pack.at) })),
    costumes: Object.fromEntries(read.flatMap(([id, one]) => (isTeam(one) ? [] : [[id, one]]))),
    teams: Object.fromEntries(read.flatMap(([id, one]) => (isTeam(one) ? [[id, one]] : []))),
    acts,
    broken,
    fileOf,
  }
}
/** Hangs all of it in his wardrobe, and has him learn the animations, instead of whatever was there. */
const putUp = ({ folder, at, packs, costumes, teams: spelled, acts, broken, fileOf }: There): Own => {
  hangUp(costumes)
  // Only now is it known who there is for a team.
  const { teams, missing } = gather(spelled)
  teach(acts)

  return { folder, at, packs, costumes, teams, acts, broken: [...broken, ...missing.map(({ id, says }) => ({ kind: 'costumes' as const, file: fileOf[id] ?? id, says, isThere: true }))] }
}
/** What was last put up here. */
let there: There = { folder: '', surface: 'desktop', at: own.at, packs: [], costumes: {}, teams: {}, acts: {}, broken: [], fileOf: {} }
async function look($: EngineInterface): Promise<void> {
  const [folder, surface] = [await ownFolder($), surfaceHere()]
  const [found, laid] = [await shelvesIn($, folder, surface), await laidOut($)]
  const now = stampOf(JSON.stringify([folder, surface, found, laid]))
  if (now === last) return
  const files = new Map<string, boolean>(found.shelves.flatMap(({ kind, pack, files }) => (kind === 'costumes' && hisPack(pack) !== undefined ? files.map(file => [`${hisPack(pack)}/${file.name.replace(/\.json$/i, '')}`, isHis(laid, surface, pack, file)] as const) : [])))
  const all = { ...found, shelves: found.shelves.map(shelf => ({ ...shelf, files: shelf.files.filter(file => !isHis(laid, surface, shelf.pack, file)) })).filter(({ files }) => files.length > 0) }
  const next: Kept = new Map()
  there = await readAll($, folder, surface, all, made, next)
  made = next
  // All at once, or he would be without a hat until the changed one has been read.
  compare(laid, files, surface)
  own = putUp(there)
  last = now
}

/** Puts all that he comes with into the folder, for the app and for a terminal, whichever of them this is, and looks at it. */
export async function layOutHis($: EngineInterface): Promise<void> {
  await layOut($, await ownFolder($))
  await lookAtOwn($)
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
const SLOTS = ['hat', 'clothes', 'accessory', 'character'] as const
const rackHere = (slot: keyof Look): object => (surfaceHere() === 'cli' ? (slot === 'hat' ? CAPS : {}) : WARDROBE[slot])
/** Only what hangs there. What somebody picked stays picked, but there is nothing to draw while its file is away. */
const withoutMissing = (look: Look): Look =>
  SLOTS.every(slot => look[slot] === undefined || Object.hasOwn(rackHere(slot), look[slot])) ? look : Object.fromEntries(Object.entries(look).filter(([slot, id]) => Object.hasOwn(rackHere(slot as keyof Look), id)))

/** What was last to be handed over, for a drawing that asks. */
let packed: { own: string; parcel: Parcel } | undefined
const pack = ({ him, minis }: Everyone, chosen: Chosen): string | undefined => {
  const worn = new Set([him, ...minis].flatMap(look => SLOTS.flatMap(slot => look[slot] ?? [])).filter(isOwn))
  const ticked = Object.values(KIND_OF).flatMap(kind => tickedOf(kind, chosen).map(({ id }) => id).filter(isOwn))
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
  const worn = (look: Look): Look => withoutMissing(asChanged(look))
  const [a, b, c, d, e] = minis.map(worn)
  const there: Everyone = [him, ...minis].every(look => worn(look) === look) ? everyone : { him: worn(him), minis: [a ?? {}, b ?? {}, c ?? {}, d ?? {}, e ?? {}] }
  const stamp = pack(there, chosen)

  return { everyone: there, ...(stamp !== undefined && { own: stamp }) }
}
/** What a drawing gets that asks for it, or nothing if it said something else. */
export const handOver = (data: unknown): Handed | undefined => (isAsking(data) ? (packed ?? {}) : undefined)

// ---- As Claude writes one ----

/** What tells Claude how to make one, in `skills/make`. */
const SKILL = 'busy-clawd:make'
const IS_ONE = /[\\/]busy-clawd[\\/](costumes(-desktop|-cli)?([\\/][^\\/]+)?|animations(-desktop|-cli)?)[\\/][^\\/]+\.json$/i
const slashed = (path: string): string => path.replace(/[\\/]+/g, '/')
const FINE = 'busy-clawd has it, and nothing is wrong with it.'
/** What there is to say about one of these, and how it looks. */
const describe = ({ costumes, teams, acts }: Own, kind: KindOfFile, surface: Surface, id: string, about: readonly Broken[]): { says: readonly string[]; bytes: string; shows: string } | undefined => {
  const [costume, team, act] = [costumes[id], teams[id], acts[id]]
  if (kind === 'costumes' && costume?.character !== undefined) {
    return { says: [FINE, ...hintsFor(costume), `It takes the place of ${[costume.character.animations && 'a mini', costume.character.clawd && 'Clawd himself'].filter(Boolean).join(', or of ')}, and is under Characters in his wardrobe once ${costume.character.animations ? (costume.character.clawd ? 'he or a mini' : 'a mini') : 'he'} is selected there.`], bytes: png(sheetOfCharacter(id)), shows: 'a row for each of its moments, four pictures of each, with a mini beside it to see how large it is' }
  }
  if (kind === 'costumes' && costume !== undefined) {
    const look: Look = surface === 'cli' ? { hat: id } : Object.fromEntries(SLOTS.filter(slot => costume[slot] !== undefined).map(slot => [slot, id]))
    const letters = surface === 'cli' ? 'This is him in it, a letter for each dot of the terminal' : 'This is him in it, a letter for each of his pixels'

    return {
      says: [FINE, ...(surface === 'cli' ? hintsForCli : hintsFor)(costume), `${letters} (x is his skin, i his eyes):`, ...lettersOf(look, costume.colors, surface)],
      bytes: png(viewsOf(look, surface)),
      shows: 'from the front, from behind, at his computer and on a mini, on dark and on light',
    }
  }
  if (kind === 'costumes' && team !== undefined) return { says: [about.length === 0 ? FINE : 'busy-clawd has it, but not all of it is there.', ...about.map(({ says }) => says), ...namesFor(about.map(({ says }) => says))], bytes: sheetOfTeam(team, surface), shows: 'all of them, on dark and on light' }
  if (kind === 'animations' && act !== undefined) {
    return { says: [FINE, ...hintsForAct(act)], bytes: png(momentsOf(act.when, KIND_OF[act.when].turns.findIndex(turn => turn.id === id), surface)), shows: 'twelve moments of it, from left to right and from top to bottom' }
  }

  return undefined
}
/** What Claude reads once it has written such a file: what is wrong with it, or how it looks. That may also be one for the other place. */
async function lookOver($: EngineInterface, path: string): Promise<string | undefined> {
  const folder = await ownFolder($)
  const at = slashed(path)
  const places = (['desktop', 'cli'] as const).flatMap(surface => KINDS_OF_FILE.flatMap(kind => FOLDERS[surface][kind].map(called => ({ surface, kind, from: `${slashed(folder)}/${called}/` }))))
  const place = places.find(({ from }) => at.toLowerCase().startsWith(from.toLowerCase()))
  if (place === undefined) return undefined
  const { surface, kind, from } = place
  const [file = '', pack = '', ...further] = at.slice(from.length).split('/').reverse()
  if (further.length > 0 || (kind === 'animations' && pack !== '')) return undefined
  // One that is under way may have begun before the file was there.
  await looking?.catch(() => undefined)
  await lookAtOwn($).catch(() => undefined)
  const isHere = surface === surfaceHere()
  const other = isHere ? undefined : await readAll($, folder, surface, await shelvesIn($, folder, surface), new Map(), new Map())
  // From here on nothing waits for anything until all is there again as it was, so nobody sees him without his things.
  const all = other === undefined ? own : putUp(other)
  const about = all.broken.filter(one => one.kind === kind && (one.file === called(file, pack) || (pack !== '' && one.file === called(pack))))
  const wrong = about.find(({ isThere }) => isThere !== true)
  const its = wrong === undefined ? describe(all, kind, surface, ownId(file, pack), about) : undefined
  if (other !== undefined) putUp(there)
  if (wrong !== undefined) return `busy-clawd can’t use this file yet. ${wrong.says}`
  if (its === undefined) return undefined
  const picture = tidy(`${folder}/pictures/${surface}/${pack}/${file.replace(/\.json$/i, '')}.png`)
  const saved = await $.fs.write(picture, { base64: its.bytes }).then(() => `A picture of it is in ${picture}: ${its.shows}.`, () => '')
  const where = isHere ? '' : surface === 'cli' ? 'It is for a terminal, and this isn’t one, so he doesn’t have it here.' : 'It is for the app and VS Code, and this is a terminal, so he doesn’t have it here.'

  return [...its.says, where, saved].filter(Boolean).join('\n')
}
/** Hears it when Claude reads how to make one, and when it writes a file of this kind, and no other. It only adds where the folder is, whether this is the app or a terminal, and how that file looks, to what Claude is told. */
export const hearOwn = (on: On): void => {
  on('skill.prompt', { skill: SKILL }, async ($, e, next) => {
    const done = await next(e)
    const folder = await ownFolder($).catch(() => '~/.claude/busy-clawd')

    return { ...done, text: done.text.replaceAll('{{here}}', surfaceHere()).replace(/\{\{folder\}\}([\w/-]*)/g, (_, rest: string) => tidy(folder + rest)) }
  })

  on('tool.call', { tool: ['Write', 'Edit'], file_path: IS_ONE }, async ($, e, next) => {
    const done = await next(e)
    if (done.deny !== undefined || done.isError === true) return done
    const says = await lookOver($, String((e as { file_path?: unknown }).file_path)).catch(() => undefined)

    return says === undefined ? done : { ...done, context: [...(done.context ?? []), says] }
  })
}
