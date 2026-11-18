import type { ConfigSelectorDescriptor } from '../../config/configApiClient'
import { describe, expect, it } from 'bun:test'
import {
  permittedSettings,
  searchSettings,
  settingsCategories,
} from './catalog'

function descriptor(
  selector: string,
  exposure = 'editable',
): ConfigSelectorDescriptor {
  return {
    selector,
    exposure,
    scope: 'user',
    ownerSurface: 'settings',
    validation: 'Prose is deliberately not a type.',
    value: false,
  }
}
describe('Settings presentation catalog', () => {
  it('keeps the accepted category order', () => {
    expect(settingsCategories.map(value => value.label)).toEqual([
      'General',
      'Appearance',
      'Board & reading',
      'Links & previews',
      'Projects',
      'Access',
      'System',
    ])
  })
  it('filters privileged metadata before search and counts', () => {
    const entries = permittedSettings(
      false,
      [descriptor('links.enableHoverPreviews')],
      true,
    )
    expect(searchSettings(entries, 'hover')).toEqual([])
    expect(searchSettings(entries, 'named')).toEqual([])
    expect(entries.every(value => value.scope === 'This browser')).toBe(true)
  })
  it('uses descriptor exposure, not prose, for permitted scalar rows', () => {
    const entries = permittedSettings(
      true,
      [
        descriptor('links.enableHoverPreviews'),
        descriptor('ui.ticketKey.typeIconNearKey', 'fileOnly'),
        descriptor('updates.enabled', 'guarded'),
      ],
      false,
    )
    expect(searchSettings(entries, 'hover')[0].control).toBe('boolean')
    expect(searchSettings(entries, 'typeIconNearKey')).toEqual([])
    expect(searchSettings(entries, 'updates.enabled')).toEqual([])
  })
  it('ranks exact legacy selector aliases before descriptive matches', () => {
    const entries = permittedSettings(
      true,
      [
        descriptor('ui.ticketKey.typeIconNearKey'),
        descriptor('ui.reader.pinnedDocuments'),
      ],
      false,
    )
    expect(
      searchSettings(entries, 'ui.ticketKey.typeIconNearKey')[0].label,
    ).toBe('Type icon beside ticket key')
    expect(searchSettings(entries, 'Markdown density')[0].key).toBe(
      'markdownDensity',
    )
    expect(searchSettings(entries, 'pinned tabs')[0].key).toBe(
      'ui.reader.pinnedDocuments',
    )
  })
  it('keeps scope filtering explicit without widening empty results', () => {
    const entries = permittedSettings(
      true,
      [descriptor('links.enableHoverPreviews')],
      true,
    )
    expect(searchSettings(entries, 'hover', 'This browser')).toEqual([])
    expect(searchSettings(entries, 'hover', 'All projects')).toHaveLength(1)
  })
})
