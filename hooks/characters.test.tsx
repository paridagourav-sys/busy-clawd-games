import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import type { Doing, Everyone } from '../types'
import { CHARACTERS, layersOf } from './characters'
import { piecesIn } from './costumes'
import { press } from './clicks'
import { costumeFrom, hintsForCli, MOMENTS, wearableFrom } from './format'
import type { Costume, Moment } from './format'
import { begin, betweenOf, dropOf, hear, idleOf, move, tick, timeOf } from './motion'
import type { Live } from './motion'
import { ownHere } from './own'
import { test } from './patient'
import { CLAY, drawnBy, HAND, INSET, LEFT } from './pixels'
import type { Part } from './pixels'
import { sheetOfCharacter } from './proof'
import { frame, HEIGHT, HELPER_WIDTH, MOST_HELPERS, PER_COLUMN, PER_ROW } from './scenes'
import { hangUp, hintsFor } from './tailor'
import { gather } from './teams'
import { everyoneFrom, isSameEveryone, NOBODY } from './wardrobe'

// Somebody in the place of a mini is only ever itself: nothing that a mini has or does is left, and it never jumps from one of its moments to the next.

/** Colors that nobody else has. */
const [BODY, OTHER] = ['#6192f1', '#6192f2'] as const
const box = (letter: string, wide = 24, high = 22): string[] => Array<string>(high).fill(letter.repeat(wide))
const FULL = {
  name: 'Box',
  colors: { 1: BODY, 2: OTHER },
  character: {
    pictures: { stand: box('1'), other: box('2', 24, 12) },
    animations: {
      arrives: [{ show: 'other', takes: 6, at: [0, -22] }, { show: 'other', takes: 8, at: [0, 0], jump: 6 }],
      working: [{ repeat: 2, steps: [{ show: 'stand', takes: 4, at: [4, 0] }, { show: 'stand', takes: 4, at: [0, 0] }] }, { show: 'other', takes: 6 }],
      message: [{ show: 'other', takes: 5 }],
      clicked: [{ show: 'other', takes: 6, jump: 8 }],
      done: [{ show: 'stand', takes: 10, jump: 10 }],
      failed: [{ show: 'other', takes: 8 }],
      walks: [{ show: 'other', takes: 2 }],
      leaves: [{ show: 'other', takes: 9, at: [0, -22] }],
    },
  },
}
const PLAIN = { name: 'Plain', colors: FULL.colors, character: { pictures: { stand: box('1') }, animations: { working: [{ show: 'stand', takes: 10 }] } } }
const read = (what: object): Costume => {
  const found = costumeFrom(JSON.stringify(what))
  if ('wrong' in found) throw new Error(found.wrong)
  return found.is
}
const wrongIn = (what: object, from: (text: string) => object = costumeFrom): string => {
  const found = from(JSON.stringify(what))
  return 'wrong' in found ? String(found.wrong) : 'nothing'
}
const [BOX, SIMPLE] = ['own:box', 'own:plain'] as const
const withThem = (run: () => void): void => {
  hangUp({ [BOX]: read(FULL), [SIMPLE]: read(PLAIN) })
  try {
    run()
  } finally {
    hangUp({})
  }
}
const dressed = (character: string): Everyone => everyoneFrom({ him: {}, minis: Array(5).fill({ character }) })

type Seen = { live: Live; parts: Part[]; i: number }
/** A story played by hand, the way `clawd.tsx` does it. */
const play = (character: string | undefined, news: readonly (readonly [number, Partial<Doing> | ((live: Live) => void)])[], frames: number, see: (seen: Seen) => void, room = 1, isStill = false): Live => {
  let doing: Doing = { act: 'code', task: 'code', computer: 0, helpers: [], born: 9 }
  const live = begin(doing, character === undefined ? NOBODY : dressed(character))
  live.untilIdle = Number.POSITIVE_INFINITY
  for (let i = 0; i < frames; i++) {
    for (const [when, what] of news) {
      if (when !== i) continue
      if (typeof what === 'function') what(live)
      else hear(live, (doing = { ...doing, ...what }))
    }
    if (i % 3 === 0) tick(live, false)
    move(live, room, isStill)
    see({ live, i, parts: frame(live.scene, timeOf(live), live.computer, live.shown, { helpers: live.helpers, room }, dropOf(live), idleOf(live), false, betweenOf(live)) })
  }
  return live
}
const isIts = ([, , , , color]: Part): boolean => color === BODY || color === OTHER
const ITS_ROOM = HELPER_WIDTH
/** The moments the first of them went through, each once. */
const went = (character: string, news: Parameters<typeof play>[1], frames: number, room = 1): Moment[] => {
  const all: Moment[] = []
  play(character, news, frames, ({ live }) => {
    const is = live.helpers[0]?.acts?.is
    if (is !== undefined && all.at(-1) !== is) all.push(is)
  }, room)
  return all
}

test('a file with a character is read, and what is wrong with one is said in words', () => {
  expect(read(FULL).character?.animations?.working.length).toBe(5)
  const having = (character: object): object => ({ ...FULL, character: { ...FULL.character, ...character } })
  expect(wrongIn({ ...FULL, hat: { picture: ['rr'] } })).toBe('a character wears nothing: draw that in its pictures, or make a costume of it in a file of its own')
  expect(wrongIn(having({ animations: { done: [{ show: 'stand', takes: 3 }] } }))).toBe('character: animations need “working”, which is what it does at its laptop')
  expect(wrongIn(having({ animations: { working: [{ show: 'sit', takes: 3 }] } }))).toBe('character: working, step 1: show has to be one of its pictures: stand, other')
  expect(wrongIn(having({ animations: { working: [{ show: 'stand', takes: 3 }], done: [{ show: 'stand', takes: 31 }] } }))).toBe('character: done takes 31 tenths of a second, and 30 is the most')
  expect(wrongIn(having({ pictures: {} }))).toBe('character: pictures are 0, and it needs 1 to 24')
  expect(wrongIn(having({ pictures: { stand: ['11', '1'] } }))).toContain('character: stand: row')
  expect(wrongIn(having({ animations: { working: [], sleeps: [] } }))).toContain('there is no “sleeps”')
  // There are none in a terminal.
  expect(wrongIn(FULL, text => wearableFrom(text, 'cli'))).not.toBe('nothing')
  expect(hintsForCli(read(FULL))).toEqual([])
})

test('one that is made for a mini is only ever in the place of one, and has nothing on', () =>
  withThem(() => {
    const everyone = everyoneFrom({ him: { character: BOX, hat: 'top' }, minis: [{ character: BOX, hat: 'top' }, { hat: 'top' }, {}, {}, {}] })
    expect(everyone).toEqual({ him: { hat: 'top' }, minis: [{ character: BOX }, { hat: 'top' }, {}, {}, {}] })
    expect(isSameEveryone(everyone, everyoneFrom({ ...everyone, minis: [{}, ...everyone.minis.slice(1)] }))).toBe(false)
    // One whose file is away stays picked, and there is a mini in the meantime.
    expect(everyoneFrom({ him: {}, minis: [{ character: 'own:away' }] }).minis[0]).toEqual({ character: 'own:away' })
    const { teams, missing } = gather({ 'own:crew': { name: 'Crew', him: 'box', minis: ['box', 'plain'] } })
    expect([teams['own:crew']?.him, teams['own:crew']?.minis.slice(0, 3), missing.map(({ says }) => says)]).toEqual([{}, [{ character: BOX }, { character: SIMPLE }, { character: BOX }], ['“box” is a character for the place of a mini and not for his: that takes “clawd” in its file, so he has nothing on']])
    gather({})
  }))

test('nothing of a mini is left, whatever happens, and it stays in its own room', () =>
  withThem(() => {
    const stories = [
      [[2, { helpers: [1] }], [120, { helpers: [] }]],
      [[2, { helpers: [1] }], [120, { helpers: [], cut: [{ id: 1, how: 'failed' }] }]],
      [[2, { helpers: [1] }], [120, { helpers: [], cut: [{ id: 1, how: 'stopped' }] }]],
    ] as const
    for (const character of [BOX, SIMPLE]) {
      for (const story of stories) {
        let shown = 0
        play(character, story, 330, ({ parts, i }) => {
          const its = parts.filter(isIts)
          shown += its.length
          const left = parts.filter(([x, , w]) => x + w <= ITS_ROOM)
          expect([character, i, left.filter(([, , , , color]) => color === HAND), left.filter(([, , w, h, color]) => color === CLAY && (h > 1 || w > 12))]).toEqual([character, i, [], []])
          expect([i, its.every(([x, y, w, h]) => x >= 0 && x + w <= ITS_ROOM && y >= 0 && y + h <= HEIGHT && [x, y, w, h].every(n => Number.isInteger(n * 2)))]).toEqual([i, true])
        })
        expect(shown > 0).toBe(true)
      }
    }
  }))

test('it does each of its own things as that happens, and is gone after the last', () =>
  withThem(() => {
    const comes = [2, { helpers: [1] }] as const
    expect(went(BOX, [comes, [120, { helpers: [] }]], 260)).toEqual(['arrives', 'working', 'done', 'leaves'])
    expect(went(BOX, [comes, [120, { helpers: [], cut: [{ id: 1, how: 'failed' }] }]], 330)).toEqual(['arrives', 'working', 'failed', 'leaves'])
    // One that has nothing of its own for something goes on with its work.
    expect(went(SIMPLE, [comes, [120, { helpers: [] }]], 260)).toEqual(['arrives', 'working', 'done', 'leaves'])
    expect(play(BOX, [comes, [120, { helpers: [] }]], 260, () => undefined).helpers).toEqual([])
    // The one behind it walks up once there is a place.
    const second: Moment[] = []
    play(BOX, [[2, { helpers: [1, 2] }], [150, { helpers: [2] }]], 330, ({ live }) => {
      const is = live.helpers.find(({ id }) => id === 2)?.acts?.is
      if (is !== undefined && second.at(-1) !== is) second.push(is)
    }, 2)
    expect(second).toEqual(['arrives', 'working', 'walks', 'working'])
  }))

test('a message and a click have it do something else for a moment, and then it goes on', () =>
  withThem(() => {
    const reads = (live: Live): void => void Object.assign(live.helpers[0] ?? {}, { reads: { how: 'page', age: 0, t: 0 } })
    const done = (live: Live): void => void delete live.helpers[0]?.reads
    const comes = [2, { helpers: [1] }] as const
    expect(went(BOX, [comes, [120, reads], [140, done]], 200)).toEqual(['arrives', 'working', 'message', 'working'])
    const clicks = (live: Live): void => {
      const parts = (): Part[] => [[INSET + 4, 40, 4, 4, BODY]]
      press(live, 1, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: (INSET + 6) / PER_COLUMN, y: 42 / PER_ROW } } as never, parts)
    }
    expect(went(BOX, [comes, [120, clicks]], 200)).toEqual(['arrives', 'working', 'clicked', 'working'])
    expect(went(SIMPLE, [comes, [120, clicks], [150, reads]], 200)).toEqual(['arrives', 'working'])
    // Not while it is still on its way.
    expect(went(BOX, [comes, [12, clicks]], 120)).toEqual(['arrives', 'working'])
  }))

test('it never jumps, whatever comes when', () =>
  withThem(() => {
    for (let when = 60; when < 130; when += 3) {
      for (const cut of [undefined, [{ id: 1, how: 'failed' as const }]]) {
        let [was, id]: [readonly number[] | undefined, unknown] = [undefined, undefined]
        play(BOX, [[2, { helpers: [1] }], [when, { helpers: [], ...(cut && { cut }) }]], 330, ({ live, i }) => {
          const [helper] = live.helpers
          const its = helper?.acts === undefined ? undefined : CHARACTERS[BOX]?.mini?.at(helper.acts)
          if (its !== undefined && was !== undefined && id === helper?.id) expect([when, i, Math.abs(its[0] - (was[0] ?? 0)) <= 4 && Math.abs(its[1] - (was[1] ?? 0)) <= 6]).toEqual([when, i, true])
          ;[was, id] = [its, helper?.id]
        })
      }
    }
  }))

test('a mini goes down, and somebody else comes up in its place, and the other way round', () =>
  withThem(() => {
    for (const [from, to] of [[undefined, BOX], [BOX, undefined], [BOX, SIMPLE]] as const) {
      const looks: (string | undefined)[] = []
      const live = play(from, [[2, { helpers: [1] }], [100, now => (now.wants = to === undefined ? NOBODY : dressed(to))]], 260, ({ live: { helpers } }) => {
        const [helper] = helpers
        if (helper !== undefined && (looks.length === 0 || looks.at(-1) !== helper.wears.character)) looks.push(helper.wears.character)
      })
      expect([from, to, looks, live.helpers[0]?.changing, live.helpers[0]?.changed, live.helpers[0]?.drop]).toEqual([from, to, [from, to], undefined, undefined, 0])
      expect(live.helpers[0]?.acts?.is).toBe(to === undefined ? undefined : 'working')
    }
  }))

test('where nothing moves it is just there, and a full house of them can still be drawn', () =>
  withThem(() => {
    const all = new Set<string>()
    play(BOX, [[2, { helpers: [1] }]], 120, ({ parts, i }) => i > 10 && all.add(JSON.stringify(parts.filter(isIts))), 1, true)
    expect(all.size).toBe(1)
    play(BOX, [[2, { helpers: [1, 2, 3, 4, 5] }]], 200, ({ parts, i }) => i > 150 && expect([i, JSON.stringify(parts).length < 40_000]).toEqual([i, true]), MOST_HELPERS)
  }))

test('where it is only shown it is as its first picture has it, whatever its work begins with', () => {
  const types = { ...FULL, character: { ...FULL.character, animations: { ...FULL.character.animations, working: [{ show: 'other', takes: 4, at: [6, 0] }] } } }
  hangUp({ [BOX]: read(types) })
  try {
    const drawn = drawnBy(() => CHARACTERS[BOX]?.mini?.draw(0, HEIGHT))
    expect(drawn).toEqual([[0, HEIGHT - 11, 12, 11, BODY]])
  } finally {
    hangUp({})
  }
})

test('a picture in layers has every pixel where it was, in fewer pieces than row by row', () => {
  let seed = 7
  const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n
  for (let round = 0; round < 60; round++) {
    const [wide, high] = [2 + random(20), 1 + random(16)]
    const rows = Array.from({ length: high }, () => Array.from({ length: wide }, () => '..kkkswr'[random(8)] ?? '.').join(''))
    const dots = rows.map(() => Array<string>(wide).fill('.'))
    const pieces = layersOf(rows)
    pieces.forEach(({ x, y, w, h, letter }) => dots.slice(y, y + h).forEach(row => row.fill(letter, x, x + w)))
    expect([dots.map(row => row.join('')), pieces.length <= piecesIn(rows).length]).toEqual([rows, true])
  }
})

test('Claude sees all that it does, and what could be better', () =>
  withThem(() => {
    const rows = MOMENTS.length * (HEIGHT - 2) * 3
    expect([sheetOfCharacter(BOX).length, sheetOfCharacter(SIMPLE).length / ((HEIGHT - 2) * 3)]).toEqual([rows, 5])
    expect(hintsFor(read(FULL))).toEqual([])
    // Black hair around a light face is fine, and only somebody who is black all over is gone on a dark screen.
    const ink = (rows: string[]) => hintsFor(read({ ...FULL, colors: { ...FULL.colors, 3: '#000000' }, character: { ...FULL.character, pictures: { ...FULL.character.pictures, stand: rows } } }))
    expect([ink([...box('3', 24, 14), ...box('1', 24, 8)]), ink(box('3')).length]).toEqual([[], 1])
    expect(hintsFor(read(PLAIN))).toEqual(['Nothing tells how its work ended: give it “done” and “failed”.'])
    expect(hintsFor(read({ ...PLAIN, character: { pictures: { stand: box('1', 6, 6), more: box('1') }, animations: PLAIN.character.animations } })).length).toBe(3)
  }))

// ---- In his wardrobe ----

const FOLDER = '/home/me/.claude/busy-clawd'
const PATH = `${FOLDER}/costumes-desktop/Undertale/box.json`
const wardrobe = { plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: true, bodyColumns: 67, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface: 'desktop' } as const
const asHere = (path: string): string => (/^[a-z]:\\home\\/i.test(path) ? path.slice(2).replaceAll('\\', '/') : path)
const engine = (on: On): { clock: ReturnType<typeof mock.clock>; kept: Map<string, unknown> } => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const kept = new Map<string, unknown>()
  const listed = (folder: string) => {
    const [name = '', ...more] = PATH.startsWith(`${folder}/`) ? PATH.slice(folder.length + 1).split('/') : []
    return name === '' ? [] : [{ name, kind: more.length > 0 ? ('dir' as const) : ('file' as const), size: more.length > 0 ? 0 : 900, mtimeMs: 1, isLink: false }]
  }
  mock.env(on, { HOME: '/home/me' })
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })
  on('fs.exists', (_, e) => ({ value: listed(asHere(e.path)).length > 0 }))
  on('fs.list', (_, e) => {
    const its = listed(asHere(e.path))
    if (its.length === 0) throw new Error(`fs.list ${e.path} failed: ENOENT`)
    return { value: its }
  })
  on('fs.read', () => ({ value: JSON.stringify(FULL) }))

  return { clock, kept }
}
test('it is under Characters, for a mini and never for him, and takes off whatever that has on', async ($, on) => {
  const { clock, kept } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(100)
  const ui = await $.ui.mount(wardrobe)
  const labels = async (kind: string): Promise<string[]> => (await ui.findAll({ type: 'Button' })).filter(({ key }) => key?.startsWith(`${kind}-`)).map(({ props }) => String(props.label))
  const press = async (...keys: string[]): Promise<void> => {
    for (const key of keys) await ui.press({ key })
  }
  const minis = (): unknown => (kept.get('outfit') as Everyone | undefined)?.minis
  // With him selected it is for the first of them, and the pack that has one is there at once.
  await press('tab-character')
  expect([await labels('character'), await labels('pack')]).toEqual([['Box'], []])
  expect((await labels('who')).filter(label => label.includes('being dressed'))).toEqual(['Mini 1, nothing on, being dressed'])
  await press('character-own:undertale/box')
  expect([kept.get('outfit'), ownHere().broken]).toEqual([{ him: {}, minis: [{ character: 'own:undertale/box' }, {}, {}, {}, {}] }, []])
  await press('who-3', 'character-own:undertale/box')
  expect(minis()).toEqual([{ character: 'own:undertale/box' }, {}, { character: 'own:undertale/box' }, {}, {}])
  // Whoever puts something on is a mini again.
  await press('tab-hat', 'pack-basic', 'hat-top')
  expect(minis()).toEqual([{ character: 'own:undertale/box' }, {}, { hat: 'top' }, {}, {}])
  await press('tab-character', 'character-own:undertale/box', 'character-own:undertale/box')
  expect(minis()).toEqual([{ character: 'own:undertale/box' }, {}, {}, {}, {}])
  // His drawing gets it, with a stamp to ask for it by.
  await press('who-0')
  expect((await labels('tab')).includes('Sets, showing')).toBe(true)
  await ui.unmount()
})

// ---- In his own place ----

const HIS = {
  idle: [{ show: 'stand', takes: 10 }],
  working: [{ show: 'other', takes: 4, at: [4, 0] }, { show: 'other', takes: 4, at: [0, 0] }],
  finish: [{ show: 'stand', takes: 10, jump: 8 }, { show: 'other', takes: 14 }],
}
const MORE = { ...HIS, arrives: [{ show: 'other', takes: 9, at: [0, -22] }, { show: 'other', takes: 9, at: [0, 0] }], thinking: [{ show: 'other', takes: 7 }], stuck: [{ show: 'stand', takes: 3 }], clicked: [{ show: 'other', takes: 6, jump: 8 }], sleeps: [{ show: 'other', takes: 20 }] }
const { pictures } = FULL.character
const [HIM, HIM_MORE] = ['own:him', 'own:him-more'] as const
const inHis = (run: () => void): void => {
  hangUp({ [HIM]: read({ ...FULL, character: { pictures, clawd: HIS } }), [HIM_MORE]: read({ ...FULL, character: { ...FULL.character, clawd: MORE } }) })
  try {
    run()
  } finally {
    hangUp({})
  }
}
/** What whoever is in his place is at while he is told these, one after the other, and what there is to see. */
const goThrough = (id: string, told: readonly (readonly [number, Partial<Doing> | ((live: Live) => void)])[], frames: number, each: (live: Live, parts: readonly Part[], i: number) => void = () => undefined, arrives?: number): string[] => {
  const his: Everyone = { ...NOBODY, him: { character: id } }
  let doing: Doing = { act: 'idle', task: 'reply', computer: 3, helpers: [], born: 999 }
  const live = begin(doing, his, arrives)
  const all: string[] = []
  for (let i = 0; i < frames; i++) {
    for (const [at, what] of told) if (at === i) typeof what === 'function' ? what(live) : hear(live, (doing = { ...doing, ...what }))
    if (i % 3 === 0) tick(live, true, 0)
    move(live, 0, false)
    each(live, frame(live.scene, timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), idleOf(live), false, betweenOf(live)), i)
    if (live.acts !== undefined && all.at(-1) !== live.acts.is) all.push(live.acts.is)
  }
  return all
}

test('in his place it needs what it does idle, at work and as it finishes, and nothing else', () => {
  const { finish: _, ...rest } = HIS
  const his = (clawd: object): object => ({ ...FULL, character: { pictures, clawd } })
  expect(wrongIn(his(HIS))).toBe('nothing')
  expect(wrongIn(his(rest))).toBe('character: clawd needs “finish”: in his place it has to have “idle”, “working” and “finish”')
  expect(wrongIn(his({}))).toContain('needs “idle” and “working” and “finish”')
  expect(wrongIn(his({ ...HIS, failed: [] }))).toContain('there is no “failed”')
  expect(wrongIn({ ...FULL, character: { pictures } })).toBe('character needs “animations” to take the place of a mini, or “clawd” to take his')
})

test('it is there for him, for a mini or for both, as its file says', () =>
  inHis(() => {
    const look = { character: HIM }
    expect(everyoneFrom({ him: look, minis: [look, { character: HIM_MORE }] })).toEqual({ him: look, minis: [{}, { character: HIM_MORE }, {}, {}, {}] })
    const { teams, missing } = gather({ 'own:crew': { name: 'Crew', him: 'him-more', minis: ['him', 'him-more'] } })
    expect([teams['own:crew']?.him, teams['own:crew']?.minis.slice(0, 2), missing.length]).toEqual([{ character: HIM_MORE }, [{}, { character: HIM_MORE }], 1])
    gather({})
  }))

test('with only the three of them it always has something to do, and nothing of him is ever there', () =>
  inHis(() => {
    const acts = ['reply', 'think', 'ponder', 'code', 'stuck', 'team', 'compact', 'pause', 'done', 'idle', 'command', 'done'] as const
    const seen = goThrough(HIM, acts.map((act, i) => [20 + i * 110, { act, computer: i % 5 }]), 20 + acts.length * 110, (live, parts, i) => {
      expect([i, live.scene, parts.some(([x, , , , color]) => x < LEFT + 40 && (color === CLAY || color === HAND))]).toEqual([i, live.scene, false])
      // There is some of his color on his screen as well, which is further right. Only down behind the message box, on the way to his computer, is it out of sight.
      if (dropOf(live) === 0) expect([i, live.scene, parts.some(([, , , , color]) => color === BODY || color === OTHER)]).toEqual([i, live.scene, true])
    })
    expect([...new Set(seen)].sort()).toEqual(['finish', 'idle', 'working'])
  }))

test('it does what it has something for, and is not cut short as it finishes', () =>
  inHis(() => {
    const seen = goThrough(HIM_MORE, [[60, { act: 'think' }], [160, { act: 'reply' }], [260, { act: 'stuck' }], [400, { act: 'done' }]], 700, () => undefined, 0)
    expect(seen).toEqual(['arrives', 'idle', 'thinking', 'working', 'stuck', 'finish', 'idle'])
    let most = 0
    goThrough(HIM_MORE, [[20, { act: 'reply' }], [120, { act: 'done' }]], 500, ({ acts }) => acts?.is === 'finish' && (most = Math.max(most, acts.t)))
    expect(most).toBeGreaterThanOrEqual(24)
  }))

test('it answers a click, and goes on with what it was at', () =>
  inHis(() => {
    const click = (live: Live): void => press(live, 0, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: 24 / PER_COLUMN, y: 40 / PER_ROW } } as Parameters<typeof press>[2], () => frame(live.scene, timeOf(live), live.computer, live.shown, { helpers: [], room: 0 }, 0, undefined, false, betweenOf(live)))
    expect(goThrough(HIM_MORE, [[30, click]], 120)).toEqual(['idle', 'clicked', 'idle'])
    expect(goThrough(HIM, [[30, click]], 120)).toEqual(['idle'])
  }))

test('it is twice as large in his place as in that of a mini, and Claude sees it in both', () =>
  inHis(() => {
    const [mini, his] = [drawnBy(() => CHARACTERS[HIM_MORE]?.mini?.draw(0, HEIGHT)), drawnBy(() => CHARACTERS[HIM_MORE]?.his?.draw(0, HEIGHT))]
    expect([mini, his]).toEqual([[[0, HEIGHT - 11, 12, 11, BODY]], [[0, HEIGHT - 22, 24, 22, BODY]]])
    const sheet = sheetOfCharacter(HIM_MORE)
    expect(new Set(sheet.map(({ length }) => length)).size).toBe(1)
    // How it turns up is always among them: it just comes up, if nothing is said about that.
    expect(sheet.length / (sheetOfCharacter(HIM).length / 4)).toBe(8 + 8)
  }))
