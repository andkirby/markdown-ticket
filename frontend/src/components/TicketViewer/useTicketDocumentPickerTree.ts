import type { PickerRow } from './ticketDocumentPickerRows'
import { useCallback, useMemo, useState } from 'react'
import { filterPickerRows } from './ticketDocumentPickerRows'

/** Owner-local disclosure state; search retains only actual ancestors. */
export function useTicketDocumentPickerTree(allRows: PickerRow[], selectedPath: string | null, needle: string) {
  const visibleRows = useMemo(() => filterPickerRows(allRows, needle), [allRows, needle])
  const selectedAncestors = useMemo(() => {
    const ancestors = new Set<string>()
    const index = allRows.findIndex(row => row.path === selectedPath || row.alternatePath === selectedPath)
    let depth = allRows[index]?.depth ?? 0
    for (let i = index - 1; i >= 0 && depth > 0; i--) {
      if (allRows[i].kind === 'folder' && allRows[i].depth < depth) {
        ancestors.add(allRows[i].path)
        depth = allRows[i].depth
      }
    }
    return ancestors
  }, [selectedPath, allRows])
  const [overrides, setOverrides] = useState<Map<string, boolean>>(() => new Map())
  const isExpanded = useCallback((row: PickerRow) => overrides.get(row.path) ?? selectedAncestors.has(row.path), [overrides, selectedAncestors])
  const toggleFolder = useCallback((path: string) => {
    setOverrides((previous) => {
      const next = new Map(previous)
      next.set(path, !(next.get(path) ?? selectedAncestors.has(path)))
      return next
    })
  }, [selectedAncestors])
  const revealSelection = useCallback(() => {
    setOverrides((previous) => {
      const next = new Map(previous)
      selectedAncestors.forEach(path => next.delete(path))
      return next
    })
  }, [selectedAncestors])
  const reset = useCallback(() => setOverrides(new Map()), [])
  const displayRows = useMemo(() => {
    if (needle.trim())
      return visibleRows
    const result: PickerRow[] = []
    let collapsedDepth: number | null = null
    for (const row of visibleRows) {
      if (collapsedDepth !== null && row.depth > collapsedDepth)
        continue
      collapsedDepth = null
      result.push(row)
      if (row.kind === 'folder' && !isExpanded(row))
        collapsedDepth = row.depth
    }
    return result
  }, [visibleRows, isExpanded, needle])
  return { visibleRows, displayRows, isExpanded, toggleFolder, revealSelection, reset }
}
