import { ACROSS, DOWN } from './cells'
import { ease, GRAY, half, HEIGHT, LINE, paint, PALE, put, r, STEP } from './pixels'
import { besideHat, thought } from './thoughts'

/**
 * A message that the person sent from somewhere else, such as their phone: one comes up beside him and buzzes, and what is
 * on it hops out, over his head, and is his thought. It is on his left, where nothing else ever stands. It has no say in when
 * he thinks or works, and is cut short if something else comes up. When it plays is in `motion.ts`. All in tenths of a second.
 */

const [WIDE, TALL] = [12, 23] as const
const SCREEN = '#2d4a63'
/** Where it stands, from its left side, and its top. */
const [LEFT_AT, TOP] = [-9, HEIGHT - TALL] as const
/** The top of his head. */
const HEAD = 28
const [IS_UP, STILLS, HOPS_OUT, SINKS] = [3.5, 6.5, 7.5, 13] as const
/** When it is his thought, and when the phone is gone as well. */
export const LANDS = 14
export const PHONE_LASTS = 18

const mix = (a: number, b: number, p: number): number => a + (b - a) * p
/** Up with a touch too much, and settled. */
const popUp = (p: number): number => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2)
/** Where he looks meanwhile: over at it, and then after what hops out of it. Drawn coarsely there is no room to look any further up. */
export const looksAt = (t: number): { ex: number; ey: number } => ({ ex: Math.round(mix(-3, 1, ease(t, HOPS_OUT, LANDS))), ey: Math.max(paint.isCoarse ? -1 : -3, -Math.round(3 * ease(t, HOPS_OUT - 1, HOPS_OUT + 2))) })
/** In a terminal, when what hops out of it is as high up as his thought. The phone goes down meanwhile, or it would stand right under the tail of that. */
const IS_HIGH = 10.5
const SINKS_THERE = [8.5, 14.5] as const
/** There it is a pale square on its screen, two characters wide. It goes straight up, and grows into his thought in the same steps as any other. */
const hopsUp = (t: number): void => {
  const x = -besideHat(0, 12, HEAD)
  if (t >= IS_HIGH) return thought(x, HEAD, 0, mix(0.4, 0.9, (t - IS_HIGH) / (LANDS - IS_HIGH)))
  const p = ease(t, HOPS_OUT, IS_HIGH)
  const [left, top] = [mix(LEFT_AT + 3, x + 14, p), mix(TOP + 7, HEAD - 4 * STEP, p)]
  // In front of the phone it takes up whole characters, which have no room for a third color.
  const by = top > TOP - STEP ? DOWN : STEP
  r(2 * Math.round(left / 2), by * Math.round(top / by), 2 * ACROSS, DOWN, PALE)
}
/** All of it `t` after it began. `gone` is how far it has been put away for something else, from 0 to 1. */
export const phone = (t: number, gone: number): void => {
  const { drop } = paint
  const isBuzzing = t >= IS_UP && t < STILLS
  const down = Math.max(TALL * (1 - popUp(t / IS_UP)) + TALL * (paint.isCoarse ? ease(t, ...SINKS_THERE) : ease(t, SINKS, PHONE_LASTS)), 0) + HEIGHT * gone
  if (paint.isCoarse) {
    // Three whole characters each way, which it also moves by, as two colors is all that one has.
    paint.drop += DOWN * Math.round(down / DOWN)
    r(LEFT_AT + 1, 24, 12, 24, GRAY)
    r(LEFT_AT + 3, 28, 8, 16, SCREEN)
  } else {
    // Its frame with round corners, its screen, and on that where one speaks and a line to swipe.
    const x = LEFT_AT + (isBuzzing ? (Math.floor(t * 1.5) % 2 === 0 ? -0.5 : 0.5) : 0)
    paint.drop += down
    put(x + 1, TOP, WIDE - 2, TALL, GRAY)
    put(x, TOP + 1, WIDE, TALL - 2, GRAY)
    put(x + 1.5, TOP + 2, WIDE - 3, TALL - 4, SCREEN)
    ;[TOP + 3, TOP + TALL - 4].forEach(y => put(x + 4.5, y, 3, 1, GRAY))
    if (isBuzzing) [3, 15].forEach(dy => r(LEFT_AT + WIDE + 2 + Math.floor((t * 1.5) % 2), TOP + dy, 1, 4, LINE))
  }
  if (t >= 5 && t < LANDS && paint.isCoarse) {
    if (t >= HOPS_OUT) paint.drop = drop + DOWN * Math.round((HEIGHT * gone) / DOWN)
    hopsUp(t)
  } else if (t >= 5 && t < LANDS) {
    // From a small one on its screen to the one over his head. The two dots under that come up as it gets there.
    const p = ease(t, HOPS_OUT, LANDS)
    const grows = popUp((t - 5) / 2)
    const [w, h] = [mix(8 * grows, 24, p), mix(6 * grows, 10, p)]
    const [cx, cy] = [mix(LEFT_AT + WIDE / 2, 18, p), mix(TOP + 11, 13, p) - 9 * Math.sin(p * Math.PI)]
    const [left, top, corner] = [half(cx - w / 2), half(Math.max(0.5, cy - h / 2)), Math.round(mix(1, 2, p))]
    if (p > 0) paint.drop = drop + HEIGHT * gone
    put(left, top + 1, half(w), half(h) - 2, PALE)
    put(left + corner, top, half(w) - corner * 2, half(h), PALE)
    if (p > 0.8) thought(0, HEAD, 0, 2 * (p - 0.8))
  }
  paint.drop = drop
}
