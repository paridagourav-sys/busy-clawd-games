import type { On } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import { COLUMN, ROW } from './framed'
import { test } from './patient'

// The app takes the pictures out of his window for a moment whenever it draws it again, which it does at every row that is scrolled past. The page
// has to stay as high without them, or whoever is scrolling is thrown back (2026-12-31).

const engine = (on: On): void => {
  mock.clock(on, { now: 1_000_000 })
  on('agent.list', () => ({ value: [] }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
}

for (const bodyColumns of [38, 67, 110]) {
  test(`every picture in his window has a frame of its own size, ${bodyColumns} columns wide`, async ($, on) => {
    engine(on)
    const ui = await $.ui.mount({
      plugin: 'busy-clawd-games',
      component: 'Pane',
      requestId: 'wardrobe',
      props: { title: 'Clawd’s wardrobe', isFocused: false, bodyColumns, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
      surface: 'desktop',
    } as never)
    for (const key of ['tab-crews', 'tab-hat', 'tab-character', 'tab-schedule', 'plan-add', 'side-animations', 'kind-silly']) {
      if ((await ui.find({ key })) === undefined) throw new Error(`There is no ${key} to press.`)
      await ui.press({ key })
      const pictures = (await ui.findAll({ type: 'Svg' })).map(({ props }) => [Number(props.width) / COLUMN, Number(props.height) / ROW])
      const frames = (await ui.findAll({ type: 'Box' })).filter(({ props }) => props.minWidth !== undefined && props.minHeight !== undefined).map(({ props }) => [props.minWidth, props.minHeight])
      expect(pictures.length).toBeGreaterThan(0)
      expect(frames).toEqual(pictures)
    }
    await ui.unmount()
  })
}
