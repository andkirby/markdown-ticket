import { SELECTOR_PREFS_SYNC_EVENT } from '../components/ProjectSelector/selectorEvents'
import { setTicketKeyOptions } from './ticketKeyConfig'

/** Existing same-browser consumers; deliberately limited to these selectors. */
export function notifyConfigConsumers(selector: string, effective: unknown): void {
  if (selector === 'ui.projectSelector.visibleCount' || selector === 'ui.projectSelector.compactInactive')
    window.dispatchEvent(new CustomEvent(SELECTOR_PREFS_SYNC_EVENT))
  if (typeof effective === 'boolean' && (selector === 'ui.ticketKey.typeIconNearKey' || selector === 'ui.ticketKey.typeIconInBadge'))
    setTicketKeyOptions(selector === 'ui.ticketKey.typeIconNearKey' ? { typeIconNearKey: effective } : { typeIconInBadge: effective })
}
