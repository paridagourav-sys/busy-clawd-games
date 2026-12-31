import { expect } from 'claude-code/testing'

import { CAPS } from './caps'
import { BLOCKS, cells } from './cells'
import type { Style } from './cells'
import { CUSHION, IDLES, SHELL } from './idles'
import { test } from './patient'
import { paint } from './pixels'
import { frame } from './scenes'
import type { Between } from './scenes'

// His headphones in a terminal: large, blue, the same on both sides, and always the same shape however he nods.

const which = IDLES.findIndex(({ id }) => id === 'music')
const LASTS = IDLES[which]?.lasts ?? 0
const HATS = [undefined, ...Object.keys(CAPS)]
type Dot = readonly [x: number, y: number, color: string]
/** Every dot there is, two of his pixels wide, read back from the characters. */
const dotsAt = (style: Style, t: number, more: { into?: number; between?: Between } = {}): Dot[] => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  const parts = frame('idle', 0, 0, undefined, undefined, 0, { which, t, into: more.into ?? 1 }, false, more.between)
  Object.assign(paint, { isCoarse: false, isCoarsest: false })
  const deep = style === 'quarters' ? 2 : 4

  return cells(parts, 0, style).flatMap((runs, row) => {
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
}
/** Where the middle of him is, and how far to the right his headphones go: the notes are beyond that. */
const [MIDDLE, RIGHT] = [18, 28] as const
const headphones = (dots: readonly Dot[]): Dot[] => dots.filter(([x, , color]) => x < RIGHT && (color === SHELL || color === CUSHION))
const topOf = (dots: readonly Dot[]): number => Math.min(...dots.map(([, y]) => y))
const shapeOf = (dots: readonly Dot[]): string => JSON.stringify(dots.map(([x, y, color]) => [y - topOf(dots), x, color]).sort())
const wearing = (hat?: string): Between => ({ outfit: { ...(hat !== undefined && { hat }) }, cap: 0 })
const every = (from: number, to: number, step = 0.5): number[] => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step)

test('with any hat and with none they are large, the same on both sides, and keep their shape as he nods', () => {
  for (const style of ['quarters', 'blocks'] as const) {
    for (const hat of HATS) {
      const all = every(10, 73).map(t => headphones(dotsAt(style, t, { between: wearing(hat) })))
      expect([style, hat, new Set(all.map(shapeOf)).size]).toEqual([style, hat, 1])
      // Up and down by half a character, and nothing in between.
      const tops = [...new Set(all.map(topOf))].sort((a, b) => a - b)
      expect([style, hat, tops.length, (tops[1] ?? 0) - (tops[0] ?? 0)]).toEqual([style, hat, 2, style === 'quarters' ? 1 : 2])
      const [one = []] = all
      const mirrored = one.map(([x, y, color]): Dot => [2 * MIDDLE - 1 - x + 0, y, color])
      expect([style, hat, shapeOf(mirrored)]).toEqual([style, hat, shapeOf(one)])
      // Each cup is a character and a half high and two wide, half of it cushion.
      expect([style, hat, one.filter(([, , color]) => color === CUSHION).length]).toEqual([style, hat, 2 * 2 * (style === 'quarters' ? 3 : 6)])
    }
  }
})

test('his face stays free in them, with both his eyes', () => {
  for (const hat of HATS) {
    Object.assign(paint, { isCoarse: true, isCoarsest: true })
    const text = every(9, 73).map(t => cells(frame('idle', 0, 0, undefined, undefined, 0, { which, t, into: 1 }, false, wearing(hat)), 0, 'quarters').flat())
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
    // On nothing but himself: with the band in the same character it would have the color of that behind it.
    const lids = text.map(runs => runs.filter(run => /[━▂]/.test(run.text)).flatMap(run => [...run.text].map(() => run.backgroundColor)))
    expect([hat, lids.filter(its => its.length !== 2 || its.some(color => color !== '#d97757'))]).toEqual([hat, []])
  }
})

test('they come up beside him and go down again, step by step, also when he is called away', () => {
  for (const hat of HATS) {
    const heights = (moments: readonly { t: number; into?: number }[]): number[] => moments.map(({ t, ...more }) => {
      const its = headphones(dotsAt('quarters', t, { ...more, between: wearing(hat) })).filter(([x]) => x < 10 || x >= 26)
      return its.length === 0 ? 0 : 12 - topOf(its)
    })
    const [comes, goes] = [heights(every(0, 9, 1 / 3).map(t => ({ t }))), heights(every(74, LASTS + 0.1, 1 / 3).map(t => ({ t })))]
    const called = heights(every(0, 1.01, 0.1).map(gone => ({ t: 30, into: 1 - gone })))
    expect([comes[0], comes.every((high, i) => high >= (comes[i - 1] ?? 0) && high - (comes[i - 1] ?? 0) <= 1)]).toEqual([0, true])
    expect([goes.at(-1), goes.every((high, i) => high <= (goes[i - 1] ?? 12) && (goes[i - 1] ?? high) - high <= 1)]).toEqual([0, true])
    expect([called.at(-1), called.every((high, i) => high <= (called[i - 1] ?? 12))]).toEqual([0, true])
  }
})

test('a pair of notes goes up beside him now and then, never cut off and never only a dot of it', () => {
  const seen = every(0, LASTS, 1 / 3).map(t => dotsAt('quarters', t).filter(([x, , color]) => x >= RIGHT && color === SHELL))
  // Eleven with the beam, seven without, and up to two pairs at a time.
  expect([...new Set(seen.map(dots => dots.length))].filter(many => ![0, 6, 10, 12, 16, 20].includes(many))).toEqual([])
  expect(seen.filter(dots => dots.length >= 10).length).toBeGreaterThan(120)
  expect([seen[0]?.length, seen.at(-1)?.length]).toEqual([0, 0])
})

test('with nothing on, the band closes over his head and never colors any of it', () => {
  for (const style of ['quarters', 'blocks'] as const) {
    const half = style === 'quarters' ? 1 : 2
    for (const t of [...every(2, 10, 0.1), ...every(74, 82, 0.1)]) {
      const dots = dotsAt(style, t)
      const face = dots.filter(([x, , color]) => x >= MIDDLE - 6 && x < MIDDLE + 6 && color === '#d97757')
      const over = headphones(dots).filter(([x]) => x >= MIDDLE - 6 && x < MIDDLE + 6)
      expect([style, t, over.filter(([, y]) => y >= topOf(face) || y < topOf(face) - half)]).toEqual([style, t, []])
    }
  }
})

test('in the app they are as they were', () => {
  const parts = frame('idle', 0, 0, undefined, undefined, 0, { which, t: 30 }, false)
  expect(parts.some(([, , , , color]) => color === SHELL || color === CUSHION)).toBe(false)
})
