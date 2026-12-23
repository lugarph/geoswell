import { Simulation } from '../src/engine/Simulation.ts'
import { Ocean } from '../src/ocean/wave.ts'
import { defaults } from '../src/locations/cloud9.ts'
for (let turn of [0, 1, -1]) {
  let s = new Simulation(new Ocean(defaults))
  for (let i = 0; i < 1300 && !s.ended; i++) {
    s.tick({ action: true, turn: s.duration > 1 ? turn : 0, drive: 0 })
    if (i % 90 === 0)
      console.log(i, ...[s.x, s.z, s.gap, s.wave.trail, s.wave.curl, s.y].map((x) => x.toFixed(2)))
  }
  console.log(s.phase, s.duration, s.barrel, s.fall)
}
