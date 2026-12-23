import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Board } from '../src/engine/Board.ts'
import { Simulation, step } from '../src/engine/Simulation.ts'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { bottomTurn } from './ride.ts'

test('a falling board retains momentum, loses fin grip and absorbs a landing through bent knees', () => {
  function drop(bend: number) {
    const b = new Board()
    b.float(0)
    b.y += 1.4
    let impact = 0
    for (let i = 0; i < 190; i++) {
      b.advance(0, bend, step)
      if (i === 26) {
        assert.ok(Math.abs(b.vy + 9.81 * 27 * step) < 1e-6)
        assert.equal(b.grip(9, 1, 0, 0, 0, step), 0)
      }
      impact = Math.max(impact, b.impact)
    }
    assert.equal(b.contact, 1)
    assert.ok(Math.abs(b.y - 0.045) < 0.01)
    return impact
  }
  assert.ok(drop(0) > 0.9 && drop(0.9) < 0.65)
})

test('an overloaded rail slides and recovers when released, with more tolerance for learners', () => {
  const loaded = (assist: number) => {
    const b = new Board()
    for (let i = 0; i < 80; i++) b.grip(15, 1, 0, 0, assist, step)
    return b
  }
  const board = loaded(0)
  assert.ok(board.slip > 0.7 && loaded(1).slip < 0.05)
  for (let i = 0; i < 90; i++) board.grip(15, 0, 0, 0, 0, step)
  assert.ok(board.slip < 0.05)
  assert.ok(board.grip(9, 0, 0, 0, 0, step) > board.grip(9, 0, 0, 1, 0, step))
})

test('steering and pumping cannot accelerate an airborne board', () => {
  const p = spotFor('pipeline')
  const s = new Simulation(new Ocean(p.conditions, p))
  for (let i = 0; i < 400 && s.duration < 1; i++) s.tick({ action: !s.duration, turn: 0, drive: 0 })
  s.board.y += 1.5
  s.tick({ action: false, turn: 0, drive: 0 })
  const { vx, vz } = s
  for (let i = 0; i < 18; i++) {
    s.tick({ action: true, turn: 1, drive: 1 })
    assert.equal(s.contact, 0)
    assert.equal(s.vx, vx)
    assert.equal(s.vz, vz)
    assert.equal(s.pump.drive, 0)
  }
})

test('beginner trim can finish hands-free but each advanced and expert break demands input', () => {
  for (const p of spots) {
    if (p.difficulty === 'Intermediate') continue
    const s = new Simulation(new Ocean(p.conditions, p))
    for (let i = 0; i < 2500 && !s.ended; i++)
      s.tick({ action: s.phase === 'paddle', turn: 0, drive: 0 })
    assert.equal(s.phase, p.difficulty === 'Beginner' ? 'complete' : 'wipeout', p.id)
    if (s.ocean.big) assert.equal(s.fall, 'Missed the bottom turn', p.id)
  }
})

test('a timed bottom turn redirects the descent and an unbroken hard rail loses control', () => {
  for (const name of ['mavericks', 'nazare']) {
    const p = spotFor(name)
    for (const hold of [0.6, 8]) {
      const s = new Simulation(new Ocean(p.conditions, p))
      const steer = bottomTurn(0.52, hold)
      let entry = 0,
        exit = 0
      for (let i = 0; i < 1800 && !s.ended; i++) {
        const turn = steer(s)
        if (turn && !entry) entry = Math.abs(s.vx)
        if (entry && !turn) exit = Math.max(exit, Math.abs(s.vx))
        s.tick({ action: !s.duration, turn, drive: 0 })
      }
      if (hold === 0.6) {
        assert.ok(entry > 0 && exit > entry + 2, name)
        assert.equal(s.phase, 'complete', name)
      } else assert.equal(s.phase, 'wipeout', name)
    }
  }
})

test('the same board accelerates more on a steep wall than on flat water', () => {
  const p = spotFor('teahupoo')
  function coast(slope: number) {
    const ocean = new Ocean(p.conditions, p)
    const s = new Simulation(ocean)
    for (let i = 0; i < 400 && s.duration < 1; i++) s.tick({ action: !s.duration, drive: 0, turn: 0 })
    const { y, z, vz, vx } = s
    ocean.surface = (_x, at) => y - 0.045 - slope * (at - z)
    s.tick({ action: false, drive: 0, turn: 0 })
    return { down: s.vz - vz, along: (s.vx - vx) * p.hand }
  }
  const steep = coast(0.7),
    flat = coast(0)
  assert.ok(steep.down > flat.down && steep.along > flat.along)
})
