import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spot, seminyak, spotFor, spots } from '../src/locations/cloud9.ts'
import { parse, daily, localFace, heightRange } from '../src/weather/conditions.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { Simulation } from '../src/engine/Simulation.ts'
import { Demo } from '../src/engine/Demo.ts'

test('the selector defaults to Siargao and restores Seminyak sessions and start limits', () => {
  assert.equal(spotFor(null), spot)
  assert.equal(spotFor('seminyak'), seminyak)
  assert.deepEqual(parse('?spot=seminyak').conditions, seminyak.conditions)
  const shared = parse('?spot=seminyak&mode=Free+Surf&seed=12&x=-999&z=999&direction=200')
  assert.ok(shared.shared)
  assert.equal(shared.conditions.direction, 200)
  assert.equal(shared.start.x, seminyak.limits.xmin)
  assert.equal(shared.start.z, seminyak.limits.zmax)
  assert.deepEqual(parse('?spot=seminyak&mode=Daily&seed=21300').conditions, daily(21300, seminyak))
})
test('southwest swell exposure and peeling behavior are location-specific', () => {
  const swell = { swell_wave_direction: 222, swell_wave_period: 12, wave_height: 2 }
  const bali = localFace(swell, {}, seminyak)
  assert.ok(bali.height > localFace(swell, {}, spot).height)
  const beach = new Ocean(bali, seminyak),
    reef = new Ocean(bali, spot)
  assert.ok(beach.peel < reef.peel)
  assert.ok(beach.curl < reef.curl)
})
test('Seminyak supports an assisted ride and the full interactive lesson', () => {
  const s = new Simulation(new Ocean(seminyak.conditions, seminyak))
  for (let i = 0; i < 1800 && !s.ended; i++) s.tick({ action: true, turn: 0, drive: 0 })
  assert.equal(s.phase, 'complete')
  assert.ok(s.distance > 35)
  const demo = new Demo(seminyak)
  for (let i = 0; i < 1200 && !demo.finished; i++) {
    demo.update(1 / 60, {
      action: demo.key === 'Space',
      turn: demo.pumpTurn || (demo.key === 'A' ? -1 : demo.key === 'D' ? 1 : 0),
      drive: demo.key === 'S' ? -1 : 0,
    })
  }
  assert.ok(
    demo.finished && demo.sim.barrelExit && demo.sim.barrel > 1 && demo.sim.phase === 'complete',
  )
})

test('each destination has unique terrain, a shareable setup and a playable line', () => {
  assert.equal(new Set(spots.map((s) => s.terrain)).size, 15)
  for (const breakSpot of spots) {
    const { id, conditions, hand, difficulty } = breakSpot
    assert.equal(spotFor(id), breakSpot)
    assert.deepEqual(
      parse('?spot=' + id + '&mode=Free+Surf&seed=' + conditions.seed).conditions,
      conditions,
    )
    for (const profile of [
      conditions,
      daily(21233, breakSpot),
      ...heightRange(breakSpot).map((height) => ({ ...conditions, height })),
    ]) {
      const sim = new Simulation(new Ocean(profile, breakSpot))
      for (let i = 0; i < 2400 && !sim.ended; i++) {
        const t = sim.duration
        const pumping = sim.ocean.closeoutDistance > 0 && t > 0.6
        const up = (t - 0.6) % 0.7 < 0.34
        sim.tick({ action: !t || (pumping && up), drive: 0, turn: pumping ? (up ? 1 : -1) : 0 })
      }
      assert.equal(sim.phase, 'complete', id)
      assert.ok(sim.distance > 40 && sim.x * hand > 22, id)
      if (difficulty === 'Beginner') assert.equal(sim.barrel, 0, id)
      if (id === 'teahupoo' || id === 'pipeline') assert.equal(sim.barrel, 0, id)
    }
  }
})
test('every coast supports a six-step lesson including barrel practice', () => {
  for (const spot of spots) {
    const demo = new Demo(spot)
    for (let i = 0; i < 1200 && !demo.finished; i++)
      demo.update(1 / 60, {
        action: demo.key === 'Space',
        turn: demo.pumpTurn || (demo.key === 'A' ? -1 : demo.key === 'D' ? 1 : 0),
        drive: demo.key === 'S' ? -1 : 0,
      })
    assert.ok(
      demo.finished && demo.sim.barrelExit && demo.sim.barrel > 1 && demo.sim.glide >= 2.6,
      spot.id,
    )
  }
})

test('Nazaré models a big-wave day while preserving offshore readings', () => {
  const spot = spotFor('nazare')
  assert.deepEqual(heightRange(spot), [12, 30])
  assert.equal(spot.conditions.height, 18)
  assert.equal(parse('?spot=nazare&mode=Free+Surf&height=99').conditions.height, 30)
  const data = { wave_height: 2, wave_direction: spot.bearing, wave_period: 16 }
  const face = localFace(data, {}, spot)
  assert.ok(face.height > 12 && face.height < 24)
  assert.equal(data.wave_height, 2)
  for (const height of [12, 18, 24, 30]) {
    const ocean = new Ocean({ ...spot.conditions, height }, spot)
    const x = ocean.section(0, 0).pocket
    const face = ocean.point(x, 0, 10).y - ocean.point(x, 0, 0).y
    assert.ok(Math.abs(face - height) < 0.15 * height)
  }
})

test('Nazaré has room for takeoff and the next wave at short periods', () => {
  const spot = spotFor('nazare')
  for (const height of [12, 18, 24]) {
    const ocean = new Ocean({ ...spot.conditions, height, period: 6 }, spot)
    const sim = new Simulation(ocean)
    assert.ok(!sim.ready)
    for (let i = 0; i < 2700 && !sim.ended; i++) sim.tick({ action: sim.time > 3, turn: 0, drive: 0 })
    assert.equal(sim.phase, 'complete')
    assert.ok(sim.time > ocean.cycle && sim.distance > 90)
  }
})

test('Mavericks shares a Pacific reef session and keeps offshore heights separate', () => {
  const spot = spotFor('mavericks')
  assert.equal(spot.name, 'Mavericks')
  assert.equal(spot.type, 'Reef')
  assert.equal(spot.code, 'US')
  assert.deepEqual(heightRange(spot), [8, 23.1])
  assert.equal(parse('?spot=mavericks&mode=Free+Surf&height=42').conditions.height, 23.1)
  const marine = { wave_height: 2.4, wave_period: 16, wave_direction: 290 }
  const face = localFace(marine, {}, spot)
  assert.ok(face.height > 8 && face.height < 18)
  assert.equal(marine.wave_height, 2.4)
})

test('big-wave takeoff builds speed through the drop and redirects it across the face', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    const straight = { action: true, turn: 0, drive: 0 }
    for (let i = 0; i < 300 && sim.phase === 'paddle'; i++) {
      const before = sim.speed
      sim.tick(straight)
      assert.ok(Math.abs(sim.speed - before) < 0.32, id)
    }
    assert.equal(sim.phase, 'ride')
    assert.ok(sim.gap / sim.wave.h < 0.36)
    const takeoff = sim.y
    const entry = sim.speed
    const across = Math.abs(sim.vx)
    for (let i = 0; i < 315; i++) sim.tick(straight)
    assert.ok(sim.y < takeoff - spot.conditions.height * 0.28, id)
    assert.ok(sim.maxSpeed > entry + 7, id)
    assert.ok(sim.speed < sim.maxSpeed - 1, id)
    assert.ok(Math.abs(sim.vx) > across * 2, id)
  }
})

test('the largest faces load the rail after a downhill run and release into a fast exit', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const height = heightRange(spot)[1]
    const ocean = new Ocean({ ...spot.conditions, height, period: 18 }, spot)
    const sim = new Simulation(ocean)
    let drop = 0,
      bottom = 0,
      exit = 0
    for (let i = 0; i < 1200 && !sim.ended; i++) {
      sim.tick({ action: sim.duration === 0, drive: 0, turn: 0 })
      if (sim.phase !== 'ride') continue
      const line = sim.gap / sim.wave.h
      const down = sim.vz - ocean.speed - ocean.drift * sim.vx
      if (!drop && line > 0.45) {
        assert.ok(down > 5 && sim.pitch < -0.3 && Math.abs(sim.yaw) < 0.75, id)
        drop = sim.duration
      }
      if (!bottom && sim.bottomLoad > 0.7) {
        assert.ok(line > 0.78 && sim.compression > 0.7, id)
        bottom = sim.duration
      }
      if (bottom && !exit && sim.bottomLoad < 0.08 && down < 0) {
        assert.ok(sim.compression < 0.55 && sim.vx * spot.hand > ocean.peel, id)
        exit = sim.duration
      }
    }
    assert.equal(sim.phase, 'complete', id)
    assert.ok(drop > 0 && bottom > drop && exit > bottom && sim.duration > exit + 1, id)
  }
})

test('an early inside rail holds a higher line, and the Nazaré turn takes more room at equal height', () => {
  function ride(id: string, turn: number) {
    const spot = spotFor(id)
    const sim = new Simulation(new Ocean({ ...spot.conditions, height: 18, period: 18 }, spot))
    let start = 0,
      depth = 0,
      loadedDistance = 0
    for (let i = 0; i < 1200 && !sim.ended; i++) {
      const line = sim.gap / sim.wave.h
      if (sim.duration && !start && line > 0.5) start = sim.duration
      const before = sim.distance
      sim.tick({ action: true, turn: start && sim.duration < start + 0.37 ? turn : 0, drive: 0 })
      if (start) depth = Math.max(depth, line)
      if (sim.bottomLoad > 0.4) loadedDistance += sim.distance - before
    }
    assert.equal(sim.phase, 'complete', id)
    assert.equal(sim.turns, turn > 0 ? 1 : 0, id)
    return { depth, loadedDistance }
  }
  for (const id of ['mavericks', 'nazare']) {
    assert.ok(ride(id, -1).depth > ride(id, 1).depth + 0.12, id)
  }
  assert.ok(ride('nazare', 0).loadedDistance > ride('mavericks', 0).loadedDistance + 2)
})

test('hard rails can bury the nose or lose grip and the crash never adds score', () => {
  for (const [id, turn, reason] of [
    ['mavericks', -1, 'Buried the nose'],
    ['nazare', 1, 'Lost your rail'],
    ['cloud9', 1, 'Lost your rail'],
  ] as const) {
    const spot = spotFor(id)
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    for (let i = 0; i < 1080 && !sim.ended; i++)
      sim.tick({ action: true, turn: sim.duration > 1 ? turn : 0, drive: 0 })
    assert.equal(sim.phase, 'wipeout', id)
    if (id !== 'cloud9') assert.equal(sim.fall, reason)
    const crash = sim.crash
    assert.ok(crash)
    const { score, distance, x, z } = sim
    const tick = () => sim.tick({ action: true, turn, drive: 1 })
    for (let i = 0; i < 18; i++) tick()
    const { rider, board } = crash
    assert.ok(Math.hypot(board.x - rider.x, board.z - rider.z) > 0.4, id)
    assert.equal(sim.resultsReady, false)
    for (let i = 0; i < 750 && !sim.resultsReady; i++) tick()
    assert.ok(crash.impact > 0 && crash.skip > 0 && sim.resultsReady, id)
    assert.deepEqual([sim.score, sim.distance, sim.x, sim.z], [score, distance, x, z])
  }
})

test('a timed brake and carve reverses a big-wave board before the foam catches it', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    for (let i = 0; i < 1200 && !sim.ended; i++) {
      const cut = sim.duration > 1 && sim.duration < 1.9
      sim.tick({
        turn: cut ? 1 : 0,
        drive: cut ? -1 : sim.duration > 1 ? 1 : 0,
        action:
          !sim.duration ||
          (sim.duration > 0.48 && sim.duration < 0.86) ||
          (sim.duration > 1.9 && (sim.duration - 1.9) % 0.85 < 0.4),
      })
    }
    assert.equal(sim.cutbacks, 1, id)
    assert.equal(sim.phase, 'complete', id)
  }
})

test('the largest sets pitch over, touch down and send foam across the trough', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const height = heightRange(spot)[1]
    const ocean = new Ocean({ ...spot.conditions, height, period: 18 }, spot)
    // Sample consecutive sections of the same breaking peak.
    const pocket = ocean.section(0, 0).pocket
    const at = (phase: number) =>
      pocket - spot.hand * ocean.peel * Math.sqrt((1.6 * height) / 9.81) * phase
    const early = ocean.point(at(0), 0, 15)
    const halfway = ocean.point(at(0.52), 0, 15)
    const landing = ocean.point(at(1), 0, 15)
    assert.ok(early.y > height * 0.8 && halfway.y < early.y && halfway.z > early.z)
    assert.ok(halfway.y > ocean.surface(at(0.52), halfway.z, 0) + height * 0.15)
    assert.ok(landing.y < ocean.surface(at(1), landing.z, 0))
    const surge = ocean.section(at(1.4), 0)
    assert.ok(surge.broken > 0.4)
    assert.ok(ocean.surface(at(1.4), surge.crest + surge.width * 0.85, 0) > height * 0.26)
    for (const period of [6, 18]) {
      const sim = new Simulation(new Ocean({ ...spot.conditions, height, period }, spot))
      for (let i = 0; i < 3600 && !sim.ended; i++)
        sim.tick({ action: sim.time >= 3, drive: 0, turn: 0 })
      assert.equal(sim.phase, 'complete', id)
      assert.ok(sim.distance > 115, id)
    }
  }
})

test('the lip outruns the face before landing and the foam continues toward shore', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    const height = heightRange(spot)[1]
    const ocean = new Ocean({ ...spot.conditions, height }, spot)
    const x = ocean.section(0, 0).pocket
    const fall = Math.sqrt((1.6 * height) / 9.81)
    // Follow one fixed cross-section through the entire impact.
    const early = ocean.section(x, fall * 0.55)
    const lip = ocean.point(x, fall * 0.55, 15)
    assert.ok(early.roll > early.curl + 0.12, id)
    assert.ok(lip.y - ocean.surface(x, lip.z, fall * 0.55) > height * 0.25, id)
    assert.equal(ocean.whitewater(early, lip.z), 0)
    const impact = ocean.section(x, fall * 1.04)
    const landed = ocean.point(x, fall * 1.04, 15)
    assert.ok(landed.y < ocean.surface(x, landed.z, fall * 1.04), id)
    assert.ok(ocean.whitewater(impact, impact.crest + impact.front * impact.width) > 0.9, id)
    const ahead = (section: typeof impact) =>
      ocean.whitewater(section, section.crest + section.width * 1.55)
    assert.equal(ahead(impact), 0)
    assert.ok(ahead(ocean.section(x, fall * 1.6)) > 0.8, id)
  }
})

test('the rider can outrun the surge after a short brake but a prolonged stall triggers a hold-down', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    for (const height of [...heightRange(spot), spot.conditions.height]) {
      for (const stall of [false, true]) {
        const ocean = new Ocean({ ...spot.conditions, height }, spot)
        const sim = new Simulation(ocean)
        for (let i = 0; i < 1600 && !sim.ended; i++) {
          const brake = sim.duration > 1 && (stall || sim.duration < 1.6)
          sim.tick({ action: sim.duration < 0.3, turn: 0, drive: brake ? -1 : 0 })
        }
        if (stall) {
          assert.equal(sim.fall, 'Caught in whitewater', id)
          assert.ok(ocean.whitewater(sim.wave, sim.z) > 0.64, id)
          for (let i = 0; i < 270 && !sim.crash?.hold?.submerged; i++)
            sim.tick({ action: false, turn: 0, drive: 0 })
          assert.ok(sim.crash?.hold?.submerged, id)
        } else assert.equal(sim.phase, 'complete', id)
      }
    }
  }
})

test('only Esperance wipeouts roll for a shark, once and after impact', (t) => {
  let roll = 0.05
  const random = t.mock.method(Math, 'random', () => roll)
  for (const spot of spots) {
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    sim.finish('Lost your rail')
    assert.equal(sim.crash?.sharkDirection, spot.id === 'esperance' ? -1 : 0)
    assert.ok(sim.crash && sim.crash.sharkTime < 0)
    for (let i = 0; i < 300; i++) sim.tick({ action: false, turn: 0, drive: 0 })
    assert.equal(sim.resultsReady, spot.id !== 'esperance' && !sim.ocean.big)
    assert.equal(sim.crash.showingShark, spot.id === 'esperance')
    for (let i = 0; i < 390; i++) sim.tick({ action: false, turn: 0, drive: 0 })
    assert.equal(sim.crash.showingShark, false)
    assert.ok(sim.crash.hold && sim.crash.hold.surfaceTime > 0)
    assert.ok(sim.resultsReady)
  }
  assert.equal(random.mock.callCount(), 1)
  const spot = spotFor('esperance')
  for (const n of [0.15, 0.25, 0.91]) {
    roll = n
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    sim.finish('Lost your rail')
    assert.equal(sim.crash?.sharkDirection, n < 0.25 ? 1 : 0)
  }
  const complete = new Simulation(new Ocean(spot.conditions, spot))
  complete.finish('')
  assert.equal(complete.crash, undefined)
  assert.equal(random.mock.callCount(), 4)
})

test('big-wave wipeouts roll with the current, dive twice and surface before results', () => {
  for (const id of ['mavericks', 'nazare']) {
    const spot = spotFor(id)
    let previousDepth = 0
    let previousDuration = 0
    for (const height of heightRange(spot)) {
      const sim = new Simulation(new Ocean({ ...spot.conditions, height, period: 18 }, spot))
      for (let i = 0; i < 1200 && !sim.ended; i++)
        sim.tick({ action: true, drive: 0, turn: sim.duration > 1 ? -1 : 0 })
      const crash = sim.crash
      assert.ok(crash, id)
      const { score, x, z } = sim
      let entryZ = 0
      let crossed = 0
      let under = false
      const depths: number[] = []
      for (let i = 0; i < 900 && !sim.resultsReady; i++) {
        sim.tick({ action: false, drive: 0, turn: 0 })
        const hold = crash.hold
        if (!hold) continue
        if (under !== hold.submerged) {
          under = hold.submerged
          crossed++
          if (under) entryZ = crash.rider.z
        }
        const { rider } = crash
        const depth = sim.ocean.surface(rider.x, rider.z, sim.age) - rider.y
        assert.ok(Math.abs(depth - hold.depth) < 0.001)
        const target = [0.27, 0.43, 0.59][depths.length]
        if (hold.time >= target * hold.duration) depths.push(depth)
        if (hold.surfaceTime < 1) assert.equal(sim.resultsReady, false)
      }
      const hold = crash.hold
      assert.ok(hold && sim.resultsReady)
      assert.equal(crossed, 2)
      assert.ok(depths[0] > depths[1] + 0.5 && depths[2] > depths[1] + 0.5)
      assert.ok(hold.spin > Math.PI * 2 && crash.rider.z > entryZ + 5)
      assert.ok(hold.depth < 0.5 && hold.recovery === 1 && hold.surfaceTime > 1)
      assert.ok(hold.maxDepth > previousDepth && hold.duration > previousDuration)
      previousDepth = hold.maxDepth
      previousDuration = hold.duration
      assert.deepEqual([sim.score, sim.x, sim.z], [score, x, z])
    }
  }
})

test('each break plays a full launch before the wipeout hits water', () => {
  for (const spot of spots) {
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    for (let i = 0; i < 2200 && !sim.ended; i++)
      sim.tick({ action: true, drive: 0, turn: sim.duration > 1 ? 1 : 0 })
    const crash = sim.crash
    assert.ok(crash, spot.id)
    for (let i = 0; i < 300 && crash.impact < 0; i++) {
      assert.equal(sim.resultsReady, false)
      sim.tick({ action: false, drive: 0, turn: 0 })
    }
    assert.ok(crash.impact >= 0.6, spot.id)
    assert.equal(sim.resultsReady, false)
    assert.equal(sim.glide, 0)
  }
})

test('clean rides glide through the celebration without changing the result or restart point', () => {
  for (const spot of spots) {
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    for (let i = 0; i < 2400 && !sim.ended; i++) {
      const t = sim.duration
      const pumping = sim.ocean.closeoutDistance > 0 && t > 0.6
      const up = (t - 0.6) % 0.7 < 0.34
      sim.tick({ action: !t || (pumping && up), drive: 0, turn: pumping ? (up ? 1 : -1) : 0 })
    }
    assert.equal(sim.phase, 'complete', spot.id)
    const { x, z, score, distance, duration, maxSpeed } = sim
    for (let i = 0; i < 270 && !sim.resultsReady; i++) {
      sim.tick({ action: false, drive: -1, turn: 1 })
      assert.ok(sim.speed > 0 && Number.isFinite(sim.y))
      if (sim.glide < 2.5) assert.equal(sim.resultsReady, false)
    }
    assert.ok(sim.resultsReady && sim.glide >= 2.5, spot.id)
    assert.ok(Math.hypot(sim.x - x, sim.z - z) > 10, spot.id)
    assert.deepEqual(sim.endPosition, { x, z })
    assert.deepEqual(
      [sim.score, sim.distance, sim.duration, sim.maxSpeed],
      [score, distance, duration, maxSpeed],
    )
    assert.equal(sim.crash, undefined)
  }
})

test('smaller breaks show a short underwater tumble and surface before results', (t) => {
  t.mock.method(Math, 'random', () => 0.8)
  for (const spot of spots) {
    const sim = new Simulation(new Ocean(spot.conditions, spot))
    if (sim.ocean.big) continue
    const idle = { action: false, drive: 0, turn: 0 }
    sim.finish('Clipped the lip')
    const crash = sim.crash!
    let submerged = 0
    let peak = 0
    for (let i = 0; i < 450 && !sim.resultsReady; i++) {
      sim.tick(idle)
      const hold = crash.hold
      if (!hold) continue
      if (hold.submerged) submerged++
      peak = Math.max(peak, hold.depth)
      if (hold.surfaceTime < 0.7) assert.equal(sim.resultsReady, false)
    }
    assert.ok(sim.resultsReady && crash.hold, spot.id)
    assert.ok(submerged > 60 && submerged < 115, spot.id)
    assert.ok(peak > 1 && peak < 2.5 && crash.hold.spin > Math.PI, spot.id)
    assert.equal(crash.hold.recovery, 1)
    assert.equal(crash.hold.submerged, false)
  }
})
