import type { ComponentProps } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { MemoryRouter } from 'react-router-dom'
import { TicketSidePane } from './TicketSidePane'

afterEach(cleanup)

function pane(props: Partial<ComponentProps<typeof TicketSidePane>>) {
  return <MemoryRouter><TicketSidePane projectId="MDT" hist={['docs/a.md']} hi={0} visible scrolls={{}} titles={{}} onBack={() => {}} onForward={() => {}} onJump={() => {}} onDiscard={() => {}} onOpenInDocuments={() => {}} onScrollChange={() => {}} {...props} /></MemoryRouter>
}

describe('MDT-289 reference request/display lifetime characterization', () => {
  it('acquires while hidden and reveals the same cached result without another fetch', async () => {
    const fetchContent = mock(async () => '# Hidden source\n\nWarmed content.')
    const onTitleKnown = mock(() => {})
    const { rerender } = render(pane({ visible: false, fetchContent, onTitleKnown }))
    await waitFor(() => expect(onTitleKnown).toHaveBeenCalledWith('docs/a.md', 'Hidden source'))
    expect(screen.queryByRole('complementary')).toBeNull()
    rerender(pane({ fetchContent, onTitleKnown }))
    expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Hidden source')
    expect(fetchContent).toHaveBeenCalledTimes(1)
  })

  it('ignores a superseded success and retains the current requested source', async () => {
    const completions = new Map<string, (content: string) => void>()
    const fetchContent = mock((path: string) => new Promise<string>((resolve) => {
      completions.set(path, resolve)
    }))
    const { rerender } = render(pane({ fetchContent }))
    rerender(pane({ hist: ['docs/a.md', 'docs/b.md'], hi: 1, fetchContent }))
    await act(async () => completions.get('docs/b.md')?.('# Current B\n\nCurrent body.'))
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Current B'))
    await act(async () => completions.get('docs/a.md')?.('# Stale A\n\nDeparted body.'))
    expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Current B')
    expect(document.querySelector('.prose--document')?.textContent).not.toContain('Departed body.')
  })

  it('unmounts a pending request without publishing its late title', async () => {
    let finish!: (content: string) => void
    const fetchContent = mock(() => new Promise<string>((resolve) => {
      finish = resolve
    }))
    const onTitleKnown = mock(() => {})
    const { unmount } = render(pane({ fetchContent, onTitleKnown }))
    unmount()
    await act(async () => finish('# Late source\n\nLate body.'))
    expect(onTitleKnown).not.toHaveBeenCalled()
  })
})
