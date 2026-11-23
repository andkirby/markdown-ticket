import { ArrowUpToLine } from 'lucide-react'
import { Tab, TabRow } from '../ui/Tab'

interface ReaderPaneSwitchProps {
  activePane: 'main' | 'reference'
  mainLabel: string
  referenceLabel: string
  onMain: () => void
  onReference: () => void
  onPromote: () => void
}

/**
 * Explicit access to both documents when two readable columns cannot fit.
 * @testid reader-pane-switch — narrow comparison navigation
 * @testid reader-reference-switch — reveal reference without closing main
 * @testid reader-use-reference-main — promote reference on narrow surfaces
 */
export function ReaderPaneSwitch({ activePane, mainLabel, referenceLabel, onMain, onReference, onPromote }: ReaderPaneSwitchProps) {
  return (
    <TabRow fill role="group" aria-label="Reader panes" data-testid="reader-pane-switch">
      <Tab detail={mainLabel} aria-pressed={activePane === 'main'} aria-label="Show main document" title={`Main: ${mainLabel}`} data-testid="ticket-side-pane-back-to-ticket" onClick={onMain}>Main</Tab>
      <Tab detail={referenceLabel} aria-pressed={activePane === 'reference'} aria-label="Show reference document" title={`Reference: ${referenceLabel}`} data-testid="reader-reference-switch" onClick={onReference}>Reference</Tab>
      {activePane === 'reference' && (
        <button type="button" className="reader-pane-toolbar__button" aria-label="Use reference as main" title="Use reference as main" data-testid="reader-use-reference-main" onClick={onPromote}><ArrowUpToLine aria-hidden="true" /></button>
      )}
    </TabRow>
  )
}
