export class TicketFileConflictError extends Error {
  constructor(paths: string[]) {
    super(`More than one file claims this ticket.${paths.length ? ` Files: ${paths.join(', ')}.` : ''}`)
  }
}

export function ticketFileConflict(status: number, body: { code?: unknown, paths?: unknown }) {
  if (status !== 409 || body?.code !== 'ticket_key_ambiguous')
    return null
  const paths = Array.isArray(body.paths) ? body.paths.filter((path): path is string => typeof path === 'string') : []
  return new TicketFileConflictError(paths)
}
