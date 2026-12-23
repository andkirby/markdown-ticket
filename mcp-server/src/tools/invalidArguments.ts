import type { z } from 'zod'
import { JsonRpcErrorCode, ToolError } from '../utils/toolError.js'

type Issue = z.ZodError['issues'][number]

/** Issues listed in the message; all issues stay in `error.data.issues`. */
const MESSAGE_ISSUE_LIMIT = 5

/** Zod reports a missing field as "Invalid input: expected string, received undefined". */
const MISSING_FIELD = /^Invalid input: expected (.+), received undefined$/

function describeIssue({ path, message }: Issue): string {
  const field = path.length > 0 ? path.map(String).join('.') : 'arguments'
  const missing = MISSING_FIELD.exec(message)
  return `${field}: ${missing ? `required, expected ${missing[1]}` : message}`
}

/**
 * The -32602 error for tool arguments that fail their schema (MDT-258 contract:
 * `error.data = { code: 'VALIDATION_ERROR', issues }`). Many MCP clients show an
 * agent only `error.message`, so the message also names each failing field and
 * the schema's reason (MDT-300 AC-15). Schema messages describe the expected
 * value, never the received input.
 */
export function invalidToolArguments(issues: readonly Issue[]): ToolError {
  const listed = issues.slice(0, MESSAGE_ISSUE_LIMIT).map(describeIssue)
  const more = issues.length > MESSAGE_ISSUE_LIMIT ? ` (+${issues.length - MESSAGE_ISSUE_LIMIT} more)` : ''
  const summary = listed.length > 0 ? `: ${listed.join('; ')}${more}` : ''
  return ToolError.protocol(`Invalid tool arguments${summary}`, JsonRpcErrorCode.InvalidParams, {
    code: 'VALIDATION_ERROR',
    issues: issues.map(({ code, path, message }) => ({ code, path, message })),
  })
}
