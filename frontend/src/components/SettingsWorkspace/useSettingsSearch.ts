import type { KeyboardEvent, RefObject } from 'react'
import type { SettingEntry } from './catalog'
import { useCallback, useMemo, useRef, useState } from 'react'
import { searchSettings } from './catalog'

/** Presentation state only; category, route and mutation owners stay outside. */
export function useSettingsSearch(
  entries: SettingEntry[],
  contentRef: RefObject<HTMLElement>,
  onTarget: (entry: SettingEntry) => void,
  targetOpen: boolean,
) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef(0)
  const showResults = !!query && !targetOpen
  const results = useMemo(
    () => query ? searchSettings(entries, query, scope) : [],
    [entries, query, scope],
  )
  const activeIndex = Math.max(0, results.findIndex(entry => entry.key === selectedKey))
  const activeId = showResults && results[activeIndex]
    ? `result-${results[activeIndex].key}`
    : undefined

  function resetResults() {
    setSelectedKey(null)
    scrollRef.current = 0
    contentRef.current?.scrollTo?.({ top: 0 })
  }
  function changeQuery(value: string) {
    resetResults()
    setQuery(value)
  }
  function changeScope(value: string) {
    resetResults()
    setScope(value)
  }
  function select(entry: SettingEntry) {
    scrollRef.current = contentRef.current?.scrollTop ?? 0
    setSelectedKey(entry.key)
    onTarget(entry)
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!showResults || !results.length || event.nativeEvent.isComposing)
      return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
      setSelectedKey(results[next].key)
      resultsRef.current?.querySelectorAll('button')[next]?.scrollIntoView?.({ block: 'nearest' })
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      select(results[activeIndex])
    }
  }
  const restoreScroll = useCallback(() => {
    contentRef.current?.scrollTo?.({ top: scrollRef.current })
  }, [contentRef])

  return {
    query,
    scope,
    showResults,
    results,
    activeIndex,
    activeId,
    inputRef,
    resultsRef,
    changeQuery,
    changeScope,
    select,
    onKeyDown,
    restoreScroll,
  }
}
