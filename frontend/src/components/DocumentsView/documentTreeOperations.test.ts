import type { DocumentFile } from '../../types/document'
import { describe, expect, it } from 'bun:test'
import { applyDocumentFavorites, getFavoriteDocuments, toggleDocumentFavorite } from './documentFavorites'
import { projectDocumentTree } from './documentTreeProjection'
import { collectDocumentFiles, findDocumentByPath, getAllFolderPaths, getAncestorFolderPaths, getLocateExpansionPaths } from './documentTreeTraversal'
import { collectAncestorPaths, createDocumentSelectionPatch, readPathSelection } from './pathSelectionModel'

const files: DocumentFile[] = [{ name: 'docs', path: 'docs', type: 'folder', children: [
  { name: 'b.md', title: 'Alpha guide', path: 'docs/b.md', type: 'file', dateCreated: '2026-01-01' },
  { name: 'a.md', path: 'docs/a.md', type: 'file', dateCreated: '2026-02-01' },
  { name: 'nested', path: 'docs/nested', type: 'folder', children: [{ name: 'c.md', path: 'docs/nested/c.md', type: 'file' }] },
] }]

describe('Derived document tree policy', () => {
  it('preserves source order and identity for lookup, and distinguishes locate from selected ancestors', () => {
    expect(collectDocumentFiles(files).map(file => file.path)).toEqual(['docs', 'docs/b.md', 'docs/a.md', 'docs/nested', 'docs/nested/c.md'])
    expect(findDocumentByPath(files, 'docs/a.md')).toBe(files[0].children![1])
    expect(findDocumentByPath(files, 'missing')).toBeNull()
    expect(getAllFolderPaths(files)).toEqual(['docs', 'docs/nested'])
    expect(getAncestorFolderPaths(files, 'docs/nested')).toEqual(['docs'])
    expect(getLocateExpansionPaths(files, 'docs/nested')).toEqual(['docs', 'docs/nested'])
    expect(getAncestorFolderPaths(files, 'missing')).toEqual([])
  })

  it('applies AND terms across name/title/path and retains an explicitly matching empty folder', () => {
    const filtered = projectDocumentTree(files, 'ALPHA docs', { sortBy: 'name', sortDirection: 'asc' })
    expect(filtered[0].children!.map(file => file.name)).toEqual(['b.md'])
    const folder = projectDocumentTree(files, 'nested', { sortBy: 'name', sortDirection: 'asc' })
    expect(folder[0].children![0].path).toBe('docs/nested')
    expect(projectDocumentTree(files, 'unmatched', { sortBy: 'name', sortDirection: 'asc' })).toEqual([])
  })

  it('sorts nested copies by title or date without mutating the authoritative inventory', () => {
    const snapshot = JSON.stringify(files)
    const titles = projectDocumentTree(files, '', { sortBy: 'title', sortDirection: 'asc' })
    expect(titles[0].children!.map(file => file.name)).toEqual(['a.md', 'b.md', 'nested'])
    const dates = projectDocumentTree(files, '', { sortBy: 'created', sortDirection: 'desc' })
    expect(dates[0].children!.map(file => file.name)).toEqual(['a.md', 'b.md', 'nested'])
    expect(JSON.stringify(files)).toBe(snapshot)
  })

  it('projects favorite metadata on all nodes while retaining content and original tree', () => {
    const items = [{ path: 'docs', type: 'folder' as const, favoritedAt: '2026-01-01' }, { path: 'docs/b.md', type: 'file' as const, favoritedAt: '2026-02-01' }]
    const projected = applyDocumentFavorites(files, items)
    expect(getFavoriteDocuments(projected).map(file => file.path)).toEqual(['docs/b.md', 'docs'])
    expect(projected[0].children![0].title).toBe('Alpha guide')
    expect(files[0].favorite).toBeUndefined()
    expect(toggleDocumentFavorite(items, files[0]).map(item => item.path)).toEqual(['docs/b.md'])
  })

  it('decodes field-level legacy fallbacks and creates the existing document patch', () => {
    const draft = readPathSelection({ config: { project: { ticketsPath: 'tickets', document: { maxDepth: 9 } }, document: { paths: ['docs/nested'], excludeFolders: ['tickets', 'docs/CRs', 'dist'] } } })
    expect([...draft.selectedPaths]).toEqual(['docs/nested'])
    expect([...draft.expandedPaths]).toEqual(['docs'])
    expect(draft.maxDepth).toBe(9)
    expect(draft.excludeFoldersText).toBe('dist')
    expect(collectAncestorPaths(['./', 'docs/nested/', 'docs/nested/c.md'])).toEqual(['docs', 'docs/nested'])
    expect(createDocumentSelectionPatch(draft.selectedPaths, draft.maxDepth, 'dist, build')).toEqual({ paths: ['docs/nested'], maxDepth: 9, excludeFolders: ['dist', 'build'] })
  })
})
