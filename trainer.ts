import {
  addBot, Buttons, ground, Layers, log, modifiers, type Player, type Vector, trace,
  type AbilityCastEvent, type DamageEvent, type DamagedEvent, type DamageResult,
} from 'modlock'
import { heroes, heroByName, abilityByKey, spellParrySeconds, type AbilitySpec } from './catalog'
import { lookAt, nextChoice, pauseDelay, positionAround, resultOf, sample, type Direction, type Result, type TrainingMode, type Trial } from './core'

const zero = { x: 0, y: 0, z: 0 }
const itemName = 'upgrade_counterspell', parryName = 'citadel_ability_melee_parry'
const keys = [Buttons.ability1, Buttons.ability2, Buttons.ability3, Buttons.ultimate]
interface Actor { player: Player; hero: string; createdAt: number; entity: number; ready: boolean; usedAt: number }
interface Driver { pressedAt: number; confirmed: boolean; held: boolean; second: boolean; shot: boolean }

export class Trainer {
  readonly player: Player
  readonly roster = new Map<string, Set<string>>()
  readonly actors = new Map<string, Actor>()
  readonly unavailable = new Map<string, string>()
  mode: TrainingMode = 'custom'
  query = ''
  uiRevision = 0
  direction: Direction = 'random'
  distance = 6
  minPause = 2
  maxPause = 4
  hints = true
  running = false
  menuHeld = false
  openRequest = 0
  phase: 'loading' | 'idle' | 'preparing' | 'waiting' | 'attack' | 'result' = 'loading'
  status = 'Подготовка героя…'
  selectedKey = 'ability_sleep_dagger'
  trial?: Trial
  lastResult?: Result
  history: { title: string; result: Result }[] = []
  successes = 0
  failures = 0
  skipped = 0
  streak = 0
  bestStreak = 0
  now = 0
  due = 0
  center?: Vector
  actualDistance = 6
  private humanEntity = 0
  private itemEntity = 0
  private spawnAt = 0
  private pollAt = 0
  private healAt = 0
  private prepareAt = 0
  private nextCreateAt = 0
  private cooldownBefore = 0
  private driver?: Driver
  private failuresByKey = new Map<string, number>()
  private calibration = new Map<string, number>()
  private resumeAfterMenu = false
  constructor(player: Player) {
    this.player = player
    for (const key of ['ability_sleep_dagger', 'citadel_ability_stomp', 'ability_fire_bomb']) {
      const a = abilityByKey.get(key); if (a) this.roster.set(a.hero, new Set([key]))
    }
  }
  get ability(): AbilitySpec { return abilityByKey.get(this.selectedKey)! }
  get actor(): Actor | undefined { return this.actors.get(this.ability.hero) }
  get bot(): Player | undefined { return this.actor?.player }
  get attempts(): number { return this.successes + this.failures }
  get pool(): string[] {
    return [...this.roster.values()].flatMap(s => [...s]).filter(k => !abilityByKey.get(k)?.lock && !this.unavailable.has(k))
  }
  get canStart(): boolean { return this.itemEntity !== 0 && this.pool.length > 0 }
  touch(): void { this.uiRevision++ }

  setMode(mode: TrainingMode): void {
    this.configure()
    this.mode = mode; this.roster.clear(); this.unavailable.clear()
    const available = heroes.filter(h => h.abilities.some(a => !a.lock))
    const picks = mode === 'six' ? sample(available, 6) : mode === 'full' ? available : heroes.filter(h => ['hero_haze', 'hero_dynamo', 'hero_inferno'].includes(h.name))
    for (const hero of picks) this.roster.set(hero.name, new Set(hero.abilities.filter(a => !a.lock).map(a => a.key)))
    this.trimActors()
  }
  addHero(name: string): void {
    const hero = heroByName.get(name)
    if (!hero || this.roster.has(name)) return
    if (this.mode !== 'full' && this.roster.size >= 6) { this.status = 'В наборе уже 6 героев'; return }
    this.configure(); this.roster.set(name, new Set(hero.abilities.filter(a => !a.lock).map(a => a.key)))
  }
  removeHero(name: string): void {
    this.configure(); this.roster.delete(name)
    const actor = this.actors.get(name); actor?.player.removeBot(); this.actors.delete(name)
  }
  toggleAbility(key: string): void {
    const a = abilityByKey.get(key); if (!a || a.lock) return
    this.configure()
    const selected = this.roster.get(a.hero); if (!selected) return
    if (this.unavailable.has(key)) { this.unavailable.delete(key); this.failuresByKey.delete(key); selected.add(key) }
    else if (selected.has(key)) selected.delete(key)
    else selected.add(key)
  }
  single(key: string): void {
    const a = abilityByKey.get(key); if (!a) return
    this.configure(); this.mode = 'custom'; this.roster.clear(); this.roster.set(a.hero, new Set([key])); this.selectedKey = key; this.direction = 'front'; this.trimActors()
  }
  private configure(): void {
    this.touch()
    if (this.driver && /TOGGLE/.test(this.ability.activation)) this.bot?.press(keys[this.ability.slot]!)
    this.running = false; this.trial = undefined; this.driver = undefined; this.phase = 'idle'; this.status = 'Настройки изменены'
    for (const actor of this.actors.values()) this.stopActor(actor)
  }
  holdMenu(held: boolean): void {
    if (held === this.menuHeld) return
    this.menuHeld = held
    if (held) { this.resumeAfterMenu = this.running; this.configure() }
    else if (this.resumeAfterMenu) { this.resumeAfterMenu = false; this.start() }
  }
  start(): void {
    if (!this.canStart) { this.status = this.pool.length ? 'Подготовка героя…' : 'Включи хотя бы одну способность'; return }
    if (this.menuHeld) { this.resumeAfterMenu = true; this.status = 'Отпусти Tab, чтобы начать'; return }
    this.running = true; this.trial = undefined; this.phase = 'preparing'; this.prepareAt = this.now
    this.due = Math.max(this.now + 1, this.spawnAt + 10); this.status = 'Подготовка следующего противника'
    this.pickNext()
  }
  pause(): void { this.resumeAfterMenu = false; this.configure(); this.status = 'Пауза' }
  openMenu(): void { this.pause(); this.openRequest++ }
  resetStats(): void { this.successes = this.failures = this.skipped = this.streak = this.bestStreak = 0; this.lastResult = undefined; this.history = [] }
  useCurrentPosition(): void {
    const pawn = this.player.pawn(); if (!pawn) return
    this.configure(); this.center = { ...pawn.position }; this.status = 'Место тренировки сохранено'
  }
  dispose(): void { for (const a of this.actors.values()) a.player.removeBot(); this.actors.clear() }
  frame(now: number): void {
    this.now = now
    // Resolve the attempt even if an actor dies, unloads or fails to respawn.
    if (this.running && this.phase === 'attack' && this.trial && now - this.trial.requestedAt > this.timeout()) this.finish()
    const pawn = this.player.pawn()
    if (!pawn || !pawn.hero || pawn.health <= 0) {
      if (this.running) { this.running = false; this.phase = 'loading'; this.status = 'Ожидание возрождения' }
      return
    }
    if (pawn.entity !== this.humanEntity) {
      this.humanEntity = pawn.entity; this.itemEntity = 0; this.running = false; this.trial = undefined; this.phase = 'loading'; this.spawnAt = now
      this.center ??= this.findArena() ?? { ...pawn.position }
      this.player.teleport(this.center, { pitch: 0, yaw: 90, roll: 0 }, zero)
    }
    if (!this.itemEntity && now >= this.pollAt) {
      this.pollAt = now + .5; this.player.giveItem(itemName)
      this.itemEntity = this.player.abilities().find(a => a.name === itemName)?.entity ?? 0
      if (this.itemEntity) { this.phase = 'idle'; this.status = 'Удерживай Tab для настройки'; log('TRAINER item ready', this.itemEntity) }
    }
    if (!this.itemEntity) return
    this.prepareActors()
    if (!this.running) {
      if (now > this.healAt) { this.healAt = now + 1; this.player.heal(10000) }
      return
    }
    if (this.phase === 'preparing') {
      const actor = this.ensureActor(this.ability.hero)
      if (actor?.ready) { this.phase = 'waiting'; this.due = Math.max(this.due, now + .5); this.status = 'Следующая атака' }
      else if (now - this.prepareAt > 20) { this.heroUnavailable(this.ability.hero, 'Герой не загрузился'); this.next() }
    }
    if (this.phase === 'waiting' && now >= this.due) this.attack()
    const trial = this.trial
    if (this.phase === 'attack' && trial) {
      this.driveAttack()
      if (now >= this.pollAt) {
        this.pollAt = now + .03
        const item = this.player.abilities().find(a => a.entity === this.itemEntity)
        const effects = modifiers(pawn.entity)
        const proc = effects.some(m => m.ability === this.itemEntity && /modifier_active/.test(m.name) && m.age < .25)
        if ((item && item.cooldownEnd > Math.max(this.cooldownBefore + .1, now + .1)) || proc) trial.successAt ??= now
        const enemy = this.bot?.pawn()
        // Crowd control without damage still counts as a real impact.
        if (trial.castAt !== undefined && enemy && effects.some(m => m.caster === enemy.entity && m.age < Math.min(.15, now - trial.requestedAt))) trial.impactAt ??= now
      }
      const ended = trial.successAt ?? trial.impactAt
      if (ended !== undefined && now - ended > .18) this.finish()
    }
    if (this.phase === 'result' && now >= this.due) this.next()
  }
  parry(): void {
    if (this.phase !== 'attack' || !this.trial) return
    this.trial.parryAt ??= this.now
    if ((this.trial.presses?.length ?? 0) < 20) this.trial.presses?.push(this.now)
  }
  cast(event: AbilityCastEvent): void {
    if (this.phase !== 'attack' || !this.trial || event.player.slot !== this.bot?.slot) return
    if (event.name !== this.ability.key && event.slot !== this.ability.slot) return
    this.trial.castAt ??= this.now; this.status = 'Способность применена'
    log('TRAINER cast', this.ability.key, this.now)
  }
  damage(hit: DamageEvent): DamageResult | undefined {
    const pawn = this.player.pawn()
    for (const actor of this.actors.values()) if (hit.victim === actor.player.pawn()?.entity) return { block: true }
    if (hit.victim !== pawn?.entity) return undefined
    const actor = this.actor?.player.pawn()
    if (!this.running || this.phase !== 'attack' || hit.attacker !== actor?.entity) return { block: true }
    const source = this.bot?.abilities().find(a => a.entity === hit.ability)
    if (source && source.slot > 3 && !this.ability.shoot) return { block: true }
    return { amount: Math.min(hit.amount, Math.max(1, pawn.health - 1)) }
  }
  damaged(hit: DamagedEvent): void {
    if (!this.trial || this.phase !== 'attack') return
    if (hit.victim === this.player.pawn()?.entity && hit.attacker === this.bot?.pawn()?.entity && hit.healthLost > 0) {
      this.trial.impactAt ??= this.now; this.trial.damage += hit.healthLost
    }
  }
  private ensureActor(hero: string): Actor | undefined {
    let actor = this.actors.get(hero)
    if (actor) return actor
    if (this.now < this.nextCreateAt) return undefined
    this.nextCreateAt = this.now + .5
    if (this.actors.size >= 6) {
      const oldest = [...this.actors.values()].filter(a => a.hero !== this.ability.hero).sort((a, b) => a.usedAt - b.usedAt)[0]
      if (!oldest) return undefined
      oldest.player.removeBot(); this.actors.delete(oldest.hero)
    }
    const pawn = this.player.pawn(); if (!pawn) return undefined
    const bot = addBot({ hero, name: heroByName.get(hero)?.title ?? 'Opponent', team: pawn.team === 2 ? 3 : 2 })
    if (!bot) return undefined
    actor = { player: bot, hero, createdAt: this.now, entity: 0, ready: false, usedAt: this.now }
    this.actors.set(hero, actor)
    return actor
  }
  private prepareActors(): void {
    for (const [name, actor] of this.actors) {
      if (!actor.ready && this.now - actor.createdAt > 18) { this.heroUnavailable(name, 'Герой недоступен в текущей сборке'); actor.player.removeBot(); this.actors.delete(name) }
    }
    // Only one model begins loading at a time; all six chosen heroes remain present.
    if (this.mode !== 'full' && ![...this.actors.values()].some(a => !a.ready)) {
      const missing = [...this.roster.keys()].find(h => !this.actors.has(h) && [...this.roster.get(h)!].some(k => !this.unavailable.has(k)))
      if (missing) this.ensureActor(missing)
    }
    for (const actor of this.actors.values()) {
      const pawn = actor.player.pawn()
      if (!pawn?.hero) continue
      if (pawn.health <= 0) { if (this.now - actor.createdAt > 2) { actor.player.respawn(); actor.createdAt = this.now }; continue }
      if (actor.entity !== pawn.entity) { actor.entity = pawn.entity; actor.ready = false }
      if (!actor.ready && this.now - actor.createdAt > .5) {
        const owned = actor.player.abilities()
        const expected = heroByName.get(actor.hero)?.abilities ?? []
        if (!expected.some(a => owned.some(o => o.name === a.key))) continue
        for (const a of expected) if (!a.lock) actor.player.setAbility({ ability: a.key, upgrades: 1 })
        this.stopActor(actor); actor.ready = true; this.parkActor(actor)
        log('TRAINER opponent ready', actor.hero)
      }
    }
  }
  private stopActor(actor: Actor): void {
    const enemy = actor.player.pawn(), pawn = this.player.pawn()
    if (enemy && pawn) actor.player.drive({ facing: lookAt(enemy.eyePosition, pawn.eyePosition), forward: 0, left: 0, held: 0n, pressed: 0n })
  }
  private parkActor(actor: Actor): void {
    const pawn = this.player.pawn(); if (!pawn) return
    const index = [...this.actors.keys()].indexOf(actor.hero)
    const desired = positionAround(this.center ?? pawn.position, 90 + index * 60, 8, 'front')
    const floor = ground(desired, { above: 200, below: 500 })
    if (floor) actor.player.teleport({ ...floor, z: floor.z + 5 }, lookAt(floor, pawn.position), zero)
  }
  private trimActors(): void { for (const [name, actor] of this.actors) if (!this.roster.has(name)) { actor.player.removeBot(); this.actors.delete(name) } }
  private pickNext(): boolean {
    const next = nextChoice(this.pool, this.selectedKey)
    if (!next) { this.pause(); this.status = 'Нет включённых способностей'; return false }
    this.selectedKey = next; this.prepareAt = this.now; this.phase = 'preparing'; this.driver = undefined
    return true
  }
  private next(): void {
    if (!this.running) return
    this.player.heal(10000); this.pickNext(); this.due = this.now + pauseDelay(this.minPause, this.maxPause)
  }
  private refresh(): void {
    this.player.heal(10000); this.player.restoreStamina(); this.player.refreshAbility(itemName); this.player.refreshAbility(parryName)
    const bot = this.bot; if (!bot) return
    bot.heal(10000); bot.refreshAbility(this.ability.key)
    const owned = bot.abilities().find(a => a.name === this.ability.key)
    if (owned && (owned.rechargeEnd > 0 || owned.charges > 0)) bot.setAbility({ ability: owned.name, charges: Math.max(1, owned.charges), rechargeEnd: 0, cooldownEnd: 0 })
  }
  private attack(): void {
    const actor = this.actor, pawn = this.player.pawn(), enemy = this.bot?.pawn()
    if (!actor?.ready || !pawn || !enemy) { this.phase = 'preparing'; this.prepareAt = this.now; return }
    if (!this.placeBot()) { this.status = 'Нет свободной позиции — измени место или дистанцию'; this.due = this.now + 1; return }
    this.refresh(); actor.usedAt = this.now
    this.cooldownBefore = this.player.abilities().find(a => a.name === itemName)?.cooldownEnd ?? 0
    const learned = this.calibration.get(this.calibrationKey())
    const predicted = learned ?? this.estimate()
    this.trial = { key: this.selectedKey, requestedAt: this.now, damage: 0, presses: [], estimatedImpactAt: this.now + predicted, calibrated: learned !== undefined }
    this.driver = { pressedAt: this.now, confirmed: false, held: this.ability.hold > 0, second: false, shot: false }
    this.phase = 'attack'; this.status = 'Атака'; this.pollAt = this.now
    const moved = this.bot!.pawn()!
    const aim = this.aimAt(moved.eyePosition, pawn.position)
    this.bot!.drive({ facing: aim, forward: this.ability.move ? 1 : 0, left: 0, held: this.ability.hold > 0 ? keys[this.ability.slot]! : 0n, pressed: keys[this.ability.slot]! })
    log('TRAINER attack', this.selectedKey, this.now)
  }
  private driveAttack(): void {
    const driver = this.driver, enemy = this.bot?.pawn(), pawn = this.player.pawn(), t = this.trial
    if (!driver || !enemy || !pawn || !this.bot || !t) return
    const elapsed = this.now - driver.pressedAt
    if (this.ability.confirm && !driver.confirmed && elapsed > .18) { this.bot.press(Buttons.attack); driver.confirmed = true }
    if (driver.held && elapsed > this.ability.hold) {
      driver.held = false
      this.bot.drive({ facing: this.aimAt(enemy.eyePosition, pawn.position), forward: this.ability.move ? 1 : 0, left: 0, held: 0n, pressed: 0n })
      if (this.ability.activation === 'HOLD_TOGGLE') this.bot.press(keys[this.ability.slot]!)
    }
    if (this.ability.secondPress && !driver.second && elapsed > .9) { this.bot.press(keys[this.ability.slot]!); driver.second = true }
    if (this.ability.shoot && !driver.shot && elapsed > .8) { this.bot.press(Buttons.attack); driver.shot = true }
    if (this.ability.move && elapsed > 1.1) this.stopActor(this.actor!)
  }
  private aimAt(from: Vector, point: Vector) {
    const groundTarget = /GROUND|POINT|CURSOR/.test(this.ability.target)
    return lookAt(from, { ...point, z: point.z + (groundTarget ? 4 : 40) })
  }
  private placeBot(): boolean {
    const pawn = this.player.pawn(), enemy = this.bot?.pawn(); if (!pawn || !enemy || !this.bot) return false
    this.actualDistance = Math.min(this.distance, this.ability.maxDistance)
    const options: Direction[] = this.direction === 'random' ? sample(['front', 'right', 'back', 'left'] as Direction[], 4) : [this.direction]
    for (const direction of options) {
      const desired = positionAround(pawn.position, pawn.eyeAngles.yaw, this.actualDistance, direction)
      const floor = ground(desired, { above: 130, below: 350 })
      if (!floor || Math.abs(floor.z - pawn.position.z) > 90) continue
      const target = { ...floor, z: floor.z + 4 + this.ability.elevation }
      const hit = trace({ start: { ...target, z: target.z + 45 }, end: { ...pawn.position, z: pawn.position.z + 45 }, layers: Layers.solid | Layers.playerClip, ignore: [pawn.entity, enemy.entity] })
      if (hit && (hit.startSolid || Math.hypot(hit.position.x - pawn.position.x, hit.position.y - pawn.position.y) > 50)) continue
      this.bot.teleport(target, lookAt(target, pawn.position), zero); return true
    }
    return false
  }
  private calibrationKey(): string { return this.selectedKey + ':' + Math.round(this.actualDistance) }
  private estimate(): number {
    const a = this.ability
    return Math.max(.15, a.castDelay + (a.confirm ? .18 : 0) + a.hold + a.effectDelay + (a.projectileSpeed > 0 ? this.actualDistance * 39.37007874 / a.projectileSpeed : .12) + (a.secondPress ? .9 : 0))
  }
  private timeout(): number { return Math.max(5, Math.min(14, this.estimate() + this.ability.duration + 2)) }
  private noteUnavailable(key: string, message: string): void { this.unavailable.set(key, message); this.status = message; this.touch() }
  private heroUnavailable(hero: string, message: string): void {
    for (const ability of heroByName.get(hero)?.abilities ?? []) if (!ability.lock) this.noteUnavailable(ability.key, message)
  }
  private finish(): void {
    if (!this.trial || this.phase !== 'attack') return
    const trial = this.trial; trial.endedAt = this.now
    this.lastResult = resultOf(trial, spellParrySeconds)
    const eventAt = trial.impactAt ?? trial.successAt
    if (eventAt !== undefined) this.calibration.set(this.calibrationKey(), eventAt - trial.requestedAt)
    if (this.lastResult.kind === 'success') { this.successes++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak) }
    else if (this.lastResult.kind === 'unknown' || this.lastResult.kind === 'error') {
      this.skipped++
      const errors = (this.failuresByKey.get(this.selectedKey) ?? 0) + 1; this.failuresByKey.set(this.selectedKey, errors)
      if (errors >= 3) this.noteUnavailable(this.selectedKey, 'Не удалось подтвердить применение; нажми иконку для повтора')
    } else { this.failures++; this.streak = 0 }
    this.history = [{ title: this.ability.heroTitle + ' · ' + this.ability.title, result: this.lastResult }, ...this.history].slice(0, 5)
    if (this.driver && /TOGGLE/.test(this.ability.activation)) this.bot?.press(keys[this.ability.slot]!)
    this.status = this.lastResult.label; this.phase = 'result'; this.driver = undefined
    this.due = this.now + Math.max(1.5, Math.min(6, this.ability.duration + .5))
    if (this.actor) this.stopActor(this.actor)
    log('TRAINER result', JSON.stringify({ key: this.selectedKey, result: this.lastResult, trial }))
  }
  private findArena(): Vector | undefined {
    for (const [x, y] of [[0, -1600], [0, 0], [1200, 0], [-1200, 0], [0, 1600], [2400, 0], [0, -3200]]) {
      const center = ground({ x: x!, y: y!, z: 512 }, { above: 1200, below: 4000 }); if (!center) continue
      const points = ['front', 'right', 'back', 'left'].map(d => ground(positionAround(center, 0, 6, d as Direction), { above: 100, below: 200 }))
      if (points.every(p => p && Math.abs(p.z - center.z) < 35)) return { ...center, z: center.z + 4 }
    }
    return undefined
  }
}
