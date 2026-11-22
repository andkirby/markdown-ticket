import type { Project } from '@mdt/shared/models/Project'
import type { MouseEvent } from 'react'
import type { SettingEntry, SettingsCategory } from './catalog'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PinnedDocumentsSettings } from '../SettingsModal/PinnedDocumentsSettings'
import { Modal, ModalCloseButton } from '../ui/Modal'
import {
  isSettingsCategory,
  permittedSettings,
  resolveSettingTarget,
  scalarCategory,
} from './catalog'
import { FocusedEditor } from './FocusedEditor'
import { SettingsNavigation } from './SettingsNavigation'
import { SettingsSearchResults } from './SettingsSearchResults'
import { useBrowserPreferences } from './useBrowserPreferences'
import { useSettingsSearch } from './useSettingsSearch'
import { useSettingsSession } from './useSettingsSession'
import { useWorkspaceFocus } from './useWorkspaceFocus'
import { WorkspaceContent } from './WorkspaceContent'

export interface SettingsWorkspaceProps {
  isOpen: boolean
  onClose: () => void
  selectedProject?: Project | null
  projects?: Project[]
  onProjectSharingUpdated?: () => void | Promise<void>
  canUseOwnerEndpoints?: boolean
  initialSection?: 'reader'
  category?: string | null
  target?: string | null
  onCategoryChange?: (category: SettingsCategory | '', target?: string) => void
  onReturnToSetting?: (key: string) => void
  onEditProject?: (project: Project) => void
  projectEditorOpen?: boolean
}
let rememberedCategory: SettingsCategory = 'general'

/** @testid settings-modal — full-page compatibility entry. @testid settings-close — return to captured task. */
export function SettingsWorkspace({
  isOpen,
  onClose,
  selectedProject,
  projects = [],
  canUseOwnerEndpoints = false,
  initialSection,
  category: routeCategory,
  target: routeTarget,
  onCategoryChange,
  onReturnToSetting,
  onProjectSharingUpdated,
  onEditProject,
  projectEditorOpen = false,
}: SettingsWorkspaceProps) {
  const [category, setCategory] = useState<SettingsCategory>(() =>
    isSettingsCategory(routeCategory ?? null)
      ? (routeCategory as SettingsCategory)
      : rememberedCategory,
  )
  const [target, setTarget] = useState<string | null>(routeTarget ?? null)
  const [mobileIndex, setMobileIndex] = useState(true)
  const searchOriginRef = useRef({ category, mobileIndex })
  const [pinsOpen, setPinsOpen] = useState(false)
  const [featureEditor, setFeatureEditor] = useState(false)
  const [projectCode, setProjectCode] = useState(
    selectedProject?.project.code ?? '',
  )
  const browser = useBrowserPreferences()
  const scalar = useSettingsSession(canUseOwnerEndpoints, isOpen, (key) => {
    if (onCategoryChange)
      onCategoryChange(scalarCategory(key), key)
    else onReturnToSetting?.(key)
  })
  const project
    = projects.find(item => item.project.code === projectCode)
      ?? selectedProject
  const entries = useMemo(
    () =>
      permittedSettings(canUseOwnerEndpoints, scalar.descriptors, !!project),
    [canUseOwnerEndpoints, scalar.descriptors, project],
  )
  const editorOpen = pinsOpen || featureEditor || projectEditorOpen
  const { surfaceRef, contentRef, editorTriggerRef, handleKeyDown } = useWorkspaceFocus(
    isOpen,
    editorOpen,
    target,
    category,
    entries,
    dismiss,
    !onCategoryChange,
  )
  const search = useSettingsSearch(entries, contentRef, openTarget, !!target)
  const query = search.query

  const closePins = useCallback(() => {
    setPinsOpen(false)
    if (initialSection === 'reader')
      onClose()
  }, [initialSection, onClose])

  useEffect(() => {
    if (!isOpen) {
      setPinsOpen(false)
      setFeatureEditor(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen)
      return
    if (isSettingsCategory(routeCategory ?? null)) {
      setCategory(routeCategory as SettingsCategory)
      setMobileIndex(false)
    }
    else {
      setMobileIndex(true)
    }
    setTarget(routeTarget ?? null)
    if (initialSection === 'reader' && canUseOwnerEndpoints) {
      setCategory('reading')
      setMobileIndex(false)
      setPinsOpen(true)
    }
  }, [
    isOpen,
    initialSection,
    routeCategory,
    routeTarget,
    canUseOwnerEndpoints,
  ])

  useEffect(() => {
    if (!canUseOwnerEndpoints) {
      setPinsOpen(false)
      setFeatureEditor(false)
    }
  }, [canUseOwnerEndpoints])

  useEffect(() => {
    const destination = resolveSettingTarget(entries, routeTarget)
    if (!isOpen || !destination)
      return
    setCategory(destination.entry.category)
    setTarget(destination.entry.key)
    setMobileIndex(false)
    setProjectCode(current => destination.projectCode ?? current)
  }, [isOpen, routeTarget, entries])

  function navigateCategory(next: SettingsCategory, key?: string, showIndex = false) {
    if (editorOpen)
      return
    setCategory(next)
    if (!key)
      search.changeQuery('')
    rememberedCategory = next
    setTarget(key ?? null)
    setMobileIndex(showIndex)
    onCategoryChange?.(showIndex ? '' : next, key)
    contentRef.current?.scrollTo?.({ top: 0 })
  }
  function openTarget(entry: SettingEntry) {
    navigateCategory(entry.category, entry.key)
    if (entry.control === 'pins')
      setPinsOpen(true)
  }
  function dismiss() {
    if (query) {
      changeQuery('')
    }
    else {
      onClose()
    }
  }
  function changeQuery(value: string) {
    if (!value && query) {
      const origin = searchOriginRef.current
      navigateCategory(origin.category, undefined, origin.mobileIndex)
      search.inputRef.current?.focus({ preventScroll: true })
      return
    }
    if (!query)
      searchOriginRef.current = { category, mobileIndex }
    search.changeQuery(value)
    setTarget(null)
    if (target)
      onCategoryChange?.(category)
  }
  function editProject(event: MouseEvent<HTMLButtonElement>) {
    if (project && onEditProject) {
      editorTriggerRef.current = event.currentTarget
      onEditProject(project)
    }
  }
  function manageAccess() {
    navigateCategory('access')
    requestAnimationFrame(() => contentRef.current?.querySelector('h1')?.focus())
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        closeOnEscape={false}
        closeOnOverlayClick={false}
        size="full"
        className="settings-workspace"
        data-testid="settings-modal"
        role="dialog"
        aria-modal={!editorOpen}
        aria-hidden={editorOpen || undefined}
        aria-label="Settings"
        onKeyDown={handleKeyDown}
      >
        <div
          ref={surfaceRef}
          className="settings-workspace__surface"
          data-mobile-index={mobileIndex && !search.showResults}
        >
          <header className="settings-workspace__header">
            <strong>
              MDT
              <span>/ Settings</span>
            </strong>
            <ModalCloseButton
              className="settings-workspace__close"
              aria-label="Close Settings"
              data-testid="settings-close"
              onClose={onClose}
            />
          </header>
          <div className="settings-workspace__layout">
            <SettingsNavigation
              category={category}
              search={search}
              onQuery={changeQuery}
              onCategory={next => navigateCategory(next)}
            />
            <WorkspaceContent
              contentRef={contentRef}
              results={search.showResults
                ? (
                    <SettingsSearchResults
                      search={search}
                      entries={entries}
                      onClear={() => changeQuery('')}
                      savedValue={(entry) => {
                        if (!entry.descriptor)
                          return browser.summary(entry.key)
                        const value = scalar.states[entry.key]?.confirmed ?? entry.descriptor.value
                        if (typeof value === 'boolean')
                          return value ? 'On' : 'Off'
                        return String(value)
                      }}
                    />
                  )
                : undefined}
              entries={entries}
              category={category}
              query={query}
              target={target}
              owner={canUseOwnerEndpoints}
              scalar={scalar}
              browser={browser}
              project={project}
              projects={projects}
              onProjectChange={setProjectCode}
              onBackToIndex={() => setMobileIndex(true)}
              onBackToResults={() => {
                setTarget(null)
                setMobileIndex(false)
                onCategoryChange?.(category)
                search.inputRef.current?.focus({ preventScroll: true })
              }}
              onPins={() => setPinsOpen(true)}
              onAccess={manageAccess}
              onEditProject={onEditProject ? editProject : undefined}
              onUpdated={onProjectSharingUpdated}
              onEditorChange={setFeatureEditor}
            />
          </div>
        </div>
      </Modal>
      {isOpen && pinsOpen && canUseOwnerEndpoints && (
        <FocusedEditor title="Pinned ticket documents" onClose={closePins}>
          <PinnedDocumentsSettings
            enabled
            autoFocus
            commitLabel="Apply"
            onCancel={closePins}
            onApplied={closePins}
          />
        </FocusedEditor>
      )}
    </>
  )
}
