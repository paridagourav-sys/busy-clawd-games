import type { Look } from '../types'
import { CAPS } from './caps'
import { characterOf } from './characters'
import type { Acting } from './characters'
import { ACCESSORIES, CLOTHES, HATS, inksOf, lineAround, lined, picture, pictureIn, sleeve, smallYearBand, SUITS, YEAR } from './costumes'
import type { Suit } from './costumes'
import { CLAY, drawnBy, dressed, HAND, INK, LINE, onMini, paint, PALE, PAPER, put, r, settled, STEP, within } from './pixels'

/**
 * How a mini wears his things. It is half his size, so they are drawn half as big, and what would be too fine to make out
 * then has a simpler picture here, a letter for each of a mini's own pixels.
 */

/** How far under the top of its head its collar is. */
const COLLAR = 5
/** What it is wearing, a piece at a time, each right after the part of it that goes under. */
export type Worn = {
  /** A sleeve on what shows of an arm, a pixel wide, from `x` on. */
  arm: (x: number, y: number, isRight: boolean) => void
  /** The rest of that sleeve if the arm is up: from under it down to its shoulder. */
  side: (x: number, from: number, shoulder: number, isRight: boolean) => void
  /** All that is on its body and its head, by its left side, the top of its head and its hem. */
  body: (x: number, top: number, hem: number) => void
  /** What is on its face, by the left one of its eyes, just before they go over it. */
  face: (eye: number, y: number) => void
  /** Somebody else in its place, as in `characters.ts`. Then nothing of the mini itself is drawn, nor any of the others here. */
  character?: (x: number, floor: number, acting?: Acting) => void
}
const none = (): void => undefined

// ---- Its own pictures ----

type Small = (x: number, y: number) => void
/** A hat, 14 across with the middle of the head in the middle. Its last `low` rows are over the forehead or down the sides. */
const hat = (low: number, ...rows: readonly string[]): Small => {
  const draw = picture(...rows)

  return (x, top) => draw(x - 1, top + low - rows.length)
}
/** Clothes, 12 across, from its collar down. The last two rows only show as it stretches up to shrug. */
const clothes = (...rows: readonly string[]): Small => {
  const draw = picture(...rows)

  return (x, top) => draw(x, top + COLLAR)
}

const SMALL_HATS: Readonly<Record<string, Small>> = {
  santa: hat(1, '.......rrr....', '.....rrrrrr...', '....rrrrr.ww..', '....rrrrr.ww..', '..wwwwwwwwww..'),
  year: hat(1, ...smallYearBand(YEAR)),
  // The bobble has to stay closer to it than his.
  nightcap: hat(2, '...bbbbbb.....', '..bbbbbbbbb...', '.bbbbbbbbbbb..', 'bbbbbbbbbbbb..', 'bbWWWWWWWWWWWW', 'ww............', 'ww............'),
  clock: hat(1, '...rr....rr...', '....oooooo....', '...oWWkkWWo...', '...oWWWkWWo...', '....oooooo....'),
}
const SUIT = clothes('nnnWWWWWWnnn', 'nnnnWrrWnnnn', 'nnnnnrrnnnnn', 'nnnnnrrnnnnn', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn')
const OPEN_SUIT = clothes('nnnWWWWWWnnn', 'nnnnWWWWnnnn', 'nnnnnWWnnnnn', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn', 'nnnnnnnnnnnn')
const SMALL_SLEEVES = { suit: sleeve('n') }
/** One of the suits for the office, with a tie as broad as there is room for: that and the shirt are what tells it from the next. */
const officeSuit = (suit: Suit): Small => {
  const rows = ['jjlWWttWWljj', 'jjllWttWlljj', 'jjjlWttWljjj', 'jjjjlttljjjj', 'jjjjjlljjjjj', 'jjjjjjjjjjjj']
  const [tied, open] = [pictureIn(rows, inksOf(suit)), pictureIn(rows, inksOf(suit, true))]

  return (x, top) => (dressed.isTied === true ? open : tied)(x, top + COLLAR)
}
const SMALL_CLOTHES: Readonly<Record<string, Small>> = {
  suit: (x, top) => (dressed.isTied === true ? OPEN_SUIT : SUIT)(x, top),
  ...Object.fromEntries(Object.entries(SUITS).map(([id, suit]) => [id, officeSuit(suit)])),
  hivis: clothes('LLyLxxxxLyLL', 'LLyLLLLLLyLL', 'yyyyyyyyyyyy', 'LLyLLLLLLyLL', 'LLyLLLLLLyLL', 'LLyLLLLLLyLL'),
  sheriff: clothes('TTThhhhTToTT', 'TTThhhhToooT', 'TTThhhhToToT', 'TTThhhhTTTTT', 'TTThhhhTTTTT', 'TTThhhhTTTTT'),
  hawaii: clothes('qqqqxxxxqqqq', 'qWqqqqqqqoqq', 'qqqqoqqqqqqq', 'qqqqqqqWqqqq', 'qqqqqqqqqqqq', 'qqWqqqqqqoqq'),
  breton: clothes('WWWWWWWWWWWW', 'nnnnnnnnnnnn', 'WWWWWWWWWWWW', 'nnnnnnnnnnnn', 'WWWWWWWWWWWW', 'nnnnnnnnnnnn'),
  christmas: clothes('rrrrrrrrrrrr', 'WrWrWrWrWrWr', 'rrrrrrrrrrrr', 'gggggggggggg', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr'),
  football: clothes('uuuuxxxxuuuu', 'uuuWuWWWuuuu', 'uuuWuWuWuuuu', 'uuuWuWWWuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu'),
  pyjamas: clothes(...Array<string>(6).fill('bpbpbppbpbpb')),
}
type SmallThing = { body?: Small; face?: Small }
/** Wings at its sides, spelled out as the left one is, in halves of a pixel: there is only room for 3 between it and its laptop. */
const wings = (...rows: readonly string[]): Small => {
  const [left, right] = [picture(...rows), picture(...rows.map(row => [...row].reverse().join('')))]

  return (x, top) =>
    onMini(x, top, () => {
      left(-(rows[0]?.length ?? 0), 0)
      right(24, 0)
    })
}
/** Something in the middle of its face, by its left eye. */
const nose = (...rows: readonly string[]): Small => {
  const draw = picture(...rows)

  return (eye, y) => draw(eye + 4 - (rows[0]?.length ?? 0) / 2, y + 1)
}
const SMALL_ACCESSORIES: Readonly<Record<string, SmallThing>> = {
  wings: { body: wings('ww...', 'wwww.', 'wwwww', '.wwww', '.wwww', '..www') },
  bat: { body: wings('v.....', 'vv..vv', 'vvvvvv', 'vvvvvv', 'vvvvvv', 'v.vv.v', '..v..v') },
  redNose: { face: nose('rr', 'rr') },
}

// ---- Wearing it ----

/** Something of this name, if there is any: what was kept or sent may come from another version. */
const find = <T,>(list: Readonly<Record<string, T>>, key: string | undefined): T | undefined => (key !== undefined && Object.hasOwn(list, key) ? list[key] : undefined)
/** The same in a terminal: one thing on its head, or nothing. It goes by steps with that on, and its head right along with it. */
const coarselyWorn = ({ hat }: Look): Worn | undefined => {
  const { minis = [], onMini } = find(CAPS, hat) ?? {}

  return onMini && {
    arm: () => undefined,
    side: () => undefined,
    body: (x, top) => {
      const [, high] = settled(x, top, minis.length * STEP)
      r(x, high, 12, Math.max(0, top - high), CLAY)
      onMini(x, high)
    },
    face: () => undefined,
  }
}
/** What a mini wears for a look, or nothing at all if there is nothing in it. */
export const worn = (look: Look = {}): Worn | undefined => {
  if (paint.isCoarse) return coarselyWorn(look)
  const character = characterOf(look)
  if (character !== undefined) return { arm: none, side: none, body: none, face: none, character: character.draw }
  const [hatOf, smallHat] = [find(HATS, look.hat), find(SMALL_HATS, look.hat)]
  const [clothesOf, smallClothes] = [find(CLOTHES, look.clothes), find(SMALL_CLOTHES, look.clothes)]
  const [thing, smallThing] = [find(ACCESSORIES, look.accessory), find(SMALL_ACCESSORIES, look.accessory)]
  if ([hatOf, smallHat, clothesOf, smallClothes, thing, smallThing].every(one => one === undefined)) return undefined
  const arm = clothesOf?.arm ?? find(SMALL_SLEEVES, look.clothes)
  const line = lineAround(look.accessory, look.clothes, look.hat)

  return {
    arm: (x, y, isRight) => onMini(isRight ? x - 0.5 : x - 1, y, () => arm?.(0, 0, isRight)),
    side: (x, from, shoulder, isRight) => {
      if (arm === undefined || from >= shoulder) return
      // The color most of it has, and the thin edge of white on the outside.
      const [, , , , color = LINE] = drawnBy(() => arm(0, 0, isRight)).findLast(([, , w, h]) => w === 3 && h >= 3) ?? []
      const long = shoulder - from
      put(x, from, 1, long, color === PAPER ? LINE : color)
      if (color === PAPER) put(isRight ? x : x + 0.5, from - 0.5, 0.5, long + 0.5, PAPER)
    },
    body: (x, top, hem) => {
      const tall = (hem - top) * 2
      // It may be a picture on his screen, and he has a neck of his own.
      const { isTied = false } = dressed
      dressed.isTied = thing?.isTied === true
      if (smallClothes !== undefined) within(x, top, x + 12, hem, () => smallClothes(x, top))
      else onMini(x, top, () => clothesOf?.body(0, 0, tall))
      dressed.isTied = isTied
      if (smallThing !== undefined) smallThing.body?.(x, top)
      else onMini(x, top, () => lined(() => thing?.body?.(0, 0, tall), line))
      if (smallHat !== undefined) smallHat(x, top)
      else onMini(x, top, () => hatOf?.draw(0, 0, 0))
      onMini(x, top, () => thing?.over?.(0, 0, 8))
    },
    face: (eye, y) => {
      if (smallThing !== undefined) smallThing.face?.(eye, y)
      else onMini(eye, y, () => lined(() => thing?.face?.(0, 0, 14), line))
    },
  }
}
/** Its legs, from its own left edge, some of them up as it takes a step. Drawn coarsely it has two, as wide as a character, or its eyes above them would be holes. */
export const miniLegs = (x: number, stride = 0): void => {
  if (paint.isCoarse) [1, 9].forEach((q, i) => (stride === i + 1 ? undefined : r(x + q, 44, 4, 4, CLAY)))
  else [2, 4, 9, 11].forEach((q, i) => r(x + q, 45, 1, 3 - (stride > 0 && i % 2 === stride - 1 ? 1 : 0), CLAY))
}
/** The little hat of one with nothing on, in the color of its bar. In a terminal it is a part of it like any other there. */
export const ownHat = (x: number, top: number, color: string): void => {
  if (paint.isCoarse) {
    const [, high] = settled(x, top, 0)
    put(x + 4, high - 2 * STEP, 4, STEP, color.toUpperCase())
    r(x, high, 12, top - high, CLAY)
    return put(x, high - STEP, 12, STEP, color.toUpperCase())
  }
  r(x + 4, top - 4, 4, 2, color)
  r(x + 2, top - 2, 8, 2, color)
}

// ---- At its laptop, in a terminal ----

/**
 * There each piece has characters of its own, which are four of his pixels wide and eight high and have only two colors: three across for the
 * mini, one for its hand and the keys right under that, and four for the screen at the far end of them. All of it is in steps of half a character, and
 * so is wherever it goes. From its own left edge, and the message box up.
 */
export const MINI_TOP = 32
/** Where the screen begins, how wide it is, and how many steps high as long as it is open. */
const [SCREEN, SCREEN_WIDE, OPEN] = [17, 16, 4] as const
const KEYS = 44
/**
 * Its laptop, which comes toward it with the keys. `back` is the color of the screen, `open` how many steps of that are up as it shuts, and `on` draws what comes over
 * it. Whatever it is at, that is lit and has nothing on it: a line would run into the edge, and a dark one looks like a hole there, which is for one that was stopped.
 */
export const coarseLaptop = (frame: string, back: string, on?: (x: number, y: number, w: number, h: number) => void, open: number = OPEN): void => {
  r(SCREEN - 4, KEYS, SCREEN_WIDE + 4, STEP, PALE)
  r(SCREEN, KEYS - open * STEP, SCREEN_WIDE, open * STEP, frame)
  if (open < 3) return
  const [x, y, w, h] = [SCREEN + 2, KEYS - (open - 1) * STEP, SCREEN_WIDE - 4, (open - 2) * STEP] as const
  r(x, y, w, h, back)
  on?.(x, y, w, h)
}
/** The mini itself, with the top of its head at `top`, and its arms at its sides, or up. */
export const coarseMini = (top: number, color: string, on: Worn | undefined, areUp = false, stride = 0): void => {
  miniLegs(0, stride)
  r(1, top, 12, KEYS - top, CLAY)
  if (areUp) [-1, 13].forEach(x => r(x, top, 2, STEP, CLAY))
  if (on === undefined) ownHat(1, top, color)
  else on.body(1, top, KEYS)
}
/** Its hand: on the keys, or so many steps above them. */
export const coarseHand = (up: number): void => r(13, KEYS - STEP * (1 + up), 4, STEP, HAND)
export type Face = 'open' | 'shut' | 'happy'
/** Its eyes, `up` a step if it looks up. Shut or smiling they are signs, but in `blocks` a smile that small would only be a smudge. */
export const coarseEyes = (top: number, look: Face, up = 0): void => {
  const y = top + STEP * (1 - up)
  if (look === 'shut') return [3, 9].forEach(q => r(q - 1, y + 2, 2, 1, INK))
  if (look === 'open' || !paint.isCoarsest) return [3, 9].forEach(q => r(q, y, 2, 4, INK))
  ;[3, 11].forEach(q => {
    r(q - 1, y + 1, 1, 1, INK)
    r(q, y, 1, 1, INK)
    r(q + 1, y + 1, 1, 1, INK)
  })
}
