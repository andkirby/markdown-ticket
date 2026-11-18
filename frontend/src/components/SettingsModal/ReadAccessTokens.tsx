import type { ListedReadToken } from '@mdt/domain-contracts'
import type { Project } from '@mdt/shared/models/Project'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getProjectCode } from '../../utils/projectUtils'
import { FocusedEditor } from '../SettingsWorkspace/FocusedEditor'
import {
  createReadAccess,
  fetchReadAccess,
  generateReadInvite,
  revokeReadAccess,
} from '../SettingsWorkspace/readAccessOperations'
import { ReadAccessCreation } from './ReadAccessCreation'

interface ReadAccessTokensProps {
  projects: Project[]
  focused?: boolean
  onEditorChange?: (open: boolean) => void
  linkOrigin: string
  onLinkOriginChange: (origin: string) => void
}

interface CreationResult {
  name: string
  rawToken: string
}

export function ReadAccessTokens({
  projects,
  linkOrigin,
  onLinkOriginChange,
  focused = false,
  onEditorChange,
}: ReadAccessTokensProps) {
  const [creating, setCreating] = useState(false)
  const [operationError, setOperationError] = useState<string | null>(null)
  const busyRef = useRef(false)
  const [tokens, setTokens] = useState<ListedReadToken[]>([])
  const [name, setName] = useState('')
  const [expiryDays, setExpiryDays] = useState('7')
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [originOptions, setOriginOptions] = useState<string[]>([])
  const [originNotice, setOriginNotice] = useState<string | null>(null)
  const [creationResult, setCreationResult] = useState<CreationResult | null>(
    null,
  )
  const [inviteUrl, setInviteUrl] = useState('')
  const [pendingRevokeId, setPendingRevokeId] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')

  const projectOptions = useMemo(
    () =>
      projects.map(project => ({
        code: getProjectCode(project),
        name: project.project.name,
      })),
    [projects],
  )
  const effectiveLinkOrigin = useMemo(
    () => (originOptions.includes(linkOrigin) ? linkOrigin : ''),
    [originOptions, linkOrigin],
  )

  const loadTokens = useCallback(async () => {
    const data = await fetchReadAccess()
    setTokens(data.tokens)
    setOperationError(null)

    const nextOrigins = data.linkOrigins.options
    setOriginOptions(nextOrigins)
    setOriginNotice(data.linkOrigins.notice ?? null)

    const selectedOrigin = data.linkOrigins.selectedOrigin ?? ''
    if (selectedOrigin !== linkOrigin)
      onLinkOriginChange(selectedOrigin)
  }, [onLinkOriginChange, linkOrigin])

  useEffect(() => {
    let active = true
    void loadTokens().catch(() => {
      if (active) {
        setOperationError(
          'Read access could not be loaded. Retry loading access.',
        )
      }
    })
    return () => {
      active = false
    }
  }, [loadTokens])

  const toggleProject = useCallback((code: string, checked: boolean) => {
    setSelectedProjects(current =>
      checked
        ? Array.from(new Set([...current, code]))
        : current.filter(projectCode => projectCode !== code),
    )
  }, [])

  const createNamedAccess = useCallback(async () => {
    if (busyRef.current)
      return
    busyRef.current = true
    setStatus('saving')
    setOperationError(null)
    setInviteUrl('')
    try {
      const created = await createReadAccess(
        name,
        expiryDays,
        selectedProjects,
      )
      setCreationResult({ name: created.name, rawToken: created.rawToken })
      setName('')
      setSelectedProjects([])
      setTokens(current => [created, ...current])
      setStatus('idle')
      setCreating(false)
      onEditorChange?.(false)
    }
    catch {
      setStatus('error')
      setOperationError(
        'Creation outcome is unavailable. Reload access before trying again.',
      )
    }
    finally {
      busyRef.current = false
    }
  }, [expiryDays, name, selectedProjects, onEditorChange])

  const generateInvite = useCallback(
    async (token: ListedReadToken) => {
      setInviteUrl('')
      if (token.status !== 'active' || !effectiveLinkOrigin) {
        return
      }

      if (busyRef.current)
        return
      busyRef.current = true
      setStatus('saving')
      setOperationError(null)
      try {
        const data = await generateReadInvite(token.id, effectiveLinkOrigin)
        setInviteUrl(data.inviteUrl)
        setStatus('idle')
      }
      catch {
        setStatus('error')
        setOperationError(
          'Invite outcome is unavailable. Reload access before trying again.',
        )
      }
      finally {
        busyRef.current = false
      }
    },
    [effectiveLinkOrigin],
  )

  const revokeToken = useCallback(async (tokenId: string) => {
    if (busyRef.current)
      return
    busyRef.current = true
    setStatus('saving')
    setOperationError(null)
    try {
      const revoked = await revokeReadAccess(tokenId)
      setTokens(current =>
        current.map(token => (token.id === revoked.id ? revoked : token)),
      )
      setInviteUrl('')
      setPendingRevokeId(null)
      setStatus('idle')
    }
    catch {
      setStatus('error')
      setOperationError(
        'Revoke outcome is unavailable. Reload access before trying again.',
      )
    }
    finally {
      busyRef.current = false
    }
  }, [])

  function cancelCreation() {
    if (busyRef.current)
      return
    setCreating(false)
    setName('')
    setSelectedProjects([])
    setExpiryDays('7')
    setStatus('idle')
    onEditorChange?.(false)
  }
  const creationForm = (
    <ReadAccessCreation
      name={name}
      expiryDays={expiryDays}
      selectedProjects={selectedProjects}
      projectOptions={projectOptions}
      status={status}
      blocked={!!operationError}
      onName={setName}
      onExpiry={setExpiryDays}
      onProject={toggleProject}
      onCreate={() => void createNamedAccess()}
    />
  )

  return (
    <div className="settings-group" data-testid="sharing-named-access-section">
      <label className="settings-label">Named read access</label>
      <p className="settings-desc">
        Create a read-only session scope across selected projects.
      </p>

      {operationError && (
        <p role="alert" className="reader-pins__error">
          {operationError}
        </p>
      )}
      {operationError && (
        <button
          className="settings-action-btn"
          onClick={() => {
            setOperationError(null)
            void loadTokens().catch(() =>
              setOperationError('Read access could not be loaded.'),
            )
          }}
        >
          Reload access
        </button>
      )}
      {originNotice && (
        <p
          data-testid="sharing-link-origin-fallback-notice"
          className="settings-desc"
        >
          {originNotice}
        </p>
      )}

      <div
        data-testid="sharing-named-access-list"
        className="settings-section settings-stack"
      >
        {tokens.map(token => (
          <div
            key={token.id}
            data-testid="sharing-named-access-row"
            data-access-name={token.name}
            className="settings-box bg-muted"
          >
            <div className="settings-row--wrap">
              <div>
                <p className="settings-label">{token.name}</p>
                <p className="settings-desc">
                  {token.projectRefs.join(', ')}
                  {' · '}
                  {token.status}
                </p>
              </div>
              <div className="settings-action-row">
                <button
                  type="button"
                  data-testid="sharing-generate-invite"
                  onClick={() => void generateInvite(token)}
                  disabled={
                    status === 'saving'
                    || !!operationError
                    || token.status !== 'active'
                    || !effectiveLinkOrigin
                  }
                  className="settings-action-btn"
                  data-disabled={
                    token.status !== 'active' || !effectiveLinkOrigin
                      ? 'true'
                      : undefined
                  }
                >
                  Invite
                </button>
                <button
                  type="button"
                  data-testid="sharing-revoke-named-access"
                  onClick={() => setPendingRevokeId(token.id)}
                  className="settings-action-btn"
                  disabled={
                    status === 'saving'
                    || !!operationError
                    || token.status === 'revoked'
                  }
                  data-disabled={
                    token.status === 'revoked' ? 'true' : undefined
                  }
                >
                  Revoke
                </button>
              </div>
            </div>
            {pendingRevokeId === token.id && (
              <button
                type="button"
                data-testid="confirm-button"
                disabled={status === 'saving'}
                onClick={() => void revokeToken(token.id)}
                className="settings-action-btn settings-action-btn--spaced"
              >
                Confirm revoke
              </button>
            )}
          </div>
        ))}
      </div>
      {focused && (
        <button
          className="settings-action-btn"
          data-testid="settings-create-access"
          onClick={() => {
            setCreating(true)
            onEditorChange?.(true)
          }}
        >
          Create read access
        </button>
      )}
      {!focused && creationForm}
      {focused && creating && (
        <FocusedEditor title="Create read access" onClose={cancelCreation}>
          {creationForm}
          <button
            className="settings-action-btn"
            disabled={status === 'saving'}
            onClick={cancelCreation}
          >
            Cancel
          </button>
        </FocusedEditor>
      )}

      {creationResult && (
        <div
          data-testid="sharing-creation-result"
          className="settings-section settings-box bg-muted"
        >
          <p className="settings-label">{creationResult.name}</p>
          <input
            value={creationResult.rawToken}
            readOnly
            className="settings-input settings-input--spaced settings-token"
          />
          <button
            type="button"
            data-testid="sharing-dismiss-creation-result"
            onClick={() => setCreationResult(null)}
            className="settings-action-btn settings-action-btn--spaced"
          >
            Dismiss
          </button>
        </div>
      )}

      {inviteUrl && (
        <input
          data-testid="sharing-invite-url"
          value={inviteUrl}
          readOnly
          className="settings-input settings-section settings-token"
        />
      )}
    </div>
  )
}
