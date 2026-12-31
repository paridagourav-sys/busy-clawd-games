import { ARRIVE } from './arrivals'
import type { Reel, View } from './film'
import { IDLE } from './idles'
import { ARRIVES, COMES, fliesFor, landsAt, lastsFor, LEAST_READ, LETTER, MESSAGE, opens, opensAt, READS, thrownFrom } from './mail'
import type { Plane, Reading, Show } from './mail'
import { MOUSE, seatFor } from './mouse'
import { LIES, STILL_ASLEEP } from './nap'
import { LEFT } from './pixels'
import type { Part } from './pixels'
import type { Kind, Turn } from './repertoire'
import { CHEER, COMPUTER, computerAt, frame } from './scenes'
import type { Scene, Shown } from './scenes'
import { SPENT } from './spent'
import { SWARM, swarmOn } from './swarm'
import type { Swarm } from './swarm'
import { SILLY } from './thoughts'
import { atLock, nods, OPENS, PAGE, PAGES, SLIPS, STAYS_OPEN, TRIAL, winces } from './trials'
import type { Trying } from './trials'

/**
 * Every kind of animation there is in his window, and what there is to see of each: all of it, from beginning to end. What goes on for as
 * long as Claude works has a stretch that says what it is instead, and ends the way it began, so that it can go round and round.
 */

/**
 * A kind, and him at each of it: `draw` has any moment of its `reel`, `view` is how much of that is to be seen, which is always all there
 * is to it, and `sizes` how large each of his pixels is, also in a narrow window. The folded `row` has a picture of the one that says best
 * what the kind is, at the moment that does, with only the middle of it to be seen, or he would be too small.
 */
export type Shelf = {
  kind: Kind
  draw: (which: number, t: number) => Part[]
  reel: (which: number) => Reel
  view: View
  sizes: readonly [number, number]
  row: { id: string; at?: number; view: View; size: number }
}
/** All moments from one to another, each so much later than the last. */
const through = (from: number, to: number, step = 1): number[] => Array.from({ length: Math.floor((to - from) / step + 0.001) + 1 }, (_, i) => from + i * step)
type Timed = Turn & { lasts?: number }
/** Right in the middle of it, unless it says otherwise. */
const clearest = ({ still, lasts = 0 }: Timed): number => still ?? lasts / 2
/** One of a kind, by its place in the list, with how long it takes if it says so. */
const timed = (kind: Kind, which: number): Timed => kind.turns[which] ?? { id: '', name: '' }
/** How far something is on its way from one moment to another, from 0 to 1. */
const along = (t: number, from: number, to: number): number => Math.max(0, Math.min(1, (t - from) / (to - from)))
const alone = frame.bind(undefined, 'idle', 0, 0, undefined, undefined, 0)

/** Fewer pictures than this aren't much of an animation, so of one like that there is all to be seen. */
const LEAST = 6
/**
 * Of what lasts so long only what there is to see. He stands there before he begins and once he is done, which is as it should be while
 * somebody works, but whoever looks at a picture of it waits for him. A single one is left of that at either end.
 */
const lively = (draw: (t: number) => Part[], lasts: number): number[] => {
  const isAs = (one: number, other: number): boolean => String(draw(one)) === String(draw(other))
  let [from, to] = [0, lasts]
  while (from + 1 < to && isAs(from + 1, 0)) from += 1
  while (to - 1 > from && isAs(to - 1, lasts)) to -= 1

  return to - from < LEAST ? through(0, lasts) : through(from, to)
}

// ---- At his computer ----

const WORK = { act: 'code', t: 45 } as const
/** He changes a line, and then the page as it was comes down over that, as another one does whenever he begins something else. His hands are back where they were by then. */
const [CHANGED, ROUND] = [52, 60] as const
const working = (which: number, t: number): Part[] =>
  frame('code', t, which, { act: 'code', t: t < CHANGED ? t : 0 }, undefined, 0, undefined, false, t < CHANGED ? {} : { cover: { from: { act: 'code', t: CHANGED }, by: along(t, CHANGED, ROUND - 1) } })
/** Each way of using the mouse is back where it began after so long. */
const MOUSE_ROUNDS = [62, 62, 70] as const

/**
 * A workflow from its beginning to its end, by frames, of which there are three to a tenth of a second: the swarm comes down over the bars,
 * more and more of its agents are done, and once all of them are, it goes up again. `DONE` has how many are by then, and every so often
 * there are a few more at once, so that each number can be read. That many are enough for a swarm, and few enough for a small picture.
 */
const DONE = [1, 3, 5, 7, 10, 15, 21, 28, 36] as const
const [EVERY_FEW, IS_DONE, SWARMS] = [20, 185, 258] as const
const swarms = new Map<number, readonly (Swarm | undefined)[]>()
const swarmAt = (way: number, n: number): Swarm | undefined => {
  if (!swarms.has(way)) {
    let swarm: Swarm | undefined
    swarms.set(way, through(0, SWARMS).map(i => (swarm = swarmOn(swarm, { run: 1, way, done: DONE[Math.min(DONE.length - 1, Math.floor(i / EVERY_FEW))] ?? 0, ...(i >= IS_DONE && { over: 'done' }) }, true, false))))
  }

  return swarms.get(way)?.[n]
}
/** Those that are at it all the while. They are only on his screen. */
const HANDS_FULL = through(0, 4).map(id => ({ id, age: 90 + ((id * 7) % 5) * 150, place: id }))

// ---- Lost in thought ----

/** Seen from the front, with his work beside him left out, a desk takes no more room than he does. */
const [FROM_THE_FRONT, BESIDE] = [COMPUTER.turns.findIndex(({ id }) => id === 'behind'), LEFT + 42] as const
/** How long his thought takes from one dot to the next, and how long he only thinks after it, at least. */
const [DOT, THINKS_ON] = [8, 16] as const
const daft = (which: number, t: number): Part[] => {
  const { isAtDesk, lasts = 0 } = SILLY.turns[which] ?? {}

  return frame(isAtDesk === true ? 'think' : 'ponder', t, FROM_THE_FRONT, WORK, undefined, 0, undefined, false, t < lasts ? { silly: { which, t, into: 1 } } : {}).filter(([x]) => isAtDesk !== true || x < BESIDE)
}

// ---- Messages ----

/** One of his agents gets a message, and he is back at his work. */
const messaging = (which: number, t: number): Part[] => {
  const { id: way = '', flies, lasts = 0 } = MESSAGE.turns[which] ?? {}
  const plane: Plane = { to: 0, t, flies: fliesFor(0), from: thrownFrom(computerAt(0).place, false), isDiving: false, place: 0 }
  const [how, came] = flies === true ? (['page', opensAt(plane)] as const) : (['face', ARRIVES] as const)
  // It looks up at a plane that comes in.
  const isReading = t >= (flies === true ? landsAt(plane) - 1.5 : came) && t < came + READS[how]
  const reads: Reading = { how, age: t - came, t: t - came }
  const isOver = t >= lasts
  const over = flies === true ? 1 : isOver ? 1 - along(t, lasts, lasts + COVERS) : along(t, 0, COVERS)
  const show: Show = { way, isGetting: false, age: t, t, over, isOver, to: 0, isSeen: true, isSent: t >= ARRIVES, ...(flies !== true && t < TYPES && { keys: t }) }

  return frame('code', 45, 0, WORK, { helpers: [{ id: 0, age: 60 + t, place: 0, ...(isReading && { reads }) }], room: 1 }, 0, undefined, false, {
    isResting: true,
    ...((!isOver || (flies !== true && over > 0)) && { show }),
    planes: flies === true && t < came ? [plane] : [],
  })
}
/** How long a page takes to come down over his screen, and how long he types to one of them. */
const [COVERS, TYPES] = [2, 8] as const

/** First he sends one, and then he gets one. Each begins a moment before there is anything of it, and has a pause after it. */
const PAUSE = 6
const letterAt = (way: string, isGetting: boolean, u: number): Show => {
  const one: Show = { way, isGetting, age: 0, t: 0, over: 1 }
  const [from, open] = [isGetting ? COMES - 0.4 : -1.5, opens(one)]
  const read = Math.max(0, Math.min(LEAST_READ, u - (open - from)))
  const age = u < open - from ? from + u : Math.max(open, from + u - LEAST_READ)
  const late = age - lastsFor(one)

  return { ...one, age, t: age, over: late > 0 ? Math.max(0, 1 - late / COVERS) : along(u, 0, COVERS), isOver: late > 0, read, line: read }
}
/** How long all of one takes. */
const takes = (isGetting: boolean): number => {
  const one = letterAt('', isGetting, 0)

  return Math.ceil(lastsFor(one) - one.age + LEAST_READ + COVERS)
}
const [SENDS, GETS] = [takes(false), takes(true)] as const
const writing = (which: number, t: number): Part[] => {
  const way = LETTER.turns[which]?.id ?? ''
  const isGetting = t >= SENDS + PAUSE
  const show = letterAt(way, isGetting, isGetting ? t - SENDS - PAUSE : t)

  return frame('reply', 45, 2, WORK, undefined, 0, undefined, false, { isResting: true, ...(show.over > 0 && { show }) })
}

// ---- Out of usage ----

/** Out of usage, with the clock as it is halfway through the wait. */
const RESTING: readonly Scene[] = ['nap', 'spent', 'bar']
const CLOCK = { text: '16:05', gone: 0.5, up: 1 } as const
/** While he takes one breath, three pages fill up with the letter his face is on. A page is this long, once there is one, and the first letter comes this late. */
const [BREATH, PAGE_OF_ZEDS, FIRST_ZED] = [STILL_ASLEEP - LIES, 11.5, 5] as const
/** All that he does on a long evening: a sip, and later he nods off, with his cocoa steaming on in between as if no time had passed. At the bar each has a sip, and then they are as they were. */
const NIGHTCAP = [...through(40, 63), ...through(112, 151)]
const AT_THE_BAR = through(24, 103)
const resting = (which: number, t: number): Part[] =>
  frame(RESTING[which] ?? 'nap', which === 0 ? LIES + t : t, 2, { act: 'zeds', t: FIRST_ZED + (t * 3 * PAGE_OF_ZEDS) / BREATH }, undefined, 0, undefined, false, { clock: CLOCK })
const RESTS: readonly Reel[] = [
  { moments: through(0, BREATH - 1), rests: 0, still: 9 },
  { moments: NIGHTCAP, rests: 0, still: 47 },
  { moments: AT_THE_BAR, rests: 0, still: 39 },
]

// ---- What is being tried out ----

/** From one page of his pile to the next, how long that falls, when all of them are there, and when they go again. */
const [EVERY, FALLS, IS_HIGH, GOES] = [5, 3.5, PAGES * 5, PAGES * 5 + 12] as const
/** When a command has printed its last line, when he sees that it is red, and when the next one is there. */
const [PRINTED, SEES, NEXT] = [48, 49, 72] as const
/** When he has seen enough of the padlock, and it opens, and when he has his work back. */
const [LET_IN, IS_BACK] = [44, 58] as const
/** The plan is drawn three times as fast as he does it, stands there for a moment, and then an empty sheet comes down over it. */
const [DRAWN, NEW_SHEET, SHEET] = [68, 83, 400] as const
const trying = (which: number, t: number): Part[] => {
  const at = (scene: Scene, shown: Shown, trying: Trying = {}, cover?: { from: Shown; by: number }): Part[] => frame(scene, t, 0, shown, undefined, 0, undefined, false, { isResting: true, trying, cover })
  switch (TRIAL.turns[which]?.id) {
    case 'pile': {
      const [many, falls] = [Math.min(PAGES, Math.floor(t / EVERY)), (t % EVERY) / FALLS]
      const [high, isFalling] = [(many + (many < PAGES && falls >= 1 ? 1 : 0)) * PAGE, many < PAGES && falls < 1]
      const pile = { high, drop: (high + PAGE) * along(t, GOES, GOES + 4) ** 2, give: 0, ...(isFalling && { falls }) }
      return at('read', { act: 'read', t: 20 }, { pile })
    }
    case 'page':
      return at('think', WORK, t < SLIPS ? { page: { t }, minds: nods(t) } : {})
    case 'mishap': {
      const red = t >= PRINTED ? { rounds: [0], by: along(t, PRINTED, PRINTED + 2) } : undefined
      const [now, isNext] = [{ act: 'command', t: Math.min(t, ROUND), ...(red && { red }) } as const, t > NEXT]
      return at('command', isNext ? { act: 'command', t: 0 } : now, { minds: winces(t - SEES) }, isNext ? { from: now, by: along(t, NEXT, NEXT + 5) } : undefined)
    }
    case 'lock': {
      const lock = { act: 'lock', t: t < LET_IN ? Math.max(0, t - COVERS) : OPENS + Math.min(STAYS_OPEN, t - LET_IN) } as const
      return t < COVERS ? at('lost', lock, {}, { from: WORK, by: t / COVERS }) : t < IS_BACK ? at('lost', lock, { minds: atLock(lock.t) }) : at('lost', WORK, {}, { from: lock, by: along(t, IS_BACK, IS_BACK + COVERS) })
    }
    default:
      return at('think', { act: 'plan', t: t < DRAWN ? t * 3 : t < NEW_SHEET ? DRAWN * 3 : SHEET - 1 - (NEW_SHEET + 4 - t) })
  }
}
const TRIALS: Readonly<Record<string, Reel>> = {
  pile: { moments: through(0, GOES + 5), rests: 0, still: IS_HIGH + 2 },
  page: { moments: through(0, 31), rests: 0, still: 6 },
  mishap: { moments: through(0, NEXT + 5), rests: 0, still: SEES + 3 },
  lock: { moments: through(0, IS_BACK + COVERS), rests: 2, still: 27 },
  plan: { moments: through(0, NEW_SHEET + 4), rests: 0, still: DRAWN + 2 },
}

// ---- All of them ----

/** Him with his computer, alone with all he may have about him, which is as far as an animation of one's own goes as well, and the middle of that. */
const [AT_WORK, ABOUT_HIM, HIMSELF] = [[LEFT, 0, 84, 48], [0, 0, 76, 48], [LEFT - 4, 12, 56, 36]] as const
/** For one that is new, and has nothing said of it yet. */
const A_WHILE: Reel = { moments: through(0, ROUND - 1), rests: 0, still: 0 }
/** What is over in a moment has more pictures in it, or nobody could follow. */
const QUICK = 15
/** For how long he smiles once he has celebrated, and a moment after that. */
const SMILED = 25
/** On its row a whole scene is at two thirds of its size, which is as wide as there is room for. */
const SMALL = 2 / 3
/**
 * What there is in the window, from top to bottom: what one sees every day first, then what comes with some ways of working, and last
 * what hardly anyone ever does. Whatever is added to the list of one of these is there by itself. A whole new kind takes a line here.
 */
export const SHELVES: readonly Shelf[] = [
  {
    kind: COMPUTER,
    draw: working,
    reel: () => ({ moments: through(0, ROUND - 1), rests: 0, still: 45 }),
    view: AT_WORK,
    sizes: [2, 4 / 3],
    row: { id: 'laptop', view: AT_WORK, size: SMALL },
  },
  {
    kind: SILLY,
    draw: daft,
    reel: which => {
      const { lasts = 0 } = timed(SILLY, which)

      return { moments: through(0, Math.ceil((lasts + THINKS_ON) / DOT) * DOT - 1), rests: 0, still: clearest(timed(SILLY, which)) }
    },
    view: [6, 0, 60, 48],
    sizes: [2, 4 / 3],
    row: { id: 'blow', at: 20, view: [LEFT - 4, 0, 48, 48], size: SMALL },
  },
  {
    kind: CHEER,
    draw: (cheer, t) => frame('done', t, 0, undefined, undefined, 0, undefined, false, { cheer }),
    reel: which => {
      const { lasts = 0 } = timed(CHEER, which)

      return { moments: through(0, Math.max(lasts + 1, SMILED), 10 / QUICK), rests: 4, still: clearest(timed(CHEER, which)), pace: QUICK }
    },
    view: ABOUT_HIM,
    sizes: [2, 4 / 3],
    row: { id: 'hops', view: HIMSELF, size: 1 },
  },
  {
    kind: IDLE,
    draw: (which, t) => alone({ which, t }),
    reel: which => ({ moments: lively(t => alone({ which, t }), timed(IDLE, which).lasts ?? 0), rests: 2, still: clearest(timed(IDLE, which)) }),
    view: ABOUT_HIM,
    sizes: [2, 4 / 3],
    row: { id: 'book', view: HIMSELF, size: 1 },
  },
  {
    kind: ARRIVE,
    draw: (which, t) => alone(undefined, false, { arriving: { which, t } }),
    // There is a moment with nobody there before he comes. What is over in no time is followed by more of a rest: a round takes two seconds at least, or nobody could follow.
    reel: which => {
      const moments = [0, 0, 0, 0, ...through(0, (timed(ARRIVE, which).lasts ?? 0) + 1, 2)]

      return { moments, rests: Math.max(6, 2 * QUICK + 1 - moments.length), still: clearest(timed(ARRIVE, which)), pace: QUICK }
    },
    view: [9, 0, 54, 48],
    sizes: [2, 4 / 3],
    row: { id: 'lift', view: [LEFT, 2, 48, 46], size: SMALL },
  },
  {
    kind: MESSAGE,
    draw: messaging,
    reel: which => ({ moments: through(0, 38), rests: 0, still: clearest(timed(MESSAGE, which)) }),
    view: [0, 0, 134, 48],
    sizes: [4 / 3, 1],
    row: { id: 'plane', view: [0, 0, 134, 48], size: SMALL },
  },
  {
    kind: LETTER,
    draw: writing,
    reel: which => ({ moments: through(0, SENDS + GETS + 2 * PAUSE), rests: 0, still: clearest(timed(LETTER, which)) + 1.5 }),
    view: AT_WORK,
    sizes: [2, 4 / 3],
    row: { id: 'walk', view: AT_WORK, size: SMALL },
  },
  {
    kind: MOUSE,
    draw: (way, t) => frame('mouse', t, 2, { act: 'mouse', t, way }, undefined, 0, undefined, false, { mouse: seatFor(way) }),
    reel: way => ({ moments: through(0, (MOUSE_ROUNDS[way] ?? ROUND) - 1), rests: 0, still: clearest(timed(MOUSE, way)) }),
    view: AT_WORK,
    sizes: [2, 4 / 3],
    row: { id: 'pointer', view: AT_WORK, size: SMALL },
  },
  {
    kind: SPENT,
    draw: resting,
    reel: which => RESTS[which] ?? A_WHILE,
    view: [0, 0, 96, 48],
    sizes: [2, 4 / 3],
    row: { id: 'slump', view: [0, 0, 96, 48], size: SMALL },
  },
  {
    kind: SWARM,
    draw: (way, n) => frame('team', n / 3, 2, undefined, { helpers: HANDS_FULL, room: 0, most: 0, swarm: swarmAt(way, n) }),
    reel: () => ({ moments: through(0, SWARMS, 3), rests: 2, still: 168 }),
    view: AT_WORK,
    sizes: [2, 4 / 3],
    row: { id: 'ribbon', view: AT_WORK, size: SMALL },
  },
  {
    kind: TRIAL,
    draw: trying,
    reel: which => TRIALS[timed(TRIAL, which).id] ?? A_WHILE,
    view: [0, 0, 96, 48],
    sizes: [2, 4 / 3],
    row: { id: 'pile', view: [0, 0, 96, 48], size: SMALL },
  },
]
