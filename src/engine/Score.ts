import { clamp, smooth } from '../ocean/wave.ts'

export type Move = 'Bottom turn' | 'Top turn' | 'Snap' | 'Cutback' | 'Air'
// Velocities are relative to the travelling wave. Positive down is toward the
// trough. Line runs from 0 at the crest to about 1 at the foot of the face.
type Ride = {
  along: number
  down: number
  line: number
  // Positive rail turns up the face, negative rail turns down it.
  rail: number
  trail: number
  height: number
  peel: number
  rebound: number
  cutbacks: number
  airs: number
}

const worth: Record<Move, number> = {
  'Bottom turn': 120,
  'Top turn': 160,
  Snap: 240,
  Cutback: 320,
  Air: 360,
}
// Smallest change of course, in radians, that ends one turn and starts another.
const settle = 0.12

// Judge what the board did. A turn runs from one extreme of the course to the
// next and only counts if the rider set the rail and it moved the board up or
// down the face at speed. Tapping left and right in trim is worth nothing, and
// so is the assisted redirection at the foot of a big drop.
export class Score {
  total = 0
  readonly moves: Partial<Record<Move, number>> = {}
  private earned = 0
  private side = 0
  private from = 0
  private extreme = 0
  private high = 0
  private low = 1
  private pace = 0
  private near = 0
  private snap = 0
  private set = 0
  private cutbacks = 0
  private airs = 0

  update(r: Ride) {
    if (r.cutbacks > this.cutbacks) {
      this.cutbacks = r.cutbacks
      this.award('Cutback', 1, r.height)
      this.side = 0
    }
    if (r.airs > this.airs) {
      this.airs = r.airs
      this.award('Air', 1, r.height)
      this.side = 0
    }
    // Course has no useful extreme while the board is stalled or reversing.
    if (r.along < 1.5) {
      this.side = 0
      return
    }
    const course = Math.atan2(r.down, r.along)
    if (!this.side) {
      this.side = 1
      this.from = this.extreme = course
      this.begin(r)
    }
    this.high = Math.min(this.high, r.line)
    this.low = Math.max(this.low, r.line)
    this.pace = Math.max(this.pace, Math.hypot(r.along, r.down))
    this.near = Math.max(this.near, 1 - smooth(3, 16, -r.trail))
    this.snap = Math.max(this.snap, r.rebound)
    this.set = Math.max(this.set, -this.side * r.rail)
    if ((course - this.extreme) * this.side > 0) this.extreme = course
    else if ((this.extreme - course) * this.side > settle) {
      this.judge(r)
      this.side *= -1
      this.from = this.extreme
      this.extreme = course
      this.begin(r)
    }
  }

  private begin(r: Ride) {
    this.high = this.low = r.line
    this.pace = this.near = this.snap = this.set = 0
  }

  private judge(r: Ride) {
    const swing = Math.abs(this.extreme - this.from)
    const quality =
      smooth(0.3, 1.15, swing) *
      smooth(0.2, 0.6, this.set) *
      smooth(0.09, 0.36, this.low - this.high) *
      (0.4 + 0.6 * smooth(0.5, 1.5, this.pace / r.peel)) *
      (0.55 + 0.45 * this.near)
    const move = this.side < 0 ? 'Bottom turn' : this.snap > 0.6 ? 'Snap' : 'Top turn'
    if (quality > 0.08) this.award(move, quality, r.height)
  }

  private award(move: Move, quality: number, height: number) {
    const count = this.moves[move] ?? 0
    this.moves[move] = count + 1
    // Repeats fade. Mixing maneuvers lifts everything already landed.
    const size = clamp(0.88 + 0.06 * height, 0.9, 2)
    this.earned += worth[move] * quality * size * Math.max(0.2, 0.75 ** count)
    this.total = this.earned * (1 + 0.12 * (Object.keys(this.moves).length - 1))
  }
}
