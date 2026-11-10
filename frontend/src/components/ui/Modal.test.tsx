import { render } from '@testing-library/react'
import { expect, it } from 'bun:test'
import { Modal } from './Modal'

it('holds the original body overflow until the final modal lease closes', () => {
  document.body.style.overflow = 'auto'
  const parent = render(<Modal isOpen onClose={() => {}}>Reader</Modal>)
  const child = render(<Modal isOpen onClose={() => {}}>Documents</Modal>)
  expect(document.body.style.overflow).toBe('hidden')
  parent.unmount()
  expect(document.body.style.overflow).toBe('hidden')
  child.unmount()
  expect(document.body.style.overflow).toBe('auto')
  document.body.style.overflow = ''
})
