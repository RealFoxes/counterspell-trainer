import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../tools/menu-diagnostics.js', import.meta.url), 'utf8')
for (const present of [true, false]) {
  test(`menu click dispatches the native command; existing renderer=${present}`, () => {
    const events = []
    const root = { GetParent: () => null, FindChildTraverse: () => present ? {} : null, paneltype: 'CitadelHud' }
    const host = {
      SetAttributeString: (...args) => events.push(['attribute', ...args]),
      BLoadLayout: (...args) => events.push(['layout', ...args]),
    }
    const api = {
      GetContextPanel: () => root, Schedule: () => {}, Msg: () => {},
      CreatePanel: () => host, DispatchEvent: (...args) => events.push(['dispatch', ...args]),
    }
    // Panorama provides DispatchEvent; native event names are not JS globals.
    vm.runInNewContext(source, { $: api })
    api.CounterspellTrainerConnect()
    assert.ok(events.some(e => e[0] === 'dispatch' && e[1] === 'CitadelConCommand' && e[2] === 'connect 127.0.0.1:27067'))
    assert.equal(events.filter(e => e[0] === 'layout').length, present ? 0 : 1)
  })
}
