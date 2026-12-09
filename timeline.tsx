import { type Trial, timelineOf } from './core'
import { spellParrySeconds } from './catalog'

export function Timeline(props: { trial?: Trial; now: number }) {
  const model = props.trial ? timelineOf(props.trial, props.now, spellParrySeconds) : undefined
  return <panel style={{ width: 640, height: 88, flow: 'down', padding: [10, 16], background: '#121521e8', borderRadius: 7 }}>
    <panel style={{ width: '100%', height: 18, flow: 'right' }}>
      <label style={{ fontSize: 13, color: '#aec1dd', width: 350 }}>{model ? model.confirmed ? 'Окно парирования · подтверждено' : 'Окно парирования · прогноз' : 'Таймлайн следующей попытки'}</label>
      <label style={{ fontSize: 13, color: '#e3e5ec', textAlign: 'right', width: 'fill' }}>{model ? model.elapsed.toFixed(2) + ' с' : '0.00 с'}</label>
    </panel>
    <panel style={{ width: '100%', height: 32 }}>
      <panel style={{ x: 0, y: 10, width: '100%', height: 10, background: '#343b4b', borderRadius: 3 }} />
      {model?.windowStart !== undefined && <panel style={{ x: `${model.windowStart}%`, y: 10, width: `${Math.max(0, model.windowEnd! - model.windowStart)}%`, height: 10, background: model.confirmed ? '#4c9eec' : '#366fa8', borderRadius: 2 }} />}
      {model?.presses.map((press, index) => <panel key={'press-' + index} style={{ x: `${press.x}%`, y: 4, width: 3, height: 24, background: press.color }} />)}
      {model && <panel style={{ x: `${model.cursor}%`, y: 1, width: 2, height: 30, background: '#edf0f4' }} />}
    </panel>
    <label style={{ fontSize: 12, color: '#909bad' }}>Синий — окно нажатия · белый — время · зелёный / красный — результат нажатия</label>
  </panel>
}
