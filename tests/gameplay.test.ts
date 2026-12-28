import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Gameplay, type Batch } from '../src/gameplay.ts'
import { Simulation } from '../src/engine/Simulation.ts'
import { defaults, spots } from '../src/locations/cloud9.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { collect } from '../api/gameplay.js'
import { summarize } from '../scripts/gameplay-report.mjs'

function setup() {
  const batches: Batch[] = []
  const tracker = new Gameplay((batch) => batches.push(batch))
  return { tracker, batches }
}

test('each attempt counts once across pause, background, retry, and results', () => {
  const { tracker, batches } = setup()
  const sim = new Simulation(new Ocean(defaults))
  tracker.flush()
  assert.equal(batches.length, 0)
  tracker.start(sim, 'Live Surf')
  tracker.flush()
  tracker.flush()
  assert.equal(batches.length, 1)
  for (let i = 0; i < 2800 && !sim.ended; i++) {
    sim.tick({ action: true, drive: 0, turn: sim.duration > 1 ? 1 : 0 })
    if (i === 120) tracker.flush()
  }
  assert.equal(sim.phase, 'wipeout')
  assert.equal(batches[1].attempts[0].phase, 'ride')
  const time = sim.time
  for (let i = 0; i < 60; i++) sim.tick({ action: false, drive: 0, turn: 0 })
  const retry = new Simulation(new Ocean(defaults))
  tracker.start(retry, 'Live Surf', true)
  tracker.leave()
  tracker.flush()
  assert.equal(batches[2].attempts[0].seconds, Math.round(time * 10) / 10)
  const report = summarize([...batches.reverse(), ...batches])
  assert.deepEqual(report.surf, {
    sessions: 1,
    attempts: 2,
    takeoffs: 1,
    wipeouts: 1,
    completed: 0,
    retries: 1,
    avgRideSeconds: Math.round(sim.duration * 10) / 10,
    avgPlaySecondsPerSession: Math.round(time * 10) / 10,
  })
  assert.equal(report.sessionsWithRetry, 1)
  assert.equal(report.sessionsWithTakeoff, 1)
})

test('lessons are separate from surf results, even on a single page', () => {
  const { tracker, batches } = setup()
  for (const mode of ['Lesson', 'Daily', 'Free Surf'] as const) {
    const sim = new Simulation(new Ocean(defaults))
    tracker.start(sim, mode)
    sim.finish('')
  }
  tracker.flush()
  const report = summarize(batches)
  assert.deepEqual(report.lessons, { starts: 1, completed: 1 })
  assert.equal(report.surf.completed, 2)
  assert.equal(report.sessionsWithCompletion, 1)
  assert.equal(report.modes.Daily.completed, 1)
  assert.equal(report.spots.cloud9.attempts, 2)
})

test('collector only stores bounded, validated same-origin batches privately', async () => {
  const { tracker, batches } = setup()
  for (const spot of spots) tracker.start(new Simulation(new Ocean(spot.conditions, spot)), 'Daily')
  tracker.flush()
  const payload = batches[0]
  const origin = 'https://geoswell.vercel.app'
  const writes: unknown[][] = []
  async function post(body: unknown, source = origin) {
    const req = new Request(origin + '/api/gameplay', {
      method: 'POST',
      headers: { origin: source, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return (await collect(req, (...args: unknown[]) => writes.push(args))).status
  }
  assert.equal(await post(payload), 204)
  assert.equal(await post(payload, 'https://example.org'), 403)
  assert.equal(await post({ ...payload, location: 'extra' }), 400)
  assert.equal(await post({ ...payload, attempts: [{ ...payload.attempts[0], spot: 'unknown' }] }), 400)
  assert.equal(await post('x'.repeat(9000)), 413)
  assert.equal(writes.length, 1)
  assert.match(String(writes[0][0]), /^gameplay\/v1\//)
  assert.deepEqual(JSON.parse(String(writes[0][1])), payload)
  assert.deepEqual(writes[0][2], { access: 'private', contentType: 'application/json', ttlDays: 30 })
})
