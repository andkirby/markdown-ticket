import type { SearchScopeValue } from '@mdt/domain-contracts'
import type { Project } from '@mdt/shared/models/Project'
import type { DocumentFile } from '../types/document'
import { SearchScope, TICKET_KEY_INPUT_PATTERN } from '@mdt/domain-contracts'
import { useMemo } from 'react'
import { useDocumentProjects, useDocumentTree } from './useDocumentTree'

export interface DocumentMatch extends DocumentFile {
  project: { code: string, name: string }
}
function matchDocuments(files: DocumentFile[], query: string, project: DocumentMatch['project']): DocumentMatch[] {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/u)
  const found = new Map<string, DocumentMatch>()
  const visit = (nodes: DocumentFile[]) => {
    for (const node of nodes) {
      if (node.type === 'folder')
        visit(node.children ?? [])
      else if (terms.every(term => `${node.name} ${node.title ?? ''}`.toLocaleLowerCase().includes(term)))
        found.set(node.path, { ...node, project })
    }
  }
  visit(files)
  return [...found.values()].sort((a, b) => Number(b.name.toLocaleLowerCase().startsWith(terms[0]!)) - Number(a.name.toLocaleLowerCase().startsWith(terms[0]!)) || a.name.localeCompare(b.name) || a.path.localeCompare(b.path)).slice(0, 10)
}

export function useDocumentSearch(projects: Project[] | undefined, projectCode: string | undefined, query: string, scope: SearchScopeValue, isOpen: boolean) {
  useDocumentProjects(projects)
  const project = projects?.find(candidate => candidate.project.code === projectCode)
  const showsDocuments = scope === SearchScope.GLOBAL || scope === SearchScope.DOCUMENTS
  const explicit = TICKET_KEY_INPUT_PATTERN.test(query.trim()) || query.trim().startsWith('@')
  const tree = useDocumentTree(project?.id, isOpen && showsDocuments && !explicit && Boolean(query.trim()))
  const results = useMemo(() => tree.status === 'ready' && project && query.trim() && showsDocuments && !explicit
    ? matchDocuments(tree.files, query, { code: project.project.code, name: project.project.name })
    : [], [tree.status, tree.files, project, query, showsDocuments, explicit])
  const showState = !results.length && showsDocuments && (scope === SearchScope.DOCUMENTS || (Boolean(query.trim()) && !explicit))
  return { results, showState, state: { projectCode: project?.project.code, query, explicit, status: tree.status, error: tree.error, hasResults: results.length > 0, retry: tree.refresh } }
}
