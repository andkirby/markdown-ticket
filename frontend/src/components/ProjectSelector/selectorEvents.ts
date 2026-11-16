import type { SelectorState } from './types'

export const SELECTOR_STATE_SYNC_EVENT = 'mdt:selector-state-updated'
export const SELECTOR_PREFS_SYNC_EVENT = 'mdt:selector-prefs-updated'

export function broadcastSelectorState(state: Record<string, SelectorState>) {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(new CustomEvent<Record<string, SelectorState>>(SELECTOR_STATE_SYNC_EVENT, {
    detail: state,
  }))
}
