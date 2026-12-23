import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Simulation, type Start } from '../src/engine/Simulation.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { defaults, spot, type Conditions } from '../src/locations/cloud9.ts'
import { daily, localFace, parse } from '../src/weather/conditions.ts'
function run(c: Conditions, start: Start = spot.start, turn = 0, delay = 0) {
  const sim = new Simulation(new Ocean(c), start)
  for (let i = 0; i < 2800 && !sim.ended; i++) {
    sim.tick({ action: sim.time >= delay, drive: 0, turn: sim.duration > 1 ? turn : 0 })
    assert.ok(Number.isFinite(sim.y))
  }
  return sim
}
test('inner branch leaves room under a folded lip', () => {
  const ocean = new Ocean(defaults)
  const x = ocean.section(0, 0).pocket
  const lip = ocean.point(x, 0, 15),
    roof = ocean.point(x, 0, 11)
  assert.ok(lip.z > roof.z)
  assert.ok(roof.y - ocean.surface(x, roof.z, 0) > 2)
})
test('stall and pump through a barrel from several starts', () => {
  for (const start of [spot.start, { x: 25, z: -12 }, { x: -20, z: 14 }]) {
    const s = new Simulation(new Ocean(defaults), start)
    for (let i = 0; i < 2400 && !s.ended; i++) {
      const t = s.duration
      s.tick({
        action: t === 0 || (t >= 1.65 && (t - 1.65) % 0.7 < 0.32),
        drive: t >= 0.65 && t < 1.65 ? -1 : 0,
        turn: t < 1.65 ? 0 : (t - 1.65) % 0.7 < 0.32 ? 1 : -1,
      })
    }
    assert.ok(s.barrelExit)
    assert.equal(s.phase, 'complete')
    assert.ok(s.barrel > 1 && s.distance > 20)
  }
})
test('sustained turn into lip loses balance', () => {
  assert.equal(run(defaults, spot.start, 1).phase, 'wipeout')
})
test('player can pass the first wave and take the next', () => {
  const s = run(defaults, spot.start, 0, 3)
  assert.ok(s.duration > 2 && s.time > 11)
})
test('daily seed repeatability and URL validation', () => {
  const a = run(daily(20001)),
    b = run(daily(20001))
  assert.equal(a.score, b.score)
  assert.ok(a.score > 0)
  const p = parse('?mode=Daily&spot=cloud9&x=1&seed=20001&height=999')
  assert.deepEqual(p.conditions, daily(20001))
  assert.deepEqual(p.start, spot.start)
  assert.equal(parse('?x=Infinity&height=0').conditions.height, 2.2)
})
test('longer, exposed swell raises face height with the same offshore height', () => {
  const m = {
    wave_height: 1.8,
    swell_wave_height: 1.6,
    swell_wave_period: 12,
    swell_wave_direction: 70,
  }
  assert.ok(localFace(m, {}).height > localFace({ ...m, swell_wave_direction: 200 }, {}).height)
  assert.ok(localFace(m, {}).height > localFace({ ...m, swell_wave_period: 7 }, {}).height)
})
test('a braking turn can reverse the board along the crest and carve back', () => {
  const s = new Simulation(new Ocean(defaults))
  let reversed = false
  for (let i = 0; i < 600 && !s.ended; i++) {
    const cutting = s.duration > 3 && s.duration < 3.67
    s.tick({ turn: cutting ? 1 : 0, drive: cutting ? -1 : 1, action: true })
    if (s.duration > 3 && s.vx > 1) reversed = true
  }
  assert.ok(reversed)
  assert.equal(s.cutbacks, 1)
})

test('paddle strokes respond to input and a steered takeoff keeps the board continuous', () => {
  const s = new Simulation(new Ocean(defaults))
  for (let i = 0; i < 12; i++) s.tick({ action: false, turn: 0, drive: 0 })
  assert.equal(s.stroke, 0)
  assert.equal(s.paddling, 0)
  let lastYaw = s.yaw
  for (let i = 0; i < 200 && s.phase === 'paddle'; i++) {
    lastYaw = s.yaw
    s.tick({ action: true, turn: 0.32, drive: 0 })
  }
  assert.equal(s.phase, 'ride')
  assert.ok(s.stroke > 0)
  assert.ok(Math.abs(lastYaw - Math.PI) > 0.1)
  assert.ok(Math.abs(lastYaw - s.yaw) < 0.025)
  for (let i = 0; i < 60; i++) {
    lastYaw = s.yaw
    s.tick({ action: true, turn: 0, drive: 0 })
    assert.ok(Math.abs(s.yaw - lastYaw) < 0.1)
  }
  assert.ok(Math.abs(s.yaw - s.heading) < 1e-6)
})

test('weight transfers ahead of the rail and unloads progressively on reversal', () => {
  const s = new Simulation(new Ocean(defaults))
  for (let i = 0; i < 200 && s.duration < 0.8; i++) s.tick({ action: true, turn: 0, drive: 0 })
  for (let i = 0; i < 16; i++) s.tick({ action: false, turn: 1, drive: 0 })
  assert.ok(s.lead > s.rail && s.rail > 0.5)
  for (let i = 0; i < 4; i++) s.tick({ action: false, turn: -1, drive: 0 })
  assert.ok(s.lead < 0 && s.rail > 0)
  for (let i = 0; i < 24; i++) s.tick({ action: false, turn: -1, drive: 0 })
  assert.ok(s.rail < -0.7)
})

test('render sampling follows board and water between ticks without altering the ride', () => {
  const s = new Simulation(new Ocean(defaults))
  let pumps = 0
  for (let i = 0; i < 400; i++) {
    const before = { ...s.sample(1) },
      loading = s.pump.loading
    const t = s.duration
    s.tick({ action: !t || (t > 0.6 && (t - 0.6) % 0.7 < 0.32), turn: 0, drive: 0 })
    if (s.pump.loading && !loading) pumps++
    const score = s.score,
      time = s.time
    const mid = s.sample(0.5)
    for (const key of [
      'x',
      'y',
      'z',
      'age',
      'time',
      'yaw',
      'bank',
      'compression',
      'coil',
      'extension',
    ] as const)
      assert.ok(Math.abs(mid[key] - (before[key] + s[key]) / 2) < 1e-8, key)
    assert.equal(s.score, score)
    assert.equal(s.time, time)
    if (s.duration > 1) assert.ok(Math.abs(s.compression - before.compression) < 0.04)
  }
  assert.ok(pumps >= 3)
})

test('a climbing rail reversal loads the tail and redirects both lefts and rights downhill', () => {
  for (const hand of [-1, 1]) {
    const s = new Simulation(new Ocean(defaults, { ...spot, hand, peak: -hand * 42 }))
    let low = 0,
      high = 1,
      snap = 0,
      tail = 0,
      exit = 0
    for (let i = 0; i < 500 && s.duration < 3 && !s.ended; i++) {
      const t = s.duration
      const turn = t < 1 ? 0 : t < 1.43 ? -1 : t < 2.18 ? 1 : t < 2.65 ? -1 : 0
      s.tick({ action: t < 0.2, turn, drive: 0 })
      if (t > 1.3 && t < 1.6) low = Math.max(low, s.compression)
      if (t > 1.8 && t < 2.15) high = Math.min(high, s.compression)
      if (t < 2.18) assert.equal(s.rebound, 0)
      snap = Math.max(snap, s.rebound)
      if (s.rebound > 0.5) tail = Math.min(tail, s.trim)
      if (t > 2.5) exit = Math.max(exit, s.vz - s.ocean.speed - s.vx * s.ocean.drift)
    }
    assert.equal(s.phase, 'ride')
    assert.ok(
      low - high > 0.14 && snap > 0.9 && tail < -0.4 && exit > 1,
      JSON.stringify({ low, high, snap, tail, exit }),
    )
    assert.equal(s.rebound, 0)
  }
})

test('the board accelerates over the push-up without a velocity jump', () => {
  const s = new Simulation(new Ocean(defaults))
  for (let i = 0; i < 200 && s.duration < 0.35; i++) {
    const { vx, vz } = s
    s.tick({ action: true, turn: 0, drive: 0 })
    assert.ok(Math.hypot(s.vx - vx, s.vz - vz) < 1)
  }
  assert.ok(s.speed > 5 && s.duration >= 0.35)
})
