import type { SettingEntry, SettingsCategory } from './catalog'
import { useEffect, useRef, useState } from 'react'
import { searchSettings, settingsCategories } from './catalog'

/** @testid settings-search — bounded, capability-filtered Settings search. */
export function SettingsNavigation({
  entries,
  category,
  query,
  onQuery,
  onCategory,
  onTarget,
  resultsVisible,
  scope,
  onScope,
  savedValue,
}: {
  entries: SettingEntry[]
  category: SettingsCategory
  query: string
  onQuery: (query: string) => void
  onCategory: (category: SettingsCategory) => void
  onTarget: (entry: SettingEntry) => void
  resultsVisible: boolean
  scope: string
  onScope: (scope: string) => void
  savedValue: (entry: SettingEntry) => string
}) {
  const [active, setActive] = useState(0)
  const results = searchSettings(entries, query, scope)
  const navigationRef = useRef<HTMLElement>(null)
  const scrollRef = useRef(0)
  useEffect(() => {
    if (resultsVisible && navigationRef.current)
      navigationRef.current.scrollTop = scrollRef.current
  }, [resultsVisible])
  function select(entry: SettingEntry) {
    scrollRef.current = navigationRef.current?.scrollTop ?? 0
    onTarget(entry)
  }
  const resultListRef = useRef<HTMLDivElement>(null)
  return (
    <aside
      ref={navigationRef}
      className="settings-workspace__navigation"
      aria-label="Settings navigation"
    >
      <h2>Settings</h2>
      <input
        type="search"
        className="settings-input"
        data-testid="settings-search"
        aria-label="Search settings"
        placeholder="Search settings…"
        value={query}
        aria-controls="settings-results"
        aria-activedescendant={
          query && resultsVisible && results[active]
            ? `result-${results[active].key}`
            : undefined
        }
        onChange={(event) => {
          setActive(0)
          onQuery(event.target.value)
        }}
        onKeyDown={(event) => {
          if (!query || !resultsVisible || !results.length)
            return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const next
              = (active + (event.key === 'ArrowDown' ? 1 : -1) + results.length)
                % results.length
            setActive(next)
            const buttons
              = resultListRef.current?.querySelectorAll<HTMLElement>('button')
            buttons?.[next]?.scrollIntoView?.({ block: 'nearest' })
          }
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            select(results[active] ?? results[0])
          }
        }}
      />
      {query && (
        <select
          className="settings-select"
          aria-label="Search scope"
          value={scope}
          onChange={(event) => {
            setActive(0)
            onScope(event.target.value)
          }}
        >
          <option value="">All permitted settings</option>
          {Array.from(new Set(entries.map(entry => entry.scope))).map(
            value => (
              <option key={value} value={value}>
                {value}
              </option>
            ),
          )}
        </select>
      )}
      {query && resultsVisible
        ? (
            <div
              ref={resultListRef}
              className="settings-workspace__results"
              id="settings-results"
              aria-label="Search results"
            >
              <p role="status">
                {results.length}
                {' '}
                settings
              </p>
              {!results.length && (
                <p>No settings found. Try another label or selector.</p>
              )}
              {results.map((entry, index) => (
                <button
                  id={`result-${entry.key}`}
                  key={entry.key}
                  type="button"
                  className="settings-workspace__result"
                  data-active={index === active}
                  onClick={() => {
                    setActive(index)
                    select(entry)
                  }}
                >
                  <strong>{entry.label}</strong>
                  <span>
                    {
                      settingsCategories.find(item => item.id === entry.category)
                        ?.label
                    }
                    {' '}
                    ·
                    {' '}
                    {entry.scope}
                  </span>
                  <span>{savedValue(entry)}</span>
                </button>
              ))}
            </div>
          )
        : (
            <nav className="settings-workspace__categories">
              {settingsCategories.map(item => (
                <button
                  className="settings-workspace__category"
                  key={item.id}
                  aria-current={category === item.id ? 'page' : undefined}
                  data-testid={`settings-category-${item.id}`}
                  onClick={() => onCategory(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          )}
    </aside>
  )
}
