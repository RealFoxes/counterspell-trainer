import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tool = path.join(root, 'node_modules/@modlock/win32-x64/bin/modlock.exe')
fs.mkdirSync(path.join(root, 'logs'), { recursive: true })
const args = process.argv.slice(2)
const keepGoing = args.includes('--continue')
const targets = args.filter(a => a !== '--continue')
if (!targets.length) targets.push('0', '1', '2')
let failures = 0
for (const index of targets) {
  if (!/^[a-zA-Z0-9_]+$/.test(index)) throw new Error('Invalid ability key')
  const probeArguments = index === 'roster' ? ['roster-probe'] : ['probe', /^\d+$/.test(index) ? `drill=${index}` : `ability=${index}`]
  const output = await new Promise((resolve, reject) => {
    const child = spawn(tool, ['play', '--no-game', '--watch=false', '--json', '--port', '27067', '--', ...probeArguments], { cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, MODLOCK_NO_UPDATE_CHECK: '1' } })
    let text = ''
    const timeout = setTimeout(() => { child.stdin.end(); reject(new Error(`Drill ${index} timed out`)) }, 120000)
    child.stdout.on('data', data => { text += data; if (/TRAINER (PROBE|ROSTER)/.test(String(data))) process.stdout.write(data) })
    child.stderr.on('data', data => { text += data })
    child.on('error', reject)
    child.on('exit', () => { clearTimeout(timeout); fs.writeFileSync(path.join(root, 'logs', `probe-${index}.jsonl`), text); resolve(text) })
  })
  const pass = index === 'roster' ? 'TRAINER ROSTER PASS' : 'TRAINER PROBE PASS'
  if (!output.includes(pass) || /TRAINER (PROBE|ROSTER) FAIL/.test(output) || output.includes('TypeError:')) {
    console.error(`Drill ${index}: FAIL; see logs/probe-${index}.jsonl`); failures++; process.exitCode = 1; if (!keepGoing) break
  } else {
    console.log(`Drill ${index}: PASS`)
  }
}
console.log(`Integration: ${targets.length - failures} passed, ${failures} failed`)
