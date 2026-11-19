/**
 * Zod compiles object parsers with `new Function` when it may, and finds out by
 * trying. The app shell's Content-Security-Policy (frontend/vite.config.ts)
 * forbids evaluated code, so the attempt is refused and reported as a policy
 * violation on every page load. Opting out keeps zod on its interpreted path
 * and skips the attempt.
 *
 * Zod reads this setting when a schema is constructed, so `main.tsx` imports
 * this module before anything that defines one.
 */
import { z } from 'zod'

z.config({ jitless: true })
