import { expect } from 'claude-code/testing'

import type { Doing } from '../types'
import { CAPS, isCap } from './caps'
import { BLOCKS, cells } from './cells'
import type { Style } from './cells'
import { IDLES } from './idles'
import { LETTER } from './mail'
import { begin, dropOf, hear, move, tick } from './motion'
import { test } from './patient'
import { CLAY, GRAY, INK, paint, PAPER, RED } from './pixels'
import { COMPUTERS, frame } from './scenes'
import type { Between, Part, Scene } from './scenes'

// What he is made of in a terminal: small things that are spelled out there, and a body that is always the same one.

const LOOKS = ['quarters', 'blocks'] as const
const HATS = [undefined, ...Object.keys(CAPS)]
const GREEN = '#5fd38a'
type Dot = readonly [x: number, y: number, color: string]
/** Every quarter of a character that has a color, read back from the characters themselves. A sign counts as what is behind it. */
const dotsOf = (parts: () => Part[], style: Style): Dot[] => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  try {
    return cells(parts(), 0, style).flatMap((runs, row) => {
      let column = 0
      return runs.flatMap(({ text, color, backgroundColor }) =>
        [...text].flatMap(one => {
          const mask = Math.max(0, BLOCKS.indexOf(one))
          const its = [0, 1, 4, 5].map((bit, k): Dot => [column * 2 + (k % 2), row * 2 + Math.floor(k / 2), (((mask >> bit) & 1) === 1 ? color : backgroundColor) ?? ''])
          column += 1
          return its.filter(([, , ink]) => ink !== '')
        }),
      )
    })
  } finally {
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
  }
}
const seen = (style: Style, scene: Scene, computer: number, between: Between, idle?: Parameters<typeof frame>[6]): Dot[] =>
  dotsOf(() => frame(scene, idle?.t ?? 0, computer, { act: 'code', t: 0 }, undefined, 0, idle, false, { cheer: -1, ...between }), style)
const wearing = (hat: string | undefined): Between => ({ outfit: { ...(hat !== undefined && { hat }) } })
/** The picture some dots make, wherever they are, as rows of letters. */
const spelled = (dots: readonly Dot[], letters: Readonly<Record<string, string>>): string[] => {
  const mine = dots.filter(([, , color]) => letters[color] !== undefined)
  const [left, top] = [Math.min(...mine.map(([x]) => x)), Math.min(...mine.map(([, y]) => y))]
  const rows: string[][] = []
  mine.forEach(([x, y, color]) => ((rows[y - top] ??= [])[x - left] = letters[color] ?? ''))
  return Array.from(rows, row => Array.from(row ?? [], one => one ?? '.').join(''))
}

test('a letter goes over whole at every computer, both ways, and never touches what he wears', () => {
  for (const { id: way } of LETTER.turns)
    for (const isGetting of [false, true])
      for (const hat of HATS)
        for (let computer = 0; computer < COMPUTERS; computer += 1) {
          const hatOf = (t: number): string => JSON.stringify(seen('quarters', 'code', computer, { ...wearing(hat), show: { way, isGetting, age: t, t, over: 1 } }).filter(([, , color]) => isCap(color)))
          const calm = JSON.stringify(seen('quarters', 'code', computer, wearing(hat)).filter(([, , color]) => isCap(color)))
          for (let t = 0; t < 30; t += 0.5) {
            const seals = seen('quarters', 'code', computer, { ...wearing(hat), show: { way, isGetting, age: t, t, over: 1 } }).filter(([, y, color]) => color === RED && y > 2)
            // Its seal is two dots side by side in the lower half of a character, or not there. The red higher up is in the bar of a window.
            if (seals.length > 0) expect([way, isGetting, hat, computer, t, seals.length, (seals[0]?.[1] ?? 0) % 2]).toEqual([way, isGetting, hat, computer, t, 2, 1])
            expect([way, isGetting, hat, computer, t, hatOf(t) === calm]).toEqual([way, isGetting, hat, computer, t, true])
          }
        }
})

test('the other one on the screen has both his eyes all the while he is told something', () => {
  for (let computer = 0; computer < COMPUTERS; computer += 1)
    for (let t = 5; t < 14; t += 0.5) {
      const his = seen('quarters', 'code', computer, { show: { way: LETTER.turns[0]?.id ?? '', isGetting: false, age: t, t, over: 1 } }).filter(([x]) => x >= 32)
      expect([computer, t, his.filter(([, , color]) => color === INK).length]).toEqual([computer, t, 2])
    }
})

test('how a command that ran beside him went is a whole tick or a whole cross', () => {
  for (const style of LOOKS)
    for (const [how, color, picture] of [['completed', GREEN, ['....gg', 'g..gg', '.ggg']], ['failed', RED, ['rr..rr', '..rr', 'rr..rr']]] as const)
      expect([style, how, spelled(seen(style, 'idle', 0, { leftOn: { what: 'command', t: 100, drop: 0, over: 10, how } }), { [color]: picture[0].slice(-1) })]).toEqual([style, how, [...picture]])
})

test('its little screen has a frame on both sides for as long as anything of it shows', () => {
  for (let drop = 0; drop < 24; drop += 1) {
    const its = seen('quarters', 'idle', 0, { leftOn: { what: 'command', t: 5, drop, how: 'completed' } }).filter(([x]) => x >= 28)
    for (const row of new Set(its.filter(([, , color]) => color === PAPER || color === GREEN).map(([, y]) => y))) expect([drop, row, its.filter(([, y, color]) => y === row && color === GRAY).length]).toEqual([drop, row, 2])
  }
})

test('with nothing on he is the same one as with a hat, dot for dot, whatever he does to pass the time', () => {
  // With a hat he comes up further to peek, has his headphones round it, and what comes down onto his head stays above it.
  const others = ['peek', 'music', 'butterfly', 'leaf']
  IDLES.forEach(({ id, lasts, isInApp }, which) => {
    if (isInApp === true || others.includes(id)) return
    for (let t = 0; t < lasts; t += 1) {
      const [bare, crowned] = [undefined, 'crown'].map(hat => JSON.stringify(seen('quarters', 'idle', 0, wearing(hat), { which, t, free: 0 }).filter(([, , color]) => color === CLAY)))
      expect([id, t, bare === crowned]).toEqual([id, t, true])
    }
  })
})

test('coming up he goes no further than where he stands, as that would be a flicker there', () => {
  const doing = (act: Doing['act']): Doing => ({ act, task: null, computer: 2, helpers: [], born: 0 })
  for (const isInTerminal of [true, false]) {
    const live = begin(doing('idle'))
    if (isInTerminal) live.isInTerminal = true
    hear(live, doing('command'))
    const drops: number[] = []
    for (let i = 0; i < 60; i += 1) {
      if (i % 3 === 0) tick(live)
      move(live, 0, false)
      drops.push(dropOf(live))
    }
    expect([isInTerminal, Math.max(...drops) > 40, Math.min(...drops) < 0]).toEqual([isInTerminal, true, !isInTerminal])
  }
})
