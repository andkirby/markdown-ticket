import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Modal, ModalBody, ModalHeader } from '../ui/Modal'
import { trapTab } from '../ui/modalFocus'

/** Shared focus boundary only; drafts and commands belong to each feature. */
export function FocusedEditor({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null
    bodyRef.current
      ?.querySelector<HTMLElement>('input, button, select')
      ?.focus()
    return () => {
      if (trigger?.isConnected)
        trigger.focus()
    }
  }, [])
  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      overlayClassName="settings-editor-overlay"
      className="settings-editor"
      closeOnOverlayClick={false}
      closeOnEscape={false}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.defaultPrevented)
          return
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
        if (event.key === 'Tab')
          trapTab(event, bodyRef.current?.parentElement ?? null)
      }}
    >
      <ModalHeader title={title} onClose={onClose} />
      <ModalBody ref={bodyRef} className="settings-editor__body">
        {children}
      </ModalBody>
    </Modal>
  )
}
