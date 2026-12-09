import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const runtime = path.join(root, '.runtime')
fs.mkdirSync(runtime, { recursive: true })
const config = JSON.parse(fs.readFileSync(path.join(runtime, 'tools.json'), 'utf8').replace(/^\uFEFF/, ''))
const log = fs.createWriteStream(path.join(runtime, 'launcher.log'), { flags: 'a' })
let ready = false, failure = '', child
const control = createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/stop' && req.headers['x-trainer-control'] === 'stop') {
    res.end('stopping'); stop(); return
  }
  if (req.method !== 'GET' || req.url !== '/health') { res.writeHead(404); res.end(); return }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ ready, failure, root, pid: process.pid, serverPid: child?.pid }))
})
control.once('error', err => { log.write(String(err) + '\n'); process.exit(1) })
control.listen(27068, '127.0.0.1', () => {
  child = spawn(config.modlock, ['play', '--no-game', '--watch=false', '--json', '--port', '27067'], {
    cwd: root, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, MODLOCK_NO_UPDATE_CHECK: '1' },
  })
  // Keep stdin open: the CLI treats EOF as a request to stop the server.
  let partial = ''
  child.stdout.on('data', data => {
    log.write(data); partial += data.toString()
    const lines = partial.split(/\r?\n/); partial = lines.pop() ?? ''
    for (const line of lines) if (/server ready on dl_midtown/.test(line) || /"ready"\s*:/.test(line)) ready = true
  })
  child.stderr.on('data', data => log.write(data))
  child.on('error', err => { failure = String(err); log.write(failure + '\n') })
  child.on('exit', (code, signal) => {
    ready = false; failure = `Modlock exited: ${code ?? signal}`
    log.write(failure + '\n'); control.close(); process.exitCode = code || 0
  })
  fs.writeFileSync(path.join(runtime, 'host.pid'), String(process.pid))
})
function stop() { child?.stdin.end(); setTimeout(() => { child?.kill(); process.exit() }, 5000).unref(); control.close() }
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
