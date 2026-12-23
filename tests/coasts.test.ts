import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spots } from '../src/locations/cloud9.ts'
import { coasts } from '../src/locations/coasts.ts'

test('each coast offers a distinct viewpoint within the exploration bounds', () => {
  assert.deepEqual(Object.keys(coasts).sort(), spots.map((s) => s.id).sort())
  const names = new Set()
  for (const { id, name, code } of spots) {
    const { camera, title, button, water } = coasts[id]
    assert.ok(title && button && name !== button, id)
    assert.ok(!names.has(title), id)
    names.add(title)
    const [x, , z, distance, , tilt, scale] = camera
    assert.ok(camera.every(Number.isFinite), id)
    assert.ok(
      Math.abs(x) <= 1150 &&
        z >= -750 &&
        z <= 1100 &&
        distance >= 10 &&
        distance * scale <= 615 &&
        tilt >= 0.08 &&
        tilt <= 1.5,
      id,
    )
    assert.equal(!!water, code !== 'AU', id)
  }
})
test('the thirteen water palettes have distinct depth and crest colors', () => {
  const palettes = Object.values(coasts).flatMap((c) => (c.water ? [c.water] : []))
  for (const k of ['deep', 'shoal', 'lip'] as const)
    assert.equal(new Set(palettes.map((p) => p[k])).size, 13)
  for (const p of palettes) for (const v of [p.clarity, p.reef, p.surf]) assert.ok(v >= 0 && v <= 1)
})
