import type { ReactNode } from 'react'
import type { Ticket } from '../../../types'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { usePinActions } from './usePinActions'

afterEach(cleanup)

const target = { projectCode: 'MDT', ticketCode: 'MDT-007' }
const ticket = { code: 'MDT-007', title: 'Live title', status: 'Approved', priority: 'High' } as Ticket

function mount(from = '/prj/MDT', removePin = mock(() => true)) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[from]}>{children}</MemoryRouter>
  const view = renderHook(({ projectCode, tickets }) => {
    const navigate = useNavigate()
    const location = useLocation()
    return {
      ...usePinActions({ projectCode, tickets, navigate, removePin }),
      url: `${location.pathname}${location.search}`,
      back: () => navigate(-1),
    }
  }, { wrapper, initialProps: { projectCode: 'MDT', tickets: [ticket] } })
  return { ...view, removePin }
}

describe('project pin action delivery', () => {
  it('qualifies live metadata by project and leaves missing targets unresolved', () => {
    const { result, rerender } = mount()
    expect(result.current.resolveMetadata(target)).toEqual({ title: 'Live title', status: 'Approved', priority: 'High' })
    expect(result.current.resolveMetadata({ projectCode: 'WEB', ticketCode: 'MDT-007' })).toBeNull()
    expect(result.current.resolveMetadata({ ...target, ticketCode: 'MDT-999' })).toBeNull()
    rerender({ projectCode: 'MDT', tickets: [{ ...ticket, title: 'Changed', status: 'Implemented' }] })
    expect(result.current.resolveMetadata(target)).toEqual({ title: 'Changed', status: 'Implemented', priority: 'High' })
    rerender({ projectCode: 'WEB', tickets: [ticket] })
    expect(result.current.resolveMetadata(target)).toBeNull()
  })

  it.each([
    '/prj/MDT/ticket/MDT-003?view=list',
    '/prj/MDT/documents?file=docs%2Fguide.md',
    '/prj/MDT/read?doc=docs%2Fguide.md',
  ])('pushes one same-project target from %s and lets Back restore the full source', (from) => {
    const { result } = mount(from)
    act(() => result.current.openPin(target))
    expect(result.current.url).toBe('/prj/MDT/ticket/MDT-007')
    act(() => result.current.back())
    expect(result.current.url).toBe(from)
  })

  it('opens a cross-project or missing target through the existing route error owner', () => {
    const { result } = mount()
    act(() => result.current.openPin({ projectCode: 'WEB', ticketCode: 'WEB-404' }))
    expect(result.current.url).toBe('/prj/WEB/ticket/WEB-404')
    expect(result.current.resolveMetadata({ projectCode: 'WEB', ticketCode: 'WEB-404' })).toBeNull()
  })

  it('delegates unpin identity and permission to the existing capability', () => {
    const { result, removePin } = mount('/prj/MDT', mock(() => false))
    act(() => result.current.unpin(target))
    expect(removePin).toHaveBeenCalledTimes(1)
    expect(removePin).toHaveBeenCalledWith('MDT', 'MDT-007')
    expect(result.current.url).toBe('/prj/MDT')
    act(() => result.current.openPin(target))
    expect(result.current.url).toBe('/prj/MDT/ticket/MDT-007')
  })
})
