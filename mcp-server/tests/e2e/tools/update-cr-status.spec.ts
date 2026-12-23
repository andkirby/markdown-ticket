/**
 * update_cr_status Tool E2E Tests
 *
 * Phase 2.6: Testing the update_cr_status MCP tool functionality
 * Following TDD RED-GREEN-REFACTOR approach
 *
 * BDD Scenarios:
 * - GIVEN existing CR WHEN updating status THEN success with new status
 * - GIVEN valid status transitions WHEN updating THEN allow all transitions
 * - GIVEN non-existent CR WHEN updating THEN return error
 * - GIVEN invalid status WHEN updating THEN return validation error
 * - GIVEN same status WHEN updating THEN still return success
 * - GIVEN project without CRs WHEN updating THEN return error
 */

import type { MCPResponse } from '../helpers/mcp-client'
import { ProjectSetup } from '../helpers/core/project-setup'
import { MCPClient } from '../helpers/mcp-client'
import { ProjectFactory } from '../helpers/project-factory'
import { TestEnvironment } from '../helpers/test-environment'

describe('update_cr_status', () => {
  let testEnv: TestEnvironment
  let mcpClient: MCPClient
  let projectFactory: ProjectFactory

  beforeEach(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    // Create ALL project structures BEFORE starting MCP client
    // Server discovers projects at startup from the registry
    const projectSetup = new ProjectSetup({ testEnv })
    await projectSetup.createProjectStructure('TEST', 'Test Project')
    await projectSetup.createProjectStructure('EMPTY', 'Empty Project')
    await projectSetup.createProjectStructure('REPO', 'Repo Project', { repository: 'https://github.com/example/test' })
    await projectSetup.createProjectStructure('CRS', 'Project with CRs')
    await projectSetup.createProjectStructure('NOREPO', 'No Repo Project')
    await projectSetup.createProjectStructure('SPEC', 'Special-Project_Test')
    await projectSetup.createProjectStructure('FMT', 'Format Test')
    await projectSetup.createProjectStructure('PERF', 'Performance Test')
    // NOW start MCP client (server will discover all projects from registry)
    mcpClient = new MCPClient(testEnv, { transport: 'stdio' })
    await mcpClient.start()
    // NOW create ProjectFactory with the running mcpClient
    projectFactory = new ProjectFactory(testEnv, mcpClient)
  })

  afterEach(async () => {
    await mcpClient.stop()
    await testEnv.cleanup()
  })

  async function callUpdateCRStatus(projectKey: string, crKey: string, newStatus: string) {
    return await mcpClient.callTool('update_cr_status', {
      project: projectKey,
      key: crKey,
      status: newStatus,
    })
  }

  /**
   * Helper to create test CR content with all required sections
   */
  function createTestCRContent(title: string, description?: string): string {
    return `## 1. Description

${description || `Test CR for ${title}`}

## 2. Rationale

This CR is created for testing purposes to verify the update_cr_status functionality.

## 3. Solution Analysis

The solution involves testing the status update mechanism for CRs in the system.

## 4. Implementation Specification

1. Create test CR with initial status
2. Verify CR can be updated to various statuses
3. Validate status transitions are persisted correctly

## 5. Acceptance Criteria

- [ ] CR status can be updated successfully
- [ ] Status changes are persisted
- [ ] Error handling works for invalid inputs
`
  }

  /**
   * Extract CR key from createCR response
   */
  function extractCRKeyFromResponse(response: MCPResponse): string {
    if (!response.success || !response.data) {
      throw new Error('Failed to create CR')
    }

    // The response contains markdown like: "✅ **Created CR TEST-001**: Title"
    const match = (response.data as string).match(/\*\*Created CR ([A-Z0-9-]+)\*\*:/)
    if (!match) {
      throw new Error('Could not extract CR key from response')
    }

    return match[1]
  }

  /**
   * Extract CR status from createCR response
   */
  function extractCRStatusFromResponse(response: MCPResponse): string {
    if (!response.success || !response.data) {
      throw new Error('Failed to create CR')
    }

    // The response contains "- Status: Proposed"
    const match = (response.data as string).match(/- Status: (.+)/)
    if (!match) {
      throw new Error('Could not extract CR status from response')
    }

    return match[1].trim()
  }

  describe('valid Status Updates', () => {
    it('GIVEN existing CR WHEN updating status THEN success with new status', async () => {
      // Create a CR
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Status Update Test CR',
        type: 'Feature Enhancement',
        status: 'Proposed',
        content: createTestCRContent('Status Update Test CR'),
      })

      expect(createdCR.success).toBe(true)
      const crKey = extractCRKeyFromResponse(createdCR)
      const crStatus = extractCRStatusFromResponse(createdCR)
      expect(crStatus).toBe('Proposed')

      // Update status to Approved
      const response = await callUpdateCRStatus('TEST', crKey, 'Approved')

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()
      const data = response.data as string
      expect(data).toContain('Updated CR')
      expect(data).toContain('Approved')
      expect(data).toContain(crKey)
    })

    it('GIVEN valid status transitions WHEN updating THEN allow all transitions', async () => {
      // Create a CR
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Status Transition Test',
        type: 'Bug Fix',
        status: 'Proposed',
        content: createTestCRContent('Status Transition Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)
      // Test valid status transitions one by one
      // Proposed -> Approved
      let response = await callUpdateCRStatus('TEST', crKey, 'Approved')
      expect(response.success).toBe(true)
      const approvedData = response.data as string
      expect(approvedData).toContain('Updated CR')
      expect(approvedData).toContain('Approved')

      // Approved -> In Progress
      response = await callUpdateCRStatus('TEST', crKey, 'In Progress')
      expect(response.success).toBe(true)
      const inProgressData1 = response.data as string
      expect(inProgressData1).toContain('Updated CR')
      expect(inProgressData1).toContain('In Progress')

      // In Progress -> On Hold
      response = await callUpdateCRStatus('TEST', crKey, 'On Hold')
      expect(response.success).toBe(true)
      const onHoldData = response.data as string
      expect(onHoldData).toContain('Updated CR')
      expect(onHoldData).toContain('On Hold')

      // On Hold -> In Progress
      response = await callUpdateCRStatus('TEST', crKey, 'In Progress')
      expect(response.success).toBe(true)
      const inProgressData2 = response.data as string
      expect(inProgressData2).toContain('Updated CR')
      expect(inProgressData2).toContain('In Progress')

      // In Progress -> Implemented
      response = await callUpdateCRStatus('TEST', crKey, 'Implemented')
      expect(response.success).toBe(true)
      const implementedData = response.data as string
      expect(implementedData).toContain('Updated CR')
      expect(implementedData).toContain('Implemented')
    })

    it('GIVEN same status WHEN updating THEN still return success', async () => {
      // Create a CR
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Same Status Test',
        type: 'Architecture',
        status: 'Approved',
        content: createTestCRContent('Same Status Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)

      // Update to same status (Approved -> Approved)
      const response = await callUpdateCRStatus('TEST', crKey, 'Approved')

      expect(response.success).toBe(true)
      const sameStatusData = response.data as string
      expect(sameStatusData).toContain('Updated CR')
      expect(sameStatusData).toContain('Approved')
    })
  })

  describe('complete Workflow', () => {
    it('GIVEN CR lifecycle WHEN updating through all statuses THEN track changes correctly', async () => {
      // Create CR
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Lifecycle Test CR',
        type: 'Feature Enhancement',
        status: 'Proposed',
        content: createTestCRContent('Lifecycle Test CR'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)

      // Simulate typical CR lifecycle
      const lifecycleSteps = [
        { status: 'Approved', description: 'CR approved for implementation' },
        { status: 'In Progress', description: 'Development started' },
        { status: 'On Hold', description: 'Blocked by dependency' },
        { status: 'In Progress', description: 'Dependency resolved, continuing' },
        { status: 'Implemented', description: 'Implementation complete' },
      ]

      for (const step of lifecycleSteps) {
        const response = await callUpdateCRStatus('TEST', crKey, step.status)

        expect(response.success).toBe(true)
        const lifecycleData = response.data as string
        expect(lifecycleData).toContain('Updated CR')
        expect(lifecycleData).toContain(step.status)
        expect(lifecycleData).toContain(crKey)
      }
    })
  })

  describe('multiple CR Updates', () => {
    it('GIVEN multiple CRs WHEN updating THEN update each independently', async () => {
      // Create multiple CRs
      const cr1 = await projectFactory.createTestCR('TEST', {
        title: 'First CR',
        type: 'Bug Fix',
        status: 'Proposed',
        content: createTestCRContent('First CR'),
      })

      const cr2 = await projectFactory.createTestCR('TEST', {
        title: 'Second CR',
        type: 'Feature Enhancement',
        status: 'Proposed',
        content: createTestCRContent('Second CR'),
      })

      const cr3 = await projectFactory.createTestCR('TEST', {
        title: 'Third CR',
        type: 'Documentation',
        status: 'Proposed',
        content: createTestCRContent('Third CR'),
      })

      const cr1Key = extractCRKeyFromResponse(cr1)
      const cr2Key = extractCRKeyFromResponse(cr2)
      const cr3Key = extractCRKeyFromResponse(cr3)

      // Update each to valid statuses from Proposed
      const response1 = await callUpdateCRStatus('TEST', cr1Key, 'In Progress')
      const response2 = await callUpdateCRStatus('TEST', cr2Key, 'Approved')
      const response3 = await callUpdateCRStatus('TEST', cr3Key, 'Rejected')

      // Verify each update succeeded
      expect(response1.success).toBe(true)
      const data1 = response1.data as string
      expect(data1).toContain('Updated CR')
      expect(data1).toContain('In Progress')
      expect(data1).toContain(cr1Key)

      expect(response2.success).toBe(true)
      const data2 = response2.data as string
      expect(data2).toContain('Updated CR')
      expect(data2).toContain('Approved')
      expect(data2).toContain(cr2Key)

      expect(response3.success).toBe(true)
      const data3 = response3.data as string
      expect(data3).toContain('Updated CR')
      expect(data3).toContain('Rejected')
      expect(data3).toContain(cr3Key)
    })
  })

  describe('status Validation', () => {
    it('GIVEN all valid statuses WHEN updating THEN accept all defined statuses', async () => {
      // Create a CR
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Status Validation Test',
        type: 'Feature Enhancement',
        status: 'Proposed',
        content: createTestCRContent('Status Validation Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)

      // All valid statuses from domain-contracts
      const validStatuses = [
        'Proposed',
        'Approved',
        'In Progress',
        'Implemented',
        'Rejected',
        'On Hold',
        'Partially Implemented',
      ]

      // Test each valid status
      for (const status of validStatuses) {
        // Add delay to avoid rate limiting (5 requests per 1s per tool)
        if (validStatuses.indexOf(status) > 0) {
          await new Promise(resolve => setTimeout(resolve, 300)) // 300ms delay between updates
        }

        const response = await callUpdateCRStatus('TEST', crKey, status)

        expect(response.success).toBe(true)
        const validationData = response.data as string
        expect(validationData).toContain('Updated CR')
        expect(validationData).toContain(status)
        expect(validationData).toContain(crKey)
      }
    })
  })

  describe('error Handling', () => {
    it('GIVEN non-existent CR WHEN updating THEN return tool execution error', async () => {
      const response = await callUpdateCRStatus('TEST', 'TEST-999', 'Approved')

      // Business logic errors (CR not found) are tool execution errors
      // They should return success=false with error object according to MCP spec
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32000) // Server error code
      expect(response.error?.message).toContain('not found')
    })

    it('GIVEN non-existent project WHEN updating THEN return protocol error', async () => {
      const response = await callUpdateCRStatus('NONEXISTENT', 'TEST-001', 'Approved')

      // Invalid project key is a parameter validation error
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params error code
      expect(response.error?.message).toContain('project: Invalid project reference')
    })

    it('GIVEN invalid status WHEN updating THEN return protocol error', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Invalid Status Test',
        type: 'Bug Fix',
        status: 'Proposed',
        content: createTestCRContent('Invalid Status Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)
      const response = await callUpdateCRStatus('TEST', crKey, 'Invalid Status')

      // Invalid status is a parameter validation error (protocol error)
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params error code
      expect(response.error?.message).toContain('status: Invalid option: expected one of "Proposed"')
    })

    it('GIVEN missing project parameter WHEN updating THEN use project extracted from key', async () => {
      const response = await mcpClient.callTool('update_cr_status', {
        key: 'TEST-001',
        status: 'Approved',
      })

      // Server extracts project from key (MDT-121)
      // CR doesn't exist, so we get a tool execution error
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error!.code).toBe(-32000) // Server error for tool execution
      expect(response.error!.message).toContain('not found')
    })

    it('GIVEN missing key parameter WHEN updating THEN return protocol error', async () => {
      const response = await mcpClient.callTool('update_cr_status', {
        project: 'TEST',
        status: 'Approved',
      })

      // Missing required parameter is a protocol error
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params error for missing key parameter
    })

    it('GIVEN missing status parameter WHEN updating THEN return protocol error', async () => {
      const response = await mcpClient.callTool('update_cr_status', {
        project: 'TEST',
        key: 'TEST-001',
      })

      // Missing required parameter is a protocol error
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params error code
      expect(response.error?.message).toContain('status: Invalid option')
    })

    it('GIVEN empty status WHEN updating THEN return protocol error', async () => {
      const response = await mcpClient.callTool('update_cr_status', {
        project: 'TEST',
        key: 'TEST-001',
        status: '',
      })

      // Empty status is a protocol error
      expect(response.success).toBe(false)
      expect(response.error).toBeDefined()
      expect(response.error?.code).toBe(-32602) // Invalid params error code
      expect(response.error?.message).toContain('status: Invalid option')
    })
  })

  describe('status-Specific Behavior', () => {
    it('GIVEN CR rejected WHEN updating to implemented THEN allow re-evaluation', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Rejected to Implemented Test',
        type: 'Feature Enhancement',
        status: 'Proposed',
        content: createTestCRContent('Rejected to Implemented Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)

      // First reject the CR
      const rejectResponse = await callUpdateCRStatus('TEST', crKey, 'Rejected')
      expect(rejectResponse.success).toBe(true)
      const rejectData = rejectResponse.data as string
      expect(rejectData).toContain('Rejected')

      // Then implement it (e.g., after reconsideration)
      const implementResponse = await callUpdateCRStatus('TEST', crKey, 'Implemented')
      expect(implementResponse.success).toBe(true)
      const implementData = implementResponse.data as string
      expect(implementData).toContain('Implemented')
    })

    it('GIVEN CR on hold WHEN updating to in progress THEN allow resumption', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'On Hold Test',
        type: 'Technical Debt',
        status: 'In Progress',
        content: createTestCRContent('On Hold Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)

      // Put CR on hold
      const holdResponse = await callUpdateCRStatus('TEST', crKey, 'On Hold')
      expect(holdResponse.success).toBe(true)
      const holdData = holdResponse.data as string
      expect(holdData).toContain('On Hold')

      // Resume work
      const resumeResponse = await callUpdateCRStatus('TEST', crKey, 'In Progress')
      expect(resumeResponse.success).toBe(true)
      const resumeData = resumeResponse.data as string
      expect(resumeData).toContain('In Progress')
    })
  })

  describe('response Format', () => {
    it('GIVEN successful update WHEN response THEN include updated CR data', async () => {
      const createdCR = await projectFactory.createTestCR('TEST', {
        title: 'Response Format Test',
        type: 'Documentation',
        status: 'Proposed',
        priority: 'High',
        content: createTestCRContent('Response Format Test'),
      })

      const crKey = extractCRKeyFromResponse(createdCR)
      const response = await callUpdateCRStatus('TEST', crKey, 'Approved')

      expect(response.success).toBe(true)
      expect(response.data).toBeDefined()

      // Response should be markdown with CR info
      const formatData = response.data as string
      expect(formatData).toContain('Updated CR')
      expect(formatData).toContain(crKey)
      expect(formatData).toContain('Approved')
      expect(formatData).toContain('Response Format Test')
    })
  })
})
