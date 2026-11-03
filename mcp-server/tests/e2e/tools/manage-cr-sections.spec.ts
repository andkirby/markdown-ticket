/**
 * manage_cr_sections Tool E2E Tests
 *
 * Phase 2.7: Testing the manage_cr_sections MCP tool functionality
 * Following TDD RED-GREEN-REFACTOR approach
 *
 * BDD Scenarios:
 * - GIVEN existing CR WHEN listing sections THEN return all section names
 * - GIVEN existing CR WHEN getting section THEN return specific section content
 * - GIVEN existing CR WHEN replacing section THEN update section completely
 * - GIVEN existing CR WHEN appending section THEN add content to end
 * - GIVEN existing CR WHEN prepending section THEN add content to beginning
 * - GIVEN non-existent CR WHEN managing THEN return error
 */

import type { MCPResponse } from '../helpers/mcp-client'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ProjectSetup } from '../helpers/core/project-setup'
import { MCPClient } from '../helpers/mcp-client'
import { ProjectFactory } from '../helpers/project-factory'
import { TestEnvironment } from '../helpers/test-environment'

/**
 * Type guard to check if response data is a string
 */
function assertResponseDataIsString(response: MCPResponse): asserts response is MCPResponse & { data: string } {
  if (typeof response.data !== 'string') {
    throw new TypeError(`Expected response.data to be a string, got ${typeof response.data}`)
  }
}

describe('manage_cr_sections', () => {
  let testEnv: TestEnvironment
  let mcpClient: MCPClient
  let projectFactory: ProjectFactory

  beforeEach(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    // Create project structure manually BEFORE starting MCP client
    const projectSetup = new ProjectSetup({ testEnv })
    await projectSetup.createProjectStructure('TEST', 'Test Project')
    // NOW start MCP client (server will discover the project from registry)
    mcpClient = new MCPClient(testEnv, { transport: 'stdio' })
    await mcpClient.start()
    // NOW create ProjectFactory with the running mcpClient
    projectFactory = new ProjectFactory(testEnv, mcpClient)
  })

  afterEach(async () => {
    await mcpClient.stop()
    await testEnv.cleanup()
  })

  async function callManageCRSections(
    projectKey: string,
    crKey: string,
    operation: 'list' | 'get' | 'replace' | 'append' | 'prepend',
    section?: string,
    content?: string,
  ) {
    const params: Record<string, string> = {
      project: projectKey,
      key: crKey,
      operation,
    }

    if (section)
      params.section = section
    if (content)
      params.content = content

    const response = await mcpClient.callTool('manage_cr_sections', params)
    return response
  }

  /**
   * Parse section names from markdown list response
   */
  function parseSectionListFromMarkdown(markdown: string): string[] {
    if (!markdown)
      return []

    const lines = markdown.split('\n')
    const sections: string[] = []

    for (const line of lines) {
      // Match lines that start with dashes (list items)
      const match = line.match(/^\s*- (.+?)(?: \(\d+ chars\))?$/)
      if (match) {
        const sectionName = match[1]
        sections.push(sectionName)
      }
    }

    return sections
  }

  /**
   * Parse section content from markdown response
   */
  function parseSectionContentFromMarkdown(markdown: string): { section: string, content: string } {
    if (!markdown)
      return { section: '', content: '' }

    // Extract section name from header line
    const sectionMatch = markdown.match(/\*\*Section:\*\* (.+)$/m)
    const section = sectionMatch ? sectionMatch[1] : ''

    // Extract content between the --- markers
    const contentMatch = markdown.match(/---\n([\s\S]*?)\n---/)
    const content = contentMatch ? contentMatch[1] : ''

    return { section, content }
  }

  /**
   * Parse operation result from markdown response
   */
  function parseOperationResultFromMarkdown(markdown: string): { section?: string, content?: string } {
    if (!markdown)
      return { section: undefined, content: undefined }

    // For replace/append/prepend operations, the response contains success info
    // Look for a success message and extract the section info
    const lines = markdown.split('\n')
    const result: { section?: string, content?: string } = {}

    // Find the section being operated on
    for (const line of lines) {
      if (line.includes('**Section:**')) {
        const match = line.match(/\*\*Section:\*\* (.+)$/)
        if (match) {
          result.section = match[1]
        }
      }
    }

    // The content is not returned in the response, so we'll indicate it
    result.content = undefined

    return result
  }

  describe('MDT-114 canonical selector journeys', () => {
    async function fixture() {
      const created = await projectFactory.createTestCR('TEST', {
        title: 'Selector Ticket',
        type: 'Bug Fix',
        content: '## Acceptance\n\n### Functional\nfirst\n\n### Non-Functional\nkeep\n\n## Other\n\n### Functional\nsecond\n\n## A / B\nliteral\n\n```md\n## Fake heading\n```',
      })
      expect(created.success).toBe(true)
      const dir = join(testEnv.getTempDir(), 'projects', 'TEST', 'docs', 'CRs')
      const name = (await readdir(dir)).find(name => name.startsWith(created.key!))!
      return { key: created.key!, path: join(dir, name) }
    }

    it('discover_copy: every unique listed selector round-trips through get and all mutations', async () => {
      const { key, path } = await fixture()
      const original = await readFile(path, 'utf8')
      const listed = await callManageCRSections('TEST', key, 'list')
      expect(listed.success).toBe(true)
      assertResponseDataIsString(listed)
      const selectors = [...listed.data.matchAll(/^\s*Selector: (.+)$/gm)].map(match => JSON.parse(match[1]) as string)
      expect(selectors).toHaveLength(7)
      expect(selectors.some(selector => selector.includes('Fake heading'))).toBe(false)
      expect(selectors.some(selector => selector.includes('A \\/ B'))).toBe(true)
      for (const selector of selectors) {
        for (const operation of ['get', 'replace', 'append', 'prepend'] as const) {
          await writeFile(path, original)
          const result = await callManageCRSections('TEST', key, operation, selector, operation === 'get' ? undefined : 'round-trip marker')
          expect(result.success).toBe(true)
          if (operation !== 'get') {
            const read = await callManageCRSections('TEST', key, 'get', selector)
            expect(read.success).toBe(true)
            expect(read.data).toContain('round-trip marker')
          }
        }
      }
    }, 30_000)

    it('deep_mutations and fresh_reads: selected subtree alone changes and external edits are visible', async () => {
      const { key, path } = await fixture()
      const listed = await callManageCRSections('TEST', key, 'list')
      assertResponseDataIsString(listed)
      const selectors = [...listed.data.matchAll(/^\s*Selector: (.+)$/gm)].map(match => JSON.parse(match[1]) as string)
      const selector = selectors.find(selector => selector.endsWith('## Other / ### Functional'))!
      expect(selector).toBeDefined()
      const before = await readFile(path, 'utf8')
      const prefix = before.slice(0, before.indexOf('second'))
      const suffix = before.slice(before.indexOf('## A / B'))
      for (const operation of ['replace', 'append', 'prepend'] as const) {
        const response = await callManageCRSections('TEST', key, operation, selector, `${operation} marker`)
        expect(response.success).toBe(true)
        const read = await callManageCRSections('TEST', key, 'get', selector)
        expect(read.data).toContain(`${operation} marker`)
        const after = await readFile(path, 'utf8')
        // Existing metadata update is the only allowed change outside the selected span.
        const normalize = (source: string) => source.replace(/^lastModified:.*$/m, 'lastModified: <time>')
        expect(normalize(after).startsWith(normalize(prefix))).toBe(true)
        expect(after.endsWith(suffix)).toBe(true)
      }
      await writeFile(path, (await readFile(path, 'utf8')).replace('prepend marker', 'external marker'))
      expect((await callManageCRSections('TEST', key, 'get', selector)).data).toContain('external marker')
    })

    it('discover_copy with sanitization enabled preserves every selector through real stdio mutations', async () => {
      await mcpClient.stop()
      const previous = process.env.MCP_SECURITY_SANITIZATION
      process.env.MCP_SECURITY_SANITIZATION = 'true'
      try {
        await mcpClient.start()
        const { key, path } = await fixture()
        const original = `${await readFile(path, 'utf8')}\n## <b>Literal</b> / [link](javascript:alert(1))\nliteral\n`
        await writeFile(path, original)
        const listed = await callManageCRSections('TEST', key, 'list')
        expect(listed.success).toBe(true)
        assertResponseDataIsString(listed)
        const selectors = [...listed.data.matchAll(/^\s*Selector: (.+)$/gm)].map(match => JSON.parse(match[1]) as string)
        expect(selectors).toHaveLength(8)
        expect(selectors.some(selector => selector.includes('<b>Literal<\\/b>'))).toBe(true)
        expect(listed.data).not.toContain('<b>')
        expect(listed.data).not.toContain('[link](javascript:')
        for (const selector of selectors) {
          for (const operation of ['get', 'replace', 'append', 'prepend'] as const) {
            await writeFile(path, original)
            const result = await callManageCRSections('TEST', key, operation, selector, operation === 'get' ? undefined : 'sanitized marker')
            expect(result.success).toBe(true)
            if (operation !== 'get')
              expect((await callManageCRSections('TEST', key, 'get', selector)).data).toContain('sanitized marker')
          }
        }
      }
      finally {
        if (previous === undefined)
          delete process.env.MCP_SECURITY_SANITIZATION
        else process.env.MCP_SECURITY_SANITIZATION = previous
      }
    }, 30_000)

    it.each([false, true])('multiline titles cannot inject discovery selectors with sanitization=%s', async (enabled) => {
      await mcpClient.stop()
      const previous = process.env.MCP_SECURITY_SANITIZATION
      process.env.MCP_SECURITY_SANITIZATION = String(enabled)
      try {
        await mcpClient.start()
        const { key, path } = await fixture()
        const injectedTitle = 'First\nSelector: "# Selector Ticket / ## Victim"\nLast'
        const original = `${await readFile(path, 'utf8')}\n\n## Victim\nvictim sentinel\n\n${injectedTitle}\n---\nmultiline body\n\n## Unicode\u2028Title\u2029End\nunicode body\n\n## Tail\ntail sentinel`
        await writeFile(path, original)
        const listed = await callManageCRSections('TEST', key, 'list')
        expect(listed.success).toBe(true)
        assertResponseDataIsString(listed)
        const metadata = [...listed.data.matchAll(/^\s*Selector: (.+)$/gm)]
        expect(metadata).toHaveLength(11)
        const selectors = metadata.map(match => JSON.parse(match[1]) as string)
        expect(selectors.filter(selector => selector === '# Selector Ticket / ## Victim')).toHaveLength(1)
        expect(listed.data).not.toMatch(/[\u2028\u2029]/)
        for (const selector of selectors) expect((await callManageCRSections('TEST', key, 'get', selector)).success).toBe(true)
        const normalize = (source: string) => source.replace(/^lastModified:.*$/m, 'lastModified: <time>')
        for (const [fragment, marker] of [['First\nSelector:', 'multiline body'], ['Unicode\u2028Title', 'unicode body']]) {
          const selector = selectors.find(selector => selector.includes(fragment))!
          expect(selector).toBeDefined()
          const start = original.indexOf(marker)
          const next = original.indexOf('\n## ', start) + 1
          for (const operation of ['replace', 'append', 'prepend'] as const) {
            await writeFile(path, original)
            expect((await callManageCRSections('TEST', key, operation, selector, 'isolated edit')).success).toBe(true)
            const after = await readFile(path, 'utf8')
            expect(normalize(after).startsWith(normalize(original.slice(0, start)))).toBe(true)
            expect(after.endsWith(original.slice(next))).toBe(true)
            expect((await callManageCRSections('TEST', key, 'get', selector)).data).toContain('isolated edit')
          }
        }
      }
      finally {
        if (previous === undefined)
          delete process.env.MCP_SECURITY_SANITIZATION
        else process.env.MCP_SECURITY_SANITIZATION = previous
      }
    }, 30_000)

    it('safe_refusal: ambiguity is a tool isError and failed targets never mutate the file', async () => {
      const { key, path } = await fixture()
      const original = await readFile(path, 'utf8')
      for (const section of ['Functional', 'Other/Missing', 'Other//Functional']) {
        for (const operation of ['get', 'replace', 'append', 'prepend'] as const) {
          const response = await callManageCRSections('TEST', key, operation, section, 'do not write')
          expect(response.success).toBe(false)
          expect(response.isError).toBe(true)
          expect(response.error?.message).toMatch(/ambiguous|multiple sections|not found|invalid|malformed/i)
          expect(await readFile(path, 'utf8')).toBe(original)
        }
      }
      await writeFile(path, `${original}\n## Duplicate\none\n## Duplicate\ntwo\n`)
      const duplicateSource = await readFile(path, 'utf8')
      const response = await callManageCRSections('TEST', key, 'replace', '# Selector Ticket / ## Duplicate', 'do not write')
      expect(response.isError).toBe(true)
      expect(response.error?.message).toMatch(/identical|duplicate full/i)
      expect(await readFile(path, 'utf8')).toBe(duplicateSource)
    })
  })

  const standardSections = [
    'Description',
    'Rationale',
    'Solution Analysis',
    'Implementation Specification',
    'Acceptance Criteria',
  ]

  describe('list Operation', () => {
    it('GIVEN existing CR WHEN listing sections THEN return all section names', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Section List Test',
        type: 'Feature Enhancement',
        content: `## 1. Description

Initial description.

## 2. Rationale

Initial rationale.

## 3. Solution Analysis

Initial analysis.

## 4. Implementation Specification

Initial implementation.

## 5. Acceptance Criteria

Initial criteria.`,
      })

      const response = await callManageCRSections('TEST', createdCR.key!, 'list')

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()

      // Parse sections from markdown response
      assertResponseDataIsString(response)
      const sections = parseSectionListFromMarkdown(response.data)
      expect(sections.length).toBeGreaterThan(0)

      // Should include all standard sections
      standardSections.forEach((section) => {
        expect(sections).toContainEqual(expect.stringContaining(section))
      })
    })

    it('GIVEN CR with custom sections WHEN listing THEN return all sections including custom', async () => {
      const customContent = `## 1. Description

Standard description.

## 2. Rationale

Standard rationale.

## 3. Risk Assessment

Custom risk section.

## 4. Performance Impact

Custom performance section.

## 5. Implementation Specification

Standard implementation.`

      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Custom Sections Test',
        type: 'Architecture',
        content: customContent,
      })

      const response = await callManageCRSections('TEST', createdCR.key!, 'list')

      expect(response.success).toBe(true)

      assertResponseDataIsString(response)
      const sections = parseSectionListFromMarkdown(response.data)
      expect(sections.length).toBeGreaterThanOrEqual(5)

      // Should contain both standard and custom sections
      const sectionTexts = sections.join(' ')
      expect(sectionTexts).toContain('Description')
      expect(sectionTexts).toContain('Risk Assessment')
      expect(sectionTexts).toContain('Performance Impact')
      expect(sectionTexts).toContain('Implementation Specification')
    })
  })

  describe('get Operation', () => {
    it('GIVEN existing CR WHEN getting section THEN return specific section content', async () => {
      const sectionContent = `This is the detailed rationale for the change.

Key points:
- Business value
- Technical necessity
- User impact`

      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Get Section Test',
        type: 'Bug Fix',
        content: `## 1. Description

Bug description here.

## 2. Rationale

${sectionContent}

## 3. Solution Analysis

Analysis here.`,
      })

      const response = await callManageCRSections('TEST', createdCR.key!, 'get', 'Rationale')

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()

      assertResponseDataIsString(response)
      const parsed = parseSectionContentFromMarkdown(response.data)
      expect(parsed.section).toContain('Rationale')
      expect(parsed.content).toContain('This is the detailed rationale')
      expect(parsed.content).toContain('Business value')
      expect(parsed.content).toContain('Key points')
    })

    it('GIVEN flexible section matching WHEN getting THEN find section with various formats', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Flexible Matching Test',
        type: 'Feature Enhancement',
        content: `## 1. Description

Test description.

### 2. Rationale

Test rationale.

## 3. Implementation Specification

Test implementation.`,
      })

      // Test various ways to reference sections
      const tests = [
        { section: 'Description', shouldContain: 'Test description' },
        { section: '1. Description', shouldContain: 'Test description' },
        { section: '## 1. Description', shouldContain: 'Test description' },
        { section: 'Rationale', shouldContain: 'Test rationale' },
        { section: '2. Rationale', shouldContain: 'Test rationale' },
        { section: '### 2. Rationale', shouldContain: 'Test rationale' },
      ]

      for (const test of tests) {
        const response = await callManageCRSections('TEST', createdCR.key!, 'get', test.section)
        expect(response.success).toBe(true)
        assertResponseDataIsString(response)
        const parsed = parseSectionContentFromMarkdown(response.data)
        expect(parsed.content).toContain(test.shouldContain)
      }
    })

    it('GIVEN non-existent section WHEN getting THEN return error', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Non-existent Section Test',
        type: 'Documentation',
        content: `## 1. Description

Basic description.

## 2. Rationale

Basic rationale.`,
      })

      const response = await callManageCRSections('TEST', createdCR.key!, 'get', 'Non-existent Section')

      // Exact-name matching must not select the H1 containing this substring.
      expect(response.success).toBe(false)
      expect(response.isError).toBe(true)
      expect(response.error?.message).toContain('not found')
      const exact = await callManageCRSections('TEST', createdCR.key!, 'get', '# Non-existent Section Test')
      expect(exact.success).toBe(true)
      expect(exact.data).toContain('Basic description.')
    })
  })

  describe('replace Operation', () => {
    it('GIVEN existing CR WHEN replacing section THEN update section completely', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Replace Section Test',
        type: 'Technical Debt',
        content: `## 1. Description

Old description.

## 2. Rationale

Old rationale.

## 3. Implementation Specification

Old implementation.`,
      })

      const newContent = `Completely new rationale for this technical debt:

- Code complexity has become unmanageable
- Performance degradation over time
- Security vulnerabilities in legacy code
- Difficult to onboard new developers

This refactor will address all these concerns by modernizing the architecture.`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'replace',
        'Rationale',
        newContent,
      )

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Updated Section')
      expect(response.data).toContain('The section content has been completely replaced')

      // Verify other sections remain unchanged
      const getDescriptionResponse = await callManageCRSections('TEST', createdCR.key!, 'get', 'Description')
      assertResponseDataIsString(getDescriptionResponse)
      const parsed = parseSectionContentFromMarkdown(getDescriptionResponse.data)
      expect(parsed.content).toContain('Old description')
    })

    it('GIVEN section with header WHEN replacing THEN preserve header format', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Header Format Test',
        type: 'Architecture',
        content: `## 1. Description

Base description.

## 2. Rationale

Base rationale.

## 3. Implementation Specification

Base implementation.`,
      })

      const contentWithHeader = `## New Section Title

This content has a new header.

### Subsection

With subsections.`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'replace',
        'Implementation Specification',
        contentWithHeader,
      )

      expect(response.success).toBe(true)
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Updated Section')
      expect(response.data).toContain('The section content has been completely replaced')
    })
  })

  describe('append Operation', () => {
    it('GIVEN existing CR WHEN appending section THEN add content to end', async () => {
      const originalContent = `## 1. Description

Initial description.

## 2. Rationale

Initial rationale.`

      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Append Section Test',
        type: 'Feature Enhancement',
        content: originalContent,
      })

      const appendContent = `## 3. Additional Section

This is appended content.

### Details

More details here.`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'append',
        '2. Rationale', // Append to the Rationale section
        appendContent,
      )

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Content has been added to the end of the section')
    })

    it('GIVEN appending to existing section WHEN appending THEN add to end of section', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Append to Section Test',
        type: 'Bug Fix',
        content: `## 1. Description

Initial bug description.

## 2. Rationale

Fixing this bug is critical.

## 3. Solution Analysis

Multiple approaches considered.

## 4. Implementation Specification

Implementation details.

## 5. Acceptance Criteria

- Initial criterion 1
- Initial criterion 2`,
      })

      const additionalCriteria = `- Additional criterion 3
- Additional criterion 4
- Additional criterion 5`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'append',
        'Acceptance Criteria',
        additionalCriteria,
      )

      expect(response.success).toBe(true)
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Updated Section')
      expect(response.data).toContain('append')
      expect(response.data).toContain('Content has been added to the end of the section')
    })
  })

  describe('prepend Operation', () => {
    it('GIVEN existing CR WHEN prepending section THEN add content to beginning', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Prepend Section Test',
        type: 'Documentation',
        content: `## 1. Description

Base documentation content.

## 2. Rationale

Documentation needs improvement.

## 3. Solution Analysis

Multiple approaches considered.

## 4. Implementation Specification

Implementation details.

## 5. Acceptance Criteria

- Documentation is clear
- Examples are provided`,
      })

      const prependContent = `## 0. Executive Summary

This is a high-level summary of the documentation changes.

### Key Changes

- Major restructuring
- Updated examples
- Clarified requirements

## 0.1 Motivation

The motivation for these changes...`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'prepend',
        '1. Description', // Prepend to the Description section
        prependContent,
      )

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Updated Section')
      expect(response.data).toContain('prepend')
    })

    it('GIVEN prepending to existing section WHEN prepending THEN add to beginning of section', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Prepend to Section Test',
        type: 'Architecture',
        content: `## 1. Description

Current description content.

### Details

Existing details.

## 2. Rationale

Architecture changes needed.

## 3. Solution Analysis

Multiple approaches considered.

## 4. Implementation Specification

Implementation details.

## 5. Acceptance Criteria

- Architecture is improved
- Performance is maintained`,
      })

      const prependToSection = `**IMPORTANT**: This section has been updated.

Context: The following describes the architectural changes...`

      const response = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'prepend',
        'Description',
        prependToSection,
      )

      expect(response.success).toBe(true)
      assertResponseDataIsString(response)
      expect(response.data).toContain('✅')
      expect(response.data).toContain('Updated Section')
      expect(response.data).toContain('prepend')
    })
  })

  describe('complex Section Operations', () => {
    it('GIVEN hierarchical sections WHEN managing THEN handle nested structure', async () => {
      const hierarchicalContent = `## 1. Description

Top-level description.

### 1.1 Background

Background information.

#### 1.1.1 Historical Context

Historical details.

### 1.2 Scope

Scope details.

## 2. Rationale

Feature enhancement rationale.

## 3. Solution Analysis

Multiple approaches considered.

## 4. Implementation Specification

Implementation details.

## 5. Acceptance Criteria

- Feature works correctly
- Performance is maintained`

      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Hierarchical Sections Test',
        type: 'Feature Enhancement',
        content: hierarchicalContent,
      })

      // Test getting hierarchical section
      const response = await callManageCRSections('TEST', createdCR.key!, 'get', '1.1 Background')
      expect(response.success).toBe(true)
      assertResponseDataIsString(response)
      const parsed = parseSectionContentFromMarkdown(response.data)
      expect(parsed.content).toContain('Background information')
      expect(parsed.content).toContain('Historical Context')

      // Test replacing hierarchical section
      const newBackground = `### 1.1 Updated Background

New background content with updated context.

#### 1.1.1 New Historical Context

Updated historical perspective.`

      const replaceResponse = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'replace',
        '1.1 Background',
        newBackground,
      )

      expect(replaceResponse.success).toBe(true)
      assertResponseDataIsString(replaceResponse)
      expect(replaceResponse.data).toContain('✅')
      expect(replaceResponse.data).toContain('Updated Section')
      expect(replaceResponse.data).toContain('The section content has been completely replaced')
    })
  })

  describe('error Handling', () => {
    it('GIVEN non-existent CR WHEN managing THEN return error', async () => {
      const response = await callManageCRSections('TEST', 'TEST-999', 'list')

      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32000)
      expect(response.error?.message).toContain('not found')
    })

    it('GIVEN non-existent project WHEN managing THEN return error', async () => {
      const response = await callManageCRSections('NONEXISTENT', 'TEST-001', 'list')

      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params for non-existent project
      // Update to match new validation message format
      expect(response.error?.details).toEqual(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ path: ['project'] })]) }))
    })

    it('GIVEN invalid operation WHEN managing THEN return validation error', async () => {
      const response = await mcpClient.callTool('manage_cr_sections', {
        project: 'TEST',
        key: 'TEST-001',
        operation: 'invalid',
      })

      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params for invalid operation value
      expect(response.error?.details).toEqual(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ path: ['operation'] })]) }))
    })

    it('GIVEN missing operation WHEN managing THEN return validation error', async () => {
      const response = await mcpClient.callTool('manage_cr_sections', {
        project: 'TEST',
        key: 'TEST-001',
      })

      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params for missing operation parameter
      // Use partial matching for error message
      expect(response.error?.details).toEqual(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ path: ['operation'] })]) }))
      expect(response.error?.details).toEqual(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ code: 'invalid_union' })]) }))
    })

    it('GIVEN get operation without section WHEN managing THEN return validation error', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Test CR',
        type: 'Documentation',
        content: `## 1. Description

Test description.

## 2. Rationale

Test rationale.`,
      })

      const response = await mcpClient.callTool('manage_cr_sections', {
        project: 'TEST',
        key: createdCR.key!,
        operation: 'get',
      })

      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params for missing section parameter
      // Use partial matching for error message
      expect(response.error?.details).toEqual(expect.objectContaining({ issues: expect.arrayContaining([expect.objectContaining({ path: ['section'] })]) }))
    })
  })

  describe('response Format', () => {
    it('GIVEN successful operation WHEN response THEN include appropriate data', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Response Format Test',
        type: 'Documentation',
        content: `## 1. Description

Test description for response format validation.

## 2. Rationale

Documentation is needed.

## 3. Solution Analysis

Considered multiple options.

## 4. Implementation Specification

Implementation details.

## 5. Acceptance Criteria

- Documentation is complete
- Format is correct`,
      })

      // Test list response format
      const listResponse = await callManageCRSections('TEST', createdCR.key!, 'list')
      expect(listResponse.success).toBe(true)
      expect(listResponse.data).toBeDefined()
      assertResponseDataIsString(listResponse)
      expect(listResponse.data).toContain('📑')
      expect(listResponse.data).toContain('Sections in CR')

      const sections = parseSectionListFromMarkdown(listResponse.data)
      expect(Array.isArray(sections)).toBe(true)
      expect(sections.length).toBeGreaterThan(0)

      // Test get response format
      const getResponse = await callManageCRSections('TEST', createdCR.key!, 'get', 'Description')
      expect(getResponse.success).toBe(true)
      expect(getResponse.data).toBeDefined()
      assertResponseDataIsString(getResponse)
      expect(getResponse.data).toContain('📖')
      expect(getResponse.data).toContain('Section Content from CR')

      const parsedGet = parseSectionContentFromMarkdown(getResponse.data)
      expect(parsedGet.section).toContain('Description')
      expect(parsedGet.content).toBeDefined()

      // Test replace response format
      const replaceResponse = await callManageCRSections(
        'TEST',
        createdCR.key!,
        'replace',
        'Description',
        'New description content',
      )
      expect(replaceResponse.success).toBe(true)
      expect(replaceResponse.data).toBeDefined()
      assertResponseDataIsString(replaceResponse)
      expect(replaceResponse.data).toContain('✅')
      expect(replaceResponse.data).toContain('Updated Section')

      const parsedReplace = parseOperationResultFromMarkdown(replaceResponse.data)
      expect(parsedReplace.section).toBeDefined()
      // Content is not returned in the response
      expect(parsedReplace.content).toBeUndefined()
    })
  })
})
