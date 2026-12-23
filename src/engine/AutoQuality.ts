// Choose a graphics level from the measured frame rate. A low rate alone does
// not mean the GPU is struggling: battery savers and some displays stop at 30.
// Step down on trial, and go back if drawing less did not make it any faster.
export class AutoQuality {
  fps = 0
  private last = 0
  private start = 0
  private frames = 0
  private trial?: { level: number; fps: number }
  private raised = -1
  private ceiling = 2
  private steady = 0
  private display: { cap: number }
  // Share the display between instances so each break does not test it again.
  // Cap is the rate it holds us to, once lower levels have proved no faster.
  constructor(display = { cap: 0 }) {
    this.display = display
  }

  // Discard the current sample, for example while a panel is open.
  pause() {
    this.last = 0
  }
  // Returns the level to draw next. Raising it rebuilds the ocean mesh, so
  // only do that while calm, not in the middle of a ride.
  frame(now: number, level: number, calm: boolean) {
    // The browser stops sending frames to a hidden tab.
    if (!this.last || now - this.last > 1000) this.restart(now)
    else if (now > this.start) this.frames++
    this.last = now
    if (now - this.start < 2000) return level
    this.fps = Math.round((this.frames * 1000) / (now - this.start))
    const next = this.choose(level, calm)
    // Leave the pause for rebuilding the mesh out of the next sample.
    this.restart(next === level ? now : now + 500)
    return next
  }
  private restart(at: number) {
    this.start = at
    this.frames = 0
  }
  private choose(level: number, calm: boolean) {
    const { fps } = this
    if (this.display.cap && fps > this.display.cap * 1.3) this.display.cap = 0
    const slow = fps < (this.display.cap ? this.display.cap * 0.85 : 36)
    if (this.trial) {
      if (slow && fps <= this.trial.fps * 1.12) {
        if (level > 0) return level - 1
        // Too slow even for a capped display, so stay at the bottom.
        if (fps >= 24) {
          if (!calm) return level
          this.display.cap = fps
          level = this.trial.level
        }
        this.trial = undefined
        return level
      }
      this.trial = undefined
    }
    if (slow) {
      this.steady = 0
      if (level === 0) return level
      if (this.raised === level) this.ceiling = level - 1
      this.trial = { level, fps }
      return level - 1
    }
    // Recover from a passing slowdown. A level that fails again is ruled out.
    this.steady = fps >= (this.display.cap ? this.display.cap * 0.93 : 55) ? this.steady + 1 : 0
    if (calm && this.steady >= 5 && level < this.ceiling) {
      this.steady = 0
      this.raised = level + 1
      return this.raised
    }
    return level
  }
}
