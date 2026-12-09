import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readJson = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'))
const manifest = readJson('mod.json')
assert.match(manifest.version, /^\d+\.\d+\.\d+-pre\.\d+$/, 'Use a new preview version before preparing Hyperline')
assert.equal(manifest.version, readJson('package.json').version)
assert.equal(manifest.placement, 'dedicatedAllowed', 'Solo training should start on the lobby leader\'s PC')
assert.equal(manifest.map, 'dl_midtown')
assert.equal(manifest.games.length, 1)
const [game] = manifest.games
assert.equal(game.gameId, 'mod-counterspell-trainer', 'Keep the published game ID stable')
assert.equal(game.seating, 'GAME_SEATING_ROTATION')
assert.equal(game.heroes, 'GAME_HEROES_MOD')
assert.equal(game.experimental, true)
assert.ok(!('status' in game), 'Game status is managed on Hyperline')
assert.ok(game.rules.length <= 8 && game.rules.every(rule => rule.length < 200))
assert.ok(game.highlights.length <= 6)
assert.ok(game.screenshots.length <= 8 && game.screenshots.every(s => new URL(s.url).protocol === 'https:' && s.caption.length < 200))

function run(executable, args) {
  const result = spawnSync(executable, args, { cwd: root, stdio: 'inherit', windowsHide: true, env: { ...process.env, MODLOCK_NO_UPDATE_CHECK: '1' } })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${path.basename(executable)} failed (${result.status ?? result.signal})`)
}
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Prepare this release on Windows x64')
const modlock = path.join(root, 'node_modules/@modlock/win32-x64/bin/modlock.exe')
const validation = path.join(root, '.runtime/hyperline-validation')
fs.mkdirSync(validation, { recursive: true })
// The official publisher builds and validates the release. Its archive stays
// local; nothing is sent to Hyperline and no game configuration is installed.
run(modlock, ['publish', '--to', 'archive', '--out', validation])
run(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'])
run(process.execPath, ['--test', 'test/core.test.mjs', 'test/menu-actions.test.mjs', 'test/trainer.test.mjs'])

const built = readJson('build/mod.json')
assert.equal(built.version, manifest.version)
assert.equal(built.placement, manifest.placement)
assert.deepEqual(built.games, manifest.games, 'Publishing metadata must survive the Modlock build')
assert.equal(built.runtime, 'RUNTIME_QUICKJS')
assert.equal(built.entry, 'mod.js')
const bundle = fs.readFileSync(path.join(root, 'build/mod.js'), 'utf8')
for (const localOnly of ['127.0.0.1:27067', 'CounterspellTrainerConnect', 'CounterspellTrainerUiHost', 'hud_escape_menu']) {
  assert.ok(!bundle.includes(localOnly), `Local menu code leaked into the mode: ${localOnly}`)
}

// Copy an explicit set, excluding source maps, logs, launchers and menu VPKs.
const files = ['mod.json', built.entry, 'data/hero-index.json', 'data/validation.json']
assert.deepEqual(fs.readdirSync(path.join(root, 'build/data')).sort(), ['hero-index.json', 'validation.json'])
for (const directory of ['maps', 'native', 'panorama', 'models', 'materials', 'particles']) {
  assert.ok(!fs.existsSync(path.join(root, 'build', directory)), `Review new release content before publishing: ${directory}`)
}
const destination = path.join(root, 'dist/hyperline', manifest.version)
const staged = path.join(destination, 'mod')
fs.mkdirSync(staged, { recursive: true })
function checkSnapshot(directory, prefix = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const name = prefix + entry.name
    assert.ok(!entry.isSymbolicLink(), `Unexpected link in the release snapshot: ${name}`)
    if (entry.isDirectory()) checkSnapshot(path.join(directory, entry.name), name + '/')
    else assert.ok(files.includes(name), `Unexpected file in the release snapshot: ${name}`)
  }
}
checkSnapshot(staged)
const sums = []
for (const name of files) {
  const target = path.join(staged, name)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(path.join(root, 'build', name), target)
  const hash = createHash('sha256').update(fs.readFileSync(target)).digest('hex')
  sums.push(`${hash}  mod/${name}`)
}
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(destination, 'LICENSE'))
fs.copyFileSync(path.join(root, 'third_party/MODLOCK-LICENSE.txt'), path.join(destination, 'MODLOCK-LICENSE.txt'))
for (const name of ['README.ru.md', 'notes.en.md', 'notes.ru.md', 'VALIDATION.md', 'LOCAL-APPROVAL.txt']) {
  fs.copyFileSync(path.join(root, 'release/hyperline', name), path.join(destination, name))
}
fs.writeFileSync(path.join(destination, 'SHA256SUMS.txt'), sums.join('\n') + '\n')
run(process.execPath, ['test/hyperline-smoke.mjs', staged])
console.log(`Hyperline preview ${manifest.version} prepared: ${destination}`)
console.log('No upload performed. From this source project, run npm run publish:hyperline to upload the Draft.')
