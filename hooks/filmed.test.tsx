import { expect } from 'claude-code/testing'

import type { Doing, Everyone } from '../types'
import { draw, hearAll, play } from './clawd'
import type { Told } from './clawd'
import { CREWS } from './crews'
import type { Crew } from './crews'
import { heldOf, MOST } from './film'
import { IDLES } from './idles'
import { begin, FRAME_MS, FRAMES_PER_TICK } from './motion'
import { test } from './patient'
import { CLAY, INK } from './pixels'
import type { Part } from './pixels'
import { HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import { filmAhead, filmFor } from './takes'
import { everyoneFrom } from './wardrobe'

// That his films in VS Code show just what he does where he is drawn live, picture by picture and from one film to the next.

type Seen = readonly string[]
type Piece = readonly [x: number, y: number, w: number, h: number, color: string]
const piecesOf = (paths: string): Piece[] =>
  [...paths.matchAll(/<path fill="([^"]+)" d="M0 0([^"]+)"\/>/g)].flatMap(([, color = '', d = '']) => {
    let [x, y] = [0, 0]
    return [...d.matchAll(/m(-?\d+) ?(-?\d+)h(\d+)v(\d+)h-\3/g)].map(([, dx, dy, long, high]) => {
      const piece = [(x += Number(dx)), y + Number(dy), Number(long), Number(high), color] as const
      y = piece[1] + piece[3]
      return piece
    })
  })
/** A color for each half of his pixels. */
const painted = (all: readonly (readonly [readonly Piece[], number])[], across: number): Seen => {
  const down = HEIGHT * 2
  const dots = Array<string>(across * down).fill('')
  for (const [pieces, off] of all) for (const [x, y, w, h, color] of pieces) for (let j = Math.max(0, y - off); j < Math.min(down, y - off + h); j++) dots.fill(color, j * across + Math.max(0, x), j * across + Math.min(across, x + w))
  return dots
}
/** What a film shows in each of its frames, or in all of them if it is only a picture. */
const framesOf = (source: string, across: number): ((frame: number, many: number) => Seen) => {
  const held = /<g class="a">(.*)<\/g><g class="b">/.exec(source)?.[1]
  if (held !== undefined) {
    const only = painted([[piecesOf(held), 0]], across)
    return () => only
  }
  const [under = '', strip = ''] = source.replace(/<style>.*<\/style>/, '').split('<g>')
  const [low, high] = [piecesOf(under), piecesOf(strip)]
  const stops = [...source.matchAll(/([\d.]+)%\{transform:translateY\((-?\d+)px\)\}/g)].map(([, at, top]) => [Number(at) / 100, -Number(top)] as const)
  const known = new Map<number, Seen>()
  return (frame, many) => {
    const top = stops.filter(([at]) => at <= (frame + 0.5) / many).at(-1)?.[1] ?? 0
    const before = known.get(top) ?? painted([[low, 0], [high, top]], across)
    known.set(top, before)
    return before
  }
}
const drawnAs = (parts: readonly Part[], across: number): Seen => painted([[parts.map(([x, y, w, h, color]) => [Math.round(x * 2), Math.round(y * 2), Math.round((x + w) * 2) - Math.round(x * 2), Math.round((y + h) * 2) - Math.round(y * 2), color] as const), 0]], across)
/** When somebody blinks is left to chance, so where one has an eye and the other the face around it, that doesn't count. */
const FACE: ReadonlySet<string> = new Set([CLAY, INK])
const differs = (one: Seen, other: Seen): number => one.reduce((sum, color, i) => sum + (color === other[i] || (FACE.has(color) && FACE.has(other[i] ?? '')) ? 0 : 1), 0)

/** Which idle comes is left to chance as well, unless there is only one. */
const ONLY = Object.fromEntries(IDLES.map(({ id }) => [`idle/${id}`, id === 'coffee']))
const IDLE: Doing & Pick<Told, 'chosen'> = { act: 'idle', task: null, computer: 0, helpers: [], born: 0, chosen: ONLY }
const FIVE = { helpers: [0, 1, 2, 3, 4], born: 5 }

// First, as he only turns up once: where there was a film before, the next one goes on from that.
test('from the moment he turns up his films show what he does live, whatever he wears and is told, with nothing left out between two of them', () => {
  const { him, minis } = CREWS.builders as Crew
  // All but the welder, who blinks behind glass of another color.
  const dressed = { everyone: { him, minis: minis.map(look => (look.hat === 'welder' ? minis[0] : look)) as unknown as Everyone['minis'] } }
  const room = 5
  const across = (WIDTH + room * HELPER_WIDTH) * 2
  const all: [name: string, told: Told, films: number][] = [
    ['turns up', IDLE, 3],
    ['code', { ...IDLE, act: 'code', task: 'code' }, 3],
    ['five helpers', { ...IDLE, ...FIVE, act: 'team', ...dressed }, 5],
    ['three at most', { ...IDLE, ...FIVE, act: 'team', ...dressed, most: 3 }, 2],
    ['done', { ...IDLE, act: 'done', born: 5, ...dressed }, 2],
    ['idle', { ...IDLE, born: 5, ...dressed, dials: { idle: 20, first: 1 } }, 5],
  ]
  let now = 1e12
  const { chosen: only, ...first } = IDLE
  const live = begin(first, everyoneFrom(undefined), 2, undefined, only, now)
  let pictures = 0
  for (const [name, told, films] of all) {
    const { everyone: wears, most, chosen, dials, moves: _, own: __, ...doing } = told
    hearAll(live, doing, { everyone: wears, most, chosen, dials })
    for (let film = 0; film < films; film++) {
      const { source, due } = filmFor({ ...told, room }, now, 2)
      // Every other one is made ahead, which is not to be seen.
      if (film % 2 === 0) filmAhead()
      const many = Math.round(due / FRAME_MS)
      const shows = framesOf(source, across)
      live.now = now
      let last = ''
      for (let frame = 0; frame < many; frame++) {
        live.now += FRAME_MS
        play(live, frame % FRAMES_PER_TICK, room, { isStill: false, isSeen: true })
        const parts = draw(live, { room }, false)
        const picture = JSON.stringify(parts)
        if (picture === last) continue
        last = picture
        pictures += 1
        const wrong = differs(shows(frame, many), drawnAs(parts, across))
        if (wrong > 0) expect([name, film, frame, wrong]).toEqual([name, film, frame, 0])
      }
      expect([name, film, many % FRAMES_PER_TICK, source.length <= MOST]).toEqual([name, film, 0, true])
      now += due
    }
  }
  expect(pictures > 200).toBe(true)
})

test('a picture between two films has another in it for whoever asked for less motion, and only they see that', () => {
  const [usual, calm] = [[0, 0, 10, 10, CLAY] as const, [20, 20, 10, 10, '#445566'] as const]
  const { plays, always } = heldOf([usual], [calm], [0, 0, 40, 40])
  const [, a = '', b = ''] = /<g class="a">(.*)<\/g><g class="b">(.*)<\/g>/.exec(plays) ?? []
  expect([a.includes(CLAY), a.includes('#445566'), b.includes(CLAY), b.includes('#445566')]).toEqual([true, false, false, true])
  expect(/<style>(.*)<\/style>/.exec(plays)?.[1]).toBe('.b{display:none}@media(prefers-reduced-motion:reduce){.a{display:none}.b{display:inline}}')
  expect([always.includes(CLAY), always.includes('#445566'), always.includes('<style>')]).toEqual([true, false, false])
})
