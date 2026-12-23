import type { z } from 'zod'
import { invalidToolArguments } from './invalidArguments.js'

/** The registry is the single parse point, before project resolution. */
export function defineTool<S extends z.ZodType>(schema: S, run: (args: z.output<S>) => Promise<string>) {
  return {
    schema,
    async invoke(raw: unknown): Promise<string> {
      const result = schema.safeParse(raw)
      if (!result.success)
        throw invalidToolArguments(result.error.issues)
      return run(result.data)
    },
  }
}
