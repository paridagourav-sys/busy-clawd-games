import { isCap } from './caps'
import { CLAY, HEIGHT, HELPER_WIDTH, INK, PALE, WIDTH } from './pixels'
import type { Part } from './pixels'

// How he is drawn in a terminal, which only has characters: his rectangles, at half their size, as rows of small blocks.

/**
 * What he is made of. `blocks` are two dots across and four down to a character, and look the most like him. `quarters` are
 * only two by two, but they are much older, so nearly every font has them, and Claude Code's own welcome is drawn with them.
 */
export const STYLES = ['blocks', 'quarters'] as const
export type Style = (typeof STYLES)[number]
/** What a terminal says about itself: `TERM`, `TERM_PROGRAM` and `VTE_VERSION`. */
export type Terminal = { term?: string | undefined; program?: string | undefined; vte?: string | undefined }
/**
 * Whether it is sure to have the blocks, because it draws them itself and never asks a font for them: Ghostty, and since
 * 0.78 the ones made with VTE, such as GNOME's. Anywhere else they could come out as empty boxes. So they do in a kitty
 * before 0.40 and a foot before 1.20, such as those of Ubuntu 24.04, and neither of them says which it is.
 */
const hasBlocks = ({ term = '', program, vte }: Terminal): boolean =>
  term.startsWith('xterm-ghostty') || program === 'ghostty' || (program === undefined && term.startsWith('xterm') && Number(vte) >= 7800)
/** The style by that name, or else the best one that is sure to look right in this terminal. */
export const styleFor = (name: unknown, terminal: Terminal = {}): Style => STYLES.find(style => style === name) ?? (hasBlocks(terminal) ? 'blocks' : 'quarters')

/** How many of his pixels make a character, across and down. */
export const ACROSS = 4
export const DOWN = 8
export const ROWS = HEIGHT / DOWN
export const columnsFor = (room: number): number => Math.ceil((WIDTH + room * HELPER_WIDTH) / ACROSS)

// ---- The characters ----

/**
 * A character is known by which of its eight dots are filled, one bit each: the top left, the one beside it, and so on
 * down. Unicode had these before it had the rest, all over the place.
 */
const OLDER: Readonly<Record<number, number>> = {
  0x00: 0x20, 0x01: 0x1cea8, 0x02: 0x1ceab, 0x03: 0x1fb82, 0x05: 0x2598, 0x0a: 0x259d, 0x0f: 0x2580, 0x14: 0x1fbe6, 0x28: 0x1fbe7,
  0x3f: 0x1fb85, 0x40: 0x1cea3, 0x50: 0x2596, 0x55: 0x258c, 0x5a: 0x259e, 0x5f: 0x259b, 0x80: 0x1cea0, 0xa0: 0x2597, 0xa5: 0x259a,
  0xaa: 0x2590, 0xaf: 0x259c, 0xc0: 0x2582, 0xf0: 0x2584, 0xf5: 0x2599, 0xfa: 0x259f, 0xfc: 0x2586, 0xff: 0x2588,
}
const ALL = Array.from({ length: 256 }, (_, mask) => mask)
const BITS = [0, 1, 2, 3, 4, 5, 6, 7] as const
/** The rest follow each other from here, in order. */
const NEWER = 0x1cd00
const newer = ALL.filter(mask => OLDER[mask] === undefined)
export const BLOCKS: readonly string[] = ALL.map(mask => String.fromCodePoint(OLDER[mask] ?? NEWER + newer.indexOf(mask)))
/**
 * Six of them came apart from the rest, and some terminals that draw all the others don't have them. Where something is
 * behind them they are drawn the other way round. Otherwise one with a dot more has to do, or, for a dot that is only the
 * end or a corner of something larger, none.
 */
const SCARCE: Readonly<Record<number, number>> = { 0x01: 0x05, 0x02: 0x0a, 0x14: 0x15, 0x28: 0x2a, 0x40: 0x50, 0x80: 0xa0 }
const scarce = new Map(Object.keys(SCARCE).map(mask => [BLOCKS[Number(mask)] ?? '', Number(mask)]))

// ---- Signs ----

/** What is at a dot: a color, maybe with a sign after it, or nothing. */
type Dot = string | undefined

/**
 * Not everything is made of blocks. Dots are far too coarse for a shut eye, a smile or a letter, and a terminal has signs for all of them:
 * the lines are as common as the quarters, and the rest are on every keyboard. Such a part has its sign right after its color, as in
 * `#9aa8a0z`, and has the character it is in for itself, but for what is behind it.
 */
export const signed = (color: string, sign: string): string => color + sign
const signOf = (color: Dot): string | undefined => color?.[7]
/** A letter takes all of its character, so the color behind it comes after that. */
const behindIn = (color: string): string | undefined => color.slice(8) || undefined
/** A shut eye along the middle of a character or low in one, the same for one as small as a mini's on either side of it, and a smiling one. */
const [LINE_IN, LINE_LOW, LINE_LEFT, LINE_RIGHT, SMILE] = ['━', '▂', '╸', '╺', '^'] as const
/** What they look like, in his pixels from the top left of their character, for wherever he is drawn with rectangles again. */
const SIGNS: Readonly<Record<string, readonly (readonly [x: number, y: number, w: number, h: number])[]>> = {
  [LINE_IN]: [[0, 3, 4, 2]],
  [LINE_LEFT]: [[0, 3, 2, 2]],
  [LINE_RIGHT]: [[2, 3, 2, 2]],
  [SMILE]: [[1.5, 1, 1, 1], [0.5, 2, 1, 1], [2.5, 2, 1, 1]],
  '─': [[0, 3.5, 4, 1]],
  '│': [[1.5, 0, 1, 8]],
  '╭': [[2.5, 3.5, 1.5, 1], [1.5, 4.5, 1, 3.5]],
  '╮': [[0, 3.5, 1.5, 1], [1.5, 4.5, 1, 3.5]],
  z: [[0.5, 3, 3, 1], [2, 4, 1, 1], [1, 5, 1, 1], [0.5, 6, 3, 1]],
  Z: [[0.5, 1, 3, 1], [2.5, 2, 1, 1], [2, 3, 1, 1], [1, 4, 1, 1], [0.5, 5, 1, 1], [0.5, 6, 3, 1]],
}

// ---- Their colors ----

type Rgb = readonly [number, number, number]
const known = new Map<string, Rgb>()
const rgb = (color: string): Rgb => {
  const now = known.get(color) ?? ([1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) as unknown as Rgb)
  known.set(color, now)

  return now
}
const light = (color: string): number => {
  const [red, green, blue] = rgb(color)

  return 0.3 * red + 0.59 * green + 0.11 * blue
}
/** How different two colors look. A color gone gray is missed more than one that got a little lighter or darker. */
const apart = (one: string, other: string): number => {
  const [a, b] = [rgb(one), rgb(other)]
  const lighter = light(one) - light(other)

  return lighter ** 2 + 3 * ((a[0] - b[0] - lighter) ** 2 + (a[2] - b[2] - lighter) ** 2)
}
/** As dark as his eyes, or the screen of a terminal. */
const isDark = (color: string): boolean => light(color) < 60

/** The color that stands in best for all of these, and how far off it is. */
const nearest = (colors: readonly string[]): string | undefined => {
  const off = (color: string): number => colors.reduce((sum, one) => sum + apart(one, color), 0)

  return [...new Set(colors)].sort((a, b) => off(a) - off(b))[0]
}
/** The two that do, the commoner one first. */
const nearestTwo = (colors: readonly string[]): readonly [string, string] | undefined => {
  const each = [...new Set(colors)]
  let best: readonly [string, string] | undefined
  let least = Number.POSITIVE_INFINITY
  each.forEach((a, i) =>
    each.slice(i + 1).forEach(b => {
      const off = colors.reduce((sum, one) => sum + Math.min(apart(one, a), apart(one, b)), 0)
      if (off < least) [best, least] = [[a, b], off]
    }),
  )
  if (best === undefined) return undefined
  const [a, b] = best

  return colors.filter(one => apart(one, a) <= apart(one, b)).length * 2 >= colors.length ? [a, b] : [b, a]
}

/** Some neighbouring characters of the same colors. Without a background, what he stands in front of shows through. */
export type Run = { text: string; color?: string; backgroundColor?: string }
/**
 * His ink as a terminal gets it, a hair darker. One with only 256 colors, such as Apple's or tmux, would make it a light gray
 * and the same as anything else that is dark, so his eyes were pale and some of his screens empty.
 */
export const NIGHT = '#191918'
export const inked = (run: Run): Run => ({ ...run, ...(run.color === INK && { color: NIGHT }), ...(run.backgroundColor === INK && { backgroundColor: NIGHT }) })
const maskOf = (dots: readonly Dot[], isIn: (color: string) => boolean): number => dots.reduce((sum, dot, i) => sum + (dot !== undefined && isIn(dot) ? 1 << i : 0), 0)

/** How far off a color may be and still pass for the other, such as his hands for the rest of him. */
const CLOSE = 5000
/** The dots that hang together, in separate masks, the largest one last. */
const groupsOf = (mask: number): number[] => {
  const groups: number[] = []
  for (let left = mask; left !== 0; ) {
    let group = left & -left
    for (let last = 0; last !== group; ) {
      last = group
      group |= (((group & 0x55) << 1) | ((group & 0xaa) >> 1) | (group << 2) | (group >> 2)) & mask
    }
    groups.push(group)
    left &= ~group
  }
  const size = (group: number): number => BITS.filter(i => (group >> i) & 1).length

  return groups.sort((a, b) => size(a) - size(b))
}
/**
 * A character that something shows through, which leaves it one color. What touches takes that on. Where he is part of it
 * whatever is on top gives its own, such as a leaf on his head: there is plenty of him to see. Anything small that floats by
 * is better left out than in the wrong color.
 */
const openBlock = (dots: readonly Dot[], hasEye: boolean): Run => {
  // An eye at the edge of his face would be gone, under the rim of a hat as well, or a dot of his thought, so they are left open.
  const shown = hasEye || dots.includes(CLAY) || dots.includes(PALE) ? dots.map(dot => (dot === INK ? undefined : dot)) : dots
  const colorOf = (group: number): string | undefined => {
    const its = shown.map((dot, i) => (((group >> i) & 1) === 1 ? dot : undefined))
    const lit = its.map(dot => (dot === undefined || isDark(dot) ? undefined : dot))
    const top = lit.findIndex(dot => dot !== undefined) & ~1
    const isUnder = lit.includes(CLAY) && !lit.slice(top, top + 2).includes(CLAY)
    const all = lit.every(dot => dot === undefined) ? its : isUnder ? lit.filter(dot => dot !== CLAY) : lit.includes(CLAY) ? [CLAY] : lit

    return nearest(all.filter(dot => dot !== undefined))
  }
  const groups = groupsOf(maskOf(shown, () => true))
  const color = colorOf(groups.at(-1) ?? 0)
  if (color === undefined) return { text: ' ' }
  const mask = groups.filter(group => apart(colorOf(group) ?? color, color) < CLOSE).reduce((sum, group) => sum | group, 0)

  return { text: BLOCKS[mask] ?? ' ', color }
}
/**
 * A character with some of what he wears in it, which always comes out just as it is spelled. Whatever else is in there gives way: it
 * is all one color behind that, or left out if there isn't anything behind some of it, such as beside the edge of his head.
 */
const wornBlock = (dots: readonly Dot[]): Run => {
  const [color = '', other] = [...new Set(dots.filter(isCap))]
  const mask = maskOf(dots, one => one === color)
  if (other !== undefined) return { text: BLOCKS[mask] ?? ' ', color, backgroundColor: other }
  const behind = dots.includes(undefined) ? undefined : (dots.find(one => one === CLAY) ?? nearest(dots.filter((one): one is string => one !== undefined && one !== color)))

  return { text: BLOCKS[mask] ?? ' ', color, ...(behind !== undefined && { backgroundColor: behind }) }
}
/** How many of a character's eight dots a sign takes, and none of them may be missing: an eye half of them, one half as long a quarter, and a letter or any other line all. */
const needs = (sign: string): number => (sign === LINE_LEFT || sign === LINE_RIGHT ? 2 : sign === LINE_IN || sign === LINE_LOW || sign === SMILE ? 4 : 8)
/** One with a sign in it, on whatever is behind that. Where something has come in front of it, or it is at the edge of his face, it is left out. */
const signBlock = (dots: readonly Dot[], marked: string, sign: string): Run => {
  const others = dots.filter(dot => dot !== marked)
  const behind = others.filter(dot => dot !== undefined)
  const back = behindIn(marked) ?? (behind.includes(CLAY) ? CLAY : nearest(behind))
  if (dots.length - others.length < needs(sign) || behind.length < others.length) return blockOf(dots.map(dot => (dot === marked ? back : dot)), false)

  return { text: sign, color: marked.slice(0, 7), ...(back !== undefined && { backgroundColor: back }) }
}
/** One character, which has two colors at most. An open eye in it is always one of them, whatever he has on his face. */
const blockOf = (dots: readonly Dot[], hasEye: boolean): Run => {
  if (dots.some(isCap)) return wornBlock(dots.map(dot => (signOf(dot) === undefined ? dot : CLAY)))
  const marked = dots.find(dot => signOf(dot) !== undefined)
  if (marked !== undefined) return signBlock(dots, marked, signOf(marked) ?? '')
  if (dots.includes(undefined)) return openBlock(dots, hasEye)
  const filled = dots as string[]
  const around = hasEye ? nearest(filled.filter(color => color !== INK)) : undefined
  const two = around === undefined ? nearestTwo(filled) : ([around, INK] as const)
  // Nothing but background has no seams, whatever the font.
  if (two === undefined) return { text: ' ', backgroundColor: filled[0] ?? '' }
  const [back, color] = two
  const mask = maskOf(dots, one => apart(one, color) < apart(one, back))
  if (SCARCE[mask] !== undefined) return { text: BLOCKS[0xff - mask] ?? ' ', color: back, backgroundColor: color }

  return { text: BLOCKS[mask] ?? ' ', color, backgroundColor: back }
}
/** Most of a frame is the same as the last, so what has been worked out is kept, up to this many characters. */
const KEPT = 4000
const made = new Map<string, Run>()
const characterOf = (dots: readonly Dot[], hasEye: boolean): Run => {
  const key = `${hasEye} ${dots.join()}`
  const one = made.get(key) ?? blockOf(dots, hasEye)
  if (made.size >= KEPT) made.clear()
  made.set(key, one)

  return one
}

// ---- The picture ----

/** Which row of `quarters` some writing is in: the same as the bar behind it, which is a pixel taller on either side. */
const rowOf = ([, y, , h]: Part): number => Math.round((y + Math.ceil(h / 2) - 2) / 4)
/**
 * Lines of writing are as far apart as `quarters` are high, so they would fill the whole page. Every other one is left out
 * there, and the rest get a row each. These are all that have another right above or below them, and whether they stay.
 */
const writingIn = (parts: readonly Part[]): Map<Part, boolean> => {
  // A cursor is a little higher than its line.
  const thin = parts.filter(([, , w, h]) => h === 2 || (h === 3 && w === 2))
  const far = ([x, y, w, h]: Part, [left, top, wide, high]: Part): number => (x < left + wide + 8 && left < x + w + 8 ? Math.abs(y + h / 2 - top - high / 2) : 0)
  const hasOther = (one: Part, from: number, to: number): boolean => thin.some(other => far(one, other) > from && far(one, other) < to)

  return new Map(thin.filter(one => hasOther(one, 3, 5) && !hasOther(one, 1, 3)).map(one => [one, rowOf(one) % 2 === 0]))
}
/** Which row of `quarters` a shut eye is in: the one it would be in if it were open. */
const lidRow = (y: number): number => Math.round((y - 1.5) / 4)
type Sign = { sign: string; column: number; row: number; half?: 0 | 1 }
/**
 * In `quarters` his eyes are signs whenever they aren't open, each in a character of its own, by the part that says so, or by nothing for what goes with that. Both
 * together stay in the middle of where they are, so that they never are at different heights or one of them at the edge of his face.
 */
const facesIn = (parts: readonly Part[], margin: number): Map<Part, Sign | undefined> => {
  const all = new Map<Part, Sign | undefined>()
  const isLid = (part?: Part): part is Part => part?.[4] === INK && part[3] === 1 && part[2] >= 2 && part[2] <= 4
  const middle = ([x, , w]: Part): number => x + w / 2 + margin
  const columnsOf = (a: Part, b: Part | undefined): readonly [number, number] => {
    if (b === undefined) return [Math.floor(middle(a) / ACROSS), 0]
    const apart = Math.max(1, Math.round((middle(b) - middle(a) - 0.5) / ACROSS))
    const first = Math.round((middle(a) + middle(b)) / 2 / ACROSS - (apart + 1) / 2)

    return [first, first + apart]
  }
  parts.forEach((part, i) => {
    if (all.has(part)) return
    if (isLid(part)) {
      const row = lidRow(part[1])
      // A mini's are half as long, and stay on the very dot where they are when they are open.
      if (part[2] < 4) {
        const dot = Math.floor(middle(part) / 2)
        return void all.set(part, { sign: dot % 2 === 0 ? LINE_LEFT : LINE_RIGHT, column: dot >> 1, row, half: dot % 2 === 0 ? 0 : 1 })
      }
      const next = parts[i + 1]
      const other = isLid(next) && next[1] === part[1] && next[2] === part[2] ? next : undefined
      const [first, second] = columnsOf(part, other)
      const sign = row % 2 === 0 ? LINE_IN : LINE_LOW
      all.set(part, { sign, column: first, row })
      if (other !== undefined) all.set(other, { sign, column: second, row })
      return
    }
    if (!isPeak(parts[i + 1], [part, parts[i + 2]])) return
    const [left, right] = [parts[i + 1], isPeak(parts[i + 4], [parts[i + 3], parts[i + 5]]) ? parts[i + 4] : undefined] as [Part, Part | undefined]
    const row = Math.round(left[1] / 4)
    const [first, second] = columnsOf(left, right?.[1] === left[1] ? right : undefined)
    all.set(part, undefined).set(left, { sign: SMILE, column: first, row }).set(parts[i + 2] as Part, undefined)
    if (right?.[1] === left[1]) all.set(parts[i + 3] as Part, undefined).set(right, { sign: SMILE, column: second, row }).set(parts[i + 5] as Part, undefined)
  })

  return all
}
/** The middle of a smiling eye, which is higher than what is to either side of it, however it falls on the dots. */
const isPeak = (part: Part | undefined, [before, after]: readonly (Part | undefined)[]): part is Part =>
  part !== undefined && [before, after].every((one, i) => one?.[4] === INK && part[4] === INK && one[2] === part[2] && one[0] === part[0] + (i * 2 - 1) * part[2] && one[1] === part[1] + part[3])

/**
 * How far to the right everything is drawn, in his pixels: up against that side, so that he fills the same characters
 * whether or not there is room for anyone beside him. With them to his right he already does.
 */
export const marginFor = (room: number, isOnRight = false): number => isOnRight ? 0 : columnsFor(room) * ACROSS - WIDTH - room * HELPER_WIDTH

/** One character without colors: what is as light as he is, and not the dark in between, such as his eyes. A shut one would only look open, so it isn't there. */
const plainOf = (dots: readonly Dot[]): Run => {
  const sign = signOf(dots[0])
  if (sign !== undefined && needs(sign) === 8 && dots.every(dot => dot === dots[0])) return { text: sign }

  return { text: BLOCKS[dots.reduce((sum, dot, i) => sum + (dot !== undefined && (signOf(dot) === undefined ? !isDark(dot) : signOf(dot) !== SMILE || i % 2 === 1) ? 1 << i : 0), 0)] ?? ' ' }
}

/** His rectangles, as rows of characters. `isPlain` is for a terminal without colors, where a color behind a character would be lost. */
export const cells = (parts: readonly Part[], room: number, style: Style, isPlain = false, isOnRight = false): Run[][] => {
  const margin = marginFor(room, isOnRight)
  const columns = columnsFor(room)
  const width = columns * 2
  /** How many dots a character is deep, and how many of his pixels each of them is. */
  const deep = style === 'quarters' ? 2 : 4
  const tall = DOWN / deep
  const height = ROWS * deep
  const dots: Dot[] = Array.from({ length: width * height })
  const writing = style === 'quarters' ? writingIn(parts) : undefined
  const faces = style === 'quarters' ? facesIn(parts, margin) : undefined
  /** Where he or a mini has an open eye, if nothing has come in front of it. */
  const eyes = new Set<number>()

  /** From which dot to which. Whatever is a pixel of his or more is never lost, such as an eye that is shut. */
  const span = (from: number, long: number, per: number, most: number): readonly [number, number] => {
    const start = Math.round(from / per)

    return [Math.max(0, start), Math.min(most, Math.max(Math.round((from + long) / per), long >= 1 ? start + 1 : start))]
  }
  const isOpenEye = (part?: Part): boolean => part?.[4] === INK && part[2] === 2 && part[3] === 4
  /** What his eyes are on. */
  const isFace = ([, , w, h, color]: Part): boolean => color === CLAY && w >= 20 && h >= 8
  const isMiniEye = ([, , w, h, color]: Part): boolean => color === INK && w === 1 && h === 2
  /** Whether something shows through the character that this dot is in. */
  const isOpen = (x: number, y: number): boolean => {
    const [column, row] = [x & ~1, Math.floor(y / deep) * deep]

    return Array.from({ length: deep * 2 }, (_, i) => dots[(row + (i >> 1)) * width + column + (i & 1)]).includes(undefined)
  }
  const fill = (color: string, left: number, top: number, right: number, bottom: number): void => {
    for (let j = top; j < bottom; j++) if (left < right) dots.fill(color, j * width + left, j * width + right)
  }
  /** Whether one is a frame around the other, with some of it to see on every side. */
  const isAround = ([fx, fy, fw, fh]: Part, [x, y, w, h]: Part): boolean => w >= 12 && h >= 10 && x > fx && x + w < fx + fw && y > fy && y + h < fy + fh
  parts.forEach((part, i) => {
    const [x, y, w, h, color] = part
    if (faces?.has(part) === true) {
      const face = faces.get(part)
      if (face === undefined || face.column < 0 || face.column >= columns || face.row < 0 || face.row >= height) return
      // Turned to a side he would have one at the very edge of his face, or on his arm, so that goes back in. A mini has no more than three characters for both.
      const isHis = face.half === undefined && w >= 2
      const [edge, , wide] = isHis ? (parts.slice(0, i).findLast(isFace) ?? [x - 40, 0, 80]) : [0, 0, 0]
      const [first, last] = [Math.round((edge + margin) / ACROSS) + 1, Math.round((edge + wide + margin) / ACROSS) - 2]
      const column = isHis ? Math.max(first, Math.min(last, face.column)) : face.column
      const from = column * 2 + (face.half ?? 0)
      return fill(signed(color, face.sign), from, face.row, face.half === undefined ? from + 2 : from + 1, face.row + 1)
    }
    if (signOf(color) !== undefined) {
      // A letter goes from character to character, on nothing at all or on one color.
      const [column, row] = [Math.floor((x + w / 2 + margin) / ACROSS), Math.floor((y + h / 2) / DOWN)]
      if (column < 0 || column >= columns || row < 0 || row >= ROWS) return
      const under = new Set(Array.from({ length: deep * 2 }, (_, k) => dots[(row * deep + (k >> 1)) * width + column * 2 + (k & 1)]))
      const [behind = ''] = under
      if (under.size === 1 && signOf(behind) === undefined) fill(color + behind, column * 2, row * deep, column * 2 + 2, (row + 1) * deep)
      return
    }
    const isKept = writing?.get(part)
    if (isKept === false) return
    let [left, right] = span(x + margin, w, ACROSS / 2, width)
    let [top, bottom] = isKept === true ? [rowOf(part), rowOf(part) + 1] : span(y, h, tall, height)
    if (isOpenEye(part)) {
      // Halfway between two dots each eye goes toward the other, or one of them would end up on the edge of his face.
      const isSecond = isOpenEye(parts[i - 1]) && parts[i - 1]?.[1] === y
      if (isSecond) [left, right] = [Math.ceil((x + margin - 1) / 2), Math.ceil((x + margin + 1) / 2)]
      // The top of one that he looks up with can end up in a character with the edge of his head, where what is behind him shows
      // through: on a light terminal it was white. So it goes down to where there is nothing but him.
      const below = (Math.floor(top / deep) + 1) * deep
      if (top >= 0 && bottom > below && isOpen(left, top)) [top, bottom] = [below, bottom + below - top]
    }
    if (isPeak(part, [parts[i - 1], parts[i + 1]])) [top, bottom] = [Math.round((y + h) / tall) - 1, Math.round((y + h) / tall)]
    // A frame that would end up behind its screen comes out a dot on that side, and where there is no more room the screen
    // gives way.
    const frame = parts[i - 1]
    if (frame !== undefined && isAround(frame, part)) {
      fill(frame[4], Math.max(0, left - 1), Math.max(0, top - 1), Math.min(width, right + 1), Math.min(height, bottom + 1))
      ;[left, top, right, bottom] = [Math.max(1, left), Math.max(1, top), Math.min(width - 1, right), Math.min(height - 1, bottom)]
    }
    fill(color, left, top, right, bottom)
    if (isOpenEye(part) || isMiniEye(part)) for (let j = top; j < bottom; j++) eyes.add(j * width + left)
  })

  const isDot = (x: number, y: number): boolean => x >= 0 && x < width && dots[y * width + x] !== undefined
  /** What to draw instead of one of the scarce ones, which is the one in this row and column. */
  const insteadOf = (mask: number, row: number, column: number): string => {
    const i = Math.log2(mask)
    const [x, y] = [column * 2 + (i & 1), row * 4 + (i >> 1)]
    const [across, down] = [(i & 1) === 0 ? -1 : 1, i < 2 ? -1 : 1]
    // What goes on for two dots or more from here on can do without this one.
    const isCorner = Number.isInteger(i) && ((isDot(x + across, y) && isDot(x + across * 2, y)) || (isDot(x, y + down) && isDot(x, y + down * 2)))

    return isCorner ? ' ' : (BLOCKS[SCARCE[mask] ?? mask] ?? ' ')
  }

  return Array.from({ length: ROWS }, (_, row) => {
    const runs: Run[] = []
    for (let column = 0; column < columns; column++) {
      const at = BITS.map(i => (row * deep + Math.floor(((i >> 1) * deep) / 4)) * width + column * 2 + (i & 1))
      const its = at.map(i => dots[i])
      const drawn = isPlain ? plainOf(its) : characterOf(its, at.some(i => eyes.has(i) && dots[i] === INK))
      const mask = scarce.get(drawn.text)
      const one = mask === undefined ? drawn : { ...drawn, text: insteadOf(mask, row, column) }
      const last = runs.at(-1)
      if (last !== undefined && last.color === one.color && last.backgroundColor === one.backgroundColor) last.text += one.text
      else runs.push({ ...one })
    }

    return runs
  })
}
/** What there is to see of these rows, as rectangles again: each dot is two of his pixels wide and high, a sign is drawn as it looks, and all of it is where it was before. */
export const boxesOf = (rows: readonly (readonly Run[])[], room: number): Part[] => {
  const boxes: Part[] = []
  rows.forEach((row, j) => {
    let left = -marginFor(room)
    row.map(inked).forEach(({ text, color, backgroundColor }) =>
      [...text].forEach(one => {
        if (backgroundColor !== undefined) boxes.push([left, j * DOWN, ACROSS, DOWN, backgroundColor])
        SIGNS[one]?.forEach(([x, y, w, h]) => boxes.push([left + x, j * DOWN + y, w, h, color ?? PALE]))
        const mask = Math.max(0, BLOCKS.indexOf(one))
        BITS.filter(i => ((mask >> i) & 1) === 1).forEach(i => boxes.push([left + (i & 1) * 2, j * DOWN + (i >> 1) * 2, 2, 2, color ?? PALE]))
        left += ACROSS
      }),
    )
  })

  return boxes
}
