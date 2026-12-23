import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Score } from '../src/engine/Score.ts'
import { Simulation, step, type Actions } from '../src/engine/Simulation.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { spots, type Spot } from '../src/locations/cloud9.ts'

// Trace a sine path up and down the face without the rest of the simulation.
function trace(climb: number, turns: number, rail = 1, score = new Score()) {
  const period = 1.6
  for (let t = 0; t < (period * turns) / 2; t += step) {
    const phase = (2 * Math.PI * t) / period
    score.update({
      along: 7,
      down: climb * Math.cos(phase),
      line: 0.5 + ((climb * period) / (2 * Math.PI * 3)) * Math.sin(phase),
      rail: -rail * Math.sin(phase),
      trail: 0,
      height: 3,
      peel: 7,
      rebound: 0,
      cutbacks: 0,
      airs: 0,
    })
  }
  return score
}
test('deep turns score while shallow or unsteered ones do not', () => {
  assert.ok(trace(6, 5).total > 200)
  assert.equal(trace(0.5, 20).total, 0)
  assert.equal(trace(6, 5, 0).total, 0)
})
test('repeats earn less and a new kind of maneuver lifts the total', () => {
  const few = trace(6, 5).total,
    many = trace(6, 20).total
  assert.ok(many > few && many < few * 2.6)
  const score = trace(6, 5)
  const before = score.total
  const cutback = {
    along: 7,
    down: 0,
    line: 0.5,
    rail: 0,
    trail: 0,
    height: 3,
    peel: 7,
    rebound: 0,
    cutbacks: 1,
    airs: 0,
  }
  score.update(cutback)
  const alone = new Score()
  alone.update(cutback)
  assert.ok(score.total - before > alone.total)
  const after = score.total
  score.update(cutback)
  assert.equal(score.total, after)
})

type Rider = (t: number, s: Simulation) => Actions
const idle: Actions = { turn: 0, drive: 0, action: false }
function ride(spot: Spot, rider: Rider) {
  const s = new Simulation(new Ocean(spot.conditions, spot))
  let last = 0
  while (!s.ended && s.time < 60) {
    s.tick(s.phase === 'paddle' ? { ...idle, action: true } : rider(s.duration, s))
    assert.ok(s.score >= last, spot.id)
    last = s.score
  }
  return s.score
}
const best = (spot: Spot, riders: Rider[]) => Math.max(...riders.map((r) => ride(spot, r)))
const tap =
  (period: number): Rider =>
  (t) => ({ ...idle, turn: (t % period) * 2 < period ? 1 : -1 })
// Climb to one line on the face, then drive down to another.
function carve(high: number, low: number, turn: number): Rider {
  let side = -1
  return (t, s) => {
    const line = s.gap / Math.max(0.1, s.wave.h)
    if (line > low) side = 1
    if (line < high) side = -1
    return t < 0.7 ? idle : { ...idle, turn: side * turn }
  }
}
const barrel =
  (start: number, stall: number): Rider =>
  (t) => {
    if (t < start) return idle
    if (t < start + stall) return { ...idle, drive: -1 }
    const climb = (t - start - stall) % 0.7 < 0.32
    return { turn: climb ? 1 : -1, drive: 0, action: climb }
  }
for (const spot of spots)
  test('surfing beats doing nothing and tapping the keys at ' + spot.name, () => {
    const riders = [0.24, 0.36].flatMap((high) =>
      [0.6, 0.7, 0.8].flatMap((low) => [0.6, 0.8, 1].map((turn) => carve(high, low, turn))),
    )
    if (new Ocean(spot.conditions, spot).closeoutDistance)
      for (const start of [0.4, 0.65, 1, 1.5])
        for (const stall of [0.5, 0.8, 1.1]) riders.push(barrel(start, stall))
    const skilled = best(spot, riders)
    const none = ride(spot, () => idle)
    const taps = best(spot, [0.3, 0.45, 0.6].map(tap))
    assert.ok(none < skilled * 0.5, `no input ${none}, surfing ${skilled}`)
    assert.ok(taps < skilled, `tapping ${taps}, surfing ${skilled}`)
  })
