import type { SettingEntry } from './catalog'
import type { useSettingsSearch } from './useSettingsSearch'
import { ArrowUpRight } from 'lucide-react'
import { useLayoutEffect } from 'react'
import { settingsCategories } from './catalog'

export function SettingsSearchResults({ search, entries, savedValue, onClear }: {
  search: ReturnType<typeof useSettingsSearch>
  entries: SettingEntry[]
  savedValue: (entry: SettingEntry) => string
  onClear: () => void
}) {
  const { restoreScroll } = search
  useLayoutEffect(restoreScroll, [restoreScroll])
  const resultCount = search.results.length
  const scopes = new Set(entries.map(entry => entry.scope))
  return (
    <>
      <div className="settings-workspace__heading">
        <h1>Search settings</h1>
        <p>
          <span role="status">{`${resultCount} ${resultCount === 1 ? 'setting' : 'settings'}`}</span>
          {' for “'}
          {search.query}
          ”
        </p>
      </div>
      <div className="settings-workspace__search-tools">
        <label className="settings-workspace__project-target">
          Scope
          <select
            className="settings-select"
            aria-label="Search scope"
            value={search.scope}
            onChange={event => search.changeScope(event.target.value)}
          >
            <option value="">All permitted settings</option>
            {search.scope && !scopes.has(search.scope) && (
              <option value={search.scope} disabled>Selected scope unavailable</option>
            )}
            {Array.from(scopes).map(value => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <button className="settings-action-btn" onClick={onClear}>Clear search</button>
      </div>
      <section aria-label="Search results">
        {!resultCount && <p>No settings found. Try another label or selector.</p>}
        <div ref={search.resultsRef} className="settings-workspace__results" id="settings-results" role="group">
          {search.results.map((entry, index) => (
            <button
              id={`result-${entry.key}`}
              key={entry.key}
              type="button"
              className="settings-workspace__result"
              data-active={index === search.activeIndex}
              onClick={() => search.select(entry)}
            >
              <strong className="settings-workspace__result-title">
                {entry.label}
                <ArrowUpRight aria-hidden="true" />
              </strong>
              <span>{settingsCategories.find(item => item.id === entry.category)?.label}</span>
              <span>{entry.help}</span>
              <span className="settings-workspace__result-summary">
                <span className="settings-workspace__scope">{entry.scope}</span>
                <span>{savedValue(entry)}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <p className="settings-workspace__search-hints">
        <span>↑ ↓ Navigate results</span>
        <span>Enter Open setting</span>
        <span>Esc Clear search</span>
      </p>
    </>
  )
}
