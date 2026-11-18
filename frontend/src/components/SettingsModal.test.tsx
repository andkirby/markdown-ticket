import type { Project } from '@mdt/shared/models/Project'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { MARKDOWN_DENSITY_KEY } from '../config/settingsPreferences'
import { TICKET_CARD_BADGE_STORAGE_KEY } from '../config/ticketCardBadges'
import { SettingsModal } from './SettingsModal'

function installMatchMedia(): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: mock().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: mock(),
      removeEventListener: mock(),
      addListener: mock(),
      removeListener: mock(),
      dispatchEvent: mock(),
    })),
  })
}

function createProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'MDT',
    project: {
      id: 'MDT',
      name: 'Markdown Ticket',
      code: 'MDT',
      path: '/tmp/markdown-ticket',
      configFile: '.mdt-config.toml',
      active: true,
      description: '',
      repository: '',
      ticketsPath: 'docs/CRs',
    },
    metadata: {
      dateRegistered: '2026-05-23',
      lastAccessed: '2026-05-23',
      version: '1.0.0',
      sharing: { mode: 'private' },
    },
    ...overrides,
  }
}

describe('SettingsModal', () => {
  const onClose = mock()
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    localStorage.clear()
    document.cookie = 'theme=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'
    onClose.mockClear()
    installMatchMedia()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    globalThis.fetch = originalFetch
  })

  it('renders the full Settings workspace and accepted categories', () => {
    render(<SettingsModal isOpen onClose={onClose} category="general" />)
    expect(screen.getByTestId('settings-modal')).toHaveClass(
      'modal-content--full',
    )
    for (const category of [
      'general',
      'appearance',
      'reading',
      'links',
      'projects',
      'access',
      'system',
    ]) {
      expect(
        screen.getByTestId(`settings-category-${category}`),
      ).toBeInTheDocument()
    }
    expect(screen.getByTestId('settings-default-view')).toBeInTheDocument()
    expect(
      screen.queryByTestId('settings-card-density'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('settings-event-history'),
    ).not.toBeInTheDocument()
  })

  function selectTab(testId: string): void {
    const tab = screen.getByTestId(testId)
    fireEvent.pointerDown(tab, { button: 0, ctrlKey: false })
    fireEvent.click(tab)
  }

  it('persists appearance preferences immediately', async () => {
    render(
      <SettingsModal isOpen={true} onClose={onClose} category="general" />,
    )

    selectTab('settings-category-appearance')
    fireEvent.click(screen.getByTestId('settings-theme-light'))
    await waitFor(() => expect(document.documentElement).toHaveClass('light'))

    selectTab('settings-category-general')
    fireEvent.change(screen.getByTestId('settings-default-view'), {
      target: { value: 'list' },
    })
    selectTab('settings-category-reading')
    fireEvent.change(screen.getByTestId('settings-markdown-density'), {
      target: { value: 'comfortable' },
    })

    expect(localStorage.getItem('mdt-settings-default-view')).toBe('list')
    expect(localStorage.getItem(MARKDOWN_DENSITY_KEY)).toBe('comfortable')
  })

  it('offers Epics as a default view and persists the choice', () => {
    render(
      <SettingsModal isOpen={true} onClose={onClose} category="general" />,
    )

    const select = screen.getByTestId(
      'settings-default-view',
    ) as HTMLSelectElement
    const optionValues = Array.from(select.options).map(o => o.value)
    expect(optionValues).toContain('board')
    expect(optionValues).toContain('list')
    expect(optionValues).toContain('epics')

    fireEvent.change(select, { target: { value: 'epics' } })
    expect(localStorage.getItem('mdt-settings-default-view')).toBe('epics')
  })

  it('persists board preferences without backend requests', () => {
    const fetchMock = mock(() => Promise.resolve(new Response('{}')))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    render(
      <SettingsModal isOpen={true} onClose={onClose} category="general" />,
    )
    selectTab('settings-category-reading')

    // Read-only/default sessions must never probe owner-only config endpoints.
    expect(fetchMock).not.toHaveBeenCalled()

    // MDT-237 UAT: link config is owner/file-level - no browser toggle exists.
    expect(
      screen.queryByTestId('settings-auto-linking'),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('settings-visible-badge-priority'))

    // MDT-236: density prefs are owned by the header DensityMenu only —
    // Settings must not expose a second control (asserted on every tab).
    expect(
      screen.queryByTestId('settings-card-density'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('settings-space-density'),
    ).not.toBeInTheDocument()
    expect(localStorage.getItem('markdown-ticket-link-config')).toBeNull()
    expect(localStorage.getItem(TICKET_CARD_BADGE_STORAGE_KEY)).toBe(
      '["status","priority","type","phase","related","depends","blocks","externalRefs","worktree"]',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('persists event history visibility through the existing storage path', () => {
    render(
      <SettingsModal isOpen={true} onClose={onClose} category="general" />,
    )
    selectTab('settings-category-system')
    fireEvent.click(screen.getByTestId('settings-event-history'))

    expect(localStorage.getItem('mdt-eventHistory-hidden')).toBe('true')
  })

  it('shows project access help for owner sharing settings', async () => {
    // The sharing tab mounts ReadAccessTokens, which fetches /api/read-tokens on
    // mount (MDT-172). Without a fetch mock, bun's fetch throws on the relative
    // URL under jsdom (about:blank). Mock both mount-time endpoints.
    const fetchMock = mock(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/read-tokens')) {
        return new Response(
          JSON.stringify({ tokens: [], linkOrigins: { options: [] } }),
          {
            headers: { 'Content-Type': 'application/json' },
          },
        )
      }
      return new Response(JSON.stringify({ selectors: [], selectorState: {} }))
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch

    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        selectedProject={createProject()}
        canUseOwnerEndpoints
        category="projects"
      />,
    )
    selectTab('settings-category-projects')
    fireEvent.click(screen.getByTestId('settings-change-sharing'))

    await waitFor(() => {
      expect(screen.getByTestId('settings-sharing-mode')).toBeInTheDocument()
    })
    expect(screen.getByTestId('settings-sharing-info')).toHaveAccessibleName(
      'Project access mode details',
    )
  })

  it('shows an informative sharing error when the project or endpoint is missing', async () => {
    const fetchMock = mock(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ error: 'Not Found', message: 'Project not found' }),
          {
            status: 404,
            statusText: 'Not Found',
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        selectedProject={createProject()}
        canUseOwnerEndpoints
        category="projects"
      />,
    )
    selectTab('settings-category-projects')
    fireEvent.click(screen.getByTestId('settings-change-sharing'))

    fireEvent.change(screen.getByTestId('settings-sharing-mode'), {
      target: { value: 'public-readonly' },
    })
    fireEvent.click(screen.getByTestId('settings-save-sharing'))

    await waitFor(() => {
      expect(
        screen.getByText(
          /project "MDT" or the sharing endpoint was not found/u,
        ),
      ).toBeInTheDocument()
    })
    expect(screen.getByText(/404 Not Found/u)).toBeInTheDocument()
  })
})
