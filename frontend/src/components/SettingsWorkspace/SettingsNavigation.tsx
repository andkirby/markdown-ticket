import type { SettingsCategory } from './catalog'
import type { useSettingsSearch } from './useSettingsSearch'
import { settingsCategories } from './catalog'

/** @testid settings-search — bounded, capability-filtered Settings search. */
export function SettingsNavigation({ category, search, onQuery, onCategory }: {
  category: SettingsCategory
  search: ReturnType<typeof useSettingsSearch>
  onQuery: (query: string) => void
  onCategory: (category: SettingsCategory) => void
}) {
  return (
    <aside className="settings-workspace__navigation" aria-label="Settings navigation">
      <h2>Settings</h2>
      <input
        ref={search.inputRef}
        type="search"
        className="settings-input"
        data-testid="settings-search"
        aria-label="Search settings"
        placeholder="Search settings…"
        value={search.query}
        aria-controls={search.showResults ? 'settings-results' : undefined}
        aria-activedescendant={search.activeId}
        onChange={event => onQuery(event.target.value)}
        onKeyDown={search.onKeyDown}
      />
      <nav className="settings-workspace__categories" aria-label="Settings categories">
        {settingsCategories.map(item => (
          <button
            className="settings-workspace__category"
            key={item.id}
            aria-current={!search.showResults && category === item.id ? 'page' : undefined}
            data-testid={`settings-category-${item.id}`}
            onClick={() => onCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </aside>
  )
}
