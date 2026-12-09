import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const source = fs.readFileSync(new URL('../core.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext } }).outputText
const { resultOf, positionAround, lookAt, pauseDelay, timelineOf, sample, nextChoice } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
const base = { requestedAt: 10, castAt: 10.4, damage: 125 }
test('only an observed item proc counts as success', () => {
  assert.equal(resultOf({ ...base, damage: 0 }, .8).kind, 'unknown')
  assert.equal(resultOf({ ...base, successAt: 11 }, .8).kind, 'success')
})
test('separates failed cast, missing parry, early and late timing', () => {
  assert.equal(resultOf({ requestedAt: 10, damage: 0 }, .8).kind, 'error')
  assert.equal(resultOf({ ...base, impactAt: 11 }, .8).kind, 'miss')
  assert.equal(resultOf({ ...base, impactAt: 11, parryAt: 10 }, .8).kind, 'early')
  assert.equal(resultOf({ ...base, impactAt: 11, parryAt: 11.1 }, .8).kind, 'late')
  assert.equal(resultOf({ ...base, impactAt: 11, parryAt: 10.5 }, .8).kind, 'miss')
})
test('uses the first command as the reaction reference', () => {
  assert.equal(resultOf({ ...base, successAt: 11, parryAt: 10.65 }, .8).reactionMs, 650)
})
test('four directions rotate with the player and retain distance', () => {
  const center = { x: 42, y: -15, z: 300 }
  for (const direction of ['front', 'right', 'back', 'left', 'random']) {
    const point = positionAround(center, 90, 6, direction, () => .7)
    assert.ok(Math.abs(Math.hypot(point.x - center.x, point.y - center.y) - 236.22047244) < .0001)
    assert.equal(point.z, 300)
  }
  assert.ok(positionAround(center, 90, 6, 'front').y > center.y)
  assert.ok(positionAround(center, 90, 6, 'right').x > center.x)
})
test('aim points at the target and timing bounds remain valid', () => {
  assert.deepEqual(lookAt({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }), { pitch: -0, yaw: 0, roll: 0 })
  assert.equal(pauseDelay(4, 2, () => 0), 2)
  assert.equal(pauseDelay(4, 2, () => 1), 4)
  assert.equal(pauseDelay(-2, -1, () => 0), 1.5)
})

test('six-hero sampling has no duplicate and rotation avoids the previous ability', () => {
  const choices = Array.from({ length: 44 }, (_, i) => i)
  const picked = sample(choices, 6, () => .5)
  assert.equal(picked.length, 6)
  assert.equal(new Set(picked).size, 6)
  for (const random of [0, .1, .5, .99]) assert.notEqual(nextChoice(['a', 'b', 'c'], 'b', () => random), 'b')
  assert.equal(nextChoice([], undefined), undefined)
})

test('timeline shows the input window before impact, then freezes on the result', () => {
  const trial = { requestedAt: 10, estimatedImpactAt: 13.25, presses: [12.9], damage: 0 }
  const forecast = timelineOf(trial, 12, .8)
  assert.equal(forecast.confirmed, false)
  assert.ok(forecast.windowStart < forecast.windowEnd)
  assert.equal(forecast.presses[0].color, '#c7c7cd')
  const finished = { ...trial, successAt: 13.25, endedAt: 13.5 }
  const actual = timelineOf(finished, 30, .8)
  assert.equal(actual.confirmed, true)
  assert.equal(actual.elapsed, 3.5)
  assert.equal(actual.presses[0].color, '#75df9b')
  assert.equal(timelineOf({ ...trial, presses: [10], impactAt: 13.25, endedAt: 13.5 }, 30, .8).presses[0].color, '#f27878')
})
