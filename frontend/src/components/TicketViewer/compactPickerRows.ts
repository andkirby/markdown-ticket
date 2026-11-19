import type { PickerRow } from './ticketDocumentPickerRows'

/** Presentation only: all selection targets retain the original canonical row. */
export function compactPickerRows(rows: PickerRow[]): PickerRow[] {
  const result: PickerRow[] = []
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]
    if (row.kind !== 'folder') {
      result.push(row)
      continue
    }
    let end = index + 1
    while (end < rows.length && rows[end].depth > row.depth) end++
    const children = rows.slice(index + 1, end)
    const files = children.filter(child => child.kind === 'file')
    if (files.length === 1) {
      result.push({ ...files[0], depth: row.depth })
      index = end - 1
      continue
    }
    const primary = row.primaryFilePath && files.find(child => child.filePath === row.primaryFilePath)
    if (primary) {
      result.push({ ...primary, name: row.name, depth: row.depth, disclosurePath: row.path, fileCount: files.length })
      result.push(...compactPickerRows(children.filter(child => child !== primary)))
    }
    else {
      result.push({ ...row, fileCount: files.length })
      result.push(...compactPickerRows(children))
    }
    index = end - 1
  }
  return result
}
