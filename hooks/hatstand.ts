import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Everyone, Look, Picked } from '../types'
import { CAPS } from './caps'
import { SEASONAL } from './closet'
import { isOwn } from './format'
import { holds, keeper } from './keeper'
import type { Access } from './keeper'
import { followSeason, isSeasonNow } from './timetable'
import { everyoneFrom, NOBODY } from './wardrobe'

/**
 * What everyone wears in a terminal, which is one thing each. That is kept for itself: what is picked in the app never comes here, and
 * nothing that is picked here goes there. There are no favourites, no schedule and nothing for one folder alone, with so few to choose from.
 */
const hatstand = atom({ plugin: 'busy-clawd-games', key: 'terminalOutfit' } as const, null as Picked | null)
const UNPICKED: Picked = { ...NOBODY, isUnpicked: true }

/** Only what there is for a terminal. What is somebody's own stays picked while its file is away. */
const lookHere = ({ hat }: Look): Look => (hat !== undefined && (isOwn(hat) || Object.hasOwn(CAPS, hat)) ? { hat } : {})
/** The same for all of them, whatever was kept or sent. */
export const inTerminal = (kept: unknown): Everyone => {
  const { him, minis } = everyoneFrom(kept)
  const [a, b, c, d, e] = minis

  return { him: lookHere(him), minis: [lookHere(a), lookHere(b), lookHere(c), lookHere(d), lookHere(e)] }
}

const worn = keeper<Picked, Everyone>({ from: kept => (kept === undefined || Object(kept).isUnpicked === true ? UNPICKED : inTerminal(kept)), until: NOBODY })
function held($: EngineInterface): Access<Picked, Everyone> {
  return holds<Picked, Everyone>($, 'terminalOutfit', () => read($, hatstand), latest => update($, hatstand, latest))
}

/** What they wear in a terminal now: what was picked in one, or until then what goes with the season. */
export async function wornInTerminal($: EngineInterface): Promise<Everyone> {
  const { isUnpicked, ...own } = await worn.now(held($))

  return isUnpicked === true && (await isSeasonNow($)) ? SEASONAL : own
}
/** Has them wear something else in every terminal, worked out from what they have on by then. The hat of the season was nobody's choice, so it goes with the first one, unless that is this very hat. */
export async function wearInTerminal($: EngineInterface, how: (now: Everyone) => Everyone): Promise<void> {
  const next = how(await wornInTerminal($))
  const isSeasons = (await worn.now(held($))).isUnpicked === true && next.him.hat === SEASONAL.him.hat
  await worn.keep(held($), inTerminal(isSeasons ? how(NOBODY) : next))
  await followSeason($, false).catch(() => undefined)
}
/** Takes over what was last picked, in this terminal or another. */
export async function lookAtHatstand($: EngineInterface): Promise<void> {
  await worn.lookAgain(held($)).catch(() => undefined)
  await followSeason($, worn.known().now.isUnpicked === true)
}
