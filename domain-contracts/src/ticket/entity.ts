import type {
  CRLevelValue,
} from '../types/schema'
import type { ExternalReference } from './external-reference'
import type { SubDocument } from './subdocument'
import { z } from 'zod'
import {
  CRLevelSchema,
  CRPrioritySchema,
  CRStatusSchema,
  CRTypeSchema,
} from '../types/schema'
import { ExternalReferenceSchema, ExternalReferencesSchema } from './external-reference'
import { CR_CODE_PATTERN } from './frontmatter'
import { SubDocumentSchema } from './subdocument'

export interface Ticket {
  code: string
  creationId?: string
  title: string
  status: string
  type: string
  priority: string
  /** Ticket hierarchy level: `ticket` (default) or `epic` (MDT-205). */
  level?: CRLevelValue
  dateCreated: Date | null
  lastModified: Date | null
  content: string
  filePath: string
  phaseEpic?: string
  description?: string
  rationale?: string
  assignee?: string
  /** Free-text subsystem/package label (e.g. 'owned-runtime', 'frontend'). Optional, not validated against a vocabulary. */
  component?: string
  refs?: string[]
  externalRefs?: ExternalReference[]
  implementationDate?: Date | null
  implementationNotes?: string
  impactAreas?: string[]
  relatedTickets: string[]
  dependsOn: string[]
  blocks: string[]
  /**
   * MDT-226/MDT-239: source discriminator for unified board items —
   * `'projected'` marks a cloud-projected read-only stub (no canonical
   * Markdown file). Absent on canonical local tickets. Normalization must
   * preserve it or projected stubs lose their identity downstream.
   */
  kind?: 'canonical' | 'projected'
  /** Unified browser-view capabilities; absent on plain file reads. */
  readOnly?: boolean
  stale?: boolean
  inWorktree?: boolean
  worktreePath?: string
  subdocuments?: SubDocument[]
}

export type TicketMetadata = Omit<Ticket, 'content'>

const NullableDateSchema = z.date().nullable()

export const TicketSchema: z.ZodType<Ticket> = z.object({
  creationId: z.string().uuid().optional(),
  code: z
    .string()
    .regex(
      CR_CODE_PATTERN,
      'CR code must be in format PREFIX-123 (e.g., MDT-101)',
    ),
  title: z
    .string()
    .min(1, 'Title is required')
    .max(200, 'Title must be 200 characters or less'),
  status: CRStatusSchema,
  type: CRTypeSchema,
  priority: CRPrioritySchema,
  level: CRLevelSchema.optional(),
  dateCreated: NullableDateSchema,
  lastModified: NullableDateSchema,
  content: z.string(),
  filePath: z.string(),
  phaseEpic: z.string().optional(),
  description: z.string().optional(),
  rationale: z.string().optional(),
  assignee: z.string().optional(),
  component: z.string().optional(),
  refs: ExternalReferencesSchema.optional(),
  externalRefs: z.array(ExternalReferenceSchema).optional(),
  implementationDate: NullableDateSchema.optional(),
  implementationNotes: z.string().optional(),
  impactAreas: z.array(z.string()).optional(),
  relatedTickets: z.array(z.string()),
  dependsOn: z.array(z.string()),
  blocks: z.array(z.string()),
  kind: z.enum(['canonical', 'projected']).optional(),
  readOnly: z.boolean().optional(),
  stale: z.boolean().optional(),
  inWorktree: z.boolean().optional(),
  worktreePath: z.string().optional(),
  subdocuments: z.array(SubDocumentSchema).optional(),
})
