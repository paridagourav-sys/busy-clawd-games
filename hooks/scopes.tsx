import type { EngineInterface } from 'claude-code'

import type { Everyone, Scope } from '../types'
import { framed } from './framed'
import { switchPlaces, usePlace } from './places'
import type { Standing } from './places'
import { boxAt, marked } from './playbill'
import type { Drawn, Plain } from './playbill'

/**
 * The panel on the Cosmetics side that says for which sessions they are being dressed. It is one tick until somebody wants more than
 * that. Then there is a box for all sessions, for this folder and for this session: the one with the frame is the one being
 * dressed, and the last two have a tick of their own that has it count. Only one of them counts, so only one is ever ticked.
 */

type Row = { scope: Scope; title: string; name?: string; isEdited: boolean; edit: () => Promise<unknown>; use?: { isUsed: boolean; press: () => Promise<void> } }
export type Scopes = { isOn: boolean; flip: () => Promise<void>; rows: readonly Row[]; says?: string }

const MAIN = 'Costumes by folder and session'
const TITLES: Readonly<Record<Scope, string>> = { all: 'All sessions', folder: 'This folder', session: 'This session' }
/** Which of them is being dressed: the one that was clicked, if it is still there, or else the one that counts here. */
export const editedFrom = ({ isOn, here, counts }: Standing, clicked?: Scope): Scope => {
  if (!isOn) return 'all'

  return clicked === 'folder' && here.folder === undefined ? counts : clicked === 'session' && here.session === undefined ? counts : (clicked ?? counts)
}
/** What isn't plain from the ticks: that it isn't in use yet, or that here something else counts. */
const saysOf = ({ isOn, counts, folder }: Standing, edited: Scope): string | undefined => {
  if (!isOn) return undefined
  if (edited === counts) return undefined
  if (edited === 'session') return 'Tick Use to have them wear this in this session.'
  if (edited === 'folder') return folder?.isUsed === true ? 'Other sessions in this folder wear this. Tick Use to have it here too.' : 'Tick Use to have them wear this in every session in this folder.'

  return `Here they wear what you picked for ${counts === 'folder' ? 'this folder' : 'this session'}.`
}
/** `wears` is what they are to have on for a scope that is used before anything was picked for it. */
export function scopesOf($: EngineInterface, standing: Standing, edited: Scope, wears: Everyone, edit: (scope: Scope) => Promise<unknown>): Scopes {
  const { isOn, here } = standing
  const row = (scope: Scope): Row => {
    const isUsed = standing.counts === scope

    return {
      scope,
      title: TITLES[scope],
      ...(scope === 'folder' && here.name !== undefined && { name: here.name }),
      isEdited: scope === edited,
      edit: () => edit(scope),
      ...(scope !== 'all' && { use: { isUsed, press: () => usePlace($, scope, !isUsed, wears) } }),
    }
  }
  const says = saysOf(standing, edited)

  return {
    isOn,
    flip: () => switchPlaces($, !isOn),
    rows: !isOn ? [] : (['all', 'folder', 'session'] as const).filter(scope => scope === 'all' || here[scope] !== undefined).map(row),
    ...(says !== undefined && { says }),
  }
}

// ---- As a list ----

const ticked = (name: string, isOn: boolean): string => `[${isOn ? 'x' : ' '}] ${name}`
export const listScopes = ({ Box, Button, Text }: Plain, { isOn, flip, rows, says }: Scopes) => (
  <Box flexDirection="column">
    <Button key="scopes" plain label={ticked(MAIN, isOn)} onPress={flip} />
    {isOn && (
      <Box flexWrap="wrap" columnGap={2}>
        {rows.map(({ scope, title, isEdited, edit }) => (
          <Button key={`scope-${scope}`} plain label={marked(title, isEdited)} onPress={edit} />
        ))}
      </Box>
    )}
    {isOn && (
      <Box flexWrap="wrap" columnGap={2}>
        {rows.map(({ scope, use }) => use !== undefined && <Button key={`use-${scope}`} plain label={ticked(scope === 'folder' ? 'Use in this folder' : 'Use in this session', use.isUsed)} onPress={use.press} />)}
      </Box>
    )}
    {says !== undefined && <Text dimColor>{says}</Text>}
  </Box>
)

// ---- With pictures ----

/** From so many columns on it stands to the left of them, and it is so wide there. */
export const BESIDE = 96
export const PANEL = 26
/** How wide a box is when they are in a row above them. */
const [WIDE, NARROW] = [19, 11.5] as const
export const drawScopes = ({ Box, Button, Svg, Text }: Drawn, { isOn, flip, rows, says }: Scopes, { isBeside, isNarrow }: { isBeside: boolean; isNarrow: boolean }) => {
  const tick = (key: string, label: string, name: string, is: boolean, press: () => Promise<void>) => (
    <Button key={key} plain label={is ? `${label}, ticked` : label} onPress={press}>
      <Box alignItems="center" columnGap={0.7}>
        {framed({ Box, Svg }, boxAt(is))}
        <Text size="footnote" dimColor={!is}>
          {name}
        </Text>
      </Box>
    </Button>
  )
  const width = isBeside ? PANEL - 7 : isNarrow ? NARROW : WIDE

  return (
    <Box flexDirection="column" alignItems={isBeside ? 'flex-start' : 'center'} rowGap={0.6} marginBottom={isBeside ? 0 : 1}>
      {tick('scopes', MAIN, MAIN, isOn, flip)}
      {isOn && (
        <Box {...(isBeside ? { flexDirection: 'column' } : { justifyContent: 'center', alignItems: 'flex-start' })} gap={isNarrow ? 0.4 : 0.75}>
          {rows.map(({ scope, title, name, isEdited, edit, use }) => (
            <Box {...(isBeside ? { alignItems: 'center', columnGap: 0.9 } : { flexDirection: 'column', alignItems: 'center', rowGap: 0.4 })}>
              <Button key={`scope-${scope}`} plain label={isEdited ? `${title}, being dressed` : title} onPress={edit}>
                <Box width={width} minHeight={2.6} flexDirection="column" alignItems="center" justifyContent="center" borderStyle="round" borderColor={isEdited ? 'claude' : 'subtle'} paddingX={0.5} paddingY={0.2}>
                  <Text size="footnote" weight="medium" dimColor={!isEdited}>
                    {title}
                  </Text>
                  {name !== undefined && (
                    <Text size="caption" dimColor wrap="truncate-middle">
                      {name}
                    </Text>
                  )}
                </Box>
              </Button>
              {use !== undefined && tick(`use-${scope}`, `Use what is picked for ${scope === 'folder' ? 'this folder' : 'this session'}`, 'Use', use.isUsed, use.press)}
            </Box>
          ))}
        </Box>
      )}
      {/* It has its place whether there is anything to say or not, so that nothing under it moves. */}
      {isOn && (
        <Box minHeight={1.2} {...(isBeside && { width: PANEL })}>
          <Text size="caption" dimColor>
            {says ?? ''}
          </Text>
        </Box>
      )}
    </Box>
  )
}
