import type { DocumentFilenameTab } from './documentFilenameTabModel'
import * as Tabs from '@radix-ui/react-tabs'
import { Tab, TabRow } from '../ui/Tab'

interface DocumentFilenameTabsProps {
  tabs: DocumentFilenameTab[]
  activeTabKey: string
  onSelectTab: (filePath: string) => void
}

export default function DocumentFilenameTabs({
  tabs,
  activeTabKey,
  onSelectTab,
}: DocumentFilenameTabsProps) {
  if (tabs.length === 0) {
    return null
  }

  return (
    <Tabs.Root
      value={activeTabKey}
      onValueChange={(value) => {
        const selectedTab = tabs.find(tab => tab.key === value)
        if (selectedTab) {
          onSelectTab(selectedTab.filePath)
        }
      }}
    >
      <Tabs.List asChild>
        <TabRow aria-label="Document files" data-testid="document-filename-tabs">
          {tabs.map(tab => (
            <Tabs.Trigger key={tab.key} value={tab.key} asChild>
              <Tab data-testid={`document-filename-tab-${tab.key}`} onClick={() => onSelectTab(tab.filePath)}>{tab.label}</Tab>
            </Tabs.Trigger>
          ))}
        </TabRow>
      </Tabs.List>
    </Tabs.Root>
  )
}
