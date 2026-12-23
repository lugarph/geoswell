import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bottomTurn } from './ride.ts'
import { Pump } from '../src/engine/Pump.ts'
import { Simulation, step } from '../src/engine/Simulation.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { spotFor } from '../src/locations/cloud9.ts'

const up = { down: -1.8, rail: 1, line: 0.45, height: 3 }
const down = { ...up, down: 1.8, rail: -1 }
test('paddle carryover and holding a crouch never trigger automatic pumps', () => {
  const p = new Pump()
  for (let i = 0; i < 150; i++) p.update(true, true, 8, false, step, up)
  assert.equal(p.load, 0)
  p.update(false, true, 8, false, step, up)
  for (let i = 0; i < 180; i++) {
    p.update(true, true, 8, false, step, up)
    assert.equal(p.drive, 0)
  }
  assert.equal(p.load, 1)
  for (let i = 0; i < 90; i++) {
    p.update(false, true, 8, false, step, up)
    assert.equal(p.drive, 0)
  }
  assert.equal(p.load, 0)
})

test('a timely release produces one drive, with a longer stroke on a big board', () => {
  function stroke(ticks: number, big = false) {
    const pump = new Pump()
    pump.update(false, true, 9, big, step, down)
    for (let i = 0; i < ticks; i++) pump.update(true, true, 9, big, step, up)
    let peak = 0,
      pulses = 0,
      last = 0
    for (let i = 0; i < 135; i++) {
      pump.update(false, true, 9, big, step, down)
      if (pump.drive > 0.1 && last <= 0.1) pulses++
      last = pump.drive
      peak = Math.max(peak, last)
    }
    assert.ok(pulses <= 1)
    return peak
  }
  assert.ok(stroke(28) > 0.96)
  assert.ok(stroke(6) < 0.1 && stroke(59) < 0.1)
  assert.ok(stroke(41, true) > stroke(41))
})

test('pump drive needs both rails, a real climb, and a downhill return on the open face', () => {
  function peak(climb = up, descent = down) {
    const pump = new Pump()
    pump.update(false, true, 9, false, step, climb)
    for (let i = 0; i < 29; i++) pump.update(true, true, 9, false, step, climb)
    let max = 0
    for (let i = 0; i < 40; i++) {
      pump.update(false, true, 9, false, step, descent)
      max = Math.max(max, pump.drive)
    }
    return max
  }
  assert.ok(peak() > 0.96)
  assert.equal(peak({ ...up, down: 0 }), 0)
  assert.equal(peak(up, { ...down, down: 0 }), 0)
  assert.equal(peak({ ...up, rail: 0 }), 0)
  assert.equal(peak(up, { ...down, rail: 0 }), 0)
  assert.equal(peak(down, up), 0)
  const shallow = peak({ ...up, down: -0.3 })
  assert.ok(shallow > 0 && shallow < 0.5)
  for (const line of [0.07, 1]) assert.equal(peak({ ...up, line }, { ...down, line }), 0)
})

test('big boards can generate drive after rounding the bottom turn', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const s = new Simulation(new Ocean(spot.conditions, spot))
    const turn = bottomTurn()
    let peak = 0
    for (let i = 0; i < 1500 && s.duration < 6.2 && !s.ended; i++) {
      const t = s.duration
      const climb = t >= 4.4 && (t - 4.4) % 1.05 < 0.45
      s.tick({ action: !t || climb, turn: t < 4.4 ? turn(s) : climb ? 1 : -1, drive: 0 })
      peak = Math.max(peak, s.pump.drive)
    }
    assert.ok(peak > 0.3, id)
    assert.equal(s.phase, 'ride', id)
  }
})

test('compressing and driving shifts weight forward and beats rapid taps and static trim', () => {
  function surf(press: number, cycle: number, steer = 1) {
    const spot = spotFor('bondi')
    const s = new Simulation(new Ocean(spot.conditions, spot))
    let low = 0,
      high = 1,
      rear = 1,
      front = -1
    for (let i = 0; i < 650 && s.duration < 3.9; i++) {
      const t = s.duration
      s.tick({
        action: !t || (t > 1 && (t - 1) % cycle < press),
        turn: t <= 1 ? 0 : steer * ((t - 1) % 0.7 < 0.32 ? 1 : -1),
        drive: 0,
      })
      if (s.coil > 0.75) {
        low = Math.max(low, s.compression)
        rear = Math.min(rear, s.trim)
      }
      if (s.extension > 0.6) {
        high = Math.min(high, s.compression)
        front = Math.max(front, s.trim)
      }
    }
    assert.equal(s.phase, 'ride')
    return { along: s.x * spot.hand, low, high, rear, front }
  }
  const timed = surf(0.32, 0.7)
  assert.ok(timed.low - timed.high > 0.4 && timed.front - timed.rear > 0.5)
  for (const other of [surf(0.32, 0.7, 0), surf(0, 1, 0), surf(0, 1), surf(0.09, 0.18), surf(1, 1)])
    assert.ok(timed.along > other.along + 0.5)
})
