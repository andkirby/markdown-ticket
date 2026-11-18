import type { DraftRow } from './PinnedDocumentsEditor'
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { useState } from 'react'
import { PinnedDocumentsEditor } from './PinnedDocumentsEditor'

afterEach(cleanup)

const initial: DraftRow[] = [
  { id: 7, path: 'requirements.md', label: 'Requirements' },
  { id: 9, path: 'tasks.md', label: 'Work' },
  { id: 11, path: 'uat.md', label: 'Acceptance' },
]

function renderEditor() {
  const moves = mock((_id: number, _target: number) => {})
  const save = mock(() => {})
  function Harness() {
    const [rows, setRows] = useState(initial)
    const [dirty, setDirty] = useState(false)
    const edit = (next: DraftRow[]) => {
      setRows(next)
      setDirty(true)
    }
    return (
      <PinnedDocumentsEditor
        rows={rows}
        dirty={dirty}
        saving={false}
        error={null}
        message={null}
        onEdit={edit}
        onMove={(id, target) => {
          moves(id, target)
          const next = [...rows]
          next.splice(target, 0, ...next.splice(next.findIndex(row => row.id === id), 1))
          edit(next)
        }}
        onSave={save}
        onAdd={() => {}}
        onDefaults={() => {}}
        onCancel={() => {}}
      />
    )
  }
  render(<Harness />)
  const values = new Map<string, string>()
  const dataTransfer = { types: ['application/x-mdt-reader-pin', 'text/plain'], setData: (type: string, value: string) => values.set(type, value), getData: (type: string) => values.get(type) ?? '', setDragImage: mock((_image: Element, _x: number, _y: number) => {}), effectAllowed: '', dropEffect: '' }
  return { moves, save, dataTransfer }
}

describe('Native pin preview and staged editor boundary', () => {
  it('admits the retargeted native row during held preview and stages only on drop', () => {
    const { dataTransfer, moves, save } = renderEditor()
    const source = screen.getAllByTestId('reader-pin-row')[0]
    const handle = screen.getByRole('button', { name: 'Drag document 1 to reorder' })
    fireEvent.dragStart(handle, { dataTransfer })
    fireEvent.dragOver(screen.getAllByTestId('reader-pin-row')[2], { dataTransfer })
    expect((screen.getByLabelText('Document 3 path') as HTMLInputElement).value).toBe('requirements.md')
    expect(source.getAttribute('data-dragging')).toBe('true')
    expect(dataTransfer.setDragImage.mock.calls[0]?.[0] === source).toBe(true)
    expect(source.isConnected).toBe(true)
    const enter = createEvent.dragEnter(source, { dataTransfer })
    fireEvent(source, enter)
    expect(enter.defaultPrevented).toBe(true)
    expect((enter as DragEvent).dataTransfer?.dropEffect).toBe('move')
    expect(moves).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
    expect((screen.getByRole('button', { name: 'Save pins' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.drop(source, { dataTransfer })
    fireEvent.dragEnd(handle, { dataTransfer })
    expect(moves).toHaveBeenCalledWith(7, 2)
    expect((screen.getByRole('button', { name: 'Save pins' }) as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByLabelText('Document 1 path') as HTMLInputElement).value).toBe('tasks.md')
    expect(save).not.toHaveBeenCalled()
  })

  it.each([
    [1, 275, 'requirements.md', 'tasks.md'],
    [3, 276, 'uat.md', 'requirements.md'],
  ] as const)('admits the native midpoint pixel when dragging document %i', (sourceIndex, clientY, draggedPath, firstPath) => {
    const { dataTransfer, moves } = renderEditor()
    const target = screen.getAllByTestId('reader-pin-row')[1]
    target.getBoundingClientRect = () => ({ top: 246, height: 59 } as DOMRect)
    fireEvent.dragStart(screen.getByRole('button', { name: `Drag document ${sourceIndex} to reorder` }), { dataTransfer })
    const over = createEvent.dragOver(target, { dataTransfer })
    Object.defineProperty(over, 'clientY', { value: clientY })
    fireEvent(target, over)
    expect((screen.getByLabelText('Document 2 path') as HTMLInputElement).value).toBe(draggedPath)
    fireEvent.drop(target, { dataTransfer })
    expect(moves).toHaveBeenCalledTimes(1)
    expect((screen.getByLabelText('Document 1 path') as HTMLInputElement).value).toBe(firstPath)
  })

  it('cancels held order without losing edited values or stable field/row identity', () => {
    const { dataTransfer, moves } = renderEditor()
    const input = screen.getByLabelText('Document 1 short label')
    fireEvent.change(input, { target: { value: 'Edited requirement' } })
    const source = screen.getAllByTestId('reader-pin-row')[0]
    const handle = screen.getByRole('button', { name: 'Drag document 1 to reorder' })
    fireEvent.dragStart(handle, { dataTransfer })
    fireEvent.dragOver(screen.getAllByTestId('reader-pin-row')[2], { dataTransfer })
    expect(screen.getByLabelText('Document 3 short label') === input).toBe(true)
    fireEvent.dragEnd(handle, { dataTransfer })
    expect(screen.getByLabelText('Document 1 short label') === input).toBe(true)
    expect((input as HTMLInputElement).value).toBe('Edited requirement')
    expect(screen.getAllByTestId('reader-pin-row')[0] === source).toBe(true)
    expect(moves).not.toHaveBeenCalled()
  })

  it('ignores foreign native drags and unowned drops', () => {
    const { dataTransfer, moves } = renderEditor()
    const target = screen.getAllByTestId('reader-pin-row')[1]
    const idle = createEvent.dragEnter(target, { dataTransfer })
    fireEvent(target, idle)
    expect(idle.defaultPrevented).toBe(false)
    fireEvent.dragStart(screen.getByRole('button', { name: 'Drag document 1 to reorder' }), { dataTransfer })
    const foreign = { ...dataTransfer, types: ['text/plain'] }
    const enter = createEvent.dragEnter(target, { dataTransfer: foreign })
    fireEvent(target, enter)
    expect(enter.defaultPrevented).toBe(false)
    fireEvent.drop(target, { dataTransfer: foreign })
    expect(moves).not.toHaveBeenCalled()
  })
})
