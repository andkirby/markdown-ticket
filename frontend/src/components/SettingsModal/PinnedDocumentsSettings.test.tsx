import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { getReaderPinnedDocuments, resetReaderPinnedDocuments } from '../../config/readerPinnedDocuments'
import { PinnedDocumentsSettings } from './PinnedDocumentsSettings'

const initial = [{ path: 'requirements.md' }, { path: 'tasks.md' }, { path: 'uat.md' }]
const originalFetch = globalThis.fetch
let patches: unknown[]
let rejectSave: boolean

beforeEach(() => {
  patches = []
  rejectSave = false
  resetReaderPinnedDocuments()
  globalThis.fetch = mock(async (input: RequestInfo | URL, options?: RequestInit) => {
    if (options?.method === 'PATCH') {
      const body = JSON.parse(String(options.body))
      patches.push(body)
      expect(new Headers(options.headers).get('X-MDT-Owner-Intent')).toBe('1')
      if (rejectSave)
        return Response.json({ message: 'disk unavailable' }, { status: 500 })
      return Response.json({ selector: body.selector, effective: body.value, filePath: 'user.toml' })
    }
    expect(String(input)).toBe('/api/config/selectors')
    return Response.json({ selectors: [{ selector: 'ui.reader.pinnedDocuments', value: initial }] })
  }) as unknown as typeof globalThis.fetch
})

afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
  resetReaderPinnedDocuments()
})

async function openEditor() {
  render(<PinnedDocumentsSettings enabled />)
  return await screen.findByLabelText('Document 1 path')
}

describe('pinned document editor', () => {
  it('uses compact placeholders without losing accessible names', async () => {
    await openEditor()
    expect(screen.getAllByPlaceholderText('Document path')).toHaveLength(3)
    expect(screen.getAllByPlaceholderText('Short label (optional)')).toHaveLength(3)
    expect(screen.queryByText('Document path')).toBeNull()
    expect(screen.getByLabelText('Document 1 path')).toHaveValue('requirements.md')
  })

  it('previews full-row dragging before release and restores the draft on cancellation', async () => {
    await openEditor()
    const values = new Map<string, string>()
    const dataTransfer = { types: ['application/x-mdt-reader-pin'], effectAllowed: '', setData: (type: string, value: string) => values.set(type, value), getData: (type: string) => values.get(type) ?? '', setDragImage: mock(() => {}) }
    const originalRow = screen.getAllByTestId('reader-pin-row')[0]
    const handle = screen.getByRole('button', { name: 'Drag document 1 to reorder' })
    fireEvent.dragStart(handle, { dataTransfer })
    expect(dataTransfer.setDragImage.mock.calls[0]?.[0] === originalRow).toBe(true)
    fireEvent.dragOver(screen.getAllByTestId('reader-pin-row')[2], { dataTransfer })
    expect(screen.getByLabelText('Document 3 path')).toHaveValue('requirements.md')
    expect(originalRow).toHaveAttribute('data-dragging', 'true')
    expect(screen.getByRole('button', { name: 'Save pins' })).toBeDisabled()
    expect(getReaderPinnedDocuments()).toEqual(initial)
    expect(patches).toEqual([])
    fireEvent.dragEnd(handle, { dataTransfer })
    expect(screen.getByLabelText('Document 1 path')).toHaveValue('requirements.md')
    expect(originalRow).not.toHaveAttribute('data-dragging')
    expect(screen.getByRole('button', { name: 'Save pins' })).toBeDisabled()
  })
  it('stages order and labels, then atomically saves the whole list', async () => {
    await openEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Move document 1 down' }))
    fireEvent.change(screen.getByLabelText('Document 1 short label'), { target: { value: ' Work ' } })
    expect(getReaderPinnedDocuments()).toEqual(initial)
    fireEvent.click(screen.getByRole('button', { name: 'Save pins' }))
    await screen.findByText('Saved. Both reader panes use these pins.')
    expect(patches).toEqual([{ selector: 'ui.reader.pinnedDocuments', value: [{ path: 'tasks.md', label: 'Work' }, { path: 'requirements.md' }, { path: 'uat.md' }] }])
    expect(getReaderPinnedDocuments()[0]).toEqual({ path: 'tasks.md', label: 'Work' })
  })

  it('supports adding/removing paths from any ticket and canceling without a write', async () => {
    await openEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Add document' }))
    fireEvent.change(screen.getByLabelText('Document 4 path'), { target: { value: 'another-ticket/review.md' } })
    fireEvent.click(screen.getByRole('button', { name: 'Remove document 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('Document 2 path')).toHaveValue('tasks.md')
    expect(screen.queryByLabelText('Document 4 path')).toBeNull()
    expect(patches).toEqual([])
    expect(getReaderPinnedDocuments()).toEqual(initial)
  })

  it('keeps the draft and last-good pins after rejection and permits retry', async () => {
    await openEditor()
    fireEvent.change(screen.getByLabelText('Document 1 short label'), { target: { value: 'Reqs' } })
    rejectSave = true
    fireEvent.click(screen.getByRole('button', { name: 'Save pins' }))
    await screen.findByRole('alert')
    expect(screen.getByLabelText('Document 1 short label')).toHaveValue('Reqs')
    expect(getReaderPinnedDocuments()).toEqual(initial)
    rejectSave = false
    fireEvent.click(screen.getByRole('button', { name: 'Save pins' }))
    await screen.findByText('Saved. Both reader panes use these pins.')
    expect(getReaderPinnedDocuments()[0].label).toBe('Reqs')
  })

  it('rejects duplicate canonical paths before making a request', async () => {
    await openEditor()
    fireEvent.change(screen.getByLabelText('Document 2 path'), { target: { value: './requirements.md' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save pins' }))
    expect(screen.getByRole('alert')).toHaveTextContent('already pinned')
    expect(patches).toEqual([])
  })

  it('reorders through a drag handle with the same staged result as Move buttons', async () => {
    await openEditor()
    const values = new Map<string, string>()
    const dataTransfer = { types: ['application/x-mdt-reader-pin'], effectAllowed: '', setData: (type: string, value: string) => values.set(type, value), getData: (type: string) => values.get(type) ?? '', setDragImage: mock(() => {}) }
    fireEvent.dragStart(screen.getByRole('button', { name: 'Drag document 1 to reorder' }), { dataTransfer })
    fireEvent.dragOver(screen.getAllByTestId('reader-pin-row')[2], { dataTransfer })
    fireEvent.drop(screen.getAllByTestId('reader-pin-row')[2], { dataTransfer })
    expect(screen.getByLabelText('Document 3 path')).toHaveValue('requirements.md')
    expect(getReaderPinnedDocuments()).toEqual(initial)
    expect(patches).toEqual([])
  })

  it('stages defaults and saves an explicit empty list', async () => {
    await openEditor()
    fireEvent.change(screen.getByLabelText('Document 1 short label'), { target: { value: 'Draft' } })
    fireEvent.click(screen.getByRole('button', { name: 'Restore defaults' }))
    expect(screen.getByLabelText('Document 1 short label')).toHaveValue('')
    expect(patches).toEqual([])
    for (let index = 0; index < 3; index++) fireEvent.click(screen.getByRole('button', { name: 'Remove document 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save pins' }))
    await screen.findByText('Saved. Both reader panes use these pins.')
    expect(getReaderPinnedDocuments()).toEqual([])
  })

  it('does not mount write controls or probe config for a read-only session', async () => {
    render(<PinnedDocumentsSettings enabled={false} />)
    expect(screen.getByText(/managed by the owner/)).toBeInTheDocument()
    await waitFor(() => expect(globalThis.fetch).not.toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Save pins' })).toBeNull()
  })

  it('explains load failure and never silently offers defaults as a write', async () => {
    globalThis.fetch = mock(async () => Response.json({}, { status: 500 })) as unknown as typeof globalThis.fetch
    render(<PinnedDocumentsSettings enabled />)
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: 'Save pins' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Retry loading' })).toBeInTheDocument()
  })
})
