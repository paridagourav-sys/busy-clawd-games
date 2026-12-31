import type { Part } from './pixels'

/**
 * An animation of his as one picture that plays by itself, over and over: a strip with every moment of it, one below the other, that goes
 * by behind the frame, as a film does. It is an SVG like any other, and whatever shows it plays it. So nothing is drawn twice, and no
 * clock runs here for it. What never changes lies still under the strip, and two moments that look the same are on it once.
 */

/** Part of a drawing: from where, how wide and how high, in his pixels. */
export type View = readonly [x: number, y: number, w: number, h: number]
/**
 * What there is to see of an animation: `moments` by its own time, one for each picture, and for how many more of them the last one stays
 * before it all begins again. `still` is the moment that says best what it is. There are ten pictures a second, or `pace`. With
 * a `take` it plays only once and stays as it ends. Each of those has a number of its own, or whatever shows it would go on with one that looks the same.
 */
export type Reel = { moments: readonly number[]; rests: number; still: number; pace?: number; take?: number }
const PACE = 10

// ---- What is to be seen ----

/**
 * Everything is drawn in halves of his pixels, so that is what it is worked out in, but never one by one: Claude Code takes its time over
 * anything that is done some ten thousand times. A row of them is a few runs, each from where to where and the number of its color, and
 * rows that look the same are one and the same, known by its number. A `Cell` is one moment: which row there is from where on, and to where.
 */
type Run = { from: number; to: number; ink: number; says: string }
type Row = readonly Run[]
type Band = { from: number; to: number; row: number }
type Cell = readonly Band[]
/** A piece of a drawing, as far as it is in view: its run, and from which row to which. */
type Piece = { run: Run; from: number; to: number }
/** All that was met so far, so that nothing is worked out twice: he is mostly made of the same pieces, whatever he does. */
type Book = { inks: Map<string, number>; runs: Map<string, Run>; rows: Row[]; numbers: Map<string, number>; pieces: Map<string, Piece | undefined>; covered: Map<string, number> }
const newBook = (): Book => ({ inks: new Map(), runs: new Map(), rows: [], numbers: new Map(), pieces: new Map(), covered: new Map() })
/** What `all` has for this, made the first time. */
const once = <K, V>(all: Map<K, V>, key: K, make: () => V): V => {
  if (all.has(key)) return all.get(key) as V
  const one = make()
  all.set(key, one)

  return one
}
const runOf = ({ runs }: Book, from: number, to: number, ink: number): Run => {
  const says = `${from},${to},${ink}`

  return once(runs, says, () => ({ from, to, ink, says }))
}
const sayAll = (runs: readonly Run[]): string => {
  let all = ''
  for (const run of runs) all += `${run.says};`

  return all
}
const numberOf = ({ rows, numbers }: Book, row: Row): number => once(numbers, sayAll(row), () => rows.push(row) - 1)

const inOrder = (all: Set<number>): number[] => [...all].sort((one, other) => one - other)
/** Where anything begins or ends, from left to right. */
const edgesOf = (...rows: readonly Row[]): number[] => {
  const all = new Set<number>()
  for (const row of rows) for (const run of row) all.add(run.from).add(run.to)

  return inOrder(all)
}
/** The color from each edge to the next, or 0 where there is nothing. */
const inksAt = (row: Row, edges: readonly number[]): number[] => {
  const inks: number[] = []
  let i = 0
  let run = row[0]
  for (let j = 1; j < edges.length; j++) {
    const at = edges[j - 1] ?? 0
    while (run !== undefined && run.to <= at) run = row[++i]
    inks.push(run !== undefined && run.from <= at ? run.ink : 0)
  }

  return inks
}
const rowFrom = (book: Book, edges: readonly number[], inks: readonly number[]): Row => {
  const row: Run[] = []
  for (let i = 0; i < inks.length; i++) {
    const [ink, from] = [inks[i] ?? 0, edges[i] ?? 0]
    while (i + 1 < inks.length && inks[i + 1] === ink) i += 1
    if (ink > 0) row.push(runOf(book, from, edges[i + 1] ?? 0, ink))
  }

  return row
}
/** In halves of his pixels. The edge of something that is only just coming up may be between two of them. */
const half = (n: number): number => Math.round(n * 2)
const pieceOf = (book: Book, [x, y, w, h, color]: Part, [left, top, wide, high]: View): Piece | undefined => {
  const [from, to] = [Math.max(0, half(x - left)), Math.min(wide * 2, half(x + w - left))]
  const [over, under] = [Math.max(0, half(y - top)), Math.min(high * 2, half(y + h - top))]

  return from < to && over < under ? { run: runOf(book, from, to, once(book.inks, color, () => book.inks.size + 1)), from: over, to: under } : undefined
}
/** What there is to see of runs that lie over each other, the last on top. */
const flattened = (book: Book, runs: readonly Run[]): number => {
  const edges = edgesOf(runs)
  const inks = Array<number>(Math.max(0, edges.length - 1)).fill(0)
  for (const run of runs) inks.fill(run.ink, edges.indexOf(run.from), edges.indexOf(run.to))

  return numberOf(book, rowFrom(book, edges, inks))
}
/** One moment, seen through the view. Between where one piece begins or ends and where the next does, all rows are the same. */
const cellOf = (book: Book, parts: readonly Part[], names: readonly string[], view: View): Cell => {
  const pieces: Piece[] = []
  const levels = new Set([0, view[3] * 2])
  names.forEach((name, i) => {
    const piece = once(book.pieces, name, () => pieceOf(book, parts[i] ?? [0, 0, 0, 0, ''], view))
    if (piece === undefined) return
    pieces.push(piece)
    levels.add(piece.from).add(piece.to)
  })
  const cell: Band[] = []
  let from = 0
  for (const to of inOrder(levels)) {
    if (to === 0) continue
    const here: Run[] = []
    for (const piece of pieces) if (piece.from <= from && piece.to > from) here.push(piece.run)
    const row = once(book.covered, sayAll(here), () => flattened(book, here))
    const last = cell.at(-1)
    if (last?.row === row) last.to = to
    else cell.push({ from, to, row })
    from = to
  }

  return cell
}
/** The colors by their numbers, the one there is most of first. */
const ranksOf = ({ inks, rows }: Book, cells: readonly Cell[]): number[] => {
  const rowsHigh = Array<number>(rows.length).fill(0)
  for (const cell of cells) for (const { from, to, row } of cell) rowsHigh[row] = (rowsHigh[row] ?? 0) + to - from
  const areas = Array<number>(inks.size + 1).fill(0)
  rows.forEach((row, i) => row.forEach(({ from, to, ink }) => (areas[ink] = (areas[ink] ?? 0) + (to - from) * (rowsHigh[i] ?? 0))))

  return [...inks.values()].sort((one, other) => (areas[other] ?? 0) - (areas[one] ?? 0))
}
/** The color that most of these rows have at each edge, or 0 where one of them has nothing. */
const mostly = (book: Book, all: readonly number[]): number => {
  const times = new Map<number, number>()
  for (const row of all) times.set(row, (times.get(row) ?? 0) + 1)
  const rows = [...times.keys()].map(row => book.rows[row] ?? [])
  if (rows.some(row => row.length === 0)) return numberOf(book, [])
  if (rows.length === 1) return all[0] ?? 0
  const edges = edgesOf(...rows)
  const votes = edges.slice(1).map(() => new Map<number, number>())
  const many = [...times.values()]
  rows.forEach((row, i) => inksAt(row, edges).forEach((ink, j) => votes[j]?.set(ink, (votes[j]?.get(ink) ?? 0) + (many[i] ?? 0))))

  return numberOf(book, rowFrom(book, edges, votes.map(vote => (vote.has(0) ? 0 : [...vote].reduce((best, one) => (one[1] > best[1] ? one : best))[0]))))
}
/** What can lie still under all of them: wherever there always is something, the color that it mostly has. */
const groundOf = (book: Book, cells: readonly Cell[]): Cell => {
  const levels = new Set<number>()
  for (const cell of cells) for (const band of cell) levels.add(band.to)
  const at = cells.map(() => 0)
  const known = new Map<string, number>()
  const ground: Band[] = []
  let from = 0
  for (const to of inOrder(levels)) {
    const all: number[] = []
    for (let i = 0; i < cells.length; i++) {
      let band = cells[i]?.[at[i] ?? 0]
      if (band !== undefined && band.to <= from) band = cells[i]?.[(at[i] = (at[i] ?? 0) + 1)]
      all.push(band?.row ?? 0)
    }
    ground.push({ from, to, row: once(known, all.join(), () => mostly(book, all)) })
    from = to
  }

  return ground
}

// ---- Writing it down ----

/** All pieces of a color in one go, and where the last of them ended. */
type Shapes = Map<number, { d: string; x: number; y: number }>
/** From where one ends it goes on to the next, which is mostly near. A minus needs no space before it, and a piece closes by itself. */
const add = (shapes: Shapes, { from, to, ink }: Run, y: number, high: number): void => {
  const shape = once(shapes, ink, () => ({ d: 'M0 0', x: 0, y: 0 }))
  shape.d += `m${from - shape.x}${y < shape.y ? '' : ' '}${y - shape.y}h${to - from}v${high}h${from - to}`
  shape.x = from
  shape.y = y + high
}
/**
 * All that has to be drawn in a row that `is` one way to have it another. The color there is most of goes first, and right on under
 * whatever comes over it, so that his body stays one piece while his eyes move about on it.
 */
const changes = (book: Book, is: Row, wants: Row, ranks: readonly number[]): Row => {
  if (is === wants) return []
  const edges = edgesOf(is, wants)
  const [now, to] = [inksAt(is, edges), inksAt(wants, edges)]
  const pieces: Run[] = []
  const later = new Set(to)
  for (const ink of ranks) {
    if (!later.delete(ink)) continue
    for (let i = 0; i < to.length; i++) {
      if (to[i] !== ink || now[i] === ink) continue
      let end = i + 1
      for (let next = end; next < to.length && (to[next] === ink || (later.has(to[next] ?? 0) && to[next] !== 0 && now[next] !== to[next])); next++) if (to[next] === ink) end = next + 1
      now.fill(ink, i, end)
      pieces.push(runOf(book, edges[i] ?? 0, edges[end] ?? 0, ink))
      i = end - 1
    }
  }

  return pieces
}
/** Draws a cell over the ground, `down` from the top. The same piece in one row after another is only one. */
const drawOver = (shapes: Shapes, book: Book, ground: Cell, cell: Cell, ranks: readonly number[], known: Map<number, Row>, down: number): void => {
  /** What there is just now, and since which row. */
  let above = new Map<Run, number>()
  const go = (at: number, pieces: Row): void => {
    if (pieces.length === 0 && above.size === 0) return
    const here = new Map<Run, number>()
    for (const piece of pieces) here.set(piece, above.get(piece) ?? at)
    above.forEach((began, piece) => {
      if (!here.has(piece)) add(shapes, piece, down + began, at - began)
    })
    above = here
  }
  let i = 0
  for (const band of cell) {
    for (let at = band.from; at < band.to; ) {
      const under = ground[i]
      const row = under === undefined ? -1 : under.row
      go(at, once(known, row * 65_536 + band.row, () => changes(book, book.rows[row] ?? [], book.rows[band.row] ?? [], ranks)))
      at = under === undefined ? band.to : Math.min(band.to, under.to)
      if (under?.to === at) i += 1
    }
  }
  go(cell.at(-1)?.to ?? 0, [])
}
const pathsOf = (shapes: Shapes, ranks: readonly number[], { inks }: Book): string => {
  const colors = [...inks.keys()]

  return ranks.map(ink => (shapes.has(ink) ? `<path fill="${colors[ink - 1]}" d="${shapes.get(ink)?.d}"/>` : '')).join('')
}
const svgOf = ([, , wide, high]: View, inside: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide * 2} ${high * 2}" shape-rendering="crispEdges">${inside}</svg>`

/** One moment alone. */
const pictureOf = (parts: readonly Part[], view: View): string => {
  const [book, shapes]: [Book, Shapes] = [newBook(), new Map()]
  const cell = cellOf(book, parts, parts.map(String), view)
  const ranks = ranksOf(book, [cell])
  drawOver(shapes, book, [], cell, ranks, new Map(), 0)

  return pathsOf(shapes, ranks, book)
}
/** The same as a picture that never moves. */
export const stillOf = (parts: readonly Part[], view: View): string => svgOf(view, pictureOf(parts, view))
/** Such a picture between two films, in which whoever asked for less motion sees what they do in those: `calm`. */
export const heldOf = (parts: readonly Part[], calm: readonly Part[], view: View): Film => ({
  plays: svgOf(view, `<style>.b{display:none}@media(prefers-reduced-motion:reduce){.a{display:none}.b{display:inline}}</style><g class="a">${pictureOf(parts, view)}</g><g class="b">${pictureOf(calm, view)}</g>`),
  always: stillOf(parts, view),
})

/** The most characters there may be to one. The app takes 131,072, and none of his own needs all of these. */
export const MOST = 80_000
/** One that is too long loses every other picture, and takes just as long. But for a `take`: whoever films that shows less of it instead, or he would move in jerks. */
const thinned = ({ moments, rests, pace = PACE, ...others }: Reel): Reel => ({ ...others, moments: moments.filter((_, i) => i % 2 === 0), rests: rests / 2, pace: pace / 2 })
const round = (n: number): number => Math.round(n * 1000) / 1000

/** The picture that `plays`, which stands still for whoever asked for less motion, and the one that `always` does. */
export type Film = { plays: string; always: string }
/** What there is to see through `view` as `draw` has it, made into such a picture. */
export const filmOf = (draw: (moment: number) => readonly Part[], reel: Reel, view: View): Film => {
  const { moments, rests, still, pace = PACE, take } = reel
  const book = newBook()
  const cells: Cell[] = []
  const [drawn, looks] = [new Map<string, number>(), new Map<string, number>()]
  /** Which of the cells there is to see at each moment, and at last when it stands still. */
  const order = [...moments, still].map(moment => {
    const parts = draw(moment)
    const names = parts.map(String)

    return once(drawn, names.join(), () => {
      const cell = cellOf(book, parts, names, view)
      return once(looks, cell.map(({ to, row }) => `${to} ${row}`).join(), () => cells.push(cell) - 1)
    })
  })
  const [ranks, ground] = [ranksOf(book, cells), groundOf(book, cells)]
  const [under, strip, known]: [Shapes, Shapes, Map<number, Row>] = [new Map(), new Map(), new Map()]
  const down = view[3] * 2
  drawOver(under, book, [], ground, ranks, known, 0)
  cells.forEach((cell, i) => drawOver(strip, book, ground, cell, ranks, known, i * down))
  const lasts = moments.length + rests
  const at = (cell = 0): string => `transform:translateY(${-cell * down}px)`
  const stops = moments.map((_, i) => (i > 0 && order[i] === order[i - 1] ? '' : `${round((100 * i) / lasts)}%{${at(order[i])}}`)).join('') + (take === undefined ? '' : `100%{${at(order[moments.length - 1])}}`)
  const name = `a${take ?? ''}`
  const [low, high] = [pathsOf(under, ranks, book), pathsOf(strip, ranks, book)]
  const film = (rule: string): string => svgOf(view, `<style>@keyframes ${name}{${stops}}g{animation:${name} ${round(lasts / pace)}s step-end ${take === undefined ? 'infinite' : 'both'}}${rule}</style>${low}<g>${high}</g>`)
  const plays = film(`@media(prefers-reduced-motion:reduce){g{animation:none;${at(order.at(-1))}}}`)

  return plays.length > MOST && moments.length > 2 && take === undefined ? filmOf(draw, thinned(reel), view) : { plays, always: film('') }
}
