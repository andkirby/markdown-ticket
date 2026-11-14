// bun docs/CRs/MDT-279/poc/compare-current.ts > /tmp/mdt-279-evidence/current-fixtures.json
import cases from './cases.mjs'
import { checkModuleBoundaries } from '../../../../scripts/check-module-boundaries'

const aliases = {
  '@/*': ['frontend/src/*'],
  '@mdt/shared/*': ['shared/*'],
  '@mdt/domain-contracts': ['domain-contracts/src/index.ts'],
}
const results = cases.map(fixture => ({
  name: fixture.name,
  default: checkModuleBoundaries(fixture.sources),
  frontendAliases: checkModuleBoundaries(fixture.sources, [], aliases),
}))
console.log(JSON.stringify(results, null, 2))
