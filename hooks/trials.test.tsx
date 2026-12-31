import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine, FoundElement } from 'claude-code/testing'

import { test } from './patient'
import { SHELVES } from './reels'
import { chosenFrom, tickedOf } from './repertoire'
import type { Chosen } from './repertoire'
import { isTrying, TRIAL } from './trials'

// What is being tried out: that it is off unless it is ticked, and that nothing else ticks it.

const WINDOWS = ['desktop', 'terminal', 'vscode', 'old'] as const
const IDS = TRIAL.turns.map(({ id }) => id)

/** The Animations side of his window, in front of a stand-in for Claude Code. `has` is what is ticked in the store. */
const open = async ($: Engine, on: On, which: (typeof WINDOWS)[number], kept = new Map<string, unknown>()) => {
  mock.clock(on, { now: 1_000_000 })
  if (which === 'old') on('session.version', () => ({ value: { version: '2.1.336', base: '2.1.336' } }) as never)
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: kept.get(e.key), ...(e.isVersioned === true && { version: 1 }) }) as never)
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined, ...(e.ifVersion !== undefined && { value: { isSet: true, version: 1 } }) } as never
  })
  const ui = await $.ui.mount({
    plugin: 'busy-clawd-games',
    component: 'Pane',
    requestId: 'wardrobe',
    props: { title: 'Clawd’s wardrobe', isFocused: which === 'terminal', bodyColumns: which === 'terminal' ? 38 : 67, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    surface: which === 'old' ? 'desktop' : which,
  } as never)
  const buttons = async (): Promise<FoundElement[]> => ui.findAll({ type: 'Button' })
  const go = async (...keys: string[]): Promise<void> => {
    for (const key of keys) await ui.press({ key })
  }
  await go('side-animations')

  return {
    ui,
    go,
    keys: async (): Promise<string[]> => (await buttons()).map(({ key = '' }) => key),
    label: async (key: string): Promise<string> => String((await buttons()).find(one => one.key === key)?.props.label),
    said: async (): Promise<string> => (await ui.findAll({ type: 'Text' })).map(({ text }) => text).join('\n'),
    has: (): string[] => tickedOf(TRIAL, chosenFrom(kept.get('choices'))).map(({ id }) => id),
  }
}

for (const which of WINDOWS) {
  test(`${which}: what is being tried out is a section of its own at the end, says so, and has a tick for each and nothing that ticks more than one`, async ($, on) => {
    const { ui, go, keys, label, said, has } = await open($, on, which)
    const folded = (await keys()).filter(key => key.startsWith('kind-'))
    expect([folded.at(-1), await label('kind-trial')]).toEqual(['kind-trial', which === 'desktop' ? 'Experimental, 0 of 5, folded' : '▸ Experimental: 0 of 5'])
    expect((await said()).includes('Being tried out, and off unless ticked')).toBe(true)
    await go('kind-trial')
    const its = (await keys()).filter(key => key.endsWith('-trial'))
    expect(its).toEqual(['kind-trial', 'all-trial', ...IDS.map(id => `tick-${id}-trial`)])
    expect(await label('all-trial')).toBe(which === 'desktop' ? 'None: Experimental' : 'None')
    // One after the other, and each only itself.
    for (const [i, id] of IDS.entries()) {
      await go(`tick-${id}-trial`)
      expect([has(), /Every time/.test(await said())]).toEqual([IDS.slice(0, i + 1), false])
    }
    await go(`tick-${IDS[1]}-trial`)
    expect(has()).toEqual(IDS.filter((_, i) => i !== 1))
    await go('all-trial')
    expect(has()).toEqual([])
    await ui.unmount()
  })
}

test('nothing in the other sections ticks or unticks any of it', async ($, on) => {
  const { ui, go, keys, has } = await open($, on, 'terminal')
  await go('kind-trial')
  for (const ticked of [[], [IDS[0]]]) {
    for (const id of ticked) await go(`tick-${id}-trial`)
    for (const { kind } of SHELVES.filter(({ kind }) => kind !== TRIAL)) {
      await go(`kind-${kind.id}`)
      for (const key of (await keys()).filter(key => key.endsWith(`-${kind.id}`) && /^(all|none|only)-/.test(key))) {
        await go(key)
        expect([key, has()]).toEqual([key, ticked])
      }
      await go(`all-${kind.id}`, `kind-${kind.id}`)
    }
  }
  await ui.unmount()
})

test('only a tick of its own turns one on', () => {
  const on = (chosen: Chosen): string[] => IDS.filter(id => isTrying(id as Parameters<typeof isTrying>[0], chosen))
  expect(on({})).toEqual([])
  expect(on({ 'idle/*': true, 'computer/laptop': true })).toEqual([])
  expect(on({ 'trial/plan': true, 'idle/*': false })).toEqual(['plan'])
  expect(TRIAL.turns.every(({ isExtra }) => isExtra === true)).toBe(true)
  // In a terminal the pile would only be a gray block.
  const all = Object.fromEntries(IDS.map(id => [`trial/${id}`, true]))
  expect(IDS.filter(id => isTrying(id as Parameters<typeof isTrying>[0], all) && !isTrying(id as Parameters<typeof isTrying>[0], all, true))).toEqual(TRIAL.turns.filter(({ isInApp }) => isInApp === true).map(({ id }) => id))
  expect(isTrying('pile', all, true)).toBe(false)
})
