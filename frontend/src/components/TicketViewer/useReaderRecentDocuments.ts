import { useEffect, useState } from 'react'

const NO_RECENT_DOCUMENTS: readonly string[] = []

/** Ephemeral visits belong to one pane/owner, never the saved pin preference. */
export function useReaderRecentDocuments(source: string, path: string | null) {
  const [visits, setVisits] = useState<{ source: string, paths: string[] }>({ source, paths: [] })
  useEffect(() => {
    setVisits((previous) => {
      const paths = previous.source === source ? previous.paths : []
      if (!path || path === 'main')
        return previous.source === source ? previous : { source, paths }
      if (paths[0] === path)
        return previous
      return { source, paths: [path, ...paths.filter(item => item !== path)].slice(0, 8) }
    })
  }, [source, path])
  return visits.source === source ? visits.paths : NO_RECENT_DOCUMENTS
}
