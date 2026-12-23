import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridge } from '../src/engine/Board.ts'
import { Simulation, step } from '../src/engine/Simulation.ts'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { Ocean } from '../src/ocean/wave.ts'

const idle = { action: false, turn: 0, drive: 0 }
const paddle = { ...idle, action: true }
const pumping = (t: number) => {
  const up = (t - 0.6) % 0.7 < 0.34
  return t < 0.6 ? idle : { action: up, turn: up ? 1 : -1, drive: 0 }
}

test('the hull spans a trough and ignores the roof of a folded wave', () => {
  assert.equal(bridge(-0.2, -0.1), 0)
  assert.ok(bridge(0.2, 0.05) > 0.15 && bridge(0.05, 0.2) > 0.15)
  assert.equal(bridge(2, 0), 0)
})

test('nose and tail stay on the water through turns at each ordinary break', () => {
  for (const p of spots) {
    if (p.conditions.height > 6) continue
    const s = new Simulation(new Ocean(p.conditions, p))
    let ticks = 0,
      sunk = 0
    while (!s.ended && s.time < 40) {
      const t = s.duration
      s.tick(!t ? paddle : { ...idle, turn: t < 0.8 ? 0 : (t - 0.8) % 0.9 < 0.48 ? 1 : -1 })
      if (s.phase !== 'ride' || t < 0.7) continue
      ticks++
      for (const end of [-0.8, 0.8]) {
        const r = end * s.length
        const flat = r * Math.cos(s.pitch)
        const water = s.ocean.surface(s.x + Math.sin(s.yaw) * flat, s.z + Math.cos(s.yaw) * flat, s.age)
        if (s.y + r * Math.sin(s.pitch) - water < -0.06) sunk++
      }
    }
    assert.ok(ticks > 60 && sunk < ticks * 0.12, `${p.id} ${sunk}/${ticks}`)
  }
})

test('a cutback from ahead of the pocket reverses, rebounds and finishes the ride', () => {
  for (const p of spots) {
    // Tahiti closes out too fast for a dependable cutback.
    if (p.conditions.height > 6 || p.id === 'teahupoo') continue
    let finished = 0
    for (const at of [1.8, 2.4, 3]) {
      const s = new Simulation(new Ocean(p.conditions, p))
      let started = 0
      while (!s.ended && s.time < 60) {
        const t = s.duration
        if (!started && t > at && s.wave.trail < -4) started = t
        const cutting = started && !s.reversed && !s.cutbacks && t - started < 1.3
        s.tick(!t ? paddle : cutting ? { turn: 1, drive: -1, action: false } : pumping(t))
      }
      if (s.cutbacks && s.phase === 'complete') finished++
    }
    assert.ok(finished >= 1, p.id)
  }
})

function air(id: string, press = true) {
  const p = spotFor(id)
  const s = new Simulation(new Ocean(p.conditions, p))
  let climb = false,
    peak = 0,
    flown = 0
  while (!s.ended && s.time < 60) {
    const t = s.duration,
      line = s.gap / Math.max(0.1, s.wave.h)
    if (!climb && t > 2 && line > 0.6 && !pumping(t).action) climb = true
    const jump = climb && press && line < 0.28
    if (s.airTime >= 0) flown += step
    s.tick(!t ? paddle : climb && !flown ? { turn: 1, drive: 0, action: jump } : idle)
    peak = Math.max(peak, s.airTime)
  }
  return { s, peak }
}
test('pressing at the lip after a fast climb launches an air that lands on the face', () => {
  for (const id of ['cloud9', 'guiuan', 'esperance']) {
    const { s, peak } = air(id)
    assert.ok(peak > 0.3 && peak < 1.3, `${id} ${peak}`)
    assert.equal(s.airs, 1, id)
    assert.equal(s.scoring.moves.Air, 1, id)
    assert.equal(air(id, false).s.airs, 0, id)
  }
  for (const id of ['waikiki', 'longbeach']) assert.equal(air(id).s.airs, 0, id)
})

test('low tide makes a reef faster and hollower, and onshore wind crumbles the lip', () => {
  const p = spotFor('uluwatu')
  const at = (change: object) => new Ocean({ ...p.conditions, ...change }, p)
  const low = at({ tide: -1.2 }),
    high = at({ tide: 1.4 })
  assert.ok(low.peel > high.peel + 0.5 && low.curl > high.curl + 0.05)
  const onshore = at({ wind: 45, windFrom: p.bearing })
  const offshore = at({ wind: 45, windFrom: (p.bearing + 180) % 360 })
  assert.ok(onshore.curl < offshore.curl - 0.1)
  assert.ok(onshore.bump > offshore.bump && at({}).bump === 0)
  // A sand bar moves with the tide and changes less than a reef.
  const b = spotFor('bondi')
  const bar = (tide: number) => new Ocean({ ...b.conditions, tide }, b).peel
  assert.ok(bar(-1) - bar(1) < at({ tide: -1 }).peel - at({ tide: 1 }).peel)
})
