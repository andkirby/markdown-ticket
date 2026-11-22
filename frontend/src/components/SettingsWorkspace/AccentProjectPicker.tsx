import type { Project } from '@mdt/shared/models/Project'
import type { KeyboardEvent } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronDown } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useProjectSearch } from '../../hooks/useProjectSearch'
import { getFallbackAccent } from '../../utils/accentColors'

interface AccentProjectPickerProps {
  projects: Project[]
  code: string
  onSelect: (code: string) => void
  getProjectAccent: (code: string) => string | undefined
}

function ProjectLabel({ project, accent }: { project: Project, accent?: string }) {
  const { name, code } = project.project
  const color = accent ?? getFallbackAccent(code)
  return (
    <span className="settings-workspace__project-option-label">
      <span className="settings-workspace__swatch" style={{ backgroundColor: color }} aria-hidden="true" />
      <span className="settings-workspace__project-option-text">
        <span>{name}</span>
        <small>
          {code}
          {accent ? ' · Custom color' : ' · Automatic color'}
        </small>
      </span>
    </span>
  )
}

/** @testid accent-project-select — trigger for choosing which project's color to edit. */
export function AccentProjectPicker({ projects, code, onSelect, getProjectAccent }: AccentProjectPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlightedCode, setHighlightedCode] = useState(code)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const selected = projects.find(item => item.project.code === code)
  const { matches } = useProjectSearch({ projects, query, maxResults: projects.length })
  const allOptions = selected ? [selected, ...projects.filter(item => item !== selected)] : projects
  const results = query.trim() ? matches.map(match => match.project) : allOptions
  const activeIndex = Math.max(0, results.findIndex(item => item.project.code === highlightedCode))
  const activeId = results.length ? `${listId}-${activeIndex}` : undefined

  useLayoutEffect(() => {
    listRef.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [open, activeId, query])

  function select(project: Project) {
    setOpen(false)
    onSelect(project.project.code)
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !results.length)
      return
    if (event.key === 'Enter') {
      event.preventDefault()
      select(results[activeIndex])
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (activeIndex + step + results.length) % results.length
      setHighlightedCode(results[next].project.code)
    }
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setQuery('')
          setHighlightedCode(code)
        }
        setOpen(next)
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" className="settings-workspace__project-picker-trigger" data-testid="accent-project-select" aria-label={`Project color target ${code}`}>
          {selected ? <ProjectLabel project={selected} accent={getProjectAccent(code)} /> : code}
          <ChevronDown aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="settings-workspace__palette settings-workspace__project-picker"
          align="start"
          sideOffset={4}
          aria-label="Choose project for color"
          onKeyDownCapture={(event) => {
            // Radix loops Tab within this popover. Return to the Settings tab order.
            if (event.key === 'Tab') {
              event.preventDefault()
              setOpen(false)
            }
          }}
        >
          <input
            className="settings-input"
            role="combobox"
            aria-label="Search projects"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeId}
            placeholder="Search by name or code"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setHighlightedCode('')
            }}
            onKeyDown={onSearchKeyDown}
          />
          <ul ref={listRef} className="settings-workspace__project-options" id={listId} role="listbox" aria-label="Projects">
            {results.map((project, index) => {
              const projectCode = project.project.code
              return (
                <li
                  id={`${listId}-${index}`}
                  key={projectCode}
                  role="option"
                  aria-selected={projectCode === code}
                  data-highlighted={index === activeIndex || undefined}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => select(project)}
                >
                  <ProjectLabel project={project} accent={getProjectAccent(projectCode)} />
                </li>
              )
            })}
          </ul>
          {!results.length && <p className="settings-desc" role="status">No matching projects</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
