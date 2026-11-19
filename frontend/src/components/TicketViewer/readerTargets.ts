import type { SubDocument } from '@mdt/domain-contracts'
import type { MainPaneLocation } from './useMainPaneHistory'
import { buildReaderPath, buildTicketPath, buildTicketSubDocPath } from '../../routes'
import { apiPathToUrlPath, extractSubDocPath, filePathToApiPath, urlPathToApiPath } from '../../utils/subdocPathValidation'
import { ROOT_DOCUMENT_PATH, splitPathSegments } from './subdocumentPath'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { ticketOwnerFromPath } from './ticketReferencePaths'
import { docLocationOf, mainLocationOf } from './useMainPaneHistory'

export function readerTargetFromFile(projectCode: string, sourcePath: string, ticketsPath?: string): MainPaneLocation {
  const owner = ticketsPath && ticketOwnerFromPath(sourcePath, ticketsPath)
  if (!owner || !ticketsPath)
    return docLocationOf(projectCode, sourcePath)
  const relative = sourcePath.slice(ticketsPath.length + 1)
  const path = relative.startsWith(`${owner}/`) ? filePathToApiPath(relative, owner) : ROOT_DOCUMENT_PATH
  return mainLocationOf(projectCode, owner, path)
}

export function readerTargetHref(target: MainPaneLocation): string {
  if (target.docPath)
    return buildReaderPath(target.projectCode, target.docPath)
  return target.path === ROOT_DOCUMENT_PATH
    ? buildTicketPath(target.projectCode, target.ticketCode as string)
    : buildTicketSubDocPath(target.projectCode, target.ticketCode as string, apiPathToUrlPath(target.path))
}

export function readerTargetKey(target: MainPaneLocation | null): string {
  return target ? JSON.stringify([target.projectCode, target.ticketCode, target.path, target.docPath]) : ''
}

/** URL commitment is independent of the previously painted ticket/document. */
export function readerTargetFromRoute(projectCode: string | undefined, routeTicketKey: string | undefined, readerDocPath: string | null | undefined, pathname: string, search: string): MainPaneLocation | null {
  if (!projectCode)
    return null
  const readerRoute = buildReaderPath(projectCode, '').split('?')[0]
  if (readerDocPath) {
    return pathname === readerRoute && new URLSearchParams(search).get('doc') === readerDocPath
      ? docLocationOf(projectCode, readerDocPath)
      : null
  }
  if (!routeTicketKey || pathname === readerRoute)
    return null
  const subdocument = extractSubDocPath(pathname, routeTicketKey)
  return mainLocationOf(projectCode, routeTicketKey, subdocument ? urlPathToApiPath(subdocument) : ROOT_DOCUMENT_PATH)
}

function humanizeTitleSegment(value: string): string {
  return value
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, character => character.toUpperCase())
}

export function findSubdocument(subdocuments: SubDocument[], selectedPath: string, ticketCode: string, targetFile?: string): SubDocument | null {
  const rows = targetFile ? [] : flattenPickerRows(subdocuments)
  // Exact filenames win over legacy slash/dot aliases when both files exist.
  const file = targetFile
    ?? rows.find(row => row.filePath && filePathToApiPath(row.filePath, ticketCode) === selectedPath)?.filePath
    ?? rows.find(row => row.path === selectedPath || row.alternatePath === selectedPath)?.filePath
  for (const subdocument of subdocuments) {
    if (subdocument.kind === 'file' && subdocument.filePath && (subdocument.filePath === file || filePathToApiPath(subdocument.filePath, ticketCode) === selectedPath)) {
      return subdocument
    }

    if (subdocument.children.length > 0) {
      const child = findSubdocument(subdocument.children, selectedPath, ticketCode, file)
      if (child) {
        return child
      }
    }
  }

  return null
}

export function deriveTicketContextLabel(
  subdocuments: SubDocument[],
  selectedPath: string,
  ticketCode: string,
  isTraceGraphOpen: boolean,
): string | null {
  if (isTraceGraphOpen) {
    return 'Trace Graph'
  }

  if (!selectedPath || selectedPath === ROOT_DOCUMENT_PATH) {
    return null
  }

  const fallbackLabel = splitPathSegments(selectedPath).map(humanizeTitleSegment).filter(Boolean).join(' ')
  const subdocument = findSubdocument(subdocuments, selectedPath, ticketCode)
  return (subdocument && humanizeTitleSegment(subdocument.name)) ?? (fallbackLabel || null)
}
