import type { EngineInterface, On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing, Everyone, Look } from '../types'
import { CAPS } from './caps'
import { actFrom, costumeFrom, hintsForAct, hintsForCli, isOwn, isTeam, LASTS, ownId, packOf, wearableFrom } from './format'
import type { Act, Costume, Team } from './format'
import { CREWS } from './crews'
import { IDLE, IDLES } from './idles'
import { plain, readJson, Wrong } from './json'
import { begin, betweenOf, dropOf, hear, idleOf, move, tick, timeOf } from './motion'
import type { Live } from './motion'
import { handOver, hearOwn, lookAtOwn, ownFolder, ownFor, ownHere, packNameOf } from './own'
import { test } from './patient'
import { terminal } from './terminal'
import { GREEN, HEIGHT, LEFT, MOST_PARTS, WIDTH } from './pixels'
import type { Part } from './pixels'
import { lettersOf, momentsOf, png, sheetOfTeam, viewsOf } from './proof'
import { teach } from './puppet'
import { pickPlace, tickedOf } from './repertoire'
import { CHEER, frame } from './scenes'
import { timetableFrom } from './schedule'
import { hangUp, hintsFor } from './tailor'
import { gather, namesFor } from './teams'
import { dress, everyoneFrom, isSameEveryone, NOBODY, WARDROBE } from './wardrobe'

// What people make themselves: a file can do nothing but draw, a broken one takes nothing else with it, and a simple picture
// just works wherever he is.

const got = <T,>(found: { is: T } | { wrong: string }): T => {
  if ('wrong' in found) throw new Error(found.wrong)
  return found.is
}
const wrongIn = (found: object): string => ('wrong' in found ? String(found.wrong) : 'nothing')
const costume = (parts: object): Costume => got(costumeFrom(JSON.stringify({ name: 'It', ...parts })))
const act = (parts: object): Act => got(actFrom(JSON.stringify({ name: 'It', when: 'waiting', steps: [{ takes: 5 }], ...parts })))
/** Has these there for as long as a test needs them. */
const withOwn = (costumes: Readonly<Record<string, Costume>>, acts: Readonly<Record<string, Act>>, run: () => void): void => {
  hangUp(costumes)
  teach(acts)
  try {
    run()
  } finally {
    hangUp({})
    teach({})
  }
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

const HAT = { picture: ['..rrrr..', '.rrrrrr.', 'rrrrrrrr'] }
const HOOD = { down: 10, picture: [...Array<string>(4).fill('g'.repeat(28)), ...Array<string>(8).fill(`gggg${'.'.repeat(20)}gggg`)] }
const SUIT = { picture: Array<string>(6).fill(`uuuu${'w'.repeat(16)}uuuu`) }
const WIDER = { picture: Array<string>(6).fill('a'.repeat(30)) }
const ONESIE = { up: 12, picture: [...Array<string>(5).fill('c'.repeat(24)), ...Array<string>(7).fill(`cc${'.'.repeat(20)}cc`), ...Array<string>(6).fill('c'.repeat(24))] }
const HELD = { on: 'hand', picture: ['yyyy', 'yyyy', '.tt.', '.tt.'] }
const THINGS: Readonly<Record<string, Costume>> = {
  'own:hat': costume({ hat: HAT }),
  'own:hood': costume({ hat: HOOD }),
  'own:suit': costume({ clothes: SUIT }),
  'own:wider': costume({ clothes: WIDER }),
  'own:onesie': costume({ clothes: ONESIE }),
  'own:held': costume({ accessory: HELD }),
  'own:specs': costume({ accessory: { on: 'eyes', picture: ['kkkkkkkk......kkkkkkkk', 'k......kkkkkkkk......k', 'k......k......k......k', 'k......k......k......k', 'k......k......k......k', 'kkkkkkkk......kkkkkkkk'] } }),
  'own:beard': costume({ accessory: { on: 'nose', picture: ['dddddddd', '.dddddd.'] } }),
  'own:scarf': costume({ accessory: { on: 'neck', picture: ['r'.repeat(26), 'r'.repeat(26)] } }),
  'own:wing': costume({ accessory: { on: 'back', picture: ['..pppp', 'pppppp', '..pppp'] } }),
  'own:all': costume({ hat: HAT, clothes: SUIT, accessory: HELD }),
}
const LOOKS: readonly Look[] = Object.entries(THINGS).map(([id, one]) => Object.fromEntries((['hat', 'clothes', 'accessory'] as const).filter(slot => one[slot] !== undefined).map(slot => [slot, id])))

/** Colors that nobody else has, so that a thing can be told from whatever he wears. */
const MINE = { 1: '#0102f1', 2: '#0102f2', 3: '#0102f3', 4: '#0102f4' }
const JUGGLES = { colors: MINE, things: { ball: { picture: ['11', '11'] } }, steps: [{ takes: 6, arms: [2, 2], move: { ball: [26, 13] } }, { repeat: 3, steps: [{ takes: 7, eyes: [0, -2], move: { ball: [-3, 13, 16] } }, { takes: 7, move: { ball: [26, 13, 16] } }] }] }
const EVERYTHING = {
  colors: MINE,
  things: { above: { comes: 'above', onHead: true, picture: Array<string>(6).fill('22') }, grown: { comes: 'grows', picture: Array<string>(6).fill('333') }, behind: { behind: true, picture: Array<string>(6).fill('4444') } },
  steps: [
    { takes: 8, look: 'shut', eyes: [3, 3], arms: [9, -2], feet: [3, 0, 3, 0], lean: 3, dip: 4, walk: -12, mouth: 5, move: { above: [11, 0], grown: [40, 0], behind: [-6, 20] } },
    { takes: 9, pace: 'even', jump: 12, look: 'happy', eyes: [-3, -3], arms: [-2, 9], lean: -3, dip: -3, walk: 12, move: { behind: 'away' } },
    { takes: 6, pace: 'faster', look: 'open' },
    { takes: 6, pace: 'slower', move: { grown: [30, 10] } },
  ],
}
const ACTS: Readonly<Record<string, Act>> = { 'own:juggles': act(JUGGLES), 'own:everything': act(EVERYTHING), 'own:cheers': act({ ...EVERYTHING, when: 'finished', steps: EVERYTHING.steps.slice(0, 3) }) }

// ---- Reading a file ----

test('a file is read as JSON, with a comma too many and a remark in it, and what is wrong is said with its line', () => {
  expect(readJson('{ "a": [1, -2.5, true, null, "x\\u0041\\n",], // so\n "b": {} }')).toEqual({ a: [1, -2.5, true, null, 'xA\n'], b: {} })
  const wrong = (text: string): string => {
    try {
      readJson(text)
    } catch (error) {
      return error instanceof Wrong ? error.message : `threw ${String(error)}`
    }
    return 'nothing'
  }
  expect(wrong('{\n "a": 1\n "b": 2\n}')).toBe('line 3: there is a comma missing before this')
  expect(wrong('{\n "a": "x\n}')).toBe('line 2: the " at the end of a text is missing')
  expect(wrong('{\n "a" 1 }')).toBe('line 2: there is a : missing after “a”')
  expect(wrong('{ "a": [1, 2 ')).toBe('line 1: the ] at the end is missing')
  expect(wrong('')).toBe('line 1: something is missing at the end')
  expect(wrong('{ "a": 1, "a": 2 }')).toBe('line 1: “a” is there twice')
  for (const name of ['__proto__', 'constructor', 'prototype']) expect(wrong(`{ "${name}": {} }`)).toBe('line 1: nothing can have this name')
  expect(wrong('['.repeat(50))).toBe('line 1: this goes too deep')
})

test('whatever is in a file, he says what is wrong with it and never falls over it', () => {
  let seed = 7
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
  const whole = [JSON.stringify({ name: 'It', colors: { q: '#123456' }, hat: HAT, clothes: ONESIE, accessory: HELD }), JSON.stringify({ name: 'It', when: 'waiting', ...EVERYTHING })]
  const bits = ['"', '{', '}', '[', ']', ',', ':', '-1', '1e9', 'null', 'true', '\\', '\n', '"\u202e"', '__proto__', '9'.repeat(400), '.', 'é', '\u0000']
  for (let i = 0; i < 3000; i++) {
    const text = whole[i % 2] ?? ''
    const at = Math.floor(random() * text.length)
    const cut = text.slice(0, at) + (bits[Math.floor(random() * bits.length)] ?? '') + text.slice(at + Math.floor(random() * 4))
    for (const from of [costumeFrom, actFrom]) {
      const found: object = from(cut)
      const says = wrongIn(found)
      if ('wrong' in found && (says === 'nobody can make sense of it' || /[\p{C}]/u.test(says))) throw new Error(`${cut}\n${says}`)
    }
  }
})

test('it says what is wrong and where, in words', () => {
  const hat = (parts: object): string => wrongIn(costumeFrom(JSON.stringify({ name: 'It', hat: { ...HAT, ...parts } })))
  expect(hat({ picture: ['rrr', 'rrrr', 'rrrr', 'rrrrr'] })).toBe('hat: row 1 has 3 letters, row 4 has 5 letters, and the others have 4')
  expect(wrongIn(costumeFrom(JSON.stringify({ name: 'It', hat: { picture: ['!!'] }, clothes: { picture: ['rr'] } })))).toBe('hat, row 1 has a “!” in it, and there is no color for that. clothes is 2 wide, and it has to be 24 to 30')
  expect(hat({ picture: ['rr!r'] })).toBe('hat, row 1 has a “!” in it, and there is no color for that')
  expect(hat({ picture: Array<string>(12).fill('rrrr') })).toContain('stands 11 rows above his head, and 10 is the most')
  expect(hat({ picture: ['r'.repeat(40)] })).toBe('hat is 40 wide, and it has to be 2 to 36')
  expect(hat({ picture: ['....'] })).toBe('hat has nothing in it')
  expect(hat({ picture: Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? 'rb' : 'br').repeat(8)) })).toContain('is too fine: it comes to 160 pieces')
  expect(hat({ colour: 1 })).toBe('hat: there is no “colour”, only picture, back, down, eyes')
  expect(wrongIn(costumeFrom('{ "name": "It" }'))).toContain('there is nothing to wear in it')
  expect(wrongIn(costumeFrom(JSON.stringify({ hat: HAT })))).toContain('it needs a name')
  expect(wrongIn(costumeFrom(JSON.stringify({ name: 'It', colors: { q: 'url(x)' }, hat: HAT })))).toBe('colors: q has to be a color such as "#f2bd4b"')
  expect(wrongIn(costumeFrom(`{ "name": "${'x'.repeat(21_000)}" }`))).toContain('it is too long')
  const steps = (...all: object[]): string => wrongIn(actFrom(JSON.stringify({ name: 'It', when: 'waiting', colors: MINE, things: JUGGLES.things, steps: all })))
  expect(steps({ takes: 5, arms: [0, 20] })).toBe('step 1: arms has to be a number from -2 to 9')
  expect(steps({ takes: 5 }, { takes: 5, move: { bll: [0, 0] } })).toBe('step 2: move: there is no “bll”, only ball')
  expect(steps({ takes: 5, move: { ball: [90, 0] } })).toBe('step 1: ball: the first number has to be a number from -24 to 48')
  expect(steps({ repeat: 3, steps: [{ takes: 50 }] })).toBe('steps take 156 tenths of a second with his way back, and 110 is the most for "waiting"')
  expect(steps({ repeat: 2, steps: [{ repeat: 2, steps: [{ takes: 1 }] }] })).toContain('is a repeat in a repeat')
})

test('of a file nothing is taken over but what is known, and a name is only ever a short line of text', () => {
  const { name } = costume({ name: '  <b>Bee</b>\n\u202e\u0007 of the whole wide world  ', hat: HAT })
  expect([name.length <= 30, /[\p{C}\n]/u.test(name)]).toEqual([true, false])
  expect(plain('a\u001b[31mb')).toBe('a [31mb')
  expect(Object.keys(costume({ hat: HAT }))).toEqual(['name', 'colors', 'hat'])
  expect([isOwn('own:bee'), isOwn('own:Ünï 2-_'), isOwn('own:'), isOwn('own:../x'), isOwn('own:a.b'), isOwn('santa')]).toEqual([true, true, false, false, false, false])
  // In a pack, which is one folder deep and no more.
  expect(['own:picnic/bee', 'own:a/b/c', 'own:/bee', 'own:picnic/', 'own:../bee', 'picnic/bee'].map(isOwn)).toEqual([true, false, false, false, false, false])
  expect([ownId('Bee Keeper.JSON'), ownId('Bee.json', 'My Pack'), packOf('own:my pack/bee'), packOf('own:bee'), packOf('santa')]).toEqual(['own:bee keeper', 'own:my pack/bee', 'my pack', '', null])
})

// ---- On him ----

const WORK = { act: 'code', t: 45 } as const
/** Him in all kinds of places, and a mini, in this. */
const everywhere = (outfit: Look): Part[][] => [
  ...IDLES.slice(0, 27).flatMap(({ lasts }, which) => [0.2, 0.5, 0.8].map(q => frame('idle', 0, 0, undefined, undefined, 0, { which, t: lasts * q }, false, { outfit }))),
  ...[0, 1, 2, 3, 4].map(computer => frame('code', 45, computer, WORK, undefined, 0, undefined, false, { outfit })),
  frame('compact', 20, 0, undefined, undefined, 0, undefined, false, { outfit }),
  frame('sleep', 90, 0, undefined, undefined, 0, undefined, false, { outfit }),
  frame('ponder', 45, 0, undefined, undefined, 0, undefined, false, { outfit }),
  frame('done', 5, 0, undefined, undefined, 0, undefined, false, { outfit, cheer: 0 }),
]
test('a simple picture shows wherever he is, on him and on a mini, and stays inside his space', () =>
  withOwn(THINGS, {}, () => {
    for (const look of LOOKS) {
      const bare = everywhere({})
      everywhere(look).forEach((parts, i) => {
        if (parts.length > MOST_PARTS) throw new Error(`${JSON.stringify(look)} ${i}: ${parts.length} parts`)
        for (const [x, y, w, h, color] of parts) if (x < 0 || y < 0 || x + w > WIDTH || y + h > HEIGHT || w <= 0 || h <= 0 || !/^#[\da-f]{6}$/.test(color)) throw new Error(`${JSON.stringify(look)} ${i}: ${JSON.stringify([x, y, w, h, color])}`)
      })
      expect(same(everywhere(look), bare)).toBe(false)
      const mini = (wears: Look): Part[] => frame('code', 45, 0, WORK, { helpers: [{ id: 0, age: 60, place: 0, wears }], room: 1 })
      expect(same(mini(look), mini({}))).toBe(false)
    }
  }))

test('his eyes stay in the hole of a hood, and from behind it is closed', () =>
  withOwn(THINGS, {}, () => {
    for (const [look, from, to, high] of [[{ hat: 'own:hood' }, 2, 22, 2], [{ clothes: 'own:onesie' }, 2, 22, 3]] as const) {
      for (const which of ['around', 'box', 'butterfly'].map(id => IDLES.findIndex(one => one.id === id)))
        for (let t = 0; t < 30; t += 1.5) {
          const parts = frame('idle', 0, 0, undefined, undefined, 0, { which, t }, false, { outfit: look })
          const [body] = parts.filter(([, , w, , color]) => w === 24 && color === '#d97757')
          const eyes = parts.filter(([, , w, h, color]) => color === '#1f1e1d' && w === 2 && h === 4)
          for (const [x, y] of eyes) if (body === undefined || x < body[0] + from || x + 2 > body[0] + to || y < body[1] + high) throw new Error(`${which} ${t}: ${x} ${y}`)
        }
    }
    const back = frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.findIndex(({ id }) => id === 'turn'), t: 20 }, false, { outfit: { hat: 'own:hood' } })
    const on = back.findLast(([x, y, w, h]) => x <= LEFT + 24 && x + w > LEFT + 24 && y <= 34 && y + h > 34)
    expect(on?.[4]).toBe(GREEN)
  }))

/** Hair that comes down to a point between his eyes, with one side longer than the other. */
const FRINGE = {
  down: 9,
  picture: ['.....mmmmmmmmmmmmmm.....', '..mmmmmmmmmmmmmmmmmmmm..', 'mmmmmmmmmmmmmmmmmmmmmmmm', 'mmmmmmmmmmmmmmmmmmmmmmmm', 'mmmm..mmmmmmmmmmmm..mmmm', 'mm.....mmmmmmmmm....mmmm', 'm.......mmmmmmm......mmm', 'm........mmmmm........mm', 'm.........mmm.........mm', '..........mm...........m'],
}
/** Where his left eye is on him, how far apart the two are, and how high up, for every picture that he looks ahead or about in. */
const eyesIn = (parts: readonly Part[]): readonly [x: number, y: number, apart: number] | undefined => {
  const at = parts.findLastIndex(([, , w, , color]) => w === 24 && color === '#d97757')
  const [left, right] = parts.slice(at).filter(([, , w, h, color]) => w === 2 && h === 4 && color === '#1f1e1d')
  const [x = 0, y = 0] = parts[at] ?? []

  return at === -1 || left === undefined || right === undefined ? undefined : [left[0] - x, left[1] - y, right[0] - left[0]]
}
test('a strand of hair between his eyes leaves them where they are, and from behind his hair is closed', () =>
  withOwn({ 'own:hat': costume({ hat: HAT }), 'own:fringe': costume({ hat: FRINGE }), 'own:said': costume({ hat: { ...FRINGE, picture: FRINGE.picture.map(row => row.replace(/^.{8}/, 'mmmmmmmm')), eyes: [3, 20, 3, 9] } }), 'own:hood': costume({ hat: HOOD }) }, {}, () => {
    expect(WARDROBE.hat['own:fringe']?.view).toEqual([1, 21, Infinity, 3])
    // What it says itself counts, whatever the picture is like.
    expect(WARDROBE.hat['own:said']?.view).toEqual([3, 21, 10, 3])
    // One that is open all the way across is as it was.
    expect(WARDROBE.hat['own:hood']?.view).toEqual([2, 22, Infinity, 2])
    const outfit: Look = { hat: 'own:fringe' }
    expect(eyesIn(frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { outfit }))).toEqual([4, 4, 14])
    for (const [which, { lasts }] of IDLES.slice(0, 27).entries())
      for (let t = 0; t < lasts; t += 4) {
        // Beside him in another hat, as some of them go by whether he has one on.
        const [other, his] = [{ hat: 'own:hat' }, outfit].map(one => eyesIn(frame('idle', 0, 0, undefined, undefined, 0, { which, t }, false, { outfit: one })))
        if (other === undefined || his === undefined) continue
        // Only looking up or to the side he can't go as far, or his eyes would be in the hair there.
        expect([which, t, his[1]]).toEqual([which, t, Math.max(3, other[1])])
        expect(Math.abs(his[0] - other[0]) <= 2).toBe(true)
      }
    const back = frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.findIndex(({ id }) => id === 'turn'), t: 20 }, false, { outfit })
    const on = (x: number, y: number): string | undefined => back.findLast(([left, top, w, h]) => left <= LEFT + 12 + x && left + w > LEFT + 12 + x && top <= 28 + y && top + h > 28 + y)?.[4]
    expect([on(3, 5), on(12, 5), on(20, 5)]).toEqual(['#8fd0b1', '#8fd0b1', '#8fd0b1'])
  }))

test('the hint about his eyes goes by what is beside them, in front of whatever else there is', () => {
  const dark = { down: 12, picture: Array<string>(16).fill('k'.repeat(24)) }
  const eyes = { on: 'eyes', picture: Array<string>(4).fill(`YYYY${'.'.repeat(10)}YYYY`) }
  const says = (parts: object): string => hintsFor(costume(parts)).join()
  expect(says({ hat: dark })).toContain('so is what is on both sides of them')
  // With eyes of another color in front of that they can be seen.
  expect(says({ hat: dark, accessory: eyes })).not.toContain('both sides of them')
  expect(says({ hat: { down: 9, picture: Array<string>(12).fill('r'.repeat(24)) } })).toContain('pushed down')
  expect(hintsFor(costume({ hat: FRINGE }))).toEqual([])
})

// ---- A team ----

const teamFrom = (team: object): Team => {
  const is = got(wearableFrom(JSON.stringify({ name: 'The gang', team })))
  if (!isTeam(is)) throw new Error('that is no team')
  return is
}
test('a team stands with the others: him and as many minis as there are, which take turns, each in a costume or in single things', () =>
  withOwn(THINGS, {}, () => {
    const before = Object.keys(CREWS)
    const { teams, missing } = gather({ 'own:gang': teamFrom({ him: 'All', minis: ['suit.json', { hat: 'chefs hat', clothes: 'own-is-not-there', accessory: 'held' }] }) })
    const [suit, mixed]: [Look, Look] = [{ clothes: 'own:suit' }, { hat: 'chef', accessory: 'own:held' }]
    expect(teams['own:gang']).toEqual({ name: 'The gang', him: { hat: 'own:all', clothes: 'own:all', accessory: 'own:all' }, minis: [suit, mixed, suit, mixed, suit] })
    expect(missing).toEqual([{ id: 'own:gang', says: 'there is no clothes “own-is-not-there”, so mini 2 goes without' }])
    expect([namesFor(missing.map(({ says }) => says)).join().includes('Chef’s jacket'), namesFor([])]).toEqual([true, []])
    expect(Object.keys(CREWS)).toEqual([...before, 'own:gang'])
    expect(sheetOfTeam(teams['own:gang'] ?? NOBODY).startsWith('iVBORw0KGgo')).toBe(true)
    // It is scheduled as any other, as it is by now, and one whose file is away is as it was, and is still that team.
    const entry = { id: 'e1', isOn: true, crew: 'own:gang', everyone: worn({ hat: 'own:hat' }), from: 0, to: 48, days: [1] }
    expect(timetableFrom({ entries: [entry] }).entries[0]?.everyone.him).toEqual({ hat: 'own:all', clothes: 'own:all', accessory: 'own:all' })
    gather({})
    expect(Object.keys(CREWS)).toEqual(before)
    expect(timetableFrom({ entries: [entry] }).entries[0]).toMatchObject({ crew: 'own:gang', everyone: worn({ hat: 'own:hat' }) })
  }))

test('a team takes its costumes from its own pack, or from another one by the name of that', () => {
  const [mine, other, loose] = [costume({ hat: HAT }), costume({ clothes: SUIT }), costume({ accessory: HELD })]
  withOwn({ 'own:picnic/bee': mine, 'own:other/bee': other, 'own:bee': loose, 'own:only here': loose }, {}, () => {
    const team = teamFrom({ him: 'bee', minis: ['other/bee', { hat: 'Bee.json', clothes: 'Other/Bee' }, 'only here', { hat: 'Top hat' }] })
    const { teams, missing } = gather({ 'own:picnic/gang': team, 'own:gang': team })
    expect(teams['own:picnic/gang']).toMatchObject({ him: { hat: 'own:picnic/bee' }, minis: [{ clothes: 'own:other/bee' }, { hat: 'own:picnic/bee', clothes: 'own:other/bee' }, {}, { hat: 'top' }, { clothes: 'own:other/bee' }] })
    expect(teams['own:gang']).toMatchObject({ him: { accessory: 'own:bee' }, minis: [{ clothes: 'own:other/bee' }, { clothes: 'own:other/bee' }, { accessory: 'own:only here' }, { hat: 'top' }, { clothes: 'own:other/bee' }] })
    expect(missing).toEqual([
      { id: 'own:picnic/gang', says: 'there is no costume “only here”, so mini 3 has nothing on' },
      { id: 'own:gang', says: 'there is no hat “Bee.json”, so mini 2 goes without' },
    ])
    gather({})
  })
})

test('whoever is to wear a costume that is not there has nothing on, and it says what is wrong with a team', () => {
  const { teams, missing } = gather({ 'own:gang': teamFrom({ him: 'nobody', minis: [{ hat: 'Top hat' }] }) })
  gather({})
  expect([teams['own:gang']?.him, missing]).toEqual([{}, [{ id: 'own:gang', says: 'there is no costume “nobody”, so he has nothing on' }]])
  const wrong = (all: object): string => wrongIn(wearableFrom(JSON.stringify({ name: 'It', ...all })))
  expect(wrong({ team: { him: 'a', minis: [] } })).toBe('team: minis has to be a list of one to 5')
  expect(wrong({ team: { him: 'a', minis: ['a', 'a', 'a', 'a', 'a', 'a'] } })).toBe('team: minis has to be a list of one to 5')
  expect(wrong({ team: { minis: ['a'] } })).toContain('team: him has to be the name of a costume file')
  expect(wrong({ team: { him: { hut: 'a' }, minis: ['a'] } })).toBe('team: him: there is no “hut”, only hat, clothes, accessory')
  expect(wrong({ team: { him: 'a', minis: ['a'] }, hat: HAT })).toBe('there is no “hat”, only name, team')
  expect(wrong({ hat: { ...HAT, eyes: [2, 9, 3, 8] } })).toBe('hat: eyes leaves them no room: they need 14 columns and 4 rows')
})

test('one whose file is gone is as if there was nothing in that slot, but it stays picked', () => {
  const picked = everyoneFrom({ him: { hat: 'own:hat', clothes: 'suit' }, minis: [{ hat: 'own:hat' }, {}, {}, {}, {}] })
  expect([picked.him.hat, picked.minis[0].hat]).toEqual(['own:hat', 'own:hat'])
  expect(isSameEveryone(picked, everyoneFrom(JSON.parse(JSON.stringify(picked))))).toBe(true)
  expect(everyoneFrom({ him: { hat: 'nobody-made-this' } }).him).toEqual({})
  expect(everywhere(picked.him).map(parts => JSON.stringify(parts))).toEqual(everywhere({ clothes: 'suit' }).map(parts => JSON.stringify(parts)))
  withOwn(THINGS, {}, () => expect(same(everywhere(picked.him), everywhere({ clothes: 'suit' }))).toBe(false))
  // Worked out while it was there, and forgotten again.
  expect(same(everywhere(picked.him), everywhere({ clothes: 'suit' }))).toBe(true)
  dress()
})

test('all that he had before is there as it was, in the same order, whatever hangs beside it', () => {
  const names = (): string => JSON.stringify([Object.keys(WARDROBE.hat), Object.keys(WARDROBE.clothes), Object.keys(WARDROBE.accessory), IDLES.map(({ id }) => id), CHEER.turns.map(({ id }) => id)])
  const drawn = (): string => JSON.stringify(Object.values(CREWS).map(({ him }) => everywhere(him).slice(0, 6)))
  const [before, looked] = [names(), drawn()]
  withOwn(THINGS, ACTS, () => {
    expect(Object.keys(WARDROBE.hat).filter(id => !isOwn(id))).toEqual((JSON.parse(before) as string[][])[0] ?? [])
    expect(drawn()).toBe(looked)
  })
  expect(names()).toBe(before)
})

// ---- What he does ----

const doing = (one: Doing['act']): Doing => ({ act: one, task: 'code', computer: 0, helpers: [], born: 9 })
const draw = (live: Live): Part[] => frame(live.scene, timeOf(live), live.computer, live.shown, undefined, dropOf(live), idleOf(live), false, betweenOf(live))
/** Has him do one of his own, from its beginning. */
const doingOne = (id: string, him: Look): Live => {
  const live = begin(doing('idle'), { ...NOBODY, him })
  live.untilIdle = Number.POSITIVE_INFINITY
  live.idle = { which: IDLES.findIndex(one => one.id === id), t: 0, free: 0 }
  return live
}
const HATS: readonly Look[] = [{}, { hat: 'wizard' }, { hat: 'space', clothes: 'bee', accessory: 'wings' }]

test('an animation begins and ends with him just standing there, whatever its last step says, and is over in time', () =>
  withOwn({}, ACTS, () => {
    for (const outfit of HATS) {
      const stands = JSON.stringify(frame('idle', 0, 0, undefined, undefined, 0, undefined, false, { outfit }))
      for (const [which, { id, lasts }] of IDLES.entries()) {
        if (!isOwn(id)) continue
        expect(lasts <= LASTS.waiting).toBe(true)
        for (const t of [0, lasts]) expect(JSON.stringify(frame('idle', 0, 0, undefined, undefined, 0, { which, t }, false, { outfit }))).toBe(stands)
        for (let t = 0; t <= lasts; t += 1 / 3) for (const into of [1, 0.5]) for (const [x, y, w, h] of frame('idle', 0, 0, undefined, undefined, 0, { which, t, into }, false, { outfit })) if (x < 0 || y < 0 || x + w > WIDTH || y + h > HEIGHT) throw new Error(`${id} ${t}`)
      }
      for (const [cheer, { id, lasts }] of CHEER.turns.entries()) {
        if (!isOwn(id)) continue
        expect(lasts <= LASTS.finished).toBe(true)
        const at = (t: number, which: number): string => JSON.stringify(frame('done', t, 0, undefined, undefined, 0, undefined, false, { outfit, cheer: which }))
        for (const t of [0, lasts, 40]) expect(at(t, cheer)).toBe(at(t, -1))
      }
    }
  }))

/** How much further something is from one picture to the next than it could have moved, by its color, in his pixels. */
const jumpOf = (before: readonly Part[], after: readonly Part[]): number => {
  const boxOf = (parts: readonly Part[], ink: string): number[] => {
    const its = parts.filter(([, , , , color]) => color === ink)
    return its.length === 0 ? [] : [Math.min(...its.map(([x]) => x)), Math.min(...its.map(([, y]) => y))]
  }
  const inks = new Set([...before, ...after].map(([, , , , color]) => color))
  return Math.max(0, ...[...inks].map(ink => {
    const [one, other] = [boxOf(before, ink), boxOf(after, ink)]
    return one.length === 0 || other.length === 0 ? 0 : Math.max(...one.map((at, i) => Math.abs(at - (other[i] ?? 0))))
  }))
}
/** How high what there is to see of each thing is, for those that are there. */
const thingsIn = (parts: readonly Part[]): ReadonlyMap<string, number> =>
  new Map(
    Object.values(MINE).flatMap(ink => {
      const its = parts.filter(([, , , , color]) => color === ink)
      return its.length === 0 ? [] : [[ink, Math.max(...its.map(([, y, , h]) => y + h)) - Math.min(...its.map(([, y]) => y))] as const]
    }),
  )
test('called away in the middle he goes back without a jump, and every thing the way it came', () =>
  withOwn({}, ACTS, () => {
    for (const id of ['own:juggles', 'own:everything'])
      for (const him of HATS)
        for (let cut = 6; cut < 120; cut += 9) {
          const live = doingOne(id, him)
          let last: Part[] | undefined
          for (let i = 0; i < cut + 20; i++) {
            if (i === cut) hear(live, doing('ponder'))
            if (i % 3 === 0) tick(live, false)
            move(live, 0, false)
            const parts = draw(live)
            if (last !== undefined && i > cut && live.idle !== undefined && jumpOf(last, parts) > 12) throw new Error(`${id} cut at ${cut}: ${jumpOf(last, parts)} at ${i}`)
            // And none is gone while there is still more of it to see than an edge.
            const now = thingsIn(parts)
            if (last !== undefined && i > cut) for (const [ink, high] of thingsIn(last)) if (!now.has(ink) && high > 2) throw new Error(`${id} cut at ${cut}: ${ink} is gone at ${i}, and there were ${high} rows of it`)
            last = parts
          }
          expect([live.idle, live.scene]).toEqual([undefined, 'ponder'])
        }
  }))

test('one takes its turn with the others, and keeps its place in the list for as long as he may be in the middle of it', () =>
  withOwn({}, ACTS, () => {
    expect(tickedOf(IDLE, {}).filter(({ id }) => isOwn(id))).toHaveLength(2)
    const places = Object.fromEntries(IDLES.map(({ id }, i) => [id, i]))
    teach({ 'own:new': ACTS['own:juggles'] as Act, 'own:everything': ACTS['own:everything'] as Act }, true)
    expect([IDLES[places['own:juggles'] ?? -1]?.isGone, IDLES[places['own:everything'] ?? -1]?.id, IDLES.at(-1)?.id]).toEqual([true, 'own:everything', 'own:new'])
    expect(tickedOf(IDLE, {}).map(({ id }) => id)).not.toContain('own:juggles')
    for (let i = 0; i < 200; i++) if (pickPlace(IDLE, {}) === places['own:juggles']) throw new Error('it is gone')
    teach({}, true)
    teach({})
    expect(IDLES).toHaveLength(27)
  }))

test('Claude is told how it looks, in letters and in a picture, and what could be better', () =>
  withOwn(THINGS, ACTS, () => {
    const letters = lettersOf({ hat: 'own:hat' }, {})
    expect(new Set(letters.map(row => row.length)).size).toBe(1)
    expect([letters[0]?.includes('rrrr'), letters.some(row => row.includes('ii'))]).toEqual([true, true])
    for (const sheet of [png(viewsOf({ hat: 'own:hood', clothes: 'own:suit' })), png(momentsOf('waiting', IDLES.length - 1)), png(momentsOf('finished', CHEER.turns.length - 1))]) expect([sheet.startsWith('iVBORw0KGgo'), sheet.length < 40_000]).toEqual([true, true])
    expect(hintsFor(costume({ clothes: { up: 10, picture: Array<string>(16).fill('k'.repeat(24)) } })).join()).toContain('so is what is on both sides of them')
    expect(hintsFor(costume({ hat: HOOD }))).toEqual([])
    expect(hintsForAct(act({ things: { far: { picture: ['rr'] } }, steps: [{ takes: 9, move: { far: [-20, 0] } }, { takes: 1, move: { far: [40, 0] } }] })).join()).toContain('looks like a jump')
  }))

// ---- In a session ----

const beside = { plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} }, surface: 'desktop' } as const
const wardrobe = { plugin: 'busy-clawd-games', component: 'Pane', requestId: 'wardrobe', props: { title: 'Clawd’s wardrobe', isFocused: true, bodyColumns: 67, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }, surface: 'desktop' } as const
type Files = Map<string, { text: string; at: number }>
const FOLDER = '/home/me/.claude/busy-clawd'
/** A path as it is written here. On Windows the engine makes `C:\home` of `/home` before it asks for it. */
const asHere = (path: string): string => (/^[a-z]:\\home\\/i.test(path) ? path.slice(2).replaceAll('\\', '/') : path)
/** What is right in a folder: files, and folders with something in them. */
const listed = (files: Files, folder: string) => {
  const inside = [...files].filter(([path]) => path.startsWith(`${folder}/`)).map(([path, its]) => ({ rest: path.slice(folder.length + 1).split('/'), ...its }))
  const folders = [...new Set(inside.flatMap(({ rest: [name = '', ...more] }) => (more.length > 0 ? [name] : [])))]

  return [
    ...folders.map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })),
    ...inside.flatMap(({ rest: [name = '', ...more], text, at }) => (more.length > 0 ? [] : [{ name, kind: 'file' as const, size: text.length, mtimeMs: at, isLink: false }])),
  ]
}
/** Stands in for Claude Code, with these files, and keeps count of what is done to them. */
const engine = (on: On, files: Files, kept = new Map<string, unknown>()): { clock: ReturnType<typeof mock.clock>; read: string[]; kept: Map<string, unknown> } => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const read: string[] = []
  mock.env(on, { HOME: '/home/me' })
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })
  on('fs.exists', (_, e) => ({ value: listed(files, asHere(e.path)).length > 0 }))
  on('fs.list', (_, e) => {
    const its = listed(files, asHere(e.path))
    if (its.length === 0) throw new Error(`fs.list ${e.path} failed: ENOENT`)
    return { value: its }
  })
  on('fs.read', (_, e) => {
    read.push(asHere(e.path))
    return { value: files.get(asHere(e.path))?.text ?? '' }
  })

  return { clock, read, kept }
}
const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const file = (what: object, at = 1): { text: string; at: number } => ({ text: JSON.stringify(what), at })
const worn = (him: Look): Everyone => ({ ...NOBODY, him })

test('whoever made nothing themselves has nothing more to do with it: he is told what he always was', async ($, on) => {
  const { clock, read } = engine(on, new Map())
  await start($)
  const ui = await $.ui.mount(beside)
  await clock.advance(100)
  const props = (await ui.find({ type: 'Client' }))?.props.props as Record<string, unknown>
  expect([Object.hasOwn(props, 'own'), Object.hasOwn(props, 'parcel'), read]).toEqual([false, false, []])
  await ui.unmount()
})

test('a file in the folder is in the wardrobe, in a pack of its own, and a broken one is left out with a sentence, and the others are there', async ($, on) => {
  const files: Files = new Map([
    [`${FOLDER}/costumes/bee keeper.json`, file({ name: 'Beekeeper', hat: HAT, clothes: SUIT })],
    [`${FOLDER}/costumes/robot.json`, file({ name: 'Robot', hat: { picture: ['rr', 'r'] } })],
    [`${FOLDER}/costumes/notes.txt`, { text: 'not this one', at: 1 }],
    [`${FOLDER}/animations/nod.json`, file({ name: 'Nods', when: 'waiting', steps: [{ takes: 5, dip: 2 }] })],
  ])
  const { clock, read } = engine(on, files)
  await start($)
  await clock.advance(100)
  const ui = await $.ui.mount(wardrobe)
  const says = async (): Promise<string> => JSON.stringify([await ui.findAll({ type: 'Button' }), await ui.findAll({ type: 'Text' })])
  await ui.press({ key: 'tab-hat' })
  const his = await says()
  expect([his.includes('Beekeeper'), his.includes('robot.json is left out: hat: row 2 has 1 letters, and the other 2'), his.includes(`Your collections are in ${FOLDER}/costumes`), his.includes('Top hat')]).toEqual([false, true, true, true])
  await ui.press({ key: 'pack-own:' })
  const hats = await says()
  expect([hats.includes('Beekeeper'), hats.includes(`Yours are in ${FOLDER}/costumes`), hats.includes('Wizard')]).toEqual([true, true, false])
  await ui.press({ key: 'hat-own:bee keeper' })
  await ui.press({ key: 'side-animations' })
  await ui.press({ key: 'kind-idle' })
  const acts = await says()
  expect([acts.includes('Nods (yours)'), acts.includes('28 of 28'), acts.includes('robot.json')]).toEqual([true, true, false])
  expect(read.sort()).toEqual([`${FOLDER}/animations/nod.json`, `${FOLDER}/costumes/bee keeper.json`, `${FOLDER}/costumes/robot.json`])
  // Looked at again, nothing that hasn't changed is read again.
  await $.turn.start({ text: 'x', turnId: 't1' } as never).catch(() => undefined)
  await clock.advance(100)
  expect(read).toHaveLength(3)
  await ui.unmount()
})

test('a team in a file is a card under Teams, and it can be put on and is what a favourite of it is called', async ($, on) => {
  const files: Files = new Map([
    [`${FOLDER}/costumes/bee.json`, file({ name: 'Bee', hat: HAT, clothes: SUIT })],
    [`${FOLDER}/costumes/hive.json`, file({ name: 'The hive', team: { him: 'bee', minis: ['bee', 'wasp'] } })],
  ])
  const { clock, kept } = engine(on, files)
  await start($)
  await clock.advance(100)
  const ui = await $.ui.mount(wardrobe)
  const says = async (): Promise<string> => JSON.stringify([await ui.findAll({ type: 'Button' }), await ui.findAll({ type: 'Text' })])
  await ui.press({ key: 'tab-crews' })
  await ui.press({ key: 'pack-own:' })
  const teams = await says()
  expect([teams.includes('The hive'), teams.includes('hive.json: there is no costume “wasp”, so mini 2 has nothing on'), teams.includes(CREWS.pirates?.name ?? '')]).toEqual([true, true, false])
  await ui.press({ key: 'crew-own:hive' })
  await clock.advance(100)
  const bee: Look = { hat: 'own:bee', clothes: 'own:bee' }
  expect(kept.get('outfit')).toEqual({ him: bee, minis: [bee, {}, bee, {}, bee] })
  await ui.press({ key: 'star' })
  await ui.press({ key: 'tab-favourites' })
  expect((await says()).includes('The hive (yours)')).toBe(true)
  await ui.unmount()
})

const TWO_PACKS = (): Files =>
  new Map([
    [`${FOLDER}/costumes/Space Things/robot.json`, file({ name: 'Robot', hat: HAT, clothes: SUIT })],
    [`${FOLDER}/costumes/Space Things/alien.json`, file({ name: 'Alien', hat: HAT })],
    [`${FOLDER}/costumes/Space Things/fleet.json`, file({ name: 'The fleet', team: { him: 'robot', minis: ['alien', 'robot', { hat: 'alien', clothes: 'Dungarees' }] } })],
    [`${FOLDER}/costumes/garden/robot.json`, file({ name: 'Mower', accessory: HELD })],
    [`${FOLDER}/costumes/garden/weed.json`, file({ name: 'Weed', hat: { picture: ['gg', 'g'] } })],
    [`${FOLDER}/costumes/no.good/bee.json`, file({ name: 'Bee', hat: HAT })],
    [`${FOLDER}/costumes/empty/notes.txt`, { text: 'nothing to wear', at: 1 }],
  ])
test('a folder among the costumes is a pack by the name of the folder, and only what is in that one is shown', async ($, on) => {
  const files = TWO_PACKS()
  const { clock, kept } = engine(on, files)
  await start($)
  await clock.advance(100)
  for (const surface of ['desktop', 'vscode'] as const) {
    kept.clear()
    const ui = await $.ui.mount({ ...wardrobe, surface } as typeof wardrobe)
    const names = async (kind: string): Promise<string[]> => (await ui.findAll({ type: 'Button' })).filter(({ key }) => key?.startsWith(`${kind}-`)).map(({ props }) => String(props.label).replace(/, (showing|on now)$| \(on\)$/, ''))
    const says = async (): Promise<string> => JSON.stringify(await ui.findAll({ type: 'Text' }))
    const press = async (...keys: string[]): Promise<void> => {
      for (const key of keys) await ui.press({ key })
    }
    await press('tab-crews', 'pack-basic')
    expect([surface, await names('pack')]).toEqual([surface, ['Basic', 'Extra', 'Space Things', 'garden']])
    expect((await names('crew')).includes('The fleet')).toBe(false)
    const teams = await names('crew')
    await press('pack-own:space things')
    expect([await names('crew'), (await says()).includes(`This collection is in ${FOLDER}/costumes/Space Things`)]).toEqual([['The fleet'], true])
    // Whatever is wrong is said on every one of them, with the pack it is in.
    expect([(await says()).includes('garden/weed.json is left out: hat: row 2'), (await says()).includes('no.good is left out: its name may only have')]).toEqual([true, true])
    await press('crew-own:space things/fleet')
    const [robot, alien]: [Look, Look] = [{ hat: 'own:space things/robot', clothes: 'own:space things/robot' }, { hat: 'own:space things/alien' }]
    const third: Look = { ...alien, clothes: 'dungarees' }
    expect(kept.get('outfit')).toEqual({ him: robot, minis: [alien, robot, third, alien, robot] })
    // The pack stays, whatever else is looked at. Everyone in its teams is there as a set too, and nobody twice.
    await press('who-2')
    expect([await names('set'), await names('pack')]).toEqual([['Robot', 'The fleet 1', 'The fleet 2'], ['Basic', 'Extra', 'Space Things', 'garden']])
    await press('tab-hat')
    expect(await names('hat')).toEqual(['Alien', 'Robot'])
    await press('pack-own:garden')
    expect([await names('hat'), (await says()).includes('There are no hats in this collection.')]).toEqual([[], true])
    await press('tab-accessory')
    expect(await names('accessory')).toEqual(['Mower'])
    // Among others it says which pack it is from.
    await press('star', 'tab-favourites')
    expect([await names('saved'), await names('pack')]).toEqual([['The fleet (Space Things)'], []])
    await press('star', 'tab-crews', 'pack-basic')
    expect(await names('crew')).toEqual(teams)
    await ui.unmount()
  }
  // A pack that is gone, while it is the one that is showing.
  const ui = await $.ui.mount(wardrobe)
  await ui.press({ key: 'pack-own:garden' })
  for (const path of [...files.keys()]) if (!path.includes('Space')) files.delete(path)
  await $.turn.start({ text: 'x', turnId: 't1' } as never).catch(() => undefined)
  await clock.advance(100)
  const packs = (await ui.findAll({ type: 'Button' })).filter(({ key }) => key?.startsWith('pack-')).map(({ props }) => props.label)
  expect(packs).toEqual(['Basic, showing', 'Extra', 'Space Things'])
  await ui.unmount()
})

test('there are only so many packs, and one that Claude writes into is told of what is in it', async () => {
  const MINE = 'C:\\Users\\me\\settings\\busy-clawd'
  const files: Files = new Map(Array.from({ length: 33 }, (_, i) => [`${MINE}/costumes/p${String(i).padStart(2, '0')}/one.json`, file({ name: `One ${i}`, hat: HAT })] as const))
  const { $ } = folderOnly(files)
  const written: string[] = []
  Object.assign($.fs, { write: async (path: string) => void written.push(path) })
  await lookAtOwn($)
  expect([Object.keys(ownHere().costumes).length, ownHere().packs.length, ownHere().broken]).toEqual([30, 30, [{ kind: 'costumes', file: '33 collections', says: 'only the first 30 by name are looked at' }]])
  type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => Promise<{ context?: string[] }>
  const hooks = new Map<string, { which: { file_path?: RegExp }; hook: Hook }>()
  hearOwn(((event: string, which: object, hook: Hook) => void hooks.set(event, { which, hook })) as unknown as On)
  const { which, hook } = hooks.get('tool.call') ?? {}
  const writes = async (path: string, what: object): Promise<string | undefined> => {
    const at = `${MINE}\\${path.replaceAll('/', '\\')}`
    if (which?.file_path?.test(at) !== true) return 'nobody looks'
    files.set(`${MINE}/${path}`, file(what, 2))
    return (await hook?.($, { file_path: at }, () => ({})))?.context?.join('\n')
  }
  for (const path of [...files.keys()].slice(4)) files.delete(path)
  expect(await writes('costumes/p01/two.json', { name: 'Two', hat: HAT })).toContain('busy-clawd has it, and nothing is wrong with it.')
  expect(written).toEqual([`${MINE}\\pictures\\desktop\\p01\\two.png`])
  expect(await writes('costumes/p01/gang.json', { name: 'Gang', team: { him: 'two', minis: ['one', 'nobody'] } })).toContain('there is no costume “nobody”, so mini 2 has nothing on')
  expect(await writes('costumes/p02/bad.json', { name: 'Bad' })).toContain('busy-clawd can’t use this file yet.')
  expect(await writes('costumes/bad.pack/fine.json', { name: 'Fine', hat: HAT })).toContain('its name may only have letters')
  expect(await writes('costumes/three.json', { name: 'Three', hat: HAT })).toContain('nothing is wrong with it')
  expect(written.at(-1)).toBe(`${MINE}\\pictures\\desktop\\three.png`)
  expect([await writes('costumes/a/b/deep.json', {}), await writes('animations/a/deep.json', {})]).toEqual(['nobody looks', undefined])
  files.clear()
  await lookAtOwn($)
})

test('his drawing has on what somebody made themselves, though it was only told a stamp', async ($, on) => {
  const files: Files = new Map([
    [`${FOLDER}/costumes/one.json`, file({ name: 'One', hat: HAT })],
    [`${FOLDER}/costumes/other.json`, file({ name: 'Other', hat: HAT })],
  ])
  const { clock } = engine(on, files, new Map<string, unknown>([['outfit', worn({ hat: 'own:one', clothes: 'own:not-here' })]]))
  await start($)
  const ui = await $.ui.mount(beside)
  for (let i = 0; i < 90; i++) await ui.advance(33)
  const props = (await ui.find({ type: 'Client' }))?.props.props as Record<string, unknown>
  expect([typeof props.own, Object.hasOwn(props, 'parcel'), props.everyone]).toEqual(['string', false, worn({ hat: 'own:one' })])
  const boxes = await ui.findAll({ type: 'Box', in: 'clawd-0' })
  expect(boxes.some(({ props: { backgroundColor } }) => backgroundColor === '#c8323c')).toBe(true)
  await clock.advance(10)
  await ui.unmount()
})

/** As little of the engine as it takes to look into a folder. */
const folderOnly = (files: Files): { $: EngineInterface; is: { broken: boolean }; looks: () => number } => {
  const held = new Map<string, unknown>()
  const is = { broken: false }
  let many = 0
  const $ = {
    env: { get: async (name: string) => (name === 'CLAUDE_CONFIG_DIR' ? 'C:/Users/me/settings' : undefined) },
    clock: { after: () => ({ cancel: () => undefined }) },
    store: { get: async () => undefined },
    state: {
      get: async ({ key }: { key: string }) => ({ value: held.get(key), version: held.has(key) ? 1 : 0 }),
      set: async ({ key }: { key: string }, value: unknown) => (held.set(key, value), { isSet: true, version: 1 }),
    },
    fs: {
      list: async (path: string) => {
        many += 1
        if (is.broken) throw new Error('fs.list failed: EACCES')
        const its = listed(files, path)
        if (its.length === 0) throw new Error(`fs.list ${path} failed: ENOENT`)
        return its
      },
      exists: async (path: string) => listed(files, path).length > 0,
      read: async (path: string) => files.get(path)?.text ?? '',
    },
  } as unknown as EngineInterface

  return { $, is, looks: () => many }
}
test('only what is worn or ticked is handed over, a folder that can not be read changes nothing, and one that is gone is back with its file', async () => {
  const MINE = 'C:\\Users\\me\\settings\\busy-clawd'
  const files: Files = new Map([
    [`${MINE}/costumes/one.json`, file({ name: 'One', hat: HAT })],
    [`${MINE}/costumes/other.json`, file({ name: 'Other', hat: HAT })],
    [`${MINE}/animations/nod.json`, file({ name: 'Nods', when: 'waiting', steps: [{ takes: 5, dip: 2 }] })],
  ])
  const { $, is, looks } = folderOnly(files)
  const him = worn({ hat: 'own:one', clothes: 'own:not-here' })
  expect(await ownFolder($)).toBe(MINE)
  await lookAtOwn($)
  const { own: stamp, everyone } = await ownFor($, him, { 'idle/*': false, 'idle/around': true })
  expect([typeof stamp, everyone]).toEqual(['string', worn({ hat: 'own:one' })])
  expect(handOver({ own: stamp })).toEqual({ own: stamp, parcel: { costumes: { 'own:one': costume({ name: 'One', hat: HAT }) }, acts: {} } } as never)
  expect([handOver({ look: true }), handOver('x'), handOver(null)]).toEqual([undefined, undefined, undefined])
  const ticked = await ownFor($, him, {})
  expect([ticked.own === stamp, Object.keys(handOver({ own: '' })?.parcel?.acts ?? {})]).toEqual([false, ['own:nod']])
  is.broken = true
  await lookAtOwn($).catch(() => undefined)
  expect((await ownFor($, him, {})).own).toBe(ticked.own)
  is.broken = false
  const [path = '', one] = [...files][0] ?? []
  files.delete(path)
  await lookAtOwn($)
  expect((await ownFor($, him, {})).everyone).toEqual(NOBODY)
  if (one !== undefined) files.set(path, one)
  await lookAtOwn($)
  expect(await ownFor($, him, {})).toEqual({ everyone: worn({ hat: 'own:one' }), own: ticked.own })
  files.clear()
  await lookAtOwn($)
  expect(await ownFor($, NOBODY, {})).toEqual({ everyone: NOBODY })
  expect(ownHere().broken).toEqual([])
  // Without a folder nothing is looked for in it.
  const before = looks()
  await lookAtOwn($)
  expect(looks()).toBe(before)
})

// ---- For the app and for a terminal ----

const cliHat = (hat: object, more: object = {}): { is: Costume | Team } | { wrong: string } => wearableFrom(JSON.stringify({ name: 'It', hat, ...more }), 'cli')
const WIZARD = { picture: ['........vv......', '......vvvv......', '....yyyyyyyy....', 'vvvvvvvvvvvvvvvv'] }
const LITTLE = { picture: ['..vv..', '..yy..', 'vvvvvv'] }
test('a hat for a terminal is spelled in its dots, for him and for a mini, and fits its characters', () => {
  const hat = got(cliHat(WIZARD, { mini: LITTLE })) as Costume
  expect([hat.cap, hat.hat, hintsForCli(hat)]).toEqual([{ his: WIZARD.picture, mini: LITTLE.picture }, undefined, []])
  const of = (picture: string[], mini: object = LITTLE): string => hintsForCli(got(cliHat({ picture }, { mini })) as Costume).join()
  for (const picture of [['.......rrrrrr.', '.......WWWWWWW'], ['..oo.oo.oo..', '..oooooooo..'], ['....kkkkkkkk....', '....rrrrrrrr....', 'kkkkkkkkkkkkkkkk']]) expect(of(picture)).toBe('')
  const crowded = of(['rgrgrgrgrgrg'])
  expect([crowded.includes('Too many colors'), crowded.includes('row 1, letters 1 and 2')]).toEqual([true, true])
  expect(of(['rr'], { picture: ['rgrgrg'] })).toContain('On a mini: Too many colors')
  // It may be only for him.
  expect(hintsForCli(got(cliHat(WIZARD)) as Costume).join()).toContain('Only Clawd can wear it')
})
test('it says what is wrong with one, and what goes into the other folder', () => {
  expect(wrongIn(cliHat({ picture: ['rrr'] }))).toContain('has to be an even number')
  expect(wrongIn(cliHat({ picture: Array<string>(5).fill('rr') }))).toContain('has 5 rows, and 4 is the most')
  expect(wrongIn(cliHat({ picture: ['r'.repeat(18)] }))).toContain('is 18 wide')
  expect(wrongIn(cliHat(WIZARD, { mini: WIZARD }))).toContain('mini has 4 rows, and 3 is the most')
  expect(wrongIn(cliHat({ ...WIZARD, down: 1 }))).toContain('down')
  expect(wrongIn(cliHat({ picture: ['rr'] }, { clothes: SUIT }))).toContain('in a terminal there are only hats, and no clothes. For the app and VS Code this file goes into costumes-desktop')
  expect(wrongIn(cliHat({ picture: ['rr'] }, { accessory: HELD }))).toContain('no accessories')
  expect(wrongIn(wearableFrom('{ "name": "It" }', 'cli'))).toContain('it needs a hat')
  const kite = (picture: string[], surface: 'desktop' | 'cli') => actFrom(JSON.stringify({ name: 'It', when: 'waiting', things: { kite: { picture } }, steps: [{ takes: 9, move: { kite: [20, 4] } }] }), surface)
  expect([(got(kite(['rr'], 'cli')) as Act).things.kite?.picture, (got(kite(['rr'], 'desktop')) as Act).things.kite?.picture]).toEqual([['rrrr', 'rrrr', 'rrrr', 'rrrr'], ['rr']])
  expect(wrongIn(kite(['r'.repeat(22)], 'cli'))).toContain('is 22 wide')
})

/** Where the folder is for `folderOnly`. */
const THERE = 'C:\\Users\\me\\settings\\busy-clawd'
const NOD = { name: 'Nods', when: 'waiting', steps: [{ takes: 5, dip: 2 }] }
const FOUR = (at = FOLDER): Files =>
  new Map([
    [`${at}/costumes-desktop/Mine/wizard.json`, file({ name: 'Wizard', hat: HAT, clothes: SUIT })],
    [`${at}/costumes-cli/Mine/wizard.json`, file({ name: 'Wizard in a terminal', hat: WIZARD, mini: LITTLE })],
    [`${at}/costumes-desktop/bee.json`, file({ name: 'Bee', clothes: SUIT })],
    [`${at}/costumes-cli/cone.json`, file({ name: 'Cone', hat: { picture: ['....aaaa....', 'aaaaaaaaaaaa'] } })],
    // From before there was a folder for each.
    [`${at}/costumes/old.json`, file({ name: 'Old one', hat: HAT })],
    [`${at}/costumes/Mine/older.json`, file({ name: 'Older one', hat: HAT })],
    [`${at}/animations-desktop/nod.json`, file(NOD)],
    [`${at}/animations-cli/bow.json`, file({ ...NOD, name: 'Bows' })],
    [`${at}/animations/shrug.json`, file({ ...NOD, name: 'Shrugs' })],
  ])
const inTerminal = async (is: boolean, run: () => Promise<void>): Promise<void> => {
  try {
    terminal.isHere = is
    await run()
  } finally {
    terminal.isHere = false
    await lookAtOwn(folderOnly(new Map()).$)
  }
}
test('the app has what is in the folders for the app and in the two old ones, and a terminal only what is in its own', async () => {
  const { $ } = folderOnly(FOUR(THERE))
  await inTerminal(false, async () => {
    await lookAtOwn($)
    const { costumes, acts, packs, at, broken } = ownHere()
    expect([Object.keys(costumes).sort(), Object.keys(acts).sort(), broken]).toEqual([['own:bee', 'own:mine/older', 'own:mine/wizard', 'own:old'], ['own:nod', 'own:shrug'], []])
    // A pack that is in both is one.
    expect([packs.map(({ name }) => name).sort(), at]).toEqual([['Mine', 'Yours'], { costumes: `${THERE}\\costumes-desktop`, animations: `${THERE}\\animations-desktop` }])
  })
  await inTerminal(true, async () => {
    await lookAtOwn($)
    const { costumes, acts, broken } = ownHere()
    expect([Object.keys(costumes).sort(), Object.keys(acts), broken]).toEqual([['own:cone', 'own:mine/wizard'], ['own:bow'], []])
    // By the same name it is the same costume, as it is drawn there. What has no file there stays picked, and he goes without.
    const him: Look = { hat: 'own:mine/wizard', clothes: 'own:mine/wizard' }
    expect([costumes['own:mine/wizard']?.cap?.his.length, (await ownFor($, worn(him), {})).everyone.him, everyoneFrom(worn(him)).him]).toEqual([4, { hat: 'own:mine/wizard' }, him])
    // It hangs with the others there, and goes again with its file.
    expect([CAPS['own:mine/wizard']?.name, CAPS['own:cone']?.onMini]).toEqual(['Wizard in a terminal', undefined])
  })
})
test('whoever only has the old folders is told of those, and whoever has none of the new ones', async () => {
  const old = folderOnly(new Map([[`${THERE}/costumes/old.json`, file({ name: 'Old one', hat: HAT })]]))
  await inTerminal(false, async () => {
    await lookAtOwn(old.$)
    expect(ownHere().at).toEqual({ costumes: `${THERE}\\costumes`, animations: `${THERE}\\Yours\\animations-desktop` })
  })
  await inTerminal(true, async () => {
    await lookAtOwn(old.$)
    expect([Object.keys(ownHere().costumes), ownHere().at.costumes]).toEqual([[], `${THERE}\\Yours\\costumes-cli`])
  })
})
test('Claude may write for the other place as well, and all that is here stays as it was', async () => {
  const files = FOUR(THERE)
  const { $ } = folderOnly(files)
  const pictures: string[] = []
  Object.assign($.fs, { write: async (path: string) => void pictures.push(path.slice(THERE.length + 1)) })
  type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => Promise<{ context?: string[] }>
  const hooks = new Map<string, { which: { file_path?: RegExp }; hook: Hook }>()
  hearOwn(((event: string, which: object, hook: Hook) => void hooks.set(event, { which, hook })) as unknown as On)
  const { which, hook } = hooks.get('tool.call') ?? {}
  const write = async (name: string): Promise<string> => {
    const path = `${THERE}\\${name.replaceAll('/', '\\')}.json`
    return which?.file_path?.test(path) === true ? ((await hook?.($, { file_path: path }, () => ({})))?.context?.join('\n') ?? '') : 'nobody looks'
  }
  await inTerminal(false, async () => {
    const [here, there, act] = [await write('costumes-desktop/Mine/wizard'), await write('costumes-cli/Mine/wizard'), await write('animations-cli/bow')]
    expect([here.includes('nothing is wrong'), here.includes('It is for')]).toEqual([true, false])
    expect([there.includes('nothing is wrong'), there.includes('It is for a terminal, and this isn’t one'), there.includes('....yyyyyyyy....') || there.includes('yyyyyyyy'), act.includes('It is for a terminal')]).toEqual([true, true, true, true])
    expect(pictures).toEqual(['pictures\\desktop\\Mine\\wizard.png', 'pictures\\cli\\Mine\\wizard.png', 'pictures\\cli\\bow.png'])
    expect([WARDROBE.clothes['own:mine/wizard']?.name, Object.hasOwn(WARDROBE.hat, 'own:cone'), IDLES.some(({ id }) => id === 'own:nod'), IDLES.some(({ id }) => id === 'own:bow')]).toEqual(['Wizard', false, true, false])
    files.set(`${THERE}/costumes-cli/odd.json`, file({ name: 'Odd', hat: { picture: ['rrr'] } }))
    expect([await write('costumes-cli/odd'), await write('costumes-vscode/odd')]).toEqual(['busy-clawd can’t use this file yet. hat is 3 wide. That has to be an even number, or it isn’t in the middle of the head', ''])
    expect([await write('pictures/desktop/x'), await write('a/b/c/d')]).toEqual(['nobody looks', 'nobody looks'])
  })
})
test('Claude is told the folder for where it is', async () => {
  const { $ } = folderOnly(FOUR(THERE))
  type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => Promise<{ text: string }>
  const hooks = new Map<string, Hook>()
  hearOwn(((event: string, _: object, hook: Hook) => void hooks.set(event, hook)) as unknown as On)
  const told = async () => (await hooks.get('skill.prompt')?.($, {}, () => ({ text: 'In `{{folder}}/costumes-{{here}}/<name>.json`, as this is `{{here}}`. See `{{folder}}/costumes-desktop/Basic`.' })))?.text
  await inTerminal(false, async () => expect(await told()).toBe(`In \`${THERE}\\costumes-desktop\\<name>.json\`, as this is \`desktop\`. See \`${THERE}\\costumes-desktop\\Basic\`.`))
  await inTerminal(true, async () => expect(await told()).toBe(`In \`${THERE}\\costumes-cli\\<name>.json\`, as this is \`cli\`. See \`${THERE}\\costumes-desktop\\Basic\`.`))
})

/** Somebody's collections as they are since 3.4.0. */
const COLLECTIONS = (): Files =>
  new Map([
    [`${THERE}/Sam/costumes-desktop/cone.json`, file({ name: 'Cone', hat: HAT })],
    [`${THERE}/Sam/costumes-desktop/gang.json`, file({ name: 'Gang', team: { him: 'cone', minis: ['cone'] } })],
    [`${THERE}/Sam/animations-desktop/nod.json`, file(NOD)],
    [`${THERE}/Sam/animations-cli/bow.json`, file({ ...NOD, name: 'Bows' })],
    [`${THERE}/Yours/costumes-desktop/bee.json`, file({ name: 'Bee', clothes: SUIT })],
    [`${THERE}/Yours/animations-desktop/nod.json`, file({ ...NOD, name: 'Nods twice' })],
    [`${THERE}/Only moves/animations-desktop/shrug.json`, file({ ...NOD, name: 'Shrugs' })],
    // All in one heap, as somebody may send it.
    [`${THERE}/Heap/hat.json`, file({ name: 'Heap hat', hat: HAT })],
    [`${THERE}/Heap/wink.json`, file({ ...NOD, name: 'Winks' })],
    [`${THERE}/pictures/desktop/Sam/cone.json`, file({ name: 'No costume' })],
  ])
test('a folder is a collection with costumes and animations in it, and what is in Yours goes by its name alone', async () => {
  const files = COLLECTIONS()
  const { $ } = folderOnly(files)
  await inTerminal(false, async () => {
    await lookAtOwn($)
    const { costumes, teams, acts, packs, at, broken } = ownHere()
    expect([Object.keys(costumes).sort(), Object.keys(teams), Object.keys(acts).sort(), broken]).toEqual([['own:bee', 'own:heap/hat', 'own:sam/cone'], ['own:sam/gang'], ['own:heap/wink', 'own:nod', 'own:only moves/shrug', 'own:sam/nod'], []])
    expect([packs.map(({ name, at }) => [name, at]).sort(), at]).toEqual([
      [['Heap', `${THERE}\\Heap`], ['Sam', `${THERE}\\Sam`], ['Yours', `${THERE}\\Yours\\costumes-desktop`]],
      { costumes: `${THERE}\\Yours\\costumes-desktop`, animations: `${THERE}\\Yours\\animations-desktop` },
    ])
    expect(['own:nod', 'own:sam/nod', 'own:only moves/shrug'].map(packNameOf)).toEqual(['yours', 'Sam', 'Only moves'])
    // The same file in the folder from before is the same thing, and another one by that name is said to be one.
    const cone = files.get(`${THERE}/Sam/costumes-desktop/cone.json`)
    if (cone !== undefined) files.set(`${THERE}/costumes-desktop/sam/cone.json`, cone)
    await lookAtOwn($)
    expect([Object.keys(ownHere().costumes).length, ownHere().broken]).toEqual([3, []])
    files.set(`${THERE}/costumes-desktop/sam/cone.json`, file({ name: 'Another cone', hat: HAT }, 2))
    await lookAtOwn($)
    expect([ownHere().costumes['own:sam/cone']?.name, ownHere().broken.map(({ says }) => says)]).toEqual(['Cone', ['there is another one with the same name']])
  })
  await inTerminal(true, async () => {
    await lookAtOwn($)
    expect([Object.keys(ownHere().costumes), Object.keys(ownHere().acts)]).toEqual([[], ['own:sam/bow']])
  })
})
test('Claude is told about a file in a collection, whichever folder of it that is in', async () => {
  const { $ } = folderOnly(COLLECTIONS())
  const pictures: string[] = []
  Object.assign($.fs, { write: async (path: string) => void pictures.push(path.slice(THERE.length + 1)) })
  type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => Promise<{ context?: string[] }>
  let its: { which: { file_path?: RegExp }; hook: Hook } | undefined
  hearOwn(((event: string, which: object, hook: Hook) => void (event === 'tool.call' && (its = { which, hook }))) as unknown as On)
  const write = async (name: string): Promise<boolean> => {
    const path = `${THERE}\\${name.replaceAll('/', '\\')}.json`
    return its?.which.file_path?.test(path) === true && ((await its.hook($, { file_path: path }, () => ({}))).context ?? []).join().includes('nothing is wrong')
  }
  await inTerminal(false, async () => {
    for (const name of ['Sam/costumes-desktop/cone', 'Sam/animations-desktop/nod', 'Sam/animations-cli/bow', 'Yours/costumes-desktop/bee', 'Heap/hat', 'Heap/wink']) expect([name, await write(name)]).toEqual([name, true])
    expect(pictures).toEqual(['pictures\\desktop\\Sam\\cone.png', 'pictures\\desktop\\Sam\\nod.png', 'pictures\\cli\\Sam\\bow.png', 'pictures\\desktop\\bee.png', 'pictures\\desktop\\Heap\\hat.png', 'pictures\\desktop\\Heap\\wink.png'])
  })
})
