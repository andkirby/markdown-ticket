/** Settings-only ordinary scalar writes. Feature operations never enter this queue. */
export interface ScalarState {
  confirmed: unknown
  candidate?: unknown
  draft?: string
  revision: number
  status: 'idle' | 'editing' | 'saving' | 'saved' | 'error' | 'refresh-error'
  error?: string
}
interface Binding {
  write: (value: unknown) => Promise<unknown>
  refresh?: (value: unknown) => void | Promise<void>
}
export class ScalarSession {
  private states: Record<string, ScalarState> = {}
  private bindings = new Map<string, Binding>()
  private queued = new Map<string, { value: unknown, revision: number }>()
  private listeners = new Set<() => void>()
  private running = false
  private generation = 0
  onFailure: (key: string, message: string) => void = () => {}

  snapshot = () => this.states
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  bind(key: string, confirmed: unknown, binding: Binding) {
    this.bindings.set(key, binding)
    if (!this.states[key])
      this.update(key, { confirmed, revision: 0, status: 'idle' })
  }

  captureRead(): Record<string, number> {
    return Object.fromEntries(
      Object.entries(this.states)
        .filter(
          ([, state]) =>
            state.candidate === undefined && state.draft === undefined,
        )
        .map(([key, state]) => [key, state.revision]),
    )
  }

  reconcile(
    key: string,
    confirmed: unknown,
    readRevisions: Record<string, number>,
  ) {
    const state = this.states[key]
    if (
      state
      && readRevisions[key] === state.revision
      && state.candidate === undefined
      && state.draft === undefined
    ) {
      this.update(key, { confirmed, revision: state.revision, status: 'idle' })
    }
  }

  edit(key: string, draft: string) {
    const state = this.states[key]
    if (state) {
      this.update(key, {
        ...state,
        draft,
        revision: state.revision + 1,
        status: 'editing',
        error: undefined,
      })
    }
  }

  discardDraft(key: string) {
    const state = this.states[key]
    if (state) {
      this.update(key, {
        ...state,
        draft: undefined,
        error: undefined,
        status: state.candidate === undefined ? 'idle' : state.status,
      })
    }
  }

  invalid(key: string, error: string) {
    const state = this.states[key]
    if (state)
      this.update(key, { ...state, status: 'editing', error })
  }

  commit(key: string, value: unknown) {
    const state = this.states[key]
    if (!state || !this.bindings.has(key))
      return
    // Enter followed by blur and repeated identical choices share one revision.
    if (
      (state.status === 'saving' && Object.is(state.candidate, value))
      || (state.candidate === undefined && Object.is(state.confirmed, value))
    ) {
      this.update(key, { ...state, draft: undefined, error: undefined })
      return
    }
    const revision = state.revision + 1
    this.update(key, {
      ...state,
      candidate: value,
      draft: undefined,
      revision,
      status: 'saving',
      error: undefined,
    })
    this.queued.set(key, { value, revision })
    void this.drain()
  }

  retry(key: string) {
    const state = this.states[key]
    if (!state)
      return
    if (state.status === 'refresh-error') {
      void this.refresh(key, state.confirmed, state.revision, this.generation)
      return
    }
    if (state.candidate !== undefined)
      this.commit(key, state.candidate)
  }

  invalidate() {
    this.generation++
    this.queued.clear()
    this.bindings.clear()
    this.states = {}
    this.emit()
  }

  private emit() {
    this.listeners.forEach(listener => listener())
  }

  private update(key: string, state: ScalarState) {
    this.states = { ...this.states, [key]: state }
    this.emit()
  }

  private markSaved(key: string, confirmed: unknown, revision: number) {
    this.update(key, { confirmed, revision, status: 'saved' })
    const generation = this.generation
    setTimeout(() => {
      if (
        generation === this.generation
        && this.states[key]?.revision === revision
        && this.states[key].status === 'saved'
      ) {
        this.update(key, { confirmed, revision, status: 'idle' })
      }
    }, 1800)
  }

  private async refresh(
    key: string,
    value: unknown,
    revision: number,
    generation: number,
  ) {
    try {
      await this.bindings.get(key)?.refresh?.(value)
      if (
        generation === this.generation
        && this.states[key]?.revision === revision
      ) {
        this.markSaved(key, value, revision)
      }
    }
    catch (failure) {
      if (
        generation !== this.generation
        || this.states[key]?.revision !== revision
      ) {
        return
      }
      const error = `Saved, but the display could not refresh: ${failure instanceof Error ? failure.message : 'Refresh failed'}`
      this.update(key, {
        confirmed: value,
        revision,
        status: 'refresh-error',
        error,
      })
      this.onFailure(key, error)
    }
  }

  private async write(
    key: string,
    request: { value: unknown, revision: number },
  ) {
    const generation = this.generation
    const binding = this.bindings.get(key)
    if (!binding)
      return
    let confirmed: unknown
    try {
      confirmed = await binding.write(request.value)
    }
    catch (failure) {
      if (generation !== this.generation)
        return
      const current = this.states[key]
      const error
        = failure instanceof Error
          ? failure.message
          : 'Could not save this preference.'
      if (current.revision === request.revision)
        this.update(key, { ...current, status: 'error', error })
      this.onFailure(key, error)
      return
    }
    if (generation !== this.generation)
      return
    const current = this.states[key]
    const candidate
      = Object.is(current.candidate, request.value) && !this.queued.has(key)
        ? undefined
        : current.candidate
    this.update(key, { ...current, confirmed, candidate })
    await this.refresh(key, confirmed, request.revision, generation)
  }

  private async drain() {
    if (this.running)
      return
    this.running = true
    try {
      while (this.queued.size) {
        const [key, request] = this.queued.entries().next().value!
        this.queued.delete(key)
        await this.write(key, request)
      }
    }
    finally {
      this.running = false
    }
  }
}
