import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import type { Act, Doing } from '../types'
import { SHIELD_IS_UP } from './cases'
import { cells, STYLES } from './cells'
import { greet, isGreeting, press, step as greets } from './clicks'
import { begin, betweenOf, dropOf, hear, idleOf, isMoving, move, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { test } from './patient'
import { CLAY, INK, LEFT, paint, PALE } from './pixels'
import { deliver } from './post'
import { computerAt, COMPUTERS, frame, HEIGHT, HELPER_WIDTH, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Part } from './scenes'

// Claude's safeguards stop a response: a shield comes down over his screen, and he sits there and looks at it until something new happens.

const STEEL = '#5b7487'
const at = (now: Partial<Doing>): Doing => ({ act: 'reply', task: 'reply', computer: 0, helpers: [], born: 9, ...now })
const step = (live: Live, i: number, isStill = false, room = 0): Part[] => {
  if (i % 3 === 0) tick(live)
  deliver(live, room, isStill)
  move(live, room, isStill)
  greets(live, isStill)

  return see(live, isStill, room)
}
const see = (live: Live, isStill = false, room = 0): Part[] => {
  greet(live, isStill)

  return frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
}
const play = (live: Live, frames: number, look: (parts: Part[], i: number) => void = () => undefined): void => {
  for (let i = 1; i <= frames; i++) look(step(live, i), i)
}
/** The same without drawing any of it, which takes far too long for an hour. */
const wait = (live: Live, frames: number, look: (i: number) => void = () => undefined): void => {
  for (let i = 1; i <= frames; i++) {
    if (i % 3 === 0) tick(live)
    deliver(live, 0, false)
    move(live, 0, false)
    look(i)
  }
}
/** What there is of the shield: how wide and how high, and where its lowest point is. */
const shieldOf = (parts: readonly Part[]): { wide: number; high: number; left: number; low: number } | undefined => {
  const steel = parts.filter(([, , , , color]) => color === STEEL)
  if (steel.length === 0) return undefined
  const [left, top] = [Math.min(...steel.map(([x]) => x)), Math.min(...steel.map(([, y]) => y))]
  const [right, low] = [Math.max(...steel.map(([x, , w]) => x + w)), Math.max(...steel.map(([, y, , h]) => y + h))]

  return { wide: right - left, high: low - top, left, low }
}
/** Whether all of it is there, on this computer. The rim is two wide. */
const isWhole = (parts: readonly Part[], computer: number): boolean => {
  const [, , , h] = computerAt(computer).place.glass
  const shield = shieldOf(parts)

  return shield !== undefined && shield.high >= h - 8 && shield.wide >= h - 6
}
/** His left eye and his left side. Behind a laptop there is less of him. */
const faceOf = (parts: readonly Part[]): { eye: number; side: number } => {
  const side = parts.find(([, , w, h, color]) => w === 24 && h > 8 && color === CLAY)?.[0] ?? NaN
  return { eye: parts.find(([x, , w, h, color]) => w === 2 && h === 4 && color === INK && x > side)?.[0] ?? NaN, side }
}
/** What he may be at when it happens. */
const FROM: readonly Act[] = ['reply', 'code', 'think', 'command', 'team', 'stuck', 'ponder']
const EVERYWHERE = Array.from({ length: COMPUTERS }, (_, computer) => computer)
/** Has it come down and stand there, with nobody about to blink. */
const shielded = (from: Partial<Doing>): Live => {
  const live = begin(at(from))
  play(live, 90)
  hear(live, at({ ...from, act: 'shielded' }))
  play(live, 90)
  live.lids.next = 1e9

  return live
}

test('it comes down over his screen at every computer, as large as that, whatever he was at, and it all stays in its place', () => {
  for (const act of FROM) {
    for (const computer of EVERYWHERE) {
      const live = begin(at({ act, computer }))
      play(live, 90)
      hear(live, at({ act: 'shielded', computer }))
      const [x, y, w, h] = computerAt(computer).place.glass
      const lows: number[] = []
      let whole: number | undefined
      play(live, 120, (parts, i) => {
        expect(parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)).toBe(true)
        const shield = shieldOf(parts)
        if (shield === undefined || live.swap !== undefined) return
        // On the glass, and in the middle of it.
        expect([act, computer, shield.left >= LEFT + x, shield.left + shield.wide <= LEFT + x + w, shield.low <= y + h, shield.left + shield.wide / 2]).toEqual([act, computer, true, true, true, LEFT + x + w / 2])
        lows.push(shield.low)
        if (isWhole(parts, computer)) whole ??= i
      })
      // On his feet he sits down first.
      expect([act, computer, live.scene, (whole ?? 999) <= (act === 'ponder' ? 50 : 40)]).toEqual([act, computer, 'shielded', true])
      // It falls, gives a little, and stays.
      const [lowest, last] = [Math.max(...lows), lows.at(-1) ?? 0]
      expect(lowest - last <= 1).toBe(true)
      expect(new Set(lows.slice(-60)).size).toBe(1)
    }
  }
})

/** Where each of his hands is. Whoever hops from key to key has none. */
const handsOf = (parts: readonly Part[]): string[] => parts.flatMap(([x, y, , , color]) => (color === '#bf5f3e' && y < HEIGHT ? [`${x},${y}`] : [])).sort()
test('it gives him a small start, his hands bounce off the keys and are back on them, and then he only looks at it', () => {
  for (const computer of EVERYWHERE) {
    const resting = begin(at({ act: 'think', computer }))
    play(resting, 90)
    const lowest = Math.max(0, ...handsOf(see(resting)).map(hand => Number(hand.split(',')[1])))
    const live = begin(at({ computer }))
    play(live, 90)
    live.lids.next = 1e9
    hear(live, at({ act: 'shielded', computer }))
    const sides = new Set<number>()
    let last: { eye: number; side: number } | undefined
    play(live, 120, parts => {
      if (live.scene !== 'shielded') return
      const now = faceOf(parts)
      sides.add(now.side)
      // They never go down any further than they rest.
      for (const hand of handsOf(parts)) expect([computer, Number(hand.split(',')[1]) <= lowest]).toEqual([computer, true])
      if (last !== undefined && !Number.isNaN(now.eye) && !Number.isNaN(last.eye)) expect([computer, Math.abs(now.eye - last.eye) <= 3, Math.abs(now.side - last.side) <= 1]).toEqual([computer, true, true])
      if (!Number.isNaN(now.eye)) expect([computer, now.eye > now.side && now.eye + 14 < now.side + 24]).toEqual([computer, true])
      last = now
    })
    // By a pixel or two at most, and back again.
    expect([computer, Math.max(...sides) - Math.min(...sides) <= 2, sides.size > 1]).toEqual([computer, true, true])
    const [calm, thinks] = [see(live), begin(at({ act: 'think', computer }))]
    thinks.lids.next = 1e9
    expect([computer, faceOf(calm).eye > faceOf(see(thinks)).eye]).toEqual([computer, true])
    // They are just where they are while he thinks.
    expect([computer, handsOf(calm)]).toEqual([computer, handsOf(see(resting))])
  }
})

test('he looks at it for hours, and neither gets up nor passes the time nor falls asleep, and next to nothing moves', () => {
  for (const from of [{ computer: 2 }, { computer: 1, helpers: [0], act: 'team' as const }]) {
    const live = shielded(from)
    let moves = 0
    // Two hours, at thirty frames a second.
    wait(live, 2 * 60 * 60 * 30, () => {
      moves += Number(isMoving(live))
      if (live.scene !== 'shielded' || live.wanted !== 'shielded' || live.idle !== undefined || live.silly !== undefined || live.swap !== undefined) throw new Error(`he is at something else: ${live.scene}`)
    })
    // The glint takes less than a second of every minute.
    expect([moves > 0, moves / (2 * 60 * 60 * 30) < 0.02]).toEqual([true, true])
    expect(isWhole(see(live), live.computer)).toBe(true)
  }
})

test('when you write it goes back up the way it came, what he had there is behind it, and he is at once on with it at the same computer', () => {
  for (const act of ['reply', 'code', 'web', 'command'] as const) {
    for (const computer of EVERYWHERE) {
      const live = begin(at({ act, task: act, computer }))
      play(live, 90)
      hear(live, at({ act: 'shielded', task: act, computer }))
      play(live, 90 + computer * 7)
      hear(live, at({ act: 'think', task: act, computer }))
      const lows: number[] = []
      let took: number | undefined
      play(live, 60, (parts, i) => {
        expect([act, computer, live.swap]).toEqual([act, computer, undefined])
        const shield = shieldOf(parts)
        if (shield !== undefined && act !== 'code') lows.push(shield.low)
        if (live.scene === 'think') took ??= i
      })
      expect([act, computer, (took ?? 99) <= 15, live.shown?.act, live.shown?.before]).toEqual([act, computer, true, act, undefined])
      expect(lows).toEqual([...lows].sort((a, b) => b - a))
    }
  }
})

test('whatever else comes up, it goes: another computer, nothing at all, or the conversation being compacted', () => {
  for (const next of [{ act: 'idle' }, { act: 'ponder', computer: 3 }, { act: 'think', computer: 3 }, { act: 'compact' }, { act: 'team', helpers: [1] }, { act: 'spent', spent: { how: 'slump', isAtDesk: true, from: 0 } }] as const) {
    const live = shielded({ computer: 2 })
    hear(live, at({ computer: 2, ...next }))
    play(live, 150)
    expect([next.act, live.scene === 'shielded', live.shown?.act === 'shield', shieldOf(see(live))]).toEqual([next.act, false, false, undefined])
  }
  // Told so while it is still coming down, he has it go up again from there.
  for (let after = 1; after < 14; after++) {
    const live = begin(at({ computer: 2 }))
    play(live, 90)
    hear(live, at({ act: 'shielded', computer: 2 }))
    for (let i = 1; live.scene !== 'shielded'; i++) step(live, i)
    play(live, after)
    hear(live, at({ act: 'think', computer: 2 }))
    let last: number | undefined
    play(live, 40, parts => {
      const low = shieldOf(parts)?.low
      if (low !== undefined && last !== undefined) expect([after, Math.abs(low - last) <= 9]).toEqual([after, true])
      last = low
    })
    expect([after, live.scene]).toEqual([after, 'think'])
  }
})

test('his agents go on beside him', () => {
  const live = begin(at({ act: 'team', computer: 2, helpers: [3, 4] }))
  play(live, 60)
  hear(live, at({ act: 'shielded', computer: 2, helpers: [3, 4] }))
  for (let i = 1; i <= 90; i++) step(live, i, false, 2)
  const ages = live.helpers.map(({ age }) => age)
  for (let i = 1; i <= 90; i++) step(live, i, false, 2)
  expect(live.helpers.map(({ age, isHidden }, i) => [age > (ages[i] ?? 0), isHidden])).toEqual([[true, false], [true, false]])
  // One of them is done, and hops before it goes. He stays where he is.
  hear(live, at({ act: 'shielded', computer: 2, helpers: [4] }))
  for (let i = 1; i <= 120; i++) step(live, i, false, 2)
  expect([live.helpers.map(({ id }) => id), live.scene]).toEqual([[4], 'shielded'])
  expect(shieldOf(see(live, false, 2))?.left).toBe((shieldOf(see(shielded({ computer: 2 })))?.left ?? NaN) + 2 * HELPER_WIDTH)
})

test('drawn anew, or told the same again, it is simply there', () => {
  for (const computer of EVERYWHERE) {
    const live = begin(at({ act: 'shielded', computer }))
    live.lids.next = 1e9
    expect([computer, live.since, isWhole(see(live), computer), isMoving(live)]).toEqual([computer, SHIELD_IS_UP, true, false])
    const before = JSON.stringify(see(live))
    hear(live, at({ act: 'shielded', computer, news: 1 }))
    play(live, 30, parts => expect(JSON.stringify(parts)).toBe(before))
    // Behind it there still is what he did last.
    hear(live, at({ act: 'think', computer }))
    play(live, 40)
    expect([live.scene, live.shown?.act]).toEqual(['think', 'reply'])
  }
})

test('with motion turned down there is the shield and him looking at it, and nothing moves', () => {
  for (const computer of EVERYWHERE) {
    const live = begin(at({ computer }))
    for (let i = 1; i < 60; i++) step(live, i, true)
    hear(live, at({ act: 'shielded', computer }))
    for (let i = 1; i < 30; i++) step(live, i, true)
    const there = see(live, true)
    expect([computer, live.scene, isWhole(there, computer)]).toEqual([computer, 'shielded', true])
    for (let i = 1; i < 2000; i++) if (JSON.stringify(step(live, i, true)) !== JSON.stringify(there)) throw new Error(`something moves at ${computer}`)
    const calm = shielded({ computer })
    expect([computer, faceOf(there)]).toEqual([computer, faceOf(see(calm))])
    hear(live, at({ act: 'think', computer }))
    for (let i = 1; i < 30; i++) step(live, i, true)
    expect([computer, live.scene, shieldOf(see(live, true))]).toEqual([computer, 'think', undefined])
  }
})

test('clicked he looks round and smiles as he does at his desk, and then he looks at it again', () => {
  for (const computer of EVERYWHERE) {
    const live = shielded({ computer })
    const before = JSON.stringify(see(live))
    const { eye } = faceOf(see(live))
    press(live, 0, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: (eye + 2) / PER_COLUMN, y: (computerAt(computer).head + 8) / PER_ROW } } as never, () => see(live))
    expect([computer, isGreeting(live)]).toEqual([computer, true])
    let smiles = 0
    play(live, 90, parts => {
      // Each eye of a smile is three small pieces.
      smiles += Number(parts.filter(([, , w, h, color]) => w === 2 && h === 2 && color === INK).length >= 6)
      expect([computer, live.scene, isWhole(parts, computer)]).toEqual([computer, 'shielded', true])
    })
    expect([computer, smiles > 15, isGreeting(live)]).toEqual([computer, true, false])
    play(live, 3)
    if (!isMoving(live)) expect([computer, JSON.stringify(see(live)) === before]).toEqual([computer, true])
  }
})

test('given something else to wear he goes down for it, and it is there as he comes up again', () => {
  const live = shielded({ computer: 2 })
  live.wants = { ...live.wants, him: { hat: 'crown' } }
  play(live, 60)
  expect([live.scene, live.outfit, isWhole(see(live), 2), live.since > SHIELD_IS_UP]).toEqual(['shielded', { hat: 'crown' }, true, true])
})

const SHADED = '#3c536a'
test('in a terminal it is one plain shape in every style, wide at the top and down to a point', () => {
  for (const style of STYLES) {
    for (const computer of EVERYWHERE) {
      Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
      try {
        const live = begin(at({ act: 'shielded', computer }))
        const parts = see(live)
        const rows = parts.filter(([, , , , color]) => color === STEEL)
        // One half of it lies in the shade. They are as wide as each other, and side by side.
        const shaded = parts.filter(([, , , , color]) => color === SHADED)
        expect([style, computer, shaded.map(([x, y, w, h]) => [x, y, w, h])]).toEqual([style, computer, rows.map(([x, y, w, h]) => [x + w, y, w, h])])
        const wide = rows.map(([, , w]) => 2 * w)
        expect([style, computer, wide]).toEqual([style, computer, [...wide].sort((a, b) => b - a)])
        expect([style, computer, wide[0], (wide.at(-1) ?? 99) <= 8]).toEqual([style, computer, 24, true])
        // On whole characters, so that none of its sides runs into its neighbour.
        expect([style, computer, (rows[0]?.[0] ?? 1) % 4, (rows[0]?.[1] ?? 1) % 8]).toEqual([style, computer, 0, 0])
        const drawn = cells(parts, 0, style).flat().filter(({ color, backgroundColor }) => color === STEEL || backgroundColor === STEEL)
        expect([style, computer, drawn.length > 0]).toEqual([style, computer, true])
        // It comes and goes by whole rows of them.
        for (const t of [0.5, 1, 1.5, 2]) {
          const falling = frame('shielded', t, computer, { act: 'shield', t: 0, before: { act: 'reply', t: 100 } }).filter(([, , , , color]) => color === STEEL)
          expect([style, computer, t, falling.every(([, y, , h]) => (y + h) % (style === 'quarters' ? 4 : 2) === 0)]).toEqual([style, computer, t, true])
        }
      } finally {
        Object.assign(paint, { isCoarse: false, isCoarsest: false })
      }
    }
  }
})

test('its rim goes all the way round, and a glint stays inside of that', () => {
  for (const computer of EVERYWHERE) {
    for (let t = SHIELD_IS_UP; t < 40; t += 1 / 3) {
      const parts = frame('shielded', t, computer, { act: 'shield', t: 0 })
      const steel = parts.filter(([, , , , color]) => color === STEEL)
      const inside = (x: number, y: number): boolean => steel.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h)
      parts.filter(([, , , , color]) => color === '#7b93a5').forEach(([x, y, w, h]) => expect([computer, inside(x, y), inside(x + w - 0.5, y + h - 0.5)]).toEqual([computer, true, true]))
      const rim = parts.filter(([x, , , , color]) => color === PALE && x >= LEFT + computerAt(computer).place.glass[0])
      const { left = 0, wide = 0 } = shieldOf(parts) ?? {}
      expect([computer, rim.some(([x, , w]) => x === left - 2 && w === wide + 4)]).toEqual([computer, true])
    }
  }
})

// ---- How he hears of it ----

/** Stands among the pieces of an answer for whatever happens at that moment, while the request is still going on. */
const MEANWHILE = 'meanwhile'
const session = ($: Parameters<Parameters<typeof test>[1]>[0], on: On) => {
  const seen: Doing[] = []
  let pieces: readonly (object | typeof MEANWHILE)[] = []
  let happens = async (): Promise<void> => undefined
  let kept: Doing | undefined
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1) ?? kept, version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  let agents: object[] = []
  on('agent.list', () => ({ value: agents }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => ({ result: {} }))
  on('turn.step', async function* (_, e) {
    for (const piece of pieces) {
      if (piece === MEANWHILE) await happens()
      else yield piece as never
    }
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: null, usage: null } as const
  })
  const clock = mock.clock(on, { now: 1_000_000 })
  const steps = async (turnId: string, now: typeof pieces, meanwhile = happens): Promise<void> => {
    pieces = now
    happens = meanwhile
    const passed: unknown[] = []
    for await (const piece of $.turn.step({ turnId, index: 0, model: 'm', messageCount: 1 })) passed.push(piece)
    // Every piece goes on to Claude Code as it came.
    expect(passed).toEqual(now.filter(piece => piece !== MEANWHILE))
  }

  return {
    clock,
    steps,
    last: () => seen.at(-1),
    act: () => seen.at(-1)?.act,
    keeps: (doing: Doing) => void (kept = doing),
    lists: (...all: object[]) => void (agents = all),
    opens: async (): Promise<void> => void (await $.session.start({ cwd: 'C:/x', surface: 'desktop', isInteractive: true })),
    asks: async (turnId: string): Promise<void> => {
      await $.prompt.submit({ text: 'hi', origin: { kind: 'sdk' } } as never)
      await $.turn.start({ text: 'hi', turnId })
    },
    waits: async (waitingFor?: string): Promise<void> => void (await $.session.state((waitingFor === undefined ? { status: 'busy' } : { status: 'waiting', waitingFor }) as never)),
    ends: async (turnId: string, reason: 'answer' | 'aborted' | 'error' | 'refusal', agentId?: string): Promise<void> =>
      void (await $.turn.complete({ turnId, answer: '', durationMs: 1, isAborted: reason === 'aborted', ...(agentId !== undefined && { agentId }), ...(reason === 'refusal' ? { reason, refusal: { category: null, explanation: null } } : { reason }) })),
  }
}
/** The pieces of a request that the safeguards stop, and of the one after it, which only comes to nothing: Claude Code asks you before it is over. */
const STOPPED = [{ kind: 'stop', stopReason: 'refusal', usage: null }]
const ASKS_YOU = [MEANWHILE] as const
const TEXT = { kind: 'text', index: 0, text: 'x' }

test('it is there after every refusal of his own, whether he had sat down or not, and after nothing else', async ($, on) => {
  const { clock, act, asks, ends } = session($, on)
  await asks('t1')
  expect(act()).toBe('ponder')
  await ends('t1', 'refusal')
  expect(act()).toBe('shielded')
  await clock.advance(60_000)
  for (const reason of ['answer', 'aborted', 'error'] as const) {
    await asks(reason)
    expect(act()).toBe('think')
    await ends(reason, reason)
    expect([reason, act()]).toEqual([reason, reason === 'answer' ? 'done' : 'pause'])
    await clock.advance(1000)
  }
  await clock.advance(600_000)
  // An agent of his that is stopped like that has a mini to say so.
  await asks('t2')
  await $.turn.start({ text: '', turnId: 'a', agentId: 'a' })
  await ends('a', 'refusal', 'a')
  expect(act()).toBe('think')
  await ends('t2', 'refusal')
  expect(act()).toBe('shielded')
})

test('it is there for as long as it takes, and when you write he goes on at the same computer', async ($, on) => {
  const { clock, last, act, asks, ends } = session($, on)
  await asks('t1')
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await ends('t1', 'refusal')
  const { computer } = last() ?? {}
  await clock.advance(5 * 60 * 60_000)
  expect(act()).toBe('shielded')
  await asks('t2')
  expect([act(), last()?.computer]).toEqual(['think', computer])
  await ends('t2', 'answer')
  expect(act()).toBe('done')
})

test('with agents at work he looks at it as well, and nobody celebrates once they are done', async ($, on) => {
  const { clock, last, act, asks, ends, lists } = session($, on)
  await asks('t1')
  lists({ id: 'a', status: 'running' })
  await $.turn.start({ text: '', turnId: 'a', agentId: 'a' })
  await ends('t1', 'refusal')
  expect([act(), last()?.helpers.length]).toEqual(['shielded', 1])
  lists({ id: 'a', status: 'completed' })
  await ends('a', 'answer', 'a')
  await clock.advance(5000)
  expect([act(), last()?.helpers.length]).toEqual(['shielded', 0])
  // The agent reports back, and that is something new.
  await $.prompt.submit({ text: '<task-notification><task-id>a</task-id><status>completed</status></task-notification>', origin: { kind: 'task-notification' } } as never)
  await $.turn.start({ text: '', turnId: 't2' })
  expect(act()).toBe('think')
})

test('while you are asked how to go on it is there, and it goes if you have another model do it', async ($, on) => {
  const { act, opens, asks, steps, waits, ends } = session($, on)
  await opens()
  await asks('t1')
  // The first time Claude Code goes on by itself.
  await steps('t1', STOPPED)
  expect(act()).toBe('ponder')
  await steps('t1', ASKS_YOU, async () => {
    await waits('dialog open')
    expect(act()).toBe('shielded')
    await waits()
    expect(act()).toBe('shielded')
  })
  await steps('t1', [TEXT], async () => undefined)
  expect(act()).toBe('reply')
  await ends('t1', 'answer')
  expect(act()).toBe('done')
})

test('it stays if you would rather write something else, or say no to it', async ($, on) => {
  const { clock, act, opens, asks, steps, waits, ends } = session($, on)
  await opens()
  for (const [turnId, reason] of [['t1', 'aborted'], ['t2', 'refusal']] as const) {
    await asks(turnId)
    await steps(turnId, STOPPED)
    await steps(turnId, ASKS_YOU, async () => waits('input needed'))
    await waits()
    await ends(turnId, reason)
    await clock.advance(600_000)
    expect([reason, act()]).toEqual([reason, 'shielded'])
  }
})

test('if Claude Code goes on by itself, or you are asked something else, there is none', async ($, on) => {
  const { act, opens, asks, steps, waits, ends } = session($, on)
  await opens()
  await asks('t1')
  // Nothing was stopped: whatever is open has to do with something else.
  await steps('t1', ASKS_YOU, async () => waits('dialog open'))
  expect(act()).toBe('ponder')
  await steps('t1', STOPPED)
  // Only a permission.
  await steps('t1', ASKS_YOU, async () => waits('permission prompt'))
  expect(act()).toBe('ponder')
  // Something has arrived since.
  await steps('t1', [TEXT, MEANWHILE], async () => waits('dialog open'))
  expect(act()).toBe('reply')
  await ends('t1', 'aborted')
  expect(act()).toBe('pause')
})

test('what an older version left in the session does no harm', async ($, on) => {
  const { act, last, opens, keeps, asks, ends } = session($, on)
  keeps({ act: 'pause', task: 'code', computer: 3, helpers: [], born: 2, refusals: 4 } as Doing)
  await opens()
  expect([act(), last()?.computer, 'refusals' in (last() ?? {})]).toEqual(['idle', 3, false])
  await asks('t1')
  await ends('t1', 'refusal')
  expect(act()).toBe('shielded')
})

test('loaded afresh he sits there with it as before', async ($, on) => {
  const { act, last, opens, keeps, asks } = session($, on)
  keeps({ act: 'shielded', task: 'code', computer: 3, helpers: [], born: 2 })
  await opens()
  expect([act(), last()?.computer, last()?.task]).toEqual(['shielded', 3, 'code'])
  await asks('t1')
  expect([act(), last()?.computer]).toEqual(['think', 3])
})
