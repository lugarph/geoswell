import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Demo } from '../src/engine/Demo.ts'

const idle = { action: false, turn: 0, drive: 0 }
const paddle = { ...idle, action: true }
const left = { ...idle, turn: -1 }
const stall = { ...idle, drive: -1 }
const right = { ...idle, turn: 1 }

test('the lesson waits for each real input, including release and centering', () => {
  const d = new Demo()
  function blocked(input: typeof idle) {
    const before = [d.index, d.tick, d.sim.time]
    d.update(60, input)
    assert.deepEqual([d.index, d.tick, d.sim.time], before)
  }
  blocked(idle)
  blocked(right)
  d.update(0.55, paddle)
  assert.ok(d.progress > 0 && d.progress < 1)
  blocked(idle)
  d.update(3, paddle)
  assert.equal(d.sim.phase, 'ride')
  assert.equal(d.index, 1)
  blocked(paddle)
  d.update(2, idle)
  assert.equal(d.index, 2)
  blocked(idle)
  blocked(right)
  blocked({ ...left, action: true })
  d.update(2, left)
  blocked(left)
  assert.equal(d.index, 2)
  d.update(2, idle)
  assert.equal(d.index, 3)
  blocked(left)
  blocked(idle)
  d.update(2, right)
  blocked(right)
  d.update(2, idle)
  assert.equal(d.index, 4)
  blocked(idle)
  blocked(left)
  blocked(paddle)
  d.update(2, stall)
  assert.equal(d.index, 5)
  assert.ok(d.sim.drive < -0.9)
  blocked(stall)
  blocked(idle)
  blocked(right)
  for (let i = 0; i < 5; i++) {
    blocked(idle)
    blocked(paddle)
    d.update(1, { ...right, action: true })
    assert.ok(d.sim.pump.loading && d.sim.pump.load > 0.9)
    blocked(paddle)
    assert.equal(d.finished, false)
    blocked(idle)
    d.update(1, left)
    if (i === 0) assert.ok(d.sim.inTube)
  }
  d.update(0.3, idle)
  assert.ok(d.celebrating && !d.sim.inTube && d.sim.barrelExit)
  d.paused = true
  blocked(idle)
  d.paused = false
  d.update(1, left)
  assert.ok(d.sim.glide > 0.95 && d.celebrating)
  d.update(2, paddle)
  assert.ok(d.finished && !d.celebrating)
  assert.ok(d.sim.turns >= 1)
  blocked(paddle)
})

test('practice waits when paused and is consistent across frame rates and stick strengths', () => {
  for (const fps of [25, 60, 120]) {
    const d = new Demo()
    d.paused = true
    d.update(10, paddle)
    assert.equal(d.tick, 0)
    d.paused = false
    for (let i = 0; i < fps * 18 && !d.finished; i++) {
      const input =
        d.key === 'Space'
          ? paddle
          : d.key === 'A'
            ? { ...left, turn: -0.55 }
            : d.key === 'D'
              ? right
              : d.key === 'S'
                ? { ...stall, drive: -0.6 }
                : idle
      d.update(1 / fps, d.pumpTurn ? { ...input, turn: d.pumpTurn * 0.7 } : input)
    }
    assert.ok(d.finished)
    assert.ok(Math.abs(d.sim.time - d.sim.glide - 9.1) < 0.001)
  }
})
