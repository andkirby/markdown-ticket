import type { Project } from '@mdt/shared/models/Project'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'
import { toast } from 'sonner'
import { SettingsWorkspace } from './index'

const project = {
  id: 'MDT',
  project: { code: 'MDT', name: 'MDT', path: '/tmp/project' },
  metadata: { sharing: { mode: 'private' } },
} as Project
const count = {
  selector: 'ui.projectSelector.visibleCount',
  value: 4,
  scope: 'user',
  exposure: 'editable',
  ownerSurface: 'settings',
  validation: 'Positive integer.',
}
const hover = {
  ...count,
  selector: 'links.enableHoverPreviews',
  value: true,
  scope: 'global',
}
const originalFetch = globalThis.fetch
let writes: Array<{ url: string, body: Record<string, unknown> }>
let savedCount = 4
function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
function setupFetch() {
  globalThis.fetch = mock(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body))
        writes.push({ url, body })
        return url.endsWith('/accent')
          ? json({
              success: true,
              selectorState: { MDT: { accent: body.accent } },
            })
          : json({ selector: body.selector, effective: body.value })
      }
      if (url.endsWith('/selectors'))
        return json({ selectors: [{ ...count, value: savedCount }, hover] })
      if (url.endsWith('/selector')) {
        return json({
          selectorState: { MDT: { accent: '#123456', favorite: true } },
        })
      }
      if (url.endsWith('/read-tokens'))
        return json({ tokens: [], linkOrigins: { options: [] } })
      return json({})
    },
  ) as unknown as typeof fetch
}
beforeEach(() => {
  localStorage.clear()
  writes = []
  savedCount = 4
  setupFetch()
  window.matchMedia = mock((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  globalThis.fetch = originalFetch
})
function mount(
  props: Partial<React.ComponentProps<typeof SettingsWorkspace>> = {},
) {
  return render(
    <SettingsWorkspace
      isOpen
      onClose={mock()}
      category="general"
      canUseOwnerEndpoints
      selectedProject={project}
      projects={[project]}
      {...props}
    />,
  )
}
function numberField() {
  return screen.getByTestId(`backend-cfg-input-${count.selector}`)
}
describe('Settings workspace real controls', () => {
  it('validates complete number input and deduplicates Enter/blur with IME protection', async () => {
    mount()
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    fireEvent.change(numberField(), { target: { value: '-' } })
    fireEvent.blur(numberField())
    expect(writes).toHaveLength(0)
    expect(screen.getByRole('alert')).toHaveTextContent(
      'complete positive integer',
    )
    fireEvent.compositionStart(numberField())
    fireEvent.change(numberField(), { target: { value: '6' } })
    fireEvent.keyDown(numberField(), { key: 'Enter', isComposing: true })
    fireEvent.blur(numberField())
    expect(writes).toHaveLength(0)
    fireEvent.compositionEnd(numberField())
    fireEvent.keyDown(numberField(), { key: 'Enter' })
    fireEvent.blur(numberField())
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0].body).toEqual({ selector: count.selector, value: 6 })
  })
  it('searches a legacy selector and focuses its canonical autosave control', async () => {
    mount()
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    fireEvent.change(screen.getByTestId('settings-search'), {
      target: { value: hover.selector },
    })
    fireEvent.keyDown(screen.getByTestId('settings-search'), { key: 'Enter' })
    const input = await screen.findByTestId(
      `backend-cfg-input-${hover.selector}`,
    )
    expect(document.activeElement).toBe(input)
    fireEvent.click(input)
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0].body.value).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: '← Back to results' }))
    expect(screen.getByTestId('settings-search')).toHaveValue(hover.selector)
    expect(
      screen.getByRole('button', { name: /Hover previews/u }),
    ).toBeInTheDocument()
  })
  it('retains an admitted write across category change and close, then shows retry', async () => {
    let fail!: (response: Response) => void
    const original = globalThis.fetch
    globalThis.fetch = mock((input, init) =>
      init?.method === 'PATCH'
        ? new Promise<Response>((resolve) => {
            fail = resolve
          })
        : original(input, init),
    ) as unknown as typeof fetch
    const view = mount()
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    fireEvent.change(numberField(), { target: { value: '7' } })
    fireEvent.blur(numberField())
    fireEvent.click(screen.getByTestId('settings-category-appearance'))
    view.rerender(
      <SettingsWorkspace
        isOpen={false}
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
        selectedProject={project}
        projects={[project]}
      />,
    )
    await act(async () => fail(json({ message: 'offline' }, 500)))
    view.rerender(
      <SettingsWorkspace
        isOpen
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
        selectedProject={project}
        projects={[project]}
      />,
    )
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument(),
    )
    expect(screen.getByText('Current value: 4')).toBeInTheDocument()
  })
  it('does not stage defaults on load failure and supports explicit reload', async () => {
    globalThis.fetch = mock(async () =>
      json({}, 500),
    ) as unknown as typeof fetch
    mount()
    await screen.findByRole('button', { name: 'Retry loading settings' })
    expect(writes).toHaveLength(0)
    expect(
      screen.queryByTestId(`backend-cfg-input-${count.selector}`),
    ).toBeNull()
    setupFetch()
    fireEvent.click(
      screen.getByRole('button', { name: 'Retry loading settings' }),
    )
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    expect(numberField()).toHaveValue('4')
    expect(writes).toHaveLength(0)
  })
  it('reconciles confirmed values from the server on reopening without writing', async () => {
    const view = mount()
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    expect(numberField()).toHaveValue('4')
    view.rerender(
      <SettingsWorkspace
        isOpen={false}
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
      />,
    )
    savedCount = 9
    view.rerender(
      <SettingsWorkspace
        isOpen
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
      />,
    )
    await waitFor(() => expect(numberField()).toHaveValue('9'))
    expect(writes).toHaveLength(0)
  })
  it('removes owner controls and search metadata on capability downgrade', async () => {
    const view = mount()
    await screen.findByTestId(`backend-cfg-input-${count.selector}`)
    view.rerender(
      <SettingsWorkspace
        isOpen
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints={false}
      />,
    )
    expect(
      screen.queryByTestId(`backend-cfg-input-${count.selector}`),
    ).toBeNull()
    fireEvent.change(screen.getByTestId('settings-search'), {
      target: { value: 'hover' },
    })
    expect(screen.getByText('0 settings')).toBeInTheDocument()
  })
  it('keeps sharing changes in a captured focused draft until Apply or Cancel', async () => {
    mount({ category: 'projects' })
    fireEvent.click(screen.getByTestId('settings-change-sharing'))
    expect(
      screen.getByRole('dialog', { name: 'Project access · MDT' }),
    ).toBeInTheDocument()
    fireEvent.change(screen.getByTestId('settings-sharing-mode'), {
      target: { value: 'public-readonly' },
    })
    expect(screen.getByTestId('settings-sharing-summary')).toHaveTextContent(
      'Private',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByTestId('settings-sharing-mode')).toBeNull()
    expect(screen.getByTestId('settings-sharing-summary')).toHaveTextContent(
      'Private',
    )
    expect(writes).toHaveLength(0)
  })
  it('uses the narrow accent mutation with captured project identity', async () => {
    mount({ category: 'appearance' })
    await act(async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve()
    })
    expect(screen.getByTestId('accent-palette-toggle')).toBeEnabled()
    fireEvent.click(screen.getByTestId('accent-palette-toggle'))
    fireEvent.click(await screen.findByTestId('accent-preset-blue'))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual({
      url: '/api/config/selector/accent',
      body: { projectCode: 'MDT', accent: '#2563eb' },
    })
    expect(screen.queryByTestId('save-accents-button')).toBeNull()
  })
})

it('keeps a newer draft when a reopen read completes late', async () => {
  const view = mount()
  await screen.findByTestId(`backend-cfg-input-${count.selector}`)
  view.rerender(
    <SettingsWorkspace
      isOpen={false}
      onClose={mock()}
      category="general"
      canUseOwnerEndpoints
    />,
  )
  let finish!: (response: Response) => void
  const original = globalThis.fetch
  globalThis.fetch = mock((input, init) =>
    String(input).endsWith('/selectors')
      ? new Promise<Response>((resolve) => {
          finish = resolve
        })
      : original(input, init),
  ) as unknown as typeof fetch
  view.rerender(
    <SettingsWorkspace
      isOpen
      onClose={mock()}
      category="general"
      canUseOwnerEndpoints
    />,
  )
  fireEvent.change(numberField(), { target: { value: '11' } })
  await act(async () =>
    finish(json({ selectors: [{ ...count, value: 6 }, hover] })),
  )
  expect(numberField()).toHaveValue('11')
  expect(writes).toHaveLength(0)
})

it('ignores a superseded read when multiple reopen loads finish out of order', async () => {
  const view = mount()
  await screen.findByTestId(`backend-cfg-input-${count.selector}`)
  const resolvers: Array<(response: Response) => void> = []
  const original = globalThis.fetch
  globalThis.fetch = mock((input, init) =>
    String(input).endsWith('/selectors')
      ? new Promise<Response>((resolve) => {
          resolvers.push(resolve)
        })
      : original(input, init),
  ) as unknown as typeof fetch
  for (let index = 0; index < 2; index++) {
    view.rerender(
      <SettingsWorkspace
        isOpen={false}
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
      />,
    )
    view.rerender(
      <SettingsWorkspace
        isOpen
        onClose={mock()}
        category="general"
        canUseOwnerEndpoints
      />,
    )
  }
  await act(async () =>
    resolvers[1](json({ selectors: [{ ...count, value: 12 }, hover] })),
  )
  expect(numberField()).toHaveValue('12')
  await act(async () =>
    resolvers[0](json({ selectors: [{ ...count, value: 5 }, hover] })),
  )
  expect(numberField()).toHaveValue('12')
})

it('passes the explicitly selected Settings project to its existing edit command', () => {
  const second = {
    ...project,
    id: 'ABC',
    project: { ...project.project, code: 'ABC', name: 'Second' },
  }
  const onEditProject = mock((target: Project) => target)
  mount({ category: 'projects', projects: [project, second], onEditProject })
  fireEvent.change(screen.getByRole('combobox', { name: 'Settings project' }), {
    target: { value: 'ABC' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Edit project details' }))
  expect(onEditProject).toHaveBeenCalledWith(second)
})

it('returns a dismissed write failure to its canonical category and row', async () => {
  let finish!: (response: Response) => void
  const transport = globalThis.fetch
  globalThis.fetch = mock((input, options) =>
    options?.method === 'PATCH'
      ? new Promise<Response>((resolve) => {
          finish = resolve
        })
      : transport(input, options),
  ) as unknown as typeof fetch
  const notification = spyOn(toast, 'error').mockReturnValue('review-toast')
  const navigate = mock()
  const view = mount({ category: 'links', onCategoryChange: navigate })
  fireEvent.click(
    await screen.findByTestId(`backend-cfg-input-${hover.selector}`),
  )
  view.rerender(
    <SettingsWorkspace
      isOpen={false}
      onClose={mock()}
      canUseOwnerEndpoints
      category="links"
      onCategoryChange={navigate}
    />,
  )
  await act(async () => finish(json({}, 500)))
  await waitFor(() => expect(notification).toHaveBeenCalled())
  const action = notification.mock.calls[0][1]?.action
  if (
    !action
    || typeof action !== 'object'
    || !('onClick' in action)
    || typeof action.onClick !== 'function'
  ) {
    throw new Error('Expected a return action')
  }
  act(() => action.onClick({} as React.MouseEvent<HTMLButtonElement>))
  expect(navigate).toHaveBeenCalledWith('links', hover.selector)
  notification.mockRestore()
})

it('retires an admitted sharing command when its project leaves Settings context', async () => {
  const second = {
    ...project,
    id: 'ABC',
    project: { ...project.project, code: 'ABC', name: 'Second' },
  }
  let finish!: (response: Response) => void
  const transport = globalThis.fetch
  globalThis.fetch = mock((input, options) =>
    options?.method === 'PUT'
      ? new Promise<Response>((resolve) => {
          finish = resolve
        })
      : transport(input, options),
  ) as unknown as typeof fetch
  const view = mount({ category: 'projects', projects: [project, second] })
  fireEvent.click(screen.getByTestId('settings-change-sharing'))
  fireEvent.change(screen.getByTestId('settings-sharing-mode'), {
    target: { value: 'public-readonly' },
  })
  fireEvent.click(screen.getByTestId('settings-save-sharing'))
  view.rerender(
    <SettingsWorkspace
      isOpen
      onClose={mock()}
      category="projects"
      canUseOwnerEndpoints
      selectedProject={second}
      projects={[second]}
    />,
  )
  await act(async () =>
    finish(
      json({
        ...project,
        metadata: {
          ...project.metadata,
          sharing: { mode: 'public-readonly', shareId: 'old-share' },
        },
      }),
    ),
  )
  await waitFor(() =>
    expect(screen.getByTestId('settings-sharing-summary')).toHaveTextContent(
      'Private',
    ),
  )
  expect(
    document.querySelector<HTMLElement>('.settings-workspace__surface')?.inert,
  ).toBe(false)
})
