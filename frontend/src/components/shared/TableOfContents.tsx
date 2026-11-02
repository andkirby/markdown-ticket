import type { TocView } from '../../config/tocConfig'
import type { TocItem } from '../../utils/tableOfContents'
import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { getTocState, setTocState } from '../../config/tocConfig'
import { cn } from '../../lib/utils'

interface TableOfContentsProps {
  items: TocItem[]
  view: TocView
  scrollContainer?: () => HTMLElement | null
}

export default function TableOfContents({ items, view, scrollContainer }: TableOfContentsProps) {
  const [isExpanded, setIsExpanded] = useState(() => getTocState(view).isExpanded)
  const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set())
  const navRef = useRef<HTMLDivElement>(null)

  // Persist ToC state changes
  useEffect(() => {
    setTocState(view, { isExpanded })
  }, [isExpanded, view])

  // Calculate minimum level for relative padding
  const minLevel = items.length > 0 ? Math.min(...items.map(item => item.level)) : 1

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        setVisibleIds((prev) => {
          const newSet = new Set(prev)
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              newSet.add(entry.target.id)
            }
            else {
              newSet.delete(entry.target.id)
            }
          })
          return newSet
        })
      },
      { root: scrollContainer?.() ?? null, rootMargin: '-0% 0px -10% 0px' },
    )

    items.forEach((item) => {
      const element = scrollContainer?.()?.querySelector<HTMLElement>(`[id="${CSS.escape(item.id)}"]`) ?? (!scrollContainer ? document.getElementById(item.id) : null)
      if (element)
        observer.observe(element)
    })

    return () => observer.disconnect()
  }, [items, scrollContainer])

  // Auto-scroll ToC to keep visible items in view
  useEffect(() => {
    if (visibleIds.size > 0 && navRef.current) {
      visibleIds.forEach((id) => {
        const activeButton = navRef.current?.querySelector(`[data-id="${id}"]`)
        if (activeButton) {
          activeButton.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
      })
    }
  }, [visibleIds])

  if (items.length === 0)
    return null

  const scrollToHeading = (id: string) => {
    if (id === 'top') {
      const container = scrollContainer?.()
      if (container)
        container.scrollTo({ top: 0, behavior: 'smooth' })
      else window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    else {
      const element = scrollContainer?.()?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`) ?? (!scrollContainer ? document.getElementById(id) : null)
      element?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <div className={cn('table-of-contents', scrollContainer && 'table-of-contents--contained')}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="table-of-contents__trigger"
      >
        <span>ToC</span>
        <span className="table-of-contents__arrow" data-expanded={isExpanded ? 'true' : undefined}>
          ▶
        </span>
      </button>

      {isExpanded && (
        <div className="table-of-contents__panel">
          <div className="table-of-contents__body">
            <div className="table-of-contents__title">Table of Contents</div>
            <nav ref={navRef} className="table-of-contents__nav">
              {/* MDT-064: Add Top link that scrolls to document beginning (H1 location) */}
              <button
                onClick={() => scrollToHeading('top')}
                className="table-of-contents__item table-of-contents__item--top"
              >
                Top
              </button>
              {items.map(item => (
                <button
                  key={item.id}
                  data-id={item.id}
                  onClick={() => scrollToHeading(item.id)}
                  className="table-of-contents__item"
                  data-visible={visibleIds.has(item.id) ? 'true' : undefined}
                  data-depth={Math.min(item.level - minLevel, 5)}
                >
                  {item.text}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  )
}
