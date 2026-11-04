import type { BuildIdentity } from '@mdt/domain-contracts'
import type { MCPTools } from '../tools/index.js'
import { buildIdentityVersion, parseBuildIdentity, unknownBuildIdentity } from '@mdt/shared/utils/buildIdentity.js'
import { WorkGroup } from '@mdt/shared/utils/workGroup.js'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ErrorCode, ListResourcesRequestSchema, ListToolsRequestSchema, McpError, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { RateLimitManager } from '../utils/rateLimitManager.js'
import { Sanitizer } from '../utils/sanitizer.js'
import { ToolError } from '../utils/toolError.js'
import { BUILD_IDENTITY_RESOURCE, buildIdentityContents } from './buildIdentity.js'

/**
 * Start stdio transport for MCP server
 * This is the traditional transport that always runs
 */
export async function startStdioTransport(mcpTools: MCPTools, identity: BuildIdentity = unknownBuildIdentity('mcp')): Promise<{ stop: () => Promise<void> }> {
  const buildIdentity = parseBuildIdentity(identity, 'mcp')
  const work = new WorkGroup()
  const writes = work.admit()
  // Initialize rate limit manager
  const rateLimitManager = RateLimitManager.fromEnvironment()
  const server = new Server(
    {
      name: 'markdown-ticket',
      version: buildIdentityVersion(buildIdentity),
    },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  )

  // Register request handlers
  server.setRequestHandler(ListResourcesRequestSchema, async () => work.run(async () => (({ resources: [BUILD_IDENTITY_RESOURCE] }))))
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    return work.run(async () => {
      if (request.params.uri !== BUILD_IDENTITY_RESOURCE.uri)
        throw new McpError(ErrorCode.InvalidParams, 'Unknown resource URI')
      return buildIdentityContents(buildIdentity)
    })
  })
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return work.run(async () => {
      return {
        tools: mcpTools.getTools(),
      }
    })
  })

  // The common registry owns the selected tool shape; the SDK owns its envelope.
  // Keep the SDK's method/name/metadata envelope validation intact.
  const toolCallSchema = CallToolRequestSchema.extend({
    params: CallToolRequestSchema.shape.params.extend({ arguments: z.unknown().optional() }),
  }).superRefine(({ params }) => {
    // Server.setRequestHandler also checks its built-in tools/call schema.
    // Report its whole-arguments object requirement with the same issue shape
    // before that SDK check can discard issue data. Per-tool parsing is below.
    const envelope = z.record(z.string(), z.unknown()).optional().safeParse(params.arguments)
    if (!envelope.success) {
      throw new McpError(ErrorCode.InvalidParams, 'Invalid tool arguments', {
        code: 'VALIDATION_ERROR',
        issues: envelope.error.issues.map(({ code, path, message }) => ({ code, path, message })),
      })
    }
  })
  server.setRequestHandler(toolCallSchema, async (request) => {
    return work.run(async () => {
      const { name, arguments: args } = request.params

      // Check rate limit before processing tool call
      const rateLimitResult = rateLimitManager.checkRateLimit(name, 'stdio')

      if (!rateLimitResult.allowed) {
        const errorMessage = `Rate limit exceeded for tool '${name}'. Maximum ${rateLimitManager.getStats().config.maxRequests} requests per ${rateLimitManager.getStats().config.windowMs / 1000} seconds.`

        // Include retry information if available
        const fullMessage = rateLimitResult.retryAfter
          ? `${errorMessage} Retry after ${rateLimitResult.retryAfter} seconds.`
          : errorMessage

        // For stdio transport, we need to throw the McpError which the SDK will convert to a JSON-RPC error
        throw new McpError(ErrorCode.RequestTimeout, fullMessage) // -32001 is appropriate for rate limiting
      }

      try {
        const result = await mcpTools.handleToolCall(name, args === undefined ? {} : args)

        // Sanitize the result content if sanitization is enabled
        const sanitizedResult = Sanitizer.sanitize(result)

        return {
          content: [
            {
              type: 'text',
              text: sanitizedResult,
            },
          ],
        }
      }
      catch (error) {
      // Handle ToolError instances (check both instanceof and duck typing for robustness)
        const isToolError = isToolErrorLike(error)

        if (isToolError) {
          const toolError = error
          // Check if it's a protocol error (has code property indicating JSON-RPC error)
          const isProtocolError = toolError.isProtocolError?.()
            || (toolError.code !== undefined && toolError.code !== null)

          if (isProtocolError) {
          // Protocol errors should return JSON-RPC error responses
            const jsonRpcError = toolError.toJsonRpcError?.()
              || { code: toolError.code || -32000, message: toolError.message }

            // Map JSON-RPC error codes to MCP SDK ErrorCode
            let mcpErrorCode: ErrorCode
            switch (jsonRpcError.code) {
              case -32602:
                mcpErrorCode = ErrorCode.InvalidParams
                break
              case -32601:
                mcpErrorCode = ErrorCode.MethodNotFound
                break
              case -32600:
                mcpErrorCode = ErrorCode.InvalidRequest
                break
              default:
                mcpErrorCode = ErrorCode.InternalError
                break
            }
            throw new McpError(
              mcpErrorCode,
              jsonRpcError.message,
              jsonRpcError.data,
            )
          }
          else {
          // Tool execution errors should return { result: { content: [...], isError: true } }
            const toolErrorResult = toolError.toToolErrorResult?.()
              || {
                content: [{ type: 'text', text: toolError.message }],
                isError: true,
              }
            return toolErrorResult
          }
        }

        // Handle other error types for backward compatibility
        const errorMessage = error instanceof Error ? error.message : String(error)

        // Path traversal attempts and other security issues
        if (errorMessage.includes('../')
          || errorMessage.includes('..\\')
          || errorMessage.includes('path traversal')
          || errorMessage.includes('outside project')) {
          throw new McpError(ErrorCode.InternalError, errorMessage)
        }

        // Rate limiting is already handled above, so no need to check here

        // For backward compatibility, convert other errors to McpError
        throw new McpError(ErrorCode.InternalError, errorMessage)
      }
    })
  })

  // Connect to stdio transport
  const transport = new StdioServerTransport()
  const send = transport.send.bind(transport)
  transport.send = message => writes.run(() => send(message))
  await server.connect(transport)
  let stopping: Promise<void> | undefined
  return {
    stop: () => {
      stopping ??= (async () => {
        await work.stop()
        await server.close()
      })()
      return stopping
    },
  }
}

function isToolErrorLike(error: unknown): error is ToolError {
  return error instanceof ToolError
    || (error instanceof Error && 'type' in error && 'code' in error)
}
