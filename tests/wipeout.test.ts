import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/engine/Simulation.ts'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { Ocean } from '../src/ocean/wave.ts'

const idle = { action: false, turn: 0, drive: 0 }
function fall(id: string, reason = 'Lost your rail') {
  const p = spotFor(id)
  const s = new Simulation(new Ocean(p.conditions, p))
  while (s.duration < 1.2 && !s.ended) s.tick({ ...idle, action: !s.duration })
  s.finish(reason)
  const crash = s.crash!
  const { score } = s
  let apart = 0
  for (let i = 0; i < 1500 && !s.resultsReady; i++) {
    s.tick(idle)
    const { rider, board } = crash
    for (const v of [rider.x, rider.y, rider.z, board.x, board.y, board.z])
      assert.ok(Number.isFinite(v))
    apart = Math.max(apart, Math.hypot(rider.x - board.x, rider.z - board.z))
  }
  assert.ok(s.resultsReady && crash.hold, id)
  assert.equal(s.score, score)
  return { crash, apart, hold: crash.hold }
}

test('the same mistake never plays out the same way twice', () => {
  for (const id of ['cloud9', 'nazare']) {
    const falls = Array.from({ length: 12 }, () => fall(id))
    const spread = (f: (x: (typeof falls)[number]) => number) => {
      const all = falls.map(f)
      return Math.max(...all) - Math.min(...all)
    }
    assert.equal(new Set(falls.map((f) => f.crash.seed)).size, 12)
    assert.ok(spread((f) => f.crash.tumble.roll) > 1.2)
    assert.ok(spread((f) => f.hold.duration) > 0.08)
    assert.ok(spread((f) => f.hold.maxDepth) > 0.12)
    assert.ok(spread((f) => f.crash.rider.x) > 0.5)
    assert.ok(new Set(falls.map((f) => f.crash.side)).size === 2, id)
  }
})

test('the cause of a fall shapes it', () => {
  const mean = (reason: string, axis: 'pitch' | 'roll') => {
    let sum = 0
    for (let i = 0; i < 12; i++) sum += fall('cloud9', reason).crash.tumble[axis]
    return sum / 12
  }
  assert.ok(mean('Clipped the lip', 'pitch') > mean('Lost your rail', 'pitch') + 1.5)
  assert.ok(mean('Lost your rail', 'roll') > mean('Clipped the lip', 'roll') + 1.5)
})

test('the leash keeps the board near the rider unless it snaps', () => {
  let snapped = 0
  for (const p of spots)
    for (let i = 0; i < 5; i++) {
      const { crash, apart } = fall(p.id)
      if (crash.snapped) snapped++
      else assert.ok(apart > 0.4 && apart < crash.leash + 2.2, `${p.id} ${apart}`)
    }
  assert.ok(snapped > 0 && snapped < 25)
})
