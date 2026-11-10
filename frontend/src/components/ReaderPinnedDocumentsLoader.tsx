import { useEffect } from 'react'
import { useAuthSession } from '../auth/AuthSessionContext'
import { loadReaderPinnedDocuments, resetReaderPinnedDocuments } from '../config/readerPinnedDocuments'

export function ReaderPinnedDocumentsLoader() {
  const { canUseOwnerEndpoints } = useAuthSession()
  useEffect(() => {
    if (canUseOwnerEndpoints)
      void loadReaderPinnedDocuments()
    else resetReaderPinnedDocuments()
  }, [canUseOwnerEndpoints])
  return null
}
