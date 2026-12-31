import { expect, test } from 'claude-code/testing'

import './arcade'
import { ARRIVALS, nextArrival } from './arrivals'
import { COMPUTERS } from './scenes'
import { CREWS } from './crews'
import { filmOf, MOST } from './film'
import { isOwn } from './format'
import { GAMES } from './games'
import { IDLES } from './idles'
import { HIS, packOfTeam, packOfThing } from './packs'
import { HEIGHT, WIDTH } from './pixels'
import type { Part } from './pixels'
import { KIND_OF, teach } from './puppet'
import { frame } from './scenes'
import type { Between } from './scenes'
import { SHELVES } from './reels'
import { fits } from './repertoire'
import type { Turn } from './repertoire'
import { hangUp } from './tailor'
import { SILLY } from './thoughts'
import { WARDROBE } from './wardrobe'

/** What every game adds to him: its costumes, its team and its animations. */

const ACTS = GAMES.flatMap(({ acts }) => Object.entries(acts))
const isInside = (parts: readonly Part[]): boolean => parts.length < 600 && parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)
const drawn = (scene: 'idle' | 'done' | 'ponder' | 'think', t: number, between: Between, idle?: { which: number; t: number }, computer = 0): Part[] => frame(scene, t, computer, undefined, undefined, 0, idle, false, between)
const outfits = GAMES.flatMap(({ crews }) => Object.values(crews).map(({ him }) => him))

test('each game is a pack in front of what he comes with, and all of it hangs there', () => {
  expect(HIS.map(({ id }) => id)).toEqual([...GAMES.map(({ id }) => id), 'basic', 'extra'])
  for (const { id: game, costumes, crews } of GAMES) {
    expect([game, Object.keys(costumes).length > 0, Object.keys(crews).length]).toEqual([game, true, 1])
    for (const [id, costume] of Object.entries(costumes)) {
      for (const slot of ['hat', 'clothes', 'accessory'] as const) {
        if (costume[slot] !== undefined) expect([id, Object.hasOwn(WARDROBE[slot], id), packOfThing(slot, id)]).toEqual([id, true, game])
      }
    }
    for (const [id, crew] of Object.entries(crews)) {
      expect([CREWS[id], packOfTeam(id), crew.minis.length]).toEqual([crew, game, 5])
      for (const look of [crew.him, ...crew.minis]) expect(Object.keys(look).length > 0).toBe(true)
    }
  }
})

test('none of it goes by a name of somebody’s own, and it stays when theirs change', () => {
  const ids = GAMES.flatMap(({ costumes, crews, acts }) => [costumes, crews, acts].flatMap(all => Object.keys(all)))
  expect(ids.filter(isOwn)).toEqual([])
  const count = (): number[] => [IDLES.length, ...Object.values(KIND_OF).map(({ turns }) => turns.length), Object.keys(WARDROBE.hat).length]
  const before = count()
  teach({})
  hangUp({})
  expect(count()).toEqual(before)
})

// Each by itself, as all of them at once take a slow computer longer than a test may.
for (const [id, { when }] of ACTS) {
  test(`${id} is there once, and stays inside his space whatever he has on`, () => {
    const { turns } = KIND_OF[when]
    expect([id, turns.filter(turn => turn.id === id).length]).toEqual([id, 1])
    const which = turns.findIndex(turn => turn.id === id)
    const lasts = turns[which]?.lasts ?? 0
    for (const outfit of [{}, ...outfits]) {
      for (let t = 0; t <= lasts; t += 0.5) {
        const parts =
          when === 'waiting' ? drawn('idle', 0, { outfit }, { which, t })
          : when === 'finished' ? drawn('done', t, { outfit, cheer: which })
          : when === 'arriving' ? drawn('idle', 0, { outfit, arriving: { which, t } })
          : drawn('ponder', t, { outfit, silly: { which, t, into: 1 } })
        expect([id, t, isInside(parts)]).toEqual([id, t, true])
      }
    }
  })
}

test('he turns up from out of sight, and ends just standing there', () => {
  const standing = JSON.stringify(drawn('idle', 0, {}))
  ARRIVALS.forEach(({ id, lasts }, which) => {
    if (!GAMES.some(({ acts }) => Object.hasOwn(acts, id))) return
    expect([id, drawn('idle', 0, { arriving: { which, t: 0 } }).length]).toEqual([id, 0])
    expect([id, JSON.stringify(drawn('idle', 0, { arriving: { which, t: lasts } }))]).toEqual([id, standing])
  })
})

test('what he sees in his thought can be put away at any moment, at every computer', () => {
  SILLY.turns.forEach(({ id, lasts }, which) => {
    if (!GAMES.some(({ acts }) => Object.hasOwn(acts, id))) return
    for (let computer = 0; computer < COMPUTERS; computer++) {
      for (let t = 0; t <= lasts; t += 4) for (const into of [1, 0.6, 0.4, 0]) expect([id, computer, t, isInside(drawn('think', t, { silly: { which, t, into } }, undefined, computer))]).toEqual([id, computer, t, true])
    }
  })
})

test('in a terminal he does none of them, as they are drawn for the app', () => {
  const isOurs = (id: string | undefined): boolean => ACTS.some(([one]) => one === id)
  for (const { turns } of Object.values(KIND_OF)) for (const turn of turns as readonly Turn[]) expect([turn.id, isOurs(turn.id) && fits(true)(turn)]).toEqual([turn.id, false])
  for (let i = 0; i < 100; i++) expect(isOurs(ARRIVALS[nextArrival(undefined, {}, true) ?? -1]?.id)).toBe(false)
})

// In VS Code the wardrobe shows each of them as a film, which only has room for so much.
/** Its fog drifts out of the picture there, and he doesn't. On the message box there is room for all of it. */
const DRIFTS_OUT = 'elden-ring/fog-gate'
for (const [id, { when }] of ACTS) {
  test(`${id} can be filmed for VS Code, and nothing of it is cut off`, () => {
    const shelf = SHELVES.find(({ kind }) => kind.id === KIND_OF[when].id)
    if (shelf === undefined) throw new Error(`no films of ${when}`)
    const which = shelf.kind.turns.findIndex(turn => turn.id === id)
    const reel = shelf.reel(which)
    const [x, y, w, h] = shelf.view
    const cut = reel.moments.filter(t => shelf.draw(which, t).some(([a, b, c, d]) => a < x || b < y || a + c > x + w || b + d > y + h))
    expect([id, cut, filmOf(t => shelf.draw(which, t), reel, shelf.view).plays.length <= MOST]).toEqual([id, id === DRIFTS_OUT ? cut : [], true])
  })
}
