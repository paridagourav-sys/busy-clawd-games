import type { On } from 'claude-code'
import { expect } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing, Look } from '../types'
import { CAPS, isCap } from './caps'
import { BLOCKS, cells } from './cells'
import type { Run, Style } from './cells'
import { isGreeting, press } from './clicks'
import { IDLES } from './idles'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, idleOf, isAtNote, move, seatOf, stillOf, stillTimeOf, tick, timeOf, wake } from './motion'
import type { Live } from './motion'
import { NOTE_LASTS, TAKES_IT, YELLOW } from './note'
import type { Note } from './note'
import { test } from './patient'
import { CLAY, GOLD, HAND, INK, paint, PALE } from './pixels'
import { deliver } from './post'
import { COMPUTERS, frame, HEIGHT, HELPER_WIDTH, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Between, Part, Scene } from './scenes'
import { everyoneFrom, WARDROBE } from './wardrobe'

// A loop or a reminder waits: a yellow note on his forehead, which he takes off and reads when it goes off. In a terminal he holds it in his hand.

const at = (now: Partial<Doing> = {}): Doing => ({ act: 'idle', task: 'reply', computer: 2, helpers: [], born: 0, ...now })
const NOTE: Partial<Doing> = { note: true }
const RINGS: Partial<Doing> = { ...NOTE, calls: 1 }
const WORN: Note = { on: 1, flaps: 0, isFree: false, into: 1, stays: true }
/** Nothing else is as gold and just as wide, but for a word on his screen, which is only two high. Nothing else has its writing. */
const noteIn = (parts: readonly Part[]): Part | undefined => parts.find(([, , w, h, color]) => color === GOLD && w === 8 && h > 2)
const writing = (parts: readonly Part[]): number => parts.filter(([, , , , color]) => color === '#94701c').length
const handsIn = (parts: readonly Part[]): number => parts.filter(([, , , , color]) => color === HAND).length
const drawn = (live: Live, isStill = false): Part[] =>
  frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
/** Plays so many frames, and shows each as it is drawn for real. */
const play = (live: Live, frames: number, see?: (parts: Part[], i: number) => void, isStill = false): Part[] => {
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, false)
    deliver(live, 0, isStill)
    move(live, 0, isStill)
    if (see !== undefined) see(drawn(live, isStill), i)
  }
  return drawn(live, isStill)
}
const isAtDesk = ({ scene }: Live): boolean => seatOf(scene, 0) !== -1

test('it is on his forehead whatever he does, and never past the edges', () => {
  const all: [string, Parameters<typeof frame>][] = []
  for (let computer = 0; computer < COMPUTERS; computer++) {
    for (const scene of ['think', 'pause', 'command', 'reply', 'code', 'read', 'web', 'team', 'stuck'] as const) all.push([`${scene} ${computer}`, [scene, 20, computer, { act: 'code', t: 45 }]])
    all.push([`nap ${computer}`, ['nap', 62, computer, { act: 'zeds', t: 300 }]])
  }
  for (const scene of ['idle', 'ponder', 'done', 'sleep', 'spent', 'flop', 'bar', 'compact'] satisfies Scene[]) all.push([scene, [scene, 62, 0]])
  all.forEach(([name, [scene, t, computer, shown]]) => {
    const parts = frame(scene, t, computer, shown, undefined, 0, undefined, false, { note: WORN, cap: 0 })
    const [x = -1, y = -1, , h] = noteIn(parts) ?? []
    expect([name, h, x >= 0 && x + 8 <= WIDTH && y >= 0 && y + 8 <= HEIGHT]).toEqual([name, 8, true])
    expect([name, writing(parts)]).toEqual([name, 2])
  })
  // He keeps it on through all he does to pass the time, but for when he has his back to us.
  const away = IDLES.map(({ name, lasts }, which) => {
    const gone = Array.from({ length: lasts }, (_, t) => frame('idle', 0, 0, undefined, undefined, 0, { which, t }, false, { note: WORN })).filter(parts => !parts.some(([, , , , color]) => color === GOLD))
    return gone.length > 0 ? name : ''
  })
  expect(away.filter(Boolean)).toEqual(['Turns round'])
})

test('it can be read with anything on his head or his face, and stays between his eyes', () => {
  for (const slot of ['hat', 'clothes', 'accessory'] as const) {
    for (const thing of Object.keys(WARDROBE[slot])) {
      const outfit: Look = { [slot]: thing }
      const parts = frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { note: WORN, outfit })
      const own = parts.findLastIndex(([, , w, h, color]) => color === GOLD && w === 8 && h === 8)
      const [x = 0, y = 0] = parts[own] ?? []
      // Nothing comes in front of it but its own two lines, and an eye at its side.
      const over = parts.slice(own + 1).filter(([a, b, w, h, color]) => color !== '#94701c' && a < x + 8 && a + w > x && b < y + 8 && b + h > y)
      expect([thing, own >= 0, over]).toEqual([thing, true, []])
    }
  }
})

test('while it waits it is as still as he is, and costs nothing', () => {
  const count = (doing: Doing): number => {
    const live = begin(doing)
    live.untilIdle = Number.POSITIVE_INFINITY
    let [last, changes] = ['', 0]
    play(live, 2700, parts => {
      const now = JSON.stringify(parts)
      if (now !== last) changes += 1
      last = now
    })
    return changes
  }
  expect([count(at()), count(at(NOTE))]).toEqual([1, 1])
})

test('it grows as it comes and goes, and never just appears', () => {
  for (const act of ['idle', 'reply'] as const) {
    const live = begin(at({ act }))
    play(live, 60, parts => expect(noteIn(parts)).toBe(undefined))
    hear(live, at({ act, ...NOTE }))
    const heights: number[] = []
    const see = (parts: Part[]): void => void heights.push(noteIn(parts)?.[3] ?? 0)
    play(live, 30, see)
    expect([heights.at(-1), heights.every((high, i) => high - (heights[i - 1] ?? 0) <= 3)]).toEqual([8, true])
    // It was called off.
    hear(live, at({ act }))
    heights.length = 0
    play(live, 30, see)
    expect([heights.at(-1), heights.every((high, i) => (heights[i - 1] ?? 8) - high <= 3), live.note]).toEqual([0, true, undefined])
  }
})

/** Goes off, and Claude takes it in. */
const goesOff = (live: Live, more: Partial<Doing> = {}): void => {
  hear(live, { ...live.doing, ...RINGS, ...more })
  hear(live, { ...live.doing, ...more, act: 'think' })
}

test('when it goes off it flaps, he takes it off, reads it and sticks it back on, and only then sits down', () => {
  for (const isAsleep of [false, true]) {
    const live = begin(at(NOTE))
    if (isAsleep) Object.assign(live, { scene: 'sleep', wanted: 'sleep', aloft: 6, since: 100 })
    play(live, 30)
    const [, high = 0] = noteIn(drawn(live)) ?? []
    goesOff(live)
    let [frames, flaps, held, last] = [0, 0, 0, high]
    play(live, 150, parts => {
      if (isAtDesk(live) || live.swap !== undefined) return
      frames += 1
      const [, y = 0, , h = 0] = noteIn(parts) ?? []
      if (y === high && h < 8) flaps += 1
      if (handsIn(parts) === 2) held += 1
      // It is always there, and goes where it goes without a jump.
      expect([noteIn(parts) !== undefined, Math.abs(y - last) <= 3.5]).toEqual([true, true])
      last = y
    })
    expect([flaps > 6, held > 30, live.scene, live.note?.t]).toEqual([true, true, 'think', undefined])
    expect([Math.abs(frames - NOTE_LASTS * FRAMES_PER_TICK) <= 4, noteIn(drawn(live))?.[3]]).toEqual([true, 8])
  }
})

test('at any of his computers he does the same sitting there, with his hands off the keys, and thinks after that', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const live = begin(at({ ...NOTE, act: 'team', computer }))
    play(live, 60)
    const [, high = 0] = noteIn(drawn(live)) ?? []
    goesOff(live)
    let [held, low, hasThought] = [0, 0, false]
    play(live, 120, parts => {
      const [, y = 0] = noteIn(parts) ?? []
      if (y > high + 9) held += 1
      low = Math.max(low, y)
      hasThought = live.aloft > 0
      // One thing after the other.
      if (y > high + 4) expect([hasThought, live.swap]).toEqual([false, undefined])
    })
    expect([computer, held > 25, low + 8 <= HEIGHT, live.scene, hasThought, live.computer]).toEqual([computer, true, true, 'think', true, computer])
  }
})

test('he is never late for his work because of it, whenever that comes up', () => {
  /** Frames from when there is work until he is at it. */
  const until = (from: Partial<Doing>, after: number, hasNote: boolean): number => {
    const live = begin(at({ ...from, ...(hasNote && NOTE) }))
    play(live, 60)
    if (hasNote) goesOff(live)
    else hear(live, { ...live.doing, act: 'think' })
    play(live, after)
    hear(live, { ...live.doing, act: 'command', task: 'command' })
    let frames = 0
    play(live, 120, () => {
      if (live.scene !== 'command') return void (frames += 1)
      // By then it is on his forehead again, or it only still flaps there.
      expect((live.note?.t ?? 0) < TAKES_IT).toBe(true)
    })
    expect([live.scene, live.note?.t]).toEqual(['command', undefined])
    return frames
  }
  for (const from of [{}, { act: 'team' }] as const) {
    for (let after = 1; after < NOTE_LASTS * FRAMES_PER_TICK - 4; after += 4) {
      // Up to ten are what it takes him to get down out of sight, or to lift his hands. Without a note it can be a good deal more, if he is on his way to his desk to think.
      expect([after, until(from, after, true) <= Math.max(10, until(from, after, false))]).toEqual([after, true])
    }
  }
})

test('if nothing waits any more he puts it away once he has read it', () => {
  for (const act of ['idle', 'team'] as const) {
    const live = begin(at({ ...NOTE, act }))
    play(live, 60)
    hear(live, at({ act, calls: 1 }))
    hear(live, at({ act: 'think', calls: 1 }))
    const tops: number[] = []
    play(live, 120, parts => void tops.push(noteIn(parts)?.[1] ?? HEIGHT))
    // It only ever goes down, and never comes back.
    expect([act, tops.every((y, i) => y >= (tops[i - 1] ?? 0)), tops.at(-1), live.note, live.scene]).toEqual([act, true, HEIGHT, undefined, 'think'])
  }
})

test('with his hands full he lets it flap for a moment, and out of usage it does not wake him', () => {
  const spent = { how: 'slump', isAtDesk: true, from: 0 }
  for (const now of [{ act: 'command', task: 'command' }, { act: 'spent', spent }, { act: 'compact' }] as const) {
    const live = begin(at({ ...NOTE, ...now }))
    play(live, 60)
    const { scene } = live
    hear(live, at({ ...RINGS, ...now }))
    let [flaps, lastly] = [0, 0]
    play(live, 150, (parts, i) => {
      expect([live.scene, isAtNote(live)]).toEqual([scene, false])
      if ((noteIn(parts)?.[3] ?? 0) >= 8) return
      flaps += 1
      lastly = i
    })
    expect([now.act, flaps > 10, lastly <= 80, live.note?.t]).toEqual([now.act, true, true, undefined])
  }
})

test('it does not go off again for one from before he was drawn, or without a note', () => {
  const live = begin(at({ ...NOTE, calls: 7 }))
  hear(live, at({ ...NOTE, calls: 7, task: null }))
  play(live, 60, () => expect(live.note?.t).toBe(undefined))
  const none = begin(at())
  hear(none, at({ calls: 1, act: 'think' }))
  play(none, 60, parts => expect(noteIn(parts)).toBe(undefined))
})

test('while he is at it a click and a letter wait', () => {
  const live = begin(at({ ...NOTE, act: 'team' }))
  play(live, 60)
  goesOff(live)
  play(live, 40)
  const parts = drawn(live)
  // Right in the middle of him.
  press(live, 0, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: 36 / PER_COLUMN, y: 26 / PER_ROW } } as Parameters<typeof press>[2], () => parts)
  expect([isAtNote(live), isGreeting(live)]).toEqual([true, false])
  hear(live, { ...live.doing, mail: [{ id: 1, way: 'in' }] })
  let begins = 0
  play(live, 90, (_, i) => {
    if (live.show !== undefined && begins === 0) begins = i
    if (isAtNote(live)) expect(live.show).toBe(undefined)
  })
  expect(begins > 0).toBe(true)
})

test('with less motion it is simply there, or not', () => {
  const live = begin(at())
  play(live, 30, undefined, true)
  hear(live, at(NOTE))
  play(live, 60, parts => expect(noteIn(parts)?.[3]).toBe(8), true)
  hear(live, at({ ...RINGS, act: 'think' }))
  play(live, 60, parts => expect(noteIn(parts)?.[3]).toBe(8), true)
  expect(live.scene).toBe('think')
  hear(live, at({ calls: 2 }))
  play(live, 3, undefined, true)
  play(live, 30, parts => expect(noteIn(parts)).toBe(undefined), true)
})

// ---- In a terminal ----

type Dot = readonly [x: number, y: number, color: string]
/** Every dot there is, half a character wide, read back from the characters. */
const dotsOf = (rows: readonly (readonly Run[])[], deep: number): Dot[] =>
  rows.flatMap((runs, row) => {
    let column = 0
    return runs.flatMap(({ text, color, backgroundColor }) =>
      [...text].flatMap(one => {
        const mask = Math.max(0, BLOCKS.indexOf(one))
        const its = Array.from({ length: deep * 2 }, (_, k): Dot => [column * 2 + (k % 2), row * deep + Math.floor(k / 2), (((mask >> ((Math.floor(k / 2) * 8) / deep + (k % 2))) & 1) === 1 ? color : backgroundColor) ?? ''])
        column += 1
        return its.filter(([, , ink]) => ink !== '')
      }),
    )
  })
const coarsely = (style: Style, draw: () => Part[], room = 0): Dot[] => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  try {
    return dotsOf(cells(draw(), room, style), style === 'quarters' ? 2 : 4)
  } finally {
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
  }
}
const isYellow = ([, , color]: Dot): boolean => color === YELLOW
/** The left, top, right and bottom of some dots. */
const boxOf = (dots: readonly Dot[]): readonly [number, number, number, number] => [Math.min(...dots.map(([x]) => x)), Math.min(...dots.map(([, y]) => y)), Math.max(...dots.map(([x]) => x)), Math.max(...dots.map(([, y]) => y))]
const shapeOf = (dots: readonly Dot[]): string => {
  const [left, top] = boxOf(dots)
  return JSON.stringify(dots.map(([x, y]) => [y - top, x - left]).sort())
}
const HATS = [undefined, ...Object.keys(CAPS)]
const SITTING = ['think', 'pause', 'lost', 'command', 'reply', 'code', 'read', 'web', 'team'] as const
/** Wherever he has it in his hand for long. */
const HOLDS: readonly (readonly [Scene, number])[] = [...(['idle', 'ponder', 'done'] as const).map(scene => [scene, 0] as const), ...SITTING.flatMap(scene => Array.from({ length: COMPUTERS }, (_, computer) => [scene, computer] as const))]
/** Six dots by four rows, less a line of three and the end of his arm. */
const WHOLE = { quarters: 20, blocks: 40 } as const
const seenThere = (style: 'quarters' | 'blocks', scene: Scene, t: number, computer: number, hat: string | undefined, note: Note = WORN): Dot[] =>
  coarsely(style, () => frame(scene, t, computer, { act: 'code', t }, undefined, 0, undefined, false, { note, cheer: -1, outfit: { ...(hat !== undefined && { hat }) } }))

test('in a terminal he holds it in his left hand wherever he is: always the same sheet, clear of him, his hat and his thought', () => {
  for (const style of ['quarters', 'blocks'] as const) {
    for (const hat of HATS) {
      const shapes = new Set<string>()
      for (const [scene, computer] of HOLDS) {
        for (const t of [0, 7, 20, 33, 50]) {
          const dots = seenThere(style, scene, t, computer, hat)
          const its = dots.filter(isYellow)
          const [left, top, right, low] = boxOf(its)
          shapes.add(shapeOf(its))
          expect([style, hat, scene, computer, its.length]).toEqual([style, hat, scene, computer, WHOLE[style]])
          // Nothing of his hat, or of his thought, within a dot of it, and of him only his arm.
          const near = dots.filter(([x, y, color]) => x >= left - 1 && x <= right + 1 && y >= top - 1 && y <= low + 1 && (isCap(color) || color === PALE) && y < 5 * (style === 'quarters' ? 2 : 4))
          expect([style, hat, scene, computer, t, near]).toEqual([style, hat, scene, computer, t, []])
          expect(dots.filter(([x, y, color]) => x <= right + 1 && y >= top && color === INK)).toEqual([])
          // It is in his hand: his arm goes on into it.
          expect(dots.some(([x, y, color]) => x === right && y > top && y < low && color === CLAY)).toBe(true)
        }
      }
      expect([style, hat, shapes.size]).toEqual([style, hat, 1])
    }
  }
})

test('there his other hand types on, and the left one is not on the keys as well', () => {
  for (let computer = 0; computer < COMPUTERS; computer++) {
    const hands = (note?: Note): number[] => Array.from({ length: 24 }, (_, t) => {
      Object.assign(paint, { isCoarse: true, isCoarsest: true })
      const parts = frame('reply', t, computer, { act: 'reply', t }, undefined, 0, undefined, false, { ...(note && { note }) })
      Object.assign(paint, { isCoarse: false, isCoarsest: false })
      return parts.filter(([x, , w, h, color]) => color === HAND && w === h && x < 12 + 24).length
    })
    // Those on the left. The right one is where it always was.
    expect([computer, Math.max(...hands(WORN))]).toEqual([computer, 0])
  }
})

/** The same live, as a terminal shows it. */
const liveIn = (doing: Doing, hat?: string): Live => {
  const live = begin(doing, everyoneFrom({ him: { ...(hat !== undefined && { hat }) }, minis: [] }))
  live.isInTerminal = true
  return live
}
const watching = (live: Live, frames: number, see: (dots: Dot[], i: number) => void): void => {
  play(live, 0)
  for (let i = 1; i <= frames; i++) {
    if (i % FRAMES_PER_TICK === 0) tick(live, false)
    deliver(live, 0, false)
    move(live, 0, false)
    see(coarsely('quarters', () => drawn(live)), i)
  }
}

test('there it flaps as it goes off, he looks over at it, raises it to his eyes and lowers it again', () => {
  for (const hat of [undefined, 'top']) {
    for (const from of [{ act: 'idle' }, ...Array.from({ length: COMPUTERS }, (_, computer) => ({ act: 'team', computer }) as const)] as const) {
      const live = liveIn(at({ ...NOTE, ...from }), hat)
      watching(live, 60, () => undefined)
      const rest = coarsely('quarters', () => drawn(live)).filter(isYellow)
      const eyesIn = (dots: readonly Dot[]): number => Math.min(...dots.filter(([x, , color]) => color === INK && x > 7 && x < 20).map(([x]) => x))
      goesOff(live)
      const [flapping, high, looks] = [new Set<string>(), new Set<number>(), new Set<number>()]
      watching(live, 100, dots => {
        const its = dots.filter(isYellow)
        if (live.swap !== undefined || live.note?.t === undefined) return
        // All of it is there in every frame.
        expect([hat, from, its.length >= WHOLE.quarters]).toEqual([hat, from, true])
        const { t } = live.note
        if (t < TAKES_IT) flapping.add(shapeOf(its))
        else if (t > 13 && t < 21) high.add(boxOf(its)[1])
        if (t > 4 && t < 16) looks.add(eyesIn(dots))
      })
      expect([hat, from, flapping.size, [...high]]).toEqual([hat, from, 3, [boxOf(rest)[1] - 1]])
      // Both his eyes go to it, as far as his face goes and no further.
      const side = Math.min(...coarsely('quarters', () => drawn(live)).filter(([, , color]) => color === CLAY).map(([x]) => x))
      expect([hat, from, looks.size, [...looks][0] !== undefined && ([...looks][0] ?? 0) > side]).toEqual([hat, from, 1, true])
      expect(live.note?.t).toBe(undefined)
    }
  }
})

test('there it comes and goes by whole rows, and is gone once nothing waits any more', () => {
  const live = liveIn(at({ act: 'team' }))
  watching(live, 30, dots => expect(dots.filter(isYellow)).toEqual([]))
  hear(live, at({ ...NOTE, act: 'team' }))
  const many: number[] = []
  watching(live, 30, dots => void many.push(dots.filter(isYellow).length))
  expect([many.at(-1), many.every((one, i) => one % 2 === 0 && one >= Math.min(18, many[i - 1] ?? 0))]).toEqual([WHOLE.quarters, true])
  hear(live, at({ act: 'team', calls: 1 }))
  hear(live, at({ act: 'think', calls: 1 }))
  many.length = 0
  watching(live, 110, dots => void many.push(dots.filter(isYellow).length))
  expect([many.at(-1), live.note, live.scene]).toEqual([0, undefined, 'think'])
  // He reads it first, and then it goes for good.
  const gone = many.indexOf(0)
  expect([gone > 60, many.slice(gone).every(one => one === 0)]).toEqual([true, true])
})

test('there he lets go of it as he falls asleep, and picks it up again however he wakes', () => {
  for (const wakes of ['a click', 'the note'] as const) {
    const live = liveIn(at(NOTE), 'wizard')
    const floor = 11
    watching(live, 30, () => undefined)
    live.wanted = 'sleep'
    let last = boxOf(coarsely('quarters', () => drawn(live)).filter(isYellow))
    const goes = (dots: readonly Dot[]): void => {
      const now = boxOf(dots.filter(isYellow))
      // It is always all in sight, and goes where it goes without a jump.
      expect([wakes, now[2] - now[0], Math.abs(now[3] - last[3]) <= 2, Math.abs(now[0] - last[0]) <= 3, now[3] <= floor]).toEqual([wakes, 5, true, true, true])
      last = now
    }
    watching(live, 60, goes)
    expect([wakes, live.scene, last[1], last[3]]).toEqual([wakes, 'sleep', floor, floor])
    if (wakes === 'a click') wake(live)
    else hear(live, { ...live.doing, ...RINGS })
    watching(live, 40, goes)
    expect([wakes, live.scene, last[3] < floor]).toEqual([wakes, 'idle', true])
  }
})

test('there it is all in sight through all he does to pass the time, and never under his hat', () => {
  const wrong = new Set<string>()
  for (const hat of HATS) {
    IDLES.forEach(({ id, name, lasts, isInApp }, which) => {
      if (isInApp === true) return
      for (const free of id === 'moonwalk' || id === 'trip' ? [0, 38, 114] : [0]) {
        const room = free / HELPER_WIDTH
        for (let t = 0; t < lasts; t += 1) {
          const dots = coarsely('quarters', () => frame('idle', 0, 0, undefined, { helpers: [], room }, 0, { which, t, free }, false, { note: WORN, outfit: { ...(hat !== undefined && { hat }) } }), room)
          const its = dots.filter(isYellow)
          const [left, top, right, low] = boxOf(its)
          const isInHand = its.length === WHOLE.quarters
          const isFlat = low - top <= 1 && right - left === 5
          // Down behind the message box with him there is less of it, or none, and dust flies up in front of it as he falls flat on his face.
          if (id === 'trip' ? its.length === 0 : id !== 'peek' && !isInHand && !isFlat && its.length !== 24) wrong.add(`${hat ?? 'nothing'}, ${name}, ${free} free, at ${t}: ${its.length}`)
          if (dots.some(([x, y, color]) => isCap(color) && x <= right + 1 && x >= left - 1 && y >= top && y <= low)) wrong.add(`${hat ?? 'nothing'}, ${name}, ${free} free, at ${t}: touches his hat`)
        }
      }
    })
  }
  expect([...wrong].slice(0, 12)).toEqual([])
})

test('there it is out of the way while he compacts, out of usage, and while there is a phone in its place', () => {
  const its = (scene: Scene, t: number, between: Between): number => coarsely('quarters', () => frame(scene, t, 2, { act: 'zeds', t }, undefined, 0, undefined, false, { note: WORN, ...between })).filter(isYellow).length
  expect([its('compact', 20, {}), its('compact', 0, { press: { n: 0, p: 0, up: 0, sat: 0 } })]).toEqual([0, WHOLE.quarters])
  for (const scene of ['nap', 'flop', 'spent'] as const) expect([scene, its(scene, 0, {}) > 0, its(scene, 30, {}), its(scene, 90, {})]).toEqual([scene, true, 0, 0])
  expect([its('ponder', 5, { phone: { t: 8, gone: 0 } }), its('ponder', 30, {})]).toEqual([0, WHOLE.quarters])
  // Nor is it in his hand before he has turned up himself.
  expect(its('idle', 0, { arriving: { which: 0, t: 20 } })).toBe(0)
})

// ---- What he hears of it ----

const settle = async (): Promise<void> => {
  for (let i = 0; i < 400; i++) await Promise.resolve()
}
const session = ($: Engine, on: On) => {
  const seen: Doing[] = []
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.after', () => new Promise(() => undefined))
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1), version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  on('agent.list', () => ({ value: [] }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('classic.Stop', () => ({}))
  let turns = 0

  return {
    seen,
    last: (): readonly [note: boolean, calls: number] => [seen.at(-1)?.note === true, seen.at(-1)?.calls ?? 0],
    begins: async (kind = 'sdk'): Promise<void> => {
      await $.prompt.submit({ text: 'look again', origin: { kind } } as never)
      await settle()
      await $.turn.start({ text: '', turnId: `t${(turns += 1)}` })
      await settle()
    },
    /** The response is over, and these wait: whether each comes again. Without that nothing is said of them, as when it was cut short. */
    ends: async (crons?: readonly boolean[]): Promise<void> => {
      if (crons !== undefined) {
        await $.classic.Stop({ stop_hook_active: false, session_crons: crons.map((recurring, i) => ({ id: `c${i}`, schedule: '* * * * *', recurring, prompt: 'look again' })) } as Parameters<typeof $.classic.Stop>[0])
      }
      await $.turn.complete({ turnId: `t${turns}`, answer: '', durationMs: 1, reason: crons === undefined ? 'aborted' : 'answer', isAborted: crons === undefined } as never)
      await settle()
    },
  }
}

test('he hears of a loop at the end of the response that sets it up, and each time it goes off', async ($, on) => {
  const { begins, ends, last, seen } = session($, on)
  await begins()
  await ends([])
  expect(last()).toEqual([false, 0])
  await begins()
  await ends([true])
  expect(last()).toEqual([true, 0])
  for (const many of [1, 2]) {
    await begins('scheduled-trigger')
    expect(last()).toEqual([true, many])
    await ends([true])
  }
  // Somebody writes, which is no loop, and has it called off.
  await begins()
  expect(last()).toEqual([true, 2])
  await ends([])
  expect(last()).toEqual([false, 2])
  // What it says is none of his business.
  expect(JSON.stringify(seen).includes('look again')).toBe(false)
})

test('a reminder that comes once is gone as it goes off, unless another waits', async ($, on) => {
  const { begins, ends, last } = session($, on)
  await begins()
  await ends([false, false])
  await begins('scheduled-trigger')
  expect(last()).toEqual([true, 1])
  // Stopped before the list came, he goes by what he knows.
  await ends()
  await begins('scheduled-trigger')
  expect(last()).toEqual([false, 2])
  await ends([])
  // Something scheduled that there never was a note for is nothing to take off.
  await begins('scheduled-trigger')
  expect(last()).toEqual([false, 2])
  // Set up again in the same response, as a loop that sets its own pace does.
  await ends([false])
  expect(last()).toEqual([true, 2])
})
