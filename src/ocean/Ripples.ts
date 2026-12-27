import { clamp } from './wave.ts'

// Small waves made by the board and the body, on top of the big one. A square
// of water around the surfer carries its own height and foam. Anything that
// pushes on it sends out rings and wakes at the speed of real ripples.
export class Ripples {
  readonly cells: number
  // Metres across.
  readonly size: number
  // World position of the first cell.
  x = 0
  z = 0
  // Slope along x and z, height and foam. This is what the shader reads.
  readonly data: Uint8Array
  readonly height: Float32Array
  readonly foam: Float32Array
  private speed: Float32Array
  private spare: Float32Array
  private left = 0
  constructor(cells = 128, size = 15) {
    this.cells = cells
    this.size = size
    const n = cells * cells
    this.height = new Float32Array(n)
    this.speed = new Float32Array(n)
    this.foam = new Float32Array(n)
    this.spare = new Float32Array(n)
    this.data = new Uint8Array(4 * n)
    this.clear()
  }
  get cell() {
    return this.size / this.cells
  }
  clear() {
    for (const a of [this.height, this.speed, this.foam]) a.fill(0)
    for (let i = 0; i < this.data.length; i++) this.data[i] = i % 4 === 3 ? 0 : 128
    this.left = 0
  }
  // Keep the square around a point. The water in it stays where it was.
  centre(x: number, z: number) {
    const { cells: n, cell } = this
    const dx = Math.round((x - this.size / 2 - this.x) / cell)
    const dz = Math.round((z - this.size / 2 - this.z) / cell)
    if (!dx && !dz) return
    this.x += dx * cell
    this.z += dz * cell
    if (Math.abs(dx) >= n || Math.abs(dz) >= n) return this.clear()
    for (const a of [this.height, this.speed, this.foam]) {
      this.spare.fill(0)
      for (let j = Math.max(0, -dz); j < Math.min(n, n - dz); j++) {
        const from = (j + dz) * n
        this.spare.set(
          a.subarray(from + Math.max(0, dx), from + Math.min(n, n + dx)),
          j * n + Math.max(0, -dx),
        )
      }
      a.set(this.spare)
    }
  }
  // Push the water at a point. Down is in metres per second, foam from 0 to 1.
  push(x: number, z: number, radius: number, down: number, foam = 0) {
    const { cells: n, cell } = this
    const u = (x - this.x) / cell,
      v = (z - this.z) / cell
    const r = Math.max(1.2, radius / cell)
    const far = Math.ceil(2 * r)
    const i0 = Math.max(2, Math.floor(u - far)),
      i1 = Math.min(n - 3, Math.ceil(u + far))
    const j0 = Math.max(2, Math.floor(v - far)),
      j1 = Math.min(n - 3, Math.ceil(v + far))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = ((i - u) ** 2 + (j - v) ** 2) / (r * r)
        if (d > 4) continue
        const k = j * n + i
        // Water pushed down in the middle has to come up around it.
        this.speed[k] -= down * (1 - d) * Math.exp(-d)
        this.foam[k] = Math.min(1.4, this.foam[k] + foam * Math.exp(-1.4 * d))
      }
  }
  // Drift is how fast the water itself moves, in metres per second.
  advance(dt: number, driftX = 0, driftZ = 0) {
    this.x += driftX * dt
    this.z += driftZ * dt
    this.left = Math.min(0.07, this.left + dt)
    const h = 1 / 60
    while (this.left >= h) {
      this.left -= h
      this.step(h)
    }
    this.pack()
  }
  private step(dt: number) {
    const { cells: n, cell, height, speed, foam, spare } = this
    const c = 2.1
    const k = ((c * c) / (cell * cell)) * dt
    const calm = Math.exp(-1.15 * dt)
    const settle = Math.exp(-0.62 * dt)
    for (let j = 1; j < n - 1; j++)
      for (let i = j * n + 1; i < (j + 1) * n - 1; i++) {
        const around = height[i - 1] + height[i + 1] + height[i - n] + height[i + n]
        speed[i] = (speed[i] + k * (around - 4 * height[i])) * calm
        const near = foam[i - 1] + foam[i + 1] + foam[i - n] + foam[i + n]
        spare[i] = (foam[i] + 0.02 * (near - 4 * foam[i])) * settle
      }
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const at = j * n + i
        // Soak up waves near the border so that they do not bounce back.
        const edge = Math.min(i, j, n - 1 - i, n - 1 - j)
        const rim = edge < 10 ? 0.8 + 0.02 * edge : 1
        speed[at] *= rim
        height[at] = clamp((height[at] + speed[at] * dt) * rim, -0.45, 0.45)
        foam[at] = spare[at] * rim
      }
  }
  private pack() {
    const { cells: n, cell, height, foam, data } = this
    const slope = 127 / (2 * cell) / 1.2
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const at = j * n + i,
          k = 4 * at
        data[k] = clamp(128 + slope * (height[at + 1] - height[at - 1]), 0, 255)
        data[k + 1] = clamp(128 + slope * (height[at + n] - height[at - n]), 0, 255)
        data[k + 2] = clamp(128 + 282 * height[at], 0, 255)
        data[k + 3] = clamp(255 * foam[at], 0, 255)
      }
  }
}
