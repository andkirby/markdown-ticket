import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'bun:test'
import { ReleaseDiscoveryService } from '../../../services/release-discovery/ReleaseDiscoveryService.js'

const identity = { schemaVersion: 1 as const, component: 'backend' as const, version: null, source: 'unknown' as const, commit: null, dirty: null, buildId: null }
const release = { id: 42, tag_name: 'v1.3.0', html_url: 'https://github.com/andkirby/markdown-ticket/releases/tag/v1.3.0', published_at: '2026-11-04T12:00:00Z', draft: false, prerelease: false }
async function isolated(run: (directory: string) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), 'mdt-271-boundary-'))
  try {
    await run(directory)
  }
  finally {
    await rm(directory, { recursive: true, force: true })
  }
}
test('JSON null control is corruption, never a fresh installation budget', async () => isolated(async (directory) => {
  await mkdir(join(directory, 'updates'))
  await writeFile(join(directory, 'updates/control.json'), 'null')
  let calls = 0
  const h = new ReleaseDiscoveryService({ directory, identity, readEnabled: async () => true, fetch: async () => {
    calls++
    return Response.json(release)
  } })
  try {
    expect((await h.check()).error).toBe('storage')
    expect(calls).toBe(0)
  }
  finally {
    await h.stop()
  }
}))
test('concurrent scheduling refreshes cannot create multiple live timers', async () => isolated(async (directory) => {
  const timers: { cancelled: boolean }[] = []
  const h = new ReleaseDiscoveryService({ directory, identity, readEnabled: async () => true, schedule: () => {
    const timer = { cancelled: false }
    timers.push(timer)
    return () => {
      timer.cancelled = true
    }
  } })
  try {
    await h.start()
    await Promise.all([h.refreshConfiguration(), h.refreshConfiguration(), h.refreshConfiguration()])
    expect(timers.filter(t => !t.cancelled)).toHaveLength(1)
  }
  finally {
    await h.stop()
  }
}))
test('timeout covers streamed body and persists response header deadline before abort', async () => isolated(async (directory) => {
  const h = new ReleaseDiscoveryService({ directory, identity, readEnabled: async () => true, timeoutMs: 20, fetch: async (_url, init) => new Response(new ReadableStream({
    start(controller) {
      init.signal?.addEventListener('abort', () => controller.error(new Error('aborted')))
    },
  }), { headers: { 'Retry-After': '3600' } }) })
  try {
    const state = await h.check()
    expect(state.error).toBe('timeout')
    expect(Date.parse(state.nextAllowedAt!) - Date.now()).toBeGreaterThan(3_500_000)
  }
  finally {
    await h.stop()
  }
}))
test('files use private modes and foreign or corrupt lease fails closed', async () => isolated(async (directory) => {
  let calls = 0
  const h = new ReleaseDiscoveryService({ directory, identity, readEnabled: async () => true, fetch: async () => {
    calls++
    return Response.json(release)
  } })
  try {
    await h.check()
    expect((await stat(join(directory, 'updates/control.json'))).mode & 0o777).toBe(0o600)
    expect((await stat(join(directory, 'updates/cache.json'))).mode & 0o777).toBe(0o600)
    expect((await stat(join(directory, 'updates'))).mode & 0o777).toBe(0o700)
    await writeFile(join(directory, 'updates/lease.json'), JSON.stringify({ host: 'foreign-host', pid: 1, token: '11111111-1111-4111-8111-111111111111' }))
    expect((await h.check()).error).toBe('coordination')
    expect(calls).toBe(1)
  }
  finally {
    await h.stop()
  }
}))
test('actual processes share reservation, survive owner crash and reclaim only after cooldown', async () => isolated(async (directory) => {
  // Resolve from this file, not process.cwd(): the suite runs from the repo
  // root and from shared/ (MDT-299 F-T1).
  const modulePath = fileURLToPath(new URL('../../../services/release-discovery/ReleaseDiscoveryService.ts', import.meta.url))
  const script = `import {ReleaseDiscoveryService} from ${JSON.stringify(modulePath)};
import {appendFile,access} from 'node:fs/promises';
const [directory,clock,mode]=process.argv.slice(1);
const h=new ReleaseDiscoveryService({directory,identity:${JSON.stringify(identity)},readEnabled:async()=>true,now:()=>Number(clock),fetch:async()=>{await appendFile(directory+'/requests','request\\n');if(mode==='block')while(true){try{await access(directory+'/finish');break}catch{}await new Promise(r=>setTimeout(r,10))}return Response.json(${JSON.stringify(release)})}});
console.log(JSON.stringify(await h.check()));await h.stop();`
  const launch = (time: number, mode: string) => {
    const child = spawn(process.execPath, ['-e', script, directory, String(time), mode], { stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    let errors = ''
    child.stdout.on('data', (chunk) => {
      output += String(chunk)
    })
    child.stderr.on('data', (chunk) => {
      errors += String(chunk)
    })
    const done = once(child, 'exit').then(([code]) => {
      if (code !== 0)
        throw new Error(`child failed: ${errors}`)
      return JSON.parse(output)
    })
    return { child, done }
  }
  const first = launch(1_000_000, 'block')
  void first.done.catch(() => {})
  try {
    const limit = Date.now() + 5000
    while (await readFile(join(directory, 'requests'), 'utf8').catch(() => '') !== 'request\n') {
      // A child that exits before reaching transport (e.g. failed import) must
      // surface its own error instead of an opaque wait timeout.
      if (first.child.exitCode !== null)
        await first.done
      if (Date.now() > limit)
        throw new Error('child did not enter transport')
      await new Promise(r => setTimeout(r, 10))
    }
    const busy = await launch(1_000_000, 'finish').done
    expect(busy.checking).toBe(true)
    const exited = once(first.child, 'exit')
    first.child.kill('SIGKILL')
    await exited
    expect((await launch(1_000_000, 'finish').done).error).toBe('interrupted')
    expect(await readFile(join(directory, 'requests'), 'utf8')).toBe('request\n')
    expect((await launch(1_060_000, 'finish').done).state).toBe('available')
    expect(await readFile(join(directory, 'requests'), 'utf8')).toBe('request\nrequest\n')
  }
  finally {
    if (first.child.exitCode === null && first.child.signalCode === null)
      first.child.kill('SIGKILL')
  }
}), 15_000)
