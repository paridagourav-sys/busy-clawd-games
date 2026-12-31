import { expect } from 'claude-code/testing'

import type { Doing, Everyone, Look as Outfit, Spent } from '../types'
import { STILL_BAR } from './bar'
import { CAPS } from './caps'
import { cells, STYLES } from './cells'
import type { Style } from './cells'
import { greet, press, step } from './clicks'
import { begin, betweenOf, dropOf, FRAMES_PER_TICK, hear, idleOf, isMoving, isTypingAway, move, stillOf, stillTimeOf, tick, timeOf } from './motion'
import type { Live } from './motion'
import { STILL_PAGE, zeds } from './nap'
import { test } from './patient'
import { CLAY, drawnBy, GOLD, GRAY, HAND, HEIGHT, INK, LEFT, paint, PALE, PAPER, WIDTH } from './pixels'
import { deliver } from './post'
import { COMPUTERS, frame, HELPER_WIDTH, PER_COLUMN, PER_ROW } from './scenes'
import type { Part, Scene } from './scenes'
import { untilText } from './spent'
import { everyoneFrom, NOBODY, THERE_IS } from './wardrobe'

const HOUR = 3_600_000
const NOW = new Date(2026, 11, 27, 14, 20).getTime()
const UNTIL = new Date(2026, 11, 27, 16, 5).getTime()
const ALL = Array.from({ length: COMPUTERS }, (_, computer) => computer)
const BIG = 2

const doing = (act: Doing['act'], more: Partial<Doing> = {}): Doing => ({ act, task: 'reply', computer: BIG, helpers: [], born: 9, ...more })
const spent = (more: Partial<Spent> = {}): Spent => ({ how: 'slump', isAtDesk: true, from: NOW - HOUR, until: UNTIL, ...more })
const out = (more: Partial<Spent> = {}, rest: Partial<Doing> = {}): Doing => doing('spent', { spent: spent(more), ...rest })
const WAYS: readonly [string, Partial<Spent>][] = [['slump', {}], ['slump', { isAtDesk: false }], ['nightcap', { how: 'nightcap' }], ['bar', { how: 'bar' }]]

/** Plays him the way `clawd.tsx` does, frame by frame, with a clock of his own. */
type Film = { live: Live; tell: (now: Doing) => void; set: (ms: number) => void; click: () => void; now: () => Part[]; play: (frames: number, see?: (parts: Part[], live: Live, isDrawn: boolean) => void) => Part[] }
const film = (from: Doing, { room = 0, isStill = false, wears = NOBODY }: { room?: number; isStill?: boolean; wears?: Everyone } = {}): Film => {
  let clock = NOW
  let i = 0
  const live = begin(from, wears, undefined, undefined, undefined, clock)
  Object.assign(live.lids, { next: Number.POSITIVE_INFINITY })
  live.untilIdle = Number.POSITIVE_INFINITY
  const now = (): Part[] => {
    greet(live, isStill)
    const shown = isStill && live.shown !== undefined ? { act: live.shown.act, t: live.shown.act === 'zeds' ? STILL_PAGE : 18 } : live.shown

    return frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, shown, { helpers: live.helpers, room }, dropOf(live), isStill ? undefined : idleOf(live), false, isStill ? stillOf(live) : betweenOf(live))
  }

  return {
    live,
    now,
    tell: next => hear(live, next),
    set: ms => void (live.now = clock = ms),
    click: () => press(live, room, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: (room * HELPER_WIDTH + LEFT + 24) / PER_COLUMN, y: 39 / PER_ROW } } as never, now),
    play: (frames, see) => {
      for (const end = i + frames; i < end; ) {
        clock += 1000 / 30
        live.now = clock
        if (++i % FRAMES_PER_TICK === 0) tick(live, !isStill)
        deliver(live, room, isStill)
        move(live, room, isStill)
        step(live, isStill)
        // As `clawd.tsx` has it while somebody may be looking.
        see?.(now(), live, i % FRAMES_PER_TICK === 0 || isMoving(live) || isTypingAway(live))
      }
      return now()
    },
  }
}
/** What there is to see of a drawing, a color for each half of his pixels. */
const dotsOf = (parts: readonly Part[], width = WIDTH): (string | undefined)[] => {
  const dots: (string | undefined)[] = Array.from({ length: width * 2 * HEIGHT * 2 })
  for (const [x, y, w, h, color] of parts) for (let j = Math.round(y * 2); j < Math.round((y + h) * 2); j++) dots.fill(color, j * width * 2 + Math.round(x * 2), j * width * 2 + Math.round((x + w) * 2))
  return dots
}
/** The color there at some place in his own space. */
const at = (dots: readonly (string | undefined)[], x: number, y: number): string | undefined => dots[Math.round(y * 2) * WIDTH * 2 + Math.round((x + LEFT) * 2)]
const isInside = (parts: readonly Part[], width = WIDTH): boolean => parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= HEIGHT)
const differ = (a: readonly Part[], b: readonly Part[]): number => {
  const [one, other] = [dotsOf(a), dotsOf(b)]
  return one.reduce((sum, dot, i) => sum + (dot === other[i] ? 0 : 0.25), 0)
}
/** His own space from here to there, and how much of it is him. */
const himIn = (dots: readonly (string | undefined)[], from: readonly [number, number], to: readonly [number, number]): number => {
  let many = 0
  for (let y = from[1]; y < to[1]; y++) for (let x = from[0]; x < to[0]; x++) if ([CLAY, HAND].includes(at(dots, x, y) ?? '')) many += 1
  return many
}
/** A page on its way up, with a bit of the desk between it and the next, and the most that changes then from one picture to the next. */
const isTurning = (parts: readonly Part[]): boolean => parts.some(([, , w, h, color]) => w >= 32 && w <= 36 && h <= 2 && color === PALE)
const A_PAGE = 560
const zsIn = (parts: readonly Part[]): number => parts.filter(([, , w, h, color]) => w === 1 && h === 1 && color === INK).length
const hasClock = (parts: readonly Part[]): boolean => parts.some(([, , w, , color]) => w === 25 && color === GRAY)
/** The bars of a single letter are as wide, but they are on his screen. */
const shutEyes = (parts: readonly Part[]): number => parts.filter(([x, , w, h, color]) => w === 4 && h === 1 && color === INK && x < LEFT + 44).length
const openEyes = (parts: readonly Part[]): number => parts.filter(([, , w, h, color]) => w === 2 && h === 4 && color === INK).length

// ---- Asleep ----

/** Where he lies at each computer, and on the message box: the box he is, as the owner chose it. */
const LIES: readonly (readonly [x: number, y: number, w: number, h: number])[] = [[17, 33, 27, 11], [5, 29, 27, 11], [14, 31, 28, 11], [17, 36, 27, 11], [11, 24, 27, 11]]
/** The keys, or the lid, in front of him there: from where to where, and how far his arms may reach over it. */
const KEYS: readonly (readonly [x: number, y: number, x2: number, y2: number, over: number])[] = [[40, 41, 84, 48, 0], [2, 40, 41, 48, 0], [4, 42, 44, 48, 1], [34, 44, 50, 48, 0], [6, 32, 38, 46, 6]]

test('asleep he is the same box at each computer, and what he lies on is never behind him', () => {
  for (const computer of ALL) {
    const { play, live } = film(out({}, { computer }))
    const [x = 0, y = 0, w = 0, h = 0] = LIES[computer] ?? []
    const [left = 0, top = 0, right = 0, low = 0, over = 0] = KEYS[computer] ?? []
    const breaths = new Set<number>()
    play(300, parts => {
      const dots = dotsOf(parts)
      // His sides: the left one from under where his top gives way, and the right one from above the arm he leans over.
      const [lower, higher] = [y + 6, y + 4]
      expect([computer, at(dots, x, lower), at(dots, x + w - 1, higher), at(dots, x - 1, lower) === CLAY, at(dots, x + w, higher) === CLAY]).toEqual([computer, CLAY, CLAY, false, false])
      breaths.add([1, 0].find(up => at(dots, x + w - 2, y - up) === CLAY) ?? -1)
      expect([computer, himIn(dots, [left, top + over], [right, low]), himIn(dots, [x, y + h], [left, low])]).toEqual([computer, computer === 4 ? 13 : 0, computer === 0 ? 32 : computer === 3 ? 7 : 0])
      expect([shutEyes(parts), openEyes(parts)]).toEqual([2, 0])
    })
    expect([computer, [...breaths].sort(), live.scene, live.computer]).toEqual([computer, [0, 1], 'nap', computer])
  }
})

test('on the giant keyboard he lies the other way round if it was the right key he stood on', () => {
  const lies = (beat: number): (string | undefined)[] => dotsOf(frame('nap', 62, 1, undefined, undefined, 0, undefined, false, { beat }))
  const [left, right] = [lies(0), lies(8)]
  // As far over the one end of it as over the other.
  expect([at(left, 0, 38), at(left, -1, 38), at(left, 37, 38), at(right, 42, 38), at(right, 43, 38), at(right, 5, 38)]).toEqual([CLAY, undefined, undefined, CLAY, undefined, undefined])
  expect([himIn(left, [2, 40], [41, 48]), himIn(right, [2, 40], [41, 48]), at(right, 11, 30), at(right, 37, 30)]).toEqual([0, 0, CLAY, CLAY])
})

test('on the message box he is the same, lower and wider than he stands, with no computer', () => {
  const { play, live } = film(out({ isAtDesk: false }))
  const dots = dotsOf(play(1))
  expect([live.scene, at(dots, 11, 40), at(dots, 37, 40), at(dots, 10, 40), at(dots, 38, 40), at(dots, 24, 33), himIn(dots, [-12, 44], [84, 48]) > 27 * 4 + 30]).toEqual(['flop', CLAY, CLAY, undefined, undefined, undefined, true])
  expect(play(1).some(([, , , , color]) => color === PAPER)).toBe(false)
})

test('he nods, jerks awake, breathes in, drops and settles, with his eyes behind the rest, and never jumps', () => {
  for (const [isAtDesk, computers] of [[true, ALL], [false, [0]]] as const) {
    for (const computer of computers) {
      const { live, tell, play } = film(doing(isAtDesk ? 'think' : 'idle', { computer }))
      let before = play(60)
      tell(out({ isAtDesk }, { computer }))
      const tops: number[] = []
      const eyes: number[] = []
      play(130, parts => {
        const jump = differ(before, parts)
        // A whole page of letters on its way up is the most there is, and he himself is only this fast as he drops.
        const most = isTurning(parts) ? A_PAGE : live.since >= 21 && live.since < 28 ? 260 : 230
        expect([computer, live.since, jump, jump <= most, isInside(parts), dropOf(live)]).toEqual([computer, live.since, jump, true, true, 0])
        before = parts
        if (live.scene !== 'nap' && live.scene !== 'flop') return
        const dots = dotsOf(parts)
        tops.push(Array.from({ length: HEIGHT }, (_, y) => y).find(y => at(dots, 28, y) === CLAY) ?? 0)
        eyes.push(shutEyes(parts))
      })
      const top = tops[0] ?? 0
      const lies = isAtDesk ? (LIES[computer]?.[1] ?? 0) : 37
      const nod = Math.max(...tops.slice(18, 38))
      const jerk = tops.slice(41, 60)
      // It sinks a little, is back, goes down further than it stays, and stays.
      expect([computer, nod > top && nod < lies, jerk.every(y => y === top), Math.max(...tops) >= lies, tops.at(-1) === lies || tops.at(-1) === lies - 1]).toEqual([computer, lies - top > 2, true, true, true])
      // Wide awake again in between, and asleep before he lands.
      expect([eyes.slice(28, 35).includes(2), eyes.slice(38, 63).every(n => n === 0), eyes.slice(75).every(n => n === 2)]).toEqual([true, true, true])
    }
  }
})

test('a line of letters is what it would be if each of them were drawn by itself, for a fraction of the pieces', () => {
  const page = (letters: number, w: number, h: number): Part[] => {
    // The letters a held key has typed by then: one, half a second of nothing, and three in every tenth of a second.
    const t = letters === 0 ? -1 : letters === 1 ? 0 : 5 + (letters - 1) / 3 + 0.01
    return drawnBy(() => zeds(0, 0, w, h, t))
  }
  const plain = (letters: number, w: number, h: number): Part[] => {
    const across = Math.floor((w - 2) / 5)
    const all: Part[] = [[0, 0, w, h, PAPER]]
    for (let i = 0; i < letters; i++) for (const [x, y, wide] of [[0, 0, 4], [2, 1, 1], [1, 2, 1], [0, 3, 4]] as const) all.push([2 + (i % across) * 5 + x, 2 + Math.floor(i / across) * 5 + y, wide, 1, INK])
    if (letters < across * Math.floor((h - 2) / 5)) all.push([2 + (letters % across) * 5, 2 + Math.floor(letters / across) * 5, 1, 4, INK])
    return all
  }
  for (const [w, h] of [[32, 25], [34, 28], [32, 26], [36, 24]] as const) {
    const most = Math.floor((w - 2) / 5) * Math.floor((h - 2) / 5)
    for (let letters = 0; letters <= most; letters++) expect([w, letters, JSON.stringify(dotsOf(page(letters, w, h))) === JSON.stringify(dotsOf(plain(letters, w, h)))]).toEqual([w, letters, true])
    const full = page(most, w, h).length
    expect([w, full, full <= (most === 30 ? 57 : 48), plain(most, w, h).length]).toEqual([w, full, true, most * 4 + 1])
  }
})

test('his face types as a held key does: one letter, half a second of nothing, and then page after page without a pause', () => {
  const { live, tell, play } = film(doing('reply'))
  play(30)
  tell(out())
  while (live.scene !== 'nap') play(1)
  const typed: number[] = []
  let [pages, last, quiet, longest, isSliding] = [0, 0, 0, 0, false]
  play(30 * 180, (parts, _, isDrawn) => {
    const zs = zsIn(parts)
    typed.push(zs)
    const slides = isTurning(parts)
    // Only a full one makes way for the next.
    if (slides && !isSliding) expect(last).toBe(24)
    if (slides && !isSliding) pages += 1
    isSliding = slides
    quiet = zs === last && !slides ? quiet + 1 : 0
    // Once the stream has begun there is something new in nearly every picture, and it is drawn.
    if (pages > 0) longest = Math.max(longest, quiet)
    if (pages > 0) expect(isDrawn).toBe(true)
    last = zs
  })
  const [first, next, more] = [typed.indexOf(1), typed.indexOf(2), typed.indexOf(3)]
  expect([first > 60, next - first, more - next]).toEqual([true, 16, 1])
  // More than two pages in three seconds, for as long as he lies there, and it never waits again.
  expect([pages > 145 && pages < 160, longest <= 2]).toEqual([true, true])
})

test('he goes on typing for days just as he did at first, and drawn afresh he is in the middle of a page', () => {
  const { live, play } = film(out())
  const page = (): string[] => {
    const all: string[] = []
    play(69, parts => void all.push(JSON.stringify(parts.filter(([x, y, w, h]) => x >= LEFT + 48 && x + w <= LEFT + 80 && y >= 6 && y + h <= 32))))
    return all
  }
  const begun = zsIn(play(1))
  expect([begun > 5 && begun < 24, live.shown?.t]).toEqual([true, 8 + 1 / 3])
  play(45)
  const early = page()
  // Two pages of 24 letters, one more in each picture, and each sliding away.
  expect(new Set(early).size > 30).toBe(true)
  // Two pages take 23 tenths of a second here. As far on after 30 days as after a moment, he is at the same letter in every picture.
  if (live.shown !== undefined) live.shown.t += 23 * Math.round((30 * 24 * 36000) / 23) - 23
  expect(page()).toEqual(early)
  expect([Object.keys(live.shown ?? {}), (live.shown?.t ?? 0.5) * 3 - Math.round((live.shown?.t ?? 0.5) * 3)]).toEqual([['act', 't'], 0])
})

test('whenever it rings, there are letters on his page for him to look at once he is up, and it does not slide any more', () => {
  for (let when = 0; when < 40; when += 3) {
    const { live, tell, play, set } = film(out())
    play(60 + when)
    set(UNTIL)
    tell(doing('idle'))
    const pages = new Set<string>()
    // From just before he lifts his head until he clears the page.
    play(200, parts => {
      if (live.scene === 'nap' && live.rung !== undefined && live.rung >= 20 && live.rung < 40) pages.add(`${zsIn(parts)} ${isTurning(parts)}`)
    })
    const [page = ''] = pages
    expect([when, pages.size, Number(page.split(' ')[0]) >= 6, page.endsWith('false')]).toEqual([when, 1, true, true])
  }
})

test('asleep for hours, hardly anything is drawn but the letters he types, and he never sleeps standing up', () => {
  for (const [how, more] of WAYS) {
    const { live, play, set } = film(out(more))
    play(60)
    const scenes = new Set<Scene>()
    let [drawn, frames, last, most] = [0, 0, '', 0]
    play(30 * 120, (parts, _, isDrawn) => {
      frames += 1
      scenes.add(live.scene)
      most = Math.max(most, parts.length)
      if (!isDrawn) return
      const now = JSON.stringify(parts)
      drawn += now === last ? 0 : 1
      last = now
    })
    // Fewer than one picture in four is a new one, and at his cocoa fewer than half. Only his page has a new letter in nearly each.
    const isTyping = how === 'slump' && more.isAtDesk !== false
    expect([how, drawn / frames < (isTyping ? 1 : how === 'nightcap' ? 0.5 : 0.25), most, most <= 113]).toEqual([how, true, most, true])
    if (how === 'nightcap') continue
    for (let hour = 0; hour < 5; hour++) {
      set(UNTIL - HOUR)
      play(30 * 600)
      scenes.add(live.scene)
    }
    expect([how, [...scenes]]).toEqual([how, [how === 'bar' ? 'bar' : more.isAtDesk === false ? 'flop' : 'nap']])
  }
})

// ---- The clock ----

test('the clock says the time for 20 hours, then the day, and after six days how many of them', () => {
  const from = new Date(2026, 11, 27, 14, 20).getTime()
  const text = (hours: number, isTwelve = false): string => untilText(from + hours * HOUR, from, isTwelve)
  expect([text(1.75), text(1.75, true), text(9 + 40 / 60, true), text(18.75), text(18.75, true), text(10.75)]).toEqual(['16:05', '4:05', '12:00', '9:05', '9:05', '1:05'])
  expect([text(21), text(24), text(6 * 24 - 1), text(6 * 24 + 1), text(7 * 24)]).toEqual(['MON', 'MON', 'SAT', '7D', '7D'])
  // Once it is time, it still says that.
  expect(untilText(UNTIL, UNTIL + 5000, false)).toBe('16:05')
})

test('there is a clock in all of them if it is known when, its line fills as the wait goes by, and otherwise there is none', () => {
  const lineOf = (parts: readonly Part[]): number => parts.find(([x, , , h, color]) => h === 1 && color === GOLD && x >= 0)?.[2] ?? 0
  const boardOf = (parts: readonly Part[]): boolean => hasClock(parts) || parts.some(([, , w, h]) => w === 25 && h === 13)
  for (const [how, more] of WAYS) {
    for (const computer of how === 'slump' && more.isAtDesk !== false ? ALL : [0]) {
      const { play, set } = film(out(more, { computer }))
      play(1)
      const lines = [0, 0.25, 0.5, 1].map(gone => {
        set(NOW - HOUR + gone * (UNTIL - NOW + HOUR))
        const parts = play(1)
        expect([how, computer, boardOf(parts), isInside(parts)]).toEqual([how, computer, true, true])
        return lineOf(parts)
      })
      expect([how, computer, lines]).toEqual([how, computer, [0, 5, how === 'bar' ? 11 : 11, 21]])
      const { until: _, ...unknown } = spent(more)
      expect([how, boardOf(film(doing('spent', { computer, spent: unknown })).play(60))]).toEqual([how, false])
    }
  }
})

// ---- What he and the two have on ----

const outfits: readonly (readonly [string, Outfit])[] = (['hat', 'clothes', 'accessory'] as const).flatMap(slot => THERE_IS[slot].map((name): [string, Outfit] => [`${slot} ${name}`, { [slot]: name }]))
const wearing = (outfit: Outfit): Everyone => everyoneFrom({ him: outfit, minis: [outfit, outfit, {}, {}, {}] })
/** The left edge of what is lit on each screen, and its top and bottom. */
const SCREENS = [[48, 14, 39], [46, 8, 36], [48, 6, 32], [48, 6, 32], [44, 6, 30]] as const

test('whatever he has on goes to sleep with him: nothing sticks out, is over his page or hides his eyes', () => {
  const wrong = new Set<string>()
  for (const [name, outfit] of outfits) {
    for (const [scene, computer] of [...ALL.map(computer => ['nap', computer] as const), ['flop', 0] as const, ['bar', 0] as const]) {
      for (const t of [0, 10, 21, 23, 24, 25, 45, 79]) {
        const dressed = { outfit, guests: [outfit, outfit] as const, clock: { text: '20:38', gone: 0.5, up: 1 } }
        const parts = frame(scene, t, computer, { act: 'zeds', t: -1 }, undefined, 0, undefined, false, dressed)
        const say = `${name}: ${scene} ${computer} ${t}`
        if (!isInside(parts)) wrong.add(`${say} sticks out`)
        if (parts.some(([x, y, w, h]) => [x, y, w, h].some(n => (n * 2) % 1 !== 0))) wrong.add(`${say} is blurred`)
        if (scene !== 'nap') continue
        // Only an arm of his may be in front of his screen.
        const [left, top, low] = SCREENS[computer] ?? SCREENS[0]
        const bare = frame(scene, t, computer, { act: 'zeds', t: -1 }, undefined, 0, undefined, false, { ...dressed, outfit: {} })
        const [dots, plain] = [dotsOf(parts), dotsOf(bare)]
        for (let y = top; y < Math.min(low, 37); y++) for (let x = left; x < left + 32; x++) if (at(dots, x, y) !== at(plain, x, y)) wrong.add(`${say} is over his page`)
        if (t === 79 && shutEyes(parts) < 2) wrong.add(`${say} hides his eyes`)
      }
    }
  }
  expect([...wrong]).toEqual([])
})

test('a hat stays on his head all the way down and up again, all of it, but for what goes behind the screen', () => {
  const wrong = new Set<string>()
  for (const name of THERE_IS.hat) {
    const { live, tell, play, set } = film(doing('think'), { wears: wearing({ hat: name }) })
    const bare = film(doing('think'))
    const many = play(9).length - bare.play(9).length
    ;[tell, bare.tell].forEach(say => say(out()))
    let last: number | undefined
    const follow = (parts: Part[]): void => {
      const under = bare.play(1)
      const its = parts.length - under.length
      if (live.swap !== undefined || (live.scene !== 'nap' && live.scene !== 'think')) return
      if (its !== many) wrong.add(`${name} has ${its} pieces, not ${many}, at ${live.since} ${live.rung ?? ''}`)
      const top = live.scene === 'nap' ? paint.head[1] : undefined
      if (top !== undefined && last !== undefined && Math.abs(top - last) > 7) wrong.add(`${name} jumps`)
      last = top
    }
    play(120, follow)
    ;[set, bare.set].forEach(say => say(UNTIL))
    ;[tell, bare.tell].forEach(say => say(doing('idle')))
    play(150, follow)
  }
  // A ribbon that reaches as far as the monitor is behind it.
  expect([...wrong].filter(say => !say.startsWith('headband') && !say.startsWith('headscarf'))).toEqual([])
})

// ---- In a terminal ----

/** Draws as he is drawn in a terminal, in each style, and puts it back for whoever is next. */
const inTerminal = (draw: (style: Style) => void): void =>
  STYLES.forEach(style => {
    Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
    try {
      draw(style)
    } finally {
      Object.assign(paint, { isCoarse: false, isCoarsest: false })
    }
  })
/** Every character by itself, row by row: what it is, and its colors. */
type Character = { one: string; color?: string | undefined; back?: string | undefined }
const charactersOf = (parts: readonly Part[], style: Style): Character[][] => cells(parts, 0, style).map(row => row.flatMap(({ text, color, backgroundColor: back }) => [...text].map(one => ({ one, color, back }))))
const isHis = ({ one, color, back }: Character): boolean => (one !== ' ' && color === CLAY) || back === CLAY
/** What is written on his page, which has three lines, from the first character of his screen to the last. */
const pageOf = (rows: readonly Character[][]): string[] => [1, 2, 3].map(row => (rows[row] ?? []).slice(15, 23).map(({ one }) => one).join(''))
/** One frame of him asleep there, with his page and his hourglass at any moment. */
const asleep = (t: number, page: number, gone = 0.5, outfit: Outfit = {}): Part[] => frame('nap', t, BIG, { act: 'zeds', t: page }, undefined, 0, undefined, false, { outfit, clock: { text: '20:38', gone, up: 1 } })
const CAPPED: readonly Outfit[] = [{}, ...Object.keys(CAPS).map(hat => ({ hat }))]

test('in a terminal he keeps his whole width as he falls asleep, and his eyes and his hat are there in every frame', () => {
  inTerminal(style => {
    for (const outfit of CAPPED) {
      const seen: string[] = []
      for (let t = 0; t < 60; t += 1 / 3) {
        const parts = asleep(t, -25, 0.5, outfit)
        const rows = charactersOf(parts, style)
        const bare = rows.map(row => row.slice(5, 14))
        const lids = bare.flat().filter(one => /[━▂]/.test(one.one) && isHis(one)).length
        const open = parts.filter(([, , w, h, color]) => w === 2 && h === 4 && color === INK).length
        expect([outfit.hat, t, isInside(parts), style === 'quarters' ? lids + open : 2]).toEqual([outfit.hat, t, true, 2])
        const box = parts.findLast(([, , w, , color]) => w === 24 && color === CLAY)
        expect([outfit.hat, t, box?.[0], box?.[2]]).toEqual([outfit.hat, t, LEFT + 12, 24])
        // Whatever he wears is always all there.
        const worn = cells(parts, 0, style).flat().filter(({ color }) => /[A-F]/.test(color ?? '')).map(({ text, color }) => `${text}${color}`).join()
        seen.push(worn)
      }
      if (style === 'quarters') expect([outfit.hat, new Set(seen).size <= 2]).toEqual([outfit.hat, true])
    }
  })
})

test('in a terminal he sleeps with a hand on the keys at either side, his eyes shut in the middle of him, and nothing else of him in front of them', () => {
  inTerminal(style => {
    const rows = charactersOf(asleep(79, STILL_PAGE), style)
    const last = rows[5] ?? []
    const top = last.slice(4, 14).map(({ color, back }) => [CLAY, HAND].find(one => one === color || one === back))
    expect(top).toEqual([undefined, HAND, ...Array.from({ length: 6 }, () => CLAY), HAND, undefined])
    // Ten keys, each another color than the one beside it.
    const keys = last.slice(4, 14).map(({ color, back }) => [color, back].find(one => one === PALE || one === GRAY))
    expect(keys).toEqual(Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? PALE : GRAY)))
    if (style === 'quarters') expect((rows[4] ?? []).slice(6, 12).map(({ one }) => one).join('')).toBe(' ▂  ▂ ')
  })
})

test('in a terminal real letters fill his page line by line, and then it goes up a line at a time and another one follows', () => {
  inTerminal(style => {
    const pages: string[] = []
    for (let t = 0; t < 60; t += 1 / 3) {
      const page = pageOf(charactersOf(asleep(79, t), style)).join('/')
      if (page !== pages.at(-1)) pages.push(page)
    }
    const line = (many: number): string => ` ${'z'.repeat(many)}${many < 6 ? '│' : ' '}${' '.repeat(Math.max(0, 5 - many))} `
    const [full, empty] = [' zzzzzz ', ' '.repeat(8)]
    const filling = Array.from({ length: 17 }, (_, i) => Array.from({ length: 3 }, (_, j) => (j < Math.floor((i + 1) / 6) ? full : j === Math.floor((i + 1) / 6) ? line((i + 1) % 6) : empty)).join('/'))
    const round = [...filling, [full, full, full].join('/'), [full, full, empty].join('/'), [full, empty, empty].join('/'), [empty, empty, empty].join('/')]
    expect(pages.slice(0, 2 * round.length)).toEqual([...round, ...round])
  })
})

test('in a terminal the wait is an hourglass, clear of him and of his screen, whose sand runs down', () => {
  inTerminal(style => {
    const sand = [0, 0.25, 0.5, 0.75, 0.99, 1].map(gone => {
      const rows = charactersOf(asleep(79, STILL_PAGE, gone), style)
      // The character next to it is empty all the way down.
      expect(rows.map(row => row[3]).every(one => one?.one === ' ' && one.back === undefined)).toBe(true)
      const isGold = (row: number): boolean => (rows[row] ?? []).slice(0, 3).some(({ color, back }) => color === GOLD || back === GOLD)
      return [3, 5].map(isGold)
    })
    expect(sand).toEqual([[true, false], [true, true], [true, true], [true, true], [true, true], [false, true]])
    const looks = [0, 0.25, 0.5, 0.75, 1].map(gone => JSON.stringify(charactersOf(asleep(79, STILL_PAGE, gone), style).map(row => row.slice(0, 3))))
    expect(new Set(looks).size).toBe(5)
  })
})

test('in a terminal he gets up to a page with a line of letters on it, whenever there is usage again, and it stays until he has seen it', () => {
  inTerminal(style => {
    for (let when = 0; when < 75; when += 7) {
      const { live, tell, play, set } = film(out())
      live.isInTerminal = true
      play(60 + when)
      set(UNTIL)
      tell(doing('idle'))
      const pages = new Set<string>()
      play(200, parts => {
        if (live.scene === 'nap' && live.rung !== undefined && live.rung >= 20 && live.rung < 40) pages.add(pageOf(charactersOf(parts, style)).join('/'))
      })
      const [page = ''] = pages
      expect([when, pages.size, page.startsWith(' zzzzzz ')]).toEqual([when, 1, true])
    }
  })
})

test('nothing is over the eyes of the two at the bar while they only sit there', () => {
  const parts = frame('bar', STILL_BAR, 0, undefined, undefined, 0, undefined, false, { guests: [{}, {}] })
  for (const left of [-9, 43]) {
    // Two of them, one by two, and whatever is drawn after them is somewhere else.
    const eyes = parts.filter(([x, y, w, h, color]) => color === INK && w === 1 && h === 2 && y === 35 && x > LEFT + left && x < LEFT + left + 14)
    const over = eyes.flatMap(eye => parts.slice(parts.indexOf(eye) + 1).filter(([x, y, w, h]) => x < eye[0] + 1 && x + w > eye[0] && y < eye[1] + 2 && y + h > eye[1]))
    expect([left, eyes.length, over]).toEqual([left, 2, []])
  }
})
