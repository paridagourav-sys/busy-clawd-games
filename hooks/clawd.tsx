import type { ClientModule, ClientPointerEvent } from 'claude-code'

import type { Dials, Doing, Everyone } from '../types'
import { ACROSS, cells, columnsFor, DOWN, inked, marginFor, ROWS } from './cells'
import type { Style } from './cells'
import { greet, isGreeting, press, step, typing } from './clicks'
import { sizeOf } from './dials'
import { lookout } from './lookout'
import { begin, betweenOf, dropOf, FRAME_MS, FRAMES_PER_TICK, goOnMoving, hear, idleOf, isMoving, isSwarming, isTypingAway, move, putsOffArriving, setDials, stillOf, stillTimeOf, tick, timekeeper, timeOf } from './motion'
import type { Live } from './motion'
import { STILL_PAGE } from './nap'
import { withOwn } from './parcel'
import { bestUp, perched, SETTLES, slide } from './perch'
import type { Perch } from './perch'
import { fitting, paint } from './pixels'
import { deliver } from './post'
import type { Chosen } from './repertoire'
import { frame, HEIGHT, HELPER_WIDTH, JUMP, MOST_HELPERS, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Part } from './scenes'
import { TINY_HOPS } from './tiny'
import { stillPage, STILL_RED } from './trying'
import { everyoneFrom } from './wardrobe'

/** How many helpers there is room for, and whether that is to his right, in a terminal what he is made of there, whether that has no colors, how many rows he has to go up and down in, and, where he only comes by, whether he is to be there, and whether he moves whatever was asked for. */
type View = { room: number; isOnRight?: boolean | undefined; style?: Style | undefined; isPlain?: boolean | undefined; rows?: number | undefined; isUp?: boolean | undefined; moves?: boolean | undefined }
/** Whether he is to hold still, because less motion was asked for and nobody picked that he moves all the same. */
const holdsStill = ({ isMotionReduced }: { readonly isMotionReduced: boolean }, { moves }: View): boolean => isMotionReduced && moves !== true
/** What was picked for him, wherever he is drawn. */
type PickedForHim = { most?: number; everyone?: Everyone; chosen?: Chosen; dials?: Dials }
/** All that a drawing of him is told, but for what goes with the place it is in. */
export type Told = Doing & PickedForHim & { moves?: boolean; own?: string }
type Props = Doing & View & PickedForHim & { arrives?: number }

/** Takes in what he does now, and what was picked for him, where he is drawn already. */
export const hearAll = (live: Live, doing: Doing, { everyone, most = MOST_HELPERS, chosen = {}, dials = {} }: PickedForHim): void => {
  live.wants = everyoneFrom(everyone)
  live.most = most
  live.chosen = chosen
  setDials(live, dials)
  hear(live, doing)
}
/** A frame goes by for him, `part` of the way to his next tick. He only passes the time while he `isSeen`, and motion is welcome. */
export const play = (live: Live, part: number, room: number, { isStill, isSeen, isOnRight }: { isStill: boolean; isSeen: boolean; isOnRight?: boolean | undefined }): void => {
  // With minis to his right there is nowhere for him to wander off to.
  if (part === 0) tick(live, isSeen && !isStill, isOnRight === true ? 0 : room)
  deliver(live, room, isStill)
  move(live, room, isStill)
  step(live, isStill)
}

/** Everything there is to see of him right now. */
export const draw = (live: Live, { room, isOnRight, style }: View, isStill: boolean): Part[] => {
  paint.isCoarse = style !== undefined
  paint.isCoarsest = style === 'quarters'
  const shown = isStill && live.shown !== undefined ? { ...live.shown, t: live.shown.act === 'zeds' ? STILL_PAGE : stillPage(live.shown.act), ...(live.shown.red !== undefined && { red: STILL_RED }) } : live.shown
  const helpers = isStill ? live.helpers.map(helper => ({ ...helper, age: 60, isBlinking: false, ...(helper.leaving !== undefined && { leaving: helper.cut === undefined ? JUMP : 3 }) })) : typing(live)
  greet(live, isStill)
  const between = isStill ? stillOf(live) : betweenOf(live)

  return frame(live.scene, isStill ? stillTimeOf(live) : timeOf(live), live.computer, shown, { helpers, room, isOnRight, most: live.most, swarm: live.swarm, tiny: isStill ? live.tiny.map(one => ({ ...one, age: 60, isBlinking: false, ...(one.leaving !== undefined && { leaving: TINY_HOPS }) })) : live.tiny }, dropOf(live), isStill ? undefined : idleOf(live), !isStill && live.lids.shut > 0, between)
}

/** How far he comes up from behind the message box in a frame, or goes down there, where he only comes by. */
const RISES = 6
/** All of it this much further down, but for what is behind the message box then. */
const lower = (parts: Part[], by: number): Part[] => (by === 0 ? parts : parts.flatMap(([x, y, w, h, color]): Part[] => (y + by < HEIGHT ? [[x, y + by, w, Math.min(h, HEIGHT - y - by), color]] : [])))

/** In the fullscreen layout he has a `perch`, and in the classic one he is so many of his pixels too `low`: never both. */
type Life = { live: Live; view: View; perch?: Perch; low: number }
/** Each drawn Clawd's own progress, kept beside its surface because a surface's state is read-only. */
const lives = new WeakMap<object, Life>()
/** What there is to see of a drawing, to tell whether anything changed. In a terminal much of it is too small to. */
const seen = (parts: readonly Part[], { room, isOnRight, style, isPlain }: View): string => JSON.stringify(style === undefined ? parts : cells(parts, room, style, isPlain, isOnRight))
/** How many rows there are over him in a terminal, as high up as he is now. */
const overHim = ({ rows = ROWS }: View, perch?: Perch): number => Math.max(0, rows - ROWS - (perch?.up ?? 0))
/** A press at another size than he is made in, where it would be in that. */
const unsized = (event: ClientPointerEvent, size: number): ClientPointerEvent => ({ ...event, fine: { x: (event.fine?.x ?? event.x + 0.5) / size, y: (event.fine?.y ?? event.y + 0.5) / size } })
/** A press in a terminal, where the app would report it. */
const asInApp = (event: ClientPointerEvent, view: View, perch?: Perch): ClientPointerEvent => ({
  ...event,
  fine: { x: ((event.fine?.x ?? event.x + 0.5) * ACROSS - marginFor(view.room, view.isOnRight)) / PER_COLUMN, y: (((event.fine?.y ?? event.y + 0.5) - overHim(view, perch)) * DOWN) / PER_ROW },
})

/** To three decimals, as the app has it: any more only make the drawing longer. */
const short = (n: number): number => Math.round(n * 1000) / 1000
/**
 * How long a box is that goes from one place to another, in columns or rows, with a `hair` more. The app cuts every place and
 * size off at a 64th of a pixel on the screen, so where one box ends just halfway and the next begins there, they would come
 * apart by a whole one, such as at 125% scaling: his ears off his head, or a line through his hat.
 */
const lengthOf = (from: number, to: number, hair: number): number => short(short(to) - short(from) + hair)

/** What was last drawn, and how it was looked at then. */
type Drawn = { parts: Part[]; view: View }

const Clawd: ClientModule<Props, Drawn> = ({ room, isOnRight, style, isPlain, rows, isUp, moves, most, everyone, arrives, chosen, dials, ...doing }, surface) => {
  const { Box, Text } = surface.elements
  let mine = lives.get(surface)

  if (mine === undefined) {
    const fresh: Life = { live: begin(doing, everyoneFrom(everyone), arrives, most, chosen, Date.now(), dials), view: { room, isOnRight, style, isPlain, rows, isUp, moves }, low: 0 }
    fresh.live.isInTerminal = style !== undefined
    if (isUp === true && !holdsStill(surface, fresh.view)) fresh.low = HEIGHT
    const { live } = fresh
    mine = fresh
    lives.set(surface, fresh)
    let drawn = ''
    let stood = 0
    let age = 0
    let frames = 0
    /** How high up he does best to stand, with what is there now. */
    const best = (): number => bestUp(surface.beneath, fresh.view.room, fresh.view.rows ?? ROWS, live.helpers.length > 0, fresh.view.isOnRight)
    const isOnTime = timekeeper(performance.now())
    const { tick: look, putOff } = lookout(surface)
    surface.every(FRAME_MS, () => {
      const now = performance.now()
      const isLate = !isOnTime(now)
      look(now)
      if (isLate && putsOffArriving(live)) return
      frames = (frames + 1) % FRAMES_PER_TICK
      // For the clock he has while he is out of usage.
      live.now = Date.now()
      const isStill = holdsStill(surface, fresh.view)
      play(live, frames, fresh.view.room, { isOnRight: fresh.view.isOnRight, isStill, isSeen: surface.isWindowFocused })
      const { low } = fresh
      if (fresh.view.isUp !== undefined) fresh.low = isStill ? 0 : Math.max(0, Math.min(HEIGHT, low + (fresh.view.isUp ? -RISES : RISES)))
      else if (fresh.view.style !== undefined) {
        age += 1
        if (fresh.perch === undefined || age <= SETTLES) fresh.perch = perched(best())
        else slide(fresh.perch, best(), isStill)
      }
      if (isLate) return
      // Between ticks there is only something new to draw while someone is on the move.
      const up = fresh.perch?.up ?? 0
      // What can go on for hours only has all of its pictures while somebody may be looking. In a terminal a swarm is only a number.
      const isLong = isTypingAway(live) || (isSwarming(live) && fresh.view.style === undefined)
      const isQuick = isMoving(live) || isGreeting(live) || (isLong && surface.isWindowFocused)
      if (frames !== 0 && !isQuick && up === stood && fresh.low === low) return
      const parts = lower(draw(live, fresh.view, isStill), fresh.low)
      const key = `${up} ${seen(parts, fresh.view)}`
      stood = up

      if (key !== drawn) {
        drawn = key
        surface.setState({ parts, view: fresh.view })
      }
    })
    surface.onPointer(event =>
      press(
        live,
        fresh.view.room,
        fresh.view.style === undefined ? unsized(event, sizeOf(live.dials)) : asInApp(event, fresh.view, fresh.perch),
        () => draw(live, fresh.view, holdsStill(surface, fresh.view)),
        () => {
          putOff()
          surface.post({ wardrobe: true })
        },
        fresh.view.isOnRight,
      ),
    )
  } else {
    hearAll(mine.live, doing, { everyone, most, chosen, dials })
    if (moves === true && holdsStill(surface, mine.view)) goOnMoving(mine.live)
  }

  // A resize moves his own left edge, so what was drawn for the old width is no use.
  mine.view = { room, isOnRight, style, isPlain, rows, isUp, moves }
  const last = surface.state
  const parts = last?.view.room === room && last.view.isOnRight === isOnRight && last.view.style === style ? last.parts : lower(draw(mine.live, mine.view, holdsStill(surface, mine.view)), mine.low)

  if (style !== undefined) {
    return (
      <Box flexDirection="column" width={columnsFor(room)} height={Math.max(ROWS, rows ?? ROWS)} paddingTop={overHim(mine.view, mine.perch)}>
        {cells(parts, room, style, isPlain, isOnRight).map(row => (
          <Box height={1}>
            {row.map(inked).map(({ text, ...colors }) => (
              <Text {...colors}>{text}</Text>
            ))}
          </Box>
        ))}
      </Box>
    )
  }
  // Everything he is made of has its place and its size in his own pixels, and only here is it said how large those are.
  const [perColumn, perRow] = [PER_COLUMN / sizeOf(mine.live.dials), PER_ROW / sizeOf(mine.live.dials)]

  return (
    <Box width={(WIDTH + room * HELPER_WIDTH) / perColumn} height={HEIGHT / perRow}>
      {fitting(parts).map(([x, y, across, down, color]) => (
        <Box
          position="absolute"
          left={short(x / perColumn)}
          top={short(y / perRow)}
          width={lengthOf(x / perColumn, (x + across) / perColumn, 0.003)}
          height={lengthOf(y / perRow, (y + down) / perRow, 0.001)}
          backgroundColor={color}
        />
      ))}
    </Box>
  )
}

export default withOwn(Clawd)
