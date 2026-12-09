import {
  addBot, Buttons, command, findEntities, followAction, log, onAbilityCast, onDamage, onDamaged,
  onFrame, onInput, onPlayerJoin, onPlayerLeave, onStart, onWorld, precache, removeEntities, serverCommand,
  setRespawnDelay, spawnNpc, watchInput, type Player,
} from 'modlock'
import { apply } from 'modlock/console'
import { heroes, abilityByKey } from './catalog'
import { Trainer } from './trainer'
import { draw } from './menu'
const trainers = new Map<number, Trainer>()
let probe = false, probeStep = 0, probeStart = 0, nextDraw = 0
let probeKey = 'ability_sleep_dagger'
let probePlayer: Player | undefined
let rosterProbe = false
const rosterResults = new Set<string>()
let rosterAttempts = 0
let rosterLastTrial = -1
const trainingObstacles = ['npc_trooper_boss', 'npc_boss_tier2'] as const
let nextCleanup = 0, removedObstacles = 0
let mapProbe = false, mapProbeSpawnedAt = 0, mapProbeInitial = 0
onStart(args => {
  apply({ citadel_trooper_spawn_enabled: false, citadel_neutral_spawn_enabled: false, citadel_allow_duplicate_heroes: true, sv_cheats: true })
  precache({ heroes: heroes.map(h => h.name) })
  watchInput(Buttons.parry)
  rosterProbe = args.includes('roster-probe')
  mapProbe = args.includes('map-probe')
  probe = args.includes('probe') || rosterProbe
  const keyArg = args.find(a => a.startsWith('ability='))
  const indexArg = args.find(a => a.startsWith('drill='))
  if (keyArg && abilityByKey.has(keyArg.slice(8))) probeKey = keyArg.slice(8)
  else if (indexArg) probeKey = ['ability_sleep_dagger', 'citadel_ability_stomp', 'ability_fire_bomb'][Number(indexArg.slice(6))] ?? probeKey
  log('COUNTERSPELL TRAINER 0.3.0-pre.2 —', heroes.length, 'heroes, hold Tab, random modes, timeline')
})
onWorld(() => { nextCleanup = 0; removedObstacles = 0 })
setRespawnDelay(2)
onPlayerJoin(({ connection }) => {
  if (connection.bot) return
  connection.player.seat({ hero: 'hero_wraith', team: 2 })
  const t = new Trainer(connection.player); trainers.set(connection.player.slot, t)
  followAction(connection.player, 'scoreboard', (_, phase) => t.holdMenu(phase === 'pressed'))
})
onPlayerLeave(({ connection }) => { trainers.get(connection.player.slot)?.dispose(); trainers.delete(connection.player.slot) })
onInput((player, pressed) => { if (pressed & Buttons.parry) trainers.get(player.slot)?.parry() })
onAbilityCast(event => { for (const t of trainers.values()) t.cast(event) })
onDamage(hit => { for (const t of trainers.values()) { const result = t.damage(hit); if (result) return result }; return undefined })
onDamaged(hit => { for (const t of trainers.values()) t.damaged(hit) })
command('trainer', player => trainers.get(player.slot)?.openMenu())
command('trainer_start', player => trainers.get(player.slot)?.start())
command('trainer_pause', player => trainers.get(player.slot)?.pause())
command('trainer_here', player => trainers.get(player.slot)?.useCurrentPosition())
onFrame(frame => {
  // Objectives can spawn after the world event; keep the practice map clear.
  // Removal gives no death rewards and does not touch any hero entities.
  if (frame.timeSeconds >= nextCleanup) {
    nextCleanup = frame.timeSeconds + 2
    const removed = trainingObstacles.reduce((sum, name) => sum + (removeEntities(name) ?? 0), 0)
    removedObstacles += removed
    if (removed) log('TRAINER map objectives removed', removed)
  }
  if (mapProbe) {
    if (!mapProbeSpawnedAt && frame.timeSeconds > 2.5) {
      mapProbeInitial = removedObstacles
      const lateTower = spawnNpc({ className: 'npc_trooper_boss', unit: 'npc_boss_tier1', team: 3, position: { x: 0, y: -1600, z: 64 } })
      if (!lateTower) { log('TRAINER MAP FAIL late tower spawn'); mapProbe = false; serverCommand('quit'); return }
      mapProbeSpawnedAt = frame.timeSeconds
    }
    if (mapProbeSpawnedAt && frame.timeSeconds > mapProbeSpawnedAt + 3) {
      const remaining = trainingObstacles.reduce((sum, name) => sum + findEntities(name).length, 0)
      log(mapProbeInitial > 0 && removedObstacles > mapProbeInitial && remaining === 0 ? 'TRAINER MAP PASS' : 'TRAINER MAP FAIL', 'initial', mapProbeInitial, 'total removed', removedObstacles, 'remaining', remaining)
      mapProbe = false; serverCommand('quit'); return
    }
    return
  }
  if (probe && !probePlayer && frame.timeSeconds > 1) {
    probePlayer = addBot({ hero: 'hero_wraith', name: 'Trainer probe player', team: 2 })
    if (probePlayer) {
      const t = new Trainer(probePlayer); t.single(probeKey)
      if (rosterProbe) {
        t.mode = 'six'; t.roster.clear()
        for (const key of ['ability_sleep_dagger', 'citadel_ability_stomp', 'ability_fire_bomb', 'citadel_ability_hook', 'citadel_ability_psychic_lift', 'citadel_ability_static_charge']) {
          const a = abilityByKey.get(key)!; t.roster.set(a.hero, new Set([key]))
        }
        t.minPause = 1.5; t.maxPause = 1.5
      }
      trainers.set(probePlayer.slot, t); probeStart = frame.timeSeconds
    }
  }
  for (const t of trainers.values()) t.frame(frame.timeSeconds)
  if (frame.timeSeconds >= nextDraw) { nextDraw = frame.timeSeconds + .05; for (const t of trainers.values()) if (t.player !== probePlayer) draw(t) }
  if (!probe || !probePlayer) return
  const t = trainers.get(probePlayer.slot)!
  if (probePlayer.pawn()) probePlayer.drive({ facing: { pitch: 0, yaw: 90, roll: 0 }, forward: 0, left: 0, held: 0n, pressed: 0n })
  if (frame.timeSeconds - probeStart > 110) { log('TRAINER PROBE FAIL timeout', t.phase, t.status); probe = false; serverCommand('quit'); return }
  if (rosterProbe) {
    if (probeStep === 0 && t.canStart && t.actors.size === 6 && [...t.actors.values()].every(a => a.ready) && frame.timeSeconds > probeStart + 12) {
      log('TRAINER ROSTER six actors ready'); t.start(); probeStep = 1
    }
    if (t.phase === 'attack' && t.trial?.estimatedImpactAt !== undefined && t.trial.parryAt === undefined && frame.timeSeconds >= t.trial.estimatedImpactAt - .4) { probePlayer.press(Buttons.parry); t.parry() }
    if (t.phase === 'result' && t.trial && t.trial.requestedAt !== rosterLastTrial) {
      rosterLastTrial = t.trial.requestedAt; rosterAttempts++; rosterResults.add(t.selectedKey)
      if (rosterAttempts >= 4) {
        log(rosterResults.size >= 2 && t.successes > 0 && t.actors.size === 6 ? 'TRAINER ROSTER PASS' : 'TRAINER ROSTER FAIL', rosterResults.size, 'abilities', t.successes, 'blocks')
        probe = false; serverCommand('quit')
      }
    }
    return
  }
  if (probeStep === 0 && t.canStart && frame.timeSeconds > probeStart + 12) { t.start(); probeStep = 1 }
  if (probeStep === 1 && t.phase === 'result') {
    if (t.lastResult?.kind !== 'miss') { log('TRAINER PROBE FAIL baseline', probeKey, t.lastResult?.label); probe = false; serverCommand('quit'); return }
    log('TRAINER PROBE baseline hit PASS', probeKey); probeStep = 2
  }
  if (probeStep === 2 && t.phase === 'attack' && t.trial?.estimatedImpactAt !== undefined && frame.timeSeconds >= t.trial.estimatedImpactAt - .4) {
    probePlayer.press(Buttons.parry); t.parry(); probeStep = 3
  }
  if (probeStep === 3 && t.phase === 'result') {
    log(t.lastResult?.kind === 'success' ? 'TRAINER PROBE PASS' : 'TRAINER PROBE FAIL block', probeKey, t.lastResult?.label)
    probe = false; serverCommand('quit')
  }
})
