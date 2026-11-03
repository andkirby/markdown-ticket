/** Existing document discovery representation, shared by tree and search consumers. */
export type DocumentKind = 'markdown' | 'html'

export interface DocumentFile {
  name: string
  path: string
  type: 'file' | 'folder'
  kind?: DocumentKind
  title?: string
  children?: DocumentFile[]
  dateCreated?: Date | string
  lastModified?: Date | string
  favorite?: boolean
  favoritedAt?: string
}
