export class WorkStoppingError extends Error {
  constructor() {
    super('Runtime is stopping')
    this.name = 'WorkStoppingError'
  }
}

export interface WorkLease {
  run: <T>(action: () => T | Promise<T>) => Promise<T>
}

/** Ownership follows returned promises, never response/socket closure. */
export class WorkGroup {
  private readonly pending = new Set<Promise<unknown>>()
  private closed = false
  private stoppingPromise?: Promise<void>

  get stopping(): boolean {
    return this.closed
  }

  admit(): WorkLease {
    if (this.closed)
      throw new WorkStoppingError()
    return { run: action => this.track(action) }
  }

  run<T>(action: () => T | Promise<T>): Promise<T> {
    return this.admit().run(action)
  }

  stop(): Promise<void> {
    this.closed = true
    this.stoppingPromise ??= this.drain()
    return this.stoppingPromise
  }

  private track<T>(action: () => T | Promise<T>): Promise<T> {
    const running = Promise.resolve().then(action)
    this.pending.add(running)
    const release = () => {
      this.pending.delete(running)
    }
    void running.then(release, release)
    return running
  }

  private async drain(): Promise<void> {
    do {
      await Promise.allSettled([...this.pending])
      // SDK handler continuations can enqueue a transport send after resolving.
      await new Promise<void>(resolve => setTimeout(resolve, 0))
    } while (this.pending.size > 0)
  }
}
