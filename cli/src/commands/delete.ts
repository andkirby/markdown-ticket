/**
 * CLI Ticket Delete Command (MDT-143)
 *
 * Deletes a ticket file with interactive confirmation on TTY.
 * Uses --force or non-TTY stdin to skip confirmation.
 * Cleans up empty CR directories after file removal.
 */

import type { Project } from '@mdt/shared/models/Project.js'
import type { StructuredOutputOptions } from '../output/structured.js'
import { readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import readline from 'node:readline'
import { TICKET_KEY_INPUT_PATTERN } from '@mdt/domain-contracts'
import { ProjectService } from '@mdt/shared/services/ProjectService.js'
import { TicketService } from '@mdt/shared/services/TicketService.js'
import { KeyNormalizationError, normalizeKey } from '@mdt/shared/utils/keyNormalizer.js'
import { formatTicketDelete, formatTicketDeleteCancelled, formatTicketDeletePrompt } from '../output/formatter.js'
import { CliCommandError, getOutputFormat, pathObject, writeStructuredSuccess } from '../output/structured.js'

/**
 * Resolve current project context
 */
async function resolveCurrentProject(): Promise<Project> {
  const projectService = new ProjectService(true)
  const result = await projectService.resolveCurrentProject()

  if (!result.data) {
    throw new Error('No project context found. Run from a project directory.')
  }

  return result.data
}

/**
 * The ticket key in stored form: numeric shorthand ("2") gets the current
 * project's code. A key that cannot be normalized is passed on unchanged, so
 * it still ends in the usual not-found error.
 */
function ticketKeyInProject(key: string, projectCode: string): string {
  try {
    return normalizeKey(key, projectCode)
  }
  catch (error) {
    if (error instanceof KeyNormalizationError)
      return key
    throw error
  }
}

/**
 * Prompt user for confirmation on TTY
 *
 * @returns true if user confirmed, false otherwise
 */
function confirmDelete(key: string, title: string): Promise<boolean> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    })

    rl.question(formatTicketDeletePrompt(key, title), (answer) => {
      rl.close()
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes')
    })
  })
}

/**
 * Clean up empty CR directory if the ticket file was the last entry
 *
 * @param filePath - The deleted ticket file path
 */
async function cleanupEmptyCRDir(filePath: string): Promise<void> {
  const dir = path.dirname(filePath)
  // Check if the directory name matches a CR key pattern (e.g., MDT-007)
  const dirName = path.basename(dir)
  if (!TICKET_KEY_INPUT_PATTERN.test(dirName)) {
    return
  }

  try {
    const entries = await readdir(dir)
    if (entries.length === 0) {
      await rm(dir, { recursive: true })
    }
  }
  catch {
    // Directory may not exist or may not be readable — ignore
  }
}

/**
 * Ticket delete action handler
 *
 * @param key - Ticket key to delete
 * @param options - Commander options
 * @param options.force - Skip confirmation prompt
 */
export async function ticketDeleteAction(
  key: string,
  options: { force?: boolean } & StructuredOutputOptions,
): Promise<void> {
  const project = await resolveCurrentProject()
  const ticketService = new TicketService(true)
  // The resolved project is used as is; in a linked worktree that is the worktree itself.
  ticketService.pinResolvedProject(project)
  const ticketKey = ticketKeyInProject(key, project.project.code)

  // Resolve the ticket to get its title and path
  const ticket = await ticketService.getCR(project, ticketKey)
  if (!ticket) {
    throw new CliCommandError('TICKET_NOT_FOUND', `Ticket ${key} not found`, { ticketKey: key })
  }

  // Determine if confirmation is needed
  const needsConfirm = process.stdin.isTTY && !options.force

  if (needsConfirm) {
    const confirmed = await confirmDelete(ticketKey, ticket.title)
    if (!confirmed) {
      console.log(formatTicketDeleteCancelled())
      return
    }
  }

  // Delete via shared service
  const deleted = await ticketService.deleteCR(project, ticketKey)
  if (!deleted) {
    throw new CliCommandError('TICKET_NOT_FOUND', `Ticket ${key} not found`, { ticketKey: key })
  }

  // Clean up empty CR directory
  await cleanupEmptyCRDir(ticket.filePath)

  const projectPath = project.project.path
  const outputFormat = getOutputFormat(options)
  if (outputFormat !== 'human') {
    writeStructuredSuccess(
      outputFormat,
      'ticket.delete',
      {
        ticket: {
          key: ticket.code,
          title: ticket.title,
          paths: pathObject(ticket.filePath, projectPath),
        },
        deleted: true,
      },
      {
        projectCode: project.project.code,
        projectId: project.id,
      },
    )
    return
  }

  console.log(formatTicketDelete(ticketKey, ticket.filePath, projectPath))
}
