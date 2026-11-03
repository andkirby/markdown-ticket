#!/usr/bin/env bun
/** Emit a native consumer's identity beside its compiled entrypoint, after compilation. */
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { BuildIdentitySchema } from '@mdt/domain-contracts'
import { captureBuildIdentity } from '@mdt/shared/utils/buildIdentity.node.js'

const component = BuildIdentitySchema.shape.component.parse(process.argv[2])
const destination = process.argv[3]
if (!destination)
  throw new Error('Usage: write-build-identity.ts <component> <output.json>')
const output = resolve(destination)
const identity = captureBuildIdentity(component, fileURLToPath(new URL('..', import.meta.url)))
mkdirSync(dirname(output), { recursive: true })
const temporary = `${output}.${process.pid}.tmp`
writeFileSync(temporary, `${JSON.stringify(identity, null, 2)}\n`)
renameSync(temporary, output)
