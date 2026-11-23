import { useState } from 'react'
import DocumentFilenameTabs from '../components/DocumentsView/DocumentFilenameTabs'

const filenameTabs = [
  { key: 'mockups', label: 'mockups', filePath: 'docs/reader.mockups.md' },
  { key: 'spec', label: 'spec', filePath: 'docs/reader.spec.md' },
]

export function FilenameTabExample() {
  const [path, setPath] = useState(filenameTabs[0].filePath)
  const activeTab = filenameTabs.find(tab => tab.filePath === path) ?? filenameTabs[0]
  return <DocumentFilenameTabs tabs={filenameTabs} activeTabKey={activeTab.key} onSelectTab={setPath} />
}
