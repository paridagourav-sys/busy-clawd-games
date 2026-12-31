import { CLAY, HAND, paint, put, STEP } from './pixels'
import type { Part } from './pixels'

/**
 * What there is to wear in a terminal: one thing at a time, on his head. None of it is from his wardrobe in the app, and nothing of
 * that comes here. A terminal has dots two to four times as large, and only two colors to a character, so whatever is drawn for the
 * app is a smudge there.
 *
 * What he has on is a part of him, the same dots in every frame whatever he does. That takes three things. He moves by whole steps with
 * it, which `settled` in `pixels.ts` sees to. Whatever else is in the same character gives way to it, in `cells.ts`. And it is spelled
 * out so that it comes out the same wherever a character begins: `faultsOf` says whether it does.
 *
 * To add one, spell it out in dots, once for him and once for a mini. A dot is half a character wide and half of one high, and the
 * bottom row lies on top of the head. It can be up to four rows high, or there would be no room for it on the giant keyboard, and up to
 * sixteen wide. He always stays himself, so nothing covers his face.
 */
type Rows = readonly string[]
type Hat = (x: number, y: number) => void
/** With nothing for a mini, only he can wear it. */
export type Cap = { name: string; tall: number; his: Rows; minis?: Rows; draw: Hat; onMini?: Hat }

/** Spelled in capitals, which nothing else he is drawn in is: that is how `cells.ts` knows them, and the plain hat of a mini. `w` isn't as white as paper, or it would be gone on a white background. */
const INKS: Readonly<Record<string, string>> = { r: '#C8323C', w: '#D8DED8', o: '#F2BD4B', v: '#8A5FD0', k: '#5A5D70' }
export const isCap = (color: string | undefined): boolean => color !== undefined && /[A-F]/.test(color)
/** Any color in capitals. One that has only numbers gets a letter, which is too little of a difference for anyone to see. */
export const inCapitals = (color: string): string => (/[a-f]/i.test(color) ? color.toUpperCase() : `${color.slice(0, -1)}A`)
/** The most rows and dots there may be of it. */
const [HIGHEST, WIDEST] = [4, 16]
const [HIGHEST_MINI, WIDEST_MINI] = [3, 6]
/** How many of his pixels a dot is wide. It is a `STEP` high. */
const ACROSS = 2

type InkOf = (letter: string) => string
const his: InkOf = letter => INKS[letter] ?? ''
/** Draws rows of dots with their middle over the middle of a head this wide, by its top left corner. */
const spelled = (head: number, rows: Rows, inkOf: InkOf): Hat => {
  const pieces = rows.flatMap((row, j) => [...row.matchAll(/([^.])\1*/g)].map(({ 0: run, index }) => [head / 2 - row.length + index * ACROSS, (j - rows.length) * STEP, run.length * ACROSS, inkOf(run.charAt(0))] as const))

  return (x, y) => pieces.forEach(([left, top, wide, ink]) => put(x + left, y + top, wide, STEP, ink))
}
/** The rest of a piece, once all of it that is in there has been cut out. */
const without = ([x, y, w, h, color]: Part, [left, top, right, low]: readonly [number, number, number, number]): Part[] => {
  if (x >= right || x + w <= left || y >= low || y + h <= top) return [[x, y, w, h, color]]
  // There is no half of a letter.
  if (color.length > 7) return []
  const [from, to] = [Math.max(y, top), Math.min(y + h, low)]
  const all: Part[] = [[x, y, w, from - y, color], [x, to, w, y + h - to, color], [x, from, left - x, to - from, color], [right, from, x + w - right, to - from, color]]

  return all.filter(([, , wide, high]) => wide > 0 && high > 0)
}
/** Draws someone on a screen, where what they wear is only a part of the picture. */
export const pictured = (draw: () => void): void => {
  const { length } = paint.parts
  draw()
  paint.parts.forEach((part, i) => {
    if (i >= length && isCap(part[4])) paint.parts[i] = [part[0], part[1], part[2], part[3], part[4].toLowerCase()]
  })
}
/** How long something can be, and how much of it there can be, for it to be on its way past him or in his hand, rather than where he is. */
const [LONGEST, LITTLE] = [24, 144] as const
/**
 * What he wears has its space for itself: all of it is in front, and whatever little thing goes past goes behind it, and is not to be
 * seen any nearer than a dot to either side.
 */
export const makingWay = (parts: readonly Part[]): Part[] => {
  const worn = parts.filter(([, , , , color]) => isCap(color))
  if (worn.length === 0) return [...parts]
  const space = worn.map(([x, y, w, h]) => [x - ACROSS, y, x + w + ACROSS, y + h] as const)
  // His broom has the color of his hands, which are as wide as they are high.
  const isPassing = ([, , w, h, color]: Part): boolean => Math.max(w, h) <= LONGEST && w * h <= LITTLE && color !== CLAY && (color !== HAND || w !== h)

  return [...parts.filter(([, , , , color]) => !isCap(color)).flatMap(part => (isPassing(part) ? space.reduce<Part[]>((left, one) => left.flatMap(piece => without(piece, one)), [part]) : [part])), ...worn]
}
/** The head right under it, which has a color as well. */
const HEAD = 'head'
/**
 * What is wrong with one, if anything. Two by two dots make a character, which has two colors, or one if there is nothing in some of it.
 * Whoever wears it moves by half characters up and down, so each two rows have to go together, the first one with nothing over it, and
 * the last one with the head under it.
 */
export const faultsOf = (head: number, rows: Rows, colorOf: InkOf = letter => letter): string[] => {
  const wide = rows[0]?.length ?? 0
  const [most, high] = head > 12 ? [WIDEST, HIGHEST] : [WIDEST_MINI, HIGHEST_MINI]
  if (rows.some(row => row.length !== wide)) return ['Its rows are not all as long.']
  /** How far the first letter is into a character, and the color at a dot, counted from there. */
  const into = ((((head / ACROSS - wide) / 2) % 2) + 2) % 2
  const edge = (wide - head / ACROSS) / 2
  const at = (row: number, dot: number): string | undefined => {
    const letter = rows[row]?.[dot] ?? '.'

    return letter !== '.' ? colorOf(letter) : row === rows.length && dot >= edge && dot < wide - edge ? HEAD : undefined
  }
  const crowded: string[] = []
  for (let row = -1; row < rows.length; row++) {
    for (let dot = -into; dot < wide; dot += 2) {
      const its = [at(row, dot), at(row, dot + 1), at(row + 1, dot), at(row + 1, dot + 1)]
      if (new Set(its.filter(one => one !== undefined)).size > (its.includes(undefined) ? 1 : 2)) crowded.push(`${row < 0 ? 'row 1' : row + 1 < rows.length ? `rows ${row + 1} and ${row + 2}` : `row ${row + 1} and the head`}, letters ${dot + 1} and ${dot + 2}`)
    }
  }

  return [
    ...(rows.length > high ? [`It is ${rows.length} rows high, and ${high} is the most.`] : []),
    ...(wide > most ? [`It is ${wide} dots wide, and ${most} is the most.`] : []),
    ...(crowded.length > 0 ? [`Too many colors in one character: ${crowded.slice(0, 4).join('; ')}${crowded.length > 4 ? ` and ${crowded.length - 4} more` : ''}. Each has two at most, the head’s included, and only one if there is nothing in some of it.`] : []),
  ]
}
/** One of them. Whatever it is spelled in has to be in capitals. */
export const cap = (name: string, rows: Rows, minis: Rows | undefined, inkOf: InkOf = his): Cap => ({
  name,
  tall: rows.length * STEP,
  his: rows,
  draw: spelled(24, rows, inkOf),
  ...(minis !== undefined && { minis, onMini: spelled(12, minis, inkOf) }),
})

/** Every one of them, in the order they are offered in, and after them whatever is somebody's own. Their names are the same as in the app, where they look different. */
export const CAPS: Record<string, Cap> = {
  santa: cap(
    'Santa hat',
    [
      '.........rrww.', //
      '.......rrrrrr.',
      '.......wwwwwww',
    ],
    [
      '..rrww', //
      'wwwwww',
    ],
  ),
  wizard: cap(
    'Wizard’s hat',
    [
      '........vv......', //
      '......vvvv......',
      '....oooooooo....',
      'vvvvvvvvvvvvvvvv',
    ],
    [
      '..vv..', //
      '..oo..',
      'vvvvvv',
    ],
  ),
  top: cap(
    'Top hat',
    [
      '....kkkkkkkk....', //
      '....kkkkkkkk....',
      '....rrrrrrrr....',
      'kkkkkkkkkkkkkkkk',
    ],
    [
      '..kk..', //
      '..rr..',
      'kkkkkk',
    ],
  ),
  crown: cap(
    'Crown',
    [
      '..oo.oo.oo..', //
      '..oooooooo..',
    ],
    [
      'o.oo.o', //
      'oooooo',
    ],
  ),
}
