import type { KeyboardEvent } from 'react'

/** Arrow navigation selects files; Tab also reaches their independent compare actions. */
export function navigateReaderFamilyMenu(event: KeyboardEvent<HTMLDivElement>, search: HTMLInputElement | null, clearSearch: () => void) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    if (search?.value) {
      event.preventDefault()
      clearSearch()
      search.focus()
    }
    return
  }
  if (event.target === search && !['ArrowDown', 'ArrowUp'].includes(event.key))
    return
  const files = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-testid="reader-family-file"]'))
  const currentRow = (event.target as HTMLElement).closest('li')
  const index = files.findIndex(file => file.closest('li') === currentRow)
  if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && /\p{L}/u.test(event.key)) {
    const cycle = [...files.slice(index + 1), ...files.slice(0, index + 1)]
    const match = cycle.find(file => file.textContent?.trim().toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()))
    if (match) {
      event.preventDefault()
      match.focus()
    }
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
    return
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? files.length - 1 : event.key === 'ArrowDown' ? Math.min(index + 1, files.length - 1) : index < 0 ? files.length - 1 : Math.max(0, index - 1)
  event.preventDefault()
  files[next]?.focus()
}
