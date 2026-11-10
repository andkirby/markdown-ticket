import type { PickerRow } from './ticketDocumentPickerRows'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'bun:test'
import TicketDocumentPicker from './TicketDocumentPicker'

const rows: PickerRow[] = [
  { path: 'bdd', name: 'bdd', kind: 'folder', depth: 0 },
  { path: 'bdd.scenario-1', name: 'scenario-1', kind: 'file', depth: 1, filePath: 'CRS-1/bdd.scenario-1.md' },
  { path: 'bdd/legacy', name: 'legacy', kind: 'file', depth: 1, filePath: 'CRS-1/bdd/legacy.md' },
]

function q(container: HTMLElement, selector: string): Element | null {
  return container.ownerDocument.querySelector(selector)
}

describe('TicketDocumentPicker folder expansion', () => {
  it('opens All documents as a source-and-pane-labelled collection dialog', async () => {
    render(<TicketDocumentPicker label="Main" sourceLabel="ABC-003" rows={rows} selectedPath="main" pane="reference" onSelect={() => {}} testIdPrefix="ref-doc" />)
    const trigger = screen.getByTestId('ref-doc-picker-trigger')
    expect(trigger).toHaveTextContent('All documents')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    await act(async () => {
      fireEvent.click(trigger)
    })
    expect(screen.getByRole('dialog')).toHaveAccessibleName(/ABC-003.*Right pane/)
    expect(screen.getByRole('button', { name: 'Close documents' })).toBeInTheDocument()
  })

  it('collapsed folder hides children; expanding reveals them', async () => {
    const { container } = render(
      <TicketDocumentPicker
        label="Main"
        rows={rows}
        selectedPath={null}
        onSelect={() => {}}
        testIdPrefix="main-doc"
      />,
    )
    await act(async () => {
      fireEvent.click(screen.getByTestId('main-doc-picker-trigger'))
    })
    // collapsed: folder row visible, children not rendered
    expect(q(container, '[data-doc-path="bdd"]')).toBeTruthy()
    expect(q(container, '[data-doc-path="bdd.scenario-1"]')).toBeNull()

    // expand the folder
    const folderBtn = q(container, '[data-doc-path="bdd"] button.ticket-doc-picker__folder')
    expect(folderBtn).toBeTruthy()
    fireEvent.click(folderBtn as HTMLElement)

    // children revealed
    expect(q(container, '[data-doc-path="bdd.scenario-1"]')).toBeTruthy()
    expect(q(container, '[data-doc-path="bdd/legacy"]')).toBeTruthy()

    // collapse again
    fireEvent.click(folderBtn as HTMLElement)
    expect(q(container, '[data-doc-path="bdd.scenario-1"]')).toBeNull()
  })

  it('beside action invokes the handler and closes the panel', async () => {
    let besideFor: string | null = null
    const { container } = render(
      <TicketDocumentPicker
        label="Main"
        rows={rows}
        selectedPath={null}
        onSelect={() => {}}
        onOpenOpposite={(row) => { besideFor = row.path }}
        testIdPrefix="main-doc"
      />,
    )
    await act(async () => {
      fireEvent.click(screen.getByTestId('main-doc-picker-trigger'))
    })
    const btn = q(container, '[data-doc-path="bdd"] button.ticket-doc-picker__folder')
    fireEvent.click(btn as HTMLElement)
    const beside = q(container, '[data-doc-path="bdd.scenario-1"] button.ticket-doc-picker__beside')
    fireEvent.click(beside as HTMLElement)
    expect(besideFor).toBe('bdd.scenario-1')
    expect(q(container, '[data-testid="main-doc-picker-panel"]')).toBeNull()
  })
})
