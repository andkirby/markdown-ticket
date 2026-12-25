#!/usr/bin/env node
/**
 * Prints Markdown tables from the JSON lines written by run.mjs.
 *
 *   node scripts/watch-bench/summarize.mjs results.jsonl [more.jsonl]
 *
 * Repeats of the same configuration share one row: missed events are summed
 * (and shown per run), other numbers are the median with the range.
 */
import fs from 'node:fs'
import process from 'node:process'

const rows = process.argv.slice(2).flatMap(file => fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)))
const KINDS = ['create', 'edit', 'rename', 'delete']

function stat(values) {
  const v = values.filter(x => typeof x === 'number').sort((a, b) => a - b)
  if (v.length === 0)
    return '-'
  const median = v[Math.floor((v.length - 1) / 2)]
  return v[0] === v[v.length - 1] ? `${median}` : `${median} (${v[0]}-${v[v.length - 1]})`
}

const missed = (runs, kinds = KINDS) => kinds.map(k => `${runs.reduce((sum, r) => sum + (r.ops?.[k]?.missed ?? 0), 0)}/${runs.reduce((sum, r) => sum + (r.ops?.[k]?.n ?? 0), 0)}`).join(' ')
const notes = runs => [...new Set(runs.flatMap(r => [r.failed && `FAILED ${r.failed.slice(0, 80)}`, ...(r.errors ?? []).map(e => e.slice(0, 60))]).filter(Boolean))].join('; ')

function group(scenario, key) {
  const map = new Map()
  for (const r of rows.filter(r => r.scenario === scenario)) {
    const k = key(r)
    map.set(k, [...(map.get(k) ?? []), r])
  }
  return [...map]
}

function table(title, header, lines) {
  if (lines.length === 0)
    return
  console.log(`\n### ${title} (${rows[0].platform}, node ${rows[0].node})\n`)
  console.log(`| ${header.join(' | ')} |`)
  console.log(`|${header.map(() => '---').join('|')}|`)
  for (const line of lines) console.log(`| ${line.join(' | ')} |`)
}

const drops = runs => (runs.some(r => r.probe) ? stat(runs.map(r => r.probe?.mustScanSubDirs)) : '-')
const variant = r => `${r.backend}${r.gapMs ? ` (1 per ${r.gapMs} ms)` : ''}${r.pollMs ? ` (poll ${r.pollMs} ms)` : ''}${r.flood ? ` + flood ${r.floodInside ? 'inside' : 'outside'}` : ''}`

table('Settled: many projects, one watcher each', ['backend', 'projects', 'runs', 'ready', 'startup ms', 'RSS +MB', 'fds', 'inotify', 'idle CPU %', 'missed create edit rename delete', 'p95 ms create/edit', 'drop notices', 'load', 'notes'], group('settled', r => `${variant(r)} | ${r.projects}`).map(([k, runs]) => [
  ...k.split(' | '),
  runs.length,
  stat(runs.map(r => r.readyCount)),
  stat(runs.map(r => r.startupMs)),
  stat(runs.map(r => r.rssDeltaMB)),
  stat(runs.map(r => r.fds)),
  stat(runs.map(r => r.inotify)),
  stat(runs.map(r => r.idleCpuPct)),
  missed(runs),
  `${stat(runs.map(r => r.ops?.create?.p95))} / ${stat(runs.map(r => r.ops?.edit?.p95))}`,
  drops(runs),
  stat(runs.map(r => r.loadStart)),
  notes(runs),
]))

table('Churn: changes on settled projects while watchers are added and removed', ['backend', 'runs', 'watchers added', 'missed create edit rename delete (all runs)', 'missed creates per run', 'p95 ms create', 'load', 'notes'], group('churn', r => `${r.backend}${r.maxStreams ? ` (max ${r.maxStreams} streams)` : ''}`).map(([k, runs]) => [
  k,
  runs.length,
  stat(runs.map(r => r.watchersAdded)),
  missed(runs),
  runs.map(r => r.ops?.create?.missed ?? '-').join(', '),
  stat(runs.map(r => r.ops?.create?.p95)),
  stat(runs.map(r => r.loadStart)),
  notes(runs),
]))

table('Large: one project watched from its root', ['backend', 'md files', 'node_modules pkgs', 'runs', 'entries', 'plain walk ms', 'startup ms', 'RSS +MB', 'fds', 'inotify', 'idle CPU %', 'missed create edit rename delete', 'p95 ms edit', 'install burst: watcher CPU ms', 'burst: edits missed', 'drop notices', 'load', 'notes'], group('large', r => `${variant(r)} | ${r.files} | ${r.nodeModules ?? 0}`).map(([k, runs]) => [
  ...k.split(' | '),
  runs.length,
  stat(runs.map(r => r.entries)),
  stat(runs.map(r => r.walkMs)),
  stat(runs.map(r => r.startupMs)),
  stat(runs.map(r => r.rssDeltaMB)),
  stat(runs.map(r => r.fds)),
  stat(runs.map(r => r.inotify)),
  stat(runs.map(r => r.idleCpuPct)),
  missed(runs),
  stat(runs.map(r => r.ops?.edit?.p95)),
  stat(runs.map(r => r.noise?.watcherCpuMs)),
  runs.some(r => r.noise) ? `${runs.reduce((s, r) => s + (r.noise?.edit?.missed ?? 0), 0)}/${runs.reduce((s, r) => s + (r.noise?.edit?.n ?? 0), 0)}` : '-',
  drops(runs),
  stat(runs.map(r => r.loadStart)),
  notes(runs),
]))
