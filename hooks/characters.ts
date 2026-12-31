import type { Look } from '../types'
import { inkOf } from './costumes'
import type { HisMoment, Moment, OwnCharacter, OwnStep, Rows } from './format'
import { half, INK, put } from './pixels'

/**
 * Characters: somebody else in the place of a mini. Costumes go on a mini, and it types, hops and waves in them as ever. Of a character
 * nothing is a mini's: not its body, nor its eyes, nor anything it does. It is a few pictures of its own, and which of them are to be seen when.
 * All that stays is the laptop, as that says how the work is going. Which of its moments it is in is worked out in `motion.ts`.
 * One that says what it does there may take his own place as well, and then it is the same for him: his computer stays, and he is nowhere to be seen.
 */

/** What it is at, for how many tenths of a second, and where it was as that began, so that it never jumps. */
export type Acting<M extends string = Moment> = { is: M; t: number; from: readonly [x: number, y: number] }
/** What it does in one of the two places. */
export type Actor<M extends string = Moment> = {
  /** Whether it has something of its own for this moment. If not, it goes on with its work. */
  has: (is: M) => boolean
  /** How long that takes once, in tenths of a second. */
  lasts: (is: M) => number
  /** How high its first picture is, in his pixels. */
  tall: number
  /** Where it is then, in its own pixels: how far to the right, and how far up. */
  at: (acting: Acting<M>) => readonly [x: number, y: number]
  /** Whether anything glides or hops in that, which takes more pictures a second than one that only changes from one to the next. */
  isSmooth: (is: M) => boolean
  /** Whether that goes on until something else happens. The others are over once, and then their last picture stays. */
  goesOn: (is: M) => boolean
  /** Draws it by where the left arm of a mini would be, and the ground. With nothing said it is just there, as the first of its pictures has it: that is how the wardrobe shows it. */
  draw: (x: number, floor: number, acting?: Acting<M>) => void
}
/** Somebody, and what they do in the place of a mini and in his. */
export type Character = { name: string; mini?: Actor; his?: Actor<HisMoment> }

/** All there are, by their ids. He comes with none, so each is somebody's own, and `tailor.ts` has them stand here. */
export const CHARACTERS: Record<string, Character> = {}
const find = ({ character }: Look = {}): Character | undefined => (character !== undefined && Object.hasOwn(CHARACTERS, character) ? CHARACTERS[character] : undefined)
/** Who is there instead of a mini with this look, and who instead of him, if anybody. */
export const characterOf = (look?: Look): Actor | undefined => find(look)?.mini
export const hisCharacterOf = (look?: Look): Actor<HisMoment> | undefined => find(look)?.his

/** What goes on until something else happens. */
const GOES_ON: readonly Moment[] = ['working', 'walks']
const HE_GOES_ON: readonly HisMoment[] = ['idle', 'working', 'thinking', 'compacting', 'stuck', 'sleeps']
/** For how long one is there, comes up and goes down that says nothing about that: evenly, as it is not a mini that pops up. */
const PLAIN = { up: 4, down: 3, stays: 8 } as const
/** A step, when it begins, and where it is to be at its end. */
type Leg = OwnStep & { from: number; to: readonly [x: number, y: number] }
const legsOf = (steps: readonly OwnStep[]): readonly Leg[] => {
  let [from, to]: [number, readonly [number, number]] = [0, [0, 0]]

  return steps.map(step => {
    const leg = { ...step, from, to: (to = step.at ?? to) }
    from += step.takes
    return leg
  })
}
const smooth = (p: number): number => (1 - Math.cos(p * Math.PI)) / 2

type Piece = { x: number; y: number; w: number; h: number; letter: string }
/**
 * A picture in as few rectangles as it takes, from back to front. There may be five of a character, each with far more to it than a mini has, and only so much can be
 * drawn. So the color there is most of comes first, in pieces that go on under whatever is painted over them later, always the one next that covers the most.
 */
export const layersOf = (rows: Rows): readonly Piece[] => {
  const [wide, high] = [rows[0]?.length ?? 0, rows.length]
  const many = new Map<string, number>()
  for (const letter of rows.join('').replaceAll('.', '')) many.set(letter, (many.get(letter) ?? 0) + 1)
  const letters = [...many].sort(([a, one], [b, other]) => other - one || (a < b ? -1 : 1)).map(([letter]) => letter)
  const pieces: Piece[] = []
  letters.forEach((letter, i) => {
    const rest = new Set(letters.slice(i))
    const isFree = rows.map(row => [...row].map(one => rest.has(one)))
    const isLeft = rows.map(row => [...row].map(one => one === letter))
    for (let left = many.get(letter) ?? 0; left > 0; ) {
      let [most, best]: [number, Piece] = [0, { x: 0, y: 0, w: 0, h: 0, letter }]
      for (let top = 0; top < high; top++) {
        const [open, count] = [Array<boolean>(wide).fill(true), Array<number>(wide).fill(0)]
        for (let y = top; y < high; y++) {
          let [sum, from] = [0, 0]
          for (let x = 0; x <= wide; x++) {
            if (x < wide) {
              open[x] = open[x] === true && isFree[y]?.[x] === true
              count[x] = (count[x] ?? 0) + (isLeft[y]?.[x] === true ? 1 : 0)
              if (open[x] === true) {
                sum += count[x] ?? 0
                continue
              }
            }
            if (sum > most) [most, best] = [sum, { x: from, y: top, w: x - from, h: y + 1 - top, letter }]
            ;[sum, from] = [0, x + 1]
          }
        }
      }
      pieces.push(best)
      left -= most
      for (let y = best.y; y < best.y + best.h; y++) isLeft[y]?.fill(false, best.x, best.x + best.w)
    }
  })

  return pieces
}

type Drawn = { tall: number; pieces: readonly (Piece & { color: string })[] }
/** One of the two, out of what it does at each moment. What it has nothing for it does as `plain`. Its pixels are `size` of his. */
const actorFrom = <M extends string>(all: Readonly<Partial<Record<M, readonly OwnStep[]>>>, { goesOn, plain, first, size, pictureOf }: { goesOn: readonly M[]; plain: M; first: string; size: number; pictureOf: (key: string) => Drawn }): Actor<M> => {
  const legs = new Map(Object.entries<readonly OwnStep[] | undefined>(all).flatMap(([is, steps]) => (steps === undefined ? [] : [[is as M, legsOf(steps)] as const])))
  const of = (is: M): readonly Leg[] => legs.get(is) ?? legs.get(plain) ?? []
  const lasts = (is: M): number => of(is).reduce((sum, { takes }) => sum + takes, 0)
  /** The step it is in, how far, and where it was before that. */
  const now = ({ is, t, from }: Acting<M>): { leg: Leg; p: number; was: readonly [number, number] } | undefined => {
    const its = of(is)
    const [whole, isRound] = [lasts(is), goesOn.includes(is) || !legs.has(is)]
    const at = isRound ? t % whole : Math.min(t, whole)
    const i = Math.max(0, its.findLastIndex(one => one.from <= at))
    const leg = its[i]
    if (leg === undefined) return undefined
    // It arrives from where its first step says. Anything else begins wherever it is.
    const before = its[i - 1]?.to ?? (is === 'arrives' ? leg.to : isRound && t >= whole ? its.at(-1)?.to : from)

    return { leg, p: Math.max(0, Math.min(1, (at - leg.from) / leg.takes)), was: before ?? from }
  }
  const at = (acting: Acting<M>): readonly [number, number] => {
    const { leg, p, was } = now(acting) ?? {}
    if (leg === undefined || p === undefined || was === undefined) return [0, 0]
    const by = smooth(p)

    return [Math.round(was[0] + (leg.to[0] - was[0]) * by), Math.round(was[1] + (leg.to[1] - was[1]) * by + leg.jump * 4 * p * (1 - p))]
  }

  return {
    get tall() {
      return pictureOf(first).tall * size
    },
    has: is => legs.has(is),
    lasts,
    at,
    goesOn: is => goesOn.includes(is),
    isSmooth: is => of(is).some(({ jump, to }, i, its) => jump > 0 || String(to) !== String(its.at(i - 1)?.to)),
    draw: (x, floor, acting) => {
      const show = pictureOf((acting && now(acting)?.leg.show) ?? first)
      const [right, up] = acting === undefined ? [0, 0] : at(acting)
      const [left, top] = [half(x) + right * size, half(floor) - (show.tall + up) * size]
      show.pieces.forEach(one => put(left + one.x * size, top + one.y * size, one.w * size, one.h * size, one.color))
    },
  }
}

export const characterFrom = (name: string, colors: Readonly<Record<string, string>>, { pictures, animations, clawd }: OwnCharacter): Character => {
  const [first = ''] = Object.keys(pictures)
  const tall = Math.max(...Object.values(pictures).map(rows => rows.length))
  const down = [0, -tall] as const
  /** Each of its pictures is only worked out once it is to be seen. */
  const drawn = new Map<string, Drawn>()
  const pictureOf = (key: string): Drawn => {
    const { [key]: rows = [] } = pictures
    const its = drawn.get(key) ?? { tall: rows.length, pieces: layersOf(rows).map(piece => ({ ...piece, color: inkOf(piece.letter, colors) ?? INK })) }
    drawn.set(key, its)

    return its
  }
  const arrives = [{ show: first, takes: 1, at: down, jump: 0 }, { show: first, takes: PLAIN.up, at: [0, 0], jump: 0 }] as const
  const ends = {
    done: [{ show: first, takes: PLAIN.stays, jump: 0 }],
    failed: [{ show: first, takes: PLAIN.stays, jump: 0 }],
    leaves: [{ show: first, takes: PLAIN.down, at: down, jump: 0 }],
  } as const

  return {
    name,
    // Its pixels are half as large as his, as those of everything that a mini wears.
    ...(animations && { mini: actorFrom<Moment>({ arrives, ...ends, ...animations }, { goesOn: GOES_ON, plain: 'working', first, size: 0.5, pictureOf }) }),
    ...(clawd && { his: actorFrom<HisMoment>({ arrives, ...clawd }, { goesOn: HE_GOES_ON, plain: 'idle', first, size: 1, pictureOf }) }),
  }
}
