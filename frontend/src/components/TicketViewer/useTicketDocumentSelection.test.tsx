import type { SubDocument } from '@mdt/domain-contracts'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'bun:test'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { useTicketDocumentNavigation } from './useTicketDocumentNavigation'

afterEach(cleanup)

function wrapper({ children }: { children: React.ReactNode }) {
  return <MemoryRouter initialEntries={['/prj/ABC/ticket/ABC-003/requirements.md']}>{children}</MemoryRouter>
}

const subdocuments = ['requirements', 'tasks'].map(name => ({ name, kind: 'file', children: [], filePath: `ABC-003/${name}.md` })) as SubDocument[]

function reader() {
  return renderHook(() => ({
    navigation: useTicketDocumentNavigation({ subdocuments, ticketCode: 'ABC-003', projectCode: 'ABC' }),
    location: useLocation(),
  }), { wrapper })
}

it('reselecting the loaded canonical file is a no-op without another pending state or URL identity', () => {
  const { result } = reader()
  const location = result.current.location
  expect(result.current.navigation.selectedPath).toBe('requirements')
  act(() => result.current.navigation.selectPath('requirements'))
  expect(result.current.navigation.pendingPath).toBeNull()
  expect(result.current.location).toBe(location)
})

it('reselecting a pending file preserves its original completion and becomes a no-op after load', () => {
  const { result } = reader()
  act(() => result.current.navigation.selectPath('tasks'))
  const pendingLocation = result.current.location
  expect(result.current.navigation.pendingPath).toBe('tasks')
  act(() => result.current.navigation.selectPath('tasks'))
  expect(result.current.navigation.pendingPath).toBe('tasks')
  expect(result.current.location).toBe(pendingLocation)
  act(() => result.current.navigation.confirmPathSwitch())
  act(() => result.current.navigation.selectPath('tasks'))
  expect(result.current.navigation.pendingPath).toBeNull()
  expect(result.current.location).toBe(pendingLocation)
})
