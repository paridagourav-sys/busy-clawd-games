import { expect } from 'claude-code/testing'
import type { EngineInterface } from 'claude-code'
import { CREWS } from './crews'
import { isOwn } from './format'
import { layOutHis, lookAtOwn, ownFor, ownHere } from './own'
import { HIS, packOfTeam, packOfThing } from './packs'
import { test } from './patient'
import { asChanged, hisFiles, isAsItWas } from './shelf'
import { filmFor } from './takes'
import { terminal } from './terminal'
import { NOBODY, WARDROBE } from './wardrobe'

const [HOME, ROOT] = ['C:/Users/me/settings/busy-clawd', 'C:/mods/busy-clawd']
type Files = Map<string, { text: string; at: number }>
const at = (path: string): string => path.replaceAll('\\', '/')
/** A disk with what he comes with on it, and a store. */
const disk = (files: Files) => {
  const [store, state] = [new Map<string, unknown>(), new Map<string, unknown>()]
  const did: string[] = []
  const inside = (folder: string) => [...files].filter(([path]) => path.startsWith(`${at(folder)}/`)).map(([path, its]) => ({ rest: path.slice(folder.length + 1).split('/'), ...its }))
  const $ = {
    plugin: { root: ROOT },
    env: { get: async (name: string) => (name === 'CLAUDE_CONFIG_DIR' ? 'C:/Users/me/settings' : undefined) },
    clock: { after: () => ({ cancel: () => undefined }) },
    state: { get: async ({ key }: { key: string }) => ({ value: state.get(key), version: state.has(key) ? 1 : 0 }), set: async ({ key }: { key: string }, value: unknown) => (state.set(key, value), { isSet: true, version: 1 }) },
    store: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, structuredClone(value)) },
    fs: {
      exists: async (path: string) => files.has(at(path)) || inside(path).length > 0,
      read: async (path: string) => files.get(at(path))?.text ?? '',
      list: async (path: string) => {
        const its = inside(path)
        if (its.length === 0) throw new Error('ENOENT')
        return [
          ...[...new Set(its.flatMap(({ rest: [name = '', ...more] }) => (more.length > 0 ? [name] : [])))].map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })),
          ...its.flatMap(({ rest: [name = '', ...more], text, at: mtimeMs }) => (more.length > 0 ? [] : [{ name, kind: 'file', size: text.length, mtimeMs, isLink: false }])),
        ]
      },
      copy: async (from: string, to: string) => {
        const one = files.get(at(from))
        if (one === undefined) throw new Error('ENOENT')
        did.push(`+${at(to).slice(HOME.length + 1).replace('/costumes-desktop/', '/')}`)
        // A disk may keep a date a little less exactly.
        files.set(at(to), { ...one, at: one.at + 0.4 })
      },
      remove: async (path: string) => {
        if (!files.has(at(path))) throw new Error('ENOENT')
        did.push(`-${at(path).slice(HOME.length + 1).replace('/costumes-desktop/', '/')}`)
        files.delete(at(path))
      },
    },
  } as unknown as EngineInterface

  return { $, did: () => did.splice(0) }
}
const HAT = ['rrrrrrrrrrrrrrrrrrrrrrrr']
const his = (files: Files, path: string, what: object = { name: 'It', hat: { picture: HAT } }, when = 1_000_000): void => void files.set(`${ROOT}/costumes-desktop/${path}.json`, { text: JSON.stringify(what), at: when })
const comesWith = (): Files => {
  const files: Files = new Map()
  for (const path of ['Basic/top-hat', 'Basic/pirate-hat', 'Extra/wizards-hat']) his(files, path)
  his(files, 'Basic/gentleclawds', { name: 'Gentleclawds', team: { him: { hat: 'Top hat' }, minis: [{ hat: 'Top hat' }] } })

  return files
}
const mine = (path: string): string => `${HOME}/${path.replace('/', '/costumes-desktop/')}.json`
/** Where they were until 3.3.0. */
const older = (path: string): string => `${HOME}/costumes-desktop/${path}.json`
const [TOP, PIRATE] = [{ hat: 'top' }, { hat: 'pirate' }]

test('everything he comes with has a file of its own, by a name that is right for one', () => {
  const files = [...hisFiles()]
  const many = (list: object): number => Object.keys(list).filter(id => !isOwn(id)).length
  expect([files.length, files.filter(([path]) => !/^(Basic|Extra)\/[a-z\d]+(-[a-z\d]+)*$/.test(path)).map(([path]) => path)]).toEqual([many(WARDROBE.hat) + many(WARDROBE.clothes) + many(WARDROBE.accessory) + many(CREWS), []])
  expect([packOfThing('hat', 'own:basic/x'), packOfTeam('own:extra/x'), packOfThing('hat', 'own:mine/x'), HIS.length]).toEqual(['basic', 'extra', 'own:mine', 2])
})
test('they are put into the folder once, and nothing is different for anybody', async () => {
  const files = comesWith()
  const { $, did } = disk(files)
  await layOutHis($)
  expect(did().sort()).toEqual(['+Basic/gentleclawds.json', '+Basic/pirate-hat.json', '+Basic/top-hat.json', '+Extra/wizards-hat.json'])
  await layOutHis($)
  expect([did(), Object.keys(ownHere().costumes), ownHere().packs, ownHere().broken, asChanged(TOP) === TOP]).toEqual([[], [], [], [], true])
})
test('one that somebody changes is worn instead, in a team as well, and one thrown away is gone', async () => {
  const files = comesWith()
  const { $, did } = disk(files)
  await layOutHis($)
  did()
  files.set(mine('Basic/top-hat'), { text: JSON.stringify({ name: 'Taller hat', hat: { picture: [...HAT, ...HAT] } }), at: 9_000_000 })
  files.delete(mine('Basic/pirate-hat'))
  files.set(mine('Basic/bee'), { text: JSON.stringify({ name: 'Bee', hat: { picture: HAT } }), at: 9_000_000 })
  await layOutHis($)
  // Neither is put back.
  expect([did(), Object.keys(ownHere().costumes).sort(), ownHere().packs]).toEqual([[], ['own:basic/bee', 'own:basic/top-hat'], []])
  expect([isAsItWas('hat', 'top'), isAsItWas('hat', 'pirate'), isAsItWas('hat', 'wizard'), asChanged(TOP), asChanged(PIRATE)]).toEqual([false, false, true, { hat: 'own:basic/top-hat' }, {}])
  const { everyone } = await ownFor($, { ...NOBODY, him: { ...TOP, clothes: 'tuxedo' }, minis: [PIRATE, {}, {}, {}, {}] }, {})
  expect([everyone.him, everyone.minis[0]]).toEqual([{ hat: 'own:basic/top-hat', clothes: 'tuxedo' }, {}])
  // As it was, and he has his own again.
  files.delete(mine('Basic/top-hat'))
  await lookAtOwn($)
  expect([isAsItWas('hat', 'top'), asChanged(TOP)]).toEqual([false, {}])
  for (const path of [...files.keys()].filter(path => path.startsWith(`${HOME}/Basic`))) files.delete(path)
  await layOutHis($)
  expect([did().sort(), isAsItWas('hat', 'top'), isAsItWas('hat', 'pirate')]).toEqual([['+Basic/gentleclawds.json', '+Basic/pirate-hat.json', '+Basic/top-hat.json'], true, true])
})
test('an update changes only what nobody has touched, and takes away what he has no more', async () => {
  const files = comesWith()
  const { $, did } = disk(files)
  await layOutHis($)
  did()
  files.set(mine('Basic/top-hat'), { text: JSON.stringify({ name: 'Mine now', hat: { picture: HAT } }), at: 9_000_000 })
  for (const path of ['Basic/top-hat', 'Basic/pirate-hat']) his(files, path, { name: 'New', hat: { picture: [...HAT, ...HAT] } }, 20_000_000)
  his(files, 'Extra/cone')
  files.delete(`${ROOT}/costumes-desktop/Extra/wizards-hat.json`)
  await layOutHis($)
  expect([did().sort(), files.get(mine('Basic/top-hat'))?.text.includes('Mine now'), asChanged(TOP), asChanged(PIRATE)]).toEqual([['+Basic/pirate-hat.json', '+Extra/cone.json', '-Extra/wizards-hat.json'], true, { hat: 'own:basic/top-hat' }, PIRATE])
})
test('a folder that can not be written to changes nothing', async () => {
  const { $ } = disk(comesWith())
  Object.assign($.fs, { copy: async () => Promise.reject(new Error('EACCES')) })
  await layOutHis($)
  // He still has all of his, as none of it was ever there.
  expect(asChanged(TOP)).toBe(TOP)
})

const FOUR = ['costumes-desktop', 'costumes-cli', 'animations-desktop', 'animations-cli']
const CAP = ['..rrrrrrrr..', 'rrrrrrrrrrrr']
/** With what there is for a terminal, and the text in each of the four folders. */
const comesWithAll = (): Files => {
  const files = comesWith()
  for (const name of ['santa-hat', 'wizards-hat', 'top-hat', 'crown']) files.set(`${ROOT}/costumes-cli/Basic/${name}.json`, { text: JSON.stringify({ name, hat: { picture: CAP } }), at: 1_000_000 })
  for (const folder of [...FOUR, 'collections']) files.set(`${ROOT}/${folder}/how to.txt`, { text: `What goes into ${folder}`, at: 1_000_000 })

  return files
}
const theirs = (files: Files): string[] => [...files.keys()].filter(path => path.startsWith(HOME)).map(path => path.slice(HOME.length + 1)).sort()
const inTerminal = async (what: () => Promise<void>): Promise<void> => {
  try {
    terminal.isHere = true
    await what()
  } finally {
    terminal.isHere = false
  }
}
/** As it is for everybody else. */
const goBack = async (): Promise<void> => lookAtOwn(disk(new Map()).$)

test('all four folders are there from the first session on, wherever that is, with a text in each and his hats for a terminal in theirs', async () => {
  const all = ['how to.txt', ...FOUR.map(folder => `Yours/${folder}/how to.txt`), ...['crown', 'santa-hat', 'top-hat', 'wizards-hat'].map(name => `Basic/costumes-cli/${name}.json`), ...['gentleclawds', 'pirate-hat', 'top-hat'].map(name => `Basic/costumes-desktop/${name}.json`), 'Extra/costumes-desktop/wizards-hat.json'].sort()
  const [app, cli] = [comesWithAll(), comesWithAll()]
  const inApp = disk(app)
  await layOutHis(inApp.$)
  inApp.did()
  await layOutHis(inApp.$)
  expect([theirs(app), inApp.did(), ownHere().broken, Object.keys(ownHere().costumes)]).toEqual([all, [], [], []])
  await inTerminal(async () => {
    const { $ } = disk(cli)
    await layOutHis($)
    // As he comes there, too: nobody has made anything of their own.
    expect([theirs(cli), ownHere().broken, ownHere().packs, Object.keys(ownHere().costumes), isAsItWas('hat', 'santa')]).toEqual([all, [], [], [], true])
  })
  await goBack()
})
test('every hat he has in a terminal has a file there, by its name', () => {
  expect([...hisFiles('cli')]).toEqual([['Basic/santa-hat', ['hat', 'santa']], ['Basic/wizards-hat', ['hat', 'wizard']], ['Basic/top-hat', ['hat', 'top']], ['Basic/crown', ['hat', 'crown']]])
})
test('a text that somebody throws away stays away, and a folder that is thrown away is there again', async () => {
  const files = comesWithAll()
  const { $ } = disk(files)
  await layOutHis($)
  files.delete(`${HOME}/Yours/costumes-desktop/how to.txt`)
  // This disk has no empty folders, so there is something else in it.
  files.set(`${HOME}/Yours/costumes-desktop/bee.json`, { text: JSON.stringify({ name: 'Bee', hat: { picture: HAT } }), at: 9_000_000 })
  files.delete(`${HOME}/Yours/animations-cli/how to.txt`)
  files.set(`${HOME}/Yours/animations-desktop/how to.txt`, { text: 'My own notes', at: 9_000_000 })
  await layOutHis($)
  expect([files.has(`${HOME}/Yours/costumes-desktop/how to.txt`), files.has(`${HOME}/Yours/animations-cli/how to.txt`), files.get(`${HOME}/Yours/animations-desktop/how to.txt`)?.text]).toEqual([false, true, 'My own notes'])
})
test('in a terminal a hat that somebody changes is worn instead, and one thrown away is gone, but not in the app', async () => {
  const files = comesWithAll()
  const { $ } = disk(files)
  await layOutHis($)
  files.set(`${HOME}/Basic/costumes-cli/top-hat.json`, { text: JSON.stringify({ name: 'Taller hat', hat: { picture: [...CAP, ...CAP] } }), at: 9_000_000 })
  files.delete(`${HOME}/Basic/costumes-cli/crown.json`)
  await layOutHis($)
  expect([isAsItWas('hat', 'top'), isAsItWas('hat', 'crown'), files.has(`${HOME}/Basic/costumes-cli/crown.json`)]).toEqual([true, true, false])
  await inTerminal(async () => {
    await layOutHis($)
    expect([Object.keys(ownHere().costumes), ownHere().packs, asChanged(TOP), asChanged({ hat: 'crown' }), asChanged({ hat: 'santa' })]).toEqual([['own:basic/top-hat'], [], { hat: 'own:basic/top-hat' }, {}, { hat: 'santa' }])
  })
  await goBack()
})
test('whoever comes from before there were four gets the rest, and nothing of theirs is touched', async () => {
  const [before, files] = [comesWith(), comesWithAll()]
  const { $ } = disk(files)
  // What the version before put there, and kept in the store.
  await layOutHis(Object.assign($, { fs: { ...$.fs, list: async (path: string) => disk(new Map([...before, ...[...files].filter(([at]) => at.startsWith(HOME))])).$.fs.list(path), exists: async (path: string) => (at(path).startsWith(ROOT) ? disk(before).$.fs.exists(path) : disk(files).$.fs.exists(path)) } }))
  expect(theirs(files).some(path => path.includes('costumes-cli'))).toBe(false)
  files.delete(mine('Basic/pirate-hat'))
  files.set(mine('Basic/top-hat'), { text: JSON.stringify({ name: 'Mine now', hat: { picture: HAT } }), at: 9_000_000 })
  const { list, exists } = disk(files).$.fs
  Object.assign($.fs, { list, exists })
  await layOutHis($)
  expect([theirs(files).filter(path => path.startsWith('Basic/costumes-cli')).length, FOUR.every(folder => files.has(`${HOME}/Yours/${folder}/how to.txt`)), files.has(mine('Basic/pirate-hat')), files.get(mine('Basic/top-hat'))?.text.includes('Mine now'), files.has(`${HOME}/how to.txt`)]).toEqual([4, true, false, true, true])
  await goBack()
})
test('while the folder of the mod itself is not all there, as in an update, nothing is forgotten or taken away', async () => {
  const files = comesWithAll()
  const { $ } = disk(files)
  await layOutHis($)
  files.delete(mine('Basic/pirate-hat'))
  const all = theirs(files)
  const [put, away] = [new Map(files), [...files.keys()].filter(path => path.startsWith(ROOT))]
  away.forEach(path => files.delete(path))
  await layOutHis($)
  expect(theirs(files)).toEqual(all)
  away.forEach(path => files.set(path, put.get(path) ?? { text: '', at: 0 }))
  await layOutHis($)
  // It still knows that this one was thrown away.
  expect([theirs(files), isAsItWas('hat', 'pirate')]).toEqual([all, false])
  await goBack()
})
test('one that never arrived was not thrown away, and comes the next time', async () => {
  const files = comesWith()
  const { $, did } = disk(files)
  const { copy } = $.fs
  // The disk is full after the first.
  let left = 1
  Object.assign($.fs, { copy: async (from: string, to: string) => ((left -= 1) >= 0 ? copy(from, to) : Promise.reject(new Error('ENOSPC'))) })
  await layOutHis($)
  expect([did().length, ['top', 'pirate', 'wizard'].filter(id => !isAsItWas('hat', id)), Object.keys(ownHere().costumes)]).toEqual([1, [], []])
  // Or Claude Code was closed halfway through, before anything was said to be there.
  Object.assign($.fs, { copy })
  await layOutHis($)
  expect([did().length, isAsItWas('hat', 'top'), Object.keys(ownHere().costumes)]).toEqual([3, true, []])
})
test('while a changed one is being read he still has his own on', async () => {
  const files = comesWith()
  const { $ } = disk(files)
  await layOutHis($)
  files.set(mine('Basic/top-hat'), { text: JSON.stringify({ name: 'Taller hat', hat: { picture: HAT } }), at: 9_000_000 })
  let answer = (_: string): void => undefined
  Object.assign($.fs, { read: async () => new Promise<string>(done => (answer = done)) })
  const looking = lookAtOwn($)
  for (let i = 0; i < 50; i++) await Promise.resolve()
  expect(asChanged(TOP)).toBe(TOP)
  answer(files.get(mine('Basic/top-hat'))?.text ?? '')
  await looking
  expect([asChanged(TOP), Object.keys(ownHere().costumes)]).toEqual([{ hat: 'own:basic/top-hat' }, ['own:basic/top-hat']])
})
test('in VS Code he is filmed in what somebody made of one of his, in the same folder as for the app', async () => {
  const files = comesWith()
  const { $ } = disk(files)
  await layOutHis($)
  const film = async (now: number): Promise<string> => {
    const { everyone, own } = await ownFor($, { ...NOBODY, him: TOP }, {})
    return filmFor({ act: 'idle', computer: 0, helpers: [], task: 'reply', most: 5, everyone, room: 0, ...(own !== undefined && { own }) } as unknown as Parameters<typeof filmFor>[0], now).source
  }
  const GREEN = '#12ab34'
  const before = await film(1_000_000)
  files.set(mine('Basic/top-hat'), { text: JSON.stringify({ name: 'Green hat', colors: { 1: GREEN }, hat: { picture: ['1'.repeat(24)] } }), at: 9_000_000 })
  await lookAtOwn($)
  // It is another film right away, though he does nothing new.
  expect([before.includes(GREEN), (await film(1_000_100)).includes(GREEN)]).toEqual([false, true])
})

/** Puts all of it where it was until 3.3.0, as that version left it. */
const asBefore = (files: Files): void => {
  for (const [path, its] of [...files]) {
    const [, name = '', kind = '', file = ''] = /^C:\/Users\/me\/settings\/busy-clawd\/([^/]+)\/([^/]+)\/(.+)$/.exec(path) ?? []
    if (name === '') continue
    files.delete(path)
    files.set(`${HOME}/${name === 'Yours' ? kind : `${kind}/${name}`}/${file}`, its)
  }
  files.delete(`${HOME}/how to.txt`)
}
test('what he put there before 3.4.0 moves into collections, and what somebody changed or threw away stays as they left it', async () => {
  const files = comesWithAll()
  const { $, did } = disk(files)
  await layOutHis($)
  asBefore(files)
  files.delete(older('Basic/pirate-hat'))
  files.set(older('Basic/top-hat'), { text: JSON.stringify({ name: 'Mine now', hat: { picture: HAT } }), at: 9_000_000 })
  files.set(older('sam/cone'), { text: JSON.stringify({ name: 'Cone', hat: { picture: HAT } }), at: 9_000_000 })
  files.set(older('bee'), { text: JSON.stringify({ name: 'Bee', hat: { picture: HAT } }), at: 9_000_000 })
  await layOutHis($)
  expect(theirs(files).filter(path => /^(costumes|animations)-/.test(path))).toEqual(['costumes-desktop/Basic/top-hat.json', 'costumes-desktop/bee.json', 'costumes-desktop/sam/cone.json'])
  expect([files.has(mine('Basic/gentleclawds')), files.has(mine('Extra/wizards-hat')), files.has(mine('Basic/pirate-hat')), files.has(mine('Basic/top-hat'))]).toEqual([true, true, false, false])
  // He wears the changed one, has no pirate hat any more, and all of theirs goes by the names it had.
  expect([asChanged(TOP), asChanged(PIRATE), Object.keys(ownHere().costumes).sort(), ownHere().broken]).toEqual([{ hat: 'own:basic/top-hat' }, {}, ['own:basic/top-hat', 'own:bee', 'own:sam/cone'], []])
  did()
  await layOutHis($)
  expect(did()).toEqual([])
  // Moved by hand into the new place, it is still the same one.
  for (const [from, to] of [['sam/cone', 'sam/costumes-desktop/cone'], ['bee', 'Yours/costumes-desktop/bee'], ['Basic/top-hat', 'Basic/costumes-desktop/top-hat']] as const) {
    const one = files.get(older(from))
    if (one !== undefined) files.set(`${HOME}/${to}.json`, one)
    files.delete(older(from))
  }
  await layOutHis($)
  expect([asChanged(TOP), asChanged(PIRATE), Object.keys(ownHere().costumes).sort(), ownHere().broken, files.get(mine('Basic/top-hat'))?.text.includes('Mine now')]).toEqual([{ hat: 'own:basic/top-hat' }, {}, ['own:basic/top-hat', 'own:bee', 'own:sam/cone'], [], true])
  await goBack()
})
test('one that can not be copied to its new place stays where it was, and moves the next time', async () => {
  const files = comesWithAll()
  const { $ } = disk(files)
  await layOutHis($)
  asBefore(files)
  const { copy } = $.fs
  Object.assign($.fs, { copy: async (from: string, to: string) => (to.includes('gentleclawds') ? Promise.reject(new Error('ENOSPC')) : copy(from, to)) })
  await layOutHis($)
  expect([files.has(older('Basic/gentleclawds')), files.has(mine('Basic/gentleclawds')), files.has(older('Basic/pirate-hat')), files.has(mine('Basic/pirate-hat')), isAsItWas('team', 'gentlemen')]).toEqual([true, false, false, true, true])
  Object.assign($.fs, { copy })
  await layOutHis($)
  expect([files.has(older('Basic/gentleclawds')), files.has(mine('Basic/gentleclawds'))]).toEqual([false, true])
  await goBack()
})
