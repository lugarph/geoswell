import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Simulation } from '../src/engine/Simulation.ts'
import { Balance } from '../src/engine/Balance.ts'
import { at, dot, rest, sub, type Part, type Vec } from '../src/engine/Body.ts'
import { Flow } from '../src/engine/Flow.ts'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { Ripples } from '../src/ocean/Ripples.ts'
import { Ocean } from '../src/ocean/wave.ts'

const idle = { action: false, turn: 0, drive: 0 }
function begin(id: string, reason = 'Lost your rail') {
  const p = spotFor(id)
  const s = new Simulation(new Ocean(p.conditions, p))
  while (s.duration < 1.2 && !s.ended) s.tick({ ...idle, action: !s.duration })
  s.finish(reason)
  return s
}
function fall(id: string, reason?: string, each?: (s: Simulation) => void) {
  const s = begin(id, reason)
  const crash = s.crash!
  const { score } = s
  let apart = 0
  for (let i = 0; i < 1500 && !s.resultsReady; i++) {
    s.tick(idle)
    const { rider, board } = crash
    for (const v of [rider.x, rider.y, rider.z, board.x, board.y, board.z])
      assert.ok(Number.isFinite(v))
    apart = Math.max(apart, Math.hypot(rider.x - board.x, rider.z - board.z))
    each?.(s)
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
    assert.ok(spread((f) => f.hold.spin) > 1.2)
    assert.ok(spread((f) => f.hold.duration) > 0.08)
    assert.ok(spread((f) => f.hold.maxDepth) > 0.12)
    assert.ok(spread((f) => f.crash.rider.x) > 0.5)
    assert.ok(new Set(falls.map((f) => f.crash.side)).size === 2, id)
  }
})

test('the cause of a fall shapes it', () => {
  // How far the head has tipped ahead of the hips, and the feet slid sideways.
  const early = (reason: string) => {
    let tip = 0,
      slip = 0
    for (let i = 0; i < 12; i++) {
      const s = begin('cloud9', reason)
      const { body, start } = s.crash!
      for (let n = 0; n < 16; n++) s.tick(idle)
      const moved = (a: Part, b: Part) => {
        const now = sub(body.part(a), body.part(b))
        return sub(now, sub(start[at[a]], start[at[b]]))
      }
      tip += Math.hypot(...moved('head', 'hipL')) / 12
      const across: Vec = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)]
      slip += Math.abs(dot(moved('ankleL', 'head'), across)) / 12
    }
    return { tip, slip }
  }
  const lip = early('Clipped the lip'),
    rail = early('Lost your rail'),
    foam = early('Caught in whitewater')
  assert.ok(lip.tip > rail.tip + 0.15, `${lip.tip} ${rail.tip}`)
  assert.ok(rail.slip > foam.slip + 0.05, `${rail.slip} ${foam.slip}`)
})

test('the leash keeps the board near the rider unless it snaps', () => {
  let snapped = 0
  const falls = [
    ...spots.flatMap((p) =>
      ['Lost your rail', 'Clipped the lip', 'Buried the nose'].map((r) => [p.id, r]),
    ),
    // Only the heaviest water is likely to tear a cord.
    ...Array.from({ length: 24 }, () => ['nazare', 'Caught in whitewater']),
  ]
  for (const [id, reason] of falls) {
    const { crash, apart } = fall(id, reason)
    if (crash.snapped) snapped++
    else assert.ok(apart > 0.4 && apart < crash.leash + 2.6, `${id} ${apart}`)
  }
  assert.ok(snapped > 0 && snapped < 25, String(snapped))
})

test('the body holds together however hard the wave shakes it', () => {
  const bones = [
    ['hipL', 'kneeL'],
    ['kneeR', 'ankleR'],
    ['shoulderL', 'elbowL'],
    ['elbowR', 'handR'],
    ['spine', 'neck'],
    ['neck', 'head'],
  ] as const
  for (const id of ['nazare', 'teahupoo', 'waikiki'])
    fall(id, 'Clipped the lip', (s) => {
      const { body, flow } = s.crash!
      for (const [a, b] of bones) {
        const length = Math.hypot(...sub(body.part(a), body.part(b)))
        const whole = Math.hypot(...sub(rest[at[a]], rest[at[b]]))
        assert.ok(Math.abs(length / whole - 1) < 0.05, `${id} ${a} ${b}`)
      }
      // No knee folds forward and nobody sinks into the reef.
      for (const n of ['L', 'R'] as const) {
        const straight = sub(body.part(`ankle${n}`), body.part(`hip${n}`))
        assert.ok(Math.hypot(...straight) < 0.9)
        assert.ok(body.part(`ankle${n}`)[1] > -flow.bed - 0.05)
      }
    })
})

test('a bigger wave holds the surfer deeper and for longer', () => {
  const mean = (height: number) => {
    const p = spotFor('nazare')
    let depth = 0,
      time = 0
    for (let i = 0; i < 6; i++) {
      const s = new Simulation(new Ocean({ ...p.conditions, height }, p))
      for (let n = 0; n < 1200 && !s.ended; n++)
        s.tick({ action: true, drive: 0, turn: s.duration > 1 ? -1 : 0 })
      for (let n = 0; n < 1500 && !s.resultsReady; n++) s.tick(idle)
      depth += s.crash!.hold!.maxDepth / 6
      time += s.crash!.elapsed / 6
    }
    return { depth, time }
  }
  const small = mean(12),
    large = mean(30)
  assert.ok(large.depth > small.depth + 2 && large.time > 3, JSON.stringify({ small, large }))
})

test('water under the wave moves with its surface and calms down with depth', () => {
  const p = spotFor('cloud9')
  const o = new Ocean(p.conditions, p)
  const flow = new Flow(o, [0.2, 0.5, 0.8])
  const out = { x: 0, y: 0, z: 0, depth: 0, churn: 0, air: 0 }
  const age = 0
  const x = o.section(0, age).pocket + p.hand * 9
  const { crest, h } = o.section(x, age)
  const front = crest + 0.5 * h
  const top = o.surface(x, front, age)
  const near = { ...flow.at(x, top - 0.05, front, age, out) }
  const deep = { ...flow.at(x, top - 2.4, front, age, out) }
  assert.ok(near.y > 0.5, 'the face draws water up')
  assert.ok(Math.abs(deep.y) < near.y && deep.z < near.z)
  assert.ok(near.z < o.speed, 'the wave outruns its water')
  // Behind the front of the foam the roller throws water about.
  const inside = o.section(0, age).pocket - p.hand * 14
  const s = o.section(inside, age)
  const z = s.crest + (s.front - 0.3) * s.width
  assert.ok(flow.at(inside, o.surface(inside, z, age) - 0.3, z, age, out).churn > 0.3)
})

test('the body sways against the board and comes back to rest', () => {
  const b = new Balance()
  for (let i = 0; i < 18; i++) b.advance([14, 0, 0], 1, 1 / 90)
  assert.ok(b.hips[0] < -0.03 && b.arms[0] < -0.02, 'weight stays behind a sharp turn')
  for (let i = 0; i < 400; i++) b.advance([0, 0, 0], 1, 1 / 90)
  for (const v of [...b.hips, ...b.arms]) assert.ok(Math.abs(v) < 0.002)
})

test('ripples spread from a push, stay in place and die away', () => {
  const r = new Ripples()
  r.centre(0, 0)
  r.advance(0.05)
  assert.ok(r.height.every((h) => h === 0))
  r.push(0, 0, 0.3, 1.2, 0.8)
  const reach = () => {
    let far = 0
    for (let j = 0; j < r.cells; j++)
      for (let i = 0; i < r.cells; i++)
        if (Math.abs(r.height[j * r.cells + i]) > 0.0015)
          far = Math.max(far, Math.hypot(r.x + i * r.cell, r.z + j * r.cell))
    return far
  }
  for (let i = 0; i < 30; i++) r.advance(1 / 60)
  const first = reach()
  for (let i = 0; i < 60; i++) r.advance(1 / 60)
  const second = reach()
  assert.ok(second > first + 1 && second < first + 3, `${first} ${second}`)
  // Following the surfer must not drag the water along.
  const foam = () => {
    let best = 0
    for (let i = 0; i < r.foam.length; i++) if (r.foam[i] > r.foam[best]) best = i
    return [r.x + (best % r.cells) * r.cell, r.z + Math.floor(best / r.cells) * r.cell]
  }
  const before = foam()
  r.centre(2.3, -1.7)
  foam().forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 1e-6))
  for (let i = 0; i < 1200; i++) r.advance(1 / 60)
  assert.ok(r.height.every((h) => Math.abs(h) < 0.001))
  assert.ok(r.foam.every((f) => f < 0.001))
})
