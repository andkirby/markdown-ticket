import type { TicketDocumentPickerProps } from './TicketDocumentPicker'
import { ArrowLeftToLine, ArrowRightToLine, ChevronDown } from 'lucide-react'
import { useContext, useMemo, useRef } from 'react'
import { useReaderPinnedDocuments } from '../../config/readerPinnedDocuments'
import { Tab, TabRow } from '../ui/Tab'
import { readerDocumentShortcuts, selectedReaderShortcut } from './readerDocumentShortcuts'
import { ReaderFamilyMenu } from './ReaderFamilyMenu'
import { ReaderNavigatorContext, useReaderNavigatorController } from './readerNavigatorContext'
import { ReaderShortcutButton } from './ReaderShortcutButton'
import TicketDocumentPicker from './TicketDocumentPicker'
import { MAIN_ROW } from './ticketDocumentPickerRows'
import { useReaderPinCollection } from './useReaderPinCollection'
import { useReaderShortcutLayout } from './useReaderShortcutLayout'

const NO_RECENT_DOCUMENTS: readonly string[] = []

interface ReaderDocumentNavigationProps extends TicketDocumentPickerProps {
  ownerKey: string
  treeKnown?: boolean
  recentPaths?: readonly string[]
  selectedFilePath?: string
}

/** @testid main-doc-shortcuts / ref-doc-shortcuts — source-owned shortcut rail. */
export function ReaderDocumentNavigation(props: ReaderDocumentNavigationProps) {
  const parent = useContext(ReaderNavigatorContext)
  const local = useReaderNavigatorController()
  return <ReaderNavigatorContext.Provider value={parent ?? local}><ReaderDocumentNavigationContent {...props} /></ReaderNavigatorContext.Provider>
}

function ReaderDocumentNavigationContent({ ownerKey, treeKnown = true, recentPaths = NO_RECENT_DOCUMENTS, selectedFilePath, ...props }: ReaderDocumentNavigationProps) {
  const { rows, selectedPath, pane = 'main', testIdPrefix, labelTestId, onSelect, onOpenOpposite } = props
  const pins = useReaderPinnedDocuments()
  const shortcuts = useMemo(() => readerDocumentShortcuts(rows, pins, ownerKey, recentPaths), [rows, pins, ownerKey, recentPaths])
  const current = selectedReaderShortcut(shortcuts, selectedPath)
  const rootRef = useRef<HTMLDivElement>(null)
  const menu = useReaderPinCollection(props.sourceKey ?? ownerKey, shortcuts, rootRef)
  const activate = (item: (typeof shortcuts)[number], target: HTMLElement | null) => {
    if ((item.members?.length ?? 0) > 1) {
      props.onOpen?.()
      menu.show(item, target)
    }
    else {
      onSelect(item.row)
    }
  }
  const measureRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const layout = useReaderShortcutLayout(shortcuts, selectedPath, railRef, measureRef, treeKnown)
  const pinShortcuts = shortcuts.filter(item => item.pinned)
  const Transfer = pane === 'main' ? ArrowRightToLine : ArrowLeftToLine
  const destination = pane === 'main' ? 'right' : 'left'
  if (treeKnown && shortcuts.length === 1) {
    return (
      <div className="reader-document-navigation reader-document-navigation--single" ref={rootRef} tabIndex={-1} role="group" aria-label="Ticket document navigation" data-testid={`${testIdPrefix}-navigation`}>
        <span className="reader-pane-toolbar__label" aria-current="page" data-testid={labelTestId}>Main</span>
        {onOpenOpposite && <button type="button" className="reader-pane-toolbar__button" data-testid={`${testIdPrefix}-current-beside`} title={`Open Main in ${destination} pane`} aria-label={`Open ${ownerKey} Main in ${destination} pane`} onClick={() => onOpenOpposite(MAIN_ROW)}><Transfer aria-hidden="true" /></button>}
      </div>
    )
  }
  return (
    <div className="reader-document-navigation" ref={rootRef} data-testid={`${testIdPrefix}-navigation`}>
      {treeKnown
        ? (
            <TabRow ref={railRef} className="reader-document-navigation__rail" flow="fit" embedded role="group" aria-label="Ticket document shortcuts" data-testid={`${testIdPrefix}-shortcuts`}>
              {layout.visible.map(item => (
                <ReaderShortcutButton
                  key={item.relativePath}
                  item={item}
                  active={item === current}
                  pane={pane}
                  labelTestId={labelTestId}
                  labelLimit={layout.compact ? 'short' : 'regular'}
                  expanded={menu.open && menu.collection === item}
                  onActivate={target => activate(item, target)}
                />
              ))}
            </TabRow>
          )
        : <span className="reader-pane-toolbar__label reader-document-navigation__pending" data-testid={labelTestId}>{props.label}</span>}
      <TicketDocumentPicker
        {...props}
        sourceLabel={ownerKey}
        treeKnown={treeKnown}
        pinShortcuts={pinShortcuts}
        overflowPins={pinShortcuts.filter(item => !layout.visible.includes(item))}
      />
      <ReaderFamilyMenu collection={menu.collection} ownerKey={ownerKey} pane={pane} open={menu.open} anchor={menu.triggerRef} restoreFocusRef={menu.restoreFocusRef} restoreFocus={menu.restoreFocus} setOpen={menu.setOpen} selectedPath={selectedPath} selectedFilePath={selectedFilePath} onSelect={onSelect} onOpenOpposite={onOpenOpposite} />
      <div ref={measureRef} className="reader-document-navigation__measure" aria-hidden="true">
        {shortcuts.flatMap(item => ['expanded', 'compact'].map(mode => (
          <Tab key={`${item.row.path}:${mode}`} preview labelLimit={mode === 'compact' ? 'short' : 'regular'} suffix={(item.members?.length ?? 0) > 1 && <ChevronDown />} data-measure-path={item.row.path} data-mode={mode}>
            {item.label}
          </Tab>
        )))}
      </div>
    </div>
  )
}
