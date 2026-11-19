import type { PickerRow } from './ticketDocumentPickerRows'
import { useCallback, useMemo, useState } from 'react'
import { compactPickerRows } from './compactPickerRows'
import { filterPickerRows } from './ticketDocumentPickerRows'

/** Owner-local disclosure state; search retains only actual ancestors. */
export function useTicketDocumentPickerTree(allRows: PickerRow[], selectedPath: string | null, needle: string) {
  const presentationRows = useMemo(() => compactPickerRows(allRows), [allRows])
  const visibleRows = useMemo(() => filterPickerRows(presentationRows, needle), [presentationRows, needle])
  const selectedAncestors = useMemo(() => {
    const ancestors = new Set<string>()
    const index = presentationRows.findIndex(row => row.path === selectedPath || row.alternatePath === selectedPath)
    let depth = presentationRows[index]?.depth ?? 0
    for (let i = index - 1; i >= 0 && depth > 0; i--) {
      const row = presentationRows[i]
      if ((row.kind === 'folder' || row.disclosurePath) && row.depth < depth) {
        ancestors.add(row.disclosurePath ?? row.path)
        depth = row.depth
      }
    }
    return ancestors
  }, [selectedPath, presentationRows])
  const [overrides, setOverrides] = useState<Map<string, boolean>>(() => new Map())
  const isExpanded = useCallback((row: PickerRow) => overrides.get(row.disclosurePath ?? row.path) ?? selectedAncestors.has(row.disclosurePath ?? row.path), [overrides, selectedAncestors])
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
  const setAllExpanded = useCallback((expanded: boolean) => {
    setOverrides(new Map(presentationRows.filter(row => row.kind === 'folder' || row.disclosurePath).map(row => [row.disclosurePath ?? row.path, expanded])))
  }, [presentationRows])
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
      if ((row.kind === 'folder' || row.disclosurePath) && !isExpanded(row))
        collapsedDepth = row.depth
    }
    return result
  }, [visibleRows, isExpanded, needle])
  return { visibleRows, displayRows, isExpanded, toggleFolder, setAllExpanded, revealSelection, reset }
}
