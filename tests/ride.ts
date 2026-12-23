import type { Simulation } from '../src/engine/Simulation.ts'

// A single deliberate rail set halfway down the drop. Use the actual
// board position so the same input works across wave periods and heights.
export function bottomTurn(line = 0.52, hold = 0.6) {
  let start = 0
  return (s: Simulation) => {
    if (s.duration && !start && s.gap / s.wave.h > line) start = s.duration
    return start && s.duration < start + hold ? 1 : 0
  }
}

export function rideLine(s: Simulation) {
  const turn = bottomTurn()
  const pump = s.ocean.closeoutDistance > 0 || s.ocean.spot.difficulty === 'Intermediate'
  return () => {
    const t = s.duration
    const pumping = pump && t > 0.6
    const up = (t - 0.6) % 0.7 < 0.34
    s.tick({
      action: !t || (pumping && up),
      drive: 0,
      turn: s.ocean.big ? turn(s) : pumping ? (up ? 1 : -1) : 0,
    })
  }
}
