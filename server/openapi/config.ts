/**
 * OpenAPI Configuration - swagger-jsdoc setup for Markdown Ticket API
 * Generates OpenAPI 3.0.0 specification by scanning route JSDoc comments.
 */

import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import swaggerJsdoc from 'swagger-jsdoc'
import { crPatchProperties, parameters, schemas } from './schemas.js'

// ES module __dirname equivalent
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Route sources scanned for `@openapi` JSDoc, in a stable code-unit order.
 * swagger-jsdoc keeps file order, and its glob returns files in filesystem
 * order, so a sorted explicit list keeps `openapi.yaml` byte-reproducible.
 */
function listRouteSources(dir: string): string[] {
  const files: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name)
    if (entry.isDirectory())
      files.push(...listRouteSources(entryPath))
    else if (/\.[jt]s$/.test(entry.name) && !entry.name.endsWith('.d.ts'))
      files.push(entryPath)
  }

  return files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/**
 * Swagger-jsdoc configuration options.
 */
const swaggerOptions: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Markdown Ticket API',
      version: '1.0.0',
      description: `
REST API for Markdown Ticket - an AI-powered Kanban board where tickets are markdown files.

## Key Features
- **Multi-project support**: Manage CRs across multiple projects
- **File-based storage**: All CRs stored as markdown files with YAML frontmatter
- **Real-time updates**: SSE endpoint for live change notifications
- **Git integration**: Version control for all ticket changes

## Authentication
Protected backend API routes require an admin token when API authentication is enabled.
Send either \`Authorization: Bearer <token>\` or \`X-API-Key: <token>\`.
\`GET /api/status\` and \`GET /api/health\` are public health/status endpoints.

## Error Handling
All endpoints return consistent error responses with \`error\` and \`message\` fields.
      `.trim(),
      contact: {
        name: 'Markdown Ticket',
        url: 'https://github.com/example/markdown-ticket',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001',
        description: 'Development server',
      },
    ],
    tags: [
      { name: 'Projects', description: 'Project management operations' },
      { name: 'CRs', description: 'Change Request (ticket) operations' },
      { name: 'Documents', description: 'Document discovery and management' },
      { name: 'Events', description: 'Server-Sent Events for real-time updates' },
      { name: 'DevTools', description: 'Development tools and logging endpoints' },
    ],
    components: {
      schemas,
      parameters,
      responses: {
        BadRequest: {
          description: 'Invalid request parameters',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error400' } } },
        },
        NotFound: {
          description: 'Resource not found',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error404' } } },
        },
        ServerError: {
          description: 'Internal server error',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Error500' } } },
        },
        DevModeInactive: {
          description: 'DEV mode not active',
          content: { 'application/json': { schema: {
            type: 'object',
            properties: {
              error: { type: 'string', example: 'DEV mode not active' },
              message: { type: 'string', example: 'DEV mode logging is not currently active' },
            },
          } } },
        },
        RateLimitExceeded: {
          description: 'Rate limit exceeded',
          content: { 'application/json': { schema: {
            type: 'object',
            properties: {
              error: { type: 'string', example: 'Rate limit exceeded' },
              message: { type: 'string', example: 'DEV mode logging rate limit of 300 logs per minute exceeded' },
            },
          } } },
        },
        CRCreated: {
          description: 'CR created successfully',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CR' } } },
        },
        CRUpdated: {
          description: 'CR updated successfully',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CR' } } },
        },
        ProjectCreated: {
          description: 'Project created successfully',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Project' } } },
        },
        ProjectUpdated: {
          description: 'Project updated successfully',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Project' } } },
        },
        // Ticket write outcomes (MDT-300); routes reference these by $ref.
        TicketWriteConflict: {
          description: 'Nothing was changed: the ticket key resolves to more than one file (code ticket_key_ambiguous, with their relative paths), or the ticket file changed, moved or was replaced by a different ticket while the change was being written, or another process holds its lock (for a create, the create lock of the tickets directory); the message names a held lock file (code ticket_write_conflict)',
          content: { 'application/json': { schema: {
            type: 'object',
            required: ['error', 'code', 'message'],
            properties: {
              error: { type: 'string', example: 'Conflict' },
              code: { type: 'string', enum: ['ticket_key_ambiguous', 'ticket_write_conflict'] },
              message: {
                type: 'string',
                example: 'Another process is writing this ticket (lock file MDT-001-sample.md.0123456789ab-1-12345-abcdef01.lock); nothing was changed. Retry later.',
              },
              paths: {
                type: 'array',
                description: 'Relative paths of the files that claim the key (ticket_key_ambiguous only). When the repository has linked worktrees each path starts with its checkout: main/ for the main checkout, worktrees/<name>/ for a linked worktree',
                items: { type: 'string' },
              },
            },
          } } },
        },
        TicketWriteRejected: {
          description: 'The ticket file cannot be rewritten without losing or changing data (frontmatter that must be fixed by hand, or a file that is not valid UTF-8); nothing was changed (code ticket_write_rejected)',
          content: { 'application/json': { schema: {
            type: 'object',
            required: ['error', 'code', 'message'],
            properties: {
              error: { type: 'string', example: 'Unprocessable Entity' },
              code: { type: 'string', enum: ['ticket_write_rejected'] },
              message: {
                type: 'string',
                example: 'Ticket MDT-001 was not changed: Frontmatter must be fixed by hand before it can be changed: repeated key \'component\'',
              },
            },
          } } },
        },
      },
      requestBodies: {
        CRCreate: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CRInput' } } },
        },
        CRPatch: {
          required: true,
          content: { 'application/json': { schema: {
            type: 'object',
            properties: {
              status: { $ref: '#/components/schemas/CRStatus' },
              ...crPatchProperties,
            },
          } } },
        },
        CRUpdate: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CRPatchInput' } } },
        },
        ProjectCreate: {
          required: true,
          content: { 'application/json': { schema: {
            type: 'object',
            required: ['name', 'code', 'path'],
            properties: {
              name: { type: 'string', example: 'My Project' },
              code: { type: 'string', example: 'PRJ' },
              path: { type: 'string', example: '/path/to/project' },
              crPath: { type: 'string', example: 'docs/CRs' },
            },
          } } },
        },
        ProjectUpdate: {
          required: true,
          content: { 'application/json': { schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              crPath: { type: 'string' },
              documentPaths: { type: 'array', items: { type: 'string' } },
              excludeFolders: { type: 'array', items: { type: 'string' } },
            },
          } } },
        },
      },
    },
  },
  apis: listRouteSources(path.join(__dirname, '../modules')),
}

/**
 * Generated OpenAPI specification
 * Use this with swagger-ui-express or other OpenAPI tools.
 */
export const swaggerSpec = swaggerJsdoc(swaggerOptions)
