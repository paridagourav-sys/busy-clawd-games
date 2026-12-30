import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Dials } from '../types'
import { dialsFrom, withTurned } from './dials'
import type { DialId, Is } from './dials'
import { holds, keeper } from './keeper'
import type { Access } from './keeper'

/**
 * What was picked of all that is in `dials.ts`. Only what differs from how he comes is kept, so whoever never picked anything has
 * nothing there. Two sessions may each turn another one at the same time.
 */
const dials = atom({ plugin: 'busy-clawd-games', key: 'dials' } as const, null as Dials | null)
const kept = keeper<Dials, Dials>({ from: dialsFrom, merge: withTurned })
function held($: EngineInterface): Access<Dials> {
  return holds<Dials>($, 'dials', () => read($, dials), latest => update($, dials, latest))
}

/** What they are set to, as far as he knows by now, for where nothing can be waited for. */
export const dialsHere = (): Dials => kept.known().now
/** The same for a drawing, which waits for the store the first time. */
export async function dialsNow($: EngineInterface): Promise<Dials> {
  return kept.now(held($))
}
/** Has one of them set to that from now on. */
export async function setDial($: EngineInterface, id: DialId, to: Is): Promise<void> {
  await kept.keep(held($), { [id]: to })
}
export async function lookAtDials($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
}
