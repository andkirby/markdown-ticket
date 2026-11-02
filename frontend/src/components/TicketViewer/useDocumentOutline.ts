import { useEffect, useRef, useState } from 'react'

export interface OutlineHeading {
  id: string
  text: string
  level: number
  element: HTMLElement
}

/** Read the rendered document: IDs, duplicate slugs and heading levels stay source-owned. */
export function useDocumentOutline(scrollContainer: () => HTMLElement | null, sourceKey: string, enabled: boolean) {
  const [headings, setHeadings] = useState<OutlineHeading[]>([])
  const [current, setCurrent] = useState('top')
  const refreshRef = useRef(() => {})

  useEffect(() => {
    const root = scrollContainer()
    if (!root || !enabled) {
      setHeadings([])
      return
    }
    let entries: OutlineHeading[] = []
    const refresh = () => {
      const inset = Number.parseFloat(getComputedStyle(root).scrollPaddingBlockStart) || 0
      const edge = root.getBoundingClientRect().top + inset + 1
      let active = 'top'
      for (const heading of entries) {
        if (heading.element.getBoundingClientRect().top <= edge)
          active = heading.id
      }
      if (root.scrollHeight > root.clientHeight && root.scrollHeight - root.scrollTop - root.clientHeight <= 1)
        active = entries[entries.length - 1]?.id ?? 'top'
      setCurrent(active)
    }
    refreshRef.current = refresh
    const scan = () => {
      entries = Array.from(root.querySelectorAll<HTMLElement>('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]'))
        .map(element => ({ element, id: element.id, text: element.textContent?.trim() ?? '', level: Number(element.tagName.slice(1)) }))
        .filter(entry => entry.id && entry.text)
      setHeadings(previous => previous.length === entries.length && previous.every((entry, i) => entry.element === entries[i].element && entry.id === entries[i].id && entry.text === entries[i].text && entry.level === entries[i].level) ? previous : entries)
      refresh()
    }
    scan()
    const mutation = new MutationObserver(scan)
    mutation.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['id'] })
    const resize = new ResizeObserver(refresh)
    resize.observe(root)
    root.addEventListener('scroll', refresh, { passive: true })
    return () => {
      mutation.disconnect()
      resize.disconnect()
      root.removeEventListener('scroll', refresh)
      refreshRef.current = () => {}
    }
  }, [scrollContainer, sourceKey, enabled])

  return { headings, current, refresh: () => refreshRef.current() }
}
