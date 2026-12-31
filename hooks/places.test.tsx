import type { EngineInterface, On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { FoundElement, Mounted } from 'claude-code/testing'

import type { Everyone, Look, Places, Placing } from '../types'
import { wearOn, wornByAll, wornNow } from './closet'
import { test } from './patient'
import { carryOn, closest, dressPlace, folderKey, folderName, lookAtPlaces, NOWHERE_YET, placesFrom, placing, standingNow, switchPlaces, usePlace } from './places'
import { register } from './register'

// Costumes for one folder or one session: each keeps its own, and the closest one that is in use counts.

const on = (him: Look): Everyone => ({ him, minis: [{}, {}, {}, {}, {}] })
const [CHEF, WIZARD, SANTA, NOTHING] = [on({ hat: 'chef' }), on({ hat: 'wizard' }), on({ hat: 'santa' }), on({})]
const HERE = { folder: 'c:/work', name: 'work', session: 's1' }
const dressed = (scope: 'folder' | 'session', key: string, everyone: Everyone, at = 1): Placing => ({ is: 'dressed', scope, key, everyone, at })
const used = (scope: 'folder' | 'session', key: string, isUsed = true, everyone = NOTHING, at = 1): Placing => ({ is: 'used', scope, key, isUsed, everyone, at })
const after = (...steps: Placing[]): Places => steps.reduce(placing, NOWHERE_YET)

// ---- The rules ----

test('the closest one that is in use counts: this session, then this folder, then all sessions', () => {
  const both = after({ is: 'switched', isOn: true }, dressed('folder', 'c:/work', CHEF), dressed('session', 's1', WIZARD))
  // Picked but not in use, neither counts.
  expect(closest(both, HERE)).toEqual({ scope: 'all' })
  const folder = placing(both, used('folder', 'c:/work'))
  expect(closest(folder, HERE)).toEqual({ scope: 'folder', everyone: CHEF })
  const session = placing(folder, used('session', 's1'))
  expect(closest(session, HERE)).toEqual({ scope: 'session', everyone: WIZARD })
  // Another session in the folder, and one somewhere else.
  expect(closest(session, { ...HERE, session: 's2' })).toEqual({ scope: 'folder', everyone: CHEF })
  expect(closest(session, { folder: 'c:/other', session: 's3' })).toEqual({ scope: 'all' })
  expect(closest(session, {})).toEqual({ scope: 'all' })
  // All of it can be off, and nothing is lost by that.
  const off = placing(session, { is: 'switched', isOn: false })
  expect(closest(off, HERE)).toEqual({ scope: 'all' })
  expect(closest(placing(off, { is: 'switched', isOn: true }), HERE)).toEqual({ scope: 'session', everyone: WIZARD })
  expect(closest(placing(session, used('session', 's1', false)), HERE)).toEqual({ scope: 'folder', everyone: CHEF })
})

test('the folder’s counts here instead of this session’s, and never the other way round, because other sessions go by the folder', () => {
  const both = after({ is: 'switched', isOn: true }, dressed('folder', 'c:/work', CHEF), dressed('session', 's1', WIZARD), used('folder', 'c:/work'), used('session', 's1'))
  expect([closest(both, HERE).scope, closest(both, { ...HERE, session: 's2' }).scope]).toEqual(['session', 'folder'])
  const instead: Placing = { is: 'used', scope: 'folder', key: 'c:/work', isUsed: true, everyone: NOTHING, at: 2, insteadOf: 's1' }
  const now = placing(both, instead)
  expect([closest(now, HERE), now.session.s1?.isUsed]).toEqual([{ scope: 'folder', everyone: CHEF }, false])
  // What was picked for the session is still there, and nothing else is touched by it, however often it is done.
  expect([now.session.s1?.everyone, placing(now, instead)]).toEqual([WIZARD, now])
  const others = placing(both, { ...instead, insteadOf: 's7' })
  expect([closest(others, HERE).scope, Object.keys(others.session)]).toEqual(['session', ['s1']])
  expect(closest(placing(both, { ...instead, isUsed: false }), HERE).scope).toBe('session')
})

test('used before anything was picked for it, it is what they had on, and picking something later keeps it in use', () => {
  const now = after({ is: 'switched', isOn: true }, used('folder', 'c:/work', true, SANTA))
  expect(closest(now, HERE)).toEqual({ scope: 'folder', everyone: SANTA })
  const then = placing(now, dressed('folder', 'c:/work', CHEF, 2))
  expect(closest(then, HERE)).toEqual({ scope: 'folder', everyone: CHEF })
  // What they have on elsewhere by then doesn't matter any more.
  expect(closest(placing(then, used('folder', 'c:/work', true, WIZARD, 3)), HERE).everyone).toEqual(CHEF)
})

test('every step may be done twice, and a session that takes the place of another wears the same', () => {
  const steps: Placing[] = [{ is: 'switched', isOn: true }, dressed('session', 's1', WIZARD), used('session', 's1'), { is: 'moved', from: 's1', to: 's9', at: 5 }, dressed('folder', 'c:/work', CHEF, 6), { is: 'moved', from: 'nobody', to: 's8', at: 7 }]
  let now = NOWHERE_YET
  for (const step of steps) {
    const once = placing(now, step)
    expect(placing(once, step)).toEqual(once)
    now = once
  }
  expect(closest(now, { session: 's9' })).toEqual({ scope: 'session', everyone: WIZARD })
  expect(Object.keys(now.session).sort()).toEqual(['s1', 's9'])
})

test('whatever is in the store, something can be made of it, and the oldest go once there are too many', () => {
  for (const rubbish of [undefined, null, 0, 42, true, '', 'x', [], [1], { isOn: 'yes' }, { folder: 7, session: 'x' }, { isOn: 1, folder: [null, 3], session: { a: null, b: 5 } }]) expect(placesFrom(rubbish)).toEqual(NOWHERE_YET)
  const odd = placesFrom({ isOn: true, folder: { 'c:/work': { everyone: 'santa', isUsed: 'yes', at: 'now' }, ['x'.repeat(2000)]: { everyone: CHEF, isUsed: true, at: 1 } } })
  expect(odd).toEqual({ isOn: true, folder: { 'c:/work': { everyone: NOTHING, isUsed: false, at: 0 } }, session: {} })
  // A folder may be called anything.
  const strange = after({ is: 'switched', isOn: true }, used('folder', 'constructor', true, CHEF), used('folder', '__proto__', true, WIZARD))
  expect([closest(strange, { folder: 'constructor' }).everyone, closest(strange, { folder: 'toString' }).scope, closest(placesFrom(JSON.parse(JSON.stringify(strange))), { folder: '__proto__' }).everyone]).toEqual([CHEF, 'all', WIZARD])
  let many = NOWHERE_YET
  for (let i = 0; i < 260; i++) many = placing(many, dressed('session', `s${i}`, CHEF, i))
  expect([Object.keys(many.session).length, 's259' in many.session, 's60' in many.session, 's59' in many.session]).toEqual([200, true, true, false])
})

test('a folder is the same one however it is written', () => {
  for (const path of ['C:\\Work\\Thing', 'c:/work/thing', 'C:\\work\\thing\\', 'C:/Work/Thing//']) expect(folderKey(path)).toBe('c:/work/thing')
  // Elsewhere large and small letters are not alike.
  expect([folderKey('/home/me/Thing/'), folderKey('/home/me/thing'), folderKey('/'), folderKey('C:\\')]).toEqual(['/home/me/Thing', '/home/me/thing', '/', 'c:/'])
  expect([folderName('C:\\Work\\My Thing'), folderName('/home/me/thing/'), folderName('/')]).toEqual(['My Thing', 'thing', '/'])
})

// ---- In a session ----

type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => unknown
const rest = async (): Promise<void> => {
  for (let i = 0; i < 300; i++) await Promise.resolve()
}
/** Everything that is asked where he is, to see that nobody is asked for nothing. */
const session = async (kept: Map<string, unknown>, at: { repo?: string; root?: string; id?: string }) => {
  const hooks = new Map<string, Hook>()
  register(((event: string, ...others: unknown[]) => void hooks.set(event, others.at(-1) as Hook)) as unknown as On, {} as never)
  const held = new Map<string, { value: unknown; version: number }>()
  const versions = new Map<string, number>()
  const asked: string[] = []
  let now = 1000
  const find = (what: string, value: unknown) => async (): Promise<unknown> => {
    asked.push(what)
    if (value === undefined && what !== 'repo') throw new Error('there is none')
    return what === 'repo' ? (at.repo === undefined ? null : { root: at.repo }) : what === 'root' ? at.root : at.id
  }
  const $ = {
    state: {
      get: async ({ key }: { key: string }) => held.get(key) ?? { value: undefined, version: 0 },
      set: async ({ key }: { key: string }, value: unknown) => {
        held.set(key, { value: JSON.parse(JSON.stringify(value)), version: (held.get(key)?.version ?? 0) + 1 })
        return { isSet: true, version: 1 }
      },
    },
    clock: { now: async () => (now += 1), after: () => ({ cancel: () => undefined }) },
    agent: { list: async () => [] },
    env: { get: async () => undefined },
    command: { register: async () => undefined },
    session: { repo: find('repo', at.repo), root: find('root', at.root), id: find('id', at.id), info: async () => ({}), version: async () => ({}), measure: async () => ({}) },
    store: {
      get: async (key: string, { isVersioned }: { isVersioned?: true } = {}) => (isVersioned ? { value: kept.get(key), version: versions.get(key) ?? 0 } : kept.get(key)),
      set: async (key: string, value: unknown) => {
        kept.set(key, JSON.parse(JSON.stringify(value)))
        versions.set(key, (versions.get(key) ?? 0) + 1)
        return { isSet: true }
      },
    },
  } as unknown as EngineInterface
  await hooks.get('session.start')?.($, { cwd: '/', surface: 'desktop', isInteractive: true }, () => ({}))
  await rest()

  return { $, at, asked, held, load: async (e: object): Promise<void> => (await hooks.get('session.load')?.($, e, () => ({})), rest()) }
}

test('until somebody ticks it nobody looks where he is, and they wear what they always did', async () => {
  const kept = new Map<string, unknown>()
  const { $, asked } = await session(kept, { root: '/a', id: 's1' })
  await wearOn($, SANTA)
  await rest()
  await lookAtPlaces($)
  expect([await wornNow($), await standingNow($), asked]).toEqual([SANTA, { isOn: false, here: {}, counts: 'all' }, []])
  expect(kept.has('places')).toBe(false)
})

test('a costume for a folder is there in every session in it and its worktrees, and one for a session only there', async () => {
  const kept = new Map<string, unknown>()
  const one = await session(kept, { repo: 'C:\\Work\\Thing', root: 'C:\\Work\\Thing', id: 's1' })
  await wearOn(one.$, SANTA)
  await switchPlaces(one.$, true)
  await dressPlace(one.$, 'folder', CHEF)
  expect(await wornNow(one.$)).toEqual(SANTA)
  await usePlace(one.$, 'folder', true, NOTHING)
  expect(await wornNow(one.$)).toEqual(CHEF)
  await usePlace(one.$, 'session', true, WIZARD)
  await rest()
  expect([await wornNow(one.$), await wornByAll(one.$), (await standingNow(one.$)).counts]).toEqual([WIZARD, SANTA, 'session'])

  const worktree = await session(kept, { repo: 'c:/work/thing', root: 'C:\\Work\\Thing\\.claude\\worktrees\\x', id: 's2' })
  expect([await wornNow(worktree.$), (await standingNow(worktree.$)).here.name]).toEqual([CHEF, 'thing'])
  // No repository there: it is the folder the session was started in.
  const elsewhere = await session(kept, { root: 'C:\\Else', id: 's3' })
  expect([await wornNow(elsewhere.$), (await standingNow(elsewhere.$)).here.name]).toEqual([SANTA, 'Else'])
  // Back in the first one, and somebody has switched all of it off.
  await switchPlaces(elsewhere.$, false)
  await rest()
  const again = await session(kept, { repo: 'C:\\Work\\Thing', root: 'C:\\Work\\Thing', id: 's1' })
  expect(await wornNow(again.$)).toEqual(SANTA)
  await switchPlaces(again.$, true)
  expect(await wornNow(again.$)).toEqual(WIZARD)
})

test('after /clear they still wear what was picked for the session, but not in another one that is opened there', async () => {
  const kept = new Map<string, unknown>()
  const { $, at, load } = await session(kept, { root: '/a', id: 's1' })
  await switchPlaces($, true)
  await usePlace($, 'session', true, WIZARD)
  at.id = 's2'
  await load({ messages: [] })
  expect(await wornNow($)).toEqual(WIZARD)
  at.id = 'old'
  await load({ id: 'old' })
  await lookAtPlaces($)
  expect(await wornNow($)).toEqual(NOTHING)
  at.id = 's2'
  await load({ id: 's2' })
  await lookAtPlaces($)
  expect(await wornNow($)).toEqual(WIZARD)
  await carryOn($)
  expect(await wornNow($)).toEqual(WIZARD)
})

test('what can’t be found out isn’t there to pick for, and does no harm', async () => {
  const kept = new Map<string, unknown>([['outfit', SANTA]])
  const { $ } = await session(kept, {})
  await switchPlaces($, true)
  await dressPlace($, 'folder', CHEF)
  await usePlace($, 'session', true, CHEF)
  expect([await wornNow($), await standingNow($)]).toEqual([SANTA, { isOn: true, here: {}, counts: 'all', folder: undefined, session: undefined }])
})

// ---- In the window ----

const engine = (on: On): Map<string, unknown> => {
  const kept = new Map<string, unknown>()
  mock.clock(on, { now: 1_000_000 })
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('session.repo', () => ({ value: null }))
  on('session.root', () => ({ value: 'C:\\samples\\My Project' }))
  on('session.id', () => ({ value: 's1' }))
  on('store.get', (_, e) => ({ value: kept.get(e.key), ...(e.isVersioned === true && { version: 1 }) }) as never)
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined, ...(e.ifVersion !== undefined && { value: { isSet: true, version: 1 } }) } as never
  })
  return kept
}
const pane = <S extends 'desktop' | 'vscode'>(surface: S, bodyColumns: number) =>
  ({ plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'x', isFocused: false, bodyColumns, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface }) as const
type Ui = Pick<Mounted<'desktop', 'Pane'>, 'find' | 'findAll' | 'press'>
const labels = async (ui: Ui, ...keys: string[]): Promise<(string | undefined)[]> => {
  const all: FoundElement[] = await ui.findAll({ type: 'Button' })
  return keys.map(key => all.find(one => one.key === key)?.props.label as string | undefined)
}
const PANEL_KEYS = ['scopes', 'scope-all', 'scope-folder', 'scope-session', 'use-folder', 'use-session'] as const

test('in the window it is one tick until it is on, then a box for each, and what is put on goes to the one with the frame', async ($, on) => {
  const kept = engine(on)
  for (const width of [67, 39, 120]) {
    kept.clear()
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount(pane('desktop', width))
    if ((await labels(ui, 'scopes'))[0]?.endsWith(', ticked')) await ui.press({ key: 'scopes' })
    expect(await labels(ui, ...PANEL_KEYS)).toEqual(['Costumes by folder and session', undefined, undefined, undefined, undefined, undefined])
    await ui.press({ key: 'tab-hat' })
    await ui.press({ key: 'scopes' })
    await ui.press({ key: 'scope-all' })
    expect(await labels(ui, ...PANEL_KEYS)).toEqual(['Costumes by folder and session, ticked', 'All sessions, being dressed', 'This folder', 'This session', 'Use what is picked for this folder', 'Use what is picked for this session'])
    expect((await ui.findAll({ type: 'Text' })).some(({ props }) => JSON.stringify(props).includes('My Project')) || JSON.stringify(await ui.findAll({ type: 'Text' })).includes('My Project')).toBe(true)
    await ui.press({ key: 'scope-folder' })
    await ui.press({ key: 'hat-chef' })
    expect(await labels(ui, 'who-0', 'scope-folder')).toEqual(['Clawd, Chef’s hat, being dressed', 'This folder, being dressed'])
    // Nothing of that has touched what they wear in all sessions.
    await ui.press({ key: 'scope-all' })
    expect(await labels(ui, 'who-0')).toEqual(['Clawd, nothing on, being dressed'])
    await ui.press({ key: 'use-folder' })
    await ui.press({ key: 'scope-session' })
    // It starts from what they have on in all sessions.
    expect(await labels(ui, 'who-0', 'use-folder')).toEqual(['Clawd, nothing on, being dressed', 'Use what is picked for this folder, ticked'])
    await ui.press({ key: 'scope-folder' })
    await ui.press({ key: 'undress-all' })
    expect(await labels(ui, 'who-0')).toEqual(['Clawd, nothing on, being dressed'])
    // As it was before the next width.
    await ui.press({ key: 'use-folder' })
    await ui.press({ key: 'scope-all' })
    await ui.press({ key: 'scopes' })
    await ui.unmount()
  }
})

test('of this folder and this session only one is ever ticked, and it is the one that counts here', async ($, on) => {
  const kept = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(pane('desktop', 67))
  if (!(await labels(ui, 'scopes'))[0]?.endsWith(', ticked')) await ui.press({ key: 'scopes' })
  const ticks = async (): Promise<boolean[]> => (await labels(ui, 'use-folder', 'use-session')).map(label => label?.endsWith(', ticked') === true)
  /** Of the folder and of the session, as it is put away. */
  const inUse = async (): Promise<unknown[]> => (await rest(), ['folder', 'session']).map(scope => Object.values((kept.get('places') as Places)[scope as 'folder' | 'session'])[0]?.isUsed)
  const says = async (text: string): Promise<boolean> => JSON.stringify(await ui.findAll({ type: 'Text' })).includes(text)
  await ui.press({ key: 'tab-hat' })
  await ui.press({ key: 'scope-folder' })
  await ui.press({ key: 'hat-chef' })
  await ui.press({ key: 'use-folder' })
  expect([await ticks(), await inUse()]).toEqual([[true, false], [true, undefined]])
  await ui.press({ key: 'scope-session' })
  await ui.press({ key: 'pack-extra' })
  await ui.press({ key: 'hat-wizard' })
  await ui.press({ key: 'use-session' })
  // Other sessions in the folder still go by the folder's.
  expect([await ticks(), await inUse(), await says('Other sessions in this folder')]).toEqual([[false, true], [true, true], false])
  await ui.press({ key: 'scope-folder' })
  expect(await says('Other sessions in this folder')).toBe(true)
  await ui.press({ key: 'use-folder' })
  expect([await ticks(), await inUse()]).toEqual([[true, false], [true, false]])
  await ui.press({ key: 'use-session' })
  expect(await ticks()).toEqual([false, true])
  // Without this session's it is the folder's again, and without that it is what they wear everywhere.
  await ui.press({ key: 'use-session' })
  expect(await ticks()).toEqual([true, false])
  await ui.press({ key: 'use-folder' })
  expect([await ticks(), await inUse()]).toEqual([[false, false], [false, false]])
  await ui.press({ key: 'scopes' })
  await ui.unmount()
})

test('where there are no pictures it is a list, and works just the same', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount(pane('vscode', 40))) as unknown as Ui
  if ((await labels(ui, 'scopes'))[0]?.startsWith('[x]')) await ui.press({ key: 'scopes' })
  expect(await labels(ui, ...PANEL_KEYS)).toEqual(['[ ] Costumes by folder and session', undefined, undefined, undefined, undefined, undefined])
  await ui.press({ key: 'scopes' })
  await ui.press({ key: 'scope-session' })
  await ui.press({ key: 'tab-hat' })
  await ui.press({ key: 'pack-extra' })
  await ui.press({ key: 'hat-wizard' })
  await ui.press({ key: 'use-session' })
  expect(await labels(ui, ...PANEL_KEYS, 'hat-wizard')).toEqual(['[x] Costumes by folder and session', 'All sessions', 'This folder', 'This session (on)', '[ ] Use in this folder', '[x] Use in this session', 'Wizard’s hat (on)'])
  await ui.press({ key: 'use-session' })
  await ui.press({ key: 'scopes' })
})
