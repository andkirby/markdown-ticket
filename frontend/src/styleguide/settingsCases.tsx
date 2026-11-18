import { useState } from 'react'
import { SettingsModal } from '../components/SettingsModal'

/** Production browser-preference workspace; static previews make no owner API requests. */
export function SettingsCases() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="settings-action-btn" onClick={() => setOpen(true)}>Open Settings workspace</button>
      <SettingsModal isOpen={open} onClose={() => setOpen(false)} canUseOwnerEndpoints={false} />
    </>
  )
}
