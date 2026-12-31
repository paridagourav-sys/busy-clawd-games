import { faultsOf } from './caps'
import { inkOf, piecesIn } from './costumes'
import type { Slot } from '../types'
import { layersOf } from './characters'
import { readJson, Wrong, plain } from './json'
import type { Json } from './json'
import { HEIGHT } from './pixels'

/**
 * What a costume and an animation of somebody's own look like in a file, and what may be in one. Whatever is written there is
 * only ever data: it is taken over field by field, and anything else is refused with a sentence that says what is wrong and
 * where. `tailor.ts` makes something to wear of it, and `puppet.ts` something he does.
 */

/** What is one's own goes by the name of its file, after this. Nothing of his has a name like that. */
const OWN = 'own:'
/** The id of what is in this file. A costume may be in a pack, which is the folder it is in. */
export const ownId = (file: string, pack = ''): string => OWN + [pack, file.replace(/\.json$/i, '')].flatMap(name => (name === '' ? [] : [name.normalize('NFC').trim().toLowerCase()])).join('/')
/** It stays picked while it isn't there, so it is known by its name alone. */
export const isOwn = (id: string): boolean => /^own:(?:[\p{L}\p{N} _-]{1,60}\/)?[\p{L}\p{N} _-]{1,60}$/u.test(id)
/** The pack that something hangs in: `''` for a file that is in no folder of its own, and `null` for what he comes with. */
export const packOf = (id: string): string | null => (!isOwn(id) ? null : id.includes('/') ? id.slice(OWN.length, id.indexOf('/')) : '')

/**
 * Where he is drawn: in the app and VS Code's chat panel, and in a terminal, whose dots are eight times as large. Something is only ever for one of them, and
 * the folder that its file is in says for which. Another place is one more word here, with the size of a dot there.
 */
export const SURFACES = ['desktop', 'cli'] as const
export type Surface = (typeof SURFACES)[number]
/** How many of his pixels a letter of a picture stands for, across and down. */
const DOT: Readonly<Record<Surface, readonly [across: number, down: number]>> = { desktop: [1, 1], cli: [2, 4] }

/** Rows of letters, one for each of his pixels, with `.` for none. */
export type Rows = readonly string[]
type Colors = Readonly<Record<string, string>>
/** Where his eyes may be, if the picture alone doesn't show it: from the first to the last column of him, and from the first to the last row. */
export type OwnEyes = readonly [from: number, to: number, top: number, low: number]
/** `down` rows of it come down over his head, and the others stand above. */
export type OwnHat = { picture: Rows; back?: Rows; down: number; eyes?: OwnEyes }
/** Its first row is `up` rows above his collar, and `sleeves` a letter for his arms, or empty. */
export type OwnClothes = { picture: Rows; back?: Rows; up: number; sleeves?: string; eyes?: OwnEyes }
/** Where an accessory goes. `down` moves it from there. */
export const PLACES = ['eyes', 'nose', 'neck', 'hand', 'back'] as const
export type OwnAccessory = { on: (typeof PLACES)[number]; picture: Rows; down: number }
/** What there is to wear in a terminal, in its own dots: on him, and on a mini if it is for them too. */
export type OwnCap = { his: Rows; mini?: Rows }
/**
 * All that ever happens to somebody in the place of a mini: it comes, works, gets a message, is clicked, is done or has to give up, walks
 * along as a place gets free, and goes.
 */
export const MOMENTS = ['arrives', 'working', 'message', 'clicked', 'done', 'failed', 'walks', 'leaves'] as const
export type Moment = (typeof MOMENTS)[number]
/** The same for one in his own place, who has far more to do. The first three have to be there, and there is always one of them to go on with for the others. */
export const HIS_MOMENTS = ['idle', 'working', 'finish', 'arrives', 'thinking', 'compacting', 'stuck', 'message', 'clicked', 'sleeps'] as const
export type HisMoment = (typeof HIS_MOMENTS)[number]
export const NEEDED = ['idle', 'working', 'finish'] as const satisfies readonly HisMoment[]
/** One picture for a while, in tenths of a second. It gets to `at` meanwhile, so far to the right and up, with a hop on the way if it is to `jump`. */
export type OwnStep = { show: string; takes: number; at?: readonly [x: number, y: number]; jump: number }
/**
 * Somebody else in the place of a mini, with `animations`, or in his own, with `clawd`, or in either. Of a mini only what it does at its work has to be there. They
 * share their pictures, and in his place those are twice as large, as he is.
 */
export type OwnCharacter = {
  pictures: Readonly<Record<string, Rows>>
  animations?: { readonly [moment in Moment]?: readonly OwnStep[] } & { working: readonly OwnStep[] }
  clawd?: { readonly [moment in HisMoment]?: readonly OwnStep[] } & { readonly [moment in (typeof NEEDED)[number]]: readonly OwnStep[] }
}
/** One for a terminal has a `cap` and nothing else, and one for the app has no such thing. A character is nothing to wear, so it is alone in its file. */
export type Costume = { name: string; colors: Colors; hat?: OwnHat; clothes?: OwnClothes; accessory?: OwnAccessory; character?: OwnCharacter; cap?: OwnCap }
/** Someone in a team: the name of a costume file, or of a single thing for each slot, his own or somebody's. */
export type Member = string | { readonly [slot in Slot]?: string }
/** Him and his minis, dressed at once. With fewer than five of them they take turns. */
export type Team = { name: string; him: Member; minis: readonly Member[] }

/** What it is for: while he waits, once an answer is finished, as he turns up, or in a long think. */
export const WHENS = ['waiting', 'finished', 'arriving', 'thinking'] as const
/** Where he is before he turns up: behind the message box, or over the top. */
export const FROMS = ['below', 'above'] as const
export const COMES = ['below', 'above', 'grows'] as const
export const PACES = ['smooth', 'even', 'faster', 'slower'] as const
export const LOOKS = ['open', 'shut', 'happy'] as const
/** Something that is there with him. It `comes` from behind the message box, over the top, or grows where it stands. */
export type Thing = { picture: Rows; comes: (typeof COMES)[number]; isBehind: boolean; isOnHead: boolean }
/** Where a thing is to be, and how high it flies on its way there, or `away`. */
export type Spot = readonly [x: number, y: number, flies: number] | 'away'
/** The numbers of his pose, from the least to the most that his body may do. */
/** `hidden` is how much of him is down behind the message box, and `high` how far he is off the ground. */
export const POSE = { lean: [-3, 3], dip: [-3, 4], walk: [-12, 12], mouth: [0, 5], hidden: [0, 1], high: [0, 50] } as const
/** All that a step says: what is to be so at its end. `jump` is a hop that is over by then. */
export type Step = {
  takes: number
  pace: (typeof PACES)[number]
  jump: number
  look?: (typeof LOOKS)[number]
  eyes?: readonly number[]
  arms?: readonly number[]
  feet?: readonly number[]
  move: Readonly<Record<string, Spot>>
} & { [key in keyof typeof POSE]?: number }
export type Act = { name: string; when: (typeof WHENS)[number]; from?: (typeof FROMS)[number]; colors: Colors; things: Readonly<Record<string, Thing>>; steps: readonly Step[] }

// ---- What there may be of it ----

/** Characters in one file. */
export const MOST_TEXT = 20_000
/** Pieces in one picture, once the same runs in rows below each other are one, and in all the things of an animation. */
const [MOST_PIECES, MOST_IN_THINGS] = [90, 150] as const
const [MOST_THINGS, MOST_STEPS] = [8, 200] as const
/** Things that are wrong that are said at once. */
const MOST_SAID = 4
/** How far a hat may go to the left and to the right of his head, and above it. */
const [HAT_LEFT, HAT_RIGHT, HAT_HIGH] = [6, 30, 10] as const
/** How wide he is, how wide clothes may be, and how far under the top of his head they begin. */
export const [WIDE, WIDEST, COLLAR] = [24, 30, 10] as const
/** Tenths of a second an animation may last with his way back, by what it is for, and how long that way takes. */
export const LASTS = { waiting: 110, finished: 30, arriving: 34, thinking: 90 } as const
export const HOME = { waiting: 6, finished: 4, arriving: 4, thinking: 6 } as const
/** Where things may be, from his left side: there he may have a mini, and here the small terminal of a command. */
export const [FROM_LEFT, TO_RIGHT] = [-24, 50] as const

// ---- Taking it over ----

const no = (where: string, says: string): never => {
  throw new Wrong(where === '' ? says : `${where} ${says}`)
}
const list = (all: readonly string[]): string => all.join(', ')
type Fields = Readonly<Record<string, Json>>
/** The fields of something, all of which have to be among these. */
const fieldsOf = (where: string, value: Json | undefined, known: readonly string[]): Fields => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return no(where, 'has to be something in { }')
  const other = Object.keys(value).find(key => !known.includes(key))
  if (other !== undefined) no(where === '' ? '' : `${where}:`, `there is no “${plain(other)}”${known.length === 0 ? '' : `, only ${list(known)}`}`)

  return value as Fields
}
const numberIn = (where: string, value: Json, [from, to]: readonly [number, number]): number =>
  typeof value === 'number' && value >= from && value <= to ? value : no(where, `has to be a number from ${from} to ${to}`)
const numbers = (where: string, value: Json, limits: readonly (readonly [number, number])[], words: string): readonly number[] =>
  Array.isArray(value) && value.length === limits.length ? limits.map((limit, i) => numberIn(where, value[i] as Json, limit)) : no(where, `has to be ${words}`)
const whole = (where: string, value: Json, limits: readonly [number, number]): number => Math.round(numberIn(where, value, limits))
const oneOf = <T extends string>(where: string, value: Json, all: readonly T[]): T => all.find(one => one === value) ?? no(where, `has to be one of ${list(all)}`)
const isYes = (where: string, value: Json): boolean => (typeof value === 'boolean' ? value : no(where, 'has to be true or false'))
/** What is there is made sense of, and what isn't stays away. */
/** Makes sense of all of these, and says all that is wrong at once: Claude Code may ask the person each time that a file is written. */
const together = <T,>(tasks: readonly (() => T)[]): T[] => {
  const wrong: string[] = []
  const made = tasks.flatMap(task => {
    try {
      return [task()]
    } catch (error) {
      if (!(error instanceof Wrong)) throw error
      wrong.push(error.message)
      return []
    }
  })
  if (wrong.length > 0) no('', [...wrong.slice(0, MOST_SAID), ...(wrong.length > MOST_SAID ? [`and ${wrong.length - MOST_SAID} more like that`] : [])].join('. '))

  return made
}
const given = <T, K extends string>(fields: Fields, key: K, make: (value: Json) => T): { [key in K]?: T } => (fields[key] === undefined ? {} : ({ [key]: make(fields[key]) } as { [key in K]?: T }))
const nameOf = (value: Json | undefined): string => {
  const name = typeof value === 'string' ? plain(value) : ''

  return name === '' ? no('', 'it needs a name, such as "name": "Beekeeper"') : name
}

const colorsOf = (value: Json = {}): Colors =>
  Object.fromEntries(
    Object.entries(fieldsOf('colors', value, Object.keys(Object(value)))).map(([letter, color]) => {
      if (!/^[a-z\d]$/i.test(letter)) no('colors:', `“${plain(letter)}” has to be one letter or digit`)
      if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) no(`colors: ${letter}`, 'has to be a color such as "#f2bd4b"')

      return [letter, String(color).toLowerCase()]
    }),
  )
/** A picture, all its rows as long as each other, from so wide to so wide and at most so high. */
const rowsOf = (where: string, value: Json, colors: Colors, [least, most]: readonly [number, number], highest: number, finest: number = MOST_PIECES, piecesOf: (rows: Rows) => readonly unknown[] = piecesIn): Rows => {
  if (!Array.isArray(value) || value.length === 0) return no(where, 'has to be a list of rows, such as ["..rr..", ".rrrr."]')
  const rows = value.map((row: Json, i) => (typeof row === 'string' ? row : no(`${where}, row ${i + 1}`, 'has to be a text in " "')))
  const [{ length: wide } = ''] = rows
  if (rows.length > highest) no(where, `has ${rows.length} rows, and ${highest} is the most there is room for`)
  // As long as most of them are, so that it is the wrong ones that are named, and all of them at once.
  const lengths = rows.map(({ length }) => length)
  const usual = [...lengths].sort((one, other) => lengths.filter(n => n === other).length - lengths.filter(n => n === one).length)[0]
  const odd = lengths.flatMap((length, i) => (length === usual ? [] : [`row ${i + 1} has ${length} letters`]))
  if (odd.length > 0) no(`${where}:`, `${list(odd)}, and ${rows.length === 2 ? 'the other' : 'the others have'} ${usual}`)
  rows.forEach((row, i) => {
    const other = [...row].find(letter => letter !== '.' && inkOf(letter, colors) === undefined)
    if (other !== undefined) no(`${where}, row ${i + 1}`, `has a “${plain(other)}” in it, and there is no color for that`)
  })
  if (wide < least || wide > most) no(where, `is ${wide} wide, and it has to be ${least === most ? least : `${least} to ${most}`}`)
  if (rows.every(row => /^\.*$/.test(row))) no(where, 'has nothing in it')
  const { length: pieces } = piecesOf(rows)
  if (pieces > finest) no(where, `is too fine: it comes to ${pieces} pieces, and ${finest} is the most. Use fewer colors and larger areas`)

  return rows
}
const SLOTS = ['hat', 'clothes', 'accessory'] as const
/** What is on its back, which is as large as its front. */
const backOf = (where: string, value: Json, colors: Colors, front: Rows): Rows => {
  const [{ length: wide } = ''] = front
  const back = rowsOf(where, value, colors, [wide, wide], front.length)

  return back.length === front.length ? back : no(where, `has ${back.length} rows and the front has ${front.length}`)
}

/** A picture that is spelled in the dots of a place, in his pixels. */
const inPixels = (rows: Rows, surface: Surface): Rows => {
  const [across, down] = DOT[surface]

  return across === 1 && down === 1 ? rows : rows.flatMap(row => Array<string>(down).fill([...row].map(letter => letter.repeat(across)).join('')))
}

const eyesOf = (where: string, value: Json): OwnEyes => {
  const [from = 0, to = 0, top = 0, low = 0] = numbers(where, value, [[0, WIDE - 1], [0, WIDE - 1], [0, 15], [0, 15]], 'four numbers: the first and the last column his eyes may be in, and the first and the last row, such as [2, 21, 3, 8]').map(Math.round)
  if (to - from < 13 || low - top < 3) no(where, 'leaves them no room: they need 14 columns and 4 rows')

  return [from, to, top, low]
}
const hatOf = (value: Json, colors: Colors): OwnHat => {
  const fields = fieldsOf('hat', value, ['picture', 'back', 'down', 'eyes'])
  const down = whole('hat: down', fields.down ?? 1, [-3, 16])
  const picture = rowsOf('hat', fields.picture ?? null, colors, [2, HAT_LEFT + HAT_RIGHT], HAT_HIGH + 16)
  if (picture.length - down > HAT_HIGH) no('hat', `stands ${picture.length - down} rows above his head, and ${HAT_HIGH} is the most there is room for. Take rows out, or have more of them come down over his head with "down"`)

  return { picture, down, ...given(fields, 'back', back => backOf('hat: back', back, colors, picture)), ...given(fields, 'eyes', eyes => eyesOf('hat: eyes', eyes)) }
}
/** In dots, how wide what is worn in a terminal may be, and how many rows of it there is room for over a head: his, and that of a mini, which is half as wide. */
const CAP = { hat: [16, 4], mini: [6, 3] } as const
const capOf = (where: keyof typeof CAP, value: Json, colors: Colors): Rows => {
  const [wide, high] = CAP[where]
  const picture = rowsOf(where, fieldsOf(where, value, ['picture']).picture ?? null, colors, [2, wide], high)
  if ((picture[0]?.length ?? 0) % 2 === 1) no(where, `is ${picture[0]?.length} wide. That has to be an even number, or it isn’t in the middle of the head`)

  return picture
}
const clothesOf = (value: Json, colors: Colors): OwnClothes => {
  const fields = fieldsOf('clothes', value, ['picture', 'back', 'up', 'sleeves', 'eyes'])
  const up = whole('clothes: up', fields.up ?? 0, [0, COLLAR + 6])
  const picture = rowsOf('clothes', fields.picture ?? null, colors, [WIDE, WIDEST], up + COLLAR)
  if ((picture[0]?.length ?? 0) % 2 === 1) no('clothes', `are ${picture[0]?.length} wide. That has to be an even number, or they aren’t in the middle of him`)

  return {
    picture,
    up,
    ...given(fields, 'back', back => backOf('clothes: back', back, colors, picture)),
    ...given(fields, 'eyes', eyes => eyesOf('clothes: eyes', eyes)),
    ...given(fields, 'sleeves', letter => (typeof letter === 'string' && (letter === '' || inkOf(letter, colors) !== undefined) ? letter : no('clothes: sleeves', 'has to be one letter with a color, or "" for none'))),
  }
}
/** How wide and how high something may be at each place. */
const ROOM: Readonly<Record<OwnAccessory['on'], readonly [number, number]>> = { eyes: [30, 16], nose: [20, 12], neck: [30, 14], hand: [10, 16], back: [9, 14] }
const accessoryOf = (value: Json, colors: Colors): OwnAccessory => {
  const fields = fieldsOf('accessory', value, ['on', 'picture', 'down'])
  const on = oneOf('accessory: on', fields.on ?? null, PLACES)
  const [wide, high] = ROOM[on]

  return { on, picture: rowsOf('accessory', fields.picture ?? null, colors, [1, wide], high), down: whole('accessory: down', fields.down ?? 0, [-8, 8]) }
}
/** In a terminal everyone wears one thing at most, and that on their head: his clothes would share their characters with his legs, and there are only two colors to each of those. */
const cliCostumeOf = (all: Json): Costume => {
  const { clothes, accessory } = Object(all) as Fields
  if (clothes !== undefined || accessory !== undefined) no('', `in a terminal there are only hats, and no ${clothes === undefined ? 'accessories' : 'clothes'}. For the app and VS Code this file goes into costumes-desktop`)
  const fields = fieldsOf('', all, ['name', 'colors', 'hat', 'mini'])
  const [name, colors] = [nameOf(fields.name), colorsOf(fields.colors)]
  if (fields.hat === undefined) return no('', 'there is nothing to wear in it: it needs a hat')

  return { name, colors, cap: { his: capOf('hat', fields.hat, colors), ...given(fields, 'mini', mini => capOf('mini', mini, colors)) } }
}
/** How many pictures of its own a character may have, how large, how many pieces there may be to one, and how many steps to a moment. */
const FIGURE = { pictures: 24, wide: 36, high: 44, pieces: 110, steps: 80 } as const
/** The most each moment may take, in tenths of a second: he doesn't wait for a character any longer than for a mini. */
const TAKES: Readonly<Record<Moment, number>> = { arrives: 20, working: 300, message: 14, clicked: 30, done: 30, failed: 21, walks: 20, leaves: 15 }
/** The same in his own place. What goes on for as long as it takes may be as long as his work. */
const HE_TAKES: Readonly<Record<HisMoment, number>> = { idle: 300, working: 300, finish: 30, arrives: 40, thinking: 300, compacting: 300, stuck: 300, message: 30, clicked: 30, sleeps: 300 }
const figureStepOf = (where: string, value: Json, names: readonly string[]): OwnStep => {
  const fields = fieldsOf(where, value, ['show', 'takes', 'at', 'jump'])

  return {
    show: names.find(name => name === fields.show) ?? no(`${where}: show`, `has to be one of its pictures: ${list(names)}`),
    takes: numberIn(`${where}: takes`, fields.takes ?? null, [1, 100]),
    jump: numberIn(`${where}: jump`, fields.jump ?? 0, [0, 24]),
    ...given(fields, 'at', at => numbers(`${where}: at`, at, [[-24, 24], [-FIGURE.high, 24]], 'two numbers: how far to the right, and how far up') as readonly [number, number]),
  }
}
const figureStepsOf = (where: string, value: Json, names: readonly string[], isInside = false): OwnStep[] => {
  if (!Array.isArray(value) || value.length === 0) return no(where, 'has to be a list of steps, such as [{ "show": "stand", "takes": 5 }]')

  return together(value.map((one: Json, i) => () => {
    const here = `${where}, step ${i + 1}`
    if (Object(one).repeat === undefined) return [figureStepOf(here, one, names)]
    if (isInside) no(here, 'is a repeat in a repeat')
    const fields = fieldsOf(here, one, ['repeat', 'steps'])
    const again = figureStepsOf(here, fields.steps ?? null, names, true)

    return Array.from({ length: whole(`${here}: repeat`, fields.repeat ?? null, [1, 50]) }, () => again).flat()
  })).flat()
}
/** What it does at each of these moments, as far as that is told. */
const animationsOf = <M extends string>(where: string, value: Json | undefined, names: readonly string[], all: readonly M[], takes: Readonly<Record<M, number>>): { [moment in M]?: OwnStep[] } => {
  const moments: Readonly<Record<string, Json | undefined>> = fieldsOf(where, value, all)

  return Object.fromEntries(
    together(
      all.flatMap(is => {
        const its = moments[is]
        return its === undefined ? [] : [() => {
          const steps = figureStepsOf(`${where}: ${is}`, its, names)
          const took = steps.reduce((sum, one) => sum + one.takes, 0)
          if (steps.length > FIGURE.steps) no(`${where}: ${is}`, `has ${steps.length} steps with all that is repeated, and ${FIGURE.steps} is the most`)
          if (took > takes[is]) no(`${where}: ${is}`, `takes ${took} tenths of a second, and ${takes[is]} is the most`)
          return [is, steps] as const
        }]
      }),
    ),
  ) as { [moment in M]?: OwnStep[] }
}
const characterOf = (value: Json, colors: Colors): OwnCharacter => {
  const fields = fieldsOf('character', value, ['pictures', 'animations', 'clawd'])
  const named = Object.entries(fieldsOf('character: pictures', fields.pictures, Object.keys(Object(fields.pictures))))
  if (named.length === 0 || named.length > FIGURE.pictures) no('character: pictures', `are ${named.length}, and it needs 1 to ${FIGURE.pictures}`)
  const pictures = Object.fromEntries(together(named.map(([name, picture]) => () => [name, rowsOf(`character: ${plain(name)}`, picture, colors, [2, FIGURE.wide], FIGURE.high, FIGURE.pieces, layersOf)] as const)))
  const names = Object.keys(pictures)
  if (fields.animations === undefined && fields.clawd === undefined) no('character', 'needs “animations” to take the place of a mini, or “clawd” to take his')
  const animations = fields.animations === undefined ? undefined : animationsOf('character', fields.animations, names, MOMENTS, TAKES)
  if (animations !== undefined && animations.working === undefined) no('character: animations', 'need “working”, which is what it does at its laptop')
  const clawd = fields.clawd === undefined ? undefined : animationsOf('character: clawd', fields.clawd, names, HIS_MOMENTS, HE_TAKES)
  const missing = clawd === undefined ? [] : NEEDED.filter(is => clawd[is] === undefined)
  if (missing.length > 0) no('character: clawd', `needs ${missing.map(is => `“${is}”`).join(' and ')}: in his place it has to have “idle”, “working” and “finish”`)

  return { pictures, ...(animations && { animations: { working: [], ...animations } }), ...(clawd && { clawd: { idle: [], working: [], finish: [], ...clawd } }) }
}
const costumeOf = (all: Json): Costume => {
  const fields = fieldsOf('', all, ['name', 'colors', 'hat', 'clothes', 'accessory', 'character'])
  const name = nameOf(fields.name)
  const colors = colorsOf(fields.colors)
  if (fields.character !== undefined) {
    if (SLOTS.some(slot => fields[slot] !== undefined)) no('', 'a character wears nothing: draw that in its pictures, or make a costume of it in a file of its own')
    return { name, colors, character: characterOf(fields.character, colors) }
  }
  const parts: Omit<Costume, 'name' | 'colors'> = Object.assign({}, ...together<object>([() => given(fields, 'hat', hat => hatOf(hat, colors)), () => given(fields, 'clothes', clothes => clothesOf(clothes, colors)), () => given(fields, 'accessory', one => accessoryOf(one, colors))]))

  return Object.keys(parts).length === 0 ? no('', 'there is nothing to wear in it: it needs a hat, clothes, an accessory or a character') : { name, colors, ...parts }
}

const MINIS = 5
const memberOf = (where: string, value: Json | undefined): Member => {
  if (typeof value === 'string') return plain(value, 60)
  if (typeof value !== 'object' || value === null) return no(where, 'has to be the name of a costume file, such as "beekeeper", or something such as { "hat": "Top hat", "clothes": "Suit" }')
  const fields = fieldsOf(where, value, SLOTS)

  return Object.assign({}, ...SLOTS.map(slot => given(fields, slot, name => (typeof name === 'string' ? plain(name, 60) : no(`${where}: ${slot}`, 'has to be a name in " "')))))
}
const teamOf = (all: Json): Team => {
  const fields = fieldsOf('', all, ['name', 'team'])
  const { him, minis } = fieldsOf('team', fields.team, ['him', 'minis'])
  if (!Array.isArray(minis) || minis.length === 0 || minis.length > MINIS) return no('team: minis', `has to be a list of one to ${MINIS}`)

  return { name: nameOf(fields.name), him: memberOf('team: him', him), minis: together(minis.map((mini: Json, i) => () => memberOf(`team: mini ${i + 1}`, mini))) }
}

const thingOf = (name: string, value: Json, colors: Colors, surface: Surface): Thing => {
  const where = `things: ${name}`
  const fields = fieldsOf(where, value, ['picture', 'comes', 'behind', 'onHead'])

  return {
    picture: inPixels(rowsOf(where, fields.picture ?? null, colors, [1, 40 / DOT[surface][0]], 36 / DOT[surface][1]), surface),
    comes: oneOf(`${where}: comes`, fields.comes ?? 'below', COMES),
    isBehind: isYes(`${where}: behind`, fields.behind ?? false),
    isOnHead: isYes(`${where}: onHead`, fields.onHead ?? false),
  }
}
const spotOf = (where: string, value: Json, { picture }: Thing): Spot => {
  if (value === 'away') return value
  if (!Array.isArray(value) || value.length < 2 || value.length > 3) return no(where, 'has to be "away", or where it goes, such as [30, 0]')
  const [x = null, y = null, flies = 0] = value as Json[]

  return [numberIn(`${where}: the first number`, x, [FROM_LEFT, TO_RIGHT - (picture[0]?.length ?? 0)]), numberIn(`${where}: the second number`, y, [0, HEIGHT]), numberIn(`${where}: the third number`, flies, [0, 40])]
}
const PAIR = [-2, 9] as const
const stepOf = (where: string, value: Json, things: Act['things']): Step => {
  const fields = fieldsOf(where, value, ['takes', 'pace', 'look', 'eyes', 'arms', 'feet', 'jump', ...Object.keys(POSE), 'move'])
  const moves = Object.entries(fieldsOf(`${where}: move`, fields.move ?? {}, Object.keys(things)))
  const pose = (Object.keys(POSE) as (keyof typeof POSE)[]).map(key => given(fields, key, one => numberIn(`${where}: ${key}`, one, POSE[key])))

  return Object.assign(
    {
      takes: numberIn(`${where}: takes`, fields.takes ?? null, [1, LASTS.waiting]),
      pace: oneOf(`${where}: pace`, fields.pace ?? 'smooth', PACES),
      jump: numberIn(`${where}: jump`, fields.jump ?? 0, [0, 12]),
      move: Object.fromEntries(moves.map(([name, spot]) => [name, spotOf(`${where}: ${name}`, spot, things[name] as Thing)])),
      ...given(fields, 'look', look => oneOf(`${where}: look`, look, LOOKS)),
      ...given(fields, 'eyes', eyes => numbers(`${where}: eyes`, eyes, [[-3, 3], [-3, 3]], 'two numbers, such as [3, 0] to look to the right')),
      ...given(fields, 'arms', arms => numbers(`${where}: arms`, arms, [PAIR, PAIR], 'two numbers, such as [0, 9] for his right arm up')),
      ...given(fields, 'feet', feet => numbers(`${where}: feet`, feet, Array<readonly [number, number]>(4).fill([0, 3]), 'four numbers, one for each foot')),
    },
    ...pose,
  ) as Step
}
/** All steps one after another. Those that are to be repeated are simply there that many times. */
const stepsOf = (where: string, value: Json | undefined, things: Act['things'], isInside = false): Step[] => {
  if (!Array.isArray(value) || value.length === 0) return no(`${where}s`, 'has to be a list of steps, such as [{ "takes": 5, "arms": [0, 9] }]')

  return together(value.map((one: Json, i) => () => {
    const here = `${where} ${i + 1}`
    if (Object(one).repeat === undefined) return [stepOf(here, one, things)]
    if (isInside) no(here, 'is a repeat in a repeat')
    const fields = fieldsOf(here, one, ['repeat', 'steps'])
    const again = stepsOf(`${here}, step`, fields.steps, things, true)

    return Array.from({ length: whole(`${here}: repeat`, fields.repeat ?? null, [1, 50]) }, () => again).flat()
  })).flat()
}
const actOf = (surface: Surface) => (all: Json): Act => {
  const fields = fieldsOf('', all, ['name', 'when', 'from', 'colors', 'things', 'steps'])
  const name = nameOf(fields.name)
  const when = oneOf('when', fields.when ?? null, WHENS)
  if (fields.from !== undefined && when !== 'arriving') no('from', 'is only for "arriving"')
  const colors = colorsOf(fields.colors)
  const named = Object.entries(fieldsOf('things', fields.things ?? {}, Object.keys(Object(fields.things))))
  if (named.length > MOST_THINGS) no('things', `are ${named.length}, and ${MOST_THINGS} is the most`)
  const things = Object.fromEntries(together(named.map(([key, thing]) => () => [plain(key), thingOf(plain(key), thing, colors, surface)] as const)))
  const pieces = Object.values(things).reduce((sum, { picture }) => sum + piecesIn(picture).length, 0)
  if (pieces > MOST_IN_THINGS) no('things', `are too fine together: they come to ${pieces} pieces, and ${MOST_IN_THINGS} is the most`)
  const steps = stepsOf('step', fields.steps, things)
  if (steps.length > MOST_STEPS) no('steps', `are ${steps.length} with all that is repeated, and ${MOST_STEPS} is the most`)
  const took = steps.reduce((sum, { takes }) => sum + takes, 0) + HOME[when]
  if (took > LASTS[when]) no('steps', `take ${took} tenths of a second with his way back, and ${LASTS[when]} is the most for "${when}"`)

  return { name, when, ...given(fields, 'from', from => oneOf('from', from, FROMS)), colors, things, steps }
}

// ---- A whole file ----

/** What a file has in it, or what is wrong with it. */
export type Found<T> = { is: T } | { wrong: string }
const found =
  <T>(make: (all: Json) => T) =>
  (text: string): Found<T> => {
    try {
      if (text.length > MOST_TEXT) no('', `it is too long: ${text.length} characters, and ${MOST_TEXT} is the most`)
      return { is: make(readJson(text)) }
    } catch (error) {
      return { wrong: error instanceof Wrong ? error.message : 'nobody can make sense of it' }
    }
  }
export const costumeFrom = found(costumeOf)
const wearableOf = (make: (all: Json) => Costume) => found((all): Costume | Team => (Object.hasOwn(Object(all), 'team') ? teamOf(all) : make(all)))
const [wearables, acts] = [{ desktop: wearableOf(costumeOf), cli: wearableOf(cliCostumeOf) }, { desktop: found(actOf('desktop')), cli: found(actOf('cli')) }]
/** What may be in the folder with the costumes: one of them, or a team. */
export const wearableFrom = (text: string, surface: Surface = 'desktop'): Found<Costume | Team> => wearables[surface](text)
export const isTeam = (one: Costume | Team): one is Team => Object.hasOwn(one, 'minis')
export const actFrom = (text: string, surface: Surface = 'desktop'): Found<Act> => acts[surface](text)

// ---- What could be better ----

/** How far something may go in a tenth of a second and still be seen on its way. */
const FAST = 9
export const hintsForAct = ({ things, steps }: Act): string[] => {
  const at = new Map<string, readonly [number, number]>()
  const fast = steps.flatMap(({ takes, move }, i) =>
    Object.entries(move).flatMap(([name, spot]) => {
      const [was, high] = [at.get(name), things[name]?.picture.length ?? 0]
      if (spot === 'away') at.delete(name)
      else at.set(name, [spot[0], spot[1]])
      const [x, y] = spot === 'away' ? (was ?? [0, 0]) : [spot[0], spot[1]]
      const far = was === undefined || spot === 'away' ? (things[name]?.comes === 'above' ? HEIGHT - y : things[name]?.comes === 'grows' ? high : y + high) : Math.hypot(x - was[0], y - was[1]) + 2 * spot[2]

      return far / takes > FAST ? [`In step ${i + 1} (each repeat counted out) “${name}” goes ${Math.round(far)} pixels in ${takes} tenths of a second, which looks like a jump: give it ${Math.ceil(far / FAST)} or more.`] : []
    }),
  )
  const unused = Object.keys(things).filter(name => !steps.some(({ move }) => Object.hasOwn(move, name)))

  return [...new Set(fast)].slice(0, 3).concat(unused.map(name => `“${name}” is never there: a step has to "move" it somewhere.`))
}
/** What would not come out as it is spelled in a terminal, wherever a character begins there. */
export const hintsForCli = ({ colors, cap }: Costume): string[] => {
  const colorOf = (letter: string): string => inkOf(letter, colors) ?? letter

  return cap === undefined ? [] : [...faultsOf(WIDE, cap.his, colorOf), ...(cap.mini === undefined ? ['Only Clawd can wear it: it has no "mini", which is what one of his minis would have on.'] : faultsOf(WIDE / 2, cap.mini, colorOf).map(fault => `On a mini: ${fault}`))]
}
