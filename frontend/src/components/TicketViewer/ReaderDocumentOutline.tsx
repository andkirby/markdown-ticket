import type { OutlineHeading } from './useDocumentOutline'
import * as Popover from '@radix-ui/react-popover'
import { Check, ListTree } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { navigateReaderOutline } from './readerOutlineNavigation'
import { useDocumentOutline } from './useDocumentOutline'

interface ReaderDocumentOutlineProps {
  pane: 'main' | 'reference'
  documentLabel: string
  sourceKey: string
  scrollContainer: () => HTMLElement | null
  enabled?: boolean
}

/**
 * Shared document-scoped Contents control; its icon lives in the pinned pane toolbar.
 * @testid reader-outline-trigger — icon-only Contents action (data-pane identifies source)
 * @testid reader-outline-panel — portaled heading navigation
 * @testid reader-outline-search — filter headings in this document
 * @testid reader-outline-heading — scroll only the owning document
 */
export function ReaderDocumentOutline({ pane, documentLabel, sourceKey, scrollContainer, enabled = true }: ReaderDocumentOutlineProps) {
  const [open, setOpen] = useState(false)
  const [needle, setNeedle] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollFrameRef = useRef(0)
  useEffect(() => () => cancelAnimationFrame(scrollFrameRef.current), [])
  const { headings, current, refresh } = useDocumentOutline(scrollContainer, sourceKey, enabled)
  const minimum = Math.min(...headings.map(heading => heading.level))
  const filtered = headings.filter(heading => heading.text.toLocaleLowerCase().includes(needle.trim().toLocaleLowerCase()))

  const select = (heading?: OutlineHeading) => {
    const root = scrollContainer()
    if (!root || (heading && !root.contains(heading.element)))
      return
    const inset = Number.parseFloat(getComputedStyle(root).scrollPaddingBlockStart) || 0
    const top = heading ? root.scrollTop + heading.element.getBoundingClientRect().top - root.getBoundingClientRect().top - inset : 0
    setOpen(false)
    cancelAnimationFrame(scrollFrameRef.current)
    // Let the menu's focus restoration and the host's click snapshot settle
    // before starting smooth scroll; neither may cancel this explicit intent.
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = requestAnimationFrame(() => {
        if (root.isConnected && (!heading || root.contains(heading.element)))
          root.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      })
    })
  }

  if (!enabled || headings.length === 0)
    return null

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setNeedle('')
        if (next)
          refresh()
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" className="reader-pane-toolbar__button reader-outline__trigger" aria-label={pane === 'main' ? 'Main document contents' : 'Reference document contents'} title="Contents" data-testid="reader-outline-trigger" data-pane={pane}>
          <ListTree aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="reader-outline__panel"
          align="end"
          side="bottom"
          sideOffset={4}
          collisionPadding={8}
          data-testid="reader-outline-panel"
          data-pane={pane}
          onKeyDown={event => navigateReaderOutline(event, searchRef.current)}
          onEscapeKeyDown={event => event.stopPropagation()}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            searchRef.current?.focus()
          }}
        >
          <div className="reader-outline__title" title={documentLabel}>
            On this page ·
            {documentLabel}
          </div>
          <div className="reader-outline__search-wrap">
            <input ref={searchRef} type="search" className="reader-outline__search" placeholder="Find a section…" aria-label="Find a section" value={needle} onChange={event => setNeedle(event.target.value)} data-testid="reader-outline-search" />
          </div>
          <nav className="reader-outline__list" aria-label={pane === 'main' ? 'Main document sections' : 'Reference document sections'}>
            <button type="button" className="reader-outline__heading" data-testid="reader-outline-heading" aria-current={current === 'top' ? 'location' : undefined} onClick={() => select()}>
              Top
              {current === 'top' && <Check aria-hidden="true" />}
            </button>
            {filtered.map(heading => (
              <button key={heading.id} type="button" className="reader-outline__heading" data-testid="reader-outline-heading" data-heading-id={heading.id} data-depth={heading.level - minimum} aria-current={current === heading.id ? 'location' : undefined} onClick={() => select(heading)}>
                <span>{heading.text}</span>
                {current === heading.id && <Check aria-hidden="true" />}
              </button>
            ))}
            {filtered.length === 0 && <p className="reader-outline__empty">No matching sections.</p>}
          </nav>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
