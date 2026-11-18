import type { Project } from '@mdt/shared/models/Project'
import type { useSettingsSession } from './useSettingsSession'
import * as Popover from '@radix-ui/react-popover'
import { useEffect, useRef, useState } from 'react'
import {
  ACCENT_PALETTE,
  expandShorthandHex,
  getFallbackAccent,
} from '../../utils/accentColors'
import { ScalarFeedback } from './ScalarField'

export function AccentControl({
  projects,
  defaultCode,
  preferences,
}: {
  projects: Project[]
  defaultCode?: string
  preferences: ReturnType<typeof useSettingsSession>
}) {
  const [code, setCode] = useState(
    defaultCode ?? projects[0]?.project.code ?? '',
  )
  useEffect(() => {
    if (defaultCode)
      setCode(defaultCode)
  }, [defaultCode])
  const [open, setOpen] = useState(false)
  const composingRef = useRef(false)
  const {
    session,
    states,
    bindAccent,
    accentError,
    accentsLoaded,
    reloadAccents,
  } = preferences
  const key = `accent:${code}`
  const state = states[key]
  useEffect(() => {
    if (code && accentsLoaded && !accentError)
      bindAccent(code)
  }, [code, bindAccent, accentsLoaded, accentError])
  const color = String(
    state?.candidate ?? state?.confirmed ?? getFallbackAccent(code),
  )
  function commit() {
    if (composingRef.current || state?.draft === undefined)
      return
    const value = expandShorthandHex(state.draft)
    if (!value) {
      session.invalid(key, 'Enter a valid hex color such as #2563eb.')
      return
    }
    session.commit(key, value)
  }
  if (accentError) {
    return (
      <div role="alert">
        {accentError}
        <button
          className="settings-action-btn"
          onClick={() => void reloadAccents()}
        >
          Retry loading colors
        </button>
      </div>
    )
  }
  return (
    <div
      className="settings-workspace__control"
      data-testid="project-accents-section"
    >
      <select
        aria-label="Project color target"
        className="settings-select"
        data-testid="accent-project-select"
        value={code}
        onChange={(event) => {
          setOpen(false)
          setCode(event.target.value)
        }}
      >
        {projects.map(project => (
          <option key={project.project.code} value={project.project.code}>
            {project.project.name}
            {' '}
            (
            {project.project.code}
            )
          </option>
        ))}
      </select>
      {code && (
        <Popover.Root
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (!next && state?.draft !== undefined)
              session.discardDraft(key)
          }}
        >
          <Popover.Trigger asChild>
            <button
              className="settings-action-btn"
              data-testid="accent-palette-toggle"
              disabled={!state}
              aria-label={`Choose color for ${code}`}
            >
              <span
                className="settings-workspace__swatch"
                style={{ backgroundColor: color }}
              />
              {color}
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="settings-workspace__palette"
              sideOffset={8}
              aria-label={`Project color for ${code}`}
              onKeyDown={(event) => {
                if (event.key === 'Escape')
                  event.stopPropagation()
              }}
            >
              <div
                className="settings-workspace__presets"
                data-testid="project-accent-presets"
              >
                {ACCENT_PALETTE.map(accent => (
                  <button
                    key={accent.name}
                    className="settings-workspace__preset"
                    style={{ backgroundColor: accent.hex }}
                    aria-label={`Select ${accent.name} accent`}
                    data-testid={`accent-preset-${accent.name}`}
                    onClick={() => session.commit(key, accent.hex)}
                  />
                ))}
              </div>
              <label className="settings-label" htmlFor="accent-custom-hex">
                Custom hex
              </label>
              <input
                id="accent-custom-hex"
                className="settings-input"
                data-testid="accent-custom-hex-input"
                value={state?.draft ?? color}
                onChange={event => session.edit(key, event.target.value)}
                onBlur={commit}
                onCompositionStart={() => {
                  composingRef.current = true
                }}
                onCompositionEnd={() => {
                  composingRef.current = false
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    commit()
                  }
                }}
                aria-invalid={!!state?.error}
              />
              <button
                className="settings-action-btn"
                data-testid="accent-reset-button"
                onClick={() => session.commit(key, null)}
              >
                Use automatic color
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <ScalarFeedback state={state} onRetry={() => session.retry(key)} />
    </div>
  )
}
