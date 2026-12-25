#!/usr/bin/env node
/**
 * macOS only: opens N FSEvents streams at once, writes one file under each
 * and reports how many streams delivered it.
 *
 *   node scripts/watch-bench/probe-stream-limit.mjs 600          # one process: 512 deliver
 *   for t in A B C; do node scripts/watch-bench/probe-stream-limit.mjs 500 3000 $t & done; wait
 *
 * The second form shows the pool shared by all processes. It takes streams
 * away from every other app for a few seconds, so keep it short.
 */
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'

const fsevents = createRequire(new URL('../../server/package.json', import.meta.url))('fsevents')
const count = Number(process.argv[2] ?? 600)
const holdMs = Number(process.argv[3] ?? 0)
const tag = process.argv[4] ?? 'single'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-watch-probe-')))
const delivered = new Set()
const dirs = Array.from({ length: count }, (_, i) => path.join(root, `d${i}`))
for (const dir of dirs) fs.mkdirSync(dir)
const stops = dirs.map((dir, i) => fsevents.watch(dir, (p) => {
  if (p.endsWith('x.md'))
    delivered.add(i)
}))
await sleep(3000)
for (const dir of dirs) fs.writeFileSync(path.join(dir, 'x.md'), 'x')
await sleep(4000)
const missing = dirs.map((_, i) => i).filter(i => !delivered.has(i))
console.log(JSON.stringify({ tag, streams: count, delivered: delivered.size, firstSilent: missing[0], lastSilent: missing.at(-1) }))
await sleep(holdMs)
await Promise.all(stops.map(stop => stop()))
fs.rmSync(root, { recursive: true, force: true })
