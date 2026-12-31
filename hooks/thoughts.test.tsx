import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import type { Act, Dials, Doing } from '../types'
import { cap, CAPS } from './caps'
import { BLOCKS, cells, STYLES } from './cells'
import type { Run, Style } from './cells'
import { greet, press, step as answer, typing } from './clicks'
import { sillyChance } from './dials'
import { begin, betweenOf, dropOf, hear, isMoving, move, stillOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { test } from './patient'
import { LETTER } from './mail'
import { LANDS } from './phone'
import { BLUE, drawnBy, paint } from './pixels'
import { deliver } from './post'
import { COMPUTERS, computerAt, frame, HEIGHT, HOPPER, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Between, Part } from './scenes'
import { crammed, maybeSilly, SILLIES, sillyFor, thought, whereIs } from './thoughts'
import { THERE_IS } from './wardrobe'

// What he does now and then instead of only thinking: how each goes, when it comes, and that it never keeps him.

const at = (now: Partial<Doing> = {}): Doing => ({ act: 'think', task: 'reply', computer: 0, helpers: [], born: 9, ...now })
let ticks = 0
const step = (live: Live, isWatched = true, isStill = false): Part[] => {
  if (ticks++ % 3 === 0) tick(live, isWatched)
  deliver(live, 0, isStill)
  move(live, 0, isStill)
  answer(live, isStill)
  const helpers = typing(live)
  greet(live, isStill)

  return frame(live.scene, isStill ? 18 : timeOf(live), live.computer, live.shown, { helpers, room: 0 }, dropOf(live), undefined, false, isStill ? stillOf(live) : betweenOf(live))
}
const play = (live: Live, frames: number, see: (parts: Part[]) => void = () => undefined, isWatched = true): void => {
  for (let i = 0; i < frames; i++) see(step(live, isWatched))
}
/** Him in the middle of a think, and as calm as he can be. */
const thinker = (now: Partial<Doing>): Live => {
  const live = begin(at(now))
  // Long enough for him to be free to go, and not long enough for anything silly.
  play(live, 60)
  live.lids.next = 1e9
  return live
}
const isWell = (parts: readonly Part[]): boolean =>
  parts.length < 160 && parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= WIDTH && y + h <= HEIGHT && [x, y, w, h].every(n => Number.isInteger(n * 2)))
/** How many of his pixels differ between two pictures. */
const inks = new Map<string, number>()
const gridOf = (parts: readonly Part[]): Int16Array => {
  const grid = new Int16Array(WIDTH * HEIGHT)
  for (const [x, y, w, h, color] of parts) {
    const ink = inks.get(color) ?? inks.size + 1
    inks.set(color, ink)
    for (let j = Math.round(y); j < Math.min(HEIGHT, Math.round(y + h)); j++) grid.fill(ink, j * WIDTH + Math.max(0, Math.round(x)), j * WIDTH + Math.min(WIDTH, Math.round(x + w)))
  }
  return grid
}
const differ = (one: Int16Array, other: Int16Array): number => one.reduce((n, ink, i) => (ink === other[i] ? n : n + 1), 0)
/** Everywhere each of them can come up. */
const EVERYWHERE = SILLIES.flatMap(({ isAtDesk }, which) => [...Array.from({ length: COMPUTERS }, (_, computer) => ({ act: 'think' as Act, computer, silly: which })), ...(isAtDesk === true ? [] : [{ act: 'ponder' as Act, computer: 0, silly: which }])])
/** A head that comes down, a step to the side, a page of dots: he moves no more than that from one frame to the next. */
const A_LITTLE = 190

test('each is a few calm seconds long, starts from his plain thought and comes back to it', () => {
  expect([SILLIES.length >= 6, new Set(SILLIES.map(({ name }) => name)).size]).toEqual([true, SILLIES.length])
  for (const now of EVERYWHERE) {
    const { name, lasts } = SILLIES[now.silly] ?? { name: '', lasts: 0 }
    expect([name, lasts >= 40 && lasts <= 90]).toEqual([name, true])
    const live = thinker(now)
    const plain = gridOf(step(live))
    live.silly = { which: now.silly, t: 0 }
    let last = plain
    let most = 0
    let busiest = 0
    const isOff = (parts: readonly Part[]): boolean => {
      const [side = 0] = parts.findLast(([, , w, , color]) => w === 24 && color === '#d97757') ?? []
      return parts.some(([x, , w, h, color]) => color === '#1f1e1d' && w === 2 && h === 4 && x < side + 40 && (x < side + 1 || x + w > side + 23))
    }
    play(live, lasts * 3 + 3, parts => {
      if (!isWell(parts)) expect([name, now, live.silly?.t, parts.length]).toBe('inside, sharp and little enough to draw')
      // His eyes stay on his face.
      if (isOff(parts)) expect([name, now, live.silly?.t]).toBe('with both eyes on his face')
      const grid = gridOf(parts)
      most = Math.max(most, differ(last, grid))
      busiest = Math.max(busiest, differ(plain, grid))
      last = grid
    })
    // The bubble pops all at once, as they do.
    expect([name, now, most, most <= (name.includes('pops') ? 900 : A_LITTLE)]).toEqual([name, now, most, true])
    // There is something to see, and nothing is left of it but the dots, which come and go, and where he looks.
    expect([name, now, busiest > 60, live.silly, differ(plain, last) <= 9 * 3 + 32]).toEqual([name, now, true, undefined, true])
  }
})

test('with something else to do he puts it away within half a second, wherever he is in it, and without a jump', () => {
  for (const now of EVERYWHERE) {
    const lasts = SILLIES[now.silly]?.lasts ?? 0
    for (let t = 1; t < lasts; t += 3) {
      const live = thinker(now)
      live.silly = { which: now.silly, t }
      let last = gridOf(step(live))
      // A big bubble has far to go in that time, and it may just be popping.
      const isBig = SILLIES[now.silly]?.name.includes('pops') === true
      const isPopping = isBig && t > 38 && t < 48
      const next: Act = now.act === 'think' ? 'reply' : 'idle'
      hear(live, at({ ...now, act: next }))
      let took = 0
      play(live, 30, parts => {
        if (!isWell(parts)) expect([now, t]).toBe('inside and sharp')
        const grid = gridOf(parts)
        if (live.scene === now.act) {
          took += 1
          const by = differ(last, grid)
          if (by > (isPopping ? 900 : isBig ? 300 : 260)) expect([now, t, took, by]).toBe('no jump')
        }
        last = grid
      })
      expect([now, t, took <= 16, live.scene, live.silly]).toEqual([now, t, true, next, undefined])
    }
  }
})

test('the rain cloud is gray all over, also its two small ones beside a wide hat', () => {
  const rains = SILLIES.findIndex(({ name }) => name === 'Gets rained on')
  const PALE = '#c9d6ce'
  for (const hat of [undefined, ...THERE_IS.hat]) {
    for (let computer = 0; computer < COMPUTERS; computer++) {
      const parts = frame('think', 99, computer, undefined, { helpers: [], room: 0 }, 0, undefined, false, { silly: { which: rains, t: 40, into: 1 }, outfit: { ...(hat !== undefined && { hat }) } })
      const grid = gridOf(parts)
      const [side = 0, top = 0] = parts.findLast(([, , w, , color]) => w === 24 && color === '#d97757') ?? []
      const ink = inks.get(PALE)
      // Beside his head and over it, where nothing else is that color.
      const pale = Array.from({ length: top * 30 }, (_, i) => grid[Math.floor(i / 30) * WIDTH + side - 18 + (i % 30)]).filter(one => one === ink)
      // Some hats have a little of that color themselves.
      const own = frame('pause', 0, computer, undefined, { helpers: [], room: 0 }, 0, undefined, false, { isResting: true, beat: 0, outfit: { ...(hat !== undefined && { hat }) } })
      const has = gridOf(own)
      const its = Array.from({ length: top * 30 }, (_, i) => has[Math.floor(i / 30) * WIDTH + side - 18 + (i % 30)]).filter(one => one === ink)
      expect([hat, computer, pale.length <= its.length]).toEqual([hat, computer, true])
    }
  }
})

test('it only comes once he has thought for a few seconds, while somebody looks, if he is to, and again after a good while', () => {
  const when = (now: Partial<Doing>, isWatched = true): number[] => {
    const live = begin(at(now))
    const starts: number[] = []
    for (let i = 0, was = false; i < 1500; i++) {
      step(live, isWatched)
      const is = live.silly !== undefined
      if (is && !was) starts.push(Math.round(i / 3))
      was = is
    }
    return starts
  }
  for (const now of EVERYWHERE) {
    const [first = 0, second = 0] = when(now)
    expect([now, first >= 40 && first <= 45, second - first >= 200]).toEqual([now, true, true])
    // Never when nobody is there to see it, and not without being told to.
    expect(when(now, false)).toEqual([])
    expect(when({ act: now.act })).toEqual([])
  }
  // What takes a desk doesn't come up without one, nor something that another version knows.
  expect([when({ act: 'ponder', silly: 0 }), when({ silly: 99 }), when({ silly: -1 })]).toEqual([[], [], []])
  // Nor in a think that is soon over, or while he does anything else.
  const quick = begin(at({ silly: 2 }))
  for (let i = 0; i < 40; i++) {
    hear(quick, at({ act: i % 2 === 0 ? 'read' : 'think', silly: 2 }))
    play(quick, 60, () => expect(quick.silly).toBe(undefined))
  }
  for (const act of ['reply', 'pause', 'idle', 'team'] as const) expect(when({ act, silly: 1 })).toEqual([])
})

test('clicked in the middle of it, he puts it away and smiles, and nothing comes over his smile', () => {
  for (const now of EVERYWHERE.filter(({ computer }) => computer % 2 === 0)) {
    const live = thinker(now)
    live.silly = { which: now.silly, t: 20 }
    let parts = step(live)
    // Somewhere on him, wherever that is now.
    const [x = 0, y = 0, , h = 0] = parts.find(([, , w, , color]) => w === 24 && color === '#d97757') ?? []
    press(live, 0, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: (x + 1) / PER_COLUMN, y: (y + h - 1) / PER_ROW } } as never, () => parts)
    live.untilSilly = Math.max(live.untilSilly, 0)
    let smiled = 0
    play(live, 90, drawn => {
      parts = drawn
      const isSmiling = drawn.filter(([, , w, tall, color]) => w === 2 && tall === 2 && color === '#1f1e1d').length >= 6
      smiled += Number(isSmiling)
      if (isSmiling) expect(live.silly).toBe(undefined)
    })
    expect([now, smiled > 15]).toEqual([now, true])
  }
})

test('a message, something else to wear, and motion turned down in the middle of it all just end it', () => {
  for (const which of [0, 1, 2, 3, 4, 5]) {
    const busy = thinker({ silly: which, mail: [{ id: 2, way: 'out' }] })
    busy.silly = { which, t: 20 }
    hear(busy, at({ silly: which, mail: [{ id: 2, way: 'out' }, { id: 3, way: 'in' }] }))
    let hasBoth = false
    play(busy, 60, () => void (hasBoth ||= busy.silly !== undefined && busy.show !== undefined && busy.show.t > 5))
    expect([hasBoth, busy.show !== undefined]).toEqual([false, true])

    const dressing = thinker({ silly: which })
    dressing.silly = { which, t: 20 }
    dressing.wants = { ...dressing.wants, him: { hat: 'crown' } }
    play(dressing, 60, () => {
      if (dressing.swap !== undefined) expect(dressing.silly).toBe(undefined)
    })
    expect(dressing.outfit).toEqual({ hat: 'crown' })

    const still = thinker({ silly: which })
    still.silly = { which, t: 20 }
    const parts = step(still, true, true)
    expect([still.silly, isWell(parts)]).toEqual([undefined, true])
    expect(isMoving(still)).toBe(false)
  }
})

// ---- What becomes of his dots ----

const [INK, PALE, LINE, CLAY] = ['#1f1e1d', '#c9d6ce', '#9aa8a0', '#d97757']
const nth = (id: string): number => SILLIES.findIndex(one => one.id === id)
/** Him `t` into one of them, or only thinking if there is none, with the loop of his plain thought at `plain`. */
const during = ({ act, computer }: { act: Act; computer: number }, plain: number, id?: string, t = 0): Part[] =>
  frame(act === 'ponder' ? 'ponder' : 'think', plain, computer, undefined, { helpers: [], room: 0 }, 0, undefined, false, id === undefined ? {} : { silly: { which: nth(id), t, into: 1 } })
const dotsIn = (parts: readonly Part[], ink: string): Part[] => parts.filter(([, , w, h, color]) => w === 3 && h === 3 && color === ink)
const meet = ([x, y, w, h]: Part, [x2, y2, w2, h2]: Part): boolean => x < x2 + w2 && x2 < x + w && y < y2 + h2 && y2 < y + h
/** At each computer and on his feet. */
const SEATS = EVERYWHERE.filter(({ silly }) => silly === nth('juggle'))
/** Every third of a tenth of a second, as it is drawn. */
const momentsOf = (id: string): number[] => Array.from({ length: (SILLIES[nth(id)]?.lasts ?? 0) * 3 }, (_, i) => i / 3)

test('there are always three dots as he juggles, each in the bubble, in one of his hands or in the air, and they never meet', () => {
  const caught = [0, 1, 2].map(() => new Set<unknown>())
  let throws = 0
  for (const t of momentsOf('juggle')) {
    const all = [0, 1, 2].map(i => whereIs(i, t))
    all.forEach(({ from, to, p }, i) => {
      expect([t, i, p >= 0 && p <= 1]).toEqual([t, i, true])
      if (from === to && from !== 'bubble') caught[i]?.add(from)
      if (from !== to && from !== 'bubble' && to !== 'bubble' && p < 0.02) throws += 1
    })
    const held = all.flatMap(({ from, to }) => (from === to && from !== 'bubble' ? [from] : []))
    expect([t, new Set(held).size]).toEqual([t, held.length])
  }
  // Each of them is thrown by both his hands, four times in all.
  expect([caught.map(hands => hands.size), throws]).toEqual([[2, 2, 2], 12])
  for (const seat of SEATS) {
    for (const t of momentsOf('juggle').filter(t => t >= 6 && t < 80)) {
      const parts = during(seat, t, 'juggle', t)
      const dots = dotsIn(parts, LINE)
      const isApart = dots.every((one, i) => dots.slice(i + 1).every(other => !meet(one, other)))
      // His thought is there all the time, over his head.
      const bubble = parts.find(([, , w, h, color]) => w === 24 && h >= 6 && color === PALE)
      expect([seat.computer, t, dots.length, isApart, bubble !== undefined]).toEqual([seat.computer, t, 3, true, true])
      // One in his hand lies right on top of it.
      const arms = parts.filter(([, , w, h, color]) => (w === 5 || w === 4) && h === 4 && color === CLAY)
      ;[0, 1, 2].forEach(i => {
        const { from, to } = whereIs(i, t)
        const [x = 0, y = 0] = dots[i] ?? []
        if (from === to && from !== 'bubble') expect([seat.computer, t, i, arms.some(([left, top, w]) => top === y + 3 && x >= left && x + 3 <= left + w)]).toEqual([seat.computer, t, i, true])
      })
    }
  }
})

test('with every puff there are more dots in his bubble, all of them inside, until it pops and they drop', () => {
  const { lasts = 0 } = SILLIES[nth('blow')] ?? {}
  const many = momentsOf('blow').map(crammed)
  const puffs = [...new Set(many)]
  expect([many[0], Math.max(...many), many.every((n, i) => n >= (many[i - 1] ?? 0)), puffs.length > 12]).toEqual([3, 27, true, true])
  // He stops for breath in between, with more each time.
  const rests = puffs.filter(n => many.filter(one => one === n).length >= 6)
  expect(rests.length).toBe(4)
  for (const seat of SEATS) {
    let popped = 0
    for (const t of momentsOf('blow')) {
      const parts = during(seat, t, 'blow', t)
      const dots = dotsIn(parts, INK)
      const sides = parts.filter(([, y, w, h, color]) => color === PALE && w > 18 && h > 5 && y < 20)
      const [left, right, top, low] = [Math.min(...sides.map(([x]) => x)), Math.max(...sides.map(([x, , w]) => x + w)), Math.min(...sides.map(([, y]) => y)), Math.max(...sides.map(([, y, , h]) => y + h))]
      const edge = dots.length > 3 ? 0.5 : 0
      if (!dots.every(([x, y]) => x >= left + edge && x + 3 <= right - edge && y >= top + edge && y + 3 <= low - edge)) expect([seat.computer, t]).toBe('with every dot in his bubble')
      if (dotsIn(parts, LINE).length === 27) popped += 1
      if (t > 46 && t < lasts - 8) expect([seat.computer, t, dots.length]).toEqual([seat.computer, t, 0])
    }
    expect([seat.computer, popped >= 9]).toEqual([seat.computer, true])
  }
})

test('he thinks on as he gets tangled and rained on: the dots are those of his plain thought all the while', () => {
  for (const id of ['tangle', 'rain']) {
    for (const seat of SEATS) {
      for (const from of [0, 5, 13, 22, 40]) {
        for (const t of momentsOf(id)) {
          const plain = from + Math.floor(t)
          const [dots, usual] = [new Set(dotsIn(during(seat, plain, id, t), INK).map(String)), dotsIn(during(seat, plain), INK).map(String)]
          if (dots.size !== usual.length || !usual.every(one => dots.has(one))) expect([id, seat.computer, from, t, [...dots]]).toEqual([id, seat.computer, from, t, usual])
        }
      }
    }
  }
})

test('wherever the loop of his plain thought is, these four begin with just what is there and end with what comes next', () => {
  for (const id of ['juggle', 'blow', 'tangle', 'rain']) {
    const { lasts = 0 } = SILLIES[nth(id)] ?? {}
    for (const seat of SEATS) {
      /** His thought alone: all that is over his head. */
      const over = (parts: Part[]): string => {
        const [, head = 0] = parts.findLast(([, , w, , color]) => w === 24 && color === CLAY) ?? []
        return String(gridOf(parts.filter(([x]) => x < 54)).slice(0, head * WIDTH))
      }
      for (let plain = 0; plain < 32; plain++) {
        expect([id, seat.computer, plain, over(during(seat, plain, id, 0)) === over(during(seat, plain)), over(during(seat, plain + lasts, id, lasts)) === over(during(seat, plain + lasts))]).toEqual([id, seat.computer, plain, true, true])
      }
    }
  }
})

// ---- In a terminal ----

/** Draws as he is drawn there, and puts it back for whoever is next. */
const coarsely = <T,>(style: Style, draw: () => T): T => {
  Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
  try {
    return draw()
  } finally {
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
  }
}
/** Where he may be as he thinks. On the giant keyboard he stands on either of two keys. */
const PLACES: readonly { name: string; computer?: number; beat?: number }[] = [{ name: 'on his feet' }, ...Array.from({ length: COMPUTERS }, (_, computer) => ({ name: computerAt(computer).id, computer })), { name: 'on the other key', computer: HOPPER, beat: 8 }]
type Place = (typeof PLACES)[number]
const HATS = [undefined, ...Object.keys(CAPS)]
/** Him there, `t` into it. */
const thinks = ({ computer, beat = 0 }: Place, hat: string | undefined, t: number, more: Between = {}, down = 0): Part[] =>
  frame(computer === undefined ? 'ponder' : 'think', Math.floor(t), computer ?? 0, { act: 'code', t: 50 }, { helpers: [], room: 0 }, down, undefined, false, { beat, outfit: { ...(hat !== undefined && { hat }) }, ...more })
/** Every character of a frame, by its row and column, with its two colors. */
const charactersOf = (parts: readonly Part[], style: Style): string[][] => cells(parts, 0, style).map(row => row.flatMap(({ text, color, backgroundColor }: Run) => [...text].map(one => (one === ' ' && backgroundColor === undefined ? '' : `${one} ${color} ${backgroundColor}`))))
/** The color of every dot of one, two across and two or four down. */
const dotsOf = (parts: readonly Part[], style: Style): (string | undefined)[][] =>
  cells(parts, 0, style).flatMap(row => [0, 2].map(j => row.flatMap(({ text, color, backgroundColor }) => [...text].flatMap(one => [0, 1].map(i => ((BLOCKS.indexOf(one) >> (j * 2 + i)) & 1) === 1 ? color : backgroundColor)))))
/** Where he is himself: his left side and the top of his head. */
const himIn = (parts: readonly Part[]): Part => parts.findLast(([, , w, h, color]) => w === 24 && h > 8 && color === CLAY) ?? [0, 0, 0, 0, '']
/** Where the bubble is, by its characters: the first column and row, and how many there are each way. All that is as pale and over where his arms are, to the left of the middle of him, is his thought. */
const bubbleIn = (parts: readonly Part[], style: Style): { column: number; row: number; wide: number; tall: number; is: string } => {
  const [side, head] = himIn(parts)
  const all = charactersOf(parts, style).slice(0, Math.ceil(head / 8)).flatMap((row, j) => row.flatMap((one, i) => (i * 4 < side + 12 && one.includes(PALE) ? [[i, j, one] as const] : [])))
  const [column, row] = [Math.min(...all.map(([i]) => i)), Math.min(...all.map(([, j]) => j))]

  return { column, row, wide: Math.max(...all.map(([i]) => i)) + 1 - column, tall: Math.max(...all.map(([, j]) => j)) + 1 - row, is: JSON.stringify(all.map(([i, j, one]) => [i - column, j - row, one])) }
}
/** What it is in dots, half a character each. */
const spelledIn = (parts: readonly Part[], style: Style): string => {
  const { column, row } = bubbleIn(parts, style)

  return dotsOf(parts, style).slice(row * 2, row * 2 + 4).map(line => line.slice(column * 2, column * 2 + 10).map(dot => (dot === PALE ? '.' : dot === INK ? 'o' : ' ')).join('')).join('|')
}
/** The bubble with nothing in it, and with one dot, two and three. */
const EMPTY = '..........|..........|..........|     ..   '
const SPELLED = ['..........|.oo.......|..........|     ..   ', '..........|.oo.oo....|..........|     ..   ', '..........|.oo.oo.oo.|..........|     ..   ']

test('in a terminal his thought is the same whole bubble in every frame, wherever he is and whatever he wears', () => {
  for (const style of STYLES) {
    const seen = new Map<string, string>()
    const places = new Set<string>()
    for (const place of PLACES) {
      for (const hat of HATS) {
        for (let t = 0; t < 32; t++) {
          const parts = coarsely(style, () => thinks(place, hat, t))
          const { column, row, wide, tall, is } = bubbleIn(parts, style)
          // A whole box, a tail, and dots that are all as large and as far apart.
          const dots = spelledIn(parts, style)
          if (dots !== SPELLED[[0, 1, 2, 1][Math.floor(t / 8)] ?? 0] || wide !== 5 || tall !== 2) expect([style, place.name, hat, t, dots]).toBe('whole')
          seen.set(is, dots)
          places.add(`${place.name} ${hat} ${column} ${row}`)
        }
      }
    }
    // Not a character is different but for the dots, and it never moves while he thinks.
    expect([style, seen.size, new Set(seen.values()).size, places.size]).toEqual([style, 3, 3, PLACES.length * HATS.length])
  }
})

test('there it is the same over a letter that takes him long, at every computer', () => {
  for (const style of STYLES) {
    for (const place of PLACES.filter(({ computer }) => computer !== undefined)) {
      for (const hat of HATS) {
        for (const [turn, isGetting] of LETTER.turns.flatMap(({ id }) => [[id, false], [id, true]] as const)) {
          const reads = coarsely(style, () => frame('think', 40, place.computer ?? 0, { act: 'code', t: 50 }, { helpers: [], room: 0 }, 0, undefined, false, { beat: place.beat ?? 0, outfit: { ...(hat !== undefined && { hat }) }, show: { way: turn, isGetting, age: 200, t: 40, over: 1, read: 75, line: 75 } }))
          // How long it has been there is up to the letter, so it may have one dot, two or three.
          const usual = [0, 8, 16].map(t => JSON.stringify(bubbleIn(coarsely(style, () => thinks(place, hat, t)), style)))
          expect([style, place.name, hat, turn, isGetting, usual.includes(JSON.stringify(bubbleIn(reads, style)))]).toEqual([style, place.name, hat, turn, isGetting, true])
        }
      }
    }
  }
})

test('there it hangs up to his left, close by, never over his hat or right beside it, and on the screen, also with the largest hat there can be', () => {
  const [block, brim] = [Array.from({ length: 4 }, () => 'v'.repeat(16)), ['....vvvvvvvv....', 'vvvvvvvvvvvvvvvv', 'vvvvvvvvvvvvvvvv']]
  Object.assign(CAPS, { block: cap('A block', block, undefined), brim: cap('A thick brim', brim, undefined) })
  try {
    for (const style of STYLES) {
      for (const place of PLACES) {
        for (const hat of [...HATS, 'block', 'brim']) {
          const parts = coarsely(style, () => thinks(place, hat, 20))
          const { column, row, wide, tall } = bubbleIn(parts, style)
          const [side, head] = himIn(parts)
          const about = [style, place.name, hat, column, row]
          // Its right end is at his left side or a character before that, and its tail ends no more than a character over his head.
          const [right, low] = [(column + wide) * 4, (row + tall) * 8]
          // For a block as large as that there is no more room at the very left.
          if (hat !== 'block') expect([...about, wide, tall, right <= side + 2 && right >= side - 6, low <= head && low >= head - 16]).toEqual([...about, 5, 2, true, true])
          const worn = parts.filter(([, , , , color]) => /[A-F]/.test(color))
          const body = parts.filter(([x, y, , , color]) => color === PALE && x < side && y < head)
          expect([...about, body.length > 0 && body.every(([x, y]) => x >= 0 && y >= 0)]).toEqual([...about, true])
          if (hat !== 'block') expect([...about, worn.some(([x, y, w, h]) => body.some(one => meet(one, [x - 2, y, w + 4, h, ''])))]).toEqual([...about, false])
        }
      }
    }
  } finally {
    for (const name of ['block', 'brim']) delete CAPS[name]
  }
})

test('there it comes up from its tail in a few steps, each a part of the next, and stays on whole characters as he bobs', () => {
  for (const style of STYLES) {
    const at = (size: number): Set<string> => new Set(dotsOf(coarsely(style, () => drawnBy(() => thought(24, 28, 16, size))), style).flatMap((row, y) => row.flatMap((dot, x) => (dot === undefined ? [] : [`${x} ${y}`]))))
    const steps = [0, 1, 2, 3, 4, 5, 6].map(i => at(i / 6))
    expect([style, steps.map(({ size }) => size)]).toEqual([style, [0, 2, 14, 14, 32, 32, 32]])
    steps.forEach((step, i) => expect([style, i, [...(steps[i - 1] ?? [])].every(one => step.has(one))]).toEqual([style, i, true]))
    // As he comes up from behind the message box he goes a little too far first.
    for (const place of PLACES) {
      const [still, ...others] = [0, -1.5, -0.5, 1, 2.5].map(down => coarsely(style, () => bubbleIn(thinks(place, 'crown', 20, {}, down), style)))
      others.forEach(one => expect([style, place.name, one]).toEqual([style, place.name, still]))
    }
  }
})

test('there what hops out of the phone ends up as that bubble, and the phone is gone from under it by then', () => {
  for (const style of STYLES) {
    for (const hat of HATS) {
      const at = (t: number): Part[] => coarsely(style, () => thinks({ name: 'on his feet' }, hat, 0, { phone: { t, gone: 0 }, aloft: t < LANDS ? 0 : 1 }))
      const plain = bubbleIn(coarsely(style, () => thinks({ name: 'on his feet' }, hat, 0)), style)
      expect([style, hat, bubbleIn(at(LANDS), style)]).toEqual([style, hat, plain])
      let last: Part | undefined
      for (let t = 5; t < LANDS; t += 1 / 3) {
        const parts = at(t)
        const pale = parts.filter(([x, , , , color]) => color === PALE && x < 40)
        const [left, top] = [Math.min(...pale.map(([x]) => x)), Math.min(...pale.map(([, y]) => y))]
        const now: Part = [left, top, Math.max(...pale.map(([x, , w]) => x + w)) - left, Math.max(...pale.map(([, y, , h]) => y + h)) - top, PALE]
        // It is there all the while, only ever goes up, and no more than a character and a half at once.
        expect([style, hat, t, pale.length > 0, last === undefined || (now[1] <= last[1] && last[1] - now[1] <= 12 && Math.abs(now[0] - last[0]) <= 4)]).toEqual([style, hat, t, true, true])
        // Once it is off the screen of the phone it is over it, and clear of his hat.
        if (now[1] + now[3] <= 24) expect([style, hat, t, parts.some(([x, y, w, , color]) => color === '#7f958a' && x < 20 && w === 12 && y < now[1] + now[3])]).toEqual([style, hat, t, false])
        expect([style, hat, t, parts.some(one => /[A-F]/.test(one[4]) && pale.some(other => meet(one, other)))]).toEqual([style, hat, t, false])
        last = now
      }
    }
  }
})

/** Where his screen begins, or a frame around it. */
const screenAt = ({ computer }: Place): number => (computer === undefined ? WIDTH : computerAt(computer).place.glass[0] + 10)
const juggles = (place: Place, hat: string | undefined, t: number, into = 1): Part[] => thinks(place, hat, t, { silly: { which: nth('juggle'), t, into } })
const ballsIn = (parts: readonly Part[], place: Place): Part[] => parts.filter(([x, , w, h, color]) => color === BLUE && w === 4 && h === 4 && x < screenAt(place))
/** What is wrong with where his three dots are in a frame, if anything. */
const faultsIn = (parts: readonly Part[], place: Place, style: Style): string[] => {
  const balls = ballsIn(parts, place)
  const [side, head] = himIn(parts)
  const worn = parts.filter(([, , , , color]) => /[A-F]/.test(color))
  const pale = parts.filter(([x, y, , , color]) => color === PALE && x < side + 2 && y < head)
  const dots = dotsOf(parts, style).reduce((sum, row) => sum + row.slice(0, Math.floor(screenAt(place) / 2)).filter(dot => dot === BLUE).length, 0)

  return [
    ...(balls.some((one, i) => balls.slice(i + 1).some(other => meet([one[0], one[1], 5, 4, ''], [other[0], other[1], 5, 4, '']))) ? ['two in one place'] : []),
    ...(balls.some(one => meet(one, [side, head, 24, 16, ''])) ? ['over his face'] : []),
    ...(balls.some(one => worn.some(other => meet(one, other))) ? ['over his hat'] : []),
    ...(balls.some(one => pale.some(other => meet(one, other))) ? ['in the bubble'] : []),
    ...(balls.some(([x, y]) => x < 0 || y < 0) ? ['off the screen'] : []),
    // Each is two dots by one, whatever is around it.
    ...(dots !== balls.length * 2 ? ['cut'] : []),
  ]
}

test('there he juggles all three over his head, from hand to hand, never over his face, his hat or the bubble, and that stays as it is', () => {
  const wrong = new Set<string>()
  for (const style of STYLES) {
    for (const place of PLACES) {
      for (const hat of HATS) {
        const about = `${style} ${place.name} ${hat}`
        const { is: bare } = bubbleIn(coarsely(style, () => juggles(place, hat, 40)), style)
        let [lost, longest, most, left, right] = [0, 0, 0, 0, 0]
        // In blocks every ball is on the same dots, so a few of the frames will do.
        for (const t of momentsOf('juggle').filter((_, i) => style === 'quarters' || i % 4 === 0)) {
          const parts = coarsely(style, () => juggles(place, hat, t))
          faultsIn(parts, place, style).forEach(fault => wrong.add(`${about} at ${t}: ${fault}`))
          const { is, wide, tall } = bubbleIn(parts, style)
          const [balls, dots] = [ballsIn(parts, place), spelledIn(parts, style)]
          // They leave it one by one and come back one by one, and it is whole all the while.
          if (t >= 12 && t < 74 && (![EMPTY, ...SPELLED].includes(dots) || dots.split('oo').length - 1 + balls.length > 3)) wrong.add(`${about} at ${t}: the bubble is ${dots}`)
          if (t < 24 || t >= 60) continue
          if (is !== bare || dots !== EMPTY || wide !== 5 || tall !== 2) wrong.add(`${about} at ${t}: the bubble is ${dots}`)
          lost = balls.length < 2 ? lost + 1 : 0
          longest = Math.max(longest, lost)
          most = Math.max(most, balls.length)
          // Over his head from one side to the other, and his hands go up for them, but not at once.
          const [side] = himIn(parts)
          const arms = parts.filter(([, , w, h, color]) => (w === 5 || w === 4) && h === 4 && color === CLAY)
          const [one, other] = [arms.find(([x]) => x < side), arms.findLast(([x, , w]) => x + w > side + 24)]
          left = Math.max(left, one === undefined || other === undefined ? 0 : other[1] - one[1])
          right = Math.max(right, one === undefined || other === undefined ? 0 : one[1] - other[1])
        }
        // None is out of sight for longer than a moment, a third of a second.
        if (longest > 10 || most !== 3 || left < 3 || right < 3) wrong.add(`${about}: ${longest} frames with fewer than two, ${most} at most, hands ${left} and ${right}`)
      }
    }
  }
  expect([...wrong].slice(0, 12)).toEqual([])
})

test('there he puts all three back as he is called away, one after the other, wherever they are', () => {
  const wrong = new Set<string>()
  for (const place of PLACES) {
    for (const hat of [undefined, 'crown', 'top']) {
      for (let t = 0; t < 86; t += 2) {
        let last = 3
        for (let i = 1; i <= 12; i++) {
          const parts = coarsely('quarters', () => juggles(place, hat, t, (1 + Math.cos((i / 12) * Math.PI)) / 2))
          faultsIn(parts, place, 'quarters').forEach(fault => wrong.add(`${place.name} ${hat} at ${t}, ${i} later: ${fault}`))
          last = ballsIn(parts, place).length
        }
        if (last > 0) wrong.add(`${place.name} ${hat} at ${t}: ${last} left`)
        const [plain, back] = [thinks(place, hat, t), juggles(place, hat, t, 0)].map((_, i) => bubbleIn(coarsely('quarters', () => (i === 0 ? thinks(place, hat, t) : juggles(place, hat, t, 0))), 'quarters'))
        if (JSON.stringify(plain) !== JSON.stringify(back)) wrong.add(`${place.name} ${hat} at ${t}: not his plain thought`)
      }
    }
  }
  expect([...wrong].slice(0, 12)).toEqual([])
})

// ---- Which one, and how often ----

const nameOf = (which = -1): string => SILLIES[which]?.name ?? 'none'

test('a working word of the terminal gets the one that goes with it, and any other word, or none, just any', () => {
  const wanted = { Flibbertigibbeting: 'Spins', Smooshing: 'Bonks', Bamboozling: 'Gets tangled', Noodling: 'Gets tangled', Juggling: 'Juggles', Marinating: 'Gets rained on', Percolating: 'Blows it up' }
  for (const [word, name] of Object.entries(wanted)) {
    for (let i = 0; i < 20; i++) expect([word, nameOf(sillyFor('think', word)).startsWith(name)]).toEqual([word, true])
    expect(sillyFor('think', word.toLowerCase())).toBe(sillyFor('think', word))
  }
  for (const word of ['Thinking', 'Creating notes.md', 'Working', '', undefined]) {
    const all = new Set(Array.from({ length: 300 }, () => sillyFor('think', word)))
    expect([word, all.size, all.has(undefined)]).toEqual([word, SILLIES.length, false])
  }
  // On his feet there is no desk to bonk, whatever the word.
  for (const word of ['Smooshing', undefined]) expect(new Set(Array.from({ length: 300 }, () => sillyFor('ponder', word))).has(0)).toBe(false)
})

test('about one think in six is a silly one, or as many as were picked', () => {
  const many = (dials: Dials): number => Array.from({ length: 6000 }, () => maybeSilly(sillyChance(dials), 'think')).filter(which => which !== undefined).length
  const inSix = many({})
  expect(inSix > 800 && inSix < 1200).toBe(true)
  const inTwo = many({ silly: 2 })
  expect(inTwo > 2800 && inTwo < 3200).toBe(true)
  expect([many({ silly: 'never' }), many({ silly: 1 })]).toEqual([0, 6000])
})

test('each think is silly or not from beginning to end, nothing else ever is, and the desktop’s own words are not looked at', async ($, on) => {
  const seen: Doing[] = []
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1), version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  engine(on)
  let thinks = 0
  let sillies = 0
  for (let i = 0; i < 150; i++) {
    const from = seen.length
    await $.turn.start({ text: 'Juggling', turnId: `t${i}` })
    await $.tool.call({ tool: 'Bash', command: 'ls' })
    for await (const piece of $.turn.step({ turnId: `t${i}`, index: 0, model: 'm', messageCount: 1 })) void piece
    await $.turn.complete({ turnId: `t${i}`, answer: 'x', durationMs: 1, isAborted: false, reason: 'answer' })
    let before: Doing | undefined
    for (const now of seen.slice(from)) {
      const isThinking = now.act === 'think' || now.act === 'ponder'
      if (!isThinking) expect(now.silly).toBe(undefined)
      // Whatever he did in between may have been too quick to be told of, but then he thinks over something else.
      const isSame = before?.act === now.act && before.task === now.task
      if (isThinking && isSame) expect(now.silly).toBe(before?.silly)
      if (isThinking && !isSame) {
        thinks += 1
        sillies += Number(now.silly !== undefined)
      }
      before = now
    }
  }
  expect([thinks > 250, sillies > thinks / 12, sillies < thinks / 3]).toEqual([true, true, true])
})

function engine(on: On): void {
  mock.clock(on, { now: 1_000_000 })
  on('agent.list', () => ({ value: [] }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => ({ result: {} }))
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: 'Hello' } as never
    return { turnId: e.turnId, index: e.index, answer: 'Hello', toolUses: [], stopReason: 'end_turn', usage: null } as const
  })
}
