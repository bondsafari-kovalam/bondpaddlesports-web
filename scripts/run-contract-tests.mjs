/**
 * npm run test:contract — runs tests/contract/*.test.ts and fails when nothing was actually tested.
 *
 * - Exits non-zero when any test fails, when zero tests passed, or when no test file was discovered.
 * - CONTRACT_REQUIRE_LIVE=1 (use it in staging/CI against a running API) also fails when BOND_API_URL is unset or
 *   when any live test was skipped for want of it, so a "green" run can never mean "nothing ran against the API".
 *   (The opt-in write flow may still be skipped: see tests/contract/live-responses.test.ts.)
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const files = readdirSync('tests/contract').filter((name) => name.endsWith('.test.ts')).map((name) => `tests/contract/${name}`)
if (files.length === 0) {
  console.error('test:contract: no tests/contract/*.test.ts files were found.')
  process.exit(1)
}
const requireLive = process.env.CONTRACT_REQUIRE_LIVE === '1'
if (requireLive && !process.env.BOND_API_URL) {
  console.error('test:contract: CONTRACT_REQUIRE_LIVE=1 but BOND_API_URL is not set.')
  process.exit(1)
}

const results = path.join(tmpdir(), `bond-contract-${process.pid}.tap`)
const run = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=tap', `--test-reporter-destination=${results}`, ...files], { stdio: 'inherit', shell: false })
let tap = ''
try {
  tap = readFileSync(results, 'utf8')
} finally {
  rmSync(results, { force: true })
}
const count = (name) => Number(tap.match(new RegExp(`^# ${name} (\\d+)$`, 'm'))?.[1] ?? 0)
const passed = count('pass')
const skipped = count('skipped')
const failed = count('fail') + count('cancelled')

if (run.status !== 0 || failed > 0) process.exit(run.status || 1)
if (passed === 0) {
  console.error('test:contract: zero tests passed — the contract suite did not test anything.')
  process.exit(1)
}
const liveSkipped = (tap.match(/# SKIP BOND_API_URL not set/g) ?? []).length
if (requireLive && liveSkipped > 0) {
  console.error(`test:contract: CONTRACT_REQUIRE_LIVE=1 but ${liveSkipped} live test(s) were skipped.`)
  process.exit(1)
}
console.log(`test:contract: ${passed} passed, ${skipped} skipped.`)
