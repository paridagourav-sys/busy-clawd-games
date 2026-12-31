import type { On } from 'claude-code'
import { expect } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing } from '../types'
import { IDLES } from './idles'
import { AT_FIRST, doingOf, hear as hears } from './mind'
import type { Mind } from './mind'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, idleOf, move, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { isOnLeft, MOUSE, seatFor } from './mouse'
import type { News } from './news'
import { test } from './patient'
import { drawnBy, GOLD, LINE, MINT, paint, PAPER, RED } from './pixels'
import type { Chosen } from './repertoire'
import { computerAt, COMPUTERS, frame, HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part, Scene } from './scenes'
import { atLock, blueprint, isLockMoving, PAGES, pagesFor, TRIAL } from './trials'
import { isTryingOn, stillPage, STILL_RED, THROUGH_IT } from './trying'

// What is being tried out: what he hears of each if it is ticked, what comes of it, and that there is nothing of it if it isn't.

const only = (...ids: string[]): Chosen => Object.fromEntries(ids.map(id => [`trial/${id}`, true]))
const ALL = only(...TRIAL.turns.map(({ id }) => id))
const at = (now: Partial<Doing> = {}): Doing => ({ act: 'idle', task: 'command', computer: 0, helpers: [], born: 0, ...now })
const start = (now: Partial<Doing> = {}, chosen: Chosen = ALL): Live => begin(at(now), undefined, undefined, undefined, chosen)
const drawn = (live: Live, isStill = false): Part[] =>
  frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
/** Plays so many frames, and shows each as it is drawn for real. */
const play = (live: Live, frames: number, see: (parts: Part[], i: number) => void = () => undefined, isStill = false): Part[] => {
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, !isStill)
    move(live, 0, isStill)
    see(drawn(live, isStill), i)
  }
  return drawn(live, isStill)
}
const isInside = (parts: readonly Part[]): boolean => parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)
/** What stands where the pile does: from the left edge to where he begins. */
const atSide = (parts: readonly Part[]): Part[] => parts.filter(([x, , w, , color]) => x < 13 && x + w <= 14 && (color === PAPER || color === LINE))
/** How high whatever stands there is, as far as it goes on from the message box without a gap. */
const highOf = (parts: readonly Part[]): number => {
  let top = HEIGHT
  for (const [, y, , h] of atSide(parts).sort((a, b) => b[1] - a[1])) if (y + h >= top - 0.5) top = Math.min(top, y)
  return HEIGHT - top
}

// ---- The pile ----

const fills = (full: number): News => ({ is: 'fills', full })
const from = (mind: Mind, ...all: News[]): Mind => all.reduce((now, news) => hears(now, news, { chosen: {}, random: () => 0.5 }), mind)
const pileOf = (mind: Mind): number | undefined => doingOf(mind).pile

test('the pile begins when the conversation is six tenths of the way there, and is full just before Claude Code compacts it', () => {
  expect([0, 0.3, 0.59, 0.6, 0.63, 0.64, 0.8, 0.93, 0.97, 1, 1.4].map(pagesFor)).toEqual([0, 0, 0, 1, 1, 2, 7, 10, 12, 12, 12])
  const full = from(AT_FIRST, fills(1))
  expect([pileOf(from(AT_FIRST, fills(0.5))), pileOf(full), pileOf(from(full, fills(0.7)))]).toEqual([undefined, PAGES, 4])
  // While it is being compacted there is no telling, and after that there is none. If it came to nothing it is as full as before.
  const compacts = from(full, { is: 'compacts', id: 1 }, fills(0.1))
  expect([pileOf(compacts), pileOf(from(compacts, { is: 'compacted', id: 1, isDone: true })), pileOf(from(compacts, { is: 'compacted', id: 1 }))]).toEqual([PAGES, undefined, PAGES])
  expect(pileOf(from(full, { is: 'startsOver' }))).toBe(undefined)
  expect(pileOf(from(AT_FIRST, { is: 'reloaded', last: doingOf(full) }))).toBe(PAGES)
})

test('a page comes down at a time until it is a little higher than he is, and none of it ever jumps', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = start({ act: 'code', task: 'code', computer })
    play(live, 30)
    hear(live, at({ act: 'code', task: 'code', computer, pile: PAGES }))
    let before = 0
    play(live, 420, parts => {
      const high = highOf(parts)
      expect([computer, isInside(parts), high >= before && high - before <= 2.5]).toEqual([computer, true, true])
      before = high
    })
    expect([computer, before]).toEqual([computer, 24.5])
  }
  // It is there at once if he was only drawn anew, and there is nothing of it in front of him.
  const live = start({ pile: PAGES })
  const [without, parts] = [drawn(start()), drawn(live)]
  expect([highOf(parts), JSON.stringify(parts.slice(-without.length))]).toEqual([24.5, JSON.stringify(without)])
  // Somebody who had it and unticks it sees it go.
  live.chosen = {}
  expect([highOf(play(live, 60)), live.trials.pile.high]).toEqual([0, 0])
})

test('he presses it flat with what he compacts, and what is left goes once that worked', () => {
  const live = start({ act: 'think', pile: PAGES })
  play(live, 30)
  hear(live, at({ act: 'compact', pile: PAGES, isCompacted: false }))
  const highs: number[] = []
  play(live, 1200, parts => {
    expect(isInside(parts)).toBe(true)
    const high = live.trials.pile.high
    const before = highs.at(-1) ?? 24
    if (high !== before) expect([high < before, before - high < 5, live.press !== undefined && live.press.p >= 7.5 && live.press.p < 11]).toEqual([true, true, true])
    highs.push(high)
  })
  // Lower with every press, but there is still something of it.
  expect([...new Set(highs.filter((high, i) => high === highs[i + 30]).map(Math.round))].slice(0, 5)).toEqual([24, 13, 7, 4, 3])
  expect(highs.at(-1)).toBe(2.5)
  hear(live, at({ act: 'think', isCompacted: true }))
  let before = highOf(drawn(live))
  const after = play(live, 180, parts => {
    expect(highOf(parts) <= before + 1).toBe(true)
    before = Math.max(1, highOf(parts))
  })
  expect([live.scene, highOf(after)]).toEqual(['think', 0])

  // It came to nothing, so it grows back a page at a time.
  const again = start({ act: 'think', pile: PAGES })
  hear(again, at({ act: 'compact', pile: PAGES, isCompacted: false }))
  play(again, 150)
  expect(again.trials.pile.high < 20).toBe(true)
  hear(again, at({ act: 'think', pile: PAGES, isCompacted: false }))
  expect(highOf(play(again, 600))).toBe(24.5)
})

test('in a terminal there is no pile, ticked or not, and nothing is drawn where it would be', () => {
  const live = Object.assign(start({ act: 'think' }), { isInTerminal: true })
  hear(live, at({ act: 'compact', pile: PAGES }))
  play(live, 200)
  expect([live.trials.pile.high, betweenOf(live).trying?.pile]).toEqual([0, undefined])
  const pile = { high: 24, drop: 0, give: 0 }
  const draw = (trying: object): string => JSON.stringify(frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { trying }))
  expect(draw({ pile }) === draw({})).toBe(false)
  Object.assign(paint, { isCoarse: true })
  const [has, none] = [draw({ pile }), draw({})]
  Object.assign(paint, { isCoarse: false })
  expect(has).toBe(none)
})

test('a pile that is to be lower goes down and comes up as high as it should be', () => {
  const live = start({ pile: 10 })
  hear(live, at({ pile: 4 }))
  const highs: number[] = []
  play(live, 60, parts => {
    expect(isInside(parts)).toBe(true)
    highs.push(highOf(parts))
  })
  const least = highs.indexOf(0)
  expect([least > 0, highs.slice(0, least).every((high, i) => i === 0 || high <= (highs[i - 1] ?? 0)), highs.at(-1)]).toEqual([true, true, 8.5])
})

test('it may stand there for hours, and nothing moves', () => {
  const live = start({ pile: 7 })
  live.chosen = { ...ALL, 'idle/*': false }
  let first: string | undefined
  play(live, 60 * 60 * 30, (parts, i) => {
    if (i % 90 !== 0) return
    const now = JSON.stringify(atSide(parts))
    first ??= now
    expect([now === first, isTryingOn(live)]).toEqual([true, false])
  })
  expect(live.scene).toBe('sleep')
})

test('nothing he does comes into its place, but for the idles that wait until it is gone', () => {
  const reaches = (parts: readonly Part[]): boolean => parts.some(([x, y, , h]) => x < 12 && y + h > HEIGHT - 24)
  /** Also where there is room to wander, and seen from where he stands. */
  const idling = (which: number, t: number, room: number): Part[] => frame('idle', 0, 0, undefined, { helpers: [], room }, 0, { which, t, free: room * HELPER_WIDTH }).map(([x, ...rest]) => [x - room * HELPER_WIDTH, ...rest] as const)
  const through = IDLES.filter(({ lasts }, which) => Array.from({ length: lasts * 2 }, (_, i) => [0, 5].flatMap(room => idling(which, i / 2, room))).some(reaches))
  expect(through.map(({ id }) => id)).toEqual([...THROUGH_IT])
  // He lies there as wide as he is, and at the bar somebody else is there, so then it goes.
  const scenes: Scene[] = ['ponder', 'done', 'sleep', 'spent', 'flop']
  for (const scene of scenes) expect([scene, Array.from({ length: 200 }, (_, t) => frame(scene, t, 0)).some(reaches)]).toEqual([scene, false])
  for (let computer = 0; computer < COMPUTERS; computer++) for (const scene of ['think', 'command', 'stuck', 'nap'] as const) expect([scene, computer, Array.from({ length: 200 }, (_, t) => frame(scene, t, computer)).some(reaches)]).toEqual([scene, computer, false])

  // With nothing else ticked he only stands there.
  const wants = { 'idle/*': false, ...Object.fromEntries(THROUGH_IT.map(id => [`idle/${id}`, true])) }
  const live = start({ pile: 3 }, { ...ALL, ...wants })
  play(live, 2700, () => expect(live.idle).toBe(undefined))
  // One that he is at goes on, and only then does the first page come.
  const walks = start({}, { ...ALL, ...wants })
  play(walks, 240)
  expect(walks.idle !== undefined).toBe(true)
  hear(walks, at({ pile: 1 }))
  play(walks, 600, parts => expect(walks.idle === undefined || highOf(parts) === 0 || walks.trials.pile.high === 0).toBe(true))
  expect(highOf(play(walks, 1200))).toBe(2.5)
})

test('where his clock stands on his left as he sleeps, the pile makes room for it', () => {
  const clock = { how: 'slump', isAtDesk: true, from: 0, until: 9_000_000 }
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = start({ act: 'reply', task: 'reply', computer, pile: 9 })
    hear(live, at({ act: 'spent', computer, pile: 9, spent: clock }))
    const isLeft = computerAt(computer).bed(false).clock < 0
    play(live, 600, () => {
      const { clock, trying } = betweenOf(live)
      if (isLeft && clock !== undefined) expect([computer, trying?.pile]).toEqual([computer, undefined])
    })
    expect([computer, live.scene, betweenOf(live).clock !== undefined, betweenOf(live).trying?.pile === undefined]).toEqual([computer, 'nap', true, isLeft])
  }
})

test('at the bar it is out of the way, and with less motion it is simply there', () => {
  const live = start({ pile: 8 })
  hear(live, at({ act: 'spent', pile: 8, spent: { how: 'bar', isAtDesk: false, from: 0 } }))
  play(live, 120)
  expect([live.scene, betweenOf(live).trying?.pile]).toEqual(['bar', undefined])
  hear(live, at({ pile: 8 }))
  play(live, 300)
  expect([live.scene, betweenOf(live).trying?.pile?.high]).toEqual(['idle', 16])

  const still = start({ act: 'code', task: 'code' })
  play(still, 6, undefined, true)
  hear(still, at({ act: 'code', task: 'code', pile: 5 }))
  const first = play(still, 1, undefined, true)
  expect([highOf(first), JSON.stringify(atSide(play(still, 300, undefined, true))) === JSON.stringify(atSide(first))]).toEqual([10.5, true])
})

// ---- Your page ----

test('what you write while he works comes up at his side, he nods, and it goes down again', () => {
  const written = from(AT_FIRST, { is: 'comesUp' }, { is: 'page' }, { is: 'page' })
  expect([doingOf(written).written, doingOf(from(AT_FIRST, { is: 'page' })).written]).toEqual([2, undefined])

  for (const act of ['command', 'think', 'ponder'] as const) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      const live = start({ act, computer })
      play(live, 60)
      hear(live, at({ act, computer, written: 1 }))
      const highs: number[] = []
      let [looks, shut] = [0, 0]
      play(live, 90, parts => {
        expect(isInside(parts)).toBe(true)
        highs.push(highOf(parts))
        const { minds } = betweenOf(live).trying ?? {}
        looks += minds?.ex === -3 ? 1 : 0
        shut += minds?.look === 'shut' ? 1 : 0
      })
      // It is there for a second and a half, slides both ways, and all of his work goes on.
      const there = highs.filter(high => high > 0).length
      expect([act, computer, Math.max(...highs) >= 14, there > 38 && there <= 45, Math.max(...highs.map((high, i) => Math.abs(high - (highs[i - 1] ?? 0)))) < 7, looks > 30, shut > 3 && shut < 8, highs.at(-1)]).toEqual([act, computer, true, true, true, true, true, 0])
      expect(live.scene).toBe(act)
    }
  }
})

test('if the pile is there it lies down on that, and on a full one there is no room for it', () => {
  for (const pile of [1, 5, PAGES - 1, PAGES]) {
    const live = start({ act: 'reply', task: 'reply', pile })
    play(live, 30)
    hear(live, at({ act: 'reply', task: 'reply', pile, written: 1 }))
    let most = 0
    const after = highOf(play(live, 90, parts => (most = Math.max(most, highOf(parts)))))
    expect([pile, most >= pile * 2 + 13, after]).toEqual([pile, true, Math.min(PAGES, pile + 1) * 2 + 0.5])
    // The next page of the conversation is that one, so nothing more comes down for it.
    hear(live, at({ act: 'reply', task: 'reply', pile: Math.min(PAGES, pile + 1), written: 1 }))
    expect([pile, highOf(play(live, 90))]).toEqual([pile, after])
  }
})

test('he has one page at a time, and one that he can’t get to for too long never comes', () => {
  const live = start({ act: 'reply', task: 'reply' })
  play(live, 30)
  const pages = (frames: number): number => {
    let [many, was] = [0, false]
    play(live, frames, () => {
      const is = live.trials.minds !== undefined
      if (is && !was) many += 1
      was = is
    })
    return many
  }
  // Three at once are one wave of the hand, and one that comes meanwhile is the next.
  hear(live, at({ act: 'reply', task: 'reply', written: 3 }))
  expect(pages(120)).toBe(1)
  hear(live, at({ act: 'reply', task: 'reply', written: 4 }))
  play(live, 10)
  hear(live, at({ act: 'reply', task: 'reply', written: 5 }))
  expect(pages(120)).toBe(2)
  // He is off to his desk only once he has nodded.
  const stands = start({ act: 'ponder' })
  play(stands, 30)
  hear(stands, at({ act: 'command', written: 1 }))
  play(stands, 45, () => expect(stands.trials.minds === undefined || stands.swap === undefined).toBe(true))
  expect(play(stands, 60).length > 0 && stands.scene).toBe('command')
  // He is busy with the conversation for much longer than that.
  const presses = start({ act: 'compact' })
  hear(presses, at({ act: 'compact', written: 1 }))
  play(presses, 100)
  hear(presses, at({ act: 'think', written: 1 }))
  play(presses, 200, () => expect(presses.trials.minds).toBe(undefined))
})

test('with less motion your page is only there for a while, and he holds still', () => {
  const live = start({ act: 'reply', task: 'reply' })
  hear(live, at({ act: 'reply', task: 'reply', written: 1 }))
  const all: string[] = []
  play(live, 120, parts => all.push(JSON.stringify(atSide(parts))), true)
  const there = all.filter(one => one !== '[]').length
  expect([new Set(all).size, there >= 58 && there <= 62, stillOf(live).trying]).toEqual([2, true, undefined])
})

// ---- A command that failed ----

/** How wide the red lines on his screen are, from the top one down. */
const redsOf = (parts: readonly Part[]): number[] => parts.filter(([x, , , h, color]) => color === RED && x > 48 && h === 4).map(([, , w]) => w)

test('a command that failed leaves a red line, and he winces, but no more than once a minute', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = start({ act: 'command', computer })
    play(live, 100)
    let mishaps = 0
    /** It fails, he thinks, and the next begins: how often the red line jumped, how wide it got, and whether he winced. */
    const fails = (): { jumps: number; wide: number; winces: boolean } => {
      hear(live, at({ act: 'think', computer, mishaps: (mishaps += 1) }))
      let [jumps, wide, winces, before] = [0, 0, false, redsOf(drawn(live)).at(-1) ?? 0]
      play(live, 60, parts => {
        const now = redsOf(parts).at(-1) ?? 0
        if (now - before > 7) jumps += 1
        if (betweenOf(live).trying?.minds?.look === 'shut') winces = true
        ;[before, wide] = [now, Math.max(wide, now)]
        expect(isInside(parts)).toBe(true)
      })
      return { jumps, wide, winces }
    }
    const next = (frames: number): void => {
      hear(live, at({ act: 'command', computer, mishaps }))
      play(live, frames)
    }
    const { wide } = fails()
    expect([computer, wide >= 32, live.trials.calm < 60]).toEqual([computer, true, true])
    // It stays until the next has begun, and goes up with the others.
    next(120)
    expect([computer, redsOf(drawn(live)).length]).toEqual([computer, 1])
    expect([computer, fails()]).toEqual([computer, { jumps: 0, wide, winces: false }])
    expect([computer, redsOf(drawn(live)).length >= 1]).toEqual([computer, true])
    next(900)
    expect([computer, redsOf(drawn(live)).length]).toEqual([computer, 0])
    next(900)
    expect([computer, fails().winces]).toEqual([computer, true])
  }
})

test('one that was too quick to be shown is red as well, and with less motion there is only the red line', () => {
  const live = start({ act: 'read', task: 'read' })
  play(live, 60)
  hear(live, at({ act: 'think', mishaps: 1 }))
  let winces = false
  play(live, 60, () => (winces ||= betweenOf(live).trying?.minds !== undefined))
  expect([live.shown?.act, redsOf(drawn(live)).length, winces]).toEqual(['command', 1, true])

  const still = start({ act: 'command' })
  play(still, 60, undefined, true)
  hear(still, at({ act: 'think', mishaps: 1 }))
  play(still, 90, () => expect(stillOf(still).trying).toBe(undefined), true)
  expect(still.shown?.red !== undefined).toBe(true)
  // As it is drawn then: the last line there is.
  expect(redsOf(frame('think', 18, 0, { act: 'command', t: 18, red: STILL_RED })).length).toBe(1)
  hear(still, at({ act: 'command', mishaps: 1 }))
  play(still, 30, undefined, true)
  expect([still.scene, still.shown?.red]).toEqual(['command', undefined])
})

// ---- Signed out ----

const failed = (why: 'noEntry' | 'other'): News[] => [{ is: 'asked', by: 'person', over: [], isOngoing: false, isMeanwhile: false }, { is: 'begins', at: 1000 }, { is: 'asks' }, { is: 'failed', why }, { is: 'answered' }, { is: 'ends', how: 'error' }, { is: 'endedAt', at: 2000 }]
/** The padlock's body: gold while it is shut, and green once it is open. */
const isShut = (parts: readonly Part[]): boolean => parts.some(([, , w, h, color]) => w === 16 && h === 12 && color === GOLD)
const isOpen = (parts: readonly Part[]): boolean => parts.some(([, , w, h, color]) => w === 16 && h === 12 && color === MINT)

test('if he isn’t let in he sits down in front of a padlock, until something gets through', () => {
  const out = from(AT_FIRST, ...failed('noEntry'))
  expect([doingOf(out).act, doingOf(out).isLocked]).toEqual(['lost', true])
  expect([doingOf(from(AT_FIRST, ...failed('other'))).act, doingOf(from(AT_FIRST, ...failed('other'))).isLocked]).toEqual(['idle', undefined])
  // The next message says nothing yet, but whatever comes back does.
  const [asked, begins, asks] = failed('other') as [News, News, News]
  const again = from(out, asked, begins, asks)
  expect([doingOf(again).act, doingOf(again).isLocked, doingOf(from(again, { is: 'thinks' })).isLocked]).toEqual(['think', true, true])
  expect(doingOf(from(again, { is: 'through' }, { is: 'thinks' })).isLocked).toBe(undefined)
  // A sign of life may only be the next failure, which is told a moment later.
  const maybe = from(again, { is: 'maybeThrough' })
  expect([doingOf(maybe).isLocked, Object.keys(maybe.line.waits).length]).toEqual([true, 1])
  expect(doingOf(from(AT_FIRST, { is: 'reloaded', last: doingOf(out) })).isLocked).toBe(true)
})

test('the padlock comes down over his screen, he tries it, shrugs, and sits still until he gets up', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = start({ act: 'think', computer })
    play(live, 30)
    hear(live, at({ act: 'lost', computer, isLocked: true }))
    const seen: string[] = []
    let shrugs = 0
    play(live, 180, parts => {
      expect(isInside(parts)).toBe(true)
      if (isShut(parts)) seen.push(JSON.stringify(parts))
      const { shown } = live
      shrugs = Math.max(shrugs, shown?.act === 'lock' ? atLock(shown.t).arms : 0)
    })
    expect([computer, new Set(seen).size > 4, shrugs]).toEqual([computer, true, 4])
    // For the rest of the half minute nothing moves, and then he gets up and it is gone.
    const still = JSON.stringify(drawn(live))
    play(live, 600, parts => expect([isTryingOn(live), JSON.stringify(parts) === still]).toEqual([false, true]))
    play(live, 150)
    expect([computer, live.scene, live.shown]).toEqual([computer, 'idle', undefined])
  }
})

test('when it works again it springs open and he is glad, and only then does he go on', () => {
  for (const next of ['reply', 'think'] as const) {
    const live = start({ act: 'lost', isLocked: true })
    play(live, 60, parts => expect(isShut(parts)).toBe(true))
    // Still signed out: he tries it once more.
    hear(live, at({ act: 'think', isLocked: true }))
    play(live, 60, parts => expect(isShut(parts)).toBe(true))
    hear(live, at({ act: 'lost', isLocked: true }))
    play(live, 30)
    expect(live.shown !== undefined && live.shown.t < 25).toBe(true)
    hear(live, at({ act: 'think', isLocked: true }))
    play(live, 60)
    hear(live, at({ act: next }))
    let [open, smiles] = [0, 0]
    play(live, 90, parts => {
      if (!isOpen(parts)) return
      open += 1
      if (atLock(live.shown?.t ?? 0).look === 'happy') smiles += 1
    })
    expect([next, open >= 24 && open < 34, smiles > 15, live.shown?.act, live.scene]).toEqual([next, true, true, next === 'reply' ? 'reply' : 'command', next])
  }
  // On his feet there is nothing to open, and it holds nobody up.
  const live = start({ act: 'lost', isLocked: true })
  live.since = 299
  play(live, 90)
  hear(live, at({ act: 'ponder', isLocked: true, computer: 1 }))
  play(live, 60)
  hear(live, at({ act: 'command', computer: 1 }))
  play(live, 60, parts => expect(isOpen(parts) || isShut(parts)).toBe(false))
  expect(live.scene).toBe('command')
})

test('with less motion, and drawn anew, the padlock is only there', () => {
  const again = start({ act: 'lost', isLocked: true })
  play(again, 60, () => expect(isTryingOn(again)).toBe(false))
  expect([isShut(drawn(again)), again.shown?.t]).toEqual([true, stillPage('lock')])
  const still = start({ act: 'think' })
  hear(still, at({ act: 'lost', isLocked: true }))
  play(still, 60, undefined, true)
  expect([still.scene, still.shown?.act]).toEqual(['lost', 'lock'])
  hear(still, at({ act: 'reply' }))
  play(still, 60, undefined, true)
  expect(still.shown?.act).toBe('reply')
})

// ---- A plan ----

/** The blue of the plan, and how much of the house is there. */
const isBlue = (parts: readonly Part[]): boolean => parts.some(([, , , , color]) => color === '#2a5b93')
const houseOf = (parts: readonly Part[]): number => parts.filter(([, , , , color]) => color === '#e4edf6').reduce((sum, [, , w, h]) => sum + w * h, 0)

test('while Claude plans there is a blueprint on his screen, and a house is drawn on it line by line', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = start({ act: 'read', task: 'read', computer })
    play(live, 60, parts => expect(isBlue(parts)).toBe(false))
    hear(live, at({ act: 'read', task: 'read', computer, isPlanning: true }))
    let [before, jumps] = [0, 0]
    const see = (parts: Part[]): void => {
      const now = houseOf(parts)
      if (now < before || now - before > 5) jumps += 1
      before = now
    }
    play(live, 30)
    // It goes on through reading, thinking and writing it down, wherever it had got to.
    for (const act of ['read', 'think', 'code', 'think'] as const) {
      hear(live, at({ act, task: act === 'think' ? 'read' : act, computer, isPlanning: true }))
      play(live, 200, see)
      expect([computer, act, live.scene, isBlue(drawn(live)), jumps]).toEqual([computer, act, act, true, 0])
    }
    expect(before > 60).toBe(true)
    // A command has a terminal as always, and after it he is back at the same plan.
    const { plan } = live.trials
    hear(live, at({ act: 'command', computer, isPlanning: true }))
    play(live, 60)
    expect(isBlue(drawn(live))).toBe(false)
    hear(live, at({ act: 'think', computer, isPlanning: true }))
    play(live, 60)
    expect([isBlue(drawn(live)), live.trials.plan - plan < 30]).toEqual([true, true])
    // Then it is built, and the next plan begins with an empty sheet.
    hear(live, at({ act: 'think', computer }))
    play(live, 30)
    expect([isBlue(drawn(live)), live.shown?.act, live.trials.plan]).toEqual([false, 'command', 0])
  }
})

test('an empty sheet comes down over a house that has stood there for a while, and nothing of it ever jumps', () => {
  let last: string[][] | undefined
  const inks = (t: number): string[][] => {
    const rows = Array.from({ length: 26 }, () => Array.from({ length: 32 }, () => ''))
    for (const [x, y, w, h, color] of drawnBy(() => blueprint(0, 0, 32, 26, t))) for (let j = Math.max(0, y); j < Math.min(26, y + h); j++) rows[j]?.fill(color, Math.max(0, x), Math.max(0, x + w))
    return rows
  }
  for (let t = 0; t < 1000; t++) {
    const now = inks(t)
    const changed = now.flat().filter((color, i) => color !== last?.flat()[i]).length
    if (last !== undefined) expect([t, changed <= 40]).toEqual([t, true])
    last = now
  }
  expect(isBlue(frame('think', 0, 0, { act: 'plan', t: stillPage('plan') }))).toBe(true)
})

// ---- Two at once ----

test('he winces first and then nods, and never both at once', () => {
  const live = start({ act: 'command', pile: 6 })
  play(live, 60)
  hear(live, at({ act: 'think', pile: 6, mishaps: 1, written: 1 }))
  const order: string[] = []
  play(live, 150, parts => {
    const { minds } = live.trials
    if (minds !== undefined && order.at(-1) !== minds.what) order.push(minds.what)
    expect(isInside(parts)).toBe(true)
  })
  expect([order, highOf(drawn(live)), redsOf(drawn(live)).length]).toEqual([['mishap', 'page'], 14.5, 1])
})

// ---- Together with everything else there may be ----

test('he has eyes for one thing at a time: the note on his forehead, the phone, a command that failed, your page or the padlock', () => {
  /** What he is at in each frame. */
  const all = (live: Live): string[] => {
    const { note, phone, trying } = betweenOf(live)
    const isReading = note?.t !== undefined && note.isFree && note.t >= 3
    return [isReading && 'note', phone !== undefined && 'phone', trying?.page !== undefined ? 'page' : trying?.minds !== undefined && 'wince', live.shown?.act === 'lock' && isLockMoving(live.shown.t) && 'padlock'].filter(one => one !== false)
  }
  const orderOf = (live: Live, frames: number): string[] => {
    const order: string[] = []
    play(live, frames, parts => {
      const now = all(live)
      expect([now.length <= 1, isInside(parts)]).toEqual([true, true])
      if (now[0] !== undefined && order.at(-1) !== now[0]) order.push(now[0])
    })
    return order
  }
  for (let computer = 0; computer < COMPUTERS; computer++) {
    // However long he takes over the note, he still sees what you wrote meanwhile.
    const works = start({ act: 'command', computer, note: true })
    play(works, 60)
    hear(works, at({ act: 'think', computer, note: true, calls: 1, mishaps: 1, written: 1 }))
    expect([computer, orderOf(works, 360).toSorted()]).toEqual([computer, ['note', 'page', 'wince']])

    // The phone first, and then what you wrote here.
    const stands = start({ computer, pile: 4 })
    play(stands, 30)
    hear(stands, at({ act: 'ponder', computer, pile: 4, pings: 1 }))
    play(stands, 9)
    hear(stands, at({ act: 'ponder', computer, pile: 4, pings: 1, written: 1 }))
    expect([computer, orderOf(stands, 200), highOf(drawn(stands))]).toEqual([computer, ['phone', 'page'], 10.5])

    // He tries the padlock, and only then looks at the note, which flaps until he can.
    const waits = start({ act: 'think', computer, note: true })
    play(waits, 30)
    hear(waits, at({ act: 'lost', computer, note: true, isLocked: true }))
    play(waits, 60)
    hear(waits, at({ act: 'lost', computer, note: true, isLocked: true, calls: 1 }))
    expect([computer, orderOf(waits, 400)]).toEqual([computer, ['padlock', 'note']])
  }
})

test('the pile makes room for the phone, and for his mouse where he has that on his left', () => {
  const live = start({ pile: 12 })
  play(live, 30)
  hear(live, at({ act: 'ponder', pile: 12, pings: 1 }))
  let isSeen = false
  play(live, 40, () => {
    const { phone, trying } = betweenOf(live)
    // Gone by the time it buzzes.
    if (phone === undefined || phone.t < 4) return
    isSeen = true
    expect(trying?.pile).toBe(undefined)
  })
  expect([isSeen, highOf(play(live, 90))]).toEqual([true, 24.5])

  for (let computer = 0; computer < COMPUTERS; computer++) {
    for (const mouse of MOUSE.turns.keys()) {
      const works = start({ act: 'command', computer, pile: 12 })
      play(works, 30)
      hear(works, at({ act: 'mouse', task: 'mouse', computer, pile: 12, mouse }))
      play(works, 120)
      const has = betweenOf(works).trying?.pile !== undefined
      expect([computer, mouse, works.scene, has]).toEqual([computer, mouse, 'mouse', !isOnLeft(mouse, computer)])
      // Nothing of his reaches the pile while it is there.
      const reaches = Array.from({ length: 200 }, (_, t) => frame('mouse', t, computer, { act: 'mouse', t, way: mouse }, undefined, 0, undefined, false, { mouse: seatFor(mouse), beat: seatFor(mouse) === undefined ? t : -1 })).some(parts => parts.some(([x, y, , h]) => x < 12 && y + h > HEIGHT - 24))
      expect([computer, mouse, reaches]).toEqual([computer, mouse, isOnLeft(mouse, computer)])
    }
  }
})

test('with the mouse or the pointer in his hand he has no plan on his screen, or he would point at that', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    for (const mouse of MOUSE.turns.keys()) {
      const live = start({ act: 'read', task: 'read', computer, isPlanning: true })
      expect(isBlue(play(live, 60))).toBe(true)
      hear(live, at({ act: 'mouse', task: 'mouse', computer, mouse, isPlanning: true }))
      play(live, 90)
      expect([computer, mouse, live.shown?.act, live.shown?.way]).toEqual([computer, mouse, 'mouse', mouse])
      hear(live, at({ act: 'think', task: 'mouse', computer, mouse, isPlanning: true }))
      play(live, 90)
      expect([computer, mouse, live.scene, live.shown?.act]).toEqual([computer, mouse, 'think', seatFor(mouse) === undefined ? 'plan' : 'mouse'])
      // Back at his keyboard he goes on with the plan where he was.
      hear(live, at({ act: 'read', task: 'read', computer, mouse, isPlanning: true }))
      play(live, 90)
      expect([computer, mouse, live.scene, live.shown?.act]).toEqual([computer, mouse, 'read', 'plan'])
    }
  }
})

// ---- Whatever isn't ticked ----

test('without a tick he is drawn exactly as if there were nothing of it, whatever he is told', () => {
  const more: Partial<Doing> = { pile: PAGES, written: 3, mishaps: 3, isPlanning: true }
  for (const act of ['idle', 'think', 'command', 'compact', 'ponder'] as const) {
    const [plain, told] = [start({ act }, { 'idle/*': false }), start({ act, ...more }, { 'idle/*': false })]
    const frames: string[] = []
    play(plain, 200, parts => frames.push(JSON.stringify(parts)))
    play(told, 200, (parts, i) => expect([act, i, JSON.stringify(parts) === frames[i - 1]]).toEqual([act, i, true]))
  }
})

// ---- What he hears of it ----

const NEW = ['pile', 'written', 'mishaps', 'isLocked', 'isPlanning']

const settle = async (): Promise<void> => {
  for (let i = 0; i < 400; i++) await Promise.resolve()
}
/** A session with these ticked. `asked` is everything he looked at. */
const session = ($: Engine, on: On, ticked: Chosen) => {
  const seen: Doing[] = []
  const asked: string[] = []
  const now = { ticked, tokens: 0, most: 367_000 as number | undefined, mode: 'default', answer: {} as object, pieces: [] as object[], turns: 0 }
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.after', () => new Promise<never>(() => undefined))
  on('store.get', (_, e) => ({ value: e.key === 'choices' ? now.ticked : undefined, ...(e.isVersioned === true && { version: 1 }) }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as never)
  on('state.set', { key: 'crew' }, (_, e, next) => {
    seen.push(e.value as Doing)
    return next(e)
  })
  on('state.get', { plugin: 'engine', key: 'mode' }, () => {
    asked.push('mode')
    return { value: { value: now.mode, version: 1 } } as never
  })
  on('session.usage', (_, e) => {
    asked.push(`usage ${String((e as { breakdown?: string }).breakdown)}`)
    return { value: { startedAt: 0, context: { tokens: now.tokens, window: 1_000_000, breakdown: { rawMaxTokens: 400_000, autoCompactThreshold: now.most } }, rateLimits: [] } } as never
  })
  on('agent.list', () => ({ value: [] }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => now.answer as never)
  on('turn.step', async function* (_, e) {
    for (const piece of now.pieces) yield piece as never
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: null, usage: null } as const
  })
  on('classic.StopFailure', () => ({}))
  on('session.compact', () => ({ messages: [] }) as never)

  return {
    seen,
    asked,
    now,
    last: (): Doing | undefined => seen.at(-1),
    starts: async (): Promise<void> => {
      await $.session.start({ cwd: '/x', surface: 'desktop', source: 'startup' } as never)
      await settle()
    },
    begins: async (kind = 'composer'): Promise<void> => {
      await $.prompt.submit({ text: 'hi', origin: { kind } } as never)
      await $.turn.start({ text: '', turnId: `t${(now.turns += 1)}` })
      await settle()
    },
    asks: async (): Promise<void> => {
      for await (const _ of $.turn.step({ turnId: `t${now.turns}`, index: 0, model: 'm', messageCount: 1 } as never) as AsyncIterable<unknown>) void _
      await settle()
    },
    /** The response is over with this error. */
    fails: async (error: string): Promise<void> => {
      await $.classic.StopFailure({ error } as Parameters<typeof $.classic.StopFailure>[0])
      await $.turn.complete({ turnId: `t${now.turns}`, answer: '', durationMs: 1, reason: 'error', isAborted: false } as never)
      await settle()
    },
    /** Somebody has written something while he works. */
    writes: async (kind: string, more: object = {}): Promise<void> => {
      await $.prompt.submit({ text: 'and this', turnId: `t${now.turns}`, origin: { kind }, ...more } as never)
      await settle()
    },
    /** Claude runs something, which answers this. */
    runs: async (tool: string, answer: object, more: object = {}): Promise<unknown> => {
      now.answer = answer
      const done = await $.tool.call({ tool, ...more } as never)
      await settle()
      return done
    },
    ends: async (): Promise<void> => {
      await $.turn.complete({ turnId: `t${now.turns}`, answer: '', durationMs: 1, reason: 'answer', isAborted: false } as never)
      await settle()
    },
  }
}

test('how full the conversation is counts from when Claude Code compacts it, and is looked at before each request and after each answer', async ($, on) => {
  const { starts, begins, asks, ends, last, now, asked } = session($, on, only('pile'))
  await starts()
  await begins()
  await asks()
  expect([asked.length > 0, new Set(asked).size, last()?.pile]).toEqual([true, 1, undefined])
  now.tokens = 250_000
  await asks()
  expect(last()?.pile).toBe(3)
  now.tokens = 367_100
  await ends()
  expect(last()?.pile).toBe(PAGES)
  // Claude Code has put it off.
  now.most = 690_000
  await ends()
  expect(last()?.pile).toBe(undefined)
  // It never does it by itself, so there is only the end of the window.
  now.most = undefined
  await ends()
  expect(last()?.pile).toBe(10)
})

test('only what you write yourself while he works is a page of yours', async ($, on) => {
  const { starts, begins, writes, last } = session($, on, only('page'))
  await starts()
  await begins()
  for (const kind of ['task-notification', 'peer', 'scheduled-trigger', 'slack-ping', 'channel', 'unclassified']) await writes(kind)
  await writes('composer', { isMeta: true })
  expect(last()?.written).toBe(undefined)
  for (const [i, kind] of ['composer', 'sdk', 'bridge'].entries()) {
    await writes(kind)
    expect([kind, last()?.written]).toEqual([kind, i + 1])
  }
  // One that starts a response is none, and then one from a phone has that.
  await begins()
  await begins('bridge')
  expect([last()?.written, last()?.pings]).toEqual([3, 1])
})

test('only a command of his own that ran and failed is a mishap', async ($, on) => {
  const { starts, begins, runs, last } = session($, on, only('mishap'))
  await starts()
  await begins()
  const failed = (text: string): object => ({ result: `Error: ${text}`, text, isError: true })
  const [bad, stopped] = [failed('Exit code 1\nno'), failed('Exit code 137\n[Request interrupted by user for tool use]')]
  // A search that finds nothing, one that isn't allowed, one that you stopped, one of an agent, and a tool that is no command.
  await runs('Bash', { result: { stdout: '', returnCodeInterpretation: 'No matches found' }, text: '(Bash completed with no output)' })
  await runs('Bash', failed('The user doesn’t want to proceed with this tool use. Exit code 1'))
  await runs('Bash', stopped)
  await runs('Bash', { deny: 'Exit code 1' })
  await runs('Bash', bad, { agentId: 'a' })
  await runs('Grep', bad)
  await runs('Agent', bad)
  expect(last()?.mishaps).toBe(undefined)
  expect((await runs('Bash', bad)) as object).toEqual(bad)
  await runs('PowerShell', bad)
  expect(last()?.mishaps).toBe(2)
})

test('he is only told that he isn’t let in for a wrong key, being signed out, or a model that isn’t there', async ($, on) => {
  const { starts, begins, fails, last } = session($, on, only('lock'))
  await starts()
  for (const why of ['authentication_failed', 'oauth_org_not_allowed', 'account_on_hold', 'verification_required', 'cloud_credential_error', 'model_not_found', 'invalid_request', 'max_output_tokens', 'unknown']) {
    await begins()
    await fails(why)
    const isLocked = !['invalid_request', 'max_output_tokens', 'unknown'].includes(why)
    if (isLocked) expect([why, last()?.act, last()?.isLocked]).toEqual([why, 'lost', true])
    else expect([why, last()?.act === 'lost']).toEqual([why, false])
  }
})

test('whether Claude plans is looked at before each request, as that changes in the middle of a response', async ($, on) => {
  const { starts, begins, asks, last, now } = session($, on, only('plan'))
  await starts()
  await begins()
  for (const [mode, isPlanning] of [['default', undefined], ['plan', true], ['plan', true], ['acceptEdits', undefined]] as const) {
    now.mode = mode
    await asks()
    expect([mode, last()?.isPlanning]).toEqual([mode, isPlanning])
  }
})

test('what is ticked in another session counts here as soon as he can be seen, in the middle of an answer as well', async ($, on) => {
  const { starts, begins, asks, asked, now, last } = session($, on, {})
  await starts()
  await begins()
  const him = await $.ui.mount({ plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 100, isWorking: false, view: {} }, surface: 'desktop' })
  const chosen = async (): Promise<unknown> => ((await him.find({ type: 'Client' }))?.props.props as { chosen?: Chosen }).chosen
  /** He looks every two seconds by the computer's own clock. */
  const passes = async (): Promise<void> => {
    for (const from = performance.now(); performance.now() - from < 2100; );
    await him.advance(33)
    await settle()
    await him.advance(1)
  }
  await him.advance(1000)
  now.tokens = 330_000
  await asks()
  expect([asked, await chosen()]).toEqual([[], undefined])
  now.ticked = only('pile')
  await passes()
  await asks()
  expect([new Set(asked).size, last()?.pile, await chosen()]).toEqual([1, 9, only('pile')])
  // And the other way round.
  now.ticked = {}
  await passes()
  const many = asked.length
  await asks()
  expect([asked.length, await chosen()]).toEqual([many, undefined])
  await him.unmount()
})

test('with nothing of it ticked, nothing is looked at for it', async ($, on) => {
  const { starts, begins, asks, ends, writes, runs, fails, asked, seen, now } = session($, on, {})
  now.tokens = 399_000
  await starts()
  await begins()
  await asks()
  await ends()
  await writes('composer')
  await runs('Bash', { result: 'Error: Exit code 1', isError: true, text: 'Exit code 1' })
  await fails('authentication_failed')
  expect([asked, seen.length > 0, seen.some(one => NEW.some(key => key in one)), seen.at(-1)?.act]).toEqual([[], true, false, 'pause'])
})
