import type { StructuredOutputOptions } from '../output/structured.js'
import { cliBuildIdentity } from '../buildIdentity.js'
import { formatBuildIdentity } from '../output/formatter.js'
import { getOutputFormat, writeStructuredSuccess } from '../output/structured.js'

export function versionAction(options: StructuredOutputOptions = {}): void {
  const format = getOutputFormat(options)
  if (format !== 'human') {
    writeStructuredSuccess(format, 'version', { build: cliBuildIdentity })
    return
  }
  console.log(formatBuildIdentity(cliBuildIdentity))
}
