import type { SettingEntry } from './catalog'
import type { ScalarSession, ScalarState } from './scalarSession'
import { strictPatchValidator } from '@mdt/domain-contracts'
import { useRef } from 'react'

export function ScalarFeedback({
  state,
  onRetry,
}: {
  state?: ScalarState
  onRetry: () => void
}) {
  return (
    <div className="settings-workspace__feedback" aria-live="polite">
      {state?.status === 'saving' && <span>Saving…</span>}
      {state?.status === 'saved' && <span>Saved</span>}
      {state?.error && <span role="alert">{state.error}</span>}
      {(state?.status === 'error' || state?.status === 'refresh-error') && (
        <>
          <span>
            {`Current value: ${String(state.confirmed ?? 'Automatic')}`}
          </span>
          <button className="settings-action-btn" onClick={onRetry}>
            {state.status === 'refresh-error' ? 'Retry refresh' : 'Retry'}
          </button>
        </>
      )}
    </div>
  )
}

export function ScalarField({
  entry,
  state,
  session,
}: {
  entry: SettingEntry
  state?: ScalarState
  session: ScalarSession
}) {
  const composingRef = useRef(false)
  const descriptor = entry.descriptor!
  if (descriptor.exposure !== 'editable') {
    return (
      <span>
        {String(descriptor.value ?? '—')}
        {' '}
        · Owner managed
      </span>
    )
  }
  if (!state)
    return <span>Loading…</span>
  const value = state.candidate ?? state.confirmed
  function commit(candidate: unknown) {
    const result = strictPatchValidator(entry.key).safeParse(candidate)
    if (result.success) {
      session.commit(entry.key, result.data)
    }
    else {
      session.invalid(
        entry.key,
        result.error.issues[0]?.message ?? 'Invalid value.',
      )
    }
  }
  function commitNumber() {
    if (composingRef.current || state?.draft === undefined)
      return
    const draft = state.draft.trim()
    if (!/^\d+$/u.test(draft)) {
      session.invalid(entry.key, 'Enter a complete positive integer.')
      return
    }
    commit(Number(draft))
  }
  return (
    <div className="settings-workspace__control">
      {entry.control === 'boolean'
        ? (
            <input
              id={`setting-${entry.key}`}
              data-testid={`backend-cfg-input-${entry.key}`}
              type="checkbox"
              className="checkbox"
              checked={Boolean(value)}
              onChange={event => commit(event.target.checked)}
              aria-describedby={`feedback-${entry.key}`}
            />
          )
        : (
            <input
              id={`setting-${entry.key}`}
              data-testid={`backend-cfg-input-${entry.key}`}
              className="settings-input--compact"
              type="text"
              inputMode="numeric"
              value={state.draft ?? String(value ?? '')}
              onChange={event => session.edit(entry.key, event.target.value)}
              onBlur={commitNumber}
              onCompositionStart={() => {
                composingRef.current = true
              }}
              onCompositionEnd={() => {
                composingRef.current = false
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  commitNumber()
                }
              }}
              aria-invalid={!!state.error}
              aria-describedby={`feedback-${entry.key}`}
            />
          )}
      <div id={`feedback-${entry.key}`}>
        <ScalarFeedback
          state={state}
          onRetry={() => session.retry(entry.key)}
        />
      </div>
    </div>
  )
}
