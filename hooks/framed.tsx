import type { Elements } from 'claude-code'

export type Picture = { source: string; width: number; height: number }
/** How wide a column of the app is, and how high a row, in pixels. */
export const [COLUMN, ROW] = [8, 20] as const

/**
 * A picture in his window, in a frame that is as large as it is. The app draws the whole window again at every row that is scrolled past, and
 * takes the pictures out of the old one before the new one is there. Without a frame the page is shorter for that moment, and whoever is
 * scrolling is thrown back.
 */
export const framed = ({ Box, Svg }: Pick<Elements['desktop'], 'Box' | 'Svg'>, { source, width, height }: Picture) => (
  <Box minWidth={width / COLUMN} minHeight={height / ROW} justifyContent="center">
    <Svg source={source} width={width} height={height} alt="" />
  </Box>
)
