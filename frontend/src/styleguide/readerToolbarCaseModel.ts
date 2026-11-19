import type { PickerRow } from '../components/TicketViewer/ticketDocumentPickerRows'
import { ticketDocumentLabel } from '../components/TicketViewer/ticketReferencePaths'

export interface DocumentCase { kind: 'ticket' | 'repository', path: string, owner?: string, label: string }
export interface ToolbarCase { id: string, title: string, main: DocumentCase, reference?: DocumentCase, narrow?: boolean }
export interface Session { entries: DocumentCase[], index: number }
export const root = '.tickets'
export const ticketMain = (owner: string): DocumentCase => ({ kind: 'ticket', path: `${root}/${owner}-public-search.md`, owner, label: 'Main' })
export const ticketFile = (owner: string, file: string): DocumentCase => ({ kind: 'ticket', path: `${root}/${owner}/${file}.md`, owner, label: ticketDocumentLabel(`${root}/${owner}/${file}.md`, root) })
const repository: DocumentCase = { kind: 'repository', path: 'docs/architecture/public-website-search.md', label: 'Public website search' }
export const cases: ToolbarCase[] = [
  { id: 'main-only', title: 'Main only · no switcher, direct comparison', main: ticketMain('ABC-001') },
  { id: 'single', title: 'Single ticket document', main: ticketFile('ABC-003', 'requirements') },
  { id: 'same-ticket', title: 'Same ticket · document names, shared owner', main: ticketFile('ABC-003', 'implementation'), reference: ticketFile('ABC-003', 'requirements') },
  { id: 'other-ticket', title: 'Different tickets · reference owner is explicit', main: ticketFile('ABC-003', 'implementation'), reference: ticketFile('ABC-008', 'architecture') },
  { id: 'repository', title: 'Repository reference · Documents hand-off available', main: ticketMain('ABC-003'), reference: repository },
  { id: 'long-label', title: 'Long document path · full value in tooltip/copy', main: ticketFile('ABC-003', 'requirements.trace'), reference: ticketFile('ABC-008', 'notes/release-readiness-and-acceptance-matrix') },
  { id: 'narrow', title: 'Narrow · standard type at 340px', main: ticketFile('ABC-003', 'requirements'), reference: ticketFile('ABC-008', 'architecture'), narrow: true },
]
export function rows(owner: string): PickerRow[] {
  return [
    { path: 'requirements', name: 'requirements', kind: 'folder', depth: 0, primaryFilePath: `${owner}/requirements.md` },
    { path: 'requirements.main', name: 'main', kind: 'file', depth: 1, filePath: `${owner}/requirements.md` },
    { path: 'requirements.trace', name: 'trace', kind: 'file', depth: 1, filePath: `${owner}/requirements.trace.md` },
    { path: 'implementation', name: 'implementation', kind: 'file', depth: 0, filePath: `${owner}/implementation.md` },
    { path: 'architecture', name: 'architecture', kind: 'file', depth: 0, filePath: `${owner}/architecture.md` },
    { path: 'tasks', name: 'tasks', kind: 'file', depth: 0, filePath: `${owner}/tasks.md` },
    { path: 'uat', name: 'uat', kind: 'file', depth: 0, filePath: `${owner}/uat.md` },
    { path: 'notes/release-readiness-and-acceptance-matrix', name: 'release-readiness-and-acceptance-matrix', kind: 'file', depth: 0, filePath: `${owner}/notes/release-readiness-and-acceptance-matrix.md` },
  ]
}
