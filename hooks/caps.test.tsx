import { expect } from 'claude-code/testing'

import { CAPS, faultsOf, isCap } from './caps'
import { BLOCKS, cells } from './cells'
import type { Run, Style } from './cells'
import { IDLES } from './idles'
import { test } from './patient'
import { BLUE, CLAY, HAND, paint, PAPER } from './pixels'
import { COMPUTERS, frame, HELPER_WIDTH } from './scenes'
import type { Between, Helper, Part, Scene } from './scenes'
import { SILLIES } from './thoughts'

// What there is to wear in a terminal: it is a part of him, and never looks any different.

const DOTS_OF = { quarters: 2, blocks: 4 } as const
const PRETTY = ['quarters', 'blocks'] as const
const drawn = (draw: () => Part[], style: Style, room = 0, isOnRight = false): Run[][] => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  try {
    return cells(draw(), room, style, false, isOnRight)
  } finally {
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
  }
}
type Dot = readonly [x: number, y: number, color: string]
/** Every dot of what is worn, read back from the characters. */
const wornIn = (rows: readonly Run[][], style: (typeof PRETTY)[number]): Dot[] => {
  const deep = DOTS_OF[style]
  const dots: Dot[] = []
  rows.forEach((runs, row) => {
    let column = 0
    for (const { text, color, backgroundColor } of runs) {
      const [on, off] = [isCap(color), isCap(backgroundColor)]
      for (const one of text) {
        if (on || off) {
          const mask = BLOCKS.indexOf(one)
          for (let k = 0; k < deep * 2; k++) {
            const isOn = ((mask >> ((Math.floor(k / 2) * 8) / deep + (k % 2))) & 1) === 1
            if (isOn ? on : off) dots.push([column * 2 + (k % 2), row * deep + Math.floor(k / 2), (isOn ? color : backgroundColor) ?? ''])
          }
        }
        column += 1
      }
    }
  })

  return dots
}
/** The same wherever it is: by its own top left corner. */
const shapeOf = (dots: readonly Dot[]): string => {
  const [left, top] = [Math.min(...dots.map(([x]) => x)), Math.min(...dots.map(([, y]) => y))]

  return JSON.stringify(dots.map(([x, y, color]) => [y - top, x - left, color]).sort())
}
/** What he does at each of his computers. */
const SEATED: readonly Scene[] = ['think', 'nap', 'code', 'read', 'team']
/** All he does in a terminal: the bar is only for the app. */
const SCENES: readonly Scene[] = ['idle', 'ponder', 'pause', 'done', 'sleep', 'compact', 'lost', 'stuck', 'command', 'reply', 'web', ...SEATED]
const every = (lasts: number, step: number, from = 0): number[] => Array.from({ length: Math.ceil((lasts - from) / step) }, (_, i) => from + i * step)
/** Whether some of it has gone down behind the message box with him, where nothing can be seen of it. */
const isGoingDown = (dots: readonly Dot[], style: (typeof PRETTY)[number]): boolean => dots.length === 0 || Math.max(...dots.map(([, y]) => y)) === 6 * DOTS_OF[style] - 1

for (const [id, one] of Object.entries(CAPS)) {
  test(`${one.name}: its shape is the same in every frame of all he does, in both styles`, () => {
    const wrong = new Set<string>()
    for (const [nth, style] of PRETTY.entries()) {
      const seen = (draw: (between: Between) => Part[]): Dot[] => wornIn(drawn(() => draw({ outfit: { hat: id } }), style), style)
      const standing = shapeOf(seen(between => frame('idle', 0, 0, undefined, undefined, 0, undefined, false, between)))
      const look = (what: string, draw: (between: Between) => Part[]): void => {
        const dots = seen(draw)
        if (!isGoingDown(dots, style) && shapeOf(dots) !== standing) wrong.add(`${style}: ${what}`)
      }
      // Half of the frames in one style, and the other half in the other.
      expect(standing.length).toBeGreaterThan(100)
      for (const scene of SCENES) {
        for (const computer of SEATED.includes(scene) ? every(COMPUTERS, 1) : [0]) {
          for (const t of every(120, 6, 3 * nth)) look(`${scene} ${computer} at ${t}`, between => frame(scene, t, computer, { act: 'code', t }, undefined, 0, undefined, false, between))
        }
      }
      IDLES.forEach(({ name, lasts }, which) => every(lasts, 2, nth).forEach(t => look(`${name} at ${t}`, between => frame('idle', 0, 0, undefined, undefined, 0, { which, t, into: 1 }, false, between))))
      SILLIES.forEach(({ name, lasts }, which) => every(lasts, 4, 2 * nth).forEach(t => look(`${name} at ${t}`, between => frame('think', 40, 0, { act: 'code', t: 20 }, undefined, 0, undefined, false, { ...between, silly: { which, t, into: 1 } }))))
    }
    expect([...wrong].slice(0, 12)).toEqual([])
  })
}

test('the hat of a mini is the same in every frame too, on both sides of him, and so is the plain one of a mini with nothing on', () => {
  const wrong = new Set<string>()
  const ways: readonly (readonly [string, number, (t: number) => Partial<Helper>])[] = [
    ['at work', 60, t => ({ age: 60 + t })],
    ['moving along', 40, t => ({ place: t / 20 })],
    ['hopping off', 20, t => ({ leaving: t / 2 })],
    ['giving out', 40, t => ({ leaving: t / 2, cut: 'failed' })],
    ['stopped', 40, t => ({ leaving: t / 2, cut: 'stopped' })],
  ]
  for (const style of PRETTY) {
    for (const isOnRight of [false, true]) {
      for (const hat of [undefined, ...Object.keys(CAPS)]) {
        const at = (more: Partial<Helper>, t: number): Dot[] =>
          wornIn(
            drawn(() => frame('team', 40 + t, 0, { act: 'team', t: 40 + t }, { helpers: [{ id: 0, place: 1, age: 60, isBlinking: false, wears: { ...(hat !== undefined && { hat }) }, ...more }], room: 4, isOnRight, most: 5 }), style, 4, isOnRight),
            style,
          )
        const sitting = shapeOf(at({}, 0))
        for (const [what, lasts, more] of ways) {
          for (const t of every(lasts, 1)) {
            const dots = at(more(t), t)
            if (!isGoingDown(dots, style) && shapeOf(dots) !== sitting) wrong.add(`${style}, ${hat ?? 'nothing'}, ${isOnRight ? 'right' : 'left'}: ${what} at ${t}`)
          }
        }
      }
    }
  }
  expect([...wrong].slice(0, 12)).toEqual([])
  expect(HELPER_WIDTH).toBe(38)
})

test('each of them can be drawn as it is spelled, and whatever could not is told', () => {
  expect(Object.values(CAPS).flatMap(({ name, his, minis }) => [...faultsOf(24, his), ...faultsOf(12, minis ?? ['none'])].map(fault => [name, fault]))).toEqual([])
  expect(faultsOf(24, ['..oooo..', 'oooooooo'])).toEqual([])
  // Half a character further along there would be a notch in his head at both ends of it.
  expect(faultsOf(24, ['oooooo']).join()).toContain('row 1 and the head, letters 0 and 1; row 1 and the head, letters 6 and 7')
  expect([
    faultsOf(24, ['oooo', 'oooo', 'oooo', 'oooo', 'oooo']),
    faultsOf(24, ['o'.repeat(18)]),
    faultsOf(24, ['oooo', 'ooo']),
    // Three colors in one character, and two in one that something shows through.
    faultsOf(24, ['rrwwvvoo', 'oorrwwrr', 'vvvvvvvv']).length,
    faultsOf(24, ['r.r.r.r.', 'wwwwwwww']),
  ]).toEqual([['It is 5 rows high, and 4 is the most.'], ['It is 18 dots wide, and 16 is the most.'], ['Its rows are not all as long.'], 0, [
    'Too many colors in one character: rows 1 and 2, letters 1 and 2; rows 1 and 2, letters 3 and 4; rows 1 and 2, letters 5 and 6; rows 1 and 2, letters 7 and 8. Each has two at most, the head’s included, and only one if there is nothing in some of it.',
  ]])
})

test('nothing he is drawn in otherwise is taken for something he wears', () => {
  for (const scene of SCENES) for (const computer of every(COMPUTERS, 1)) expect([scene, frame(scene, 30, computer, { act: 'code', t: 30 }).filter(([, , , , color]) => isCap(color))]).toEqual([scene, []])
})

test('he always stays himself in it: both his eyes and all his face are there', () => {
  for (const style of PRETTY) {
    const face = (hat?: string): Run[][] => drawn(() => frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { outfit: { ...(hat !== undefined && { hat }) } }), style).slice(4)
    for (const id of Object.keys(CAPS)) expect([style, id, face(id)]).toEqual([style, id, face()])
  }
})

test('nothing else gets into the space it has: a thought hangs beside it, and whatever flies past goes behind it', () => {
  const wrong = new Set<string>()
  for (const style of PRETTY) {
    for (const [id, { tall }] of Object.entries(CAPS)) {
      const look = (what: string, draw: (between: Between) => Part[]): void => {
        Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
        const parts = draw({ outfit: { hat: id } })
        Object.assign(paint, { isCoarse: false, isCoarsest: false })
        const worn = parts.filter(([, , , , color]) => isCap(color))
        // A dot to either side of all of it stays free. His own arms, as high up as they go, are the only thing that is ever there.
        const near = parts.filter(([x, y, w, h, color]) => !isCap(color) && color !== CLAY && (color !== HAND || w !== h) && worn.some(([left, top, wide, high]) => x < left + wide + 2 && x + w > left - 2 && y < top + high && y + h > top))
        if (near.length > 0) wrong.add(`${style} ${id}, ${tall} high: ${what}`)
      }
      for (const t of every(64, 8)) {
        look(`ponder at ${t}`, between => frame('ponder', t, 0, undefined, undefined, 0, undefined, false, between))
        for (const computer of every(COMPUTERS, 1)) look(`think ${computer} at ${t}`, between => frame('think', t, computer, { act: 'code', t: 20 }, undefined, 0, undefined, false, between))
      }
      // While he shoves laptop after laptop together he comes as near to something as his arm is long.
      for (const t of every(135, 1)) look(`compact at ${t}`, between => frame('compact', t, 0, undefined, undefined, 0, undefined, false, between))
      SILLIES.forEach(({ name, lasts }, which) => every(lasts, 3).forEach(t => look(`${name} at ${t}`, between => frame('ponder', 40, 0, undefined, undefined, 0, undefined, false, { ...between, silly: { which, t, into: 1 } }))))
      IDLES.forEach(({ id: idle, name, lasts }, which) => idle !== 'music' && every(lasts, 3).forEach(t => look(`${name} at ${t}`, between => frame('idle', 0, 0, undefined, undefined, 0, { which, t, into: 1 }, false, between))))
    }
  }
  expect([...wrong].slice(0, 20)).toEqual([])
})

test('it comes off before his nightcap comes down, and is back on once that has gone', () => {
  for (const style of PRETTY) {
    for (const id of Object.keys(CAPS)) {
      const at = (cap: number): { worn: number; low: number; hasNightcap: boolean } => {
        const rows = drawn(() => frame('spent', 0, 0, undefined, undefined, 0, undefined, false, { cap, cocoa: 0, outfit: { hat: id } }), style)
        const dots = wornIn(rows, style)

        return { worn: dots.length, low: Math.max(0, ...dots.map(([, y]) => y)), hasNightcap: rows.flat().some(({ color, backgroundColor }) => [color, backgroundColor].includes(BLUE) || [color, backgroundColor].includes(PAPER)) }
      }
      const moments = every(1.001, 0.05).map(at)
      expect(moments.filter(({ worn, hasNightcap }) => worn > 0 && hasNightcap)).toEqual([])
      expect([id, moments[0]?.hasNightcap, moments.at(-1)]).toEqual([id, false, { worn: 0, low: 0, hasNightcap: true }])
      // Up and away, a step at a time.
      const lows = moments.filter(({ worn }) => worn > 0).map(({ low }) => low)
      expect([id, lows.length > 4, lows.every((low, i) => low <= (lows[i - 1] ?? Infinity))]).toEqual([id, true, true])
    }
  }
})
