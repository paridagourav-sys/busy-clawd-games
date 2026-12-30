import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Fullscreen } from '../types'
import { holds, keeper, oneOf } from './keeper'
import type { Access } from './keeper'

/**
 * Whether he is there in a terminal's fullscreen layout, where he has a place beside the message box. He is, until somebody sends
 * him away, in his wardrobe or with `/clawd off`. The classic layout has a setting of its own, as it is the other way round there.
 */
export const FULLSCREEN = [
  ['on', 'On'],
  ['off', 'Off'],
] as const
const fullscreen = atom({ plugin: 'busy-clawd-games', key: 'fullscreen' } as const, null as Fullscreen | null)

/** Which it is, whatever was kept or sent: only this one word sends him away. */
export const fullscreenFrom: (kept: unknown) => Fullscreen = oneOf<Fullscreen>(FULLSCREEN)
const kept = keeper({ from: fullscreenFrom })
function held($: EngineInterface): Access<Fullscreen> {
  return holds($, 'fullscreen', () => read($, fullscreen), latest => update($, fullscreen, latest))
}

/** Sends him away from there, or has him back. */
export async function keepFullscreen($: EngineInterface, which: Fullscreen): Promise<void> {
  await kept.keep(held($), fullscreenFrom(which))
}
/** Which it is now. The store is waited for the first time, or he would turn up for a moment where he was sent away. */
export async function fullscreenNow($: EngineInterface): Promise<Fullscreen> {
  return kept.now(held($))
}
export async function lookAtFullscreen($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
}
