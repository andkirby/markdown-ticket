/**
 * MDT-300 AC-1–AC-3: rename and create publish without replacing a file that
 * appeared after their check, an interrupted rename is completed by running it
 * again, a mutation never lands in a different ticket placed at the same path,
 * body bytes are never re-encoded, and rename edits only the body H1.
 */

import type { Project } from '../../../models/Project.js'
import type { TicketData } from '../../../models/Ticket.js'
import type { TicketRepository } from '../../../services/ticket/TicketRepository.js'
import { Buffer } from 'node:buffer'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { MarkdownService } from '../../../services/MarkdownService.js'
import { ServiceError } from '../../../services/ServiceError.js'
import { createTicketFile, TicketWriteConflictError } from '../../../services/ticket/ticketFile.js'
import { TicketService } from '../../../services/TicketService.js'

const CREATION_A = '11111111-1111-4111-8111-111111111111'
const CREATION_B = '22222222-2222-4222-8222-222222222222'
const header = (creationId = CREATION_A) => `code: MDT-001\ncreationId: ${creationId}\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n`
const ticketText = (title = 'Sample', creationId = CREATION_A) => `---\n${header(creationId)}---\n\n# ${title}\n\nBody.\n`

let tempDir: string
let ticketsDir: string
let project: Project

beforeEach(() => {
  tempDir = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-publish-identity-')))
  ticketsDir = join(tempDir, 'main/docs/CRs')
  mkdirSync(ticketsDir, { recursive: true })
  project = ({ id: 'mdt', project: { path: join(tempDir, 'main'), code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test Project', active: true } }) as unknown as Project
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  jest.restoreAllMocks()
  rmSync(tempDir, { recursive: true, force: true })
})

function writeTicket(name = 'MDT-001-sample.md', content: string | Buffer = ticketText()): string {
  const filePath = join(ticketsDir, name)
  writeFileSync(filePath, content)
  return filePath
}

function repositoryOf(service: TicketService): TicketRepository {
  return (service as unknown as { repository: TicketRepository }).repository
}

/** Another process creates `target` right before this process publishes to it. */
function createBeforePublishing(target: string, content: string): void {
  let done = false
  const competeFor = (destination: unknown) => {
    if (!done && String(destination) === target) {
      done = true
      writeFileSync(target, content)
    }
  }
  const { rename, link, open } = { rename: fsp.rename.bind(fsp), link: fsp.link.bind(fsp), open: fsp.open.bind(fsp) }
  jest.spyOn(fsp, 'rename').mockImplementation(async (from, to) => {
    competeFor(to)
    return rename(from, to)
  })
  jest.spyOn(fsp, 'link').mockImplementation(async (existing, created) => {
    competeFor(created)
    return link(existing, created)
  })
  jest.spyOn(fsp, 'open').mockImplementation(async (file, flags, mode) => {
    competeFor(file)
    return open(file, flags, mode)
  })
}

function withoutHardLinks(): void {
  jest.spyOn(fsp, 'link').mockRejectedValue(Object.assign(new Error('ENOTSUP: operation not supported'), { code: 'ENOTSUP' }))
}

describe('AC-2 publication never replaces a file that appeared after the check', () => {
  it('rename refuses a destination created after its check; both files and the source title stay as they were', async () => {
    const source = writeTicket()
    const destination = join(ticketsDir, 'MDT-001-renamed-ticket.md')
    createBeforePublishing(destination, 'another process\'s notes\n')

    await expect(new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')).rejects.toMatchObject({ code: 'EEXIST' })

    expect(readFileSync(destination, 'utf8')).toBe('another process\'s notes\n')
    expect(readFileSync(source, 'utf8')).toBe(ticketText())
    expect(readdirSync(ticketsDir).sort()).toEqual(['MDT-001-renamed-ticket.md', 'MDT-001-sample.md'])
  })

  it('create on a filesystem without hard links refuses a file created after its check', async () => {
    const filePath = join(ticketsDir, 'MDT-001-sample.md')
    createBeforePublishing(filePath, 'another process\'s ticket\n')
    withoutHardLinks()

    await expect(createTicketFile(filePath, ticketText())).rejects.toMatchObject({ code: 'EEXIST' })

    expect(readFileSync(filePath, 'utf8')).toBe('another process\'s ticket\n')
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('create on a filesystem without hard links writes the complete file', async () => {
    const filePath = join(ticketsDir, 'MDT-001-sample.md')
    withoutHardLinks()

    await createTicketFile(filePath, ticketText())

    expect(readFileSync(filePath, 'utf8')).toBe(ticketText())
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })
})

describe('AC-2 an interrupted rename is completed by running it again', () => {
  it.each([
    ['with hard links', () => {}],
    ['without hard links', withoutHardLinks],
  ])('%s: a crash after publishing the new name leaves both paths reported, and the rename completes on rerun', async (_label, setup) => {
    setup()
    const source = writeTicket()
    const realUnlink = fsp.unlink.bind(fsp)
    let crashed = false
    jest.spyOn(fsp, 'unlink').mockImplementation(async (target) => {
      if (!crashed && String(target) === source) {
        crashed = true
        throw Object.assign(new Error('EIO: simulated crash'), { code: 'EIO' })
      }
      return realUnlink(target)
    })
    const service = new TicketService(true)

    await expect(service.renameTicket(project, 'MDT-001', 'Renamed ticket')).rejects.toThrow()
    await expect(service.getCR(project, 'MDT-001')).rejects.toMatchObject({
      code: 'ticket_key_ambiguous',
      paths: ['docs/CRs/MDT-001-renamed-ticket.md', 'docs/CRs/MDT-001-sample.md'],
    })

    const renamed = await service.renameTicket(project, 'MDT-001', 'Renamed ticket')

    expect(renamed.title).toBe('Renamed ticket')
    expect(readdirSync(ticketsDir).filter(name => name.endsWith('.md'))).toEqual(['MDT-001-renamed-ticket.md'])
    expect(readFileSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'), 'utf8')).toBe(ticketText('Renamed ticket'))
  })

  it.each([
    ['an empty claim at the new name', ''],
    ['an identical copy at the new name', ticketText()],
  ])('rerunning the rename completes it over %s', async (_label, leftover) => {
    writeTicket()
    writeTicket('MDT-001-renamed-ticket.md', leftover)

    await new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')

    expect(readdirSync(ticketsDir).filter(name => name.endsWith('.md'))).toEqual(['MDT-001-renamed-ticket.md'])
    expect(readFileSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'), 'utf8')).toBe(ticketText('Renamed ticket'))
  })

  it('a different ticket at the new name is left alone and reported', async () => {
    writeTicket()
    writeTicket('MDT-001-renamed-ticket.md', ticketText('Other edit'))

    await expect(new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')).rejects.toMatchObject({ code: 'ticket_key_ambiguous' })

    expect(readFileSync(join(ticketsDir, 'MDT-001-sample.md'), 'utf8')).toBe(ticketText())
    expect(readFileSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'), 'utf8')).toBe(ticketText('Other edit'))
  })
})

describe('AC-2 a lookup during a live rename', () => {
  it('waits for the rename and finds the ticket under its new name instead of reporting the key as ambiguous', async () => {
    const original = writeTicket()
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    // Pause the rename after it published the new name, before it removes the old one.
    let reached!: () => void
    const paused = new Promise<void>((resolvePromise) => {
      reached = resolvePromise
    })
    let release!: () => void
    const gate = new Promise<void>((resolvePromise) => {
      release = resolvePromise
    })
    const unlink = fsp.unlink.bind(fsp)
    jest.spyOn(fsp, 'unlink').mockImplementation(async (target) => {
      if (String(target) === original) {
        reached()
        await gate
      }
      return unlink(target)
    })
    const renaming = service.renameTicket(project, 'MDT-001', 'Renamed ticket')
    await paused
    // The lookup sees both names; the rename may finish once it has.
    const inventory = repository.inventory.bind(repository)
    jest.spyOn(repository, 'inventory').mockImplementationOnce(async (...args: Parameters<TicketRepository['inventory']>) => {
      const result = await inventory(...args)
      release()
      return result
    })

    const found = await service.getCR(project, 'MDT-001')
    await renaming

    expect(found?.filePath).toBe(join(ticketsDir, 'MDT-001-renamed-ticket.md'))
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-renamed-ticket.md'])
  })

  it('a lookup whose file is moved by a rename before it is read finds the ticket under its new name', async () => {
    const original = writeTicket()
    const moved = join(ticketsDir, 'MDT-001-renamed-ticket.md')
    const service = new TicketService(true)
    const parse = MarkdownService.parseMarkdownFile.bind(MarkdownService)
    jest.spyOn(MarkdownService, 'parseMarkdownFile').mockImplementationOnce(async (...args: Parameters<typeof MarkdownService.parseMarkdownFile>) => {
      renameSync(original, moved)
      return parse(...args)
    })

    const found = await service.getCR(project, 'MDT-001')

    expect(found?.filePath).toBe(moved)
  })

  it('an attribute update whose file is moved by a rename after the lookup is applied to the moved ticket', async () => {
    const original = writeTicket()
    const moved = join(ticketsDir, 'MDT-001-renamed-ticket.md')
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    jest.spyOn(repository, 'readContent').mockImplementationOnce(async (path: string) => {
      renameSync(original, moved)
      return read(path)
    })

    await service.updateCRAttrs(project, 'MDT-001', { assignee: 'Alice' } as Partial<TicketData>)

    expect(readFileSync(moved, 'utf8')).toContain('assignee: Alice')
    expect(existsSync(original)).toBe(false)
  })
})

describe('AC-3 a mutation never lands in a different ticket at the same path', () => {
  const replaceAfterLookup = (service: TicketService, filePath: string) => {
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      writeFileSync(filePath, ticketText('Replacement', CREATION_B))
      return read(path)
    })
  }

  it.each([
    ['updateCRAttrs', (service: TicketService) => service.updateCRAttrs(project, 'MDT-001', { assignee: 'Alice' } as Partial<TicketData>)],
    ['updateCRStatus', (service: TicketService) => service.updateCRStatus(project, 'MDT-001', 'In Progress')],
  ])('%s rejects a ticket with another creationId placed at the path after lookup', async (_label, mutate) => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    replaceAfterLookup(service, filePath)

    const error = await mutate(service).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(TicketWriteConflictError)
    expect((error as Error).message).toContain('replaced by a different ticket')
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('Replacement', CREATION_B))
  })

  it('a retry after a concurrent edit still targets the ticket the first lookup resolved', async () => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    let round = 0
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      const content = await read(path)
      // The first write sees an unrelated edit; before the retry, another ticket takes the path.
      if (++round === 1)
        writeFileSync(filePath, content.replace('Body.', 'Edited body.'))
      if (round === 2)
        writeFileSync(filePath, ticketText('Replacement', CREATION_B))
      return content
    })

    await expect(service.updateCRAttrs(project, 'MDT-001', { assignee: 'Alice' } as Partial<TicketData>)).rejects.toBeInstanceOf(TicketWriteConflictError)

    expect(readFileSync(filePath, 'utf8')).not.toContain('Alice')
  })

  /** The lookup finds MDT-001; right after it, another ticket takes the path. */
  const replaceAfterGetCR = (service: TicketService, filePath: string) => {
    const getCR = service.getCR.bind(service)
    jest.spyOn(service, 'getCR').mockImplementation(async (...args: Parameters<TicketService['getCR']>) => {
      const located = await getCR(...args)
      writeFileSync(filePath, ticketText('Replacement', CREATION_B))
      return located
    })
  }

  it('deleteCR leaves a ticket with another creationId placed at the path after lookup', async () => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    replaceAfterGetCR(service, filePath)

    const error = await service.deleteCR(project, 'MDT-001').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(TicketWriteConflictError)
    expect((error as Error).message).toContain('replaced by a different ticket')
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('Replacement', CREATION_B))
  })

  it('deleteCR removes the ticket the lookup found and leaves no lock file', async () => {
    const filePath = writeTicket()

    await expect(new TicketService(true).deleteCR(project, 'MDT-001')).resolves.toBe(true)

    expect(existsSync(filePath)).toBe(false)
    expect(readdirSync(ticketsDir)).toEqual([])
  })
})

describe('AC-1 body bytes are preserved or the write is refused', () => {
  const withInvalidByte = () => Buffer.concat([Buffer.from(ticketText().replace('Body.\n', 'Body ')), Buffer.from([0xFF]), Buffer.from('.\n')])

  it('an attribute update on a ticket whose body is not valid UTF-8 is refused before writing', async () => {
    const filePath = writeTicket('MDT-001-sample.md', withInvalidByte())

    const error = await new TicketService(true).updateCRAttrs(project, 'MDT-001', { assignee: 'Alice' } as Partial<TicketData>).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ServiceError)
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', details: expect.objectContaining({ reason: 'ticket_write_rejected' }), message: expect.stringContaining('not valid UTF-8') })
    expect(readFileSync(filePath)).toEqual(withInvalidByte())
  })

  it('a section-style write computed from a lossy read is refused', async () => {
    const filePath = writeTicket('MDT-001-sample.md', withInvalidByte())
    const lossy = readFileSync(filePath, 'utf8')

    await expect(MarkdownService.writeFile(filePath, lossy.replace('# Sample', '# Edited'), lossy)).rejects.toMatchObject({ code: 'ticket_file_encoding' })

    expect(readFileSync(filePath)).toEqual(withInvalidByte())
  })

  it('a rename that must retitle such a ticket is refused and changes nothing', async () => {
    const filePath = writeTicket('MDT-001-sample.md', withInvalidByte())

    await expect(new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')).rejects.toMatchObject({ code: 'ticket_file_encoding' })

    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
    expect(readFileSync(filePath)).toEqual(withInvalidByte())
  })
})

describe('rename edits the body H1 only', () => {
  it('keeps a frontmatter comment that looks like a heading and retitles the body H1', async () => {
    const content = `---\n# Preserve this comment\n${header()}---\n\n# Sample\n\nBody.\n`
    writeTicket('MDT-001-sample.md', content)

    await new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')

    expect(readFileSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'), 'utf8')).toBe(content.replace('\n# Sample\n', '\n# Renamed ticket\n'))
  })

  it('skips heading-like lines inside code fences', async () => {
    const content = `---\n${header()}---\n\n\`\`\`sh\n# install\n\`\`\`\n\n~~~\n# not a title\n~~~\n\n# Sample\n\nBody.\n`
    writeTicket('MDT-001-sample.md', content)

    await new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket', 'sample')

    expect(readFileSync(join(ticketsDir, 'MDT-001-sample.md'), 'utf8')).toBe(content.replace('\n# Sample\n', '\n# Renamed ticket\n'))
  })

  it('an occupied destination leaves the source, including its title, unchanged', async () => {
    const source = writeTicket()
    mkdirSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'))

    await expect(new TicketService(true).renameTicket(project, 'MDT-001', 'Renamed ticket')).rejects.toThrow()

    expect(readFileSync(source, 'utf8')).toBe(ticketText())
    expect(existsSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'))).toBe(true)
  })
})
