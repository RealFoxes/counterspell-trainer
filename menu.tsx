import { show, type Player, type Style, type UiElement } from 'modlock'
import { heroes, heroByName, type HeroSpec, type AbilitySpec } from './catalog'
import { directions, directionLabels, type TrainingMode } from './core'
import type { Trainer } from './trainer'
import { Timeline } from './timeline'

const text: Style = { color: '#dedfe8', fontSize: 16 }
const dim: Style = { color: '#969caf', fontSize: 13 }
const row: Style = { flow: 'right', margin: [5, 0] }
const cache = new WeakMap<Trainer, { revision: number; panel: UiElement }>()
function Button(p: { label: string; click: () => void; active?: boolean; disabled?: boolean; width?: number }) {
  return <button disabled={p.disabled} onPress={p.click} style={{ width: p.width ?? 'fit', padding: [8, 12], margin: [0, 5, 0, 0], background: p.active ? '#436d92' : '#2d3547', borderRadius: 4, opacity: p.disabled ? .4 : 1 }} hover={{ background: '#47536c' }}><label style={text}>{p.label}</label></button>
}
function Ability(p: { a: AbilitySpec; t: Trainer }) {
  const a = p.a, t = p.t
  const issue = t.unavailable.get(a.key)
  const on = t.roster.get(a.hero)?.has(a.key) && !issue
  return <button key={a.key} disabled={!!a.lock} tooltip={`${a.slot + 1}. ${a.title}\n${a.lock || issue || (on ? 'Включено · нажми для выключения' : 'Выключено · нажми для включения')}${a.verified ? '\nПроверено в игре' : '\nЕщё не проверено в игре'}`} onPress={() => t.toggleAbility(a.key)} style={{ width: 62, height: 60, margin: [4, 6, 4, 0], padding: 5, background: on ? '#26465d' : '#202633', borderWidth: 1, borderColor: on ? '#66b5e8' : '#424958', borderRadius: 5 }}>
    {a.icon ? <image src={a.icon} style={{ width: 44, height: 44, opacity: a.lock ? .2 : on ? 1 : .4 }} /> : <label style={{ ...text, fontSize: 24 }}>{a.slot + 1}</label>}
    <label style={{ fontSize: 11, x: 1, y: 37, color: '#e4e6ef', shadow: true }}>{a.slot + 1}</label>
    {a.lock ? <label style={{ x: 32, y: 0, fontSize: 24, color: '#aeb2bf' }}>×</label> : <panel style={{ x: 40, y: 40, width: 8, height: 8, borderRadius: 4, background: issue ? '#d88c64' : on ? '#74d3a2' : '#626b7e' }} />}
  </button>
}
function HeroRow(p: { h: HeroSpec; t: Trainer }) {
  return <panel key={p.h.name} style={{ flow: 'down', width: '100%', padding: [7, 10], margin: [0, 0, 6, 0], background: '#232a38', borderRadius: 5 }}>
    <panel style={{ flow: 'right', width: '100%', height: 24 }}>
      <image src={p.h.portrait} style={{ width: 24, height: 24, margin: [0, 8, 0, 0] }} />
      <label style={{ ...text, width: 'fill', bold: true }}>{p.h.title}</label>
      <button onPress={() => p.t.removeHero(p.h.name)} tooltip="Убрать героя" style={{ width: 24, height: 24 }}><label style={{ ...text, color: '#b2bdcd' }}>×</label></button>
    </panel>
    <panel style={{ flow: 'right' }}>{p.h.abilities.map(a => <Ability key={a.key} a={a} t={p.t} />)}</panel>
  </panel>
}
function Settings(t: Trainer): UiElement {
  const previous = cache.get(t)
  if (previous?.revision === t.uiRevision) return previous.panel
  const candidates = heroes.filter(h => h.title.toLowerCase().includes(t.query.toLowerCase()))
  const selected = [...t.roster.keys()].flatMap(name => { const h = heroByName.get(name); return h ? [h] : [] })
  const panel = <panel style={{ width: 1100, flow: 'down', padding: 22, background: '#151b28fa', borderRadius: 10, borderWidth: 1, borderColor: '#4f607a' }}>
    <panel style={{ flow: 'right', width: '100%', margin: [0, 0, 12, 0] }}>
      <label style={{ ...text, fontSize: 25, bold: true, width: 'fill' }}>COUNTERSPELL TRAINER</label>
      <label style={{ ...dim, fontSize: 16 }}>Удерживай Tab · отпусти, чтобы вернуться в игру</label>
    </panel>
    <panel style={{ ...row, margin: [0, 0, 14, 0] }}>
      {([['custom', 'Свой набор'], ['six', 'Случайные 6'], ['full', 'Полный рандом']] as [TrainingMode, string][]).map(([mode, label]) => <Button key={mode} label={label} active={t.mode === mode} click={() => t.setMode(mode)} />)}
      {t.mode === 'six' && <Button label="Другие 6" click={() => t.setMode('six')} />}
    </panel>
    <panel style={{ flow: 'right', height: 510, width: '100%' }}>
      <panel style={{ width: 235, flow: 'down', margin: [0, 16, 0, 0] }}>
        <label style={{ ...text, bold: true }}>Добавить героя · {heroes.length}</label>
        <entry value={t.query} placeholder="Поиск героя…" style={{ width: '100%', margin: [8, 0], fontSize: 16 }} onChange={(_, value) => { t.query = value; t.touch() }} />
        <panel style={{ width: '100%', height: 435, flow: 'down', overflowY: 'scroll' }}>
          {candidates.map(h => <button key={h.name} disabled={t.roster.has(h.name) || (t.mode !== 'full' && t.roster.size >= 6)} onPress={() => t.addHero(h.name)} style={{ width: '100%', flow: 'right', padding: 5, margin: [0, 0, 3, 0], background: t.roster.has(h.name) ? '#26374a' : '#202633', opacity: t.roster.has(h.name) ? .6 : 1 }}>
            <image src={h.portrait} style={{ width: 30, height: 30, margin: [0, 8, 0, 0] }} />
            <label style={{ ...text, fontSize: 14, verticalAlign: 'center', width: 'fill' }}>{h.title}</label>
            <label style={{ ...dim, verticalAlign: 'center' }}>{t.roster.has(h.name) ? '✓' : '+'}</label>
          </button>)}
        </panel>
      </panel>
      <panel style={{ width: 390, flow: 'down', margin: [0, 18, 0, 0] }}>
        <label style={{ ...text, bold: true, margin: [0, 0, 8, 0] }}>Выбранные герои · {selected.length} · способности {t.pool.length}</label>
        <panel style={{ width: '100%', height: 460, flow: 'down', overflowY: 'scroll' }}>
          {selected.map(h => <HeroRow key={h.name} h={h} t={t} />)}
          {selected.length === 0 && <label style={dim}>Добавь героев из списка слева.</label>}
        </panel>
        <label style={dim}>Синие иконки включены · × — заблокировано. Наведи курсор для пояснения.</label>
      </panel>
      <panel style={{ width: 380, flow: 'down' }}>
        <label style={{ ...text, bold: true, margin: [0, 0, 8, 0] }}>Параметры атаки</label>
        <label style={dim}>Сторона относительно взгляда</label>
        <dropdown options={directionLabels} selected={directions.indexOf(t.direction)} onChange={(_, i) => { t.direction = directions[i]!; t.touch() }} style={{ width: 345, margin: [5, 0, 12, 0] }} />
        <label style={text}>Дистанция: {t.distance.toFixed(0)} м</label>
        <slider value={t.distance} min={1} max={18} step={1} onChange={(_, value) => { t.distance = value; t.touch() }} style={{ width: 345, margin: [6, 0, 10, 0] }} />
        <label style={dim}>Ближние способности автоматически подводят героя ближе.</label>
        <label style={{ ...text, margin: [12, 0, 8, 0] }}>Пауза: {t.minPause.toFixed(1)}–{t.maxPause.toFixed(1)} с</label>
        <panel style={row}>
          <Button label="− 0.5 с" click={() => { t.minPause = Math.max(1.5, t.minPause - .5); t.maxPause = Math.max(t.minPause, t.maxPause - .5); t.touch() }} />
          <Button label="+ 0.5 с" click={() => { t.minPause = Math.min(10, t.minPause + .5); t.maxPause = Math.min(15, t.maxPause + .5); t.touch() }} />
        </panel>
        <toggle on={t.hints} onChange={(_, value) => { t.hints = value; t.touch() }} style={{ margin: [12, 0] }}>Показывать таймлайн и подсказки</toggle>
        <panel style={{ ...row, margin: [14, 0, 8, 0] }}>
          <Button label="Начать" active disabled={!t.canStart} click={() => t.start()} />
          <Button label="Пауза" click={() => t.pause()} />
        </panel>
        <panel style={row}><Button label="Тренироваться здесь" click={() => t.useCurrentPosition()} /></panel>
        <panel style={row}><Button label="Сброс статистики" click={() => t.resetStats()} /></panel>
        <label style={{ ...dim, margin: [14, 0, 0, 0] }}>Боты чередуются, одновременно загружается до шести. Неподтверждённые попадания не засчитываются как успех. После трёх неудачных запусков иконка предлагает повторную проверку.</label>
      </panel>
    </panel>
  </panel>
  cache.set(t, { revision: t.uiRevision, panel })
  return panel
}
export function draw(t: Trainer): void {
  const title = `${t.ability.heroTitle} · ${t.ability.title}`
  show(t.player, <panel style={{ width: '100%', height: '100%' }}>
    <panel style={{ width: 295, flow: 'down', padding: 12, background: '#151b28df', borderRadius: 6, margin: [90, 0, 0, 20] }}>
      <label style={{ color: '#9ccff1', fontSize: 14, bold: true }}>УДЕРЖИВАЙ TAB — НАСТРОЙКИ</label>
      <label style={{ ...text, fontSize: 14, margin: [5, 0] }}>{title}</label>
      <label style={{ ...dim, color: t.lastResult?.kind === 'success' && t.phase === 'result' ? '#7edbaa' : '#b2bbce' }}>{t.status}</label>
      <label style={{ ...dim, margin: [5, 0, 0, 0] }}>Успехи {t.successes}/{t.attempts} · серия {t.streak} · без оценки {t.skipped}</label>
    </panel>
    {t.hints && <panel style={{ horizontalAlign: 'center', verticalAlign: 'bottom', margin: [0, 0, 210, 0] }}><Timeline trial={t.trial} now={t.now} /></panel>}
    <menu key="trainer-settings" mode="hold" openLabel="" openRequest={t.openRequest} style={{ width: 1100, horizontalAlign: 'center', verticalAlign: 'center' }}>
      {Settings(t)}
    </menu>
  </panel>)
}
