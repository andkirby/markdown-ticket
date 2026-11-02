import { readStorageBool, writeStorageString } from './settingsPreferences'

/**
 * MDT-248 UAT r12 (TASK-12b) — reader ticket-details disclosure preference.
 *
 * The compact reader header collapses the badge row behind a details
 * control; the expanded/collapsed choice is a browser/device-wide preference
 * (BR-1.16): it survives tickets, projects and viewer reopen. Default is
 * collapsed. Storage-unavailable/invalid falls back to the safe collapsed
 * default for the session (in-memory toggling still works). Repository
 * documents hide the badge row without rewriting the preference.
 */
const DETAILS_KEY = 'mdt-settings-reader-details-expanded'

export function getReaderDetailsExpanded(): boolean {
  return readStorageBool(DETAILS_KEY, false)
}

export function setReaderDetailsExpanded(expanded: boolean): void {
  writeStorageString(DETAILS_KEY, expanded ? 'true' : 'false')
}
