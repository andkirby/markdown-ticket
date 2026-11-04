import type { BuildIdentity, ReleaseErrorKind, ReleaseSnapshot } from '@mdt/domain-contracts'
import type { FSWatcher } from 'node:fs'
import type { ReleaseFetch } from './provider.js'
import type { ReleaseCache, ReleaseControl } from './store.js'
import { watch } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { CADENCE_MS, compareRelease, COOLDOWN_MS, DiscoveryFailure, failureDelay } from './policy.js'
import { fetchRelease } from './provider.js'
import { initialControl, ReleaseStore } from './store.js'

export interface ReleaseDiscoveryOptions {
  directory: string
  identity: BuildIdentity
  readEnabled: () => Promise<boolean>
  fetch?: ReleaseFetch
  now?: () => number
  timeoutMs?: number
  schedule?: (run: () => void, delay: number) => () => void
}
type ReleaseCheckTrigger = 'manual' | 'scheduled'

/** One backend owner; the store lease coordinates other backends sharing CONFIG_DIR. */
export class ReleaseDiscoveryService {
  private readonly store: ReleaseStore
  private readonly now: () => number
  private readonly identity: BuildIdentity
  private started = false
  private activation?: Promise<void>
  private leaseBusy = false
  private stopped = false
  private generation = 0
  private timerVersion = 0
  private cancelTimer?: () => void
  private watcher?: FSWatcher
  private inflight?: Promise<void>
  private readonly refreshes = new Set<Promise<void>>()
  private abort?: AbortController
  private localError: ReleaseErrorKind | null = null

  constructor(private readonly options: ReleaseDiscoveryOptions) {
    this.store = new ReleaseStore(options.directory)
    this.now = options.now ?? Date.now
    this.identity = { ...options.identity }
  }

  start(): Promise<void> {
    if (this.started || this.stopped)
      return this.activation ?? Promise.resolve()
    this.started = true
    this.activation = this.activate()
    return this.activation
  }

  private async activate() {
    try {
      await mkdir(this.options.directory, { recursive: true, mode: 0o700 })
      if (this.stopped)
        return
      this.watcher = watch(this.options.directory, (_event, name) => {
        if (name?.toString() === 'config.toml' && !this.stopped)
          void this.refreshConfiguration()
      })
      this.watcher.on('error', () => {
        this.localError = 'storage'
      })
      await this.refreshConfiguration()
    }
    catch {
      this.localError = 'storage'
    }
  }

  refreshConfiguration(): Promise<void> {
    if (this.stopped)
      return Promise.resolve()
    const work = this.refresh()
    this.refreshes.add(work)
    void work.finally(() => this.refreshes.delete(work))
    return work
  }

  private async refresh() {
    this.cancelTimer?.()
    this.cancelTimer = undefined
    try {
      if (!await this.options.readEnabled()) {
        this.generation++
        this.abort?.abort()
        await this.inflight
      }
      else {
        await this.reschedule()
      }
    }
    catch {
      this.localError = 'storage'
    }
  }

  async stop() {
    this.stopped = true
    this.generation++
    this.timerVersion++
    this.watcher?.close()
    this.watcher = undefined
    this.cancelTimer?.()
    this.cancelTimer = undefined
    this.abort?.abort()
    await Promise.all([this.activation, this.inflight, ...this.refreshes])
  }

  async snapshot(): Promise<ReleaseSnapshot> {
    let enabled = false
    let control: ReleaseControl | null = null
    let cache: ReleaseCache | null = null
    let error = this.localError
    let checking = Boolean(this.inflight)
    try {
      enabled = await this.options.readEnabled()
      control = await this.store.control()
      const stored = await this.store.cache()
      cache = stored.value
      if (stored.corrupt)
        error = 'cache-corrupt'
      if (!control && (stored.value || stored.corrupt))
        error = 'storage'
      error ??= control?.error ?? null
      checking ||= (await this.store.read('lease.json', 4096)) !== null
    }
    catch {
      error = 'storage'
    }
    const now = this.now()
    const fresh = enabled && !error && cache !== null && cache.checkedAt === control?.lastSuccess && now - cache.checkedAt < CADENCE_MS && now >= cache.checkedAt
    const date = (n: number | null | undefined) => n === null || n === undefined ? null : new Date(n).toISOString()
    return {
      enabled,
      current: { ...this.identity },
      installationId: control?.installationId ?? null,
      state: !enabled ? 'disabled' : fresh ? 'available' : 'unavailable',
      comparison: compareRelease(this.identity, cache?.candidate ?? null),
      candidate: cache?.candidate ?? null,
      freshness: fresh ? 'fresh' : cache ? 'stale' : 'empty',
      checking,
      lastAttemptAt: date(control?.lastAttempt),
      lastSuccessAt: date(control?.lastSuccess),
      nextAllowedAt: date(control?.nextAllowed),
      nextScheduledAt: date(control?.nextScheduled),
      error,
    }
  }

  check(): Promise<ReleaseSnapshot> {
    return this.checkFor('manual')
  }

  private async checkFor(trigger: ReleaseCheckTrigger): Promise<ReleaseSnapshot> {
    if (!this.stopped) {
      const work = this.inflight ?? this.performCheck(trigger)
      this.inflight = work
      try {
        await work
      }
      finally {
        if (this.inflight === work) {
          this.inflight = undefined
          await this.reschedule()
        }
      }
    }
    return this.snapshot()
  }

  private async reschedule() {
    const version = ++this.timerVersion
    this.cancelTimer?.()
    this.cancelTimer = undefined
    if (!this.started || this.stopped || this.inflight)
      return
    try {
      if (!await this.options.readEnabled() || this.stopped)
        return
      const control = await this.store.control()
      const delay = Math.min(2_147_483_647, Math.max(this.localError || this.leaseBusy ? COOLDOWN_MS : 0, (control ? Math.max(control.nextAllowed, control.nextScheduled) : 0) - this.now()))
      const schedule = this.options.schedule ?? ((run, ms) => {
        const timer = setTimeout(run, ms)
        timer.unref?.()
        return () => clearTimeout(timer)
      })
      if (!this.stopped && version === this.timerVersion) {
        this.cancelTimer = schedule(() => {
          if (!this.stopped)
            void this.checkFor('scheduled')
        }, delay)
      }
    }
    catch {
      this.localError = 'storage'
    }
  }

  private async performCheck(trigger: ReleaseCheckTrigger) {
    let release: (() => Promise<void>) | null = null
    let control: ReleaseControl | null = null
    const generation = this.generation
    try {
      if (this.stopped || !await this.options.readEnabled())
        return
      this.leaseBusy = false
      release = await this.store.lease()
      if (!release) {
        this.leaseBusy = true
        return
      }
      if (this.stopped || !await this.options.readEnabled())
        return
      control = await this.store.control()
      const cached = await this.store.cache()
      if (!control && (cached.value || cached.corrupt))
        throw new DiscoveryFailure('storage')
      control ??= initialControl()
      const eligibleAt = trigger === 'scheduled' ? Math.max(control.nextAllowed, control.nextScheduled) : control.nextAllowed
      if (this.now() < eligibleAt)
        return
      const start = this.now()
      this.abort = new AbortController()
      control.lastAttempt = start
      control.nextAllowed = start + COOLDOWN_MS
      control.nextScheduled = control.nextAllowed
      control.error = 'interrupted'
      await this.store.write('control.json', control)
      if (this.stopped || generation !== this.generation || !await this.options.readEnabled())
        throw new DiscoveryFailure('interrupted')
      this.localError = null
      const reserved = control
      const result = await fetchRelease({ fetch: this.options.fetch ?? globalThis.fetch, signal: this.abort.signal, etag: cached.value?.etag ?? null, now: this.now, timeoutMs: this.options.timeoutMs, saveDeadline: async (deadline) => {
        reserved.nextAllowed = Math.max(reserved.nextAllowed, deadline)
        reserved.nextScheduled = Math.max(reserved.nextScheduled, reserved.nextAllowed)
        await this.store.write('control.json', reserved)
      } })
      if (this.stopped || generation !== this.generation || !await this.options.readEnabled())
        throw new DiscoveryFailure('interrupted')
      const candidate = result.notModified ? cached.value?.candidate : result.candidate
      if (!candidate)
        throw new DiscoveryFailure('invalid-response')
      const success = this.now()
      await this.store.write('cache.json', { schemaVersion: 1, candidate, checkedAt: success, etag: result.etag ?? (result.notModified ? cached.value?.etag ?? null : null) })
      control.lastSuccess = success
      control.failures = 0
      control.error = null
      control.nextScheduled = Math.max(success + CADENCE_MS, control.nextAllowed)
      await this.store.write('control.json', control)
    }
    catch (error) {
      this.localError = error instanceof DiscoveryFailure ? error.kind : 'storage'
      if (control && release) {
        control.error = this.localError
        control.nextAllowed = Math.max(control.nextAllowed, this.now() + failureDelay(control.failures))
        control.nextScheduled = control.nextAllowed
        control.failures = Math.min(1000, control.failures + 1)
        try {
          await this.store.write('control.json', control)
          // The durable outcome is authoritative across backend processes.
          this.localError = null
        }
        catch { this.localError = 'storage' }
      }
    }
    finally {
      this.abort = undefined
      await release?.().catch(() => {
        this.localError = 'coordination'
      })
    }
  }
}
