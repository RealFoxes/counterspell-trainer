import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const compile = (file, replace = {}) => {
  let code = ts.transpileModule(fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, jsxImportSource: 'modlock' } }).outputText
  for (const [name, url] of Object.entries(replace)) code = code.replaceAll(`from '${name}'`, `from '${url}'`).replaceAll(`from "${name}"`, `from "${url}"`)
  return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
}
const coreUrl = compile('core.ts'), catalogUrl = compile('catalog.ts')
const mockUrl = 'data:text/javascript;base64,' + Buffer.from(`
export const Buttons = { ability1:1n,ability2:2n,ability3:4n,ultimate:8n,attack:16n };
export const Layers = { solid:1n, playerClip:2n };
export const addBot = () => undefined, ground = () => undefined, trace = () => undefined, log = () => {}, modifiers = () => [];
export const show = (p, tree) => { globalThis.__trainerScreen = tree };
export const jsx = (type, props, key) => typeof type === 'function' ? type(props) : ({type,props,key}); export const jsxs=jsx;
`).toString('base64')
const trainerUrl = compile('trainer.ts', { modlock: mockUrl, './catalog': catalogUrl, './core': coreUrl })
const { Trainer } = await import(trainerUrl)
const { heroes, abilities } = await import(catalogUrl)
const timelineUrl = compile('timeline.tsx', { 'modlock/jsx-runtime': mockUrl, './catalog': catalogUrl, './core': coreUrl })
const menuUrl = compile('menu.tsx', { modlock: mockUrl, 'modlock/jsx-runtime': mockUrl, './catalog': catalogUrl, './core': coreUrl, './timeline': timelineUrl })
const { draw } = await import(menuUrl)
const player = { slot: 42, pawn: () => undefined }

test('catalog contains all four slots, passives are locked, known drills are enabled', () => {
  assert.equal(heroes.length, 44)
  assert.equal(abilities.length, heroes.length * 4)
  assert.equal(new Set(abilities.map(a => a.key)).size, abilities.length)
  for (const a of abilities.filter(a => a.activation === 'PASSIVE')) assert.ok(a.lock)
  for (const key of ['ability_sleep_dagger', 'citadel_ability_stomp', 'ability_fire_bomb']) assert.equal(abilities.find(a => a.key === key).lock, '')
})
test('custom roster enforces six slots and every ability can be toggled independently', () => {
  const t = new Trainer(player)
  for (const h of heroes) t.addHero(h.name)
  assert.equal(t.roster.size, 6)
  const key = [...t.roster.values()][0].values().next().value
  const hero = abilities.find(a => a.key === key).hero
  t.toggleAbility(key); assert.equal(t.roster.get(hero).has(key), false)
  t.toggleAbility(key); assert.equal(t.roster.get(hero).has(key), true)
  const passive = abilities.find(a => a.activation === 'PASSIVE')
  t.toggleAbility(passive.key); assert.ok(!t.pool.includes(passive.key))
  t.removeHero(hero); assert.ok(!t.roster.has(hero))
})
test('random-six and full-random initialize different complete pools', () => {
  const t = new Trainer(player)
  t.setMode('six'); assert.equal(t.roster.size, 6)
  t.setMode('full'); assert.equal(t.roster.size, heroes.length)
  assert.equal(t.pool.length, abilities.filter(a => !a.lock).length)
})
test('holding Tab suspends a running drill, releasing it resumes; explicit pause persists', () => {
  const t = new Trainer(player); t.itemEntity = 1; t.running = true
  t.holdMenu(true); assert.equal(t.running, false)
  t.holdMenu(false); assert.equal(t.running, true)
  t.holdMenu(true); t.pause(); t.holdMenu(false); assert.equal(t.running, false)
})
test('an absent actor cannot leave a trial running forever', () => {
  const t = new Trainer(player); t.running = true; t.phase = 'attack'; t.trial = { requestedAt: 0, damage: 0 }
  t.frame(30)
  assert.equal(t.trial.endedAt, 30)
  assert.equal(t.running, false)
})
test('closed menu has no large visible opener, hold behavior and compact Tab hint are retained', () => {
  const t = new Trainer(player)
  draw(t)
  const children = globalThis.__trainerScreen.props.children
  const menu = children.find(c => c?.type === 'menu')
  assert.equal(menu.props.mode, 'hold')
  assert.equal(menu.props.openLabel, '')
  assert.equal(menu.props.openRequest, 0)
  assert.equal(children[0].props.style.width, 295)
})
