import { Simulation, step, type Actions } from './Simulation.ts'
import { breaks } from '../ocean/breaks.ts'
import { Ocean } from '../ocean/wave.ts'
import { spot as cloud9, type Spot } from '../locations/cloud9.ts'

const pumpTicks = 69
const pumpCount = 5

// Durations are simulation ticks. The wave only advances while the requested
// input is present. Releasing a held control is a separate part of a maneuver.
export const chapters = [
  { title: 'Paddle toward the wave', camera: 'Follow', ticks: 90, hold: 90, key: 'Space' },
  { title: 'Stand up', camera: 'Follow', ticks: 90, hold: 0, key: '' },
  { title: 'Carve down', camera: 'Follow', ticks: 117, hold: 67, key: 'A' },
  { title: 'Turn back up', camera: 'Follow', ticks: 121, hold: 62, key: 'D' },
  { title: 'Stall into the barrel', camera: 'Follow', ticks: 42, hold: 42, key: 'S' },
  {
    title: 'Pump out of the barrel',
    camera: 'Chase',
    ticks: pumpTicks * pumpCount + 14,
    hold: 32,
    key: 'Space',
  },
] as const

export class Demo {
  readonly sim: Simulation
  constructor(spot: Spot = cloud9) {
    this.sim = new Simulation(
      // Practice always uses a moderate, hollow wave, even at longboard spots.
      new Ocean(
        {
          ...cloud9.conditions,
          hour: spot.conditions.hour,
          direction: spot.bearing - 3,
          windFrom: (spot.bearing + 170) % 360,
        },
        {
          ...spot,
          difficulty: 'Beginner',
          catchWindow: cloud9.catchWindow,
          peak: -spot.hand * 42,
          peel: cloud9.peel,
          power: 1,
          shelf: -32,
          inside: 59,
          reach: 0,
          start: cloud9.start,
        },
        breaks.cloud9,
      ),
    )
  }
  index = 0
  tick = 0
  paused = false
  private budget = 0
  input: Actions = { turn: 0, drive: 0, action: false }

  get alpha() {
    return Math.min(1, this.budget / step)
  }
  get chapter() {
    return chapters[this.index]
  }
  get progress() {
    return this.tick / this.chapter.ticks
  }
  get celebrating() {
    return this.sim.phase === 'complete' && !this.finished
  }
  get finished() {
    return this.sim.resultsReady
  }
  get key() {
    // Five strokes in slow motion. Pause at the bottom of each crouch
    // until the player releases, then wait for the next press.
    if (this.index === 5)
      return this.tick < pumpTicks * pumpCount && this.tick % pumpTicks < this.chapter.hold
        ? 'Space'
        : ''
    return this.tick < this.chapter.hold ? this.chapter.key : ''
  }
  get pumpTurn() {
    if (this.index !== 5 || this.tick >= pumpTicks * pumpCount) return 0
    return this.key ? 1 : -1
  }
  get matches() {
    if (this.sim.ended) return true
    const { action, turn, drive } = this.input
    if (this.key === 'S') return drive < -0.45 && !action && Math.abs(turn) < 0.25
    if (Math.abs(drive) > 0.45) return false
    if (this.pumpTurn) return turn * this.pumpTurn > 0.45 && action === (this.pumpTurn === 1)
    if (this.key === 'A') return !action && turn < -0.45
    if (this.key === 'D') return !action && turn > 0.45
    return Math.abs(turn) < 0.25 && action === (this.key === 'Space')
  }
  get wrong() {
    return (
      !this.matches &&
      (this.input.action || Math.abs(this.input.turn) >= 0.25 || Math.abs(this.input.drive) > 0.45)
    )
  }
  update(seconds: number, input: Actions) {
    if (this.paused || this.finished) return 0
    this.input = input
    if (!this.matches) return 0
    // Normalize partial stick deflections to the same safe practice line as keys.
    const actions = {
      action: input.action,
      drive: this.key === 'S' ? -1 : 0,
      turn: Math.abs(input.turn) > 0.45 ? Math.sign(input.turn) : 0,
    }
    let elapsed = 0
    this.budget += seconds * (this.sim.ended ? 1 : 0.72)
    while (this.budget >= step && this.matches && !this.finished) {
      this.budget -= step
      this.sim.tick(actions)
      elapsed += step
      if (this.sim.ended) continue
      this.tick++
      if (this.progress === 1) {
        if (this.index === chapters.length - 1) {
          this.sim.finish('')
          this.budget = 0
        } else {
          this.index++
          this.tick = 0
        }
        break
      }
    }
    if (!this.matches) this.budget = 0
    return elapsed
  }
}
