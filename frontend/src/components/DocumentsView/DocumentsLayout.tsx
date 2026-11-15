import type { Layout, PanelImperativeHandle } from 'react-resizable-panels'
import type { DocumentFavItem } from '../../config/documentFavs'
import type { SortMenuAttribute } from '../SortMenu'
import type { DocumentFile, FileTreeHandle } from './FileTree'
import {
  ALargeSmall,
  Calendar1,
  CalendarClock,
  Crosshair,
  FileText,
  FileX,
  ListCollapse,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
} from 'lucide-react'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { authFetch } from '@/auth/authFetch'
import { Modal } from '@/components/ui/Modal'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useDocumentTree } from '@/hooks/useDocumentTree'
import { applyConfig } from '../../config/configApiClient'
import { saveDocumentFavs } from '../../config/documentFavs'
import {
  addRecentDocument,
  getDocumentNavigationPreferences,
  sanitizeDocumentNavigationPreferences,
  setDocumentNavigationPreferences,
} from '../../config/documentNavigation'
import {
  getDocumentSortPreferences,
  setDocumentSortPreferences,
} from '../../config/documentSorting'
import {
  formatDocumentPageTitle,
  PageTitlePriority,
  usePageTitle,
} from '../../hooks/usePageTitle'
import { useEventBus } from '../../services/eventBus'
import { SortMenu } from '../SortMenu'
import { useSortVariantByContainer } from '../SortMenu/useSortVariantByContainer'
import {
  resolveDocumentFilenameTabs,
  resolveFilenameTabFallback,
} from './documentFilenameTabModel'
import DocumentFilenameTabs from './DocumentFilenameTabs'
import FavDocuments from './FavDocuments'
import FileTree from './FileTree'
import HtmlSandboxViewer from './HtmlSandboxViewer'
import MarkdownViewer from './MarkdownViewer'
import PathSelector from './PathSelector'
import RecentDocuments from './RecentDocuments'

interface DocumentsLayoutProps {
  projectId: string
  canWrite?: boolean
}

const DOCUMENT_NAVIGATION_PANEL_MIN_SIZE = 18

/** Sort attributes for the navigation toolbar (icon map: sort-menu.spec.md). */
const DOCUMENT_SORT_ATTRIBUTES: SortMenuAttribute[] = [
  { name: 'name', label: 'Filename', icon: FileText, defaultDirection: 'asc' },
  { name: 'title', label: 'Title', icon: ALargeSmall, defaultDirection: 'asc' },
  { name: 'created', label: 'Created', icon: Calendar1, defaultDirection: 'desc' },
  { name: 'modified', label: 'Updated', icon: CalendarClock, defaultDirection: 'desc' },
]
const DOCUMENT_NAVIGATION_PANEL_MAX_SIZE = 45
const DOCUMENT_NAVIGATION_PANEL_COLLAPSED_SIZE = 0
const DOCUMENT_NAVIGATION_PANEL_ID = 'documents-navigation'

export default function DocumentsLayout({
  projectId,
  canWrite = true,
}: DocumentsLayoutProps) {
  const { projectCode } = useParams<{ projectCode: string }>()
  const [searchParams] = useSearchParams()
  const pathParams = useParams<{ '*': string }>()
  const pathFromRoute = pathParams['*']
  const documentTree = useDocumentTree(projectId)
  const { files, setFiles } = documentTree
  const loading = !files.length && (documentTree.status === 'idle' || documentTree.status === 'loading')
  const noDocumentPathsConfigured = documentTree.status === 'unavailable'
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [showPathSelector, setShowPathSelector] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const favoriteIntentRef = useRef<{ projectId: string, items: DocumentFavItem[] } | null>(null)
  const favoriteWriteRef = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => {
    favoriteIntentRef.current = null
  }, [projectId])
  const [documentRefreshToken, setDocumentRefreshToken] = useState(0)
  const [selectedFileDeleted, setSelectedFileDeleted] = useState(false)
  const [viewerUpdateState, setViewerUpdateState] = useState<
    'idle' | 'updated' | 'syncing'
  >('idle')
  const [navigationPreferences, setNavigationPreferences] = useState(() =>
    getDocumentNavigationPreferences(projectId),
  )

  // Load sort preferences from localStorage on mount
  const savedPreferences = getDocumentSortPreferences(projectId)
  const [sortBy, setSortBy] = useState<
    'name' | 'title' | 'created' | 'modified'
  >(savedPreferences.sortBy)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(
    savedPreferences.sortDirection,
  )
  // SortMenu variant tracks the resizable navigation panel width (spec:
  // sort-menu.spec.md — container-driven, not viewport-driven).
  const { ref: sortVariantRef, variant: sortVariant } = useSortVariantByContainer()

  // Refs to store timeout IDs for cleanup
  const sortByTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sortDirectionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )
  const selectedFileTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )
  const errorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const updateStateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )
  const navigationPanelRef = useRef<PanelImperativeHandle | null>(null)
  const selectedFileRef = useRef<string | null>(null)
  const fileTreeRef = useRef<FileTreeHandle>(null)
  const routeFileSource = pathFromRoute || searchParams.get('file')
  const selectionLifetimeRef = useRef({ projectId, routeFileSource, selectedFile, active: true })
  if (selectionLifetimeRef.current.projectId !== projectId
    || selectionLifetimeRef.current.routeFileSource !== routeFileSource
    || selectionLifetimeRef.current.selectedFile !== selectedFile) {
    selectionLifetimeRef.current = { projectId, routeFileSource, selectedFile, active: true }
  }

  useEffect(() => {
    selectionLifetimeRef.current = { ...selectionLifetimeRef.current, active: true }
    return () => {
      selectionLifetimeRef.current.active = false
    }
  }, [])

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      sortByTimeoutRef.current && clearTimeout(sortByTimeoutRef.current)
      sortDirectionTimeoutRef.current
      && clearTimeout(sortDirectionTimeoutRef.current)
      selectedFileTimeoutRef.current
      && clearTimeout(selectedFileTimeoutRef.current)
      errorTimeoutRef.current && clearTimeout(errorTimeoutRef.current)
      updateStateTimeoutRef.current
      && clearTimeout(updateStateTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    selectedFileRef.current = selectedFile
    setSelectedFileDeleted(false)
    setViewerUpdateState('idle')
  }, [selectedFile])

  useEffect(() => {
    setNavigationPreferences(getDocumentNavigationPreferences(projectId))
  }, [projectId])

  const persistNavigationPreferences = useCallback(
    (preferences: typeof navigationPreferences) => {
      setDocumentNavigationPreferences(projectId, preferences)
      setNavigationPreferences(preferences)
    },
    [projectId],
  )

  // Persist the panel layout once when a resize/collapse/expand settles — NOT on
  // every drag tick. react-resizable-panels fires `onLayoutChanged` only after a
  // drag ends (pointer release) or an imperative collapse/expand; persisting on the
  // per-tick `Panel.onResize` instead re-rendered the layout mid-drag and caused the
  // jittery resize. See MDT note + react-resizable-panels.d.ts (Group.onLayoutChanged).
  // `layout` maps panel id → percentage (0..100); the nav panel's share is what we keep.
  const handleNavigationLayoutChanged = useCallback(
    (layout: Layout) => {
      const size = layout[DOCUMENT_NAVIGATION_PANEL_ID]
      if (size === undefined)
        return

      const isCollapsed
        = size <= DOCUMENT_NAVIGATION_PANEL_COLLAPSED_SIZE + 1
      persistNavigationPreferences({
        ...navigationPreferences,
        navigationPanelCollapsed: isCollapsed,
        navigationPanelSize: isCollapsed
          ? navigationPreferences.navigationPanelSize
          : size,
      })
    },
    [navigationPreferences, persistNavigationPreferences],
  )

  const handleToggleNavigationPanel = useCallback(() => {
    // Imperative collapse/expand fires onLayoutChanged, which persists the real
    // resulting layout — so we don't persist here (avoids intent-vs-result races).
    if (navigationPreferences.navigationPanelCollapsed) {
      navigationPanelRef.current?.expand()
    }
    else {
      navigationPanelRef.current?.collapse()
    }
  }, [navigationPreferences.navigationPanelCollapsed])

  // Helper to sanitize and validate relative path (blocks .. traversal)
  const sanitizePath = (relativePath: string): string | null => {
    // Decode URL encoding to catch encoded traversal attempts
    let decoded = relativePath
    try {
      decoded = decodeURIComponent(relativePath)
    }
    catch {
      console.warn('Invalid URL encoding blocked:', relativePath)
      return null
    }

    // Block path traversal attempts (including encoded variants)
    if (decoded.includes('..') || decoded.includes('%2e%2e')) {
      console.warn('Path traversal attempt blocked:', relativePath)
      return null
    }

    // Block absolute paths
    if (decoded.startsWith('/')) {
      console.warn('Absolute path attempt blocked:', relativePath)
      return null
    }

    // Normalize slashes
    return decoded.replace(/\/+/g, '/')
  }

  // Reset and load sort preferences when project changes
  useEffect(() => {
    const preferences = getDocumentSortPreferences(projectId)
    sortByTimeoutRef.current = setTimeout(() => {
      setSortBy(preferences.sortBy)
    }, 0)
    sortDirectionTimeoutRef.current = setTimeout(() => {
      setSortDirection(preferences.sortDirection)
    }, 0)
  }, [projectId])

  // Persist sort preferences to localStorage when they change
  useEffect(() => {
    setDocumentSortPreferences(projectId, { sortBy, sortDirection })
  }, [projectId, sortBy, sortDirection])

  // Initialize selected file from URL — prefer path-style route, fall back to query param
  useEffect(() => {
    // MDT-150: Support both path-style (/prj/MDT/documents/docs/file.md) and query-param (?file=...)
    const fileSource = pathFromRoute || searchParams.get('file')
    if (fileSource) {
      const sanitized = sanitizePath(fileSource)
      if (sanitized) {
        selectedFileTimeoutRef.current = setTimeout(() => {
          setSelectedFile(sanitized)
        }, 0)
      }
      else {
        selectedFileTimeoutRef.current = setTimeout(() => {
          setSelectedFile(null)
        }, 0)
        errorTimeoutRef.current = setTimeout(() => {
          setError('Invalid file path')
        }, 0)
      }
    }
    else {
      selectedFileTimeoutRef.current = setTimeout(() => {
        setSelectedFile(null)
      }, 0)
    }
  }, [pathFromRoute, searchParams])

  const loadDocuments = documentTree.refresh

  const showTransientUpdateState = useCallback(
    (state: 'updated' | 'syncing') => {
      setViewerUpdateState(state)
      if (updateStateTimeoutRef.current)
        clearTimeout(updateStateTimeoutRef.current)
      updateStateTimeoutRef.current = setTimeout(() => {
        setViewerUpdateState('idle')
      }, 2500)
    },
    [],
  )

  const selectFile = useCallback(
    (filePath: string) => {
      setSelectedFile(filePath)
      addRecentDocument(projectId, filePath)
      setNavigationPreferences(getDocumentNavigationPreferences(projectId))

      const encodedPath = filePath.split('/').map(encodeURIComponent).join('/')
      const basePath = window.location.pathname.split('/documents')[0]
      window.history.pushState(
        {},
        '',
        `${basePath}/documents?file=${encodedPath}`,
      )
    },
    [projectId],
  )

  useEventBus(
    'document:file:changed',
    useCallback(
      (event) => {
        if (event.payload.projectId !== projectId)
          return

        const currentSelectedFile = selectedFileRef.current
        const selectionLifetime = selectionLifetimeRef.current
        const selectedFileChanged
          = currentSelectedFile === event.payload.filePath

        loadDocuments()
          .then((nextFiles) => {
            if (selectionLifetimeRef.current !== selectionLifetime || !selectionLifetime.active)
              return
            if (
              !selectedFileChanged
              || event.payload.eventType !== 'unlink'
              || !currentSelectedFile
            ) {
              return
            }

            const fallbackFile = resolveFilenameTabFallback(
              nextFiles,
              currentSelectedFile,
            )
            if (fallbackFile) {
              selectFile(fallbackFile)
              return
            }

            setSelectedFileDeleted(true)
            setViewerUpdateState('idle')
          })
          .catch((error) => {
            console.error(
              'Failed to refresh documents after SSE update:',
              error,
            )
          })

        if (!selectedFileChanged)
          return

        if (event.payload.eventType === 'unlink') {
          setViewerUpdateState('idle')
          return
        }

        setSelectedFileDeleted(false)
        setDocumentRefreshToken(token => token + 1)
        showTransientUpdateState('updated')
      },
      [loadDocuments, projectId, selectFile, showTransientUpdateState],
    ),
    [loadDocuments, projectId, selectFile, showTransientUpdateState],
    'DocumentsLayout',
  )

  useEventBus(
    'sse:reconnected',
    useCallback(() => {
      showTransientUpdateState('syncing')
      loadDocuments().catch((error) => {
        console.error(
          'Failed to refresh documents after SSE reconnect:',
          error,
        )
      })
      if (selectedFileRef.current) {
        setSelectedFileDeleted(false)
        setDocumentRefreshToken(token => token + 1)
      }
    }, [loadDocuments, showTransientUpdateState]),
    [loadDocuments, showTransientUpdateState],
    'DocumentsLayout',
  )

  const collectPaths = useCallback((fileList: DocumentFile[]): string[] => {
    return fileList.flatMap(file => [
      file.path,
      ...(file.children ? collectPaths(file.children) : []),
    ])
  }, [])

  const collectFiles = useCallback(
    (fileList: DocumentFile[]): DocumentFile[] => {
      return fileList.flatMap(file => [
        file,
        ...(file.children ? collectFiles(file.children) : []),
      ])
    },
    [],
  )

  useEffect(() => {
    const eligiblePaths = collectPaths(files)
    if (eligiblePaths.length === 0)
      return

    const sanitized = sanitizeDocumentNavigationPreferences(
      navigationPreferences,
      eligiblePaths,
    )
    if (JSON.stringify(sanitized) !== JSON.stringify(navigationPreferences)) {
      persistNavigationPreferences(sanitized)
    }
  }, [
    collectPaths,
    files,
    navigationPreferences,
    persistNavigationPreferences,
    projectId,
  ])

  // Memoized filtered and sorted files
  const filteredFiles = useMemo(() => {
    let processedFiles = files

    // Apply filtering
    if (searchQuery.trim()) {
      const searchTerms = searchQuery.toLowerCase().trim().split(/\s+/)
      const filterFiles = (fileList: DocumentFile[]): DocumentFile[] => {
        return fileList.reduce((filtered: DocumentFile[], file) => {
          const fileName = file.name.toLowerCase()
          const fileTitle = file.title?.toLowerCase() || ''
          const filePath = file.path.toLowerCase()

          const matchesSearch = searchTerms.every(
            term =>
              fileName.includes(term)
              || fileTitle.includes(term)
              || filePath.includes(term),
          )

          if (file.type === 'folder') {
            // For folders, filter children and include folder if it has matching children
            const filteredChildren = filterFiles(file.children || [])
            if (filteredChildren.length > 0 || matchesSearch) {
              filtered.push({
                ...file,
                children: filteredChildren,
              })
            }
          }
          else if (matchesSearch) {
            // For files, include if it matches search
            filtered.push(file)
          }

          return filtered
        }, [])
      }

      processedFiles = filterFiles(processedFiles)
    }

    // Apply sorting
    const sortFiles = (fileList: DocumentFile[]): DocumentFile[] => {
      return fileList
        .map((file) => {
          if (file.type === 'folder' && file.children) {
            return {
              ...file,
              children: sortFiles(file.children),
            }
          }
          return file
        })
        .sort((a, b) => {
          let aValue: string
          let bValue: string

          if (sortBy === 'created' || sortBy === 'modified') {
            // Date-based sorting
            const aDate = sortBy === 'created' ? a.dateCreated : a.lastModified
            const bDate = sortBy === 'created' ? b.dateCreated : b.lastModified

            const aTime = aDate ? new Date(aDate).getTime() : 0
            const bTime = bDate ? new Date(bDate).getTime() : 0

            const comparison = aTime - bTime
            return sortDirection === 'asc' ? comparison : -comparison
          }
          else {
            // String-based sorting (name, title)
            switch (sortBy) {
              case 'title':
                aValue = a.title || a.name
                bValue = b.title || b.name
                break
              case 'name':
              default:
                aValue = a.name
                bValue = b.name
                break
            }

            const comparison = aValue
              .toLowerCase()
              .localeCompare(bValue.toLowerCase())
            return sortDirection === 'asc' ? comparison : -comparison
          }
        })
    }

    return sortFiles(processedFiles)
  }, [files, searchQuery, sortBy, sortDirection])

  // Helper function to find file by path in nested structure
  const findFileByPath = useCallback(
    (fileList: DocumentFile[], targetPath: string): DocumentFile | null => {
      const find = (items: DocumentFile[]): DocumentFile | null => {
        for (const file of items) {
          if (file.path === targetPath) {
            return file
          }
          if (file.children) {
            const found = find(file.children)
            if (found)
              return found
          }
        }
        return null
      }

      return find(fileList)
    },
    [],
  )

  const applyFavItemsToFiles = useCallback(
    (
      fileList: DocumentFile[],
      favItems: Array<Pick<DocumentFile, 'path' | 'type' | 'favoritedAt'>>,
    ): DocumentFile[] => {
      const favs = new Map(favItems.map(item => [item.path, item]))

      return fileList.map((file) => {
        const fav = favs.get(file.path)
        return {
          ...file,
          favorite: Boolean(fav),
          favoritedAt: fav?.favoritedAt,
          ...(file.children
            ? { children: applyFavItemsToFiles(file.children, favItems) }
            : {}),
        }
      })
    },
    [],
  )

  const favoriteDocuments = useMemo(() => {
    return collectFiles(files)
      .filter(file => file.favorite && file.favoritedAt)
      .sort(
        (a, b) =>
          new Date(b.favoritedAt!).getTime()
            - new Date(a.favoritedAt!).getTime(),
      )
  }, [collectFiles, files])

  const handleToggleFavorite = useCallback(
    async (file: DocumentFile) => {
      if (!canWrite) {
        return
      }

      const pending = favoriteIntentRef.current
      const currentItems = pending?.projectId === projectId
        ? pending.items
        : favoriteDocuments.map(document => ({
            path: document.path,
            type: document.type,
            favoritedAt: document.favoritedAt!,
          }))
      const nextFavItems = currentItems.some(item => item.path === file.path)
        ? currentItems.filter(item => item.path !== file.path)
        : [{ path: file.path, type: file.type, favoritedAt: new Date().toISOString() }, ...currentItems]
      const intent = { projectId, items: nextFavItems }
      favoriteIntentRef.current = intent
      const previousFiles = files
      setFiles(applyFavItemsToFiles(files, nextFavItems))

      const save = favoriteWriteRef.current.catch(() => undefined).then(() => saveDocumentFavs({ projectId, favItems: nextFavItems }))
      favoriteWriteRef.current = save
      try {
        const savedState = await save
        if (favoriteIntentRef.current !== intent)
          return
        favoriteIntentRef.current = null
        setFiles(currentFiles =>
          applyFavItemsToFiles(currentFiles, savedState.favItems),
        )
      }
      catch (error) {
        if (favoriteIntentRef.current !== intent)
          return
        favoriteIntentRef.current = null
        setFiles(previousFiles)
        setError(
          error instanceof Error
            ? error.message
            : 'Failed to save document favs',
        )
      }
    },
    [applyFavItemsToFiles, canWrite, favoriteDocuments, files, projectId, setFiles],
  )

  const handleSelectFavorite = useCallback(
    (file: DocumentFile) => {
      if (file.type === 'file') {
        selectFile(file.path)
        return
      }

      if (searchQuery) {
        setSearchQuery('')
        window.setTimeout(() => fileTreeRef.current?.locatePath(file.path), 0)
        return
      }

      fileTreeRef.current?.locatePath(file.path)
    },
    [searchQuery, selectFile],
  )

  const recentDocuments = useMemo(() => {
    return navigationPreferences.recentDocuments.map((path) => {
      const file = findFileByPath(files, path)
      return {
        path,
        name: file?.name ?? path.split('/').pop() ?? path,
        title: file?.title,
      }
    })
  }, [files, findFileByPath, navigationPreferences.recentDocuments])

  const handleFavsExpandedChange = useCallback(
    (favsExpanded: boolean) => {
      persistNavigationPreferences({
        ...navigationPreferences,
        favsExpanded,
      })
    },
    [navigationPreferences, persistNavigationPreferences],
  )

  const handleFavsShowAllChange = useCallback(
    (favsShowAll: boolean) => {
      persistNavigationPreferences({
        ...navigationPreferences,
        favsShowAll,
      })
    },
    [navigationPreferences, persistNavigationPreferences],
  )

  const handleRecentExpandedChange = useCallback(
    (recentExpanded: boolean) => {
      persistNavigationPreferences({
        ...navigationPreferences,
        recentExpanded,
      })
    },
    [navigationPreferences, persistNavigationPreferences],
  )

  const filenameTabs = useMemo(() => {
    return resolveDocumentFilenameTabs(files, selectedFile)
  }, [files, selectedFile])

  const selectedDocument = useMemo(() => {
    return selectedFile ? findFileByPath(files, selectedFile) : null
  }, [files, findFileByPath, selectedFile])

  const selectedDocumentTitle
    = selectedDocument?.title
      || selectedDocument?.name
      || selectedFile?.split('/').pop()
      || null

  usePageTitle(
    selectedFile && !selectedFileDeleted
      ? formatDocumentPageTitle(projectCode, selectedDocumentTitle)
      : null,
    PageTitlePriority.DOCUMENT,
  )

  const handlePathsSelected = async (patch: {
    paths: string[]
    excludeFolders?: string[]
    maxDepth?: number
  }) => {
    if (!canWrite) {
      return
    }

    try {
      // MDT-168: save paths via the existing document configure endpoint, then
      // apply excludeFolders/maxDepth through the configuration management API
      // (selector-scoped, strictly validated, atomic). Paths keep the legacy
      // endpoint for back-compat with the document watcher reconfiguration flow.
      const response = await authFetch('/api/documents/configure', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId,
          documentPaths: patch.paths,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to save document configuration')
      }

      // Apply the additional document fields via the config management API.
      if (patch.excludeFolders !== undefined) {
        await applyConfig(
          'project.document.excludeFolders',
          patch.excludeFolders,
        )
      }
      if (patch.maxDepth !== undefined) {
        await applyConfig('project.document.maxDepth', patch.maxDepth)
      }

      // Reload documents after configuration, then close the selector.
      // Closing must happen HERE, not inside loadDocuments: background
      // reloads (document:file:changed SSE events, sse:reconnected) also
      // call loadDocuments and must never slam an open selector shut.
      await loadDocuments()
      setShowPathSelector(false)
    }
    catch (error) {
      console.error('Failed to configure documents:', error)
      setError(
        error instanceof Error
          ? error.message
          : 'Failed to configure documents',
      )
    }
  }

  const handleCancelPathSelection = () => {
    setShowPathSelector(false)
  }

  const handleScrollToSelectedFile = () => {
    if (!selectedFile) {
      return
    }

    if (!findFileByPath(filteredFiles, selectedFile) && searchQuery) {
      setSearchQuery('')
      window.setTimeout(() => {
        fileTreeRef.current?.scrollToSelectedFile()
      }, 0)
      return
    }

    fileTreeRef.current?.scrollToSelectedFile()
  }

  const handleCollapseTree = () => {
    fileTreeRef.current?.collapseAll()
  }

  const pathSelectorModal
    = showPathSelector && canWrite
      ? (
          <Modal
            isOpen={showPathSelector}
            onClose={handleCancelPathSelection}
            size="lg"
          >
            <PathSelector
              projectId={projectId}
              onPathsSelected={handlePathsSelected}
              onCancel={handleCancelPathSelection}
            />
          </Modal>
        )
      : null

  if (loading) {
    return (
      <div className="documents-view__state">
        <div className="documents-view__state-loading">Loading documents...</div>
      </div>
    )
  }

  if (error || documentTree.error) {
    return (
      <div className="documents-view__state">
        <div className="documents-view__state-body">
          <div className="documents-view__state-title documents-view__state-title--destructive">Error loading documents</div>
          <div className="documents-view__state-text">{error || documentTree.error}</div>
        </div>
      </div>
    )
  }

  if (noDocumentPathsConfigured) {
    return (
      <>
        <div
          data-testid="document-tree"
          className="documents-view__state documents-view__state--pad"
        >
          <div className="documents-view__state-body">
            <h3 className="documents-view__state-title">
              No document paths configured
            </h3>
            <p className="documents-view__state-text">
              Choose which folders or Markdown files should appear in Documents
              View.
            </p>
            {canWrite && (
              <button
                type="button"
                onClick={() => setShowPathSelector(true)}
                className="btn btn-outline btn-sm documents-view__state-action"
                data-testid="configure-paths-empty-button"
              >
                <Settings className="documents-view__state-action-icon" aria-hidden="true" />
                Configure document paths
              </button>
            )}
          </div>
        </div>
        {pathSelectorModal}
      </>
    )
  }

  return (
    <>
      <ResizablePanelGroup
        direction="horizontal"
        className="documents-view__layout"
        onLayoutChanged={handleNavigationLayoutChanged}
      >
        <ResizablePanel
          id={DOCUMENT_NAVIGATION_PANEL_ID}
          panelRef={navigationPanelRef}
          defaultSize={
            navigationPreferences.navigationPanelCollapsed
              ? `${DOCUMENT_NAVIGATION_PANEL_COLLAPSED_SIZE}%`
              : `${navigationPreferences.navigationPanelSize}%`
          }
          minSize={`${DOCUMENT_NAVIGATION_PANEL_MIN_SIZE}%`}
          maxSize={`${DOCUMENT_NAVIGATION_PANEL_MAX_SIZE}%`}
          collapsedSize={`${DOCUMENT_NAVIGATION_PANEL_COLLAPSED_SIZE}%`}
          collapsible
          className="documents-view__navigation-panel"
        >
          <div className="documents-view__navigation-inner">
            <div className="documents-view__navigation-header">
              <div className="documents-view__search-field">
                <Search className="documents-view__search-icon" />
                <input
                  type="text"
                  placeholder="Search documents..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="documents-view__search-input"
                  data-testid="document-filter-input"
                />
              </div>
              {/* Ref measures the toolbar ROW — the container the panel width
                  drives. Never measure the control's own wrapper: hiding the
                  label shrinks it below the C threshold and locks variant c. */}
              <div ref={sortVariantRef} className="documents-view__navigation-toolbar">
                {/* Sort — shared collapsed SortMenu; variant tracks the panel
                    width (user-resizable), not the viewport (sort-menu.spec.md). */}
                <div className="documents-view__toolbar-group">
                  <SortMenu
                    attributes={DOCUMENT_SORT_ATTRIBUTES}
                    value={sortBy}
                    direction={sortDirection}
                    onChange={(attribute, direction) => {
                      setSortBy(attribute as typeof sortBy)
                      setSortDirection(direction)
                    }}
                    variant={sortVariant}
                  />
                </div>
                <div className="documents-view__toolbar-group documents-view__toolbar-group--actions">
                  <button
                    type="button"
                    onClick={handleToggleNavigationPanel}
                    className="documents-view__icon-button"
                    title="Hide document navigation"
                    aria-label="Hide document navigation"
                    data-testid="toggle-document-navigation-button"
                  >
                    <PanelLeftClose className="documents-view__icon-button-icon" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseTree}
                    className="documents-view__icon-button"
                    title="Collapse document tree"
                    aria-label="Collapse document tree"
                    data-testid="collapse-document-tree-button"
                  >
                    <ListCollapse className="documents-view__icon-button-icon" />
                  </button>
                  <button
                    type="button"
                    onClick={handleScrollToSelectedFile}
                    disabled={!selectedFile}
                    className="documents-view__icon-button"
                    title="Scroll to active document"
                    aria-label="Scroll to active document"
                    data-testid="scroll-to-active-document-button"
                  >
                    <Crosshair className="documents-view__icon-button-icon" />
                  </button>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => setShowPathSelector(true)}
                      className="documents-view__icon-button"
                      title="Configure document paths"
                      aria-label="Configure document paths"
                      data-testid="configure-paths-button"
                    >
                      <Settings className="documents-view__icon-button-icon" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <FavDocuments
              documents={favoriteDocuments}
              isExpanded={navigationPreferences.favsExpanded}
              showAll={navigationPreferences.favsShowAll}
              onSelectDocument={handleSelectFavorite}
              onToggleFavorite={canWrite ? handleToggleFavorite : undefined}
              onExpandedChange={handleFavsExpandedChange}
              onShowAllChange={handleFavsShowAllChange}
            />
            <div className="documents-view__recent-section">
              <RecentDocuments
                documents={recentDocuments}
                isExpanded={navigationPreferences.recentExpanded}
                onSelectDocument={selectFile}
                onExpandedChange={handleRecentExpandedChange}
              />
            </div>
            <ScrollArea
              className="documents-view__tree-scroll"
              data-testid="document-tree-scroll-area"
            >
              <div className="documents-view__tree-scroll-body">
                <FileTree
                  ref={fileTreeRef}
                  files={filteredFiles}
                  onFileSelect={selectFile}
                  selectedFile={selectedFile}
                  expandAllFolders={Boolean(searchQuery.trim())}
                  onToggleFavorite={canWrite ? handleToggleFavorite : undefined}
                />
              </div>
            </ScrollArea>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle className="documents-view__resize-handle" />
        <ResizablePanel
          id="documents-preview"
          minSize={40}
          className="documents-view__preview-panel"
        >
          {navigationPreferences.navigationPanelCollapsed && (
            <button
              type="button"
              onClick={handleToggleNavigationPanel}
              className="documents-view__navigation-expand"
              title="Show document navigation"
              aria-label="Show document navigation"
              data-testid="show-document-navigation-button"
            >
              <PanelLeftOpen className="documents-view__icon-button-icon" />
            </button>
          )}
          {selectedFile
            ? (
                <div className="documents-view__viewer-panel">
                  {filenameTabs && (
                    <div className="documents-view__filename-tabs">
                      <DocumentFilenameTabs
                        tabs={filenameTabs.tabs}
                        activeTabKey={filenameTabs.activeTabKey}
                        onSelectTab={selectFile}
                      />
                    </div>
                  )}
                  <div className="documents-view__viewer-content">
                    {selectedDocument?.kind === 'html'
                      ? (
                          <HtmlSandboxViewer
                            projectId={projectId}
                            filePath={selectedFile}
                            fileInfo={selectedDocument}
                            refreshToken={documentRefreshToken}
                            fileDeleted={selectedFileDeleted}
                            updateState={viewerUpdateState}
                          />
                        )
                      : selectedDocument?.kind === 'markdown' || !selectedDocument
                        ? (
                            // No selectedDocument (e.g. transient resolution) or markdown:
                            // MarkdownViewer handles both. Only an explicit
                            // non-markdown/non-html kind renders the unsupported state below.
                            <MarkdownViewer
                              projectId={projectId}
                              filePath={selectedFile}
                              fileInfo={selectedDocument}
                              refreshToken={documentRefreshToken}
                              fileDeleted={selectedFileDeleted}
                              updateState={viewerUpdateState}
                            />
                          )
                        : (
                            <div data-testid="unsupported-viewer" className="document-viewer__center">
                              <FileX className="documents-view__unsupported-icon" />
                              <div className="document-viewer__center-message">
                                Preview not available for this file type.
                              </div>
                            </div>
                          )}
                  </div>
                </div>
              )
            : (
                <div className="documents-view__preview-empty">
                  Select a document to view
                </div>
              )}
        </ResizablePanel>
      </ResizablePanelGroup>
      {pathSelectorModal}
    </>
  )
}
