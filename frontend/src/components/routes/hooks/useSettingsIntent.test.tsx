import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { useSettingsIntent } from './useSettingsIntent'

afterEach(cleanup)
function wrapper(url: string) {
  return ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  )
}
function useFixture() {
  return {
    ...useSettingsIntent(),
    location: useLocation(),
    navigate: useNavigate(),
  }
}
describe('Settings query intent', () => {
  it('keeps pathname, reader document, unrelated query and hash through category changes and contextual Back', () => {
    const { result } = renderHook(useFixture, {
      wrapper: wrapper('/prj/MDT/read?doc=docs%2Fguide.md&filter=mine#heading'),
    })
    act(() => result.current.open('reading', 'ui.reader.pinnedDocuments'))
    expect(result.current.location.pathname).toBe('/prj/MDT/read')
    expect(new URLSearchParams(result.current.location.search).get('doc')).toBe(
      'docs/guide.md',
    )
    act(() => result.current.open('appearance'))
    expect(result.current.location.hash).toBe('#heading')
    act(() => result.current.close())
    expect(result.current.location.search).toBe(
      '?doc=docs%2Fguide.md&filter=mine',
    )
    expect(result.current.location.hash).toBe('#heading')
  })
  it('uses one history entry so browser Back returns directly to the source', () => {
    const { result } = renderHook(useFixture, {
      wrapper: wrapper('/prj/MDT/ticket/MDT-001?view=list'),
    })
    act(() => result.current.open('general'))
    act(() => result.current.open('links'))
    act(() => result.current.navigate(-1))
    expect(result.current.isOpen).toBe(false)
    expect(result.current.location.pathname).toBe('/prj/MDT/ticket/MDT-001')
    expect(result.current.location.search).toBe('?view=list')
  })
  it('closes a direct Settings URL without fabricating reader history', () => {
    const { result } = renderHook(useFixture, {
      wrapper: wrapper(
        '/prj/MDT/read?doc=README.md&settings=appearance&setting=theme&extra=yes',
      ),
    })
    expect(result.current.isOpen).toBe(true)
    act(() => result.current.close())
    expect(result.current.location.pathname).toBe('/prj/MDT/read')
    expect(
      new URLSearchParams(result.current.location.search).get('extra'),
    ).toBe('yes')
    expect(
      new URLSearchParams(result.current.location.search).get('settings'),
    ).toBeNull()
  })
  it('preserves direct Settings intent during the existing default-view redirect', () => {
    const { result } = renderHook(useFixture, {
      wrapper: wrapper('/prj/MDT?settings=system&extra=yes'),
    })
    act(() => result.current.viewNavigate('/prj/MDT/list', { replace: true }))
    expect(result.current.location.pathname).toBe('/prj/MDT/list')
    expect(result.current.location.search).toBe('?settings=system&extra=yes')
  })
  it('retains the navigate adapter identity across category changes', () => {
    const { result } = renderHook(useFixture, {
      wrapper: wrapper('/prj/MDT?settings=general'),
    })
    const original = result.current.viewNavigate
    act(() => result.current.open('appearance'))
    expect(result.current.viewNavigate).toBe(original)
  })
  it('restores the surviving origin trigger after browser Back', async () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const { result } = renderHook(useFixture, {
      wrapper: wrapper('/prj/MDT/list'),
    })
    act(() => result.current.open('general'))
    trigger.blur()
    act(() => result.current.navigate(-1))
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})

it('restores an explicitly captured reader trigger after observed route dismissal', async () => {
  const origin = document.createElement('button')
  origin.dataset.testid = 'main-doc-picker-trigger'
  const transient = document.createElement('button')
  document.body.append(origin, transient)
  transient.focus()
  const { result } = renderHook(useFixture, {
    wrapper: wrapper('/prj/MDT/ticket/MDT-001'),
  })
  act(() => {
    result.current.captureReturnTarget(origin)
    result.current.open('reading')
  })
  origin.remove()
  const replacement = document.createElement('button')
  replacement.dataset.testid = 'main-doc-picker-trigger'
  document.body.append(replacement)
  act(() => result.current.close())
  await waitFor(() => expect(document.activeElement).toBe(replacement))
})
