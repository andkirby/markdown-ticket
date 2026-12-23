import { MISSING_FRONTMATTER_MESSAGE } from '@mdt/shared/services/ticket/ticketFileDiagnostics.js'
import { describe, expect, test } from 'bun:test'
import { formatTicketFileDiagnosticsSummary } from '../../../src/output/ticketFileDiagnostics.js'

const legacy = (key: string) => ({ filePath: `/p/docs/CRs/${key}-x.md`, messages: ['Frontmatter is not valid YAML'] })

describe('ticket file diagnostics summary', () => {
  test('prints nothing when every ticket file read cleanly', () => {
    expect(formatTicketFileDiagnosticsSummary([])).toBeUndefined()
  })

  test('caps the listed keys so a large project stays on one line', () => {
    const entries = [...Array.from({ length: 12 }, (_, index) => legacy(`ABC-${String(index + 1).padStart(3, '0')}`)), { filePath: '/p/docs/CRs/ABC-099.md', messages: [MISSING_FRONTMATTER_MESSAGE] }]

    const summary = formatTicketFileDiagnosticsSummary(entries)

    expect(summary).toBe('[frontmatter] 13 ticket files need attention (12 with legacy frontmatter, 1 without frontmatter (not listed)): ABC-001, ABC-002, ABC-003, ABC-004, ABC-005, ABC-006, ABC-007, ABC-008, ABC-009, ABC-010, and 3 more. Run "mdt-cli ticket get <key>" for details.')
    expect(summary).not.toContain('\n')
  })
})
