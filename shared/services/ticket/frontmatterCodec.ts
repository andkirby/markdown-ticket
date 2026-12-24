import type { Pair } from 'yaml'
import { isDeepStrictEqual } from 'node:util'
import { PersistedTicketFrontmatterSchema } from '@mdt/domain-contracts'
import { Document, isMap, isNode, isScalar, parseDocument, Scalar, visit, YAMLSeq } from 'yaml'

/**
 * MDT-298: the single ticket frontmatter codec.
 *
 * Reads with the `yaml` Document API and writes by editing the parsed
 * document, so values are quoted or emitted as block scalars as needed while
 * field order, comments, unknown fields and the `refs: ["..."]` style survive.
 * Every write is re-parsed and validated before it is returned.
 *
 * Frontmatter that fails strict YAML or the persisted ticket schema is read
 * with the legacy line reader and reported as a diagnostic, so existing files
 * stay readable. That reader is a read-only migration aid: the next write
 * emits the recovered values as valid YAML through this codec, unless the
 * rewrite would drop or guess data, in which case writes are refused.
 */

const FRONTMATTER_BLOCK = /^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?)(\r?\n---[ \t]*(?:\r?\n|$))/
const SERIALIZE_OPTIONS = { lineWidth: 0, flowCollectionPadding: false } as const
const COMMENT_OR_BLANK = /^\s*(?:#|$)/

export type FrontmatterFieldValue = string | readonly string[]
/** New fields are appended in insertion order. */
export type FrontmatterFields = Readonly<Record<string, FrontmatterFieldValue>>

export interface FrontmatterReadResult {
  data: Record<string, unknown>
  diagnostics: string[]
}

export class FrontmatterError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FrontmatterError'
  }
}

interface SchemaField { safeParse: (value: unknown) => { data?: unknown } }
const SCHEMA_FIELDS: Readonly<Record<string, SchemaField>> = PersistedTicketFrontmatterSchema.shape

// Field types come from the persisted schema: a field "expects a string" when
// its schema keeps a string unchanged (text, date and relationship fields).
const STRING_PROBE = 'mdt-frontmatter-string-probe'
const STRING_FIELDS = new Set(Object.entries(SCHEMA_FIELDS)
  .filter(([, schema]) => schema.safeParse(STRING_PROBE).data === STRING_PROBE)
  .map(([key]) => key))

function keyName(pair: Pair): string {
  return String(isScalar(pair.key) ? pair.key.value : pair.key)
}

/** Legacy unquoted values such as `phaseEpic: 2025` keep their source text. */
function fieldValue(key: string, node: unknown, document: Document): unknown {
  if (isScalar(node) && STRING_FIELDS.has(key) && ['number', 'bigint', 'boolean'].includes(typeof node.value))
    return node.source ?? String(node.value)
  return isNode(node) ? node.toJS(document) : (node ?? null)
}

function documentData(document: Document): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  if (!isMap(document.contents))
    return data
  for (const pair of document.contents.items) {
    const key = keyName(pair)
    Object.defineProperty(data, key, { value: fieldValue(key, pair.value, document), enumerable: true, configurable: true, writable: true })
  }
  return data
}

/** The persisted schema catches invalid fields as undefined; report those instead of dropping them. */
function rejectedFields(data: Record<string, unknown>): string[] {
  const parsed: Record<string, unknown> = PersistedTicketFrontmatterSchema.parse(data)
  return Object.keys(SCHEMA_FIELDS).filter(key => data[key] !== undefined && data[key] !== null && parsed[key] === undefined)
}

const firstLine = (message: string) => message.split('\n')[0]?.replace(/:$/, '')

function documentProblem(document: Document): string | undefined {
  const error = document.errors[0]
  if (error)
    return `is not valid YAML: ${firstLine(error.message)}`
  if (document.contents !== null && !isMap(document.contents))
    return 'is not a YAML mapping'
  let rejected: string[]
  try {
    rejected = rejectedFields(documentData(document))
  }
  catch (decodeError) {
    // An alias without its anchor parses, but cannot be decoded.
    return `is not valid YAML: ${firstLine(decodeError instanceof Error ? decodeError.message : String(decodeError))}`
  }
  if (rejected.length)
    return `has ${rejected.map(key => `'${key}'`).join(', ')} not matching the ticket schema`
  return undefined
}

/** Anchor names referenced by aliases in the document. */
function aliasSources(document: Document): string[] {
  const sources: string[] = []
  visit(document, {
    Alias(_, node) {
      sources.push(node.source)
    },
  })
  return sources
}

interface LegacyEntry {
  key: string
  lines: string[]
  keyLine: number
}

function startsEntry(line: string): boolean {
  return /^[^\s#]/.test(line) && !/^-(?:\s|$)/.test(line) && line.includes(':')
}

/**
 * Top-level `key:` lines start entries; indented lines continue them; comments
 * attach to the next key. Other text before the first key cannot be placed.
 */
function legacyEntries(yamlText: string): { entries: LegacyEntry[], trailing: string[], unplaced: string[] } {
  const entries: LegacyEntry[] = []
  const unplaced: string[] = []
  let pending: string[] = []
  for (const line of yamlText.split(/\r?\n/)) {
    const current = entries[entries.length - 1]
    if (startsEntry(line)) {
      entries.push({ key: line.slice(0, line.indexOf(':')).trim(), lines: [...pending, line], keyLine: pending.length })
      pending = []
    }
    else if (COMMENT_OR_BLANK.test(line)) {
      pending.push(line)
    }
    else if (!current) {
      unplaced.push(line)
    }
    else {
      current.lines.push(...pending, line)
      pending = []
    }
  }
  return { entries, trailing: pending, unplaced }
}

function commentText(lines: readonly string[]): string {
  return lines.filter(line => line.trim().startsWith('#')).map(line => line.trim().slice(1)).join('\n')
}

/** The legacy line reading: text after the first colon, continuation lines folded, matching quotes removed. */
function legacyValue(entry: LegacyEntry): string {
  const keyLine = entry.lines[entry.keyLine] ?? ''
  const continuation = entry.lines.slice(entry.keyLine + 1).filter(line => !COMMENT_OR_BLANK.test(line)).map(line => line.trim())
  const value = [keyLine.slice(keyLine.indexOf(':') + 1).trim(), ...continuation].filter(Boolean).join(' ')
  const quote = value[0]
  return value.length >= 2 && (quote === '"' || quote === '\'') && value.endsWith(quote) ? value.slice(1, -1) : value
}

/**
 * An entry that is valid YAML and schema-valid on its own keeps its parsed
 * node and comments. An entry with an alias cannot: its anchor belongs to the
 * whole document.
 */
function strictEntry(document: Document): Pair | undefined {
  if (document.errors.length || !isMap(document.contents) || document.contents.items.length !== 1 || aliasSources(document).length || rejectedFields(documentData(document)).length)
    return undefined
  const pair = document.contents.items[0]
  if (pair && document.commentBefore && isScalar(pair.key))
    pair.key.commentBefore = [document.commentBefore, pair.key.commentBefore].filter(Boolean).join('\n')
  return pair
}

/**
 * Rebuild the mapping entry by entry. Like the old reader, a repeated key reads
 * its last value. Anything a rewrite would drop or guess (a repeated key, text
 * outside any field, a value still invalid) is returned as a write blocker.
 */
function recoverDocument(yamlText: string): { document: Document, blockers: string[] } {
  const document = new Document({})
  const map = document.contents
  if (!isMap(map))
    throw new FrontmatterError('Unable to create a frontmatter mapping')
  const { entries, trailing, unplaced } = legacyEntries(yamlText)
  const repeated = new Set<string>()
  const aliases: string[] = []
  for (const entry of entries) {
    const parsed = parseDocument(entry.lines.join('\n'))
    // Read as the literal text, as the old reader did; what the alias meant is a guess, so writes are refused.
    aliases.push(...aliasSources(parsed).map(source => `YAML alias '*${source}' in '${entry.key}'`))
    let pair = strictEntry(parsed)
    if (!pair) {
      pair = document.createPair(entry.key, legacyValue(entry))
      const comment = commentText(entry.lines.slice(0, entry.keyLine))
      if (comment && isScalar(pair.key))
        pair.key.commentBefore = comment
    }
    const name = keyName(pair)
    const index = map.items.findIndex(item => keyName(item) === name)
    if (index === -1) {
      map.items.push(pair)
    }
    else {
      map.items[index] = pair
      repeated.add(name)
    }
  }
  const comment = commentText(trailing)
  if (comment)
    document.comment = comment
  const blockers = [
    ...[...repeated].map(key => `repeated key '${key}'`),
    ...aliases,
    ...unplaced.slice(0, 1).map(line => `text outside any field ('${line.trim().slice(0, 40)}')`),
    ...rejectedFields(documentData(document)).map(key => `'${key}' not matching the ticket schema`),
  ]
  return { document, blockers }
}

/**
 * The old writer emitted text unquoted and the old reader took it literally.
 * Where strict YAML reads such a plain scalar differently (` #` starts a
 * comment, `&` and `!` are syntax, `null` and `~` are empty, `007` is a
 * number), keep the literal reading so values are not cut short. The node
 * becomes a string, so the next write quotes it and untouched fields survive.
 */
function alignWithLegacy(document: Document, yamlText: string): string[] {
  if (!isMap(document.contents))
    return []
  const entries = new Map(legacyEntries(yamlText).entries.map(entry => [entry.key, entry]))
  // An anchor that an alias uses is YAML, not text: keep it, or the alias breaks.
  const referenced = new Set(aliasSources(document))
  const changed: string[] = []
  for (const pair of document.contents.items) {
    const key = keyName(pair)
    const entry = entries.get(key)
    const node = pair.value
    if (!entry || !STRING_FIELDS.has(key) || !isScalar(node) || node.type !== Scalar.PLAIN || (node.anchor && referenced.has(node.anchor)))
      continue
    const legacy = legacyValue(entry)
    if (node.value === null ? legacy === '' : node.value === legacy)
      continue
    const parsed = node.value === null ? '' : typeof node.value === 'string' ? node.value : node.source ?? String(node.value)
    if (parsed !== legacy)
      changed.push(key)
    const literal = new Scalar(legacy)
    literal.commentBefore = node.commentBefore
    literal.spaceBefore = node.spaceBefore
    pair.value = literal
  }
  return changed
}

interface LoadedDocument {
  document: Document
  diagnostics: string[]
  /** Reasons the document cannot be rewritten without losing or guessing data. */
  blockers: string[]
}

function loadDocument(yamlText: string): LoadedDocument {
  const strict = parseDocument(yamlText)
  const problem = documentProblem(strict)
  let loaded: LoadedDocument
  if (problem) {
    const { document, blockers } = recoverDocument(yamlText)
    const next = blockers.length
      ? `Attribute writes are refused until ${blockers.join('; ')} ${blockers.length > 1 ? 'are' : 'is'} fixed by hand.`
      : 'The next attribute write rewrites it as valid YAML.'
    loaded = { document, blockers, diagnostics: [`Frontmatter ${problem}; read with the legacy line reader. ${next}`] }
  }
  else if (isMap(strict.contents)) {
    loaded = { document: strict, blockers: [], diagnostics: [] }
  }
  else {
    const empty = new Document({})
    empty.commentBefore = strict.commentBefore
    empty.comment = strict.comment
    return { document: empty, blockers: [], diagnostics: [] }
  }
  const literal = alignWithLegacy(loaded.document, yamlText)
  if (literal.length) {
    const fields = literal.map(key => `'${key}'`).join(', ')
    loaded.diagnostics.push(`Frontmatter ${fields} ${literal.length > 1 ? 'hold' : 'holds'} unquoted text that strict YAML reads differently; read as written with the legacy line reader. The next attribute write quotes it.`)
  }
  return loaded
}

function stringNode(value: string, previous: unknown): Scalar<string> {
  const node = new Scalar(value)
  if (value.includes('\n'))
    node.type = Scalar.BLOCK_LITERAL
  else if (isScalar(previous) && typeof previous.value === 'string' && (previous.type === Scalar.QUOTE_DOUBLE || previous.type === Scalar.QUOTE_SINGLE))
    node.type = previous.type
  return node
}

function sequenceNode(values: readonly string[]): YAMLSeq<Scalar<string>> {
  const node = new YAMLSeq<Scalar<string>>()
  node.flow = true
  for (const value of values) {
    const item = new Scalar(value)
    item.type = Scalar.QUOTE_DOUBLE
    node.items.push(item)
  }
  return node
}

function setField(document: Document, field: string, value: FrontmatterFieldValue): void {
  if (typeof value !== 'string' && !Array.isArray(value))
    throw new FrontmatterError(`Frontmatter field '${field}' has no value`)
  const previous = document.get(field, true)
  const node = typeof value === 'string' ? stringNode(value, previous) : sequenceNode(value)
  if (isNode(previous)) {
    node.comment = previous.comment
    node.commentBefore = previous.commentBefore
    node.spaceBefore = previous.spaceBefore
  }
  document.set(field, node)
}

/** Serialize, then prove the exact output re-parses strictly and changes only the requested fields. */
function serialize(document: Document, before: Record<string, unknown>, fields: FrontmatterFields, newline: string): string {
  const yamlText = document.toString(SERIALIZE_OPTIONS).replace(/\n$/, '').replace(/\n/g, newline)
  const reparsed = parseDocument(yamlText)
  const problem = documentProblem(reparsed)
  if (problem)
    throw new FrontmatterError(`Updated frontmatter ${problem}`)
  const after = documentData(reparsed)
  const expected: Record<string, unknown> = { ...before }
  for (const [field, value] of Object.entries(fields))
    Object.defineProperty(expected, field, { value, enumerable: true, configurable: true, writable: true })
  for (const key of new Set([...Object.keys(expected), ...Object.keys(after)])) {
    if (!isDeepStrictEqual(after[key], expected[key])) {
      throw new FrontmatterError(Object.hasOwn(fields, key)
        ? `Frontmatter field '${key}' did not round-trip through YAML`
        : `Frontmatter field '${key}' would change unexpectedly`)
    }
  }
  return yamlText
}

export function readFrontmatter(yamlText: string): FrontmatterReadResult {
  const { document, diagnostics } = loadDocument(yamlText)
  return { data: documentData(document), diagnostics }
}

/** Frontmatter of a complete markdown file; undefined when it has no frontmatter block. */
export function readMarkdownFrontmatter(markdown: string): FrontmatterReadResult | undefined {
  const yamlText = FRONTMATTER_BLOCK.exec(markdown)?.[2]
  return yamlText === undefined ? undefined : readFrontmatter(yamlText)
}

/** Frontmatter YAML (without fences) for a new ticket. */
export function renderFrontmatter(fields: FrontmatterFields): string {
  const document = new Document({})
  for (const [field, value] of Object.entries(fields))
    setField(document, field, value)
  return serialize(document, {}, fields, '\n')
}

/**
 * Set frontmatter fields in a complete markdown file. Body bytes, the fence
 * lines and the file's newline style are preserved. Throws FrontmatterError
 * instead of returning content that does not validate, or when legacy
 * frontmatter cannot be rewritten without losing data.
 */
export function updateFrontmatter(markdown: string, fields: FrontmatterFields): string {
  const match = FRONTMATTER_BLOCK.exec(markdown)
  const [block, open, yamlText, close] = match ?? []
  if (block === undefined || open === undefined || yamlText === undefined || close === undefined)
    throw new FrontmatterError('Ticket frontmatter is missing')
  const { document, blockers } = loadDocument(yamlText)
  if (blockers.length)
    throw new FrontmatterError(`Frontmatter must be fixed by hand before it can be changed: ${blockers.join('; ')}`)
  const before = documentData(document)
  for (const [field, value] of Object.entries(fields))
    setField(document, field, value)
  const newline = open.includes('\r\n') ? '\r\n' : '\n'
  return open + serialize(document, before, fields, newline) + close + markdown.slice(block.length)
}
