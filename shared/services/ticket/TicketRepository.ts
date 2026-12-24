import type { Project } from '../../models/Project.js'
import type { Ticket, TicketData } from '../../models/Ticket.js'
import type { FrontmatterFields } from './frontmatterCodec.js'
import type { TicketIdentityInventory } from './TicketIdentityService.js'
import type { ResolvedTicketLocation } from './types.js'

export interface TicketRepository {
  inventory: (project: Project) => Promise<TicketIdentityInventory>
  readIdentified: (inventory: TicketIdentityInventory, key: string, location: ResolvedTicketLocation) => Promise<Ticket | null>
  readContent: (filePath: string) => Promise<string>
  /** Parse ticket file content read with readContent; null when it has no frontmatter block. */
  parseContent: (content: string, filePath: string) => Promise<Ticket | null>
  /** With `expected`, fails with TicketWriteConflictError when the file no longer holds that content. */
  writeContent: (filePath: string, content: string, expected?: string) => Promise<void>
  /** Delete the located ticket's file; TicketWriteConflictError when another ticket now holds the path. */
  remove: (ticket: Ticket) => Promise<void>
  scan: (directory: string, root: string) => Promise<Ticket[]>
  updateFrontmatter: (content: string, fields: FrontmatterFields) => string
  slug: (title: string) => string
  create: (ticket: Ticket, data: TicketData, exclusive: boolean, onBodySource?: (source: 'generated' | 'supplied') => void) => Promise<Ticket>
  rename: (ticket: Ticket, key: string, title: string, slug?: string) => Promise<void>
  /** Finish a rename of `key` in `directory` that stopped after publishing the new name; false when the files are not that state. */
  completeInterruptedRename: (directory: string, key: string, title: string, slug?: string) => Promise<boolean>
}
