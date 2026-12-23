import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Ears, shoreline, type Burst, type Mix } from '../src/audio/listen.ts'
import { Simulation } from '../src/engine/Simulation.ts'
import { spotFor, spots } from '../src/locations/cloud9.ts'
import { Ocean } from '../src/ocean/wave.ts'

const idle = { action: false, turn: 0, drive: 0 }
function listen(
  id: string,
  control: (s: Simulation) => Partial<typeof idle> = () => ({}),
  end = 40,
  fall = Infinity,
) {
  const p = spotFor(id)
  const s = new Simulation(new Ocean(p.conditions, p))
  const ears = new Ears()
  const bursts: (Burst & { at: number })[] = []
  const mixes: { mix: Mix; s: number; sub: boolean; tube: boolean }[] = []
  for (let i = 0; i < end * 90 && !s.resultsReady; i++) {
    s.tick({ ...idle, action: s.phase === 'paddle', ...control(s) })
    if (s.duration > fall && !s.crash) s.finish('Lost your rail')
    // The game draws at half the rate of the simulation or less.
    if (i % 3) continue
    const heard = ears.hear(s)
    bursts.push(...heard.bursts.map((b) => ({ ...b, at: s.age })))
    mixes.push({ mix: heard.mix, s: s.speed, sub: !!s.crash?.hold?.submerged, tube: s.inTube })
  }
  return { bursts, mixes, s, count: (k: string) => bursts.filter((b) => b.kind === k).length }
}
const sane = (mix: Mix) => {
  for (const [k, v] of Object.entries(mix)) {
    const tone = k === 'muffle' || k.endsWith('Tone')
    assert.ok(Number.isFinite(v) && v >= 0 && v <= (tone ? 20000 : 1.3), `${k} ${v}`)
    if (tone) assert.ok(v > 100, `${k} ${v}`)
  }
}

test('every break stays within safe levels, on land and in the water', () => {
  for (const p of spots) {
    for (const distance of [0, 60, 900]) sane(shoreline(p.conditions.height, 50, distance))
    const { mixes, count } = listen(p.id, undefined, 40, 1.5)
    for (const { mix } of mixes) sane(mix)
    assert.equal(count('pop'), 1, p.id)
  }
})

test('a wipeout splashes once, goes quiet underwater and opens up again', () => {
  for (const id of ['cloud9', 'nazare']) {
    const { mixes, count } = listen(id, undefined, 40, 1.5)
    for (const kind of ['splash', 'slap', 'surface']) assert.equal(count(kind), 1, id + kind)
    const below = mixes.filter((m) => m.sub)
    assert.ok(below.length > 10)
    assert.ok(below.every((m) => m.mix.muffle < 600 && m.mix.under > 0.3 && !m.mix.hiss))
    assert.ok(mixes.at(-1)!.mix.muffle > 10000 && !mixes.at(-1)!.mix.under)
  }
})

test('speed, size and the barrel change what you hear', () => {
  const small = listen('waikiki', undefined, 8)
  const large = listen('nazare', undefined, 8)
  const mean = (r: typeof small, k: keyof Mix) =>
    r.mixes.reduce((sum, m) => sum + m.mix[k], 0) / r.mixes.length
  assert.ok(mean(large, 'roar') > 2 * mean(small, 'roar'))
  assert.ok(mean(large, 'hiss') > mean(small, 'hiss'))
  const tube = listen('cloud9', (s) => ({ drive: s.duration > 0.4 && s.duration < 1.2 ? -1 : 0 }))
  assert.ok(tube.mixes.some((m) => m.tube))
  for (const m of tube.mixes) if (!m.sub && m.tube) assert.ok(m.mix.tube > 0.3)
})
