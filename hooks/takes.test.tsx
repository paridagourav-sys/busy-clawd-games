import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import type { Act, Doing, Everyone } from '../types'
import { CREWS } from './crews'
import { test } from './patient'
import { PAPER } from './pixels'
import { filmAhead, filmFor } from './takes'

// VS Code's chat panel, where he is filmed: that a film shows what he does, goes on where the last one ended and stays small, and that he can be sent away.

const IDLE: Doing = { act: 'idle', task: null, computer: 0, helpers: [], born: 0 }
const REPLY: Doing = { ...IDLE, act: 'reply', task: 'reply' }
const ACTS: Act[] = ['ponder', 'think', 'pause', 'done', 'command', 'reply', 'code', 'read', 'web', 'stuck', 'compact']
/** What an `Svg` takes. */
const LIMIT = 131_072
/** Where the strip goes, at each stop on its way. */
const stopsOf = (source: string): string[] => [...source.matchAll(/%\{(transform:translateY\(-?\d+px\))\}/g)].map(([, at = '']) => at)

/** Each test begins well after the last one was over. */
let now = 1e12
const later = (): number => (now += 1e9)

test('whatever he does can be filmed, moves, and is small enough to send, also with all his helpers', () => {
  const all: [Doing, number][] = [...ACTS.map((act): [Doing, number] => [{ ...IDLE, act }, 2]), [{ ...IDLE, act: 'team', helpers: [0, 1, 2, 3, 4], born: 5 }, 5]]
  for (const [doing, room] of all) {
    filmFor({ ...IDLE, room }, later())
    const { source, due } = filmFor({ ...doing, room }, now + 1000)
    // As he goes there everything is new, and still it has to be more than a glimpse.
    expect([doing.act, source.length < LIMIT, stopsOf(source).length > 3, due > 1500]).toEqual([doing.act, true, true, true])
  }
})

test('the film stays the same until he does something else or it is over, or it would begin again', () => {
  const at = later()
  const first = filmFor({ ...REPLY, room: 0 }, at)
  const same = filmFor({ ...REPLY, room: 0 }, at + 1000)
  expect([same.source === first.source, same.due]).toEqual([true, first.due - 1000])
  expect(filmFor({ ...REPLY, room: 0 }, at + first.due).source === first.source).toBe(false)
  expect(filmFor({ ...REPLY, act: 'command', room: 0 }, at + first.due + 100).source === first.source).toBe(false)
})

test('one take goes on from the last: he gets up from his desk after a while, and stays up', () => {
  let at = later()
  filmFor({ ...REPLY, room: 0 }, at)
  const seen: boolean[] = []
  for (const end = at + 420_000; at < end; ) {
    const { source, due } = filmFor({ ...REPLY, act: 'pause', room: 0 }, at)
    // The paper on his screen is only there while he sits at it.
    seen.push(source.includes(PAPER))
    at += due
  }
  expect([seen[0], seen.at(-1)]).toEqual([true, false])
  expect(seen.length > 5).toBe(true)
})

test('told something else in the middle of a take he goes on from where he is to be seen, not from where it ends', () => {
  const endsIn = (after: (due: number) => number): boolean => {
    const at = later()
    filmFor({ ...IDLE, room: 0 }, at)
    const { due } = filmFor({ ...REPLY, room: 0 }, at + 1000)
    return filmFor({ ...IDLE, room: 0 }, at + 1000 + after(due)).source.includes(PAPER)
  }
  // Still on his feet he has no screen to put away.
  expect([endsIn(() => 100), endsIn(due => due - 100)]).toEqual([false, true])
})

test('standing still he is a picture that does not play, until he moves again', () => {
  for (const moves of [false, true]) {
    let at = later()
    const seen: boolean[] = []
    for (const end = at + 60_000; at < end; ) {
      const { source, due } = filmFor({ ...IDLE, room: 0, moves }, at)
      seen.push(source.includes('animation'))
      at += due
    }
    expect([seen.includes(true), seen.includes(false)]).toEqual([true, true])
  }
})

test('once he stands still a film is soon over, as VS Code goes on painting it until then', () => {
  let at = later()
  for (const end = at + 120_000; at < end; ) {
    const { source, due } = filmFor({ ...IDLE, room: 0 }, at)
    const lasts = Number(/animation:a\d+ ([\d.]+)s/.exec(source)?.[1] ?? 0) * 1000
    const moves = [...source.matchAll(/([\d.]+)%\{transform/g)].map(([, part]) => (Number(part) / 100) * lasts).filter(one => one < lasts)
    if (lasts > 0) expect(lasts - Math.max(...moves) < 1200).toBe(true)
    at += due
  }
})

test('to whoever asked for less motion he simply stands there between two films, also as he is about to move', () => {
  let at = later()
  // Without his idles, in the middle of which he may hold still as well. And he has work first, or he may have waited for so long by now that he sleeps.
  for (let i = 0; i < 6; i++) at += filmFor({ ...REPLY, room: 0 }, at).due
  let many = 0
  for (const end = at + 120_000; at < end; ) {
    const { source, due } = filmFor({ ...IDLE, room: 0, chosen: { 'idle/*': false } }, at)
    const [, usual, calm] = /<g class="a">(.*)<\/g><g class="b">(.*)<\/g>/.exec(source) ?? []
    if (calm !== undefined) {
      many += 1
      expect(calm).toBe(usual)
    }
    at += due
  }
  expect(many > 3).toBe(true)
})

test('no two films go by the same name, or the second would be taken for the first and not begin', () => {
  let at = later()
  const names = Array.from({ length: 12 }, (_, i) => {
    const { source, due } = filmFor({ ...REPLY, act: i % 4 === 0 ? 'code' : 'reply', room: 0 }, at)
    if (i % 2 === 0) filmAhead()
    at += due
    const [, name, plays] = /@keyframes (\w+)\{.*g\{animation:(\w+) /.exec(source) ?? []
    expect(plays).toBe(name)
    return name
  }).filter(name => name !== undefined)
  expect([names.length > 8, new Set(names).size]).toEqual([true, names.length])
})

test('a take plays once and stays as it ends, as the next one may be a little late', () => {
  filmFor({ ...IDLE, room: 0 }, later())
  const { source } = filmFor({ ...REPLY, room: 0 }, now + 1000)
  expect([/step-end both\}/.test(source), source.includes('infinite')]).toEqual([true, false])
  const stops = stopsOf(source)
  expect([source.includes(`100%{${stops.at(-1)}}`), stops.at(-1)]).toEqual([true, stops.at(-2)])
})

test('a clock that is set back does not leave him in the same take', () => {
  const at = later()
  const { source, due } = filmFor({ ...REPLY, room: 0 }, at)
  const next = filmFor({ ...REPLY, room: 0 }, at - 3_600_000)
  expect([next.source === source, next.due < 60_000, due < 60_000]).toEqual([false, true, true])
})

test('with all his helpers dressed up a film gets shorter, and never has fewer pictures a second', () => {
  const { him, minis } = CREWS.builders ?? { him: {}, minis: [] }
  const cast = { ...IDLE, act: 'team' as const, helpers: [0, 1, 2, 3, 4], born: 5, room: 5, everyone: { him, minis: [...minis] } as Everyone }
  filmFor({ ...cast, act: 'idle', helpers: [], born: 0 }, later())
  for (let at = now + 1000, i = 0; i < 12; i++) {
    const { source, due } = filmFor(cast, at)
    expect([i, source.length < LIMIT, (1000 * stopsOf(source).length) / due > 7]).toEqual([i, true, true])
    at += due
  }
})

test('the next film is made ahead, and only shown if he is told nothing else until then', () => {
  const at = later()
  const { source, due } = filmFor({ ...REPLY, room: 0 }, at)
  filmAhead()
  expect(filmFor({ ...REPLY, room: 0 }, at + due - 1).source).toBe(source)
  const second = filmFor({ ...REPLY, room: 0 }, at + due)
  expect([second.source === source, second.source.includes(PAPER)]).toEqual([false, true])
  filmAhead()
  let on = at + due + 50
  let told = filmFor({ ...IDLE, room: 0 }, on)
  for (let i = 0; i < 20; i++) {
    filmAhead()
    on += told.due
    told = filmFor({ ...IDLE, room: 0 }, on)
  }
  expect(told.source.includes(PAPER)).toBe(false)
})

test('asked for less motion he holds still, unless it was picked that he always moves', () => {
  const at = later()
  expect(filmFor({ ...REPLY, room: 0 }, at).source).toContain('@media(prefers-reduced-motion:reduce){g{animation:none;')
  expect(filmFor({ ...REPLY, room: 0, moves: true }, at).source.includes('prefers-reduced-motion')).toBe(false)
})

// ---- In the panel ----

const START = { cwd: '/', surface: null, isInteractive: false } as const
const band = (props = {}) =>
  ({
    plugin: 'busy-clawd-games',
    component: 'AbovePrompt',
    requestId: 'above-prompt',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 80, scroll: { offset: 0, bodyRows: 12 }, view: {}, ...props },
    surface: 'vscode',
  }) as const
const window = { plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: false, bodyColumns: 67, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const
/** Stands in for Claude Code in VS Code, with a store. */
const engine = (on: On, kept: Record<string, unknown> = {}) => {
  const opened: unknown[] = []
  const clock = mock.clock(on, { now: later() })
  mock.env(on, {})
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['vscode'] }))
  on('store.get', (_, e) => ({ value: kept[e.key] }))
  on('store.set', (_, e) => {
    kept[e.key] = e.value
    return { value: undefined }
  })
  on('ui.open', (_, e) => {
    opened.push(e)
    return { value: { isPlaced: true } }
  })

  return { clock, kept, opened }
}
type Ui = { find: (query: { type: 'Svg' }) => Promise<{ props: Record<string, unknown> } | undefined> }
const filmIn = async (ui: Ui): Promise<Record<string, unknown> | undefined> => (await ui.find({ type: 'Svg' }))?.props

test('he is above the message box in VS Code with as many helpers as fit, at the size that was picked, and gives way to a survey', async ($, on) => {
  engine(on, { dials: { size: 150 } })
  await $.session.start(START)
  const widths: unknown[] = []
  for (const bodyColumns of [10, 60, 200]) {
    const ui = await $.ui.mount(band({ bodyColumns }))
    const film = await filmIn(ui)
    widths.push([film?.width, film?.height])
    await ui.unmount()
  }
  expect(widths).toEqual([[216, 108], [387, 108], [643.5, 108]])
  const asked = await $.ui.mount(band({ hasSurvey: true }))
  expect(await filmIn(asked)).toBe(undefined)
  await asked.unmount()
})

test('the next take comes on by itself once one is over', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(band())
  const first = (await filmIn(ui))?.source
  await clock.advance(1000)
  expect((await filmIn(ui))?.source === first).toBe(true)
  await clock.advance(30_000)
  expect((await filmIn(ui))?.source === first).toBe(false)
  await ui.unmount()
})

test('`/clawd off` sends him away from VS Code and `/clawd on` has him back, and so does his wardrobe, which only asks it there', async ($, on) => {
  const { kept, opened } = engine(on)
  await $.session.start(START)
  const says = async (args: string): Promise<string> => (await $.command.run({ command: 'clawd', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })).text ?? ''
  const ui = await $.ui.mount(band())
  expect((await filmIn(ui))?.alt).toBe('Clawd')
  const away = await says(' Off ')
  expect([away.includes('VS Code'), away.includes('/clawd on'), await filmIn(ui), kept.editor, kept.fullscreen, opened]).toEqual([true, true, undefined, 'off', undefined, []])
  await says('on')
  expect((await filmIn(ui))?.alt).toBe('Clawd')

  const pane = await $.ui.mount({ ...window, surface: 'vscode' })
  await pane.press({ key: 'side-settings' })
  await pane.press({ key: 'editor-off' })
  expect(await filmIn(ui)).toBe(undefined)
  await pane.press({ key: 'back-to-normal' })
  expect((await filmIn(ui))?.alt).toBe('Clawd')
  await pane.unmount()
  await ui.unmount()
  const app = await $.ui.mount({ ...window, surface: 'desktop' })
  await app.press({ key: 'side-settings' })
  expect(await app.find({ key: 'editor-off' })).toBe(undefined)
  await app.unmount()
})

test('sent away before, he does not turn up for a moment as a session starts', async ($, on) => {
  engine(on, { editor: 'off' })
  await $.session.start(START)
  const ui = await $.ui.mount(band())
  expect(await filmIn(ui)).toBe(undefined)
  await ui.unmount()
})
