import process from 'node:process'

export function shutdownTimeout(value: string | undefined): number {
  if (value === undefined)
    return 10000
  const timeout = Number(value)
  if (
    !/^\d+$/.test(value)
    || !Number.isSafeInteger(timeout)
    || timeout < 1
    || timeout > 300000
  ) {
    throw new Error(
      'MDT_SHUTDOWN_TIMEOUT_MS must be an integer from 1 to 300000',
    )
  }
  return timeout
}

/** Executable-only signal owner. Repeated signals never bypass disposal. */
export function installShutdownHandlers(
  stop: () => Promise<void>,
  timeoutMs: number,
  report: (error: Error) => void,
): () => void {
  let stopping = false
  const begin = () => {
    if (stopping)
      return
    stopping = true
    const deadline = setTimeout(() => {
      report(
        new Error(
          'Shutdown deadline expired with unresolved work; recovery required',
        ),
      )
      process.exit(1)
    }, timeoutMs)
    void Promise.resolve()
      .then(stop)
      .then(
        () => {
          clearTimeout(deadline)
          process.exit(0)
        },
        (error: unknown) => {
          clearTimeout(deadline)
          report(error instanceof Error ? error : new Error(String(error)))
          process.exit(1)
        },
      )
  }
  process.on('SIGTERM', begin)
  process.on('SIGINT', begin)
  return () => {
    process.off('SIGTERM', begin)
    process.off('SIGINT', begin)
  }
}
