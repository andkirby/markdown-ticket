import type { Project } from '@mdt/shared/models/Project'
import type { useSettingsSession } from './useSettingsSession'
import * as Popover from '@radix-ui/react-popover'
import { useEffect, useRef, useState } from 'react'
import {
  ACCENT_PALETTE,
  expandShorthandHex,
  getFallbackAccent,
} from '../../utils/accentColors'
import { AccentProjectPicker } from './AccentProjectPicker'
import { ScalarFeedback } from './ScalarField'

/** MDT-181: an external colour picker for finding a custom hex value. */
const CHOOSE_COLOR_URL = 'https://www.figma.com/colors/'

export function AccentControl({
  projects,
  code,
  onCodeChange,
  preferences,
}: {
  projects: Project[]
  code: string
  onCodeChange: (code: string) => void
  preferences: ReturnType<typeof useSettingsSession>
}) {
  const [open, setOpen] = useState(false)
  const composingRef = useRef(false)
  const {
    session,
    states,
    bindAccent,
    getProjectAccent,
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
  const color = getProjectAccent(code) ?? getFallbackAccent(code)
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
      <AccentProjectPicker
        projects={projects}
        code={code}
        getProjectAccent={getProjectAccent}
        onSelect={(nextCode) => {
          setOpen(false)
          onCodeChange(nextCode)
        }}
      />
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
              <a
                className="settings-workspace__external-link"
                data-testid="accent-choose-color-link"
                href={CHOOSE_COLOR_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Choose a color ↗
              </a>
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
