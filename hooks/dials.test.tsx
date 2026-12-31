import type { EngineInterface, On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { MockClock } from 'claude-code/testing'

import type { Act, Dials, Doing } from '../types'
import { dialsHere, setDial } from './dialled'
import { DIAL_IDS, DIALS, dialsFrom, setTo, withTurned } from './dials'
import type { DialId, Is } from './dials'
import { actOf, AT_FIRST, doingOf, hear as takeIn, waitsOf } from './mind'
import type { Given, Mind } from './mind'
import { begin, betweenOf, dropOf, hear, idleOf, isMoving, move, setDials, tick, timeOf } from './motion'
import type { Live } from './motion'
import type { News } from './news'
import { paced, test } from './patient'
import { deliver } from './post'
import { register } from './register'
import { frame } from './scenes'
import type { Part } from './scenes'
import { settingsNow } from './settings'

// How often he does things, how soon and for how long: the steps there are, what each does to him, and how it is kept. The rows
// in the window have a test of their own, in `timing.test.tsx`.

const of = (id: DialId): Is[] => DIALS[id].steps.map(([is]) => is)
const tenths = (is: Is): number => (typeof is === 'number' ? is * 10 : Infinity)

// ---- The steps ----

test('each has the steps it should, all of them told apart, and comes as one of them', () => {
  const ladders: { [id in DialId]: Is[] } = {
    size: [75, 100, 125, 150],
    idle: [20, 30, 40, 60, 90, 120, 180, 300, 600, 'never'],
    first: [4, 10, 20, 30, 'same'],
    silly: ['never', 20, 10, 6, 3, 2, 1],
    cheer: [0, 30, 60, 300],
    sleep: [60, 120, 180, 300, 600, 900, 1800, 3600, 'never'],
    pause: [5, 10, 30, 60, 120, 300],
    screen: [1.5, 3, 5],
  }
  expect(DIAL_IDS).toEqual(Object.keys(ladders) as DialId[])
  expect(DIAL_IDS.map(id => setTo(id, {}))).toEqual([100, 60, 4, 6, 0, 300, 30, 1.5])
  for (const id of DIAL_IDS) expect([id, of(id), new Set(DIALS[id].steps.map(([, says]) => says)).size, of(id).includes(DIALS[id].comes)]).toEqual([id, ladders[id], ladders[id].length, true])
})

test('whatever nonsense is kept, only what makes sense counts, and nothing is ever out of range', () => {
  for (const kept of [undefined, null, 0, 'never', true, [], [60], {}, { idle: null }, { idle: 'often' }, { idle: -1 }, { idle: 0 }, { idle: 1e9 }, { idle: NaN }, { idle: '20' }, { idle: [20] }, { idle: 'same' }, { pause: 'never' }, { first: 'never' }, { cheer: -30 }, { silly: 0 }, { screen: 0.1 }, { size: 74 }, { size: 1000 }, { nap: 20 }, { constructor: 20 }]) expect([kept, dialsFrom(kept)]).toEqual([kept, {}])
  expect(dialsFrom({ idle: 20, first: 'same', sleep: 'never', silly: 'x', cheer: 60, pause: 9999, screen: 5, more: 1 })).toEqual({ idle: 20, first: 'same', sleep: 'never', cheer: 60, screen: 5 })
  // One from a version with other steps is as good as the nearest there is.
  expect(dialsFrom({ idle: 45, sleep: 301, silly: 4, screen: 4.9 })).toEqual({ idle: 40, silly: 3, screen: 5 })
  // As it came is as if it had never been picked, so it follows if that changes.
  expect(dialsFrom({ idle: 60, first: 4, sleep: 300, silly: 6, cheer: 0, pause: 30, screen: 1.5 })).toEqual({})
})

test('turning one leaves the others as they are, also what only a newer version knows, and keeps no rubbish', () => {
  expect(withTurned(undefined, { idle: 20 })).toEqual({ idle: 20 })
  expect(withTurned('x', { idle: 20 })).toEqual({ idle: 20 })
  expect(withTurned({ idle: 45, sleep: 1e9, pause: 'x', nap: 7, dance: 'slowly', junk: { a: 1 }, long: 'x'.repeat(99) }, { cheer: 30 })).toEqual({ idle: 45, cheer: 30, nap: 7, dance: 'slowly' })
  expect(withTurned({ idle: 20, sleep: 60 }, { idle: 60 })).toEqual({ sleep: 60 })
  // Done twice it is as if done once.
  for (const turned of [{ idle: 90 }, { idle: 60 }] as const) {
    const once = withTurned({ idle: 20, first: 10 }, turned)
    expect(withTurned(once, turned)).toEqual(once)
  }
})

// ---- What each does to him ----

const at = (act: Act, more: Partial<Doing> = {}): Doing => ({ act, task: 'code', computer: 2, helpers: [], born: 0, ...more })
const him = (act: Act, dials: Dials = {}, more: Partial<Doing> = {}): Live => begin(at(act, more), undefined, undefined, undefined, undefined, undefined, dials)
/** Plays so many tenths of a second of him, and shows him after each frame, with how many tenths that makes. */
const play = (live: Live, lasts: number, see: (after: number) => unknown = () => undefined): void => {
  for (let i = 1; i <= lasts * 3; i++) {
    if (i % 3 === 0) tick(live)
    deliver(live, 0, false)
    move(live, 0, false)
    see(i / 3)
  }
}
/** The first moment that something is so, in tenths of a second. */
const until = (live: Live, isSo: () => boolean, most: number): number => {
  let found = Infinity
  for (let after = 0; after < most && found === Infinity; after += 1) play(live, 1, part => (found = found === Infinity && isSo() ? after + part : found))
  return found
}
const drawn = (live: Live): Part[] => frame(live.scene, timeOf(live), live.computer, live.shown, { helpers: live.helpers, room: 0 }, dropOf(live), idleOf(live), false, betweenOf(live))
const isAbout = (is: number, wanted: number, by = 3): boolean => is === wanted || Math.abs(is - wanted) <= by

test('idles come as often as was picked, counted from the end of one to the next, or never', () => {
  for (const idle of of('idle')) {
    const live = him('idle', { idle, sleep: 'never' })
    const gaps: number[] = []
    let last = Infinity
    let was = false
    const wait = tenths(idle)
    play(live, idle === 'never' ? 20_000 : wait * 2 + 400, after => {
      const is = live.idle !== undefined
      if (is && !was) gaps.push(after - last)
      if (!is && was) last = after
      was = is
    })
    if (idle === 'never') expect([idle, gaps]).toEqual([idle, []])
    else expect([idle, gaps.length >= 2, gaps.slice(1).every(gap => isAbout(gap, wait))]).toEqual([idle, true, true])
  }
})

test('the first idle after an answer comes as soon as was picked, celebrated or not, and with no idles there is no first one either', () => {
  const first = (dials: Dials, how: Act): number => {
    const live = him('reply', { sleep: 'never', ...dials })
    play(live, 40)
    hear(live, at(how))
    return until(live, () => live.idle !== undefined, 12_000)
  }
  for (const how of ['done', 'idle'] as const) {
    for (const is of of('first')) expect([how, is, isAbout(first({ first: is, idle: 90 }, how), is === 'same' ? 900 : tenths(is), 10)]).toEqual([how, is, true])
    expect([first({ idle: 'never' }, how), first({ idle: 'never', first: 'same' }, how)]).toEqual([Infinity, Infinity])
  }
})

test('he falls asleep after as long as was picked, also over his cocoa while he is out of usage, or never', () => {
  for (const sleep of of('sleep')) {
    const [most, after] = [sleep === 'never' ? 80_000 : tenths(sleep) + 100, tenths(sleep)]
    const [idle, out] = [him('idle', { sleep, idle: 'never' }), him('spent', { sleep }, { spent: { how: 'nightcap', isAtDesk: false, from: 0 } })]
    for (const live of [idle, out]) {
      const at = until(live, () => live.scene === 'sleep', most)
      expect([sleep, live.scene, isAbout(at, after, 10)]).toEqual([sleep, sleep !== 'never' ? 'sleep' : live === idle ? 'idle' : 'spent', true])
    }
  }
})

test('after he was stopped he stays at his desk for as long as was picked, and a message in that time finds him at the same one', () => {
  for (const pause of of('pause')) {
    const live = him('code', { pause })
    play(live, 40)
    hear(live, at('pause'))
    expect([pause, isAbout(until(live, () => dropOf(live) !== 0, 4000), tenths(pause), 5)]).toEqual([pause, true])
    // The mind goes by the same time.
    const given: Given = { chosen: {}, dials: dialsFrom({ pause }), random: () => 0.5 }
    const cut = after(given, ...BUSY, { is: 'writes', act: 'code' }, { is: 'ends', how: 'aborted' }, { is: 'endedAt', at: 100_000 })
    const next = (ms: number): number => from(cut, given, ASKED, { is: 'begins', at: 100_000 + ms }).computer
    expect([pause, next(Number(pause) * 1000 - 500) === cut.computer, next(Number(pause) * 1000 + 500) === cut.computer]).toEqual([pause, true, false])
  }
})

test('each piece of work stays up for as long as was picked, and then he goes straight to the latest, never further behind', () => {
  for (const screen of of('screen')) {
    const least = tenths(screen)
    for (const after of [1, 5, 9]) {
      const live = him('command', { screen })
      play(live, after)
      hear(live, at('reply'))
      expect([screen, after, isAbout(until(live, () => live.scene === 'reply', 100), least - after, 1)]).toEqual([screen, after, true])
    }
    // Something else every three tenths of a second, for a minute, with thoughts in between.
    const live = him('command', { screen })
    const all = ['reply', 'think', 'code', 'think', 'read', 'command', 'think', 'web'] as const
    let told: Doing = at('command')
    const pages: number[] = []
    let [page, since, scene]: [string | undefined, number, string] = [live.shown?.act, 0, live.scene]
    let resting = 0
    for (let i = 0; i < 200; i++) {
      const act = all[i % all.length] ?? 'think'
      told = at(act, { task: act === 'think' ? told.task : act })
      hear(live, told)
      play(live, 3, part => {
        const now = i * 3 + part
        if (live.scene !== scene) expect([screen, i, live.scene, live.shown?.act]).toEqual([screen, i, told.act, told.task ?? undefined])
        // While he waits for the next he works on, and only stops for the last half second of it.
        if (live.finishing !== undefined && live.scene !== 'think') resting += 1
        scene = live.scene
        if (live.shown?.act === page) return
        pages.push(now - since)
        ;[page, since] = [live.shown?.act, now]
      })
    }
    // As he comes, a thought is only up for a moment, and so may be what he thinks over.
    if (screen !== 1.5) expect([screen, pages.length > 60 / Number(screen) / 3, pages.every(lasts => lasts >= least - 1)]).toEqual([screen, true, true])
    expect([screen, resting / 1800 <= 5 / least]).toEqual([screen, true])
    // And once it is over he is up as soon as ever: nothing that was still to come holds him.
    const up = (dials: Dials, how: Act, hasNext: boolean): number => {
      const live = him('command', dials)
      play(live, 20)
      if (hasNext) hear(live, at('reply'))
      play(live, 1)
      hear(live, at(how))
      return until(live, () => live.scene === how, 100)
    }
    for (const how of ['done', 'pause', 'idle', 'compact', 'ponder'] as const) expect([screen, how, up({ screen }, how, true) <= up({}, how, false)]).toEqual([screen, how, true])
  }
})

test('after an answer that was too quick to celebrate he gets up from his desk just as soon, smiles, and does not hop', () => {
  const film = (more: Partial<Doing>): { up: number; tops: Set<number>; stands: number } => {
    const live = him('reply')
    play(live, 40)
    hear(live, at('done', more))
    const up = until(live, () => live.scene === 'done', 100)
    const tops = new Set<number>()
    const stands = until(live, () => (live.scene === 'done' && live.swap === undefined && tops.add(Math.min(...drawn(live).filter(([, , w]) => w === 24).map(([, y]) => y))), live.scene === 'idle'), 100)
    return { up, tops, stands }
  }
  const [hops, smiles] = [film({}), film({ isQuick: true })]
  expect([hops.tops.size > 5, smiles.tops.size, smiles.up, smiles.stands]).toEqual([true, 1, hops.up, hops.stands])
})

test('a silly thought that was to come does not, if they are never to', () => {
  const thinks = (dials: Dials): boolean => {
    const live = him('think', dials, { silly: 1 })
    return until(live, () => live.silly !== undefined, 300) < 300
  }
  expect([thinks({}), thinks({ silly: 1 }), thinks({ silly: 'never' })]).toEqual([true, true, false])
  // One he is in the middle of he finishes.
  const live = him('think', {}, { silly: 1 })
  until(live, () => live.silly !== undefined, 300)
  play(live, 10)
  setDials(live, { silly: 'never' })
  play(live, 10)
  expect(live.silly?.away).toBe(undefined)
  play(live, 400)
  expect(live.silly).toBe(undefined)
  play(live, 600)
  expect(live.silly).toBe(undefined)
})

// ---- Picked while he is at it ----

test('picked while he waits, it counts for the wait he is in, and he does not move because of it', () => {
  const after = (waited: number, ...picks: Dials[]): number => {
    const live = him('idle', { sleep: 'never' })
    // His first is over, and he waits for the next.
    until(live, () => live.idle !== undefined, 100)
    until(live, () => live.idle === undefined, 300)
    play(live, waited)
    for (const dials of picks) {
      Object.assign(live.lids, { shut: 0, next: 1e9 })
      const [before, scene] = [JSON.stringify(drawn(live)), live.scene]
      setDials(live, { sleep: 'never', ...dials })
      expect([JSON.stringify(drawn(live)) === before, live.scene, isMoving(live)]).toEqual([true, scene, false])
    }
    return waited + until(live, () => live.idle !== undefined, 13_000)
  }
  expect([after(300), after(300, { idle: 40 }), after(300, { idle: 90 }), after(300, { idle: 600 })].map((is, i) => isAbout(is, [600, 400, 900, 6000][i] ?? 0))).toEqual([true, true, true, true])
  // He has waited longer than that already, so he soon begins.
  expect(isAbout(after(300, { idle: 20 }), 300)).toBe(true)
  // Through all of them and back, it is as if nothing had been picked. So it is from never.
  expect([after(300, { idle: 90 }, { idle: 600 }, { idle: 'never' }, { idle: 600 }, {}), after(300, { idle: 'never' })].map((is, i) => isAbout(is, [600, Infinity][i] ?? 0))).toEqual([true, true])
  // What belongs to the first one leaves the others alone.
  expect(isAbout(after(300, { first: 10 }, { first: 'same' }), 600)).toBe(true)
  const first = him('idle')
  play(first, 20)
  setDials(first, { first: 10 })
  expect(isAbout(20 + until(first, () => first.idle !== undefined, 300), 100)).toBe(true)
})

test('nobody falls asleep or wakes up because something was picked, however long he has been up', () => {
  const live = him('idle', { idle: 'never' })
  play(live, 2400)
  setDials(live, { idle: 'never', sleep: 60 })
  // From here it is a minute, and passing by a shorter time does no harm either.
  expect(isAbout(until(live, () => live.scene === 'sleep', 1000), 600, 10)).toBe(true)
  setDials(live, { idle: 'never', sleep: 'never' })
  play(live, 300)
  expect([live.scene, live.wanted]).toEqual(['sleep', 'sleep'])
  const other = him('idle', { idle: 'never' })
  play(other, 1500)
  for (const sleep of [180, 120, 60, 120, 180, undefined]) setDials(other, { idle: 'never', ...(sleep !== undefined && { sleep }) })
  expect(until(other, () => other.scene === 'sleep', 5000) >= 1500).toBe(true)
  // An idle that is due while he has been up for long leaves that count alone.
  const up = him('idle', { sleep: 120 })
  play(up, 900)
  setDials(up, { sleep: 120, idle: 20 })
  expect(isAbout(900 + until(up, () => up.scene === 'sleep', 3000), 1200, 130)).toBe(true)
})

test('told the same with every drawing, he is just as he would be without it', () => {
  const film = (isTold: boolean): string[] => {
    const live = him('idle', { idle: 'never', sleep: 60 })
    const seen: string[] = []
    play(live, 800, () => {
      if (isTold) setDials(live, { idle: 'never', sleep: 60 })
      seen.push(`${live.scene} ${live.untilIdle} ${live.since}`)
    })
    return seen
  }
  expect(film(true)).toEqual(film(false))
})

// ---- Which answers he celebrates ----

const ASKED: News = { is: 'asked', by: 'person', over: [], isOngoing: false, isMeanwhile: false }
const NOTE: News = { ...ASKED, by: 'note', over: ['a'] }
const BUSY = [ASKED, { is: 'begins', at: undefined }, { is: 'asks' }] as const satisfies readonly News[]
const ENDS: News = { is: 'ends', how: 'answer' }
const from = (mind: Mind, given: Given, ...all: News[]): Mind => all.reduce((now, news) => takeIn(now, news, given), mind)
const after = (given: Given, ...all: News[]): Mind => from(AT_FIRST, given, ...all)
/** Lets so many seconds go by, in which he hears of whatever he waits for. */
const passes = (mind: Mind, given: Given, seconds: number): Mind => {
  let [now, left] = [mind, seconds * 1000]
  for (;;) {
    const next = waitsOf(now).find(some => 'it takes long' in some)?.['it takes long']
    if (next === undefined || next.ms > left) return now
    left -= next.ms
    now = from(now, given, next.then)
  }
}
/** Whether he celebrates now, or only smiles, or neither. */
const cheers = (mind: Mind): string => (actOf(mind) !== 'done' ? actOf(mind) : doingOf(mind).isQuick === true ? 'smiles' : 'hops')

test('only an answer that took as long as was picked is celebrated, and by default every one, with nothing to wait for', () => {
  for (const cheer of of('cheer')) {
    const given: Given = { chosen: {}, dials: dialsFrom({ cheer }), random: () => 0.5 }
    for (const seconds of [0, 29, 31, 59, 61, 299, 301, 4000]) expect([cheer, seconds, cheers(from(passes(after(given, ...BUSY), given, seconds), given, ENDS))]).toEqual([cheer, seconds, seconds >= Number(cheer) ? 'hops' : 'smiles'])
  }
  const plain: Given = { chosen: {}, random: () => 0.5 }
  const mind = after(plain, ...BUSY)
  expect([waitsOf(mind).flatMap(some => Object.keys(some)), mind.took, 'isQuick' in doingOf(from(mind, plain, ENDS))]).toEqual([[], undefined, false])
})

test('the time his agents are still at it belongs to the answer, and so does the next one if they report back in that', () => {
  const given: Given = { chosen: {}, dials: { cheer: 60 }, random: () => 0.5 }
  const began: News = { is: 'agentBegan', id: 'a' }
  const ended: News = { is: 'agentEnded', id: 'a', how: undefined }
  const waiting = from(passes(after(given, ...BUSY, began), given, 40), given, ENDS)
  expect(cheers(waiting)).toBe('team')
  // Forty seconds and then ten or thirty.
  expect(cheers(from(waiting, given, ended))).toBe('smiles')
  expect(cheers(from(passes(waiting, given, 30), given, ended))).toBe('hops')
  // Its report is answered as well, and that is still the same job.
  const reports = from(waiting, given, ended, NOTE, { is: 'begins', at: undefined }, { is: 'asks' })
  expect([cheers(from(reports, given, ENDS)), cheers(from(passes(reports, given, 30), given, ENDS))]).toEqual(['smiles', 'hops'])
  // A new message is a new job.
  const asked = from(passes(waiting, given, 400), given, ended, ...BUSY)
  expect([asked.took, cheers(from(asked, given, ENDS))]).toEqual([0, 'smiles'])
  // Something that nobody asked for isn't celebrated, whatever it took.
  const loop = from(from(passes(waiting, given, 30), given, { is: 'endedAt', at: 100_000 }, ended), given, { ...ASKED, by: 'schedule' }, { is: 'begins', at: undefined }, { is: 'asks' })
  expect(cheers(from(passes(loop, given, 400), given, ENDS))).toBe('pause')
})

test('where there is no telling how long it took, he celebrates it', () => {
  const [plain, given]: [Given, Given] = [{ chosen: {}, random: () => 0.5 }, { chosen: {}, dials: { cheer: 300 }, random: () => 0.5 }]
  // Picked in the middle of it.
  expect(cheers(from(after(plain, ...BUSY), given, ENDS))).toBe('hops')
  // Loaded afresh in the middle of it.
  const was = after(given, ...BUSY)
  expect(cheers(from(AT_FIRST, given, { is: 'reloaded', last: doingOf(was) }, { is: 'asks' }, ENDS))).toBe('hops')
  // And back to every answer it counts at once.
  expect(cheers(from(was, plain, ENDS))).toBe('hops')
  // Another step counts at once too, as he has counted on.
  expect([30, 60, 300].map(cheer => cheers(from(passes(was, given, 70), { ...given, dials: { cheer } }, ENDS)))).toEqual(['hops', 'hops', 'smiles'])
})

// ---- In Claude Code ----

const beside = { plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} }, surface: 'desktop' } as const
const engine = (on: On, kept = new Map<string, unknown>()): { kept: Map<string, unknown>; clock: MockClock; crew: () => Doing | undefined } => {
  const clock = mock.clock(on, { now: 1_000_000 })
  const told: Doing[] = []
  on('state.get', { key: 'crew' }, () => ({ value: { value: told.at(-1), version: told.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    told.push(e.value as Doing)
    return { value: { isSet: true, version: told.length } }
  })
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('store.get', (_, e) => ({ value: kept.get(e.key), ...(e.isVersioned === true && { version: 1 }) }) as never)
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } } as never
  })

  return { kept, clock, crew: () => told.at(-1) }
}

test('a quick answer is told apart from a long one by the clock, and the drawing is given what was picked', async ($, on) => {
  const { clock, crew } = engine(on, new Map<string, unknown>([['dials', { cheer: 30, pause: 7777, silly: 'never' }]]))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = paced(await $.ui.mount(beside))
  const props = async (): Promise<Record<string, unknown>> => (await ui.find({ type: 'Client' }))?.props.props as Record<string, unknown>
  expect((await props()).dials).toEqual({ cheer: 30, silly: 'never' })
  for (const [i, [ms, isQuick]] of ([[10_000, true], [45_000, undefined], [1000, true]] as const).entries()) {
    await $.turn.start({ text: 'hi', turnId: `t${i}` })
    await clock.advance(ms)
    await $.turn.complete({ turnId: `t${i}`, answer: 'x', durationMs: 1, isAborted: false, reason: 'answer' })
    await clock.advance(10)
    expect([ms, crew()?.act, crew()?.isQuick]).toEqual([ms, 'done', isQuick])
    await clock.advance(20_000)
  }
  await ui.unmount()
})

type Box = Readonly<Record<'left' | 'top' | 'width' | 'height', number>> & { backgroundColor?: string }
test('at another size all of him is just as much larger, a click finds him there, and as many minis come as there is room for', async ($, on) => {
  const { clock, kept } = engine(on, new Map<string, unknown>([['arrival', 2]]))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  // Once he is there he stays, whatever size he is.
  const first = await $.ui.mount(beside)
  await clock.advance(4000)
  await first.unmount()
  await $.turn.start({ text: 'hi', turnId: 't1' })
  for (const id of ['a', 'b', 'c', 'd', 'e']) await $.turn.start({ text: '', turnId: id, agentId: id })
  const seen = new Map<number, { boxes: Box[]; room: number; columns: number; rows: number }>()
  for (const size of [100, 75, 125, 150]) {
    kept.set('dials', { size })
    await $.turn.start({ text: '', turnId: 'x', agentId: 'a' })
    const ui = paced(await $.ui.mount(beside))
    await ui.post({ look: true })
    await ui.advance(3000)
    const all = async (): Promise<Box[]> => (await ui.findAll({ type: 'Box', in: 'clawd-0' })).map(({ props }) => props as Box).filter(({ backgroundColor }) => backgroundColor !== undefined)
    const boxes = await all()
    const { width, height, props } = ((await ui.find({ type: 'Client' }))?.props ?? {}) as { width: number; height: number; props: { room: number } }
    seen.set(size, { boxes, room: props.room, columns: width, rows: height })
    expect([size, boxes.every(({ left, top, width: w, height: h }) => left >= 0 && top >= 0 && left + w <= width + 0.01 && top + h <= height + 0.01)]).toEqual([size, true])
    // The middle of his front, which is 24 of his pixels wide.
    const of = (box: Box, w: number, h?: number): boolean => Math.abs(box.width - (w * 3 * size) / 1600) < 0.01 && (h === undefined || Math.abs(box.height - (h * size) / 1200) < 0.01)
    const body = boxes.findLast(box => box.backgroundColor === '#d97757' && of(box, 24)) ?? { left: 0, top: 0, width: 0, height: 0 }
    const fine = { x: body.left + body.width / 2, y: body.top + body.height / 2 }
    await ui.pointer({ type: 'down', button: 'left', x: Math.floor(fine.x), y: Math.floor(fine.y), fine })
    let isSmiling = false
    for (let i = 0; i < 30; i++) {
      await ui.advance(33)
      isSmiling ||= (await all()).filter(box => box.backgroundColor === '#1f1e1d' && of(box, 2, 2)).length >= 6
    }
    expect([size, isSmiling]).toEqual([size, true])
    await ui.unmount()
  }
  const usual = seen.get(100)
  for (const [size, { room, columns, rows }] of seen) {
    const by = size / 100
    expect([size, Math.abs(columns - ((96 + room * 38) * 3 * by) / 16) < 0.001, rows]).toEqual([size, true, 4 * by])
    expect([size, room <= (usual?.room ?? 0) || size < 100]).toEqual([size, true])
  }
  expect([...seen.values()].map(({ room }) => room)).toEqual([5, 5, 5, 5])
})
test('the larger he is, the fewer minis there is room for beside the words in the message box', async ($, on) => {
  const { kept } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const roomAt = async (size: number, floatColumns: number): Promise<number> => {
    kept.set('dials', { size })
    const ui = await $.ui.mount({ ...beside, props: { ...beside.props, floatColumns } })
    await ui.post({ look: true })
    await ui.advance(100)
    const { props } = ((await ui.find({ type: 'Client' }))?.props ?? {}) as { props: { room: number } }
    await ui.unmount()
    return props.room
  }
  const at = async (size: number): Promise<number[]> => {
    const all = []
    for (const columns of [77, 90, 100, 110, 150]) all.push(await roomAt(size, columns))
    return all
  }
  const [small, usual, large] = [await at(75), await at(100), await at(150)]
  expect(usual).toEqual([0, 1, 3, 4, 5])
  expect([small.every((n, i) => n >= (usual[i] ?? 0)), large.every((n, i) => n <= (usual[i] ?? 0)), large.some((n, i) => n < (usual[i] ?? 0))]).toEqual([true, true, true])
  // He never reaches as far as the words: they take 30 columns, and there are three at the other end.
  for (const [by, all] of [[0.75, small], [1, usual], [1.5, large]] as const) all.forEach((n, i) => expect([by, n === 0 || ((96 + n * 38) * 3 * by) / 16 <= ([77, 90, 100, 110, 150][i] ?? 0) - 24 - 3 - 30]).toEqual([by, true]))
})

// ---- Keeping it ----

/** What all sessions share, and how often each thing in it was written. */
class Store extends Map<string, unknown> {
  versions = new Map<string, number>()
  override set(key: string, value: unknown): this {
    this.versions.set(key, (this.versions.get(key) ?? 0) + 1)
    return super.set(key, value)
  }
}
type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => unknown
/** One session, with a store that others can write to in the meantime. */
const session = (store: Store) => {
  const hooks = new Map<string, Hook>()
  const held = new Map<string, { value: unknown; version: number }>()
  register(((event: string, ...rest: unknown[]) => void hooks.set(event, rest.at(-1) as Hook)) as unknown as On, {} as never)
  const is = { unread: false, unwritten: false }
  const meanwhile: (() => void)[] = []
  const $ = {
    state: {
      get: async ({ key }: { key: string }) => held.get(key) ?? { value: undefined, version: 0 },
      set: async ({ key }: { key: string }, value: unknown, { ifVersion }: { ifVersion?: number } = {}) => {
        const version = held.get(key)?.version ?? 0
        if (ifVersion !== undefined && ifVersion !== version) return { isSet: false, version }
        held.set(key, { value: JSON.parse(JSON.stringify(value)), version: version + 1 })
        return { isSet: true, version: version + 1 }
      },
    },
    clock: { now: async () => 1_000_000, after: () => ({ cancel: () => undefined }) },
    agent: { list: async () => [] },
    store: {
      get: async (key: string, { isVersioned }: { isVersioned?: true } = {}) => {
        if (is.unread) throw new Error('it could not be read')
        const [value, version] = [store.get(key), store.versions.get(key) ?? 0]
        if (isVersioned && key === 'dials') meanwhile.shift()?.()
        return isVersioned ? { value, version } : value
      },
      set: async (key: string, value: unknown, { ifVersion }: { ifVersion?: number } = {}) => {
        if (is.unwritten) throw new Error('its lock was never free')
        const version = store.versions.get(key) ?? 0
        if (ifVersion !== undefined && ifVersion !== version) return { isSet: false, version }
        store.set(key, JSON.parse(JSON.stringify(value)))
        return { isSet: true, version: version + 1 }
      },
    },
    ui: { resolve: () => ({ Box: 'Box', Client: 'Client' }) },
  } as unknown as EngineInterface
  const rest = async (): Promise<void> => {
    for (let i = 0; i < 300; i++) await Promise.resolve()
  }
  const call = async (event: string, e: object = {}): Promise<unknown> => {
    const done = await hooks.get(event)?.($, e, () => ({}))
    await rest()
    return done
  }

  return {
    is,
    held,
    meanwhile,
    start: () => call('session.start'),
    say: () => call('turn.start', { turnId: 't', text: '' }),
    /** As his drawing asks for it every two seconds. */
    look: () => call('ui.message', { data: { look: true } }),
    set: async (id: DialId, is: Is): Promise<void> => {
      await setDial($, id, is)
      await rest()
    },
    /** Presses it so many times, all at once, as fast as anyone can click. */
    press: async (id: DialId, which: 'less' | 'more', times = 1): Promise<void> => {
      const one = (await settingsNow($, 'desktop')).groups.flatMap(({ settings }) => settings).find(one => 'says' in one && one[which].key === `${which}-${id}`)
      await Promise.all(Array.from({ length: times }, () => one !== undefined && 'says' in one && one[which].press()))
      await rest()
    },
    back: async (): Promise<void> => {
      await (await settingsNow($, 'desktop')).back.press()
      await rest()
    },
    /** What his drawing is given. */
    given: async (): Promise<Dials | undefined> => {
      let props: { dials?: Dials } | undefined
      const find = (node: unknown): void => {
        if (Array.isArray(node)) return node.forEach(find)
        if (typeof node !== 'object' || node === null) return
        if ('module' in node && 'props' in node) props = node.props as object
        Object.values(node).forEach(find)
      }
      find(await call('ui.render', { surface: 'desktop', component: 'BesidePrompt', props: { floatColumns: 150, maxColumns: 12 } }))
      return props?.dials
    },
  }
}

// What he knows by himself is there for as long as this file runs, so these come one after the other.
test('whoever never picked anything has nothing kept, and his drawing is told nothing of it', async () => {
  const store = new Store()
  const here = session(store)
  await here.start()
  await here.say()
  await here.back()
  await here.press('first', 'less')
  expect([await here.given(), here.held.has('dials'), store.has('dials')]).toEqual([undefined, false, false])
})
test('each press is a step, several at once are as many, and at its end it stays where it is', async () => {
  const store = new Store()
  const here = session(store)
  await here.start()
  await here.press('idle', 'more')
  expect([store.get('dials'), await here.given(), dialsHere()]).toEqual([{ idle: 90 }, { idle: 90 }, { idle: 90 }])
  await here.press('idle', 'more', 3)
  expect(store.get('dials')).toEqual({ idle: 300 })
  await here.press('idle', 'more', 5)
  expect(store.get('dials')).toEqual({ idle: 'never' })
  await here.press('idle', 'less', 6)
  // Back where it came from there is nothing left of it.
  expect([store.get('dials'), await here.given()]).toEqual([{}, undefined])
  await here.press('screen', 'more', 3)
  await here.press('sleep', 'less')
  expect(store.get('dials')).toEqual({ sleep: 180, screen: 5 })
  await here.back()
  expect([store.get('dials'), await here.given()]).toEqual([{}, undefined])
})
test('two sessions that turn different ones at once lose neither, and what a newer version has stays', async () => {
  const store = new Store()
  store.set('dials', { nap: 7 })
  const here = session(store)
  await here.start()
  // The other one gets in between this one's look at the store and its write, twice over.
  here.meanwhile.push(
    () => store.set('dials', { ...(store.get('dials') as object), sleep: 60 }),
    () => store.set('dials', { ...(store.get('dials') as object), cheer: 30 }),
  )
  await here.set('idle', 90)
  expect([store.get('dials'), await here.given()]).toEqual([{ idle: 90, sleep: 60, cheer: 30, nap: 7 }, { idle: 90, sleep: 60, cheer: 30 }])
  await here.back()
  expect(store.get('dials')).toEqual({ nap: 7 })
})
test('picked in another session, it is there two seconds later or with the next message, and rubbish is as if nothing had been', async () => {
  const store = new Store()
  const here = session(store)
  await here.start()
  store.set('dials', { idle: 'never' })
  await here.look()
  expect(await here.given()).toEqual({ idle: 'never' })
  store.set('dials', { sleep: 600 })
  await here.say()
  expect(await here.given()).toEqual({ sleep: 600 })
  for (const rubbish of ['x', 7, null, [true], { idle: 'x', sleep: {} }]) {
    store.set('dials', rubbish)
    await here.look()
    expect([rubbish, await here.given(), dialsHere()]).toEqual([rubbish, undefined, {}])
  }
})
test('what can not be written counts here all the same, and is written once it can be', async () => {
  const store = new Store()
  const here = session(store)
  await here.start()
  here.is.unwritten = true
  await here.press('pause', 'more')
  await here.press('first', 'more')
  await here.say()
  expect([await here.given(), store.has('dials')]).toEqual([{ first: 10, pause: 60 }, false])
  here.is.unwritten = false
  await here.say()
  expect(store.get('dials')).toEqual({ first: 10, pause: 60 })
  await here.back()
})
