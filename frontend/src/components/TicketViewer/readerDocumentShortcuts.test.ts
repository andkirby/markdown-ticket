import { describe, expect, it } from 'bun:test'
import { fitReaderShortcuts, readerDocumentShortcuts } from './readerDocumentShortcuts'
import { flattenPickerRows } from './ticketDocumentPickerRows'

const rows = flattenPickerRows([
  { name: 'requirements', kind: 'file', children: [], filePath: 'ABC-003/requirements.md' },
  { name: 'tasks', kind: 'file', children: [], filePath: 'ABC-003/tasks.md' },
  { name: 'review', kind: 'file', children: [], filePath: 'ABC-003/notes/review.md' },
  { name: 'uat', kind: 'file', children: [], filePath: 'ABC-003/uat.md' },
])
const pins = [{ path: 'requirements.md', label: 'Reqs' }, { path: 'tasks.md' }, { path: 'uat.md' }]
const labels = (items: ReturnType<typeof readerDocumentShortcuts>) => items.map(item => item.row.path)

describe('reader shortcut model', () => {
  it('matches case-sensitive canonical files in global order and skips absent pins', () => {
    const result = readerDocumentShortcuts(rows, [{ path: 'missing.md' }, { path: 'TASKS.md' }, ...pins], 'ABC-003')
    expect(labels(result)).toEqual(['main', 'requirements', 'tasks', 'uat', 'review'])
    expect(result[1].label).toBe('Reqs')
    expect(result[1].fullLabel).toBe('Requirements')
    expect(result[4].fullLabel).toBe('Notes / Review')
  })

  it('supports no optional pins and disambiguates equal labels through full paths', () => {
    expect(readerDocumentShortcuts(rows, [], 'ABC-003').filter(item => item.pinned)).toEqual([])
    const result = readerDocumentShortcuts(rows, [{ path: 'requirements.md', label: 'Work' }, { path: 'tasks.md', label: 'Work' }], 'ABC-003')
    expect(result[1].label).toBe(result[2].label)
    expect(result[1].relativePath).not.toBe(result[2].relativePath)
  })

  it('compresses before removing pins, preserving a leading prefix and one late current slot', () => {
    const shortcuts = readerDocumentShortcuts(rows, pins, 'ABC-003')
    const widths = new Map(shortcuts.map(item => [item.row.path, { expanded: 100, compact: 60 }]))
    expect(fitReaderShortcuts(shortcuts, 'uat', 244, widths, 0).visible.map(item => item.row.path)).toEqual(['main', 'requirements', 'tasks', 'uat'])
    const narrow = fitReaderShortcuts(shortcuts, 'uat', 180, widths, 0)
    expect(narrow.compact).toBe(true)
    expect(labels(narrow.visible)).toEqual(['main', 'requirements', 'uat'])
    expect(labels(fitReaderShortcuts(shortcuts, 'review', 120, widths, 0).visible)).toEqual(['main', 'review'])
    expect(labels(fitReaderShortcuts(shortcuts, 'uat', 60, widths, 0).visible)).toEqual(['uat'])
  })

  it('never skips a wide early pin to expose a later narrow pin', () => {
    const shortcuts = readerDocumentShortcuts(rows, pins, 'ABC-003')
    const widths = new Map(shortcuts.map(item => [item.row.path, { expanded: 50, compact: item.row.path === 'requirements' ? 200 : 50 }]))
    // A full natural layout does not fit; a failed compact prefix cannot skip Requirements.
    widths.forEach((value) => {
      value.expanded = 200
    })
    expect(labels(fitReaderShortcuts(shortcuts, 'main', 155, widths, 4).visible)).toEqual(['main'])
  })

  it('uses recent visits to choose tabs and source order to place them', () => {
    const shortcuts = readerDocumentShortcuts(rows, pins.slice(0, 2), 'ABC-003', ['uat.md', 'notes/review.md'])
    const widths = new Map(shortcuts.map(item => [item.row.path, { expanded: 60, compact: 60 }]))
    expect(labels(fitReaderShortcuts(shortcuts, 'uat', 360, widths, 0).visible)).toEqual(['main', 'requirements', 'tasks', 'review', 'uat'])
    expect(labels(fitReaderShortcuts(shortcuts, 'main', 240, widths, 0).visible)).toEqual(['main', 'requirements', 'tasks', 'uat'])
    expect(labels(fitReaderShortcuts(shortcuts, 'review', 240, widths, 0).visible)).toEqual(['main', 'requirements', 'tasks', 'review'])
  })
})
