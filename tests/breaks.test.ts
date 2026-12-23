import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { breaks } from '../src/ocean/breaks.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { Simulation } from '../src/engine/Simulation.ts'

// Sample a breaking crest by phase, independent of the rider's position.
function sample(id: string, phase: number) {
  const spot = spotFor(id)
  const o = new Ocean(spot.conditions, spot)
  let x = o.section(0, 0).pocket
  for (let i = 0; i < 35; i++) x += spot.hand * 3 * (o.section(x, 0).plunge - phase)
  const w = o.section(x, 0)
  assert.ok(Math.abs(w.plunge - phase) < 0.02, id)
  const tip = o.point(x, 0, 15)
  return {
    ...w,
    reachRatio: (tip.z - w.crest) / w.width,
    clearance: (tip.y - o.surface(x, tip.z, 0)) / w.width,
    thickness: (o.point(x, 0, 20).y - o.point(x, 0, 11).y) / w.width,
    wash: o.whitewater(w, w.crest + w.width),
  }
}

test('the reef lip pitches clear of the trough, lands and sends a moving bore shoreward', () => {
  for (const id of ['pipeline', 'teahupoo']) {
    const open = sample(id, 0.48)
    const landing = sample(id, 0.94)
    const collapse = sample(id, 1.35)
    assert.ok(open.clearance > 0.3 && open.wash === 0)
    assert.ok(landing.clearance < 0 && landing.roll > 0.9)
    assert.ok(collapse.foamHeight > 0.24 && collapse.wash > 0.9)
    assert.ok(collapse.front > landing.front && collapse.roll < landing.roll)
  }
})

test('Teahupo’o throws a thicker roof and a wider curtain than Pipeline at equal phase', () => {
  const pipe = sample('pipeline', 0.48)
  const tahiti = sample('teahupoo', 0.48)
  assert.ok(tahiti.reachRatio > pipe.reachRatio + 0.15)
  assert.ok(tahiti.thickness > pipe.thickness + 0.1)
})

test('each regular break has a profile and the Waikiki crest spills without pitching a barrel', () => {
  for (const p of spots) if (p.conditions.height <= 6) assert.ok(breaks[p.id], p.id)
  assert.ok(sample('waikiki', 0.74).roll < 0.2)
  assert.ok(sample('waikiki', 1.35).foamHeight > 0.08)
})

function ride(id: string, stall: number, pumpAt: number, press = 0.32, cycle = 0.7, steer = 1) {
  const spot = spotFor(id)
  const o = new Ocean(spot.conditions, spot)
  const sim = new Simulation(o)
  for (let i = 0; i < 2400 && !sim.ended; i++) {
    const t = sim.duration
    sim.tick({
      action: t === 0 || (t >= pumpAt && (t - pumpAt) % cycle < press),
      turn: t < Math.max(0.6, pumpAt) ? 0 : steer * ((t - pumpAt) % cycle < press ? 1 : -1),
      drive: t >= 0.65 && t < 0.65 + stall ? -1 : 0,
    })
    if (sim.inTube) assert.ok(o.point(sim.x, sim.age, 15).z > sim.z)
  }
  return sim
}

test('stalling sinks the tail into the pocket and pumping makes a clean exit on either hand', () => {
  for (const id of ['pipeline', 'teahupoo', 'cloud9', 'uluwatu', 'guiuan', 'esperance']) {
    const shoulder = ride(id, 0, 0)
    assert.equal(shoulder.phase, 'complete', id)
    assert.equal(shoulder.deepBarrel, 0, id)
    assert.ok(shoulder.barrel < 0.5, id)
    const escape = ride(id, 1, 1.65)
    assert.ok(escape.barrel > 1 && escape.deepBarrel > 0.15, id)
    assert.ok(escape.barrelBonus > 250 && escape.score > shoulder.score, id)
    assert.ok(escape.barrelExit && !escape.inTube && escape.phase === 'complete', id)
    for (const steer of [0, -1]) {
      const flatOrReversed = ride(id, 1, 1.65, 0.32, 0.7, steer)
      assert.equal(flatOrReversed.fall, 'Caught in whitewater', id)
      assert.equal(flatOrReversed.barrelBonus, 0, id)
    }
    const caught = ride(id, 1, Infinity)
    assert.ok(caught.deepBarrel > 0.15, id)
    assert.equal(caught.fall, 'Caught in whitewater', id)
    assert.ok(caught.crash && !caught.barrelExit && caught.barrelBonus === 0, id)
  }
})

test('the inside closes on late pumps and a long stall gets buried even earlier', () => {
  for (const id of ['pipeline', 'teahupoo']) {
    const trim = ride(id, 0, Infinity)
    assert.equal(trim.fall, 'Caught in whitewater')
    assert.equal(trim.barrelBonus, 0)
    const late = ride(id, 1, 4.8)
    const tooDeep = ride(id, 3, 3.65)
    assert.equal(late.fall, 'Caught in whitewater')
    assert.equal(tooDeep.fall, late.fall)
    assert.ok(tooDeep.duration < late.duration && late.duration < trim.duration)
  }
})

test('holding the pump button or mashing it cannot beat a closing barrel', () => {
  for (const id of ['pipeline', 'teahupoo', 'cloud9', 'uluwatu', 'guiuan', 'esperance']) {
    for (const [press, cycle] of [
      [1, 1],
      [0.1, 0.2],
    ]) {
      const sim = ride(id, 1, 1.65, press, cycle, 0)
      assert.equal(sim.fall, 'Caught in whitewater', id)
      assert.equal(sim.barrelBonus, 0, id)
    }
  }
})
