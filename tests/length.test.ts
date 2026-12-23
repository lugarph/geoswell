import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spots, spotFor } from '../src/locations/cloud9.ts'
import { shallows } from '../src/locations/shallows.ts'
import { Demo } from '../src/engine/Demo.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { Simulation, type Actions } from '../src/engine/Simulation.ts'
import { rideLine } from './ride.ts'

const idle: Actions = { turn: 0, drive: 0, action: false }

test('a clean ride lasts at every break and stops short of dry sand', () => {
  for (const p of spots) {
    const s = new Simulation(new Ocean(p.conditions, p))
    const ride = rideLine(s)
    while (!s.ended && s.time < 90) ride()
    assert.equal(s.phase, 'complete', p.id)
    const least =
      p.difficulty === 'Beginner'
        ? 30
        : p.difficulty === 'Intermediate'
          ? 20
          : p.id === 'teahupoo'
            ? 9
            : 12
    assert.ok(s.duration > least, `${p.id} ${s.duration}`)
    assert.ok(s.ending.startsWith('Rode it to the'), `${p.id} ${s.ending}`)
    while (!s.resultsReady) s.tick(idle)
    // The contour is 30 m from the shoreline.
    assert.ok(s.z < shallows(p.id, s.x) + 27, `${p.id} ${s.z}`)
  }
})

test('the ride reaches the beach from either end of the takeoff area', () => {
  for (const id of ['bondi', 'waikiki', 'longbeach']) {
    const p = spotFor(id)
    for (const x of [p.limits.xmin, p.limits.xmax]) {
      const s = new Simulation(new Ocean(p.conditions, p), { x, z: p.start.z })
      while (!s.ended && s.time < 90) s.tick({ ...idle, action: s.phase === 'paddle' })
      assert.equal(s.ending, 'Rode it to the beach', id)
      assert.ok(Math.abs(s.z - shallows(id, s.x)) < 16, `${id} ${s.z} ${shallows(id, s.x)}`)
    }
  }
})

test('pumping without a break does not run off the front of the wave', () => {
  for (const p of spots) {
    if (p.conditions.height > 6) continue
    const s = new Simulation(new Ocean(p.conditions, p))
    while (!s.ended && s.time < 90) {
      const up = (s.duration - 0.6) % 0.7 < 0.34
      const pumping = s.duration > 0.6
      s.tick({
        action: s.phase === 'paddle' || (pumping && up),
        turn: pumping ? (up ? 1 : -1) : 0,
        drive: 0,
      })
    }
    assert.notEqual(s.ending, 'Kicked out on the shoulder', p.id)
  }
})

test('learners ride the foam on soft waves while a reef still buries them', () => {
  // Stall until the breaking section has gone past, then let go.
  const stall = (id: string) => {
    const p = spotFor(id)
    const s = new Simulation(new Ocean(p.conditions, p))
    while (!s.ended && s.time < 90)
      s.tick({
        ...idle,
        action: s.phase === 'paddle',
        drive: s.duration > 1 && s.duration < 2.4 ? -1 : 0,
      })
    return s
  }
  for (const id of ['waikiki', 'sabang', 'longbeach', 'bondi'])
    assert.equal(stall(id).phase, 'complete', id)
  for (const id of ['pipeline', 'teahupoo', 'cloud9'])
    assert.equal(stall(id).fall, 'Caught in whitewater', id)
})

test('the lesson keeps its own short wave', () => {
  for (const p of spots) {
    const { ocean } = new Demo(p).sim
    assert.equal(ocean.inside, 59, p.id)
    assert.equal(ocean.ease, 0, p.id)
  }
})
