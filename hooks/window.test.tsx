import type { ClientPointerEvent, On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'
import type { FoundElement, Mounted } from 'claude-code/testing'

import type { Everyone, Look } from '../types'
import { CREWS } from './crews'
import { test } from './patient'
import { packOfTeam, packOfThing } from './packs'
import { MARKETPLACE } from './stall'
import { RACKS } from './window'

const window = <S extends 'desktop' | 'terminal' | 'vscode' | 'mobile'>(surface: S, bodyColumns = 67, placement: 'dock' | 'widget' = 'dock') =>
  ({
    plugin: 'busy-clawd-games',
    component: 'Pane',
    requestId: 'wardrobe',
    props: { title: 'Clawd’s wardrobe', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows: 40 }, view: {} },
    surface,
  }) as const
/** What stands in for Claude Code itself. It has a store, and says how often something was opened. */
const engine = (on: On): { opened: unknown[] } => {
  const seen: { opened: unknown[] } = { opened: [] }
  const kept = new Map<string, unknown>()
  mock.clock(on, { now: 1_000_000 })
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('ui.message', (_, e, next) => next(e))
  on('store.get', (_, e) => ({ value: kept.get(e.key) }))
  on('store.set', (_, e) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })
  on('ui.open', (_, e) => {
    seen.opened.push(e)
    return { value: { isPlaced: true } }
  })

  return seen
}

const NOBODY: Everyone = { him: {}, minis: [{}, {}, {}, {}, {}] }
const TABS = ['favourites', 'crews', 'sets', 'hat', 'clothes', 'accessory'] as const
const SLOTS = ['hat', 'clothes', 'accessory'] as const
const PEOPLE = [0, 1, 2, 3, 4, 5]
/** The tick over them, and the six of them, each of which is a picture as well. */
const ABOVE = 1 + PEOPLE.length
const crews = Object.entries(CREWS)
const [first, second] = [crews[0], crews[1]]
if (first === undefined || second === undefined) throw new Error('two crews are needed')
const crew = ([, { him, minis }]: (typeof crews)[number]): Everyone => ({ him, minis })
const lookOf = ({ him, minis }: Everyone, who: number): Look => (who === 0 ? him : (minis[who - 1] ?? {}))
/** What there is in one of his packs. */
const thingsOf = (slot: (typeof SLOTS)[number], pack: string): string[] => Object.keys(RACKS[slot]).filter(id => packOfThing(slot, id) === pack)
const same = (look: Look): string => SLOTS.map(slot => look[slot] ?? '').join('.')

type Ui = Pick<Mounted<'desktop', 'Pane'>, 'find' | 'findAll' | 'press'>
const labelOf = ({ props }: FoundElement): string => String(props.label)
const buttons = async (ui: Ui, kind: string): Promise<FoundElement[]> => (await ui.findAll({ type: 'Button' })).filter(({ key }) => key?.startsWith(`${kind}-`) === true)
const go = async (ui: Ui, ...keys: string[]): Promise<void> => {
  for (const key of keys) await ui.press({ key })
}
/** Everything marked as on, by its key. */
const marked = async (ui: Ui): Promise<string[]> => (await ui.findAll({ type: 'Button' })).filter(one => labelOf(one).endsWith(', on now')).map(({ key }) => key ?? '')
/** The six at the top, him first and then his minis, wherever each of them stands. */
const people = async (ui: Ui) => (await buttons(ui, 'who')).sort(({ key: one = '' }, { key: other = '' }) => (one < other ? -1 : 1))
/** What each of them is said to wear, as the six at the top say it. */
const worn = async (ui: Ui): Promise<string[]> => (await people(ui)).map(one => labelOf(one).replace(', being dressed', '').replace(/^[^,]*, /, ''))
const saysOf = (look: Look): string => SLOTS.flatMap(slot => RACKS[slot][look[slot] ?? '']?.name ?? []).join(', ') || 'nothing on'
const sayAll = (everyone: Everyone): string[] => PEOPLE.map(who => saysOf(lookOf(everyone, who)))
const starOf = async (ui: Ui): Promise<string | undefined> => {
  const star = await ui.find({ key: 'star' })
  return star && labelOf(star)
}

test('it opens when he asks for it, and never by itself', async ($, on) => {
  const { opened } = engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const him = await $.ui.mount({
    plugin: 'busy-clawd-games',
    component: 'BesidePrompt',
    requestId: 'site:beside-prompt',
    props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} },
    surface: 'desktop',
  })
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await him.advance(500)
  const press: ClientPointerEvent = { type: 'down', x: 5, y: 3, button: 'left' }
  await him.pointer(press)
  await him.post({ outfit: {} })
  expect(opened).toEqual([])
  await him.post({ wardrobe: true })
  await him.post({ wardrobe: true })
  // It is the same one each time, beside the chat, and nobody's typing is taken away.
  expect(opened).toHaveLength(2)
  for (const one of opened) expect(one).toEqual({ id: 'wardrobe', title: 'Clawd’s wardrobe', columns: 72 })
  await him.unmount()
})

test('everything there is has one card with its name and its own picture, for him and for a mini', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  for (const [who, pack] of [['who-0', 'basic'], ['who-4', 'basic'], ['who-0', 'extra'], ['who-4', 'extra']] as const) {
    await go(ui, who)
    for (const slot of SLOTS) {
      await go(ui, `tab-${slot}`, `pack-${pack}`)
      const cards = await buttons(ui, slot)
      expect(cards.map(({ key }) => key)).toEqual(thingsOf(slot, pack).map(id => `${slot}-${id}`))
      expect(cards.map(labelOf)).toEqual(thingsOf(slot, pack).map(id => RACKS[slot][id]?.name ?? ''))
      const pictures = (await ui.findAll({ type: 'Svg' })).slice(ABOVE).map(({ props }) => String(props.source))
      expect(pictures).toHaveLength(cards.length)
      expect(new Set(pictures).size).toBe(cards.length)
      for (const picture of pictures) expect(picture).toMatch(/^<svg [^<>]*>(<g [^<>]*>)?(<path fill="#[0-9a-f]{6}" d="(M-?\d+ -?\d+h\d+v\d+h-\d+z)+"\/>)+(<\/g>)?<\/svg>$/)
    }
  }
  await go(ui, 'tab-crews')
  expect((await buttons(ui, 'crew')).map(labelOf)).toEqual(crews.filter(([id]) => packOfTeam(id) === 'extra').map(([, { name }]) => name))
  await ui.unmount()
})

test('a line leads to the marketplace, wherever there is something to pick, and only in the app', async ($, on) => {
  engine(on)
  const leads = async (ui: Pick<Mounted<'desktop', 'Pane'>, 'findAll'>): Promise<string[]> => (await ui.findAll({ type: 'Link' })).map(({ props }) => String(props.href))
  const ui = await $.ui.mount(window('desktop'))
  for (const tab of TABS) {
    await go(ui, `tab-${tab}`)
    expect(await leads(ui)).toEqual([MARKETPLACE])
  }
  await go(ui, 'side-animations')
  expect(await leads(ui)).toEqual([MARKETPLACE])
  await go(ui, 'side-settings')
  expect(await leads(ui)).toEqual([])
  await go(ui, 'side-cosmetics', 'tab-schedule')
  expect(await leads(ui)).toEqual([])
  await ui.unmount()
  const inTerminal = await $.ui.mount(window('terminal'))
  expect((await inTerminal.findAll({ type: 'Link' })).length).toBe(0)
  await inTerminal.unmount()
})

test('a card puts a thing on, another in its place, and the same again takes it off', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  for (const slot of SLOTS) {
    const [one, other] = thingsOf(slot, 'basic')
    await go(ui, `tab-${slot}`)
    expect(await marked(ui)).toEqual([])
    await go(ui, `${slot}-${one}`)
    expect(await marked(ui)).toEqual([`${slot}-${one}`])
    await go(ui, `${slot}-${other}`)
    expect(await marked(ui)).toEqual([`${slot}-${other}`])
    expect((await worn(ui))[0]).toBe(saysOf({ [slot]: other }))
    await go(ui, `${slot}-${other}`)
    expect(await marked(ui)).toEqual([])
    expect(await worn(ui)).toEqual(sayAll(NOBODY))
  }
  // One thing in each slot, all at once.
  const look: Look = Object.fromEntries(SLOTS.map(slot => [slot, thingsOf(slot, 'basic')[3]]))
  for (const slot of SLOTS) await go(ui, `tab-${slot}`, `${slot}-${look[slot]}`)
  expect(await worn(ui)).toEqual(sayAll({ ...NOBODY, him: look }))
  await ui.unmount()
})

test('only the one who is selected is dressed and undressed, and is marked', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  const [hat = ''] = thingsOf('hat', 'basic')
  await go(ui, 'tab-hat')
  for (const who of PEOPLE) {
    await go(ui, `who-${who}`)
    expect((await people(ui)).map(one => labelOf(one).endsWith(', being dressed'))).toEqual(PEOPLE.map(one => one === who))
    expect(await marked(ui)).toEqual([])
    expect(await ui.find({ key: 'undress' })).toBeUndefined()
    await go(ui, `hat-${hat}`)
    expect(await worn(ui)).toEqual(PEOPLE.map(one => saysOf(one <= who ? { hat } : {})))
  }
  await go(ui, 'who-3', 'undress')
  expect(await worn(ui)).toEqual(PEOPLE.map(one => saysOf(one !== 3 ? { hat } : {})))
  await go(ui, 'undress-all')
  expect(await worn(ui)).toEqual(sayAll(NOBODY))
  // With nothing on anyone there is nothing to take off or to save.
  for (const key of ['undress', 'undress-all', 'star']) expect(await ui.find({ key })).toBeUndefined()
  await ui.unmount()
})

test('a crew is for everyone, and is marked once all six match it', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  const [a, b] = [crew(first), crew(second)]
  await go(ui, `crew-${first[0]}`)
  expect(await worn(ui)).toEqual(sayAll(a))
  expect(await marked(ui)).toEqual([`crew-${first[0]}`])
  // The same again changes nothing.
  await go(ui, `crew-${first[0]}`)
  expect(await worn(ui)).toEqual(sayAll(a))
  await go(ui, `crew-${second[0]}`)
  expect(await worn(ui)).toEqual(sayAll(b))
  expect(await marked(ui)).toEqual([`crew-${second[0]}`])
  // Only he is changed, and then they are that crew no more.
  await go(ui, 'tab-sets', 'who-0', `set-${first[0]}-0`, 'tab-crews')
  expect(await worn(ui)).toEqual(sayAll({ him: a.him, minis: b.minis }))
  expect(await marked(ui)).toEqual([])
  await ui.unmount()
})

test('where there are whole looks all six are selected, and a click on one of them goes on to what there is for that one', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  const selected = async (): Promise<number[]> => (await people(ui)).flatMap((one, who) => (labelOf(one).endsWith(', being dressed') ? [who] : []))
  /** The bars under them, as wide as they are. */
  const bars = async (): Promise<number> => (await ui.findAll({ type: 'Box' })).filter(({ props }) => props.height === 0.1 && props.marginTop === 0.8 && props.backgroundColor === 'claude').length
  const says = async (text: string): Promise<boolean> => JSON.stringify(await ui.findAll({ type: 'Text' })).includes(text)
  await go(ui, `crew-${first[0]}`)
  for (const tab of ['favourites', 'schedule', 'crews']) {
    await go(ui, `tab-${tab}`)
    expect([tab, await selected(), await bars()]).toEqual([tab, PEOPLE, 6])
    expect([await says('Everyone'), await says(`  ${first[1].name}`)]).toEqual([true, true])
    // All of them can be undressed there, and nobody alone.
    expect([await ui.find({ key: 'undress' }), (await ui.find({ key: 'undress-all' }))?.key]).toEqual([undefined, 'undress-all'])
  }
  for (const gone of ['for-everyone', 'for-him', 'for-minis']) expect(await ui.find({ key: gone })).toBeUndefined()
  await go(ui, 'who-3')
  expect([await selected(), await bars(), (await buttons(ui, 'set')).length > 5]).toEqual([[3], 1, true])
  // From there on it is that one, on every tab for one of them.
  for (const tab of ['hat', 'clothes', 'accessory', 'sets']) {
    await go(ui, `tab-${tab}`)
    expect([tab, await selected()]).toEqual([tab, [3]])
  }
  const hat = thingsOf('hat', 'basic').find(id => id !== lookOf(crew(first), 3).hat) ?? ''
  await go(ui, 'tab-hat', `hat-${hat}`, 'tab-crews')
  expect([await selected(), await says('  a mix')]).toEqual([PEOPLE, true])
  await go(ui, 'undress-all')
  expect(await says('  nothing on')).toBe(true)
  await ui.unmount()
})

test('what he comes with is in two packs: the basic teams with all they wear, and everything else', async ($, on) => {
  engine(on)
  for (const surface of ['desktop', 'vscode'] as const) {
    const ui = (await $.ui.mount(window(surface))) as Ui & { unmount: () => Promise<void> }
    const keysOf = async (kind: string): Promise<string[]> => (await buttons(ui, kind)).map(({ key = '' }) => key.slice(kind.length + 1))
    const names = async (kind: string): Promise<string[]> => (await buttons(ui, kind)).map(one => labelOf(one).replace(/, showing$| \(on\)$/, ''))
    await go(ui, 'tab-crews', 'pack-basic')
    expect(await names('pack')).toEqual(['Basic', 'Extra'])
    expect(await names('crew')).toEqual(['Gentleclawds', 'Clawd the Builder', 'Serious Business', 'Dr Clawd', 'Let Him Cook', 'Shiver Me Tokens', 'God Save the Clawd'])
    const teams = await keysOf('crew')
    await go(ui, 'pack-extra')
    expect([...teams, ...(await keysOf('crew'))].sort()).toEqual(Object.keys(CREWS).sort())
    for (const slot of SLOTS) {
      await go(ui, `tab-${slot}`, 'pack-basic')
      const basic = await keysOf(slot)
      await go(ui, 'pack-extra')
      const extra = await keysOf(slot)
      // Each hangs in one of the two, and nobody in a basic team wears anything from the other one.
      expect([slot, [...basic, ...extra].sort()]).toEqual([slot, Object.keys(RACKS[slot]).sort()])
      expect(basic.length > 5 && extra.length > 5).toBe(true)
      expect(new Set(teams.flatMap(id => PEOPLE.flatMap(who => lookOf(crew([id, CREWS[id] ?? first[1]]), who)[slot] ?? [])))).toEqual(new Set(basic))
    }
    for (const tab of ['favourites', 'schedule']) {
      await go(ui, `tab-${tab}`)
      expect(await names('pack')).toEqual([])
    }
    await go(ui, 'tab-crews', 'pack-basic')
    await ui.unmount()
  }
})

test('one field finds costumes from every pack, animations and settings, and what was found does what it does elsewhere', async ($, on) => {
  engine(on)
  for (const surface of ['desktop', 'vscode'] as const) {
    const ui = (await $.ui.mount(window(surface))) as Mounted<'desktop', 'Pane'>
    const names = async (kind: string): Promise<string[]> => (await buttons(ui, kind)).map(one => labelOf(one).replace(/, (showing|on now)$| \(on\)$/, ''))
    const says = async (text: string): Promise<boolean> => JSON.stringify([await ui.findAll({ type: 'Text' }), await ui.findAll({ type: 'Button' })]).includes(text)
    const field = async (): Promise<string> => (await ui.find({ type: 'Input' }))?.key ?? 'none'
    const type = async (text: string): Promise<void> => void (await ui.input({ key: await field(), text }))
    // It is on every side, in the same place, and never says what is in it: what is typed since would be gone.
    for (const side of ['animations', 'settings', 'cosmetics']) {
      await go(ui, `side-${side}`)
      const all = await ui.findAll({ type: 'Input' })
      expect([side, all.length, all[0]?.props.value]).toEqual([side, 1, undefined])
    }
    await go(ui, 'tab-crews', 'pack-basic', `crew-${first[0]}`)
    await type('wizard')
    expect([await names('crew'), (await names('hat')).includes('Wizard’s hat')]).toEqual([['Wizard school'], true])
    expect((await ui.findAll({ type: 'Input' })).map(({ props }) => props.value)).toEqual([undefined])
    // No tab and no pack is showing, and none of the three sides.
    expect([await names('pack'), (await buttons(ui, 'side')).some(one => /, showing$| \(on\)$/.test(labelOf(one)))]).toEqual([[], false])
    // It dresses the one who is selected, and somebody else can be, without leaving.
    await go(ui, 'who-2', 'hat-wizard')
    expect([(await buttons(ui, 'hat')).filter(one => /on now|\(on\)/.test(labelOf(one))).map(({ key }) => key), await names('crew')]).toEqual([['hat-wizard'], ['Wizard school']])
    await go(ui, 'crew-wizards')
    expect(await says(surface === 'desktop' ? 'Wizard school, on now' : 'Wizard school (on)')).toBe(true)
    // Words in any order, only their beginnings, and with or without marks.
    for (const [typed, hat] of [['hat top', 'Top hat'], ['chefs h', 'Chef’s hat'], ['VIKING', 'Viking helmet'], ['crowns', 'Crown'], ['hats', 'Chef’s hat']] as const) {
      await type(typed)
      expect([typed, (await names('hat')).includes(hat)]).toEqual([typed, true])
    }
    // A team is found by what it is as well, whatever it is called.
    for (const [typed, team] of [['pirates', 'Shiver Me Tokens'], ['kitchen', 'Let Him Cook'], ['gentlemen', 'Gentleclawds'], ['royal', 'God Save the Clawd'], ['tokens', 'Shiver Me Tokens'], ['builder', 'Clawd the Builder']] as const) {
      await type(typed)
      expect([typed, (await names('crew')).includes(team), (await names('set')).some(name => name.startsWith(team))]).toEqual([typed, true, true])
    }
    await type('hivis')
    expect([await names('clothes'), await names('hat')]).toEqual([['Hi-vis vest'], []])
    // An animation is ticked right there, and its heading goes to where it is.
    await type('butterfly')
    const ticks = await buttons(ui, 'tick')
    expect([ticks.length > 0, await names('all')]).toEqual([true, []])
    const [tick] = ticks
    await go(ui, tick?.key ?? '')
    expect(labelOf((await buttons(ui, 'tick'))[0] ?? { props: {} } as FoundElement)).not.toBe(labelOf(tick ?? { props: {} } as FoundElement))
    await go(ui, tick?.key ?? '')
    // Of all there is it shows so many, and says how many more there would be.
    await type('animations')
    expect([(await buttons(ui, 'tick')).length, await says('more')]).toEqual([24, true])
    await type('movement')
    expect([(await buttons(ui, 'movement')).length, await names('crew')]).toEqual([2, []])
    await type('schedule')
    const before = await field()
    await go(ui, 'tab-schedule')
    // Then it is a new field, so that nothing is left in it.
    expect([await field() === before, await ui.find({ key: 'plan-add' }) !== undefined, await names('tab')].slice(0, 2)).toEqual([false, true])
    await type('zzzz')
    expect(await says('Nothing is called “zzzz”.')).toBe(true)
    // Nothing but signs is nothing to look for.
    await type(' ?! ')
    expect([await says('Nothing is called'), (await names('tab')).length > 5]).toEqual([false, true])
    if (surface === 'desktop') {
      await go(ui, 'search-clear')
      expect(await ui.find({ key: 'search-clear' })).toBeUndefined()
    }
    // Whatever is found, there is only so much of it, each with a key of its own.
    for (const typed of ['sa', 'co', 'hat', 'an', 'wa', 'team', 'set', 'st', 'animation']) {
      await type(typed)
      const keys = (await ui.findAll({ type: 'Button' })).map(({ key }) => key)
      expect([typed, keys.length - new Set(keys).size]).toEqual([typed, 0])
      for (const kind of ['crew', 'set', 'hat', 'clothes', 'accessory', 'tick']) expect([typed, kind, (await buttons(ui, kind)).length <= 24]).toEqual([typed, kind, true])
      expect([typed, JSON.stringify(await ui.drawn()).length < 600_000]).toEqual([typed, true])
    }
    await go(ui, 'side-cosmetics', 'tab-crews', 'pack-basic', 'undress-all')
    await ui.unmount()
  }
})

test('there is a set for every different look in the crews, each once, and it dresses the one who is selected', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  await go(ui, 'tab-sets')
  for (const [who, pack] of [[0, 'basic'], [0, 'extra'], [2, 'basic'], [2, 'extra']] as const) {
    await go(ui, `who-${who}`, `pack-${pack}`)
    const its = crews.filter(([id]) => packOfTeam(id) === pack)
    const looks = new Set(its.flatMap(([, { him, minis }]) => (who === 0 ? [him] : minis)).map(same))
    const sets = await buttons(ui, 'set')
    expect(sets).toHaveLength(looks.size)
    expect(new Set(sets.map(labelOf)).size).toBe(sets.length)
    const before = await worn(ui)
    const seen = new Set<string>()
    for (const { key = '' } of sets) {
      await go(ui, key)
      expect(await marked(ui)).toEqual([key])
      const now = await worn(ui)
      expect(now.filter((_, one) => one !== who)).toEqual(before.filter((_, one) => one !== who))
      seen.add(now[who] ?? '')
    }
    expect(seen).toEqual(new Set(its.flatMap(([, { him, minis }]) => (who === 0 ? [him] : minis)).map(saysOf)))
  }
  await ui.unmount()
})

test('a look is saved with the star and taken out with it, and dresses them again', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  await go(ui, 'tab-favourites')
  expect(await buttons(ui, 'saved')).toEqual([])
  expect(await ui.find({ type: 'Text', text: 'Save this look' })).toBeDefined()

  const [hat = ''] = thingsOf('hat', 'basic')
  const a = crew(first)
  const mixed: Everyone = { him: { ...a.him, hat }, minis: a.minis }
  const onlyMini: Everyone = { ...NOBODY, minis: [{}, { hat }, {}, {}, {}] }
  const save = async (...keys: string[]): Promise<void> => {
    await go(ui, ...keys)
    expect(await starOf(ui)).toBe('☆ Save this look')
    await go(ui, 'star')
    expect(await starOf(ui)).toBe('★ Remove from favourites')
  }
  await save('tab-crews', `crew-${first[0]}`)
  await save('tab-hat', `hat-${hat}`)
  await save('undress-all', 'who-2', `hat-${hat}`)
  await go(ui, 'who-0', 'tab-favourites')
  // The newest comes first, each is called after the crew it is or what he has on, and the one that is on is marked.
  const cards = await buttons(ui, 'saved')
  expect(cards.map(one => labelOf(one).replace(', on now', ''))).toEqual(['Just the minis', saysOf(mixed.him).split(', ').slice(0, 2).join(', '), first[1].name])
  expect(await marked(ui)).toEqual([cards[0]?.key])
  await go(ui, cards[2]?.key ?? '')
  expect(await worn(ui)).toEqual(sayAll(a))
  expect(await marked(ui)).toEqual([cards[2]?.key])
  await go(ui, cards[0]?.key ?? '')
  expect(await worn(ui)).toEqual(sayAll(onlyMini))
  await go(ui, cards[2]?.key ?? '', cards[1]?.key ?? '')
  expect(await worn(ui)).toEqual(sayAll(mixed))
  expect(await starOf(ui)).toBe('★ Remove from favourites')
  await go(ui, 'star')
  expect(await starOf(ui)).toBe('☆ Save this look')
  expect((await buttons(ui, 'saved')).map(({ key }) => key)).toEqual([cards[0]?.key, cards[2]?.key])
  await ui.unmount()
})

test('it follows what is changed elsewhere', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(window('desktop'))
  const other = await $.ui.mount(window('vscode'))
  await go(other, `crew-${second[0]}`)
  expect(await worn(ui)).toEqual(sayAll(crew(second)))
  expect(await marked(ui)).toEqual([`crew-${second[0]}`])
  expect(await starOf(ui)).toBe('☆ Save this look')
  await go(other, 'star')
  expect(await starOf(ui)).toBe('★ Remove from favourites')
  await go(other, 'star', 'undress-all')
  expect(await marked(ui)).toEqual([])
  expect(await starOf(ui)).toBeUndefined()
  await ui.unmount()
  await other.unmount()
})

test('something that is no longer there is left out, whatever it was called', async ($, on) => {
  engine(on)
  const old: Everyone = { him: { hat: 'gone', clothes: 'constructor' }, minis: [{ accessory: 'toString' }, {}, {}, {}, {}] }
  on('state.get', (_, e, next) => (['worn', 'outfit'].includes(e.key) ? { value: { value: old, version: 1 } } : e.key === 'favourites' ? { value: { value: [old], version: 1 } } : next(e)))
  const ui = await $.ui.mount(window('desktop'))
  expect(await worn(ui)).toEqual(sayAll(NOBODY))
  expect(await ui.findAll({ type: 'Svg' })).toHaveLength(ABOVE + crews.filter(([id]) => packOfTeam(id) === 'basic').length)
  await ui.unmount()
})

test('the cards fill the pane at any width without one being pushed off, and as a widget there is only the team', async ($, on) => {
  engine(on)
  for (const columns of [9, 12, 20, 27, 39, 45, 61, 62, 67, 72, 90, 140]) {
    const ui = await $.ui.mount(window('desktop', columns))
    for (const tab of ['crews', 'hat']) {
      await go(ui, `tab-${tab}`)
      const widths = (await ui.findAll({ type: 'Box' })).filter(({ props }) => props.borderStyle === 'round' && props.width !== undefined).map(({ props }) => Number(props.width))
      const [width = 0] = widths
      const many = Math.floor((columns + 0.75) / (width + 0.75))
      expect(new Set(widths).size).toBe(1)
      expect([columns, tab, width > 0 && width <= columns, many >= 1]).toEqual([columns, tab, true, true])
      // What is left over at the end of a row is too little to see, unless there is room for only a few wide ones.
      if (columns >= 39) expect([columns, tab, columns - (many * (width + 0.75) - 0.75) < 0.2]).toEqual([columns, tab, true])
    }
    await ui.unmount()
  }
  const widget = await $.ui.mount(window('desktop', 28, 'widget'))
  expect(await widget.findAll({ type: 'Button' })).toEqual([])
  expect(await widget.findAll({ type: 'Svg' })).toHaveLength(1)
  await widget.unmount()
})

test('whatever has an edge says how much room there is inside it on every side, or the app takes some and squeezes what is in it', async ($, on) => {
  engine(on)
  for (const columns of [39, 67]) {
    const ui = await $.ui.mount(window('desktop', columns))
    const edges = async (what: string): Promise<void> => {
      const boxes = (await ui.findAll({ type: 'Box' })).filter(({ props }) => props.borderStyle !== undefined)
      expect([what, boxes.length > 0]).toEqual([what, true])
      for (const { props } of boxes) {
        const across = props.padding ?? props.paddingX
        const down = props.padding ?? props.paddingY ?? (props.paddingTop !== undefined && props.paddingBottom)
        expect([columns, what, typeof across, typeof down]).toEqual([columns, what, 'number', 'number'])
      }
    }
    await go(ui, 'side-cosmetics')
    for (const tab of TABS) {
      await go(ui, `tab-${tab}`)
      await edges(tab)
    }
    await go(ui, 'tab-schedule')
    await edges('nothing scheduled')
    await go(ui, 'plan-add')
    await edges('its looks')
    await go(ui, `look-${first[0]}`, 'plan-which-some')
    await edges('its time')
    await go(ui, 'plan-save')
    await edges('its list')
    for (const { key = '' } of await buttons(ui, 'plan-remove')) await go(ui, key)
    await go(ui, 'side-animations', 'kind-idle', 'kind-message')
    await edges('animations')
    await go(ui, 'side-settings')
    expect((await ui.findAll({ type: 'Box' })).filter(({ props }) => props.borderStyle !== undefined && props.borderColor === 'claude')).toHaveLength(1)
    await ui.unmount()
  }
})

test('every tab can be drawn on every surface, with keys and names of their own, and is small enough to send', async ($, on) => {
  engine(on)
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui: Ui & { drawn: () => Promise<unknown>; unmount: () => Promise<void> } = await $.ui.mount(window(surface))
    await go(ui, 'tab-crews', `crew-${first[0]}`, 'star', `crew-${second[0]}`, 'star')
    for (const tab of TABS) {
      await ui.press({ key: `tab-${tab}` })
      const found = await ui.findAll({ type: 'Button' })
      const keys = found.map(({ key }) => key)
      expect([surface, tab, keys.length - new Set(keys).size]).toEqual([surface, tab, 0])
      expect(found.every(one => labelOf(one).trim() !== '' && (one.key?.length ?? 999) <= 256)).toBe(true)
      expect(JSON.stringify(await ui.drawn()).length < 400_000).toBe(true)
      if (surface !== 'desktop') expect(await ui.findAll({ type: 'Svg' })).toEqual([])
    }
    // The stars and everything else go back to how they were, so the next one starts afresh. It works there too, as a list.
    await go(ui, 'tab-crews', 'star', `crew-${first[0]}`, 'star', 'undress-all')
    expect(await ui.find({ key: 'undress-all' })).toBeUndefined()
    await ui.unmount()
  }
})

test('a Claude Code whose buttons can not hold pictures gets the lists, and they work just the same', async ($, on) => {
  let base: string | undefined
  on('session.version', () => ({ value: { version: base ?? 'unknown', ...(base !== undefined && { base }) } }) as never)
  engine(on)
  for (const [is, hasPictures] of [['2.1.334', false], ['2.1.336', false], ['2.0.999', false], ['2.1.337', true], ['2.1.358', true], ['2.2.0', true], ['3.0.1', true], ['2.1.340-dev', true], [undefined, true]] as const) {
    base = is
    const ui = await $.ui.mount(window('desktop'))
    await go(ui, 'tab-crews')
    const labels = async (): Promise<(string | undefined)[]> => (await buttons(ui, 'crew')).filter(({ key }) => key === `crew-${first[0]}`).map(labelOf)
    const off = await labels()
    expect(off).toEqual([first[1].name])
    expect([is, (await ui.findAll({ type: 'Svg' })).length > 0]).toEqual([is, hasPictures])
    await go(ui, `crew-${first[0]}`)
    expect([is, await labels()]).toEqual([is, [hasPictures ? `${first[1].name}, on now` : `${first[1].name} (on)`]])
    await go(ui, 'undress-all')
    expect(await labels()).toEqual(off)
    await ui.unmount()
  }
})

test('it always opens at Basic, whatever they have on and wherever it was left, and with nothing looked for', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const him = await $.ui.mount({ plugin: 'busy-clawd-games', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} }, surface: 'desktop' })
  const ui = await $.ui.mount(window('desktop'))
  const showing = async (): Promise<string[]> => (await buttons(ui, 'pack')).filter(one => labelOf(one).endsWith(', showing')).map(labelOf)
  await go(ui, 'pack-extra', 'crew-bees', 'pack-basic', 'tab-hat')
  await ui.input({ key: (await ui.find({ type: 'Input' }))?.key ?? '', text: 'crown' })
  expect(await buttons(ui, 'pack')).toEqual([])
  await him.post({ wardrobe: true })
  expect([await showing(), (await ui.find({ type: 'Input' }))?.key]).toEqual([['Basic, showing'], 'search-1'])
  await go(ui, 'pack-extra')
  expect(await showing()).toEqual(['Extra, showing'])
  // Going to another side and back is not opening it.
  await go(ui, 'side-settings', 'side-cosmetics')
  expect(await showing()).toEqual(['Extra, showing'])
  await him.post({ wardrobe: true })
  expect(await showing()).toEqual(['Basic, showing'])
  await go(ui, 'undress-all')
  await him.unmount()
  await ui.unmount()
})

test('they stand there as they do on the message box: he is at the right end, with the first of them next to him', async ($, on) => {
  engine(on)
  const order = async (columns: number): Promise<(string | undefined)[]> => {
    const ui = await $.ui.mount(window('desktop', columns))
    const keys = (await buttons(ui, 'who')).map(({ key }) => key)
    await ui.unmount()
    return keys
  }
  expect(await order(67)).toEqual(['who-5', 'who-4', 'who-3', 'who-2', 'who-1', 'who-0'])
  // In two rows he is on top.
  expect(await order(39)).toEqual(['who-0', 'who-5', 'who-4', 'who-3', 'who-2', 'who-1'])
})
