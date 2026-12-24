/* eslint-disable ts/no-unsafe-type-assertion -- MDT-258 baseline: pre-existing casts, strip as they are rewritten */
/**
 * OpenAPI 3.0 Schema Definitions - Single source of truth for all API schemas
 * Route JSDoc annotations should use $ref: '#/components/schemas/{Name}'.
 */

import type { ZodType } from 'zod'
import {
  CR_CODE_PATTERN,
  CRPrioritySchema,
  CRStatusSchema,
  CRTypeSchema,
  LocalProjectConfigSchema,
  ProjectSchema,
  SubDocumentSchema,
  TicketSchema,
} from '@mdt/domain-contracts'

import { RestCreateTicketInputSchema, RestPatchTicketInputSchema } from '../http/ticketSchemas.js'

/**
 * CR code pattern for OpenAPI schemas (string format)
 * Converted from domain-contracts CR_CODE_PATTERN regex
 */
const CR_CODE_PATTERN_STRING = CR_CODE_PATTERN.source

type OpenApiSchema = Record<string, unknown>
type OpenApiObjectSchema = OpenApiSchema & {
  type: 'object'
  properties: Record<string, OpenApiSchema>
  required?: string[]
}

interface ZodLikeSchema {
  _def: {
    typeName?: string
    innerType?: ZodLikeSchema
    schema?: ZodLikeSchema
    getter?: () => ZodLikeSchema
    type?: ZodLikeSchema | string
    element?: ZodLikeSchema
    valueType?: ZodLikeSchema
    entries?: Record<string, string>
    shape?:
      | (() => Record<string, ZodLikeSchema>)
      | Record<string, ZodLikeSchema>
    options?: ZodLikeSchema[]
    values?: readonly unknown[]
    checks?: Array<Record<string, unknown>>
    value?: unknown
  }
  isOptional?: () => boolean
}

const schemaRefs = new Map<ZodLikeSchema, string>([
  [CRStatusSchema as unknown as ZodLikeSchema, '#/components/schemas/CRStatus'],
  [CRTypeSchema as unknown as ZodLikeSchema, '#/components/schemas/CRType'],
  [
    CRPrioritySchema as unknown as ZodLikeSchema,
    '#/components/schemas/CRPriority',
  ],
  [
    SubDocumentSchema as unknown as ZodLikeSchema,
    '#/components/schemas/SubDocument',
  ],
])

// The adapter predates Zod v4. Recognize its tagged definitions so the
// REST variants retain optional fields and string/array relationships in docs.
function schemaType(schema: ZodLikeSchema): string | undefined {
  const type = schema._def.type
  return schema._def.typeName ?? (typeof type === 'string' ? `Zod${type[0].toUpperCase()}${type.slice(1)}` : undefined)
}

function unwrapZodSchema(schema: ZodLikeSchema): {
  schema: ZodLikeSchema
  nullable: boolean
  optional: boolean
} {
  let current = schema
  let nullable = false
  let optional = false

  while (true) {
    switch (schemaType(current)) {
      case 'ZodOptional':
        optional = true
        current = current._def.innerType!
        continue
      case 'ZodNullable':
        nullable = true
        current = current._def.innerType!
        continue
      case 'ZodPrefault':
      case 'ZodDefault':
      case 'ZodCatch':
        optional = true
        current = current._def.innerType!
        continue
      case 'ZodEffects':
        current = current._def.schema!
        continue
      case 'ZodBranded':
      case 'ZodReadonly':
        current = current._def.innerType!
        continue
      default:
        return { schema: current, nullable, optional }
    }
  }
}

function getObjectShape(schema: ZodLikeSchema): Record<string, ZodLikeSchema> {
  const { shape } = schema._def
  if (!shape) {
    return {}
  }

  return typeof shape === 'function' ? shape() : shape
}

function applyOpenApiDocs(
  schema: OpenApiSchema,
  docs?: OpenApiSchema,
): OpenApiSchema {
  if (!docs) {
    return schema
  }

  if ('$ref' in docs) {
    return docs
  }

  return { ...schema, ...docs }
}

// Zod v4 keeps each check's definition under `check._zod.def`. A format
// schema (`z.email()`, `z.int()`) carries the same definition on its own
// `_def`, so the schema itself counts as its first check.
interface ZodCheckDef {
  check?: string
  format?: string
  pattern?: unknown
  minimum?: unknown
  maximum?: unknown
  length?: unknown
  value?: unknown
  inclusive?: boolean
  fn?: unknown
}

function checkDefs(schema: ZodLikeSchema): ZodCheckDef[] {
  const checks = Array.isArray(schema._def.checks) ? schema._def.checks : []
  const defs = checks
    .map(check => (check as { _zod?: { def?: ZodCheckDef } })._zod?.def)
    .filter((def): def is ZodCheckDef => def !== undefined)
  const own = schema._def as ZodCheckDef

  return own.check ? [own, ...defs] : defs
}

const STRING_FORMATS: Record<string, string> = {
  email: 'email',
  url: 'uri',
  uuid: 'uuid',
  datetime: 'date-time',
  date: 'date',
}

function stringSchemaFromChecks(schema: ZodLikeSchema): OpenApiSchema {
  const result: OpenApiSchema = { type: 'string' }

  for (const def of checkDefs(schema)) {
    switch (def.check) {
      case 'string_format':
        if (def.format === 'regex') {
          if (def.pattern instanceof RegExp)
            result.pattern = def.pattern.source
        }
        else if (def.format && STRING_FORMATS[def.format]) {
          result.format = STRING_FORMATS[def.format]
        }
        break
      case 'min_length':
        if (typeof def.minimum === 'number')
          result.minLength = def.minimum
        break
      case 'max_length':
        if (typeof def.maximum === 'number')
          result.maxLength = def.maximum
        break
      case 'length_equals':
        if (typeof def.length === 'number') {
          result.minLength = def.length
          result.maxLength = def.length
        }
        break
    }
  }

  return result
}

const INTEGER_FORMATS = new Set(['safeint', 'int32', 'uint32'])

function numberSchemaFromChecks(schema: ZodLikeSchema): OpenApiSchema {
  const result: OpenApiSchema = { type: 'number' }

  for (const def of checkDefs(schema)) {
    switch (def.check) {
      case 'number_format':
        if (def.format && INTEGER_FORMATS.has(def.format))
          result.type = 'integer'
        break
      case 'custom':
        // `.refine(Number.isInteger)` is how StartNumberSchema states integrality.
        if (def.fn === Number.isInteger)
          result.type = 'integer'
        break
      case 'greater_than':
        if (typeof def.value === 'number') {
          result.minimum = def.value
          if (def.inclusive === false)
            result.exclusiveMinimum = true
        }
        break
      case 'less_than':
        if (typeof def.value === 'number') {
          result.maximum = def.value
          if (def.inclusive === false)
            result.exclusiveMaximum = true
        }
        break
    }
  }

  return result
}

function zodSchemaToOpenApi(
  schema: ZodLikeSchema,
  options: { ignoreRef?: boolean } = {},
): OpenApiSchema {
  const unwrapped = unwrapZodSchema(schema)
  const ref = options.ignoreRef
    ? undefined
    : (schemaRefs.get(schema) ?? schemaRefs.get(unwrapped.schema))
  if (ref) {
    return { $ref: ref }
  }

  let result: OpenApiSchema

  switch (schemaType(unwrapped.schema)) {
    case 'ZodString':
      result = stringSchemaFromChecks(unwrapped.schema)
      break
    case 'ZodDate':
      result = { type: 'string', format: 'date-time' }
      break
    case 'ZodBoolean':
      result = { type: 'boolean' }
      break
    case 'ZodNumber':
      result = numberSchemaFromChecks(unwrapped.schema)
      break
    case 'ZodArray':
      result = {
        type: 'array',
        items: zodSchemaToOpenApi(unwrapped.schema._def.element ?? unwrapped.schema._def.type as ZodLikeSchema),
      }
      break
    case 'ZodRecord': {
      const valueType = unwrapped.schema._def.valueType
      const values = valueType ? zodSchemaToOpenApi(valueType) : {}
      result = {
        type: 'object',
        additionalProperties: Object.keys(values).length > 0 ? values : true,
      }
      break
    }
    case 'ZodEnum':
      result = {
        type: 'string',
        enum: Array.isArray(unwrapped.schema._def.values)
          ? [...unwrapped.schema._def.values]
          : Object.values(unwrapped.schema._def.entries ?? {}),
      }
      break
    case 'ZodLiteral': {
      const value = unwrapped.schema._def.value ?? unwrapped.schema._def.values?.[0]
      result = {
        type: typeof value,
        enum: [value],
      }
      break
    }
    case 'ZodUnion':
      result = {
        oneOf: (unwrapped.schema._def.options ?? []).map(option =>
          zodSchemaToOpenApi(option),
        ),
      }
      break
    case 'ZodLazy': {
      const lazyTarget = unwrapped.schema._def.getter!()
      const lazyRef = schemaRefs.get(lazyTarget)
      result = lazyRef ? { $ref: lazyRef } : zodSchemaToOpenApi(lazyTarget)
      break
    }
    case 'ZodObject':
      result = zodObjectToOpenApi(unwrapped.schema)
      break
    default:
      result = {}
      break
  }

  if (unwrapped.nullable && !('$ref' in result)) {
    return { ...result, nullable: true }
  }

  return result
}

/** Public entry for one Zod schema; used by the adapter's unit tests. */
export function zodToOpenApiSchema(schema: ZodType): OpenApiSchema {
  return zodSchemaToOpenApi(schema as unknown as ZodLikeSchema)
}

function resolveObjectSchema(schema: ZodLikeSchema): ZodLikeSchema {
  let current = unwrapZodSchema(schema).schema

  while (schemaType(current) === 'ZodLazy') {
    current = current._def.getter!()
  }

  return current
}

function zodObjectToOpenApi(
  schema: ZodLikeSchema,
  propertyDocs: Record<string, OpenApiSchema> = {},
): OpenApiObjectSchema {
  const objectSchema = resolveObjectSchema(schema)
  const shape = getObjectShape(objectSchema)
  const properties: Record<string, OpenApiSchema> = {}
  const required: string[] = []

  for (const [key, value] of Object.entries(shape)) {
    properties[key] = applyOpenApiDocs(
      zodSchemaToOpenApi(value),
      propertyDocs[key],
    )
    const isOptional = value.isOptional?.() ?? unwrapZodSchema(value).optional
    if (!isOptional) {
      required.push(key)
    }
  }

  return {
    type: 'object',
    properties,
    ...(required.length > 0 ? { required } : {}),
  }
}

const ticketPropertyDocs: Record<string, OpenApiSchema> = {
  code: {
    description: 'Unique CR identifier',
    example: 'MDT-001',
    pattern: CR_CODE_PATTERN_STRING,
  },
  title: { description: 'CR title', example: 'Implement user authentication' },
  status: { $ref: '#/components/schemas/CRStatus' },
  type: { $ref: '#/components/schemas/CRType' },
  priority: { $ref: '#/components/schemas/CRPriority' },
  content: { description: 'Full markdown content of the CR' },
  filePath: { description: 'Absolute path to the CR markdown file' },
  dateCreated: { description: 'File creation date' },
  lastModified: { description: 'File last modified date' },
  phaseEpic: {
    description: 'Phase or epic this CR belongs to',
    example: 'Phase 1',
  },
  description: { description: 'Short CR description' },
  rationale: { description: 'Rationale for the CR' },
  dependsOn: {
    description: 'CR codes this depends on',
    example: ['MDT-001', 'MDT-002'],
  },
  blocks: { description: 'CR codes blocked by this', example: ['MDT-010'] },
  assignee: {
    description: 'Person assigned to implement this CR',
    example: 'john.doe@example.com',
  },
  relatedTickets: { description: 'Related CR codes', example: ['MDT-003'] },
  impactAreas: {
    description: 'System areas impacted',
    example: ['backend', 'api'],
  },
  implementationDate: {
    description: 'Date implementation completed (ISO 8601)',
    format: 'date',
    example: '2025-09-20',
  },
  implementationNotes: { description: 'Notes about the implementation' },
  inWorktree: { description: 'Whether this CR is being read from a worktree' },
  worktreePath: {
    description: 'Resolved worktree path when the CR is in a worktree',
  },
  subdocuments: { description: 'Ticket-owned sub-documents' },
}

const ticketInputPropertyDocs: Record<string, OpenApiSchema> = {
  title: { description: 'CR title', example: 'Implement user authentication' },
  type: { $ref: '#/components/schemas/CRType' },
  priority: { $ref: '#/components/schemas/CRPriority' },
  content: {
    description: 'Full markdown content (template auto-generated if omitted)',
  },
  phaseEpic: {
    description: 'Phase or epic this CR belongs to',
    example: 'Phase 1',
  },
  description: { description: 'Short CR description' },
  rationale: { description: 'Rationale for the CR' },
  dependsOn: { description: 'CR dependencies' },
  blocks: { description: 'CRs blocked by this ticket' },
  assignee: {
    description: 'Person assigned to implement this CR',
    example: 'john.doe@example.com',
  },
  relatedTickets: { description: 'Related CR codes' },
  impactAreas: {
    description: 'System areas impacted',
    example: ['backend', 'api'],
  },
}

const ticketUpdatePropertyDocs: Record<string, OpenApiSchema> = {
  status: { $ref: '#/components/schemas/CRStatus' },
  priority: { type: 'string', description: 'Priority value' },
  phaseEpic: {
    description: 'Phase or epic this CR belongs to',
    example: 'Phase 1',
  },
  relatedTickets: { description: 'Related CR codes' },
  dependsOn: { description: 'CR dependencies' },
  blocks: { description: 'CRs blocked by this ticket' },
  assignee: {
    description: 'Person assigned to implement this CR',
    example: 'john.doe@example.com',
  },
  implementationDate: {
    description: 'Date implementation completed (ISO 8601)',
    format: 'date',
    example: '2025-09-20',
  },
  implementationNotes: { description: 'Notes about the implementation' },
}

const subDocumentPropertyDocs: Record<string, OpenApiSchema> = {
  name: {
    description: 'Sub-document identifier (name without extension)',
    example: 'requirements',
  },
  kind: { description: 'Entry kind' },
  children: { description: 'Nested entries (populated for folders)' },
  isVirtual: {
    description:
      'Whether the folder is virtual and derived from namespaced files',
  },
  filePath: { description: 'Relative path to the represented markdown file' },
  docKind: {
    description: 'File classification; absent on folders and unclassified files',
  },
}

const projectPropertyDocs: Record<string, OpenApiSchema> = {
  id: { description: 'Project identifier', example: 'markdown-ticket' },
  project: { description: 'Normalized runtime project fields' },
  metadata: { description: 'Project registry metadata' },
  tickets: { description: 'Ticket-related project settings' },
  document: { description: 'Project-level document discovery settings' },
  autoDiscovered: {
    description: 'Whether the project was found by auto-discovery',
    example: false,
  },
  configPath: {
    description: 'Path to the local project config file, if available',
  },
  registryFile: {
    description: 'Path to the global registry file, if registered',
  },
}

const localProjectConfigPropertyDocs: Record<string, OpenApiSchema> = {
  project: {
    description: 'Local project configuration stored in `.mdt-config.toml`',
  },
  worktree: { description: 'Optional worktree settings for the project' },
  trackers: { description: 'External issue tracker instances keyed by instance name' },
}

const ticketSchema = zodObjectToOpenApi(
  TicketSchema as unknown as ZodLikeSchema,
  ticketPropertyDocs,
)
const ticketInputSchema = zodObjectToOpenApi(
  RestCreateTicketInputSchema as unknown as ZodLikeSchema,
  ticketInputPropertyDocs,
)
const ticketUpdateSchema = zodObjectToOpenApi(
  RestPatchTicketInputSchema as unknown as ZodLikeSchema,
  ticketUpdatePropertyDocs,
)
const subDocumentSchema = zodObjectToOpenApi(
  SubDocumentSchema as unknown as ZodLikeSchema,
  subDocumentPropertyDocs,
)
const projectSchema = zodObjectToOpenApi(
  ProjectSchema as unknown as ZodLikeSchema,
  projectPropertyDocs,
)
const localProjectConfigSchema = zodObjectToOpenApi(
  LocalProjectConfigSchema as unknown as ZodLikeSchema,
  localProjectConfigPropertyDocs,
)

export const crPatchProperties = ticketUpdateSchema.properties

export const schemas = {
  CRStatus: {
    ...zodSchemaToOpenApi(CRStatusSchema as unknown as ZodLikeSchema, {
      ignoreRef: true,
    }),
    description: 'Change Request status',
    example: 'Proposed',
  },
  CRType: {
    ...zodSchemaToOpenApi(CRTypeSchema as unknown as ZodLikeSchema, {
      ignoreRef: true,
    }),
    description: 'Change Request type',
    example: 'Feature Enhancement',
  },
  CRPriority: {
    ...zodSchemaToOpenApi(CRPrioritySchema as unknown as ZodLikeSchema, {
      ignoreRef: true,
    }),
    description: 'Change Request priority level',
    example: 'Medium',
  },

  CR: ticketSchema,

  CRInput: ticketInputSchema,

  CRPatchInput: ticketUpdateSchema,

  Project: projectSchema,

  Document: {
    type: 'object',
    required: ['path', 'name'],
    properties: {
      path: {
        type: 'string',
        description: 'Relative path from project root',
        example: 'docs/architecture.md',
      },
      name: {
        type: 'string',
        description: 'Document filename',
        example: 'architecture.md',
      },
      kind: {
        type: 'string',
        enum: ['markdown', 'html'],
        description:
          'Server-derived document kind. Absent on folders and unclassified files; the client maps undefined to the unsupported state at the viewer boundary.',
      },
      content: {
        type: 'string',
        description: 'Document content (when requested)',
      },
    },
  },

  // MDT-221 — response shape for POST /api/documents/preview-token
  PreviewTokenResponse: {
    type: 'object',
    required: ['token', 'expiresAt'],
    properties: {
      token: {
        type: 'string',
        description:
          'Signed, directory-scoped preview token to embed in the iframe src path',
      },
      expiresAt: {
        type: 'string',
        format: 'date-time',
        description: 'ISO8601 expiry (<=5 minutes from mint)',
      },
    },
  },

  SubDocument: subDocumentSchema,

  SubDocumentDetail: {
    type: 'object',
    required: ['code', 'content', 'dateCreated', 'lastModified'],
    properties: {
      code: {
        type: 'string',
        description: 'Sub-document identifier (name without extension)',
        example: 'requirements',
      },
      content: { type: 'string', description: 'Markdown content' },
      dateCreated: {
        type: 'string',
        format: 'date-time',
        nullable: true,
        description: 'File creation date',
      },
      lastModified: {
        type: 'string',
        format: 'date-time',
        nullable: true,
        description: 'File last modified date',
      },
    },
  },

  Error400: {
    type: 'object',
    required: ['error', 'message'],
    properties: {
      error: { type: 'string', example: 'Bad Request' },
      message: { type: 'string', example: 'Invalid request parameters' },
      details: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  },

  Error404: {
    type: 'object',
    required: ['error', 'message'],
    properties: {
      error: { type: 'string', example: 'Not Found' },
      message: { type: 'string', example: 'Resource not found' },
    },
  },

  Error500: {
    type: 'object',
    required: ['error', 'message'],
    properties: {
      error: { type: 'string', example: 'Internal Server Error' },
      message: { type: 'string', example: 'An unexpected error occurred' },
    },
  },

  Error: {
    type: 'object',
    required: ['error', 'message'],
    properties: {
      error: { type: 'string', example: 'Error' },
      message: { type: 'string', example: 'An error occurred' },
    },
  },

  ProjectConfig: {
    type: 'object',
    description: 'Project plus local configuration from `.mdt-config.toml`',
    required: ['project', 'config'],
    properties: {
      project: applyOpenApiDocs(projectSchema, {
        description: 'Normalized runtime project',
      }),
      config: applyOpenApiDocs(localProjectConfigSchema, {
        description: 'Project-local configuration file',
      }),
    },
  },

  // DevTools schemas
  LogEntry: {
    type: 'object',
    properties: {
      timestamp: { type: 'integer', example: 1701234567890 },
      level: {
        type: 'string',
        enum: ['info', 'warn', 'error'],
        example: 'info',
      },
      message: { type: 'string', example: 'Server started on port 3001' },
    },
  },

  FrontendLogEntry: {
    type: 'object',
    properties: {
      timestamp: { type: 'integer', example: 1701234567890 },
      level: { type: 'string', example: 'info' },
      message: { type: 'string', example: 'Component mounted' },
      source: { type: 'string', example: 'console' },
      type: { type: 'string', example: 'log' },
      url: { type: 'string', example: 'http://localhost:5173/board' },
      line: { type: 'integer', example: 42 },
      column: { type: 'integer', example: 15 },
    },
  },

  FrontendSessionStatus: {
    type: 'object',
    properties: {
      active: { type: 'boolean', example: true },
      sessionStart: { type: 'integer', nullable: true, example: 1701234567890 },
      timeRemaining: { type: 'integer', nullable: true, example: 1800000 },
    },
  },

  FrontendLogsResponse: {
    type: 'object',
    properties: {
      logs: {
        type: 'array',
        items: { $ref: '#/components/schemas/FrontendLogEntry' },
      },
      total: { type: 'integer', example: 150 },
    },
  },

  DevModeStatus: {
    type: 'object',
    properties: {
      active: { type: 'boolean', example: true },
      sessionStart: { type: 'integer', nullable: true, example: 1701234567890 },
      timeRemaining: { type: 'integer', nullable: true, example: 3600000 },
      rateLimit: {
        type: 'object',
        properties: {
          limit: { type: 'integer', example: 300 },
          current: { type: 'integer', example: 42 },
          resetTime: { type: 'integer', example: 1701234627890 },
        },
      },
    },
  },

  DevModeLogResponse: {
    type: 'object',
    properties: {
      received: { type: 'integer', example: 5 },
      rateLimit: {
        type: 'object',
        properties: {
          remaining: { type: 'integer', example: 258 },
          resetTime: { type: 'integer', example: 1701234627890 },
        },
      },
    },
  },

  DevModeLogsResponse: {
    type: 'object',
    properties: {
      logs: {
        type: 'array',
        items: { $ref: '#/components/schemas/FrontendLogEntry' },
      },
      total: { type: 'integer', example: 150 },
      devMode: { type: 'boolean', example: true },
      timeRemaining: { type: 'integer', nullable: true, example: 3600000 },
    },
  },
}

// Common Parameters for reuse in route definitions
export const parameters = {
  projectId: {
    name: 'projectId',
    in: 'path',
    required: true,
    schema: { type: 'string' },
    description: 'Project identifier',
    example: 'mdt',
  },
  crId: {
    name: 'crId',
    in: 'path',
    required: true,
    schema: { type: 'string', pattern: CR_CODE_PATTERN_STRING },
    description: 'CR identifier',
    example: 'MDT-001',
  },
  projectCode: {
    name: 'code',
    in: 'path',
    required: true,
    schema: { type: 'string', pattern: '^[A-Z]+$' },
    description: 'Project code',
    example: 'MDT',
  },
}

// Export enums for TypeScript usage
