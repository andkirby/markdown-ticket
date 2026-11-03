import type { BuildIdentity } from '@mdt/domain-contracts'
import { parseBuildIdentity } from '@mdt/shared/utils/buildIdentity'
import { useEffect, useState } from 'react'
import { authFetch } from '../../auth/authFetch'
import { frontendBuildIdentity } from '../../config/buildIdentity'

/** Mount only for owners; unmount clears operational data on access downgrade. */
export function BuildIdentityInfo() {
  const [backend, setBackend] = useState<BuildIdentity | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    let active = true
    void authFetch('/api/system/build').then(async (response) => {
      if (!response.ok)
        throw new Error('Build diagnostics unavailable')
      const identity = parseBuildIdentity(await response.json(), 'backend')
      if (active)
        setBackend(identity)
    }).catch(() => {
      if (active)
        setUnavailable(true)
    })
    return () => {
      active = false
    }
  }, [])

  return (
    <section role="group" aria-label="Build identity" className="settings-group">
      <h3 className="settings-label">Build identity</h3>
      <p className="settings-desc">Identity captured for each running artifact. Unknown means no build provenance is available.</p>
      <pre className="settings-desc" aria-label="Frontend build">{JSON.stringify(frontendBuildIdentity, null, 2)}</pre>
      <pre className="settings-desc" aria-label="Backend build">{backend ? JSON.stringify(backend, null, 2) : unavailable ? 'Backend identity unavailable' : 'Loading backend identity…'}</pre>
    </section>
  )
}
