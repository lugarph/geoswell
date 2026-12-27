import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spotFor } from '../src/locations/cloud9.ts'
import { follow, type Forecast } from '../src/weather/conditions.ts'

const spot = spotFor('unstad')
const marine = {
  current: { time: '2026-12-27T06:00', wave_height: 3, wave_period: 11, wave_direction: 300 },
}
const weather = {
  current: { wind_speed_10m: 31, wind_direction_10m: 80 },
  daily: { sunrise: ['2026-12-27T10:00'], sunset: ['2026-12-27T14:00'] },
}
// Each round answers one try: the waves, then the wind.
async function run(rounds: [boolean, boolean][], waits: number[]) {
  const { mock } = await import('node:test')
  mock.timers.enable({ apis: ['setTimeout'] })
  const seen: Forecast[] = []
  let calls = 0
  mock.method(globalThis, 'fetch', async (url: string) => {
    const [waves, wind] = rounds[Math.min(calls++ >> 1, rounds.length - 1)]
    const sea = url.includes('marine-api')
    if (!(sea ? waves : wind)) throw Error('too slow')
    return { ok: true, json: async () => (sea ? marine : weather) }
  })
  const settle = () => new Promise((done) => setImmediate(done))
  const stop = follow(spot, (f) => seen.push(f))
  await settle()
  for (const wait of waits) {
    mock.timers.tick(wait)
    await settle()
  }
  const tries = calls / 2
  stop()
  mock.timers.tick(1e7)
  await settle()
  assert.equal(calls / 2, tries, 'keeps asking after it was stopped')
  mock.timers.reset()
  mock.restoreAll()
  return { seen, tries }
}

test('a failed forecast is tried again and replaces the preset waves', async () => {
  const { seen, tries } = await run(
    [
      [false, false],
      [false, false],
      [true, true],
    ],
    [4000, 11999, 1],
  )
  assert.equal(tries, 3)
  assert.deepEqual(
    seen.map((f) => f.source),
    ['Demo conditions', 'Open-Meteo'],
  )
  assert.equal(seen[1].conditions.wind, 31)
})

test('late wind is added to a forecast that arrived without it', async () => {
  const { seen } = await run(
    [
      [true, false],
      [true, true],
    ],
    [4000],
  )
  assert.equal(seen.length, 2)
  assert.equal(seen[0].conditions.wind, spot.conditions.wind)
  assert.equal(seen[1].conditions.wind, 31)
})

test('a failed refresh keeps the last good forecast', async () => {
  const { seen, tries } = await run(
    [
      [true, true],
      [false, false],
      [true, true],
    ],
    [900000, 4000],
  )
  assert.equal(tries, 3)
  assert.ok(seen.every((f) => f.time))
})

test('tries grow further apart while the service is down', async () => {
  const { seen, tries } = await run([[false, false]], [4000, 12000, 36000, 108000, 324000, 899999])
  assert.equal(tries, 6)
  assert.equal(seen.length, 1)
})
