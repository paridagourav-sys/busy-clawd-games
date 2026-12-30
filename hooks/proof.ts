import type { Everyone, Look } from '../types'
import { inkOf } from './costumes'
import type { Act } from './format'
import { IDLES } from './idles'
import { CLAY, HEIGHT, HELPER_WIDTH, INK, LEFT, WIDTH } from './pixels'
import type { Part } from './pixels'
import { KIND_OF } from './puppet'
import { frame } from './scenes'

/** Shows Claude what it has just made for him: in letters, as it was written, and as a real picture, which it can look at. */

const WORK = { act: 'code', t: 45 } as const
const standing = (outfit: Look): Part[] => frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { outfit })
/** From behind, in the middle of the idle in which he turns round. */
const fromBehind = (outfit: Look): Part[] => frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.findIndex(({ id }) => id === 'turn'), t: 20 }, false, { outfit })
const atWork = (outfit: Look): Part[] => frame('code', 45, 0, WORK, undefined, 0, undefined, false, { isResting: true, outfit })
const mini = (wears: Look): Part[] => frame('code', 45, 0, WORK, { helpers: [{ id: 0, age: 60, place: 0, wears }], room: 1 }, 0, undefined, false, { isResting: true })

/** Part of a drawing: from where, and how wide and how high, in his pixels. */
type Cut = readonly [x: number, y: number, w: number, h: number]
/** The color of each dot of it, so many to one of his pixels. */
const dotsOf = (parts: readonly Part[], [left, top, wide, high]: Cut, size: number, back: string): string[][] => {
  const dots = Array.from({ length: high * size }, () => Array<string>(wide * size).fill(back))
  for (const [x, y, w, h, color] of parts) {
    const [from, to] = [Math.max(0, Math.round((x - left) * size)), Math.min(wide * size, Math.round((x + w - left) * size))]
    for (let j = Math.max(0, Math.round((y - top) * size)); j < Math.min(high * size, Math.round((y + h - top) * size)); j++) if (from < to) dots[j]?.fill(color, from, to)
  }

  return dots
}

/** Him in it, in letters. Whatever is thinner than one of his pixels is left out. */
export const lettersOf = (look: Look, colors: Readonly<Record<string, string>>): string[] => {
  const LETTERS = 'xiwWroOYhtTadAgGmqbunNvVcCkKplyLefR'
  const known = new Map<string, string>([...LETTERS].reverse().map(letter => [inkOf(letter) ?? '', letter]))
  Object.entries(colors).forEach(([letter, color]) => known.set(color, letter))
  known.set(CLAY, 'x').set(INK, 'i')
  const whole = standing(look).filter(([, , w, h]) => w >= 1 && h >= 1)
  const rows = dotsOf(whole, [LEFT - 1, HEIGHT / 2 - 14, 50, 38], 1, '.').map(row => row.map(color => (color === '.' ? '.' : (known.get(color) ?? '?'))).join(''))

  return rows.slice(rows.findIndex(row => /[^.]/.test(row)))
}

// ---- As a picture ----

const [DARK, LIGHT] = ['#1f1e1d', '#faf9f5'] as const
const beside = (all: readonly string[][][]): string[][] => (all[0] ?? []).map((_, row) => all.flatMap(one => one[row] ?? []))
/** From the front, from behind, at his computer and on a mini, on dark and on light. */
export const sheetOf = (look: Look): string => {
  const [SIZE, FROM] = [4, 2] as const
  const views: readonly (readonly [readonly Part[], Cut])[] = [
    [standing(look), [LEFT, FROM, 48, HEIGHT - FROM]],
    [fromBehind(look), [LEFT, FROM, 48, HEIGHT - FROM]],
    [atWork(look), [0, FROM, WIDTH, HEIGHT - FROM]],
    [mini(look), [0, FROM, HELPER_WIDTH, HEIGHT - FROM]],
  ]

  return png([DARK, LIGHT].flatMap(back => beside(views.map(([parts, cut]) => dotsOf(parts, cut, SIZE, back)))))
}
/** All six of a team, on dark and on light. */
export const sheetOfTeam = ({ him, minis }: Everyone): string => {
  const [SIZE, ROOM] = [3, minis.length] as const
  const parts = frame('code', 45, 0, WORK, { helpers: minis.map((wears, i) => ({ id: i, age: 60, place: i, wears })), room: ROOM }, 0, undefined, false, { isResting: true, outfit: him })

  return png([DARK, LIGHT].flatMap(back => dotsOf(parts, [0, 2, WIDTH + ROOM * HELPER_WIDTH, HEIGHT - 2], SIZE, back)))
}
/** Twelve moments of an animation, four to a row, the first just as it has begun. */
export const sheetOfAct = (when: Act['when'], which: number): string => {
  const [SIZE, ACROSS, DOWN] = [3, 4, 3] as const
  const lasts = KIND_OF[when].turns[which]?.lasts ?? 0
  const at = (t: number): Part[] => (when === 'arriving' ? frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { arriving: { which, t } }) : when === 'thinking' ? frame('ponder', t, 0, undefined, undefined, 0, undefined, false, { silly: { which, t, into: 1 } }) : when === 'waiting' ? frame('idle', 0, 0, undefined, undefined, 0, { which, t }) : frame('done', t, 0, undefined, undefined, 0, undefined, false, { cheer: which }))
  const cell = (n: number): string[][] => dotsOf(at((lasts * (n + 0.5)) / (ACROSS * DOWN)), [0, 0, 76, HEIGHT], SIZE, n % 2 === (Math.floor(n / ACROSS) % 2) ? DARK : '#2a2927')

  return png(Array.from({ length: DOWN }, (_, row) => beside(Array.from({ length: ACROSS }, (_, i) => cell(row * ACROSS + i)))).flat())
}

// ---- Writing a PNG ----

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let sum = n
  for (let i = 0; i < 8; i++) sum = (sum & 1) === 1 ? 0xedb88320 ^ (sum >>> 1) : sum >>> 1
  return sum >>> 0
})
const crc = (bytes: readonly number[]): number => (bytes.reduce((sum, byte) => (TABLE[(sum ^ byte) & 255] ?? 0) ^ (sum >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0
const four = (n: number): number[] => [24, 16, 8, 0].map(by => (n >>> by) & 255)
const chunk = (kind: string, data: readonly number[]): number[] => {
  const all = [...[...kind].map(letter => letter.charCodeAt(0)), ...data]

  return [...four(data.length), ...all, ...four(crc(all))]
}
/**
 * Packs bytes with the one code that needs no table. A row that is the same as the one above, and a run of one color, is only
 * said to be so, which is nearly all there is in drawings like his.
 */
const packed = (bytes: Uint8Array, stride: number): number[] => {
  const out: number[] = [0x78, 0x01]
  let [held, bits] = [0, 0]
  const low = (value: number, many: number): void => {
    held |= value << bits
    for (bits += many; bits >= 8; bits -= 8, held >>>= 8) out.push(held & 255)
  }
  /** A code goes in the other way round, the highest bit first. */
  const code = (value: number, many: number): void => {
    for (let i = many - 1; i >= 0; i--) low((value >> i) & 1, 1)
  }
  const symbol = (n: number): void => (n < 144 ? code(48 + n, 8) : n < 256 ? code(256 + n, 9) : n < 280 ? code(n - 256, 7) : code(n - 88, 8))
  const same = (at: number, by: number): number => {
    let long = 0
    while (at >= by && long < 258 && at + long < bytes.length && bytes[at + long] === bytes[at + long - by]) long += 1
    return long
  }
  const back = (long: number, by: number): void => {
    // How long: from 3 to 10 each has a symbol of its own, and after that always four share twice as many.
    if (long === 258) symbol(285)
    else {
      const extra = Math.max(0, Math.floor(Math.log2(long - 3)) - 2)
      symbol(257 + (extra === 0 ? long - 3 : extra * 4 + ((long - 3) >> extra)))
      low((long - 3) & ((1 << extra) - 1), extra)
    }
    const extra = Math.max(0, Math.floor(Math.log2(Math.max(1, by - 1))) - 1)
    code(extra === 0 ? by - 1 : extra * 2 + ((by - 1) >> extra), 5)
    low((by - 1) & ((1 << extra) - 1), extra)
  }
  low(1, 1)
  low(1, 2)
  for (let at = 0; at < bytes.length; ) {
    const [above, run] = [same(at, stride), same(at, 1)]
    const long = Math.max(above, run)
    if (long >= 3) back(long, above >= run ? stride : 1)
    else symbol(bytes[at] ?? 0)
    at += long >= 3 ? long : 1
  }
  symbol(256)
  if (bits > 0) low(0, 8 - bits)
  let [a, b] = [1, 0]
  for (const byte of bytes) [a, b] = [(a + byte) % 65521, (a + byte + b) % 65521]

  return [...out, b >> 8, b & 255, a >> 8, a & 255]
}
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const base64 = (bytes: readonly number[]): string => {
  let all = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const [one = 0, two, three] = bytes.slice(i, i + 3)
    const n = (one << 16) | ((two ?? 0) << 8) | (three ?? 0)
    all += (LETTERS[n >> 18] ?? '') + (LETTERS[(n >> 12) & 63] ?? '') + (two === undefined ? '=' : LETTERS[(n >> 6) & 63]) + (three === undefined ? '=' : LETTERS[n & 63])
  }

  return all
}
/** Dots of a few colors as a PNG, in the letters that a file is written with. */
const png = (dots: readonly (readonly string[])[]): string => {
  const inks = [...new Set(dots.flat())].slice(0, 256)
  const places = new Map(inks.map((ink, i) => [ink, i]))
  const wide = dots[0]?.length ?? 0
  const bytes = new Uint8Array((wide + 1) * dots.length)
  dots.forEach((row, y) => row.forEach((ink, x) => (bytes[y * (wide + 1) + 1 + x] = places.get(ink) ?? 0)))

  return base64([
    ...[137, 80, 78, 71, 13, 10, 26, 10],
    ...chunk('IHDR', [...four(wide), ...four(dots.length), 8, 3, 0, 0, 0]),
    ...chunk('PLTE', inks.flatMap(ink => [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16)))),
    ...chunk('IDAT', packed(bytes, wide + 1)),
    ...chunk('IEND', []),
  ])
}
