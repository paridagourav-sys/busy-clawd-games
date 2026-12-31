import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { cells, columnsFor } from './cells'
import { play } from './clawd'
import { greet, press, step, typing } from './clicks'
import { flying } from './mail'
import { begin } from './motion'
import { test } from './patient'
import { standFrom, standTyped, spotOf } from './stand'
import type { Spot } from './stand'
import { paint } from './pixels'
import { frame, HEIGHT, HELPER_WIDTH, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Part } from './scenes'
import { NO_PLACE, sentAwayFrom, STANDS } from './terminal'

// Where along the message box he stands: at the right end unless something else was picked, and never outside of it.

const place = (surface: 'desktop' | 'terminal', floatColumns: number) =>
  ({ plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: surface === 'desktop' ? 12 : 50, floatRows: surface === 'desktop' ? 14 : 8, floatColumns, isWorking: false, view: {} }, surface }) as const
const band = { plugin: 'busy-clawd-games', component: 'AbovePrompt', requestId: 'site:above-prompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 30, bodyColumns: 95, scroll: { offset: 0, bodyRows: 30 }, view: {} }, surface: 'terminal', viewport: { columns: 100, rows: 30, isFullscreen: false } } as const
const wardrobe = { plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: true, bodyColumns: 38, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface: 'terminal' } as const

const engine = (on: On, kept = new Map<string, unknown>()): Map<string, unknown> => {
  mock.clock(on, { now: 1_000_000 })
  mock.env(on, { TERM: 'xterm-ghostty' })
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })

  return kept
}
const start = ($: Engine, surface: 'desktop' | 'terminal' = 'terminal') => $.session.start({ cwd: '/', surface, isInteractive: true })
const type = async ($: Engine, args: string, isFullscreen = true): Promise<string | undefined> => (await $.command.run({ command: 'clawd', args, origin: { kind: 'composer' }, presentation: { isFullscreen, columns: 120 } })).text
type Mounted = { findAll: (query: { type: 'Box' }) => Promise<readonly { props: Record<string, unknown> }[]>; find: (query: { type: 'Client' }) => Promise<{ props: Record<string, unknown> } | undefined> }
/** How far he is from the right end, and for how many minis there is room. */
const spot = async (ui: Mounted): Promise<unknown[]> => [
  (await ui.findAll({ type: 'Box' })).find(({ props }) => props.position === 'absolute')?.props.right,
  ((await ui.find({ type: 'Client' }))?.props.props as { room?: number } | undefined)?.room,
]

test('whatever nonsense is kept or typed, he stays at the right end', () => {
  expect(['left', 'center', 'right', undefined, null, 'LEFT', 3, {}].map(standFrom)).toEqual(['left', 'center', 'right', 'right', 'right', 'right', 'right', 'right'])
  expect(['left', ' Center ', 'RIGHT', '', 'on', 'left a bit'].map(standTyped)).toEqual(['left', 'center', 'right', undefined, undefined, undefined])
})

test('at every width he and his minis are within the message box, and left is never right of center', () => {
  for (let columns = 24; columns < 300; columns++) {
    const at = (side: 'left' | 'center' | 'right'): Spot => spotOf(side, { columns, his: 24, mini: 9.5, room: 5, least: 0 })
    const [left, center, right] = [at('left'), at('center'), at('right')]
    expect([columns, right]).toEqual([columns, { right: 0, room: 5 }])
    expect([columns, left.right + Math.ceil(left.room * 9.5) >= center.right, center.right >= right.right, left.isOnRight, center.isOnRight]).toEqual([columns, true, true, true, undefined])
    for (const one of [left, center]) expect([columns, one.right + 24 + one.room * 9.5 <= columns]).toEqual([columns, true])
  }
})

for (const [surface, columns, spots] of [
  ['terminal', 40, { right: [3, 1], center: [8, 0], left: [6, 1] }],
  ['terminal', 27, { right: [3, 0], center: [3, 0], left: [3, 0] }],
  // Whatever a terminal was told: in the app he would be in front of its button to the latest message.
  ['desktop', 150, { right: [3, 5], center: [3, 5], left: [3, 5] }],
  ['desktop', 60, { right: [3, 0], center: [3, 0], left: [3, 0] }],
] as const)
  test(`kept from before, he is there from the first drawing (${surface}, ${columns} columns)`, async ($, on) => {
    const kept = engine(on)
    await start($, surface)
    for (const side of ['left', 'center', 'right'] as const) {
      kept.set('stand', side)
      await $.turn.start({ text: 'hi', turnId: side })
      const ui = await $.ui.mount(place(surface, columns))
      expect([side, await spot(ui)]).toEqual([side, [...spots[side]]])
      await ui.unmount()
    }
  })

test('in the app he is not asked, and what is typed opens his wardrobe as anything else does', async ($, on) => {
  const kept = engine(on)
  await start($, 'desktop')
  expect(Object.values(STANDS)).not.toContain(await type($, 'left'))
  expect(kept.has('stand')).toBe(false)
})

test('picked in his wardrobe or typed, he moves at once, and it is kept', async ($, on) => {
  const kept = engine(on)
  await start($)
  const him = await $.ui.mount(place('terminal', 40))
  expect(await spot(him)).toEqual([3, 1])
  const ui = await $.ui.mount(wardrobe)
  await ui.press({ key: 'side-settings' })
  await ui.press({ key: 'stand-left' })
  expect([await spot(him), kept.get('stand')]).toEqual([[6, 1], 'left'])
  expect(await type($, 'center')).toBe(STANDS.center)
  expect([await spot(him), kept.get('stand')]).toEqual([[8, 0], 'center'])
  expect(await type($, 'right')).toBe(STANDS.right)
  expect([await spot(him), kept.get('stand')]).toEqual([[3, 1], 'right'])
  await ui.unmount()
  await him.unmount()
  await type($, 'off')
  expect(await type($, 'left')).toBe(`${STANDS.left} ${sentAwayFrom('the terminal')}`)
})

test('in the classic layout he goes all the way, and where he doesn’t come it says so', async ($, on) => {
  engine(on, new Map([['classic', 'on']]))
  await start($)
  const ui = await $.ui.mount(band)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const at = async (): Promise<unknown[]> => [(await ui.findAll({ type: 'Box' })).find(({ props }) => props.width === 95)?.props.paddingRight, (await ui.find({ type: 'Client' }))?.props.width]
  expect(await at()).toEqual([0, columnsFor(5)])
  expect(await type($, 'left', false)).toBe(STANDS.left)
  expect(await at()).toEqual([23, columnsFor(5)])
  expect(await type($, 'center', false)).toBe(STANDS.center)
  expect(await at()).toEqual([36, columnsFor(3)])
  await type($, 'off', false)
  expect(await type($, 'left', false)).toBe(`${STANDS.left} ${NO_PLACE}`)
  await ui.unmount()
})

test('in the fullscreen layout the center and the left are above the message box, and he is never in both places', async ($, on) => {
  engine(on)
  await start($)
  for (const [rows, spots] of [
    [24, { left: [23, undefined], center: [36, undefined], right: [undefined, 3] }],
    [23, { left: [undefined, 6], center: [undefined, 8], right: [undefined, 3] }],
  ] as const) {
    const viewport = { columns: 100, rows, isFullscreen: true }
    const above = await $.ui.mount({ ...band, props: { ...band.props, maxRows: 12 }, viewport })
    const beside = await $.ui.mount({ ...place('terminal', 40), viewport })
    for (const side of ['left', 'center', 'right'] as const) {
      await type($, side)
      const inBand = (await above.findAll({ type: 'Box' })).find(({ props }) => props.width === 95)?.props.paddingRight
      expect([rows, side, inBand, (await spot(beside))[0]]).toEqual([rows, side, ...spots[side]])
    }
    await above.unmount()
    await beside.unmount()
  }
})

/** Him with this many minis, on either side. */
const crew = (many: number, isOnRight: boolean, computer = 0, scene: 'code' | 'idle' = 'code'): Part[] =>
  frame(scene, 45, computer, scene === 'code' ? { act: 'code', t: 45 } : undefined, { helpers: Array.from({ length: many }, (_, i) => ({ id: i, age: 60, place: i })), room: many, isOnRight })

test('with minis to his right he is as he is alone, and they are as they are to his left, the nearest next to him', () => {
  for (const isCoarse of [false, true]) {
    paint.isCoarse = isCoarse
    for (let computer = 0; computer < 5; computer++) {
      const parts = crew(3, true, computer)
      expect(parts.filter(([x]) => x >= WIDTH).length > 30).toBe(true)
      expect(parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH + 3 * HELPER_WIDTH && y + h <= HEIGHT)).toBe(true)
      for (const place of [0, 1, 2]) {
        const of = (all: Part[], from: number): string => {
          const its = all.filter(([x]) => x >= from && x < from + HELPER_WIDTH)
          // In a terminal each begins where a character does, which may be a dot further on.
          const left = isCoarse ? Math.min(...its.map(([x]) => x)) : from

          return JSON.stringify(its.map(([x, ...rest]) => [x - left, ...rest]))
        }
        expect([computer, place, of(parts, WIDTH + place * HELPER_WIDTH)]).toEqual([computer, place, of(crew(3, false, computer), (2 - place) * HELPER_WIDTH)])
      }
    }
  }
  paint.isCoarse = false
  // In a terminal every row is still as wide as all of them.
  expect(cells(crew(3, true), 3, 'blocks', false, true).map(row => row.reduce((sum, { text }) => sum + [...text].length, 0))).toEqual(Array.from({ length: 6 }, () => columnsFor(3)))
})

test('a paper plane to his right goes that way all along, never over him, and gets there', () => {
  for (const place of [0, 1, 4]) {
    let last = 0
    for (let t = 4; t < 11.5 + place * 1.2; t += 0.5) {
      Object.assign(paint, { parts: [], origin: 0, drop: 0 })
      flying({ to: 1, t, flies: 7.5 + place * 1.2, from: [0, 30], isDiving: false }, place, 5, true)
      const left = Math.min(...paint.parts.map(([x]) => x))
      expect([place, t, left >= last, left > 70]).toEqual([place, t, true, true])
      last = left
    }
    expect([place, last > WIDTH + place * HELPER_WIDTH, last < WIDTH + (place + 1) * HELPER_WIDTH]).toEqual([place, true, true])
  }
})

test('a click to his right is for the mini there, and only one on him opens his wardrobe', () => {
  const live = begin({ act: 'code', helpers: [0, 1] } as never, undefined as never)
  live.helpers = [0, 1].map(id => ({ id, age: 60, place: id }) as never)
  const opened: number[] = []
  const at = (x: number, y = 44): void =>
    press(live, 2, { type: 'down', button: 'right', x: 0, y: 0, fine: { x: x / PER_COLUMN, y: y / PER_ROW } } as never, () => [[0, 0, WIDTH + 2 * HELPER_WIDTH, HEIGHT, '#000000']], () => void opened.push(x), true)
  ;[20, WIDTH - 1, WIDTH + 10, WIDTH + HELPER_WIDTH + 10].forEach(x => at(x))
  expect(opened).toEqual([20, WIDTH - 1])
})

test('a mini to his right that is clicked waves, and nobody else does', () => {
  const after = (clicked?: number): Part[] => {
    const live = begin({ act: 'code', helpers: [0, 1] } as never, undefined as never)
    live.helpers = [0, 1].map(id => ({ id, age: 60, place: id }) as never)
    const draw = (): Part[] => {
      const helpers = typing(live)
      greet(live, false)
      return frame('code', 45, 0, { act: 'code', t: 45 }, { helpers, room: 2, isOnRight: true })
    }
    if (clicked !== undefined) press(live, 2, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: (WIDTH + clicked * HELPER_WIDTH + 12) / PER_COLUMN, y: 44 / PER_ROW } } as never, draw, undefined, true)
    for (let i = 0; i < 30; i++) step(live, false)
    return draw()
  }
  const zones = (parts: Part[]): string[] => [[0, WIDTH], [WIDTH, WIDTH + HELPER_WIDTH], [WIDTH + HELPER_WIDTH, WIDTH + 2 * HELPER_WIDTH]].map(([from = 0, to = 0]) => JSON.stringify(parts.filter(([x]) => x >= from && x < to)))
  const rest = zones(after())
  for (const clicked of [0, 1]) expect(zones(after(clicked)).map((zone, i) => zone !== rest[i])).toEqual([false, clicked === 0, clicked === 1])
})

test('with their place to his right he stays in his own, whatever comes to his mind', () => {
  const goes = (isOnRight: boolean): Set<number> => {
    const live = begin({ act: 'idle', task: null, computer: 0, helpers: [], born: 0 }, undefined as never, undefined, undefined, undefined, 0, { idle: 20, first: 1 })
    const free = new Set<number>()
    for (let i = 0; i < 6000; i++) {
      play(live, i % 3, 5, { isStill: false, isSeen: true, isOnRight })
      if (live.idle !== undefined) free.add(live.idle.free ?? 0)
    }
    return free
  }
  expect([[...goes(true)], [...goes(false)]]).toEqual([[0], [5 * HELPER_WIDTH]])
})
