import type { ClientModule, ClientSurface, JsonValue, RenderElement } from 'claude-code'

import type { Act, Costume } from './format'
import './arcade'
import { teach } from './puppet'
import { hangUp } from './tailor'

/**
 * How what somebody made themselves gets to his drawing, which shares nothing with the hooks. With everything he is told comes
 * only a short stamp, and only if some of it is worn or ticked. A drawing that doesn't have what goes by that stamp asks for it,
 * and gets it as the answer: once, and not with every word that Claude writes.
 */
export type Parcel = { costumes: Readonly<Record<string, Costume>>; acts: Readonly<Record<string, Act>> }
/** What is handed to a drawing besides what it is told: the stamp of what it needs, and that itself, if this is the answer. */
export type Handed = { own?: string; parcel?: Parcel }

/** The same for two parcels with the same in them. */
export const stampOf = (written: string): string => {
  let sum = 0x811c9dc5
  for (let i = 0; i < written.length; i++) sum = Math.imul(sum ^ written.charCodeAt(i), 0x01000193)

  return `${(sum >>> 0).toString(36)}-${written.length.toString(36)}`
}
/** What a drawing says to have it. */
export const asks = (own: string): { own: string } => ({ own })
export const isAsking = (data: unknown): boolean => typeof (Object(data) as { own?: unknown }).own === 'string'

// ---- In his drawing ----

/** What was last unpacked here. */
let has: string | undefined
const unpack = ({ own, parcel }: Handed): void => {
  // Without a stamp there is nothing of one's own any more.
  if (own === has || (parcel === undefined && own !== undefined)) return
  has = own
  const { costumes = {}, acts = {} } = parcel ?? {}
  hangUp(costumes)
  // He may be in the middle of one of them.
  teach(acts, true)
}

/** How often it looks whether it still has to ask, and how long it waits for an answer, in milliseconds. */
const [LOOKS_EVERY, WAITS] = [100, 1000] as const
/** How long he stays away for it as he is first drawn. After that he comes without. */
const PATIENCE = 1500
type Drawn<P> = { props: P; isThere: boolean; isAsking: boolean; since: number; needs?: string | undefined; askedAt: number }

/** His drawing, which has everything of one's own that it needs before he turns up, and asks for whatever is new after that. */
export const withOwn = <P extends JsonValue & object, S>(draw: ClientModule<P, S>): ClientModule<P & Handed, S> => {
  const all = new WeakMap<object, Drawn<P>>()
  const watch = (surface: ClientSurface<S>, mine: Drawn<P>): void => {
    surface.every(LOOKS_EVERY, () => {
      const now = performance.now()
      // Nobody calls for him by himself, so he has to be asked for again.
      if (!mine.isThere && now - mine.since > PATIENCE) surface.setState(surface.state as S)
      if (mine.needs === undefined || mine.needs === has || now - mine.askedAt < WAITS) return
      mine.askedAt = now
      surface.post(asks(mine.needs))
    })
  }

  return ({ own, parcel, ...rest }, surface): RenderElement => {
    const { Box } = surface.elements
    let mine = all.get(surface)
    // An answer has nothing in it but this. He goes on with what he was last told.
    const isAnswer = parcel !== undefined
    unpack({ ...(own !== undefined && { own }), ...(isAnswer && { parcel }) })
    if (mine === undefined) {
      mine = { props: rest as unknown as P, isThere: false, isAsking: false, since: performance.now(), needs: own, askedAt: Number.NEGATIVE_INFINITY }
      all.set(surface, mine)
    } else if (!isAnswer) Object.assign(mine, { props: rest, needs: own })
    // Whoever has nothing of their own has nothing more going on either.
    if (mine.needs !== undefined && !mine.isAsking) {
      mine.isAsking = true
      watch(surface, mine)
    }
    mine.isThere ||= mine.needs === undefined || mine.needs === has || performance.now() - mine.since > PATIENCE

    return mine.isThere ? draw(mine.props, surface) : Box({})
  }
}
