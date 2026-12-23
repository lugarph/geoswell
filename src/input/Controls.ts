import { clamp } from '../ocean/wave'
export class Controls {
  keys = new Set<string>()
  touch = { turn: 0, drive: 0, action: false }
  reset() {
    this.keys.clear()
    this.touch = { turn: 0, drive: 0, action: false }
  }
  read() {
    const k = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    const pad = navigator.getGamepads?.()[0]
    const axis = (n: number) => (Math.abs(pad?.axes[n] ?? 0) > 0.15 ? pad!.axes[n] : 0)
    return {
      turn: clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + axis(0) + this.touch.turn, -1, 1),
      drive: clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - axis(1) + this.touch.drive, -1, 1),
      action: this.keys.has('Space') || this.touch.action || !!pad?.buttons[0]?.pressed,
    }
  }
}
