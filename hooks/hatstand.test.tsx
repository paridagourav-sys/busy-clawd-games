import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Everyone, Look } from '../types'
import { CAPS } from './caps'
import { CREWS } from './crews'
import { inTerminal } from './hatstand'
import { test } from './patient'
import { NOBODY } from './wardrobe'

// What everyone wears in a terminal: one thing each, kept apart from all there is in the app.

const at = (month: number, day: number): number => new Date(2027, month - 1, day, 12).getTime()
const [SUMMER, DECEMBER] = [at(7, 1), at(12, 15)]
const him = (look: Look): Everyone => ({ ...NOBODY, him: look })
const mini = (who: number, look: Look): Everyone['minis'] => NOBODY.minis.map((none, i) => (i === who - 1 ? look : none)) as unknown as Everyone['minis']

const engine = (on: On, now: number, entries: Record<string, unknown> = {}): Map<string, unknown> => {
  const store = new Map(Object.entries(entries))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('clock.now', () => ({ value: now }))
  const both = ['outfit', 'terminalOutfit']
  on('store.get', { key: both }, (_, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', { key: both }, (_, e) => {
    store.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } } as never
  })
  mock.store(on)
  // Everything that waits does so for good, and nothing here is about that.
  on('clock.after', () => new Promise<never>(() => undefined))

  return store
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 400; i++) await Promise.resolve()
}
const beside = (surface: 'desktop' | 'terminal') =>
  ({ plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} }, surface }) as const
const wardrobe = { plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: true, bodyColumns: 38, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface: 'terminal' } as const
/** What everyone has on as he is drawn there. */
const wornOn = async ($: Engine, surface: 'desktop' | 'terminal'): Promise<unknown> => {
  const ui = await $.ui.mount(beside(surface))
  let found: unknown
  JSON.stringify(await ui.drawn(), (key, value: unknown) => {
    if (key === 'everyone') found = value
    return value
  })
  await ui.unmount()

  return found
}
const starts = async ($: Engine): Promise<void> => {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()
}

test('each of them wears one thing at most, and only what there is for a terminal', () => {
  expect(inTerminal({ him: { hat: 'crown', clothes: 'suit', accessory: 'monocle' }, minis: [{ hat: 'santa' }, { hat: 'chef' }, { clothes: 'suit' }] })).toEqual({ ...him({ hat: 'crown' }), minis: mini(1, { hat: 'santa' }) })
  for (const rubbish of [undefined, null, 3, 'crown', [], { him: 'crown' }, { him: { hat: 'constructor' } }]) expect(inTerminal(rubbish)).toEqual(NOBODY)
  // What is somebody's own stays picked, whether its file is there or not.
  expect(inTerminal({ him: { hat: 'own:bee', clothes: 'own:bee' } })).toEqual(him({ hat: 'own:bee' }))
  for (const crew of Object.values(CREWS)) {
    const { him: his, minis } = inTerminal(crew)
    for (const look of [his, ...minis]) expect(Object.keys(look).every(slot => slot === 'hat')).toBe(true)
  }
})

test('what is picked in the app never comes to a terminal, nor the other way round', async ($, on) => {
  const app = { him: { hat: 'crown', clothes: 'suit' }, minis: mini(2, { hat: 'chef' }) }
  const store = engine(on, SUMMER, { outfit: app })
  await starts($)
  expect(await wornOn($, 'terminal')).toEqual(NOBODY)
  const ui = await $.ui.mount(wardrobe)
  await ui.press({ key: 'hat-wizard' })
  await settle()
  expect([await wornOn($, 'terminal'), store.get('terminalOutfit'), store.get('outfit')]).toEqual([him({ hat: 'wizard' }), him({ hat: 'wizard' }), app])
  await ui.unmount()
})

test('his wardrobe there is one short list for whoever is selected, and the same one again takes it off', async ($, on) => {
  const store = engine(on, SUMMER)
  await starts($)
  const ui = await $.ui.mount(wardrobe)
  const labels = async (start: string): Promise<unknown[]> => (await ui.findAll({ type: 'Button' })).filter(({ key }) => key?.startsWith(start)).map(({ props }) => props.label)
  expect(await labels('hat-')).toEqual(Object.values(CAPS).map(({ name }) => name))
  for (const start of ['tab-', 'pack-', 'scope', 'star', 'plan-', 'crew-', 'set-', 'clothes-', 'accessory-']) expect([start, await labels(start)]).toEqual([start, []])
  await ui.press({ key: 'hat-top' })
  await ui.press({ key: 'who-3' })
  await ui.press({ key: 'hat-santa' })
  await settle()
  expect(store.get('terminalOutfit')).toEqual({ him: { hat: 'top' }, minis: mini(3, { hat: 'santa' }) })
  // It takes the place of what was there.
  await ui.press({ key: 'hat-crown' })
  await settle()
  expect(store.get('terminalOutfit')).toEqual({ him: { hat: 'top' }, minis: mini(3, { hat: 'crown' }) })
  await ui.press({ key: 'hat-crown' })
  await settle()
  expect(store.get('terminalOutfit')).toEqual(him({ hat: 'top' }))
  await ui.press({ key: 'who-1' })
  await ui.press({ key: 'hat-wizard' })
  await ui.press({ key: 'undress-all' })
  await settle()
  expect([store.get('terminalOutfit'), await wornOn($, 'terminal')]).toEqual([NOBODY, NOBODY])
  await ui.unmount()
})

test('in December he has his Santa hat on there until the first pick of all, and nothing of that is kept', async ($, on) => {
  const store = engine(on, DECEMBER)
  await starts($)
  expect([await wornOn($, 'terminal'), store.has('terminalOutfit')]).toEqual([him({ hat: 'santa' }), false])
  const ui = await $.ui.mount(wardrobe)
  expect(String((await ui.find({ key: 'hat-santa' }))?.props.label)).toBe('Santa hat (on)')
  // It was nobody's choice, so a mini that gets something doesn't have him keep it.
  await ui.press({ key: 'who-2' })
  await ui.press({ key: 'hat-crown' })
  await settle()
  expect([store.get('terminalOutfit'), await wornOn($, 'terminal')]).toEqual([{ him: {}, minis: mini(2, { hat: 'crown' }) }, { him: {}, minis: mini(2, { hat: 'crown' }) }])
  await ui.unmount()
})

test('another terminal has it with its next message', async ($, on) => {
  const store = engine(on, SUMMER)
  await starts($)
  store.set('terminalOutfit', him({ hat: 'top' }))
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await settle()
  expect(await wornOn($, 'terminal')).toEqual(him({ hat: 'top' }))
})
