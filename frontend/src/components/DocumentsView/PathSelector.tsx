import type { DocumentFile as PathItem } from '../../types/document'
import type { DocumentSelectionPatch } from './pathSelectionModel'
/**
 * PathSelector - Modal for selecting document paths to include in documents view
 *
 * @testid path-selector — Main container for the path selector modal
 * @testid path-checkbox-{path} — Checkbox for a specific path (e.g., path-checkbox-docs)
 * @testid path-selector-cancel — Cancel button
 * @testid path-selector-save — Save selection button
 * @testid path-selector-count — Display showing number of selected items
 */
import {
  ChevronDown,
  ChevronRight,
  File,
  Folder,
  Info,
  ListCollapse,
  ListTree,
} from 'lucide-react'
import * as React from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { getAllFolderPaths } from './documentTreeTraversal'
import { createDocumentSelectionPatch } from './pathSelectionModel'
import { usePathSelection } from './usePathSelection'

export type { DocumentSelectionPatch } from './pathSelectionModel'

interface PathSelectorProps {
  projectId: string
  /** Called with selected paths; optionally carries excludeFolders/maxDepth (MDT-168). */
  onPathsSelected: (patch: DocumentSelectionPatch) => void
  onCancel: () => void
}

export default function PathSelector({
  projectId,
  onPathsSelected,
  onCancel,
}: PathSelectorProps) {
  const { items, loading, loadError, draft, setDraft } = usePathSelection(projectId)
  const { selectedPaths, expandedPaths, maxDepth, ticketsPath, excludeFoldersText } = draft

  const toggleSelection = (
    path: string,
    _isFolder: boolean,
    _item?: PathItem,
  ) => {
    const newSelected = new Set(selectedPaths)

    // Simple toggle - don't auto-select/deselect children
    if (newSelected.has(path)) {
      newSelected.delete(path)
    }
    else {
      newSelected.add(path)
    }

    setDraft(current => ({ ...current, selectedPaths: newSelected }))
  }

  const getSafeTestId = (path: string) => {
    return path === './'
      ? 'root'
      : path.replace(/\//g, '-').replace(/^\./, 'root')
  }

  const toggleExpansion = (path: string) => {
    setDraft((current) => {
      const nextPaths = new Set(current.expandedPaths)

      if (nextPaths.has(path)) {
        nextPaths.delete(path)
      }
      else {
        nextPaths.add(path)
      }

      return { ...current, expandedPaths: nextPaths }
    })
  }

  const expandAll = () => {
    setDraft(current => ({ ...current, expandedPaths: new Set(getAllFolderPaths(items)) }))
  }

  const collapseAll = () => {
    setDraft(current => ({ ...current, expandedPaths: new Set() }))
  }

  const renderItem = (item: PathItem, depth = 0) => {
    const isSelected = selectedPaths.has(item.path)
    const isFolder = item.type === 'folder'
    const isExpanded = expandedPaths.has(item.path)
    const hasChildren = Boolean(item.children?.length)

    const hasSelectedChildren = Array.from(selectedPaths).some(
      path => path.startsWith(`${item.path}/`) && path !== item.path,
    )

    const safeTestId = getSafeTestId(item.path)

    return (
      <div key={item.path} style={{ marginLeft: `${depth * 20}px` }}>
        <div className="path-selector__row">
          {isFolder && hasChildren
            ? (
                <button
                  type="button"
                  onClick={() => toggleExpansion(item.path)}
                  className="path-selector__tree-toggle"
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${item.name}`}
                  data-testid={`path-toggle-${safeTestId}`}
                >
                  {isExpanded
                    ? (
                        <ChevronDown className="path-selector__icon" aria-hidden="true" />
                      )
                    : (
                        <ChevronRight className="path-selector__icon" aria-hidden="true" />
                      )}
                </button>
              )
            : (
                <span className="path-selector__tree-toggle-spacer" />
              )}
          <label
            className="path-selector__option"
            htmlFor={`checkbox-${item.path}`}
          >
            <input
              id={`checkbox-${item.path}`}
              type="checkbox"
              checked={isSelected}
              onChange={() =>
                toggleSelection(item.path, item.type === 'folder', item)}
              className="checkbox"
              data-testid={`path-checkbox-${safeTestId}`}
            />
            {isFolder
              ? (
                  <Folder
                    className="path-selector__icon path-selector__icon--muted"
                    aria-hidden="true"
                  />
                )
              : (
                  <File
                    className="path-selector__icon path-selector__icon--muted"
                    aria-hidden="true"
                  />
                )}
            <span
              className={cn(
                'path-selector__name',
                isFolder && 'path-selector__name--folder',
                hasSelectedChildren && 'path-selector__name--selected',
              )}
            >
              {item.name}
            </span>
          </label>
        </div>
        {isFolder
          && isExpanded
          && item.children?.map(child => renderItem(child, depth + 1))}
      </div>
    )
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className="documents-view__state">
          <div className="documents-view__state-loading">Loading file system...</div>
        </div>
      )
    }

    if (loadError) {
      return (
        <div className="path-selector__state path-selector__state--destructive">
          {loadError}
        </div>
      )
    }

    if (items.length === 0) {
      return (
        <div className="path-selector__state path-selector__state--muted">
          No selectable document paths found.
        </div>
      )
    }

    return (
      <div>
        <div className="path-selector__toolbar">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={expandAll}
            disabled={items.length === 0}
            data-testid="path-selector-expand-all"
          >
            <ListTree className="path-selector__icon" aria-hidden="true" />
            Expand all
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={collapseAll}
            disabled={items.length === 0}
            data-testid="path-selector-collapse-all"
          >
            <ListCollapse className="path-selector__icon" aria-hidden="true" />
            Collapse all
          </button>
        </div>
        <div className="path-selector__tree" data-testid="path-selector-tree">
          <div className="path-selector__tree-inner">{items.map(item => renderItem(item))}</div>
        </div>
      </div>
    )
  }

  const handleSave = () => {
    onPathsSelected(createDocumentSelectionPatch(selectedPaths, maxDepth, excludeFoldersText))
  }

  return (
    <div className="path-selector" data-testid="path-selector">
      {/* Fixed Header */}
      <div className="path-selector__header">
        <h3 className="path-selector__title">
          Select Document Paths
        </h3>
        <p className="path-selector__subtitle">
          Choose the files and folders you want to include in the documents
          view.
        </p>
        <div className="path-selector__options">
          <label
            className="path-selector__field"
            data-testid="path-selector-max-depth"
          >
            <span>Max depth:</span>
            <input
              type="number"
              disabled={loading}
              min={1}
              max={10}
              value={maxDepth}
              onChange={e =>
                setDraft({ ...draft, maxDepth: Math.min(10, Math.max(1, Number(e.target.value) || 5)) })}
              className="path-selector__field-input path-selector__field-input--num"
              aria-label="Document scan max depth (1 to 10)"
              data-testid="path-selector-max-depth-input"
            />
          </label>
          <label
            className="path-selector__field"
            data-testid="path-selector-exclude-folders"
          >
            <span>Exclude folders:</span>
            <input
              type="text"
              disabled={loading}
              value={excludeFoldersText}
              onChange={e => setDraft({ ...draft, excludeFoldersText: e.target.value })}
              placeholder="node_modules, dist"
              className="path-selector__field-input path-selector__field-input--text"
              aria-label="Folders to exclude from document discovery (comma separated)"
              data-testid="path-selector-exclude-folders-input"
            />
          </label>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="path-selector__info-btn"
                  aria-label="Ticket path exclusion details"
                  data-testid="path-selector-info"
                >
                  <Info className="path-selector__icon" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent
                className="path-selector__tooltip"
                data-testid="path-selector-info-tooltip"
              >
                <p>
                  {ticketsPath}
                  {' '}
                  is excluded automatically because it is the
                  ticket area.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Scrollable Content Area */}
      <ScrollArea type="hover" scrollHideDelay={600} className="path-selector__scroll">
        <div className="path-selector__body">{renderContent()}</div>
      </ScrollArea>

      {/* Fixed Footer */}
      <div className="path-selector__footer">
        <div className="path-selector__footer-row">
          <div
            className="path-selector__count"
            data-testid="path-selector-count"
          >
            {selectedPaths.size}
            {' '}
            item
            {selectedPaths.size !== 1 ? 's' : ''}
            {' '}
            selected
          </div>
          <div className="path-selector__actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onCancel}
              data-testid="path-selector-cancel"
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={loading || selectedPaths.size === 0}
              data-testid="path-selector-save"
            >
              Save Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
