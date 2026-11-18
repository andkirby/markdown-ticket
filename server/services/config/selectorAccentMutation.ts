import { ProjectCodeSchema, SelectorAccentSchema, SelectorStateEntrySchema } from '@mdt/domain-contracts'

/** Narrow operation envelope; canonical field schemas keep their validation. */
export const SelectorAccentMutationSchema = SelectorStateEntrySchema.pick({ accent: true }).extend({
  projectCode: ProjectCodeSchema,
  accent: SelectorAccentSchema.nullable(),
}).strict()

export type SelectorAccentMutation = ReturnType<typeof SelectorAccentMutationSchema.parse>
