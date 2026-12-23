/**
 * Ticket create type/priority marker rules (MDT-143, MDT-263, MDT-299 F-C1, MDT-300 AC-14).
 *
 * One rule set for every create input: CLI positional tokens, `ticket create --type`, and the
 * native `mdt_ticket_create` tool (which passes its `type` field through `--type`). Pure input
 * logic: adapters parse their own syntax, call these functions, and render the rejection.
 *
 * A marker is `Type`, `priority`, or both joined by `/` in either order (`bug/high`,
 * `p1/Feature Enhancement`, `Technical Debt/medium`). Each part is a canonical value or an
 * alias, compared case-insensitively. A marker names at most one type and one priority.
 */

import { CRPriorities, CRPriority, CRType, CRTypes } from '@mdt/domain-contracts'

/** Create-input aliases → canonical CRType (lowercased keys). */
const TYPE_SHORTHANDS: Record<string, string> = {
  'bug': CRType.BUG_FIX,
  'feature': CRType.FEATURE_ENHANCEMENT,
  'architecture': CRType.ARCHITECTURE,
  'debt': CRType.TECHNICAL_DEBT,
  'tech-debt': CRType.TECHNICAL_DEBT,
  'techdebt': CRType.TECHNICAL_DEBT,
  'documentation': CRType.DOCUMENTATION,
  'docs': CRType.DOCUMENTATION,
  'research': CRType.RESEARCH,
}

/** Create-input aliases → canonical CRPriority (lowercased keys). */
const PRIORITY_SHORTHANDS: Record<string, string> = {
  p1: CRPriority.CRITICAL,
  p2: CRPriority.HIGH,
  p3: CRPriority.MEDIUM,
  p4: CRPriority.LOW,
}

const TYPE_TOKENS: Record<string, string> = { ...TYPE_SHORTHANDS }
for (const canonical of CRTypes)
  TYPE_TOKENS[canonical.toLowerCase()] = canonical

const PRIORITY_TOKENS: Record<string, string> = { ...PRIORITY_SHORTHANDS }
for (const canonical of CRPriorities)
  PRIORITY_TOKENS[canonical.toLowerCase()] = canonical

export type CreateMarkerKind = 'type' | 'priority'

export interface CreateEnumToken {
  kind: CreateMarkerKind
  value: string
}

export interface CreateMarker {
  type?: string
  priority?: string
}

/** Why a create input was rejected; adapters render `message` and `hint` unchanged. */
export interface CreateTokenRejection {
  reason: 'unknown' | 'conflict'
  token: string
  part?: string
  message: string
  hint: string
  validTypes: readonly string[]
  validPriorities: readonly string[]
}

export type CreateMarkerResult
  = | { ok: true, marker: CreateMarker }
    | { ok: false, rejection: CreateTokenRejection }

const HINT = 'Use one of the listed type/priority tokens. A token containing / is parsed as type/priority when it is a single word or its spaced parts are canonical values (e.g. "Technical Debt/high"); other slash-containing titles must be multi-word (e.g. "24/7 service"). Pass the title through --title to keep it verbatim.'

/** Shorthands that are not just a canonical value in lower case. */
function aliasList(map: Record<string, string>): string {
  return Object.keys(map).filter(key => map[key].toLowerCase() !== key).join(', ')
}

/**
 * Canonical type or priority for one token, or undefined. Own-property lookups only, so
 * inherited names such as `constructor` never resolve (MDT-263 review).
 */
export function lookupCreateEnumToken(token: string): CreateEnumToken | undefined {
  const key = token.trim().toLowerCase()
  if (Object.hasOwn(TYPE_TOKENS, key))
    return { kind: 'type', value: TYPE_TOKENS[key] }
  if (Object.hasOwn(PRIORITY_TOKENS, key))
    return { kind: 'priority', value: PRIORITY_TOKENS[key] }
  return undefined
}

/**
 * True when a slash token is shaped as a marker: its spaces, if any, sit only inside canonical
 * multi-word values ("bug/p2", "Technical Debt/medium"). A slash token with any other spaced part
 * is title text ("Fix input/output", "24/7 service").
 */
export function isCreateMarkerShape(token: string): boolean {
  return token.includes('/')
    && token.split('/').every(part => !part.includes(' ') || lookupCreateEnumToken(part) !== undefined)
}

export function unknownCreateToken(token: string, part?: string): CreateTokenRejection {
  const partSuffix = part !== undefined ? ` (part '${part}')` : ''
  return {
    reason: 'unknown',
    token,
    ...(part !== undefined ? { part } : {}),
    message: `Unknown create token '${token}'${partSuffix}. `
      + `Valid types: ${CRTypes.join(', ')} (aliases: ${aliasList(TYPE_SHORTHANDS)}). `
      + `Valid priorities: ${CRPriorities.join(', ')} (aliases: ${aliasList(PRIORITY_SHORTHANDS)}).`,
    hint: HINT,
    validTypes: CRTypes,
    validPriorities: CRPriorities,
  }
}

/** A second, different value for a field that one create input already set. */
export function conflictingCreateToken(token: string, field: string, current: string, next: string): CreateTokenRejection {
  return {
    reason: 'conflict',
    token,
    message: `Conflicting create token '${token}': ${field} is already '${current}', so it cannot also be '${next}'.`,
    hint: 'Give each of type, priority, title and slug once, either as a token or as its option.',
    validTypes: CRTypes,
    validPriorities: CRPriorities,
  }
}

/**
 * Resolve one marker (`Type[/priority]`, either order). Every part must be a known value, and a
 * marker names at most one type and one priority; anything else is rejected.
 */
export function resolveCreateMarker(marker: string): CreateMarkerResult {
  const result: CreateMarker = {}
  for (const part of marker.split('/')) {
    const resolved = lookupCreateEnumToken(part)
    if (resolved === undefined)
      return { ok: false, rejection: unknownCreateToken(marker, part.trim().toLowerCase()) }
    const current = result[resolved.kind]
    if (current !== undefined && current !== resolved.value)
      return { ok: false, rejection: conflictingCreateToken(marker, resolved.kind, current, resolved.value) }
    result[resolved.kind] = resolved.value
  }
  return { ok: true, marker: result }
}
