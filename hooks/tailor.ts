import { cap as capFrom, CAPS, inCapitals } from './caps'
import { characterFrom, CHARACTERS } from './characters'
import { ACCESSORIES, CLOTHES, HATS, inkOf, NECK, onFront, piecesIn, pictureIn, sleeve } from './costumes'
import type { Accessory, Clothes, Hat } from './costumes'
import { COLLAR, isOwn, WIDE } from './format'
import type { Costume, OwnAccessory, OwnCharacter, OwnClothes, OwnEyes, OwnHat, OwnStep, Rows } from './format'
import { CLAY, INK, isBack, LINE, paint, PAPER, put, thin, within } from './pixels'
import type { View } from './pixels'
import { refit, WARDROBE } from './wardrobe'

/**
 * Makes something to wear of a costume that somebody spelled out in a file. It hangs in the wardrobe with the others, and is
 * worn, scheduled and kept like any of them. All that the others say for themselves, such as how much room there is for his
 * eyes, is worked out from the picture here.
 */

type Colors = Costume['colors']
const drawn = (rows: Rows, colors: Colors): ((x: number, y: number) => void) => pictureIn(rows, letter => inkOf(letter, colors) ?? INK)
const wideOf = (rows: Rows): number => rows[0]?.length ?? 0
const nothing = (): void => undefined
/** The letter there is most of in it. */
const mostOf = (rows: Rows): string => {
  const many = new Map<string, number>()
  for (const letter of rows.join('').replaceAll('.', '')) many.set(letter, (many.get(letter) ?? 0) + 1)

  return [...many].sort(([, one], [, other]) => other - one)[0]?.[0] ?? 'k'
}

/**
 * The columns his eyes are in as he stands there and looks ahead, the row they begin in, and how many rows they take. Sitting at a computer they are
 * at 7 and 19, and looking about an open eye is on any column from 1 to 10 or from 14 to 22, measured over all he does.
 */
const EYES = [[4, 5], [18, 19]] as const
const [REST, TALL] = [4, 4] as const
/** Under this many rows there is nothing of him but his legs. */
const CHIN = 16
const span = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)
/** How many rows a hole moves his eyes away from where they rest. */
const outOf = (view: View | undefined): number => (view === undefined ? Infinity : Math.max(0, (view[3] ?? 0) - REST) + Math.max(0, REST + TALL - view[2]))
const isAnyEdge = (view: View | undefined): boolean => view !== undefined && !(view[0] === 0 && view[1] === WIDE && (view[3] ?? 0) === 0 && view[2] === Infinity)

/**
 * What a picture leaves of his face, whose top left is `left` pixels and `top` rows from that of his head: the hole that his
 * eyes are in, or nothing if there is none, or no edge to it. Then they are simply in front of it.
 */
const holeIn = (rows: Rows, left: number, top: number): View | undefined => {
  const isFree = (x: number, y: number): boolean => (rows[y - top]?.[x - left] ?? '.') === '.'
  /** As far as it goes up, down and to both sides, by which rows are free, and which columns are in the rows from `high` to `low`. */
  const around = (isRowFree: (y: number) => boolean, [first, last]: readonly [number, number], isColumnFree: (x: number, high: number, low: number) => boolean): View | undefined => {
    // From the row in the middle of his eyes, or the nearest one below that is free.
    const middle = [5, 6, 7, 8, 9].find(isRowFree)
    if (middle === undefined) return undefined
    let [high, low] = [middle, middle + 1]
    while (high > 0 && isRowFree(high - 1)) high -= 1
    while (low < CHIN && isRowFree(low)) low += 1
    if (low - high < TALL) return undefined
    let [from, to]: [number, number] = [first, last]
    while (from > 0 && isColumnFree(from - 1, high, low)) from -= 1
    while (to < WIDE && isColumnFree(to, high, low)) to += 1

    return [from, to, low === CHIN ? Infinity : low, high]
  }
  // One that is open all the way across.
  const open = around(y => span(6, 18).every(x => isFree(x, y)), [6, 18], (x, high, low) => span(high, low).every(y => isFree(x, y)))
  if (outOf(open) === 0) return isAnyEdge(open) ? open : undefined
  // Or one with something between his eyes, such as a strand of hair. Then it only matters what is where they are, and a hair's breadth of it is no
  // trouble, as they are in front: half an eye in a row, and one row out of those they are tall. Looking aside they go over the strand, but looking
  // up any further than they do as he thinks, they would be in the middle of the hair.
  const parted = around(y => EYES.every(eye => eye.filter(x => isFree(x, y)).length >= (y < REST - 1 ? 2 : 1)), [EYES[0][0], EYES[1][1] + 1], (x, high, low) => {
    const at = Math.max(high, Math.min(REST, low - TALL))
    return span(at, at + TALL).filter(y => !isFree(x, y)).length <= 1
  })

  return outOf(parted) < outOf(open) ? parted : open
}
/** Where his eyes may be in a hat, and in clothes with a hood: as it says itself, or as the picture shows. */
const said = ([from, to, top, low]: OwnEyes): View => [from, to + 1, low + 1 >= CHIN ? Infinity : low + 1, top]
const viewOfHat = ({ picture, down, eyes }: OwnHat): View | undefined => (eyes === undefined ? holeIn(picture, Math.floor((WIDE - wideOf(picture)) / 2), down - picture.length) : said(eyes))
const viewOfClothes = ({ picture, up, eyes }: OwnClothes): View | undefined => (eyes !== undefined ? said(eyes) : up === 0 ? undefined : (holeIn(picture, (WIDE - wideOf(picture)) / 2, COLLAR - up) ?? [0, WIDE, Infinity]))

/**
 * A hood, a helmet or hair from behind, unless somebody spelled that out: closed over his head, in the color there is most of. It is one if
 * his face looks out of it, with some of it above his eyes and to both sides, or if a strand of it hangs down between them. That is as wide
 * behind as it is on top, down to where the longest strand ends.
 */
const closed = (rows: Rows, down: number, view: View | undefined): Rows => {
  const [from, to, , high = 0] = view ?? [0, WIDE, 0]
  const top = rows.length - down
  const isHood = from > 0 && to < WIDE && high > 0
  const left = Math.floor((WIDE - wideOf(rows)) / 2)
  const hasStrand = view !== undefined && high <= REST && span(REST, REST + TALL).some(y => span(EYES[0][1] + 1, EYES[1][0]).some(x => (rows[top + y]?.[x - left] ?? '.') !== '.'))
  if (!isHood && !hasStrand) return rows
  const ink = mostOf(rows)
  const [{ index = 0, 0: { length: wide } } = { index: 0, 0: '' }] = [/[^.](.*[^.])?/.exec(rows[top] ?? '') ?? undefined]

  return rows.map((row, i) => (i < top || /^\.*$/.test(row) ? row : isHood ? row.replace(/[^.].*[^.]/, inside => ink.repeat(inside.length)) : `${'.'.repeat(index)}${ink.repeat(wide)}`.padEnd(row.length, '.')))
}
const hatFrom = (name: string, colors: Colors, hat: OwnHat): Hat => {
  const { picture, back, down } = hat
  const left = Math.floor((WIDE - wideOf(picture)) / 2)
  const top = down - picture.length
  const view = viewOfHat(hat)
  const [front, behind] = [drawn(picture, colors), drawn(back ?? closed(picture, down, view), colors)]

  return { name, icon: nothing, draw: (x, y) => (isBack() ? behind : front)(x + left, y + top), ...(view !== undefined && { view }) }
}

/** How many rows there are for as far as he ever stretches. */
const STRETCHED = 24
/** Down to the ground: the last row goes on. */
const longer = (rows: Rows): Rows => [...rows, ...Array<string>(STRETCHED).fill(rows[rows.length - 1] ?? '')]
const clothesFrom = (name: string, colors: Colors, garment: OwnClothes): Clothes => {
  const { picture, back, up, sleeves } = garment
  const out = (wideOf(picture) - WIDE) / 2
  const top = COLLAR - up
  /** White has its edge inside, along his sides: around him there is no room for one. */
  const isWhite = (letter: string | undefined): boolean => letter === 'w' && inkOf('w', colors) === PAPER
  const cut = (rows: Rows, from: number, to: number): Rows => longer(rows).map(row => row.slice(from, to).replaceAll('w', isWhite('w') ? 'W' : 'w'))
  const body = cut(picture, out, out + WIDE)
  const front = drawn(body, colors)
  // What reaches past his sides stays where it is as he turns.
  const [before, after] = [drawn(cut(picture, 0, out), colors), drawn(cut(picture, out + WIDE, out * 2 + WIDE), colors)]
  // With no hole in it, it goes all the way round him, in the color it has at his sides. With one there is nothing to see of it from behind.
  const side = body.some(row => row.includes('.')) ? '.' : mostOf(picture.map(row => `${row[out] ?? ''}${row[out + WIDE - 1] ?? ''}`))
  const its = back ?? [side.repeat(out * 2 + WIDE)]
  const behind = drawn(cut(its, out, out + WIDE), colors)
  const whites = (rows: Rows) => [out, out + WIDE - 1].map((at, side) => ({ side, pieces: piecesIn(longer(rows).map(row => (isWhite(row[at]) ? 'l' : '.'))) }))
  const [edges, edgesBehind] = [whites(picture), whites(its)]
  /** And along the hem, wherever the last row is white. */
  const hemOf = (rows: Rows) => piecesIn([[...(rows[rows.length - 1] ?? '').slice(out, out + WIDE)].map(letter => (isWhite(letter) ? 'l' : '.')).join('')])
  const [hem, hemBehind] = [hemOf(picture), hemOf(its)]
  const [{ [out]: edge = '.' } = '.'] = picture
  const letter = sleeves ?? (edge === '.' ? '' : edge)
  const arm = letter === '' ? undefined : sleeve(isWhite(letter) ? 'w' : 'W', undefined, inkOf(letter, colors))
  const view = viewOfClothes(garment)

  return {
    name,
    icon: nothing,
    ...(arm !== undefined && { arm }),
    ...(view !== undefined && { view }),
    body: (x, y, h) => {
      if (out > 0) {
        within(x - out, y + top, x + WIDE + out, y + h, () => {
          before(x - out, y + top)
          after(x + WIDE, y + top)
        })
      }
      within(x, y + top, x + WIDE, y + h, () => {
        // Halfway round there is some of each.
        if (paint.turned !== 0) behind(x, y + top)
        if (!isBack()) front(x + paint.turned, y + top)
        ;(paint.turned === 0 ? hem : hemBehind).forEach(one => put(x + one.x, y + h - thin(), one.w, thin(), LINE))
        if (out > 0) return
        ;(paint.turned === 0 ? edges : edgesBehind).forEach(({ side, pieces }) => pieces.forEach(one => put(side === 0 ? x : x + WIDE - thin(), y + top + one.y, thin(), one.h, LINE)))
      })
    },
  }
}

/** How far apart his eyes are as he stands. A little less at some of his computers. */
const APART = 14
const accessoryFrom = (name: string, colors: Colors, { on, picture, down }: OwnAccessory): Accessory => {
  const [wide, high] = [wideOf(picture), picture.length]
  const all = drawn(picture, colors)
  const its = { name, icon: nothing }
  switch (on) {
    case 'eyes': {
      // Half of it goes with each eye, so that a pair of glasses fits however far apart they are.
      const half = Math.ceil(wide / 2)
      const [left, right] = [drawn(picture.map(row => row.slice(0, half)), colors), drawn(picture.map(row => row.slice(half)), colors)]
      const top = 2 + down - Math.floor(high / 2)

      return {
        ...its,
        // Lower than that it is where he opens his mouth.
        ...(top + high > 7 && { isOnMouth: true }),
        face: (x, y, gap) => {
          const at = x + APART / 2 + 1 - Math.floor(wide / 2)
          left(at, y + top)
          right(at + half + gap - APART, y + top)
        },
      }
    }
    case 'nose':
      return { ...its, isOnMouth: true, face: (x, y, gap) => all(Math.round(x + gap / 2 + 1 - wide / 2), y + 4 + down) }
    case 'neck': {
      const left = Math.floor((WIDE - wide) / 2)

      return { ...its, ...NECK, view: [0, WIDE, COLLAR - 1 + Math.min(0, down)], body: (x, y) => onFront(x, at => all(at + left, y + COLLAR - 1 + down)) }
    }
    case 'hand': {
      const left = Math.round(-2 - wide / 2)

      return { ...its, view: [Math.max(0, left + wide), WIDE, Infinity], isHeld: true, over: (x, _, floor) => all(x + left, floor - high + down) }
    }
    case 'back': {
      const mirrored = drawn(picture.map(row => [...row].reverse().join('')), colors)

      return {
        ...its,
        body: (x, y) => {
          all(x - wide, y + 1 + down)
          mirrored(x + WIDE, y + 1 + down)
        },
      }
    }
  }
}

// ---- What could be better ----

const light = (color: string): number => [1, 3, 5].reduce((sum, i, at) => sum + parseInt(color.slice(i, i + 2), 16) * ([0.3, 0.59, 0.11][at] ?? 0), 0)
/** What there is to see of a costume at a place on him, from the top left of his head, from front to back. His eyes are in front of all of it. */
const seenIn = ({ colors, hat, clothes, accessory }: Costume): ((x: number, y: number) => string) => {
  const layer = (rows: Rows | undefined, left: number, top: number) => (x: number, y: number): string | undefined => {
    const letter = rows?.[y - top]?.[x - left] ?? '.'
    return letter === '.' ? undefined : inkOf(letter, colors)
  }
  const middle = (rows: Rows = []): number => Math.floor((WIDE - wideOf(rows)) / 2)
  const { on, picture: worn = [], down = 0 } = accessory ?? {}
  const onFace = layer(on === 'eyes' || on === 'nose' ? worn : undefined, middle(worn), REST + down + (on === 'eyes' ? 2 - Math.floor(worn.length / 2) : 4))
  const onHead = layer(hat?.picture, middle(hat?.picture), (hat?.down ?? 0) - (hat?.picture.length ?? 0))
  const onBody = layer(clothes?.picture, middle(clothes?.picture), COLLAR - (clothes?.up ?? 0))

  return (x, y) => onFace(x, y) ?? onHead(x, y) ?? onBody(x, y) ?? CLAY
}
/** Beside anything darker than this his eyes are hard to make out: near black, dark brown and navy, but not blue or green. */
const DARK = 85
/** A mini is about so high and so wide, in halves of his pixels. */
const MINI = { wide: 24, high: 22 } as const
const hintsForCharacter = (colors: Colors, { pictures, animations, clawd }: OwnCharacter): string[] => {
  const shown = new Set([animations ?? {}, clawd ?? {}].flatMap(its => Object.values<readonly OwnStep[] | undefined>(its).flatMap(steps => steps?.map(({ show }) => show) ?? [])))
  // The first one is how the wardrobe shows it.
  const unused = Object.keys(pictures).slice(1).filter(name => !shown.has(name))
  const [its = []] = Object.values(pictures)
  const [wide, high] = [wideOf(its), its.length]
  const all = its.join('').replaceAll('.', '')
  /** How much of it is still to be seen on a dark screen, as with a light face in black hair. */
  const shows = [...all].filter(letter => light(inkOf(letter, colors) ?? INK) >= 45).length / all.length

  return [
    ...(high < MINI.high * 0.6 || wide < MINI.wide * 0.6 ? [`It is small next to the others: a mini is about ${MINI.wide} wide and ${MINI.high} high.`] : []),
    ...(shows < 0.2 ? ['Nearly all of it is black, which is gone on a dark screen: "k" is dark and still shows.'] : []),
    ...(unused.length > 0 ? [`${unused.map(name => `“${name}”`).join(', ')} ${unused.length === 1 ? 'is' : 'are'} never shown.`] : []),
    ...(animations !== undefined && (animations.done === undefined || animations.failed === undefined) ? ['Nothing tells how its work ended: give it “done” and “failed”.'] : []),
  ]
}
/** Nothing is wrong with these, but they are easily missed by whoever only sees the letters. */
export const hintsFor = (costume: Costume): string[] => {
  const { colors, hat, clothes, accessory, character } = costume
  if (character !== undefined) return hintsForCharacter(colors, character)
  const at = seenIn(costume)
  // What is on his face goes along with his eyes, and what is around them says whether they can be seen: they cover what is right behind them.
  const isLost = ([from, to]: readonly [number, number]): boolean => {
    const beside = Array.from({ length: TALL }, (_, i) => REST + i).flatMap(y => [at(from - 1, y), at(to + 1, y)])
    return beside.filter(color => light(color) < DARK).length > beside.length / 2
  }
  const high = Math.max(0, ...[hat && viewOfHat(hat), clothes && viewOfClothes(clothes)].map(view => view?.[3] ?? 0))
  const all = [hat, clothes, accessory].flatMap(part => part?.picture.join('').replaceAll('.', '') ?? '').join('')
  const most = [...new Set(all)].sort((one, other) => all.split(other).length - all.split(one).length)[0] ?? 'k'

  return [
    ...(EYES.some(isLost) ? ['His eyes are dark, and so is what is on both sides of them: leave a hole there, or make it light.'] : []),
    ...(high > REST + 1 ? [`His eyes are pushed down to row ${high}, where the first room for them is. Leave columns 4, 5, 18 and 19 free from row ${REST} on, or say where they may be with "eyes".`] : []),
    ...(light(inkOf(most, colors) ?? INK) < 45 ? ['Most of it is nearly black, which is gone on a dark screen: "k" is dark and still shows.'] : []),
    ...(hat !== undefined && wideOf(hat.picture) < 10 && hat.picture.length < 4 ? ['The hat is very small: he is drawn about 50 screen pixels wide, so few and large shapes work best.'] : []),
  ]
}

// ---- Hanging it up ----

type Racks = readonly Record<string, unknown>[]
/** A costume in as many of the racks as it has parts. A mini looks for its things in the lists of `costumes.ts`. */
const RACKS: { hat: Racks; clothes: Racks; accessory: Racks } = { hat: [HATS, WARDROBE.hat], clothes: [CLOTHES, WARDROBE.clothes], accessory: [ACCESSORIES, WARDROBE.accessory] }
/** Has just these of one's own hang there, by their ids. Whatever hung there before and is gone is as if there was nothing in that slot. */
export const hangUp = (costumes: Readonly<Record<string, Costume>>): void => {
  ;[...Object.values(RACKS).flat(), CAPS, CHARACTERS].forEach(rack => Object.keys(rack).filter(isOwn).forEach(id => delete rack[id]))
  hang(costumes)
}
/** Has these hang there besides whatever does. */
export const hang = (costumes: Readonly<Record<string, Costume>>): void => {
  for (const [id, { name, colors, hat, clothes, accessory, character, cap }] of Object.entries(costumes)) {
    const put = (racks: Racks, thing: unknown): void => racks.forEach(rack => (rack[id] = thing))
    if (hat !== undefined) put(RACKS.hat, hatFrom(name, colors, hat))
    if (clothes !== undefined) put(RACKS.clothes, clothesFrom(name, colors, clothes))
    if (accessory !== undefined) put(RACKS.accessory, accessoryFrom(name, colors, accessory))
    if (character !== undefined) CHARACTERS[id] = characterFrom(name, colors, character)
    if (cap !== undefined) CAPS[id] = capFrom(name, cap.his, cap.mini, letter => inCapitals(inkOf(letter, colors) ?? CLAY))
  }
  refit()
}
