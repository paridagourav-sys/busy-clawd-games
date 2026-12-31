import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Stand } from '../types'
import { holds, keeper, oneOf } from './keeper'
import type { Access } from './keeper'

/** Where along the message box he stands in a terminal, which is picked in his wardrobe or typed after `/clawd`. */
export const PLACES = [
  ['right', 'Right'],
  ['center', 'Center'],
  ['left', 'Left'],
] as const
const stand = atom({ plugin: 'busy-clawd-games', key: 'stand' } as const, null as Stand | null)

/** Which it is, whatever was kept or sent: at the right end, unless it is one of the others. */
export const standFrom: (kept: unknown) => Stand = oneOf<Stand>(PLACES)
const kept = keeper({ from: standFrom })
function held($: EngineInterface): Access<Stand> {
  return holds($, 'stand', () => read($, stand), latest => update($, stand, latest))
}

/** Has him stand there from now on. */
export async function keepStand($: EngineInterface, which: Stand): Promise<void> {
  await kept.keep(held($), standFrom(which))
}
/** Which it is now. The store is waited for the first time, so that he doesn't turn up at one end and jump to the other. */
export async function standNow($: EngineInterface): Promise<Stand> {
  return kept.now(held($))
}
export async function lookAtStand($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
}
/** The side that was typed after `/clawd`, if it was one. */
export const standTyped = (typed: string): Stand | undefined => PLACES.find(([is]) => is === typed.trim().toLowerCase())?.[0]

/** How far his drawing is from the right end, how many minis fit beside him, and whether they are to his right. */
export type Spot = { right: number; room: number; isOnRight?: true }
/**
 * Where that is in so many columns. `room` is how many minis fit when he is at the right end, and `least` how far he stays away
 * from it. Minis sit to his left, so he is what is placed, not the drawing with
 * all of them. On the left there is no room for any, so there they are to his right. In a narrow window all three may well be the same place.
 */
export const spotOf = (side: Stand, { columns, his, mini, room, least }: { columns: number; his: number; mini: number; room: number; least: number }): Spot => {
  if (side === 'right') return { right: least, room }
  const furthest = Math.max(least, Math.floor(columns - his))
  if (side === 'left') {
    const fit = Math.max(0, Math.min(room, Math.floor((furthest - least) / mini)))

    return { right: furthest - Math.ceil(fit * mini), room: fit, isOnRight: true }
  }
  const right = Math.max(least, Math.min(furthest, Math.round((columns - his) / 2)))

  return { right, room: Math.max(0, Math.min(room, Math.floor((columns - his - right) / mini))) }
}
