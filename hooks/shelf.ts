import type { EngineInterface } from 'claude-code'
import type { Look } from '../types'
import { CAPS } from './caps'
import { CREWS } from './crews'
import { isOwn, ownId } from './format'
import type { Surface } from './format'
import { BESIDES_GAMES, fileFor, HIS, packOfTeam, packOfThing, slugOf } from './packs'
import { WARDROBE } from './wardrobe'

/**
 * Everything he comes with is in the folder as well, as files like anybody's own: that is the easiest way to see how one is made, and to
 * change one. As long as nobody has touched a file he wears what is in his own wardrobe, which is drawn finer than a file can say. Once
 * somebody changes one he wears that instead, everywhere, and one that is thrown away is gone from his wardrobe. If the whole folder of
 * a pack is thrown away, all of it is there again the next time.
 *
 * A collection is a folder that goes by its name, with a folder in it for each kind: costumes and animations, for the app and for a terminal. Basic and
 * Extra are his, and in Yours all four are there from the start, each with a text that says what goes in there, or nobody would know of them.
 *
 * Until 3.3.0 it was the other way round: `costumes-desktop/Basic`. What he put there himself moves, and whatever somebody has changed stays where it is.
 */
type Slot = keyof Look
const SLOTS = ['hat', 'clothes', 'accessory'] as const
const FOLDERS = ['costumes-desktop', 'costumes-cli', 'animations-desktop', 'animations-cli'] as const
const [COSTUME, TEXT] = [/\.json$/i, /\.txt$/i]
/** What a file is kept as in the store. Those for the app were there first, so they are only `<pack>/<file>`. */
export const pathFor = (surface: Surface, pack: string, file: string): string => `${surface === 'cli' ? `${FOLDERS[1]}/` : ''}${pack}/${file}`
/** The collection of whatever is in none. */
export const LOOSE = 'Yours'
/** Where all of it is, in his own folder and in somebody's, and where it was there before. In a terminal there are too few for more than one collection. */
const SHELVES: readonly { from: string; to: string; old?: string; as: string; only: RegExp }[] = [
  ...BESIDES_GAMES.map(({ name }) => ({ from: `${FOLDERS[0]}/${name}`, to: `${name}/${FOLDERS[0]}`, old: `${FOLDERS[0]}/${name}`, as: pathFor('desktop', name, ''), only: COSTUME })),
  ...BESIDES_GAMES.slice(0, 1).map(({ name }) => ({ from: `${FOLDERS[1]}/${name}`, to: `${name}/${FOLDERS[1]}`, old: `${FOLDERS[1]}/${name}`, as: pathFor('cli', name, ''), only: COSTUME })),
  ...FOLDERS.map(at => ({ from: at, to: `${LOOSE}/${at}`, old: at, as: `${at}/`, only: TEXT })),
  { from: 'collections', to: '', as: 'collections/', only: TEXT },
]
/**
 * Which files were put there, by what `pathFor` says, and what they were like then. Those that are only on their way are kept apart: if they never
 * arrive, as the disk is full or Claude Code is closed, nobody has thrown them away.
 */
type Files = Readonly<Record<string, string>>
export type Laid = { files: Files; coming: Files }
const [LAID, COMING] = ['laid-out', 'laying-out'] as const
type Entry = { name: string; kind: string; size: number; mtimeMs: number }
/** A copy has the date of what it is a copy of, but for what a disk makes of that. */
const stampOf = ({ size, mtimeMs }: Pick<Entry, 'size' | 'mtimeMs'>): string => `${size}.${Math.round(mtimeMs)}`
const isSame = (one: string | undefined, other: string): boolean => {
  const [[size, at], [size2, at2]] = [(one ?? '').split('.'), other.split('.')]

  return size === size2 && Math.abs(Number(at) - Number(at2)) <= 2000
}
/** The pack of his that a folder is for, however it is spelled. */
export const hisPack = (folder: string): string | undefined => HIS.find(({ id }) => id === folder.toLowerCase())?.name
async function filesIn($: EngineInterface, at: string, only: RegExp): Promise<ReadonlyMap<string, string> | undefined> {
  if (!(await $.fs.exists(at))) return undefined
  const all = await $.fs.list(at)

  return new Map(all.filter(({ name, kind }) => kind === 'file' && only.test(name)).map(one => [one.name, stampOf(one)]))
}
/** What was put there last, by any session. */
export async function laidOut($: EngineInterface): Promise<Laid> {
  const [files, coming] = await Promise.all([$.store.get(LAID).catch(() => undefined), $.store.get(COMING).catch(() => undefined)])

  return { files: Object(files ?? {}) as Files, coming: Object(coming ?? {}) as Files }
}
/** Puts them all there, and new ones after an update. Whatever somebody has changed or thrown away stays as it is. */
export async function layOut($: EngineInterface, folder: string): Promise<void> {
  const { files: was } = await laidOut($)
  const now: Record<string, string> = {}
  const copies: (readonly [path: string, from: string, to: string])[] = []
  const drops: string[] = []
  /** What is still where it was before, by what it is kept as. It goes once it is in the new place. */
  const moves: (readonly [path: string, at: string])[] = []
  for (const { from: its, to: there, old, as, only } of SHELVES) {
    const [from, to, before] = [`${$.plugin.root}/${its}`, there === '' ? folder : `${folder}/${there}`, `${folder}/${old}`]
    const [his, theirs, all] = await Promise.all([filesIn($, from, only), filesIn($, to, only), old === undefined ? undefined : filesIn($, before, only)])
    const olds = all?.size === 0 ? undefined : all
    if (his === undefined || his.size === 0) {
      // Something is wrong with the mod's own folder, such as an update that isn't done. All stays as it was put there last.
      Object.entries(was).forEach(([path, stamp]) => path.startsWith(as) && !path.slice(as.length).includes('/') && (now[path] = stamp))
      continue
    }
    for (const [file, stamp] of his) {
      const path = `${as}${file}`
      const [there, older, known] = [theirs?.get(file), olds?.get(file), was[path]]
      now[path] = stamp
      if (older !== undefined) {
        // Somebody's own by now, so it stays there, and he wears that.
        if (!isSame(known, older) && !isSame(stamp, older)) continue
        moves.push([path, `${before}/${file}`])
      }
      if (there === undefined ? older === undefined && (theirs ?? olds) !== undefined && known !== undefined : isSame(stamp, there)) continue
      // One that is neither what was put there last nor what there is now is somebody's own.
      if (there !== undefined && !isSame(known, there)) continue
      copies.push([path, `${from}/${file}`, `${to}/${file}`])
    }
    const gone = (all: ReadonlyMap<string, string> | undefined, at: string): void => all?.forEach((stamp, file) => !his.has(file) && isSame(was[`${as}${file}`], stamp) && drops.push(`${at}/${file}`))
    gone(theirs, to)
    gone(olds, before)
  }
  // First what they are like, so that nobody takes one that was just put there for somebody's own.
  if (copies.length > 0) await $.store.set(COMING, now)
  const failed = new Set<string>()
  for (let i = 0; i < copies.length; i += 16) {
    await Promise.all(
      copies.slice(i, i + 16).map(async ([path, from, to]) =>
        $.fs.copy(from, to).catch(() => {
          failed.add(path)
          const { [path]: before } = was
          if (before === undefined) delete now[path]
          else now[path] = before
        }),
      ),
    )
  }
  if (JSON.stringify(now) !== JSON.stringify(was)) await $.store.set(LAID, now)
  drops.push(...moves.flatMap(([path, at]) => (failed.has(path) ? [] : [at])))
  await Promise.all(drops.map(async at => $.fs.remove(at).catch(() => undefined)))
  // Of the folders from before only those go that have nothing left in them: the others can't be removed.
  if (moves.length > 0) for (const at of [...SHELVES.flatMap(({ old }) => (old?.includes('/') === true ? [old] : [])), ...FOLDERS]) await $.fs.remove(`${folder}/${at}`).catch(() => undefined)
}

// ---- What became of them ----

/** By `<slot>/<id>` or `team/<id>`: the id of what somebody made of it, or nothing if it was thrown away. */
let changed: ReadonlyMap<string, string | undefined> = new Map()
type Named = ReadonlyMap<string, readonly [slot: Slot | 'team', id: string]>
const paths: Partial<Record<Surface, Named>> = {}
const packName = (pack: string): string => HIS.find(({ id }) => id === pack)?.name ?? ''
const hisCaps = (): Named => new Map(Object.entries(CAPS).filter(([id]) => !isOwn(id)).map(([id, { name }]) => [`${packName('basic')}/${slugOf(name)}`, ['hat', id]] as const))
const hisOthers = (): Named =>
  new Map<string, readonly [slot: Slot | 'team', id: string]>([
    ...SLOTS.flatMap(slot => Object.keys(WARDROBE[slot]).filter(id => !isOwn(id)).map(id => [`${packName(packOfThing(slot, id))}/${fileFor(slot, id)}`, [slot, id]] as const)),
    ...Object.keys(CREWS).filter(id => !isOwn(id)).map(id => [`${packName(packOfTeam(id))}/${fileFor('team', id)}`, ['team', id]] as const),
  ])
/** All that is his in one place, by the file it is in, without `.json`. */
export const hisFiles = (surface: Surface = 'desktop'): Named => (paths[surface] ??= surface === 'cli' ? hisCaps() : hisOthers())
/** Whether a file is as it was put there. */
export const isUntouched = ({ files, coming }: Laid, path: string, stamp: string): boolean => isSame(files[path], stamp) || isSame(coming[path], stamp)
/** `there` has the files that are in the folder, by their paths without `.json`, and whether each is as it was put there. If a whole pack is away it only hasn't come back yet. */
export const compare = ({ files }: Laid, there: ReadonlyMap<string, boolean>, surface: Surface): void => {
  const packs = new Set([...there.keys()].map(path => path.split('/')[0]))
  changed = new Map(
    [...hisFiles(surface)].flatMap(([path, [slot, id]]): [string, string | undefined][] => {
      const [pack = '', file = ''] = path.split('/')
      if (files[pathFor(surface, pack, `${file}.json`)] === undefined || !packs.has(pack)) return []

      return !there.has(path) ? [[`${slot}/${id}`, undefined]] : there.get(path) === false ? [[`${slot}/${id}`, ownId(file, pack)]] : []
    }),
  )
}
/** Whether something of his is still offered as it was, and not as somebody's own or not at all. */
export const isAsItWas = (slot: Slot | 'team', id: string): boolean => !changed.has(`${slot}/${id}`)
/** What someone really has on, now that some of it may have been changed or thrown away. The same object if none of it was. */
export const asChanged = (look: Look): Look =>
  look.character !== undefined || SLOTS.every(slot => look[slot] === undefined || isAsItWas(slot, look[slot]))
    ? look
    : Object.fromEntries(
        SLOTS.flatMap(slot => {
          const id = look[slot]
          const now = id === undefined || isAsItWas(slot, id) ? id : changed.get(`${slot}/${id}`)

          return now === undefined ? [] : [[slot, now]]
        }),
      )
