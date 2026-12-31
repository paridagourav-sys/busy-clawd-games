import { BESIDE_HIM } from './held'
import { him, isIn } from './idles'
import { CLAY, dressed, ease, eyes, GOLD, half, HAND, HEIGHT, paint, put, r, STEP, within } from './pixels'
import type { Look } from './pixels'

/**
 * While a loop or a reminder waits, there is a yellow note on his forehead, whatever he does. It never moves, as that may be
 * all day. When it goes off the note flaps until he has his hands free: he squints up at it, takes it off, reads it and sticks
 * it back on, or puts it away if nothing waits any more. In a terminal it would run into his hat, so there he holds it in his left
 * hand instead. When he does so is in `motion.ts`. All in tenths of a second.
 */

const LINES = '#94701c'
/** The lower side of it, which shows as it flaps. */
const UNDER = '#fbe3a6'
const SIZE = 8
/** How far under his eyes he holds it, from the top of his head. */
const HELD = 10
/** When he looks up at it, when he takes it off, if he has a hand for it, when he reads it, when he sticks it back on, and when he is done. */
const [LOOKS_UP, TAKES, READS, BACK, STUCK] = [3, 9, 12, 22, 25] as const
export const NOTE_LASTS = 27.5
export const [WAKES_HIM, TAKES_IT] = [LOOKS_UP, TAKES]
/** One flap. */
const FLAP = 5

/**
 * `on` is how much of it there is, from 0 to 1, as it comes and goes. Since it went off, `t` is how far he is with it and
 * `flaps` for how long it has been flapping, which goes on while his hands are full. `isFree` is while they aren't, `into` is
 * how much he is still at it, which falls from 1 to 0 as something else comes up, and `stays` whether it goes back on. In a terminal
 * it may be on the floor: how far down it still is once he is up again is `lies`.
 */
export type Note = { on: number; t?: number | undefined; flaps: number; isFree: boolean; into: number; stays: boolean; lies?: number }

/** How far it is off his forehead, from 0 to 1. One that doesn't go back on stays in his hands, and goes down with them. */
const offBy = ({ t = 0, into, stays }: Note): number => ease(t, TAKES, READS) * (stays ? 1 - ease(t, BACK, STUCK) : 1) * (stays ? into : 1)
const downBy = ({ t = 0, into, stays }: Note): number => (stays ? 0 : (HEIGHT - 24) * (1 - (1 - ease(t, BACK, STUCK)) * into))
/** How he is while he is at it, or nothing while he only has it on. In a terminal `lift` is how high his left arm is. */
export type Attends = { ex: number; ey: number; look: Look; squash: number; isSquinting: boolean; hands: number; lift?: number }
/** `eye` is how far his left eye is from his left side as he sits or stands there. */
export const attendsTo = (note: Note | undefined, eye = 4): Attends | undefined => {
  if (note?.t === undefined || !note.isFree || note.t < LOOKS_UP) return undefined
  if (paint.isCoarse) return looksOver(note, note.t, eye)
  const { t, into, stays } = note
  const isReading = isIn(t, READS - 1, BACK) && into === 1
  // Two lines, from left to right.
  const along = ((t - READS) % 5) / 5
  const slaps = stays && isIn(t, STUCK - 0.6, NOTE_LASTS - 0.8)

  return { ex: isReading ? Math.round(-1 + 3 * Math.max(0, along)) : 0, ey: isReading ? 2 : isIn(t, TAKES, READS) ? 1 : 0, look: slaps ? 'shut' : 'open', squash: slaps ? 1.6 : 0, isSquinting: t < TAKES + 1, hands: offBy(note) }
}
/** On his feet. */
export const standsWith = ({ ex, ey, look, squash, isSquinting, lift = 0 }: Attends): void => {
  him({ ex, ey, squash, left: lift, look: isSquinting ? 'none' : look })
  // Both eyes go up to it, and to each other.
  if (isSquinting) eyes(18, paint.head[1] + 2, 'open', 11)
}

/** A note by its top left, with `high` of it to be seen. */
const paper = (x: number, y: number, high: number, curls: boolean): void => {
  if (high <= 0) return
  put(x, y, SIZE, high, GOLD)
  if (high > 3) put(x + 1.5, y + 2, 5, 1, LINES)
  if (high > 5) put(x + 1.5, y + 4, 3, 1, LINES)
  if (curls) put(x, y + high, SIZE, 1, UNDER)
}
/** Has him wear it from the next piece of him on, `at` from his left side. It is over whatever is on his head or his face, and under his eyes. */
export const stick = (note: Note, at: number): void => {
  if (paint.isCoarse) return holdOn(note, attendsTo(note)?.lift ?? 0)
  if (offBy(note) > 0) return
  const { body, face } = dressed
  let again = (): void => undefined
  const wear = (x: number, y: number): void => {
    const { t, flaps, on } = note
    const up = t === undefined || t >= TAKES + 1 ? 0 : Math.max(0, Math.sin((flaps / FLAP) * Math.PI * 2))
    const high = half(SIZE * Math.min(1, on) - 4 * up)
    const left = x + at + Math.round(paint.wider / 2)
    // It goes round with his front.
    within(x, y - HEIGHT, x + 24 + paint.wider, y + HEIGHT, () => paper(left + paint.turned, y - 1, high, up > 0.3))
  }
  dressed.body = (x, y, h) => {
    body?.(x, y, h)
    wear(x, y)
    again = () => wear(x, y)
  }
  if (face === undefined) return
  dressed.face = (left, y, gap) => {
    face(left, y, gap)
    again()
  }
}
/** In front of it all while it is in his hands, on its way there or back. */
export const holdNote = (note: Note, at: number): void => {
  const off = offBy(note)
  if (off <= 0 || paint.isCoarse) return
  const [x, top] = paint.head
  const [a, b] = [x + at, half(top - 1 + (HELD + 1) * off + downBy(note))]
  paper(a, b, SIZE, false)
  ;[a - 3, a + SIZE - 1].forEach(q => r(q, b + 3, 4, 4, HAND))
}

// ---- In a terminal ----

/** More of a yellow than his crown has, or a hand's breadth from it they would be the same thing. And its one line. */
export const YELLOW = '#f6d145'
const WRITING = '#b8902f'
/** Three characters wide and two high. His hand is on its third row from the top. */
const [ACROSS, ROWS] = [4, 4] as const
const WIDE = 3 * ACROSS
/** How much of it his hand is over. */
const GRIPS = 2
/** How much there is of it: all of it, but as it comes and goes. One that nothing waits for any more goes once he has lowered it. */
const muchOf = ({ on, t = 0, into, stays }: Note): number => Math.min(1, on) * (stays || t < TAKES ? 1 : (1 - ease(t, STUCK - 0.5, NOTE_LASTS - 0.5)) * into)
/** He looks over at it, raises it to his eyes and lowers it again. `eye` is how far his left one is from his left side otherwise. */
const looksOver = (note: Note, t: number, eye: number): Attends => ({
  ex: note.into > 0.5 && t < STUCK ? 2 - eye : 0,
  ey: 0,
  look: isIn(t, 16.5, 17.5) ? 'shut' : 'open',
  squash: 0,
  isSquinting: false,
  hands: 0,
  lift: STEP * ease(t, TAKES, READS) * (1 - ease(t, BACK, STUCK)) * note.into,
})
/** Which way its loose end is as it flaps, in halves of a character. */
const flapOf = ({ t, flaps }: Note): number => (t === undefined || t >= TAKES + 1 ? 0 : Math.round(Math.sin((flaps / FLAP) * Math.PI * 2)))
/** The half of a character nearest to that far down, wherever he is on his way behind the message box. */
const stepAt = (y: number): number => STEP * Math.round((y + half(paint.drop)) / STEP) - half(paint.drop)
/** Its left side as he holds it with an arm that begins at `x`: clear of any brim, and never past the edge. */
const besideArm = (x: number): number => Math.max(-half(paint.origin), ACROSS * (Math.ceil(x / ACROSS) - 1) - WIDE)
/**
 * It in the hand of an arm from `x` to `end`. It comes out of his hand a row at a time, and goes the same way. In every character
 * there is one other color at most, wherever the rows of those begin: that is why its line and his hand are where they are.
 */
const inHand = (note: Note, x: number, y: number, end: number): void => {
  const rows = Math.round(ROWS * muchOf(note))
  const [left, row] = [besideArm(x), stepAt(y)]
  if (rows > 0) r(left + WIDE, row, end - left - WIDE, STEP, CLAY)
  if (rows < ROWS) return r(left, row - (rows > 1 ? STEP : 0), WIDE, rows * STEP, YELLOW)
  const [top, flap] = [row - 2 * STEP, flapOf(note)]
  r(left, top - flap * STEP, ACROSS, ROWS * STEP, YELLOW)
  r(left + ACROSS, top, WIDE - ACROSS, ROWS * STEP, YELLOW)
  if (flap === 0) r(left + 2, top + STEP, 6, STEP, WRITING)
  else r(left + ACROSS, top + STEP, ACROSS, STEP, WRITING)
  r(left + WIDE - GRIPS, row, GRIPS, STEP, CLAY)
}
/** `u` of its way from there to the floor, where it lies flat with its right end at `at`: it turns over and sways down, as paper does. */
const flutters = (note: Note, u: number, at: number, [x, y]: readonly [number, number]): void => {
  if (muchOf(note) < 0.5) return
  const [from, to] = [besideArm(x), Math.max(-half(paint.origin), ACROSS * Math.floor(at / ACROSS) - WIDE)]
  const thick = STEP * (u < 0.12 ? ROWS : u < 0.3 ? 2 : 1)
  const low = y + 2 * STEP
  // As he lies there his hand is on the floor already.
  const top = stepAt(Math.min(HEIGHT, low + (HEIGHT - low) * Math.min(1, u / 0.9) ** 2)) - thick
  // To one side only: from one side to the other would be two characters at a time.
  const sways = isIn(u, 0.3, 0.9) ? 4 * Math.sin(((u - 0.3) / 0.6) * Math.PI) : 0
  const left = Math.max(-half(paint.origin), ACROSS * Math.round((from + (to - from) * u + sways) / ACROSS))
  // There first one end of it lifts, and then the other.
  const flap = u < 1 ? 0 : flapOf(note)
  if (flap === 0) return r(left, top, WIDE, thick, YELLOW)
  r(left + (flap > 0 ? ACROSS : 0), top, WIDE - ACROSS, thick, YELLOW)
  r(left + (flap > 0 ? 0 : WIDE - ACROSS), top - STEP, ACROSS, thick, YELLOW)
}
/** Has him hold it from the next piece of him on, at the end of his arm. He lets go of it as he does of anything else, and has it back in the same way: see `held.ts`. */
const holdOn = (note: Note, lift: number): void => {
  const { body } = dressed
  /** Behind his laptop none of his arm is to be seen, so there he holds it up over that. */
  const overLid = (): readonly [number, number] => [paint.head[0] - 4, paint.head[1] + 2 * STEP]
  if (muchOf(note) >= 0.5 / ROWS) {
    dressed.hold = () => {
      const [x, y] = overLid()
      if (paint.isLetGo !== true) inHand(note, x, y - lift - paint.shrug, paint.head[0])
    }
  }
  dressed.falls = (u, at, from) => flutters(note, u, at, from === undefined ? paint.arms[0] : overLid())
  dressed.body = (x, y, h) => {
    body?.(x, y, h)
    if (paint.isLetGo === true || paint.isAside === true) return
    const { lies = 0 } = note
    const [arm, high] = paint.arms[0]
    if (lies > 0) flutters(note, lies, BESIDE_HIM, [arm, high])
    else inHand(note, arm, high, arm)
  }
}
