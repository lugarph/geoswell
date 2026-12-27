import { clamp } from '../ocean/wave.ts'

type Vec = [number, number, number]
// The weight above the board. The feet go where the board goes at once. The
// hips lag behind on bent legs, and the arms lag behind the hips.
export class Balance {
  readonly hips: Vec = [0, 0, 0]
  readonly arms: Vec = [0, 0, 0]
  private hipSpeed: Vec = [0, 0, 0]
  private armSpeed: Vec = [0, 0, 0]
  private felt: Vec = [0, 0, 0]
  // Acceleration of the board along its own width, deck and length.
  advance(push: Vec, hold: number, dt: number) {
    for (let i = 0; i < 3; i++) {
      // Knees and ankles soak up the sharpest knocks.
      this.felt[i] += (clamp(push[i], -34, 34) * hold - this.felt[i]) * Math.min(1, 22 * dt)
      const legs = i === 1 ? 150 : 105
      const pull = -0.62 * this.felt[i] - legs * this.hips[i] - 9.5 * this.hipSpeed[i]
      this.hipSpeed[i] += pull * dt
      this.hips[i] = clamp(this.hips[i] + this.hipSpeed[i] * dt, -0.15, i === 1 ? 0.05 : 0.15)
      const drag = -0.8 * this.felt[i] - 0.5 * pull - 62 * this.arms[i] - 6 * this.armSpeed[i]
      this.armSpeed[i] += drag * dt
      this.arms[i] = clamp(this.arms[i] + this.armSpeed[i] * dt, -0.24, 0.24)
    }
  }
}
