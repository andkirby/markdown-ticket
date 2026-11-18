import type { Project } from '@mdt/shared/models/Project'
import type { SettingEntry, SettingsCategory } from './catalog'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { PinnedDocumentsSettings } from '../SettingsModal/PinnedDocumentsSettings'
import { Modal, ModalCloseButton } from '../ui/Modal'
import {
  isSettingsCategory,
  permittedSettings,
  resolveSettingTarget,
  scalarCategory,
} from './catalog'
import { trapTab } from './focusBoundary'
import { FocusedEditor } from './FocusedEditor'
import { SettingsNavigation } from './SettingsNavigation'
import { useBrowserPreferences } from './useBrowserPreferences'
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
  onCategoryChange?: (category: SettingsCategory, target?: string) => void
  onReturnToSetting?: (key: string) => void
  onEditProject?: (project: Project) => void
}
let rememberedCategory: SettingsCategory = 'general'

/** @testid settings-modal — full-page compatibility entry. @testid settings-back — return to captured task. */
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
}: SettingsWorkspaceProps) {
  const [category, setCategory] = useState<SettingsCategory>(() =>
    isSettingsCategory(routeCategory ?? null)
      ? (routeCategory as SettingsCategory)
      : rememberedCategory,
  )
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('')
  const [target, setTarget] = useState<string | null>(routeTarget ?? null)
  const [mobileIndex, setMobileIndex] = useState(true)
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
  const editorOpen = pinsOpen || featureEditor
  const { surfaceRef, contentRef } = useWorkspaceFocus(
    isOpen,
    editorOpen,
    target,
    category,
    entries,
    !onCategoryChange,
  )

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

  function navigateCategory(next: SettingsCategory, key?: string) {
    if (editorOpen)
      return
    setCategory(next)
    rememberedCategory = next
    setTarget(key ?? null)
    setMobileIndex(false)
    onCategoryChange?.(next, key)
    contentRef.current?.scrollTo?.({ top: 0 })
  }
  function openTarget(entry: SettingEntry) {
    navigateCategory(entry.category, entry.key)
    if (entry.control === 'pins')
      setPinsOpen(true)
  }
  function dismiss() {
    if (query) {
      setQuery('')
      setTarget(null)
    }
    else {
      onClose()
    }
  }
  function editProject() {
    onClose()
    if (project)
      onEditProject?.(project)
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
        onKeyDown={(event) => {
          if (editorOpen || event.defaultPrevented)
            return
          if (event.key === 'Escape') {
            event.stopPropagation()
            dismiss()
          }
          if (
            (event.metaKey || event.ctrlKey)
            && event.key.toLowerCase() === 'k'
          ) {
            event.preventDefault()
            event.stopPropagation()
            surfaceRef.current
              ?.querySelector<HTMLElement>('[data-testid="settings-search"]')
              ?.focus()
          }
          if (event.key === 'Tab')
            trapTab(event, surfaceRef.current)
        }}
      >
        <div
          ref={surfaceRef}
          className="settings-workspace__surface"
          data-mobile-index={mobileIndex}
          data-searching={!!query && !target}
        >
          <header className="settings-workspace__header">
            <strong>
              MDT
              <span>/ Settings</span>
            </strong>
            <button
              className="settings-action-btn"
              data-testid="settings-back"
              onClick={onClose}
            >
              ← Back
            </button>
            <ModalCloseButton
              className="settings-workspace__close"
              aria-label="Close Settings"
              data-testid="settings-close"
              onClose={onClose}
            />
          </header>
          <div className="settings-workspace__layout">
            <SettingsNavigation
              entries={entries}
              category={category}
              query={query}
              onQuery={(value) => {
                setQuery(value)
                setTarget(null)
                setMobileIndex(true)
              }}
              onCategory={next => navigateCategory(next)}
              onTarget={openTarget}
              resultsVisible={!target}
              scope={scope}
              onScope={setScope}
              savedValue={entry =>
                entry.descriptor
                  ? String(
                      scalar.states[entry.key]?.confirmed
                      ?? entry.descriptor.value,
                    )
                  : browser.summary(entry.key)}
            />
            <WorkspaceContent
              contentRef={contentRef}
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
                setMobileIndex(true)
              }}
              onPins={() => setPinsOpen(true)}
              onAccess={() => navigateCategory('access')}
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
