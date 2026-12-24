/**
 * Generate OpenAPI specification file from JSDoc annotations
 * Run with: bun run openapi:generate.
 *
 * `--check` writes nothing: it exits 1 when the committed `openapi.yaml`
 * differs from what the generator would write.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { swaggerSpec } from '../openapi/config.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function generateOpenAPISpec(check: boolean): Promise<void> {
  const outputPath = path.join(__dirname, '..', 'openapi.yaml')

  try {
    const yamlContent = yaml.dump(swaggerSpec, {
      indent: 2,
      lineWidth: 120,
    })

    if (check) {
      const committed = await fs.readFile(outputPath, 'utf8')
      if (committed !== yamlContent) {
        console.error(`OpenAPI spec is stale: ${outputPath} differs from generator output. Run: bun run openapi:generate`)
        process.exit(1)
      }
      console.log(`OpenAPI spec is up to date: ${outputPath}`)
      return
    }

    await fs.writeFile(outputPath, yamlContent, 'utf8')
    console.log(`OpenAPI spec generated at: ${outputPath}`)
  }
  catch (error) {
    console.error('Failed to generate OpenAPI spec:', error)
    process.exit(1)
  }
}

generateOpenAPISpec(process.argv.includes('--check'))
