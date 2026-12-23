import { clamp, smooth } from '../ocean/wave.ts'

// Distances are relative to the travelling wave. Positive down means
// movement toward the trough, positive rail turns back up the face.
type Face = { down: number; rail: number; line: number; height: number }

// One downstroke and one extension. All times are in simulation seconds.
export class Pump {
  // The paddle button is still down on takeoff. Wait for a new press.
  private held = true
  loading = false
  private elapsed = 0
  private target = 0.32
  private recovery = 0
  private releaseLoad = 0
  private strength = 0
  private feedback = 0
  private rise = 0
  private transfer = 0
  private connected = false
  get active() {
    return this.loading ? this.timing < 1.92 : this.recovery > 0 && this.strength > 0
  }
  get visible() {
    return this.loading || this.feedback > 0
  }
  get cue() {
    if (this.loading) {
      if (this.timing > 1.55) return 'Release to reset'
      if (this.rise < 0.012) return 'Climb →'
      return 'Release on green ←'
    }
    if (this.held) return 'Release to reset'
    if (this.strength < 0.62) return this.timing < 1 ? 'Too early' : 'Too late'
    if (this.rise < 0.025 && this.recovery < 0.62) return 'Climb higher →'
    if (!this.connected) return '← Turn down'
    return this.recovery > 0.23 ? 'Driving' : 'Climb again →'
  }

  get timing() {
    return this.elapsed / this.target
  }
  get load() {
    if (this.loading) return smooth(0, 0.94, this.timing)
    return this.releaseLoad * smooth(0.28, 1, this.recovery)
  }
  get extension() {
    return this.releaseLoad * Math.sin(Math.PI * this.recovery) ** 2
  }
  get drive() {
    // Pressure peaks just after the legs start extending, as the
    // board rolls back onto its downhill rail.
    const pressure = Math.sin(Math.PI * this.recovery ** 0.68) ** 2
    return this.releaseLoad * pressure * this.strength * this.transfer
  }

  private travel({ down, rail, line, height }: Face, dt: number) {
    // The edges have little room to load the board. Keep the useful
    // excursion proportional to face size up to the reach of a short turn.
    const tall = smooth(5.5, 8, height)
    const wall = smooth(0.1, 0.3, line) * (1 - smooth(0.59 + 0.19 * tall, 0.96 + 0.14 * tall, line))
    const scale = clamp(height, 1.55, 4.5)
    if (this.loading || this.recovery > 0.62) {
      this.rise += (Math.max(0, -down) * dt * smooth(0.04, 0.46, rail) * wall) / scale
    }
    // Only return energy once the board has actually reversed downhill.
    this.transfer =
      wall * smooth(0.012, 0.063, this.rise) * smooth(0.04, 0.48, -rail) * smooth(0.045, 0.74, down)
    if (this.drive > 0.22) this.connected = true
  }

  update(pressed: boolean, canPump: boolean, speed: number, big: boolean, dt: number, face: Face) {
    this.feedback = Math.max(0, this.feedback - dt)
    this.transfer = 0
    const start = pressed && !this.held
    this.held = pressed
    // The board needs time to run back down the face between strokes.
    this.recovery = Math.max(0, this.recovery - dt / (this.target * (big ? 1.85 : 1.22)))
    if (start && canPump && this.recovery < 0.5) {
      this.target = (big ? 0.46 : 0.37) - 0.08 * smooth(3, 11, speed)
      this.rise = 0
      this.connected = false
      this.loading = true
      this.elapsed = 0
      this.recovery = 0
    }
    if (this.active && canPump) this.travel(face, dt)
    if (!this.loading) {
      if (!canPump) this.feedback = 0
      return
    }
    if (pressed && canPump) {
      this.elapsed += dt
      return
    }
    // Unweighting too early leaves the legs little room to drive. A long
    // static crouch loses the rebound even though the rider still stands up.
    this.releaseLoad = this.load
    this.strength = canPump
      ? smooth(0.26, 0.84, this.timing) * (1 - smooth(1.23, 1.92, this.timing))
      : 0
    this.loading = false
    this.recovery = 1
    this.feedback = canPump ? 0.62 : 0
  }
}
