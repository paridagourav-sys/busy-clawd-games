import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderSurface } from 'claude-code'

import type { Fullscreen } from '../types'
import { fullscreenFrom } from './fullscreen'
import { holds, keeper } from './keeper'
import type { Access } from './keeper'

/**
 * Whether he is there in VS Code's chat panel. As in a terminal's fullscreen layout he is, until somebody sends him away, in his
 * wardrobe or with `/clawd off`. It is kept by itself, as somebody may want him in one of the two and not in the other.
 */
const editor = atom({ plugin: 'busy-clawd-games', key: 'editor' } as const, null as Fullscreen | null)
const kept = keeper({ from: fullscreenFrom })
function held($: EngineInterface): Access<Fullscreen> {
  return holds($, 'editor', () => read($, editor), latest => update($, editor, latest))
}

/** Sends him away from there, or has him back. */
export async function keepEditor($: EngineInterface, which: Fullscreen): Promise<void> {
  await kept.keep(held($), fullscreenFrom(which))
}
/** Which it is now. The store is waited for the first time, or he would turn up for a moment where he was sent away. */
export async function editorNow($: EngineInterface): Promise<Fullscreen> {
  return kept.now(held($))
}
export async function lookAtEditor($: EngineInterface): Promise<void> {
  await kept.lookAgain(held($))
}
/** Whether this session is in VS Code. It isn't said as one starts, only once something is drawn there. */
export async function isInEditor($: EngineInterface): Promise<boolean> {
  return (await $.session.surfaces().catch((): RenderSurface[] => [])).includes('vscode')
}
