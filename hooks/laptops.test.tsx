import { expect } from 'claude-code/testing'

import type { Doing } from '../types'
import { CAPS } from './caps'
import { BLOCKS, cells } from './cells'
import type { Style } from './cells'
import { greet, press, step, typing } from './clicks'
import { fliesFor, landsAt, opensAt, READS } from './mail'
import type { Plane } from './mail'
import { begin, dropOf, FRAMES_PER_TICK, hear, move, tick, timeOf } from './motion'
import type { Live } from './motion'
import { test } from './patient'
import { CLAY, GOLD, GRAY, HAND, INK, LINE, paint, PALE, PAPER, PER_COLUMN, PER_ROW, RED } from './pixels'
import { frame, HELPER_WIDTH, MOST_HELPERS, SPARKS, WIDTH } from './scenes'
import type { Helper, Part } from './scenes'

// A mini at its laptop, in a terminal: what there is to be seen of it once it is made of characters.

const PRETTY = ['quarters', 'blocks'] as const
const HATS = [undefined, ...Object.keys(CAPS)]
/** What the screen is like while the mini reads something else, or once its work was stopped. */
const [DIMMED, DARK] = ['#3a4742', '#0c0c0c'] as const
const SHEET = '#e6eae4'

const coarsely = <T,>(style: Style, draw: () => T): T => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  try {
    return draw()
  } finally {
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
  }
}
/** The color of every dot, two of his pixels wide and high, and the signs, each by the character it is in. */
type Seen = { dots: (string | undefined)[][]; signs: { text: string; column: number; row: number }[] }
const seenIn = (parts: readonly Part[], style: Style, room: number, isOnRight = false): Seen => {
  const seen: Seen = { dots: Array.from({ length: 24 }, () => []), signs: [] }
  cells(parts, room, style, false, isOnRight).forEach((runs, row) => {
    let column = 0
    for (const { text, color, backgroundColor } of runs) {
      for (const one of text) {
        const mask = BLOCKS.indexOf(one)
        if (mask === -1) seen.signs.push({ text: one, column, row })
        for (let i = 0; i < 8; i++) (seen.dots[row * 4 + (i >> 1)] ?? [])[column * 2 + (i & 1)] = mask >= 0 && (mask >> i) & 1 ? color : backgroundColor
        column += 1
      }
    }
  })

  return seen
}
/** One mini alone, whose head begins at the third dot and its laptop at the ninth, wherever he is. */
const [LEFT, HANDS, SCREEN, RIGHT] = [2, 8, 10, 18] as const
const mini = (style: Style, more: Partial<Helper> = {}): Seen => seenIn(coarsely(style, () => frame('idle', 0, 0, undefined, { helpers: [{ id: 0, age: 30, place: 0, ...more }], room: 1 })), style, 1)
const part = ({ dots }: Seen, from: number, to: number, top = 0, low = 24): (string | undefined)[] => dots.slice(top, low).flatMap(row => row.slice(from, to))
/** Where a color is, as rows of dots from the top. */
const rowsOf = (seen: Seen, color: string, from: number, to: number): number[] => seen.dots.flatMap((row, y) => (row.slice(from, to).includes(color) ? [y] : []))
const only = (...colors: (string | undefined)[]): Set<string | undefined> => new Set(colors)

test('a mini at work sits at a laptop: a lit screen with an edge on every side, on keys that come up to it, and its hand on those', () => {
  for (const style of PRETTY) {
    for (const hat of HATS) {
      for (const id of [0, 1, 2]) {
        const hands = new Set<string>()
        for (let age = 0; age < 52; age += 1) {
          const seen = mini(style, { id, age, ...(hat !== undefined && { wears: { hat } }) })
          const frames = [part(seen, SCREEN, RIGHT, 14, 16), part(seen, SCREEN, RIGHT, 20, 22), part(seen, SCREEN, SCREEN + 1, 14, 22), part(seen, RIGHT - 1, RIGHT, 14, 22)].flat()
          expect([style, hat, id, age, new Set(frames).size, new Set(part(seen, SCREEN + 1, RIGHT - 1, 16, 20)), new Set(part(seen, HANDS, RIGHT, 22))]).toEqual([style, hat, id, age, 1, only(PAPER), only(PALE)])
          // With a hat of its own it has the color of its bar on that, and else on its laptop.
          expect(frames.includes(GRAY)).toBe(hat === undefined)
          hands.add(rowsOf(seen, HAND, HANDS, SCREEN).join())
          expect(part(seen, HANDS, SCREEN).filter(color => color === HAND).length).toBe(4)
        }
        // Down on the keys and a step up from them, and nowhere else.
        expect([style, hat, id, [...hands].sort()]).toEqual([style, hat, id, ['18,19', '20,21']])
      }
    }
  }
})

test('a mini has both its eyes and all of its face, and stands on two legs', () => {
  for (const style of PRETTY) {
    const seen = mini(style)
    expect([style, part(seen, LEFT, HANDS, 16, 18).every(color => color === CLAY), seen.dots[18]?.slice(LEFT, HANDS), seen.dots[23]?.slice(LEFT, HANDS)]).toEqual([
      style,
      true,
      [CLAY, INK, CLAY, CLAY, INK, CLAY],
      [CLAY, CLAY, undefined, undefined, CLAY, CLAY],
    ])
    // While it walks along one of them is up, and then the other.
    expect([1, 2].map(stride => mini(style, { stride }).dots[23]?.slice(LEFT, HANDS).map(color => color !== undefined))).toEqual([
      [false, false, false, false, true, true],
      [true, true, false, false, false, false],
    ])
  }
})

test('it comes up and goes down in one piece, and is never in the air', () => {
  for (const style of PRETTY) {
    for (const hat of HATS) {
      const most = mini(style, { ...(hat !== undefined && { wears: { hat } }) })
      for (let drop = -3; drop <= 28; drop += 0.5) {
        const down = 2 * Math.round(Math.max(0, drop) / 4)
        const { dots } = mini(style, { drop, ...(hat !== undefined && { wears: { hat } }) })
        expect([style, hat, drop, dots.slice(down).map(row => row.slice(LEFT, RIGHT))]).toEqual([style, hat, drop, most.dots.slice(0, 24 - down).map(row => row.slice(LEFT, RIGHT))])
        if (drop === 28) expect(dots.flatMap(row => row.slice(LEFT, RIGHT)).some(color => color !== undefined)).toBe(false)
      }
    }
  }
})

test('a finished one hops off the ground with both arms up, smiles, and leaves its laptop where it is', () => {
  for (const style of PRETTY) {
    const highest = Array.from({ length: 26 }, (_, i) => i / 2).map(leaving => {
      const seen = mini(style, { leaving })
      expect([style, leaving, new Set(part(seen, HANDS + 1, RIGHT, 22)), part(seen, HANDS, SCREEN).includes(HAND)]).toEqual([style, leaving, only(PALE), false])
      const top = rowsOf(seen, CLAY, LEFT, HANDS)[0] ?? 0
      // An arm at either side of its head, as high as the top of that.
      expect([seen.dots[top]?.[LEFT - 1], seen.dots[top]?.[HANDS]]).toEqual([CLAY, CLAY])
      if (style === 'quarters') expect([leaving, seen.signs.map(({ text, column }) => [text, column])]).toEqual([leaving, [['^', LEFT / 2], ['^', LEFT / 2 + 2]]])

      return top
    })
    expect([style, Math.max(...highest), Math.min(...highest)]).toEqual([style, 16, 12])
    // Three sparks go up from it, clear of its hat, and are gone before it is down again.
    const sparks = (leaving: number): number => part(mini(style, { id: 1, leaving }), 0, RIGHT).filter(color => color === GOLD).length
    expect([SPARKS[0] - 0.5, 6, SPARKS[1]].map(sparks)).toEqual([0, 6, 0])
  }
})

test('the screen of one that failed goes red and of one that was stopped dark, and it shuts it before it goes', () => {
  for (const style of PRETTY) {
    for (const [cut, color] of [['failed', RED], ['stopped', DARK]] as const) {
      const at = (leaving: number): Seen => mini(style, { cut, leaving })
      expect([style, cut, new Set(part(at(6), SCREEN + 1, RIGHT - 1, 16, 20))]).toEqual([style, cut, only(color)])
      const high = Array.from({ length: 22 }, (_, leaving) => rowsOf(at(leaving), GRAY, SCREEN, RIGHT).length)
      expect([style, cut, high[0], high.every((now, i) => i === 0 || now <= (high[i - 1] ?? 0)), high.at(-1)]).toEqual([style, cut, 8, true, 2])
      expect(part(at(21.5), SCREEN, RIGHT).includes(color)).toBe(false)
      // Before that it throws up its arms.
      expect(part(at(14), HANDS, SCREEN, 16, 18).includes(CLAY)).toBe(true)
    }
  }
})

test('a paper plane keeps its shape over everyone it passes, whatever they wear, and comes down on top of the screen it is for', () => {
  for (const style of PRETTY) {
    for (const isOnRight of [false, true]) {
      for (const hat of ['wizard', 'crown']) {
        const helpers = Array.from({ length: MOST_HELPERS }, (_, id): Helper => ({ id, age: 30, place: id, wears: { hat } }))
        const to = MOST_HELPERS - 1
        const plane: Plane = { to, t: 0, flies: fliesFor(to), from: [-1, 30], isDiving: false }
        const at = (t: number): Seen => seenIn(coarsely(style, () => frame('idle', 0, 0, undefined, { helpers, room: MOST_HELPERS, isOnRight }, 0, undefined, false, { planes: [{ ...plane, t }] })), style, MOST_HELPERS, isOnRight)
        const shapeOf = ({ dots }: Seen): { shape: string; left: number; low: number } => {
          const its = dots.flatMap((row, y) => row.flatMap((color, x) => (color === SHEET || color === LINE ? [[x, y, color] as const] : [])))
          const [left, top] = [Math.min(...its.map(([x]) => x)), Math.min(...its.map(([, y]) => y))]
          return { shape: its.map(([x, y, color]) => [x - left, y - top, color]).join(' '), left, low: Math.max(...its.map(([, y]) => y)) }
        }
        const landed = shapeOf(at(landsAt(plane)))
        // Right on it: the screen begins in the next row.
        expect([style, isOnRight, hat, landed.low]).toEqual([style, isOnRight, hat, 13])
        const wrong: number[] = []
        for (let t = isOnRight ? 4 : 5; t < opensAt(plane); t += 0.25) if (shapeOf(at(t)).shape !== landed.shape) wrong.push(t)
        expect([style, isOnRight, hat, wrong]).toEqual([style, isOnRight, hat, []])
      }
    }
  }
})

test('it opens into a page with lines on it, in front of a dimmed screen and clear of its hat, which goes down once that is read', () => {
  for (const style of PRETTY) {
    const at = (t: number): Seen => mini(style, { reads: { how: 'page', age: t, t } })
    const high = (t: number): number => rowsOf(at(t), SHEET, SCREEN, RIGHT).length
    expect([style, [0, 1, 2, 9].map(high)]).toEqual([style, [6, 8, 10, 10]])
    const open = at(5)
    expect([style, open.dots.filter(row => row.slice(SCREEN, RIGHT).includes(LINE)).length, part(open, HANDS, SCREEN).includes(SHEET), part(open, SCREEN, RIGHT).includes(DIMMED), part(open, HANDS, SCREEN).includes(HAND)]).toEqual([style, style === 'quarters' ? 4 : 2, false, true, true])
    const goes = [9.5, 10, 10.5, 11, 11.5, 12, READS.page - 0.1].map(high)
    expect([style, goes.every((now, i) => i === 0 || now <= (goes[i - 1] ?? 0)), goes.at(-1)]).toEqual([style, true, 0])
    expect(new Set(part(at(READS.page - 0.1), SCREEN + 1, RIGHT - 1, 16, 20))).toEqual(only(PAPER))
  }
})

test('one that comes up for a plane has its page and both its eyes all the way', () => {
  for (const style of PRETTY) {
    for (let drop = 24; drop >= 0; drop -= 4) {
      for (const t of [0.2, 0.8, 1.2, 3]) {
        const seen = mini(style, { drop, reads: { how: 'page', age: t, t } })
        const page = seen.dots.map(row => row.slice(SCREEN, RIGHT).filter(color => color === SHEET || color === LINE).length).filter(wide => wide > 0)
        expect([style, drop, t, new Set(page), page.length >= Math.min(6, (32 - drop) / 2)]).toEqual([style, drop, t, new Set([6]), true])
        const eyes = seen.dots.filter(row => row.slice(LEFT, HANDS).filter(color => color === INK).length === 2).length
        expect([style, drop, t, eyes]).toEqual([style, drop, t, drop > 8 ? 0 : 2])
      }
    }
  }
})

test('in a call his face is on its screen, as large as its own, and its work is back once that is over', () => {
  for (const style of PRETTY) {
    const at = (t: number): Seen => mini(style, { reads: { how: 'face', age: t, t } })
    const [face, before, after] = [at(4), at(0), at(READS.face - 0.01)].map(seen => seen.dots.slice(16, 20).map(row => row.slice(SCREEN + 1, RIGHT - 1)))
    expect([style, face]).toEqual([style, [...Array(2).fill(Array(6).fill(CLAY)), ...Array(2).fill([CLAY, INK, CLAY, CLAY, INK, CLAY])]])
    expect([style, new Set(before?.flat()), new Set(after?.flat())]).toEqual([style, only(PAPER), only(PAPER)])
  }
})

test('for a nod all of its head goes down a step, hat and eyes and all, and its legs stay where they are', () => {
  for (const style of PRETTY) {
    const [up, down] = [0, 1.5].map(t => mini(style, { reads: { how: 'nod', age: t, t } }))
    expect([style, down?.dots.slice(12, 22).map(row => row.slice(LEFT, HANDS))]).toEqual([style, up?.dots.slice(10, 20).map(row => row.slice(LEFT, HANDS))])
    expect(down?.dots.slice(22).map(row => row.slice(LEFT, HANDS))).toEqual(up?.dots.slice(22).map(row => row.slice(LEFT, HANDS)))
  }
})

test('one that turns up in a terminal has all the way to come, and one that is clicked waves higher than it types', () => {
  const doing: Doing = { act: 'code', task: 'reply', computer: 0, helpers: [0], born: 9 }
  const live: Live = begin({ ...doing, helpers: [] }, undefined, undefined, MOST_HELPERS)
  live.isInTerminal = true
  hear(live, doing)
  let frames = 0
  const next = (): Seen => {
    frames = (frames + 1) % FRAMES_PER_TICK
    if (frames === 0) tick(live, true)
    move(live, 1, false)
    step(live, false)

    return seenIn(coarsely('quarters', now), 'quarters', 1)
  }
  const now = (): Part[] => {
    greet(live, false)
    return frame(live.scene, timeOf(live), live.computer, live.shown, { helpers: typing(live), room: 1 }, dropOf(live), undefined, false)
  }
  const play = (many: number): Seen[] => Array.from({ length: many }, next)
  const heights = play(40).map(seen => 24 - Math.min(24, ...seen.dots.flatMap((row, y) => (row.slice(LEFT, RIGHT).some(color => color !== undefined) ? [y] : []))))
  expect([heights.find(high => high > 0), heights.every((high, i) => high >= (heights[i - 1] ?? 0)), heights.at(-1)]).toEqual([2, true, 12])

  const [x, y] = [HELPER_WIDTH - 36 + 6, 36]
  coarsely('quarters', () => press(live, 1, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: x / PER_COLUMN, y: y / PER_ROW } }, now))
  const waves = play(60)
  const hands = waves.map(seen => rowsOf(seen, HAND, HANDS, SCREEN)[0])
  expect([Math.min(...hands.map(top => top ?? 0)), hands.at(-1) === 18 || hands.at(-1) === 20]).toEqual([16, true])
  const smiles = waves.filter(({ signs }) => signs.filter(({ text, column }) => text === '^' && column * 2 < HANDS).length === 2)
  expect(smiles.length > 30).toBe(true)
  expect(WIDTH).toBe(96)
})
