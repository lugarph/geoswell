import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AutoQuality } from '../src/engine/AutoQuality.ts'
import { column, meshFocus } from '../src/ocean/columns.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { spots } from '../src/locations/cloud9.ts'

function play(
  rate: (level: number, t: number) => number,
  seconds: number,
  calm = (_t: number) => true,
) {
  const auto = new AutoQuality()
  let level = 2
  const levels: number[] = []
  for (let now = 1; now < seconds * 1000; now += 1000 / rate(level, now / 1000)) {
    const next = auto.frame(now, level, calm(now / 1000))
    if (next !== level) levels.push(next)
    level = next
  }
  return { level, levels, fps: auto.fps }
}
test('a display capped at 30 frames keeps High after checking the lower levels', () => {
  const r = play(() => 30, 60)
  assert.deepEqual(r.levels, [1, 0, 2])
  // Wait for the end of the ride before rebuilding the detailed mesh.
  assert.equal(
    play(
      () => 30,
      19,
      () => false,
    ).level,
    0,
  )
  assert.equal(
    play(
      () => 30,
      40,
      (t) => t > 20,
    ).level,
    2,
  )
})
test('a known display cap is not tested again at the next break', () => {
  const display = { cap: 0 }
  for (const changes of [3, 0]) {
    const auto = new AutoQuality(display)
    let level = 2,
      count = 0
    for (let now = 1; now < 40000; now += 1000 / 30) {
      const next = auto.frame(now, level, true)
      if (next !== level) count++
      level = next
    }
    assert.equal(level, 2)
    assert.equal(count, changes)
  }
})
test('a slow GPU settles on the level that runs well', () => {
  assert.equal(play((l) => [60, 50, 24][l], 60).level, 1)
  assert.equal(play((l) => [60, 28, 20][l], 60).level, 0)
  assert.equal(play(() => 12, 60).level, 0)
  // Two levels can share a refresh interval before the next one is faster.
  assert.equal(play((l) => [60, 30, 30][l], 60).level, 0)
})
test('quality recovers after a passing slowdown but does not keep bouncing', () => {
  assert.equal(play((_l, t) => (t < 6 ? 20 : 60), 60).level, 2)
  const r = play((l) => [60, 60, 24][l], 120)
  assert.equal(r.level, 1)
  assert.ok(r.levels.length <= 3, String(r.levels))
})
test('a hidden tab does not count as a slow frame rate', () => {
  const auto = new AutoQuality()
  let now = 1
  for (let i = 0; i < 100; i++) assert.equal(auto.frame((now += 16), 2, true), 2)
  now += 30000
  for (let i = 0; i < 400; i++) assert.equal(auto.frame((now += 16), 2, true), 2)
})

test('the wave mesh stays fine around the surfer for the whole ride', () => {
  const n = 590
  const spacing = (d: number) => {
    let i = 1
    while (i < n && column(i / n) < Math.abs(d)) i++
    return column(i / n) - column((i - 1) / n)
  }
  for (const spot of spots) {
    const ocean = new Ocean(spot.conditions, spot)
    for (let x = 0; x <= 98; x += 7) {
      const at = x * spot.hand
      const focus = meshFocus(ocean, at, n)
      assert.ok(spacing(at - focus) < 0.14, spot.id)
      assert.ok(Math.abs(focus / column(1 / n) - Math.round(focus / column(1 / n))) < 1e-6)
    }
  }
})
