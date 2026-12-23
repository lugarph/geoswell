import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  countryView,
  overview,
  philippines,
  globePoint,
  startView,
  mapPoint,
  layoutPins,
} from '../src/ui/geo.ts'
import { spots } from '../src/locations/cloud9.ts'

test('all spot pins fit the globe and Google overview as the map resizes', () => {
  for (const [width, height] of [
    [970, 756],
    [390, 560],
    [540, 339],
    [320, 295],
    [270, 212],
  ]) {
    for (const google of [false, true]) {
      const size = { width, height }
      const pins = spots.map((s) => (google ? mapPoint(s, size) : globePoint(s, startView, size)))
      for (const { x, y, visible } of pins)
        assert.ok(visible && x > 0 && x < width && y > 0 && y < height)
      assert.ok(pins[0].x > pins[1].x && pins[0].y < pins[1].y)
    }
  }
})
test('the globe hides pins on its far side and projects the chosen centre correctly', () => {
  const size = { width: 1000, height: 750 }
  const centre = { ...startView, ...spots[0] }
  assert.deepEqual(globePoint(spots[0], centre, size), { x: 500, y: 375, visible: true })
  assert.equal(globePoint(spots[0], { ...centre, lon: centre.lon + 180 }, size).visible, false)
})

test('all pin targets remain distinct in both overviews', () => {
  for (const [width, height] of [
    [975, 756],
    [390, 560],
    [544, 339],
    [320, 324],
    [724, 600],
    [760, 522],
    [1366, 780],
  ]) {
    for (const google of [false, true]) {
      const size = { width, height }
      const targets = google ? spots : overview
      const pins = layoutPins(
        targets.map((s) => (google ? mapPoint(s, size) : globePoint(s, startView, size))),
        size,
        google,
      )
      assert.equal(pins.length, targets.length)
      for (const [i, p] of pins.entries()) {
        assert.ok(p.x >= 20 && p.x <= width - 20 && p.y >= 20 && p.y <= height - 20)
        for (const q of pins.slice(i + 1)) assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > 26)
      }
    }
  }
})

test('country zoom fits all six Philippine spots and both Australian breaks', () => {
  for (const [width, height] of [
    [975, 756],
    [390, 560],
    [544, 339],
    [320, 324],
  ]) {
    const size = { width, height }
    for (const code of ['PH', 'AU']) {
      const view = countryView(code, size)
      const local = code === 'PH' ? philippines : spots.filter((s) => s.code === code)
      assert.ok(view.zoom > 1)
      const pins = layoutPins(
        local.map((s) => globePoint(s, view, size)),
        size,
        false,
        true,
      )
      assert.equal(pins.length, code === 'PH' ? 6 : 2)
      for (const [i, p] of pins.entries()) {
        assert.ok(p.x >= 20 && p.x <= width - 20 && p.y >= 60 && p.y <= height - 50)
        for (const q of pins.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 39)
      }
    }
  }
})
