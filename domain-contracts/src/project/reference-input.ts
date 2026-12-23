import { z } from 'zod'

export const ProjectReferenceInputSchema = z.string()
  .refine(value => value === '' || /^[A-Z0-9]{2,5}$/.test(value.trim().toUpperCase()), 'Invalid project reference: expected a project code of 2-5 letters or digits, e.g. MDT')
