import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const directory = path.resolve(root, process.argv[2] ?? 'build')
const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'mod.json'), 'utf8'))
assert.equal(manifest.language, undefined, 'Test the built release, not source')
const tool = path.join(root, 'node_modules/@modlock/win32-x64/bin/modlock.exe')
const child = spawn(tool, ['play', '--sandbox', '--watch=false', '--json', '--ui-port', '0', directory], {
  cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, MODLOCK_NO_UPDATE_CHECK: '1' },
})
let hint = false, settings = false, hold = false, commandSent = false, opened = false
let partial = '', errors = '', failure = ''
const eventKinds = new Set()
const log = path.join(root, '.runtime/hyperline-sandbox.jsonl')
fs.mkdirSync(path.dirname(log), { recursive: true })
fs.writeFileSync(log, '')
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => { failure = 'Timed out waiting for the release UI'; child.stdin.end() }, 90000)
  const hardStop = setTimeout(() => child.kill(), 95000)
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', data => { errors = (errors + data).slice(-2000) })
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', data => {
    partial += data
    const lines = partial.split(/\r?\n/); partial = lines.pop() ?? ''
    for (const line of lines) {
      fs.appendFileSync(log, line + '\n')
      let event
      try { event = JSON.parse(line) } catch { continue }
      for (const key of Object.keys(event.host ?? event)) eventKinds.add(key)
      if (event.host?.failed) { failure = JSON.stringify(event.host.failed); child.stdin.end() }
      const update = event.host?.ui
      if (update?.mod !== manifest.slug) continue
      for (const node of update.change?.set ?? []) {
        hint ||= node.text === 'УДЕРЖИВАЙ TAB — НАСТРОЙКИ'
        settings ||= node.text === 'COUNTERSPELL TRAINER'
        hold ||= node.menu?.mode === 2 || node.menu?.mode === 'MENU_MODE_HOLD'
        opened ||= Number(node.menu?.openRequest ?? 0) > 0
      }
      if (hint && settings && hold && !commandSent) {
        commandSent = true
        // The server command must work without the custom Escape menu too.
        child.stdin.write(JSON.stringify({ command: 'trainer' }) + '\n')
      }
      if (commandSent && opened) child.stdin.end()
    }
  })
  child.once('error', error => { clearTimeout(timer); clearTimeout(hardStop); reject(error) })
  child.once('exit', code => {
    clearTimeout(timer); clearTimeout(hardStop)
    if (failure || code !== 0 || !hint || !settings || !hold || !opened) {
      reject(new Error(`${failure || 'Release UI failed'}: exit=${code}, hint=${hint}, settings=${settings}, hold=${hold}, command=${opened}; events=${[...eventKinds].join(',')}\n${errors}`))
    } else resolve()
  })
})
console.log(`Hyperline sandbox: PASS ${manifest.version}; HUD and hold-Tab menu sent on join, trainer command opens settings without the local addon`)
