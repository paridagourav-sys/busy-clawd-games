import { ACROSS, DOWN, signed } from './cells'
import { isIn } from './idles'
import { FALLS } from './held'
import { CLAY, dressed, ease, eyes, GRAY, HAND, hand, HEIGHT, INK, paint, PALE, PAPER, put, r, settled, STEP, stub, times, WIDTH, within } from './pixels'
import type { Look } from './pixels'
import { clock, QUIET } from './spent'
import type { Clock, Moment } from './spent'

/**
 * Out of usage he falls asleep on his keyboard, and his face holds a key down. Without a computer he falls asleep on the
 * message box in the same way. His body stays the same box all along: only his eyes, his arms and his legs move in it.
 */

const mix = (from: number, to: number, p: number): number => from + (to - from) * p
/** Halfway to `to` and on past it, in whole pixels. */
const at = (from: number, to: number, p: number): number => Math.round(mix(from, to, p))
/** A small bump, up and back down, between two moments. */
const bump = (t: number, from: number, to: number): number => (t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * Math.PI))

// ---- His face holds down a key ----

/**
 * Letters in a tenth of a second, as fast as Windows repeats a key, and how long it waits before it does. It only waits once: he
 * never lets go of it.
 */
const REPEATS = 3
const WAITS = 5
/** How long a full page takes to make way for the next. */
const TURNS = 3.5
/** The same two in a terminal, where he types more slowly, so that one line after another can be seen filling up. */
const [REPEATS_THERE, TURNS_THERE] = [1, 5] as const
/** `letters` are on the page he is at, which has come `turned` of the way up under the last one, from 0 to 1. */
type Typed = { letters: number; turned: number }
/** What there is on the page `t` after his face came down on the key, if `most` go on one. Before that it is empty. */
const typedAt = (t: number, most: number, isInTerminal: boolean): Typed => {
  if (t < WAITS) return { letters: t < 0 ? 0 : 1, turned: 1 }
  // From then on page after page fills up, and slides away for the next.
  const [repeats, turns] = isInTerminal ? [REPEATS_THERE, TURNS_THERE] : [REPEATS, TURNS]
  const fills = most / repeats
  const p = (t - WAITS) % (fills + turns)

  return p < fills ? { letters: Math.min(most, 1 + Math.floor(p * repeats + 0.001)), turned: 1 } : { letters: 0, turned: (p - fills) / turns }
}
/** Before he is down on the key, and a moment in the middle of a page, for a picture that never moves and for one that begins there. */
export const BEFORE_KEY = -25
export const STILL_PAGE = 8

/** How far one letter is from the next, both ways. */
const PITCH = 5
/** How many go on a line, and how many lines on a page, on a screen of that size. In a terminal each is a character, with one free at either end of a line. */
const roomOn = (w: number, h: number, isInTerminal: boolean): readonly [across: number, down: number] =>
  isInTerminal ? [Math.floor(w / ACROSS) - 2, Math.floor(h / DOWN)] : [Math.floor((w - 2) / PITCH), Math.floor((h - 2) / PITCH)]
/** Whether there is a line on his page at least, and it doesn't slide just now: something to look at once he is awake. */
export const isWritten = (t: number, [, , w, h]: readonly [number, number, number, number], isInTerminal = false): boolean => {
  const [across, down] = roomOn(w, h, isInTerminal)

  return typedAt(t, across * down, isInTerminal).letters >= across
}
/**
 * So many letters z in lines of `across`, from `x` and `y`. Drawn one by one each takes four pieces, and a whole page more than
 * the app draws in good time. So what they have in common is drawn in one go: the first stroke of all that are above each
 * other, the bars of a whole line, and the gaps between them. Only one dot in each is its own.
 */
const letters = (x: number, y: number, across: number, many: number): void => {
  const lines = Math.ceil(many / across)
  const inLine = (j: number): number => Math.min(across, many - j * across)
  const deep = (i: number): number => Math.ceil((many - i) / across) * PITCH - 1
  times(Math.min(across, many), i => put(x + i * PITCH + 1, y, 1, deep(i), INK))
  times(lines, j => {
    const top = y + j * PITCH
    put(x, top - (j === 0 ? -1 : 2), across * PITCH - 1, j === 0 ? 1 : 4, PAPER)
    if (j > 0) put(x, top - 2, inLine(j - 1) * PITCH - 1, 1, INK)
    put(x, top, inLine(j) * PITCH - 1, 1, INK)
    if (j === lines - 1) put(x, top + 3, inLine(j) * PITCH - 1, 1, INK)
  })
  times(Math.min(across, many) - 1, i => put(x + i * PITCH + 4, y, 1, deep(i + 1), PAPER))
  times(many, i => put(x + (i % across) * PITCH + 2, y + Math.floor(i / across) * PITCH + 1, 1, 1, INK))
}
/** The same in a terminal, which has letters of its own. So they are all on whole characters, and a full page goes up a line at a time. */
const realLetters = (x: number, y: number, across: number, down: number, { letters: typed, turned }: Typed, isWaiting: boolean): void => {
  const [left, top] = [(Math.ceil(x / ACROSS) + 1) * ACROSS, Math.ceil(y / DOWN) * DOWN]
  const type = (i: number, row: number, sign: string): void => put(left + (i % across) * ACROSS, top + row * DOWN, ACROSS, DOWN, signed(INK, sign))
  const gone = turned < 1 ? Math.floor(turned * (down + 1)) : 0
  times(turned < 1 ? across * down : typed, i => {
    const row = Math.floor(i / across) - gone
    if (row >= 0) type(i, row, 'z')
  })
  if (turned === 1 && typed < across * down && !isWaiting) type(typed, Math.floor(typed / across), '│')
}
/** The page on his screen, which fills with the letter his face is on. Once it is full it slides up, and an empty one follows. */
export const zeds = (x: number, y: number, w: number, h: number, t: number): void => {
  const [across, down] = roomOn(w, h, paint.isCoarse)
  const most = across * down
  const page = typedAt(t, most, paint.isCoarse)
  const { letters: typed, turned } = page
  // The cursor blinks until there is something to do.
  const isWaiting = t < 0 && Math.floor((t - BEFORE_KEY) / 5) % 2 === 1
  r(x, y, w, h, PAPER)
  if (paint.isCoarse) return realLetters(x, y, across, down, page, isWaiting)
  // Two pixels of desk between one page and the next.
  const gone = Math.round((h + 2) * ease(turned, 0, 1))
  within(x, y, x + w, y + h, () => {
    if (turned < 1) {
      within(x, 0, x + w, y + h - gone, () => letters(x + 2, y + 2 - gone, across, most))
      r(x, y + h - gone, w, 2, PALE)
    }
    const top = turned < 1 ? y + h + 2 - gone : y
    if (typed > 0) letters(x + 2, top + 2, across, typed)
    if (typed < most && !isWaiting) r(x + 2 + (typed % across) * PITCH, top + 2 + Math.floor(typed / across) * PITCH, 1, 4, INK)
  })
}

// ---- Asleep ----

/** He nods, jerks awake, breathes in, lets go, hits the keys, and has settled. */
const [NODS, JERKS, IS_AWAKE, BREATHES, DROPS, HITS, SETTLES] = [6, 12, 13.6, 20, 21.4, 24.2, 26.3] as const
/** He is fast asleep from here on, and the clock comes up a moment later. For a picture that never moves he has just breathed out. */
export const LIES = 28
export const CLOCK_COMES = 30
const BREATH = 34
export const STILL_ASLEEP = LIES + BREATH
/** When he lifts his head once it rings, and is up, when the key drops off his cheek, when he looks at his page and clears it, and when he is done. */
const [LIFTS, IS_UP, DROPS_KEY, LOOKS, LOOKED] = [QUIET + 1, QUIET + 9, QUIET + 14, QUIET + 18, QUIET + 32] as const
export const CLEARS = QUIET + 26
/** How long he is about getting up from his keyboard, and from the message box, once it rings. */
export const WAKES = QUIET + 34
export const WAKES_ON_BOX = QUIET + 20
/** If there is still none, he is only up for as long as it takes to look at the clock, and lies down again. */
export const LOOKS_AGAIN = QUIET + 18

/** How far down he is, from 0 to 1, and a little further as he lands. In a terminal he goes by half a character, so there he has to nod further for it to be seen. */
const downAt = (t: number): number => {
  const nod = paint.isCoarse ? 0.5 : 0.22
  if (t < NODS) return 0
  if (t < JERKS) return nod * ease(t, NODS, JERKS)
  if (t < IS_AWAKE) return nod * (1 - ease(t, JERKS, IS_AWAKE))
  if (t < DROPS) return -0.06 * bump(t, BREATHES, DROPS)
  if (t < HITS) return ((t - DROPS) / (HITS - DROPS)) ** 2

  return 1 + 0.12 * bump(t, HITS, SETTLES)
}
const isShutAt = (t: number): boolean => isIn(t, 9, JERKS) || t >= DROPS
/** How much of that is left as he gets up again. */
const stillDown = ({ rung = 0, leaving = 0 }: Moment): number => (1 - ease(rung, LIFTS, IS_UP)) * (1 - ease(leaving, 0, 1))

type Box = readonly [x: number, y: number, w: number, h: number]
/** It is his head that lies there, so it is lower than all of him would be, and only a thin line of his clothes shows under it. */
const HEAD = 11
/** His clothes begin so many rows below the top of it. */
const COLLAR = 10
/** Where it lies, by its left side, by what it lies on, and by how wide it is there. */
const lies = (x: number, ground: number, w: number): Box => [x, ground - HEAD, w, HEAD]
/**
 * Where he falls asleep: his body as he sits or stands there, `up`, and as he lies, `down`, which is always the same box; how
 * far his left eye is from its left side at first, how far apart they are, and how far that one is from it as he sleeps; the top of what he lies on; how far his eyes
 * slip over toward the keys, and how much his top leaves bare on the other side. `behind` draws his arms, legs and hands that
 * his body and the keys go over, and `over` what goes over them. A `lid` hides whatever of him is below its top, and `perch`
 * is where his arm lies once that is in front, for whatever stands on it.
 */
export type Bed = {
  up: Box
  down: Box
  face: readonly [across: number, gap: number, asleep?: number]
  line: number
  /** Where the clock stands: beside him, or on his other side if there is only room there. */
  clock: number
  /** Where what he held comes to lie, by the end that was in his hand. */
  drops: number
  /** How far something falls that drops off his face. */
  floor?: number
  side?: number
  lean?: number
  lid?: number
  perch?: number
  behind: (p: number, box: Box) => void
  over?: (p: number, box: Box) => void
}
/** How far through his fall his arms come to lie over what is in front of him. */
const FLOPS = 0.7
/** His arms slip down beside him, each from one height to another. */
const leftArm = (p: number, [x]: Box, up: number, down: number): void => stub(x - at(4, 5, p), at(up, down, Math.max(0, p)))
const rightArm = (p: number, [x, , w]: Box, up: number, down: number): void => stub(x + w - at(1, 0, p), at(up, down, Math.max(0, p)), true)
/**
 * The right one flops out over the keys with its hand, which was `far` from him and `high`. It reaches further than an arm is
 * long, so there are two of it, one just past the other.
 */
const reaches = (p: number, [x, , w]: Box, up: number, down: number, far: number, high: number): void => {
  const y = at(up, down, p)
  stub(x + w - 1, y, true)
  if (Math.round(2 * p) > 0) stub(x + w - 1 + Math.round(2 * p), y, true)
  if (p < FLOPS) hand(x + w + at(far, 5, p), at(high, down, p))
  else r(x + w + at(far, 5, p), y, 4, 3, HAND)
}
/** His legs fold up under him as he comes down to what he stands on. */
const legsTo = ([x, y, , h]: Box, ground: number): void => {
  const long = ground - y - h + 1
  if (long > 1) [2, 6, 16, 20].forEach(q => r(x + q, y + h - 1, 2, long, CLAY))
}
export const ON_LAPTOP: Bed = {
  up: [12, 27, 24, 17],
  down: lies(17, 44, 27),
  face: [7, 12],
  line: 41,
  clock: -12,
  drops: 30,
  floor: 48,
  side: 3,
  lean: 2,
  behind: (p, box) => {
    legsTo(box, 48)
    leftArm(p, box, 35, 41)
    reaches(p, box, 35, 38, 3, 35)
  },
}
/** He hops between two keys on this one, and lies the other way round if he is on the right one. */
export const onGiant = (isRight: boolean): Bed => ({
  up: [isRight ? 14 : 6, 20, 24, 16],
  down: lies(isRight ? 11 : 5, 40, 27),
  face: [7, 12],
  line: 40,
  clock: 58,
  drops: 2,
  behind: (p, box) => {
    legsTo(box, 40)
    leftArm(p, box, 28, 36)
    rightArm(p, box, 28, 36)
  },
})
const ON_BIG: Bed = {
  up: [12, 23, 24, 20],
  down: lies(14, 42, 28),
  face: [7, 12],
  line: 42,
  clock: 58,
  drops: 3,
  perch: 40,
  behind: (p, box) => {
    if (p >= FLOPS) return
    leftArm(p, box, 32, 39)
    rightArm(p, box, 32, 39)
  },
  over: (p, [x, , w]) => {
    if (p < FLOPS) return [x - 4, x + w].forEach(q => hand(q, at(36, 39, p)))
    // Both lie on the keys in front of him, and each is longer than an arm out to the side.
    within(0, 0, 60, 43, () => [0, 2].forEach(q => {
      stub(x - 5 + q, 40)
      stub(x + w - 2 + q, 40, true)
    }))
  },
}
/**
 * In a terminal this is the only place where he sleeps. He keeps his whole width there, as he goes down behind the keys by two halves of a
 * character, and both his hands drop onto them. They have a color of their own: with his arms beside him he was one large lump.
 */
const BIG_IN_TERMINAL: Bed = {
  up: [12, 23, 24, 20],
  down: [12, 32, 24, 12],
  face: [7, 12, 5],
  line: 42,
  clock: 58,
  drops: 3,
  behind: p => {
    if (p >= FLOPS) return
    stub(8, 32)
    stub(35, 32, true)
  },
  over: p => [8, 36].forEach(x => hand(x, p < FLOPS ? 36 : 40)),
}
export const onBig = (): Bed => (paint.isCoarse ? BIG_IN_TERMINAL : ON_BIG)
export const ON_SMALL: Bed = {
  up: [10, 28, 24, 18],
  down: lies(17, 47, 27),
  face: [7, 12],
  line: 44,
  clock: 58,
  drops: 11,
  floor: 48,
  side: 3,
  lean: 2,
  behind: (p, box) => {
    ;[2, 17].forEach(q => r(box[0] + q - 4 * Math.max(0, p), 46, 5, 2, HAND))
    leftArm(p, box, 36, 44)
    reaches(p, box, 36, 41, 2, 37)
  },
}
/** Here the lid is between him and us, so he hangs over it. */
const LID = 32
/** His left hand, beside it. */
const BESIDE = [2, 41] as const
export const OVER_LID: Bed = {
  up: [10, 20, 24, 14],
  down: lies(11, 35, 27),
  face: [5, 12],
  line: 30,
  clock: 54,
  drops: 1,
  floor: LID,
  lid: LID,
  behind: p => {
    // His hands go down behind the lid.
    const gone = 6 * Math.max(0, Math.min(1, (p - 0.25) / (FLOPS - 0.25)))
    hand(2 + gone, 41)
    hand(38 - gone, 41)
  },
  over: (p, [x, , w]) => {
    if (p <= 0.25) {
      dressed.hold?.(...BESIDE)
      hand(...BESIDE)
    }
    if (p < FLOPS) return
    const long = Math.round(6 * Math.min(1, p))
    ;[x + 1, x + w - 6].forEach((q, i) => {
      r(q, LID, 5, long, CLAY)
      within(q, LID, q + 5, LID + long, () => dressed.hang?.(q, LID, i === 1))
    })
  },
}
/** The message box, for when he had no computer. */
const BOX: Bed = {
  up: [12, 28, 24, 16],
  down: lies(11, 48, 27),
  face: [4, 14],
  line: 48,
  clock: 58,
  drops: 5,
  behind: (p, box) => {
    legsTo(box, 48)
    leftArm(p, box, 36, 44)
    rightArm(p, box, 36, 44)
  },
}

/** His body, `lean` of it bare at the top left, with all he wears. It is as wide as he is by now, and his clothes go along. `p` is how far down
 * he is: there the first row of them shows, whether he breathes in or out, and on the way there less and less. */
const lying = ([x, y, w, h]: Box, lean: number, p: number): void => {
  const [all, down] = [h - COLLAR, Math.max(0, Math.min(1, p))]
  Object.assign(paint, { wider: w - 24, sunk: [y + h - Math.max(1, Math.round(all + (1 - all) * down)), down] })
  if (lean > 0) {
    r(x + lean, y, w - lean, 2, CLAY)
    r(x + lean / 2, y + 2, w - lean / 2, 3, CLAY)
    r(x, y + 5, w, h - 5, CLAY)
  } else r(x, y, w, h, CLAY)
  paint.head = [x, y]
  dressed.body?.(x, y, h)
  paint.sunk = undefined
}
/** The key his face was on, which sticks to his cheek until it drops off. Below the top of the keys it is out of sight. */
const stuckKey = (x: number, y: number, rung: number, floor: number): void => {
  const u = Math.max(0, rung - DROPS_KEY)
  if (rung < LIFTS + 2 || paint.isCoarse) return
  within(0, 0, 60, floor, () => {
    r(x, y + 1.6 * u * u, 4, 3, PALE)
    r(x + 1, y + 1 + 1.6 * u * u, 2, 1, GRAY)
  })
}
/** What is behind him: a screen from `edge` on, for instance, and in front of him, such as the keys. */
type Around = { behind: () => void; front: () => void; edge: number }
/**
 * Him asleep there, or on his way down or up again. Nothing of him but his eyes, his arms and his legs moves in that box. What
 * he wears goes behind the screen, if it reaches that far, and never over it.
 */
const sleeps = ({ up, down, face: [across, gap, asleep = gap === 12 ? 7 : across + 1], line, floor = line, side = 0, lean = 0, lid, perch, drops, behind, over }: Bed, around: Around, moment: Moment, hasKey: boolean): void => {
  const { t, rung, leaving = 0 } = moment
  const isWaking = rung !== undefined
  const p = downAt(t) * stillDown(moment)
  // He lets go of what he holds as he drops off, and has it again before he is all the way up.
  const letGo = Math.min((t - DROPS) / FALLS, (p - 0.15) / 0.5)
  paint.isLetGo = letGo > 0
  // His eyes are a little behind the rest of him.
  const q = Math.max(0, downAt(t - 0.7) * stillDown({ ...moment, rung: Math.max(0, (rung ?? 0) - 0.7) }))
  const breath = t > LIES && !isWaking && leaving === 0 ? Math.round((1 - Math.cos(((t - LIES) / BREATH) * Math.PI * 2)) / 2) : 0
  const [x, y, w, h] = [0, 1, 2, 3].map(i => at(up[i] ?? 0, down[i] ?? 0, p)) as unknown as Box
  // In a terminal he goes by half a character here as well, which leaves no room for a breath.
  const top = paint.isCoarse ? settled(x, y)[1] : y - breath
  const him = (from: number, to: number): void => within(from, -HEIGHT, to, lid ?? HEIGHT, () => lying([x, top, w, h + y - top], p > FLOPS ? lean : 0, p))
  him(Math.max(x + w, around.edge), 2 * WIDTH)
  around.behind()
  behind(p, [x, y, w, h])
  Object.assign(paint, { lid: p >= FLOPS ? (perch ?? lid) : lid, isAside: lid !== undefined })
  him(-WIDTH, around.edge)
  Object.assign(paint, { lid: undefined, isAside: false })
  Object.assign(paint, { head: [x, paint.isCoarse ? top : y], moved: [0, 0] })
  // Awake again he looks at what he wrote, and blinks at it.
  const isAwake = (rung ?? 0) >= IS_UP - 2
  const look: Look = leaving > 0.6 ? 'open' : isAwake ? (isIn(rung ?? 0, LOOKS + 5, LOOKS + 7) ? 'shut' : 'open') : isShutAt(t) ? 'shut' : 'open'
  // They come to lie right over the keys, unless there is something on his face that has to fit in between. In a terminal
  // they stay out of the characters that the keys are in, which have two colors already.
  const rests = Math.max(down[1] + 1, line - Math.max(5, dressed.beard ?? 0))
  const [from, to] = [up[1] + 4, hasKey && paint.isCoarse ? Math.min(36, rests) : rests]
  // There they are always half a character under the top of his head at least, or what he wears would be over them.
  const high = Math.max(paint.isCoarse ? top + STEP : 0, at(from, to, q))
  // A shut eye is a whole character wide there, so it is where he sleeps with it at once, or it would be on the edge of his face on the way.
  const slips = paint.isCoarse && look === 'shut' && !isAwake ? 1 : q
  const eye = x + Math.floor((w - 24) / 2) + at(across, asleep, slips) + Math.round(side * q) + (hasKey && isIn(rung ?? 0, LOOKS, LOOKED) ? 2 : 0)
  eyes(eye, high, look, gap)
  if (hasKey && isWaking && leaving === 0) stuckKey(eye + gap - 3, high + 5, rung, floor)
  paint.wider = 0
  around.front()
  over?.(p, [x, y, w, h])
  if (letGo > 0) dressed.falls?.(Math.min(1, letGo), drops, lid === undefined ? undefined : [BESIDE[0] + 2, BESIDE[1]])
}

/** A computer without him: what is behind him, with whatever is on its screen, and the keys or the lid that he sits at, or sleeps on. */
export type Desk = { behind: (screen: (x: number, y: number, w: number, h: number) => void) => void; keys: () => void }
/** Asleep on the keyboard of the computer he was at. What is lit of its screen begins at `glass`, with a frame around that. */
export const napping = (bed: Bed, desk: Desk, glass: number, screen: (x: number, y: number, w: number, h: number) => void, moment: Moment, shown?: Clock): void => {
  const behind = (): void => {
    desk.behind(screen)
    if (shown !== undefined) clock(shown, paint.isCoarse ? undefined : bed.clock)
  }
  sleeps(bed, { behind, front: desk.keys, edge: glass - 2 }, moment, true)
}
/** Asleep on the message box. */
export const flopped = (moment: Moment): void => sleeps(BOX, { behind: () => undefined, front: () => undefined, edge: WIDTH }, moment, false)
