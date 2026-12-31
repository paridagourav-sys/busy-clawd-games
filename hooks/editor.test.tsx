import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { test } from './patient'
import { CLAY } from './pixels'

// VS Code's chat panel from the outside: how he turns up there, and who gets to send him away.

const START = { cwd: '/', surface: null, isInteractive: false } as const
const band = { plugin: 'busy-clawd-games', component: 'AbovePrompt', requestId: 'above-prompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 80, scroll: { offset: 0, bodyRows: 12 }, view: {} }, surface: 'vscode' } as const
/** Stands in for Claude Code, on whatever it draws. An older one doesn't know what that is. */
const engine = (on: On, surface: 'vscode' | 'desktop' | 'unknown' = 'vscode', kept: Record<string, unknown> = {}) => {
  const opened: unknown[] = []
  const clock = mock.clock(on, { now: 1e12 })
  mock.env(on, {})
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('session.surfaces', () => {
    if (surface === 'unknown') throw new Error('there is no such thing')
    return { value: [surface] }
  })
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
const type = async ($: Engine, args: string): Promise<string | undefined> => (await $.command.run({ command: 'clawd', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })).text
const filmIn = async (ui: { find: (query: { type: 'Svg' }) => Promise<{ props: Record<string, unknown> } | undefined> }): Promise<string | undefined> => (await ui.find({ type: 'Svg' }))?.props.source as string | undefined
/** Whether he is there all the time in a film. Then his body is under what moves, and only drawn once. */
const isThereThroughout = (source = ''): boolean => (source.split('<g>')[0] ?? '').includes(CLAY)

// First, as he only turns up once.
test('he turns up in VS Code as he does elsewhere, and once he is there he stays', async ($, on) => {
  // Only one way of each, as others have something of his color there from the start, or take him away for a moment.
  const { clock, kept } = engine(on, 'vscode', { choices: { 'arrive/*': false, 'arrive/drop': true, 'idle/*': false, 'idle/coffee': true } })
  await $.session.start(START)
  const ui = await $.ui.mount(band)
  const first = await filmIn(ui)
  expect([first?.includes(CLAY), isThereThroughout(first), typeof kept.arrival]).toEqual([true, false, 'string'])
  await clock.advance(30_000)
  const later = await filmIn(ui)
  expect([later === first, isThereThroughout(later)]).toEqual([false, true])
  await ui.unmount()
})

test('sent away or asked back in another session, he goes and comes with the next message', async ($, on) => {
  const { kept } = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(band)
  const seen: boolean[] = []
  for (const which of ['off', 'on', 'nonsense'] as const) {
    kept.editor = which
    await $.turn.start({ text: 'hi', turnId: which })
    seen.push((await filmIn(ui)) !== undefined)
  }
  expect(seen).toEqual([false, true, true])
  await ui.unmount()
})

for (const surface of ['desktop', 'unknown'] as const)
  test(`outside of VS Code, or where nobody says what it is, \`/clawd off\` opens his wardrobe as before (${surface})`, async ($, on) => {
    const { kept, opened } = engine(on, surface)
    await $.session.start(START)
    await type($, 'off')
    expect([opened.length, kept.editor]).toEqual([1, undefined])
  })
