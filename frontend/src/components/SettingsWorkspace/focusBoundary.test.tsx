import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, mock } from 'bun:test'
import { trapTab } from '../ui/modalFocus'
import { FocusedEditor } from './FocusedEditor'

afterEach(cleanup)

it('wraps visible focus targets while a responsive destination is hidden', () => {
  render(
    <section onKeyDown={event => trapTab(event, event.currentTarget)}>
      <button>First</button>
      <button>Last visible</button>
      <div style={{ display: 'none' }}><button>Hidden destination</button></div>
      <div hidden><button>Hidden attribute</button></div>
      <div style={{ visibility: 'hidden' }}><button>Invisible target</button></div>
      <div ref={element => element?.setAttribute('inert', '')}><button>Inert target</button></div>
    </section>,
  )
  const first = screen.getByText('First')
  const last = screen.getByText('Last visible')
  first.focus()
  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(last)
  fireEvent.keyDown(last, { key: 'Tab' })
  expect(document.activeElement).toBe(first)
})

it('lets a child consume Escape before dismissing a focused editor', () => {
  const close = mock()
  render(
    <FocusedEditor title="Editor" onClose={close}>
      <button onKeyDown={event => event.preventDefault()}>Child boundary</button>
      <button>Ordinary control</button>
    </FocusedEditor>,
  )
  fireEvent.keyDown(screen.getByText('Child boundary'), { key: 'Escape' })
  expect(close).not.toHaveBeenCalled()
  fireEvent.keyDown(screen.getByText('Ordinary control'), { key: 'Escape' })
  expect(close).toHaveBeenCalledTimes(1)
})
