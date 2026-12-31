import { draw, hearAll, play } from './clawd'
import type { Told } from './clawd'
import { filmOf, heldOf, MOST } from './film'
import type { View } from './film'
import { begin, FRAME_MS, FRAMES_PER_TICK } from './motion'
import type { Live } from './motion'
import { HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'
import { everyoneFrom } from './wardrobe'

/**
 * VS Code's chat panel can't draw him live, but it does show a picture that plays. So there he is filmed: what he does in the next
 * while is played ahead, just as it goes where he is drawn live, and `film.ts` makes one picture of it. Each take goes on from the last.
 */

/** How long a take is at most, in frames, and how many different pictures there may be in it: with more it is too large, and plays less smoothly. */
const LONGEST = 600
const MOST_PICTURES = 60
/** And in the first one after he was told something new. Nothing is to be seen of that until it is made, so it is short. */
const FIRST_PICTURES = 20
/** However much he moves about in it, a take is more than a glimpse: so many frames, if they fit. */
const SHORTEST = 48
/** After so many frames without anything new he stands still. VS Code paints whatever plays about thirty times a second, so until he moves again he is a picture that doesn't. */
const STANDS = 30

/** What he is filmed with: what any drawing of him is given, and how many helpers there is room for. */
type Cast = Told & { room: number }
/** A film of him, from when on it plays and for how many milliseconds, and how he was right before each tick of it, with how it leaves him at last. */
type Take = { key: string; cast: Cast; source: string; since: number; lasts: number; states: readonly Live[] }

/** How many films there were so far. */
let takes = 0
/** How many pictures went into the last one that was too large, so that the next one isn't made twice. */
let fits = MOST_PICTURES
const shoot = (live: Live, { room, moves }: Cast, most = fits): Pick<Take, 'source' | 'lasts' | 'states'> => {
  const frames: (readonly Part[])[] = []
  const states: Live[] = []
  const pictures = new Set<string>()
  let last = ''
  let same = 0
  while (frames.length < LONGEST && (pictures.size < most || frames.length < SHORTEST)) {
    const part = frames.length % FRAMES_PER_TICK
    if (part === 0) states.push(structuredClone(live))
    live.now += FRAME_MS
    play(live, part, room, { isStill: false, isSeen: true })
    const parts = draw(live, { room }, false)
    const picture = JSON.stringify(parts)
    same = picture === last ? same + 1 : 0
    // He stood still all along, and now he moves: the next take begins with that.
    if (same === 0 && pictures.size === 1 && frames.length > STANDS) break
    last = picture
    pictures.add(picture)
    frames.push(parts)
    if (pictures.size > 1 && same >= STANDS) break
  }
  // It ends where a tick does, as the next one begins with a tick: anything in between would be left out.
  const whole = Math.floor(frames.length / FRAMES_PER_TICK) * FRAMES_PER_TICK
  let long = whole
  if (states.length === long / FRAMES_PER_TICK) states.push(live)
  // For whoever asked for less motion, who only ever sees this one.
  const still = draw(live, { room }, true)
  const view: View = [0, 0, WIDTH + room * HELPER_WIDTH, HEIGHT]
  const film = () => filmOf(at => frames[at] ?? still, { moments: [...frames.keys()].slice(0, long), rests: 0, still: -1, pace: 1000 / FRAME_MS, take: (takes += 1) }, view)
  let made = pictures.size === 1 ? heldOf(frames[0] ?? still, still, view) : film()
  // With helpers there is much more to each picture. Then it ends sooner, at a tick, and the next one goes on from there.
  while (made.plays.length > MOST && long > FRAMES_PER_TICK) {
    long = Math.max(1, Math.floor((0.9 * long * MOST) / made.plays.length / FRAMES_PER_TICK)) * FRAMES_PER_TICK
    made = film()
  }
  if (most > FIRST_PICTURES) fits = Math.max(FIRST_PICTURES, long < whole ? Math.floor((pictures.size * long) / whole) : Math.min(MOST_PICTURES, fits + 5))
  const { plays, always } = made

  return { source: moves === true ? always : plays, lasts: long * FRAME_MS, states: states.slice(0, long / FRAMES_PER_TICK + 1) }
}

let take: Take | undefined
/** The one after it, made while that still plays, so that he doesn't stand still until it is there. */
let next: Take | undefined
/** How he is at this moment of a take, as the tick began that it is in, or at the end of it once it is over. */
const stateAt = ({ since, states }: Take, now: number): Live | undefined => states[Math.min(states.length - 1, Math.max(0, Math.floor((now - since) / (FRAME_MS * FRAMES_PER_TICK))))]

/**
 * The film to show now, and in how many milliseconds the next one is due. Until then it stays the same one as long as he is told
 * nothing new, or it would begin again, unless the computer's clock was set back. If he is told something, he goes on from where he is to be seen just then.
 */
export const filmFor = (cast: Cast, now: number, arrives?: number): { source: string; due: number } => {
  const key = JSON.stringify(cast)
  if (take === undefined || take.key !== key || now < take.since || now >= take.since + take.lasts) {
    if (take?.key === key && next !== undefined && now >= take.since + take.lasts) {
      take = { ...next, since: now }
      next = undefined

      return { source: take.source, due: take.lasts }
    }
    const isNew = take !== undefined && take.key !== key
    next = undefined
    const { room: _, moves: __, own: ___, everyone, most, chosen, dials, ...doing } = cast
    const live = (take && stateAt(take, now)) ?? begin(doing, everyoneFrom(everyone), arrives, most, chosen, now, dials)
    live.now = now
    hearAll(live, doing, cast)
    take = { ...shoot(live, cast, isNew ? FIRST_PICTURES : undefined), key, cast, since: now }
  }

  return { source: take.source, due: take.since + take.lasts - now }
}
/** Makes the next film ahead, if he is told nothing new until then. */
export const filmAhead = (): void => {
  const last = take?.states.at(-1)
  if (take === undefined || last === undefined || next !== undefined) return
  const live = structuredClone(last)
  live.now = take.since + take.lasts
  next = { ...shoot(live, take.cast), key: take.key, cast: take.cast, since: live.now }
}
