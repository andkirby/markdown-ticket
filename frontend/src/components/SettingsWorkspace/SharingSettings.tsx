import type { Project } from '@mdt/shared/models/Project'
import { useEffect, useRef, useState } from 'react'
import { authFetch } from '../../auth/authFetch'
import { getProjectCode } from '../../utils/projectUtils'
import { SharingEditor } from './SharingEditor'

type SharingMode = 'private' | 'unlisted-readonly' | 'public-readonly'
const modes: Array<{ value: SharingMode, label: string }> = [
  { value: 'private', label: 'Private' },
  { value: 'unlisted-readonly', label: 'Unlisted read-only' },
  { value: 'public-readonly', label: 'Public read-only' },
]

async function sharingFailure(response: Response, code: string) {
  const status = `${response.status} ${response.statusText || 'Error'}`
  if (response.status === 404)
    return `Sharing update failed: project "${code}" or the sharing endpoint was not found. Refresh the project list and try again. (${status})`
  if (response.status === 401 || response.status === 403)
    return `Sharing update failed: owner access is required. Unlock with an owner token and try again. (${status})`
  return `Sharing update failed. (${status})`
}

export function SharingSettings({
  project,
  onUpdated,
  onAccess,
  onEditorChange,
  autoEdit = false,
}: {
  project: Project
  onUpdated?: () => void | Promise<void>
  onAccess: () => void
  onEditorChange: (open: boolean) => void
  autoEdit?: boolean
}) {
  const [saved, setSaved] = useState(project)
  const [editing, setEditing] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [mode, setMode] = useState<SharingMode>('private')
  const [status, setStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error' | 'refresh-error'
  >('idle')
  const [error, setError] = useState<string | null>(null)
  const [origin, setOrigin] = useState('')
  const aliveRef = useRef(true)
  const busyRef = useRef(false)
  const code = getProjectCode(project)
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      onEditorChange(false)
    }
  }, [onEditorChange])
  useEffect(() => {
    setSaved(project)
  }, [project])
  useEffect(() => {
    let active = true
    void authFetch('/api/read-tokens')
      .then(async (response) => {
        if (!response.ok)
          return
        const data = (await response.json()) as {
          linkOrigins?: { selectedOrigin?: string }
        }
        if (active)
          setOrigin(data.linkOrigins?.selectedOrigin ?? '')
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    if (autoEdit) {
      setMode((project.metadata?.sharing?.mode ?? 'private') as SharingMode)
      setEditing(true)
      onEditorChange(true)
    }
  }, [autoEdit, project, onEditorChange])
  const savedMode = saved.metadata?.sharing?.mode ?? 'private'
  const shareId = saved.metadata?.sharing?.shareId
  function close() {
    if (busyRef.current)
      return
    setEditing(false)
    setRotating(false)
    onEditorChange(false)
  }
  async function refresh() {
    try {
      await onUpdated?.()
      setStatus('saved')
      setError(null)
    }
    catch {
      setStatus('refresh-error')
      setError(
        'Sharing saved, but the project list could not refresh. Retry refresh without applying again.',
      )
    }
  }
  async function apply(rotate = false) {
    if (busyRef.current)
      return
    busyRef.current = true
    setStatus('saving')
    setError(null)
    try {
      const response = await authFetch(
        `/api/projects/${encodeURIComponent(code)}/sharing`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          ownerIntent: true,
          body: JSON.stringify({
            mode: rotate ? savedMode : mode,
            ...(rotate ? { rotateShareId: true } : {}),
          }),
        },
      )
      if (!response.ok)
        throw new Error(await sharingFailure(response, code))
      const updated = (await response.json()) as Project
      if (!aliveRef.current)
        return
      setSaved(updated)
      setEditing(false)
      setRotating(false)
      onEditorChange(false)
      await refresh()
    }
    catch (failure) {
      if (aliveRef.current) {
        setStatus('error')
        setError(
          failure instanceof Error
            ? failure.message
            : 'Could not update sharing.',
        )
      }
    }
    finally {
      busyRef.current = false
    }
  }
  return (
    <div className="settings-workspace__compound">
      <p data-testid="settings-sharing-summary">
        {modes.find(item => item.value === savedMode)?.label}
      </p>
      {savedMode !== 'private' && (
        <>
          {origin && shareId
            ? (
                <input
                  aria-label="Share link"
                  data-testid="settings-share-url"
                  className="settings-input"
                  value={`${origin}/share/${shareId}`}
                  readOnly
                />
              )
            : (
                <p className="settings-desc">
                  No allowed public origin is available for share links.
                </p>
              )}
          <button
            className="settings-action-btn"
            data-testid="settings-rotate-share-id"
            disabled={status === 'saving'}
            onClick={() => {
              setRotating(true)
              setError(null)
              onEditorChange(true)
            }}
          >
            Rotate link
          </button>
        </>
      )}
      <div className="settings-action-row">
        <button
          className="settings-action-btn"
          data-testid="settings-change-sharing"
          onClick={() => {
            setMode(savedMode as SharingMode)
            setEditing(true)
            setError(null)
            onEditorChange(true)
          }}
        >
          Change
        </button>
        <button className="settings-action-btn" onClick={onAccess}>
          Manage named access
        </button>
      </div>
      {!editing && !rotating && error && <p role="alert">{error}</p>}
      {status === 'saved' && <p role="status">Sharing updated.</p>}
      {status === 'refresh-error' && (
        <button className="settings-action-btn" onClick={() => void refresh()}>
          Retry refresh
        </button>
      )}
      {(editing || rotating) && (
        <SharingEditor
          code={code}
          rotation={rotating}
          mode={mode}
          error={error}
          saving={status === 'saving'}
          onChange={setMode}
          onClose={close}
          onApply={() => void apply(rotating)}
        />
      )}
    </div>
  )
}
