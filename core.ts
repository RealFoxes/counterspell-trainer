export interface Point { x: number; y: number; z: number }
export type Direction = 'front' | 'right' | 'back' | 'left' | 'random'
export const directions: Direction[] = ['front', 'right', 'back', 'left', 'random']
export const directionLabels = ['Спереди', 'Справа', 'Сзади', 'Слева', 'Случайно']
export const unitsPerMeter = 39.37007874
export interface Trial {
  requestedAt: number; castAt?: number; parryAt?: number; impactAt?: number; successAt?: number; damage: number
  estimatedImpactAt?: number; endedAt?: number; presses?: number[]; calibrated?: boolean; key?: string
}
export interface Result { kind: 'success' | 'early' | 'late' | 'miss' | 'unknown' | 'error'; label: string; reactionMs?: number }
export function resultOf(t: Trial, windowSeconds: number): Result {
  const reactionMs = t.parryAt === undefined ? undefined : Math.round((t.parryAt - t.requestedAt) * 1000)
  if (t.successAt !== undefined) return { kind: 'success', label: 'Counterspell сработал', reactionMs }
  if (t.castAt === undefined) return { kind: 'error', label: 'Способность не запустилась' }
  if (t.impactAt === undefined) return { kind: 'unknown', label: 'Попадание не подтверждено', reactionMs }
  if (t.parryAt === undefined) return { kind: 'miss', label: 'Парирование не нажато' }
  if (t.parryAt > t.impactAt) return { kind: 'late', label: 'Слишком поздно', reactionMs }
  if (t.parryAt + windowSeconds < t.impactAt) return { kind: 'early', label: 'Слишком рано', reactionMs }
  return { kind: 'miss', label: 'Блок не сработал', reactionMs }
}
export function positionAround(center: Point, yaw: number, meters: number, direction: Direction, random = Math.random): Point {
  const offset = { front: 0, right: -90, back: 180, left: 90, random: Math.floor(random() * 4) * 90 }[direction]
  const angle = (yaw + offset) * Math.PI / 180
  return { x: center.x + Math.cos(angle) * meters * unitsPerMeter, y: center.y + Math.sin(angle) * meters * unitsPerMeter, z: center.z }
}
export function lookAt(from: Point, to: Point) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z
  return { pitch: -Math.atan2(dz, Math.hypot(dx, dy)) * 180 / Math.PI, yaw: Math.atan2(dy, dx) * 180 / Math.PI, roll: 0 }
}
export function pauseDelay(min: number, max: number, random = Math.random): number {
  const low = Math.max(1.5, Math.min(min, max)), high = Math.max(low, min, max)
  return low + random() * (high - low)
}

export type TrainingMode = 'custom' | 'six' | 'full'
export function sample<T>(values: readonly T[], count: number, random = Math.random): T[] {
  const pool = values.slice()
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    const swap = pool[i]!; pool[i] = pool[j]!; pool[j] = swap
  }
  return pool.slice(0, Math.max(0, count))
}

export function nextChoice<T>(values: readonly T[], previous: T | undefined, random = Math.random): T | undefined {
  const choices = values.length > 1 ? values.filter(v => v !== previous) : values
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))]
}

export function timelineOf(trial: Trial, now: number, window: number) {
  const impact = trial.impactAt ?? trial.successAt ?? trial.estimatedImpactAt
  const eventTime = impact === undefined ? undefined : impact - trial.requestedAt
  const end = trial.endedAt ?? now
  const elapsed = Math.max(0, end - trial.requestedAt)
  const forecast = trial.estimatedImpactAt === undefined ? 1 : trial.estimatedImpactAt - trial.requestedAt
  // Keep the scale still during an attempt; unexpected late impacts expand it once confirmed.
  const span = Math.max(2, forecast + .7, (eventTime ?? 1) + .7, trial.endedAt === undefined ? 0 : elapsed + .1)
  const percent = (time: number) => Math.max(0, Math.min(100, time / span * 100))
  return {
    span, elapsed, cursor: percent(elapsed),
    windowStart: eventTime === undefined ? undefined : percent(eventTime - window),
    windowEnd: eventTime === undefined ? undefined : percent(eventTime),
    confirmed: trial.impactAt !== undefined || trial.successAt !== undefined,
    presses: (trial.presses ?? (trial.parryAt === undefined ? [] : [trial.parryAt])).map(time => ({
      x: percent(time - trial.requestedAt),
      color: trial.endedAt === undefined ? '#c7c7cd' : trial.successAt !== undefined && time <= trial.successAt && time + window + .05 >= trial.successAt ? '#75df9b' : trial.impactAt !== undefined || trial.successAt !== undefined ? '#f27878' : '#a3a3af',
    })),
  }
}
