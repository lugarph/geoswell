import type { Simulation } from './engine/Simulation.ts'
import type { Mode } from './weather/conditions.ts'

type Attempt = {
  index: number
  spot: string
  mode: Mode | 'Lesson'
  retry: boolean
  phase: Simulation['phase']
  seconds: number
  rideSeconds: number
}
export type Batch = {
  session: string
  returning: boolean | null
  attempts: Attempt[]
}

// Keep only the first day of play on this device. The random session key
// lives in memory for one page load, including trips back to the map.
function returningPlayer() {
  if (typeof window === 'undefined') return null
  try {
    const key = 'geoswell.firstSurfDay'
    const today = new Date().toISOString().slice(0, 10)
    const first = localStorage.getItem(key)
    if (!first) localStorage.setItem(key, today)
    return !!first && first < today
  } catch {
    return null
  }
}

const seconds = (n: number) => Math.min(86400, Math.round(n * 10) / 10)

export class Gameplay {
  private session = crypto.randomUUID()
  private returning: boolean | null | undefined
  private index = 0
  private current?: { sim: Simulation; attempt: Attempt }
  private pending = new Map<number, Attempt>()
  private send: (batch: Batch) => void

  constructor(send: (batch: Batch) => void) {
    this.send = send
  }

  start(sim: Simulation, mode: Attempt['mode'], retry = false) {
    this.leave()
    if (mode !== 'Lesson' && this.returning === undefined) this.returning = returningPlayer()
    const attempt = {
      index: ++this.index,
      spot: sim.ocean.spot.id,
      mode,
      retry,
      phase: sim.phase,
      seconds: 0,
      rideSeconds: 0,
    }
    this.current = { sim, attempt }
    this.pending.set(attempt.index, attempt)
  }

  // The simulation clock stops on pause. Finish time excludes the
  // celebration and crash animations even when a player skips results.
  private sample() {
    if (!this.current) return
    const { sim, attempt } = this.current
    const elapsed = seconds(sim.endTime ?? sim.time)
    if (elapsed === attempt.seconds && sim.phase === attempt.phase) return
    const next = { ...attempt, phase: sim.phase, seconds: elapsed, rideSeconds: seconds(sim.duration) }
    this.current.attempt = next
    this.pending.set(next.index, next)
  }

  leave() {
    this.sample()
    this.current = undefined
    if (this.pending.size >= 24) this.flush()
  }

  flush() {
    this.sample()
    if (!this.pending.size) return
    const attempts = [...this.pending.values()]
    this.pending.clear()
    this.send({ session: this.session, returning: this.returning ?? null, attempts })
  }
}

function connect() {
  const tracker = new Gameplay((batch) => {
    // Keep navigation and the render loop independent of delivery.
    void fetch('/api/gameplay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'origin',
    }).catch(() => {})
  })
  window.setInterval(() => tracker.flush(), 60000)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tracker.flush()
  })
  window.addEventListener('pagehide', () => tracker.flush())
  return tracker
}

export const gameplay =
  import.meta.env?.PROD &&
  typeof crypto.randomUUID === 'function' &&
  location.hostname === 'geoswell.vercel.app' &&
  !navigator.webdriver &&
  navigator.doNotTrack !== '1' &&
  !('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
    ? connect()
    : undefined
