import type { SubDocument } from '@mdt/shared/models/SubDocument'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { useTicketDocumentRealtime } from './useTicketDocumentRealtime'

const files = (...names: string[]): SubDocument[] => names.map(name => ({ name, kind: 'file', children: [] }))
afterEach(cleanup)

describe('Reader tree ownership during opposite-pane navigation', () => {
  it('does not treat the previous ticket selection as removed when a new owner arrives', () => {
    const removed = mock(() => {})
    const { result, rerender } = renderHook(({ ownerKey, tree, selectedPath }) => useTicketDocumentRealtime({ ownerKey, initialSubdocuments: tree, selectedPath, onActiveRemoved: removed }), {
      initialProps: { ownerKey: 'ABC:ABC-001', tree: files('architecture'), selectedPath: 'architecture' },
    })
    const nextTree = files('plan')
    // Route selection and the new ticket tree settle in separate renders.
    rerender({ ownerKey: 'ABC:ABC-002', tree: nextTree, selectedPath: 'architecture' })
    expect(removed).not.toHaveBeenCalled()
    expect(result.current.subdocuments).toEqual(nextTree)
    rerender({ ownerKey: 'ABC:ABC-002', tree: nextTree, selectedPath: 'plan' })
    act(() => result.current.handleSSEUpdate([]))
    expect(removed).toHaveBeenCalledTimes(1)
  })

  it('still reconciles an actual same-owner tree deletion', () => {
    const removed = mock(() => {})
    const { rerender } = renderHook(({ tree }) => useTicketDocumentRealtime({ ownerKey: 'ABC:ABC-001', initialSubdocuments: tree, selectedPath: 'architecture', onActiveRemoved: removed }), {
      initialProps: { tree: files('architecture', 'review') },
    })
    rerender({ tree: files('review') })
    expect(removed).toHaveBeenCalledTimes(1)
  })
})
