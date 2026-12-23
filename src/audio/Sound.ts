import { silence, type Burst, type Mix } from './listen'

const key = 'geoswell-sound'
type Layer = { gain: GainNode; tone?: BiquadFilterNode; pan?: StereoPannerNode }

function remembered() {
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return true
  }
}

// Everything is made from filtered noise, so there is nothing to download.
// Browsers only allow sound after a tap or a key press.
class Sound {
  on = remembered()
  private ctx?: AudioContext
  private master!: GainNode
  private world!: BiquadFilterNode
  private white!: AudioBuffer
  private pink!: AudioBuffer
  private brown!: AudioBuffer
  private layers!: Record<'ocean' | 'roar' | 'hiss' | 'spray' | 'tube' | 'wind' | 'under', Layer>
  private audible = false
  private waking = false
  private rest = 0
  private bubble = 0
  private swell = Math.random() * 100

  constructor() {
    const unlock = () => this.unlock()
    addEventListener('pointerdown', unlock, { passive: true })
    addEventListener('keydown', unlock)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hush()
    })
    addEventListener('blur', () => this.hush())
  }

  toggle(on = !this.on) {
    this.on = on
    try {
      localStorage.setItem(key, on ? 'on' : 'off')
    } catch {
      // Private windows may refuse storage. The choice lasts for this visit.
    }
    if (on) this.unlock()
    else this.hush()
  }

  private unlock() {
    if (!this.on || typeof AudioContext === 'undefined') return
    if (!this.ctx) this.build(new AudioContext({ latencyHint: 'interactive' }))
    clearTimeout(this.rest)
    if (this.waking || this.ctx!.state === 'running') return
    this.waking = true
    const done = () => (this.waking = false)
    this.ctx!.resume().then(done, done)
  }

  private noise(ctx: AudioContext, color: 'white' | 'pink' | 'brown') {
    const n = Math.floor(ctx.sampleRate * 5.3)
    const fade = Math.floor(ctx.sampleRate * 0.4)
    const buffer = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const raw = new Float32Array(n + fade)
      let a = 0,
        b = 0,
        d = 0,
        peak = 0
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1
        if (color === 'white') raw[i] = w
        else if (color === 'pink') {
          a = 0.99765 * a + w * 0.099046
          b = 0.963 * b + w * 0.2965164
          d = 0.57 * d + w * 1.0526913
          raw[i] = a + b + d + w * 0.1848
        } else {
          a = (a + 0.02 * w) / 1.02
          raw[i] = a
        }
      }
      const out = buffer.getChannelData(c)
      for (let i = 0; i < n; i++) {
        // Fold the tail over the start, so the loop has no click.
        const k = i < fade ? i / fade : 1
        out[i] = raw[i] * Math.sqrt(k) + (i < fade ? raw[n + i] * Math.sqrt(1 - k) : 0)
        peak = Math.max(peak, Math.abs(out[i]))
      }
      for (let i = 0; i < n; i++) out[i] /= peak
    }
    return buffer
  }

  private build(ctx: AudioContext) {
    this.ctx = ctx
    this.white = this.noise(ctx, 'white')
    this.pink = this.noise(ctx, 'pink')
    this.brown = this.noise(ctx, 'brown')
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -14
    limit.ratio.value = 5
    // Round off whatever still gets through, so big surf never crackles.
    const half = ctx.createGain()
    half.gain.value = 0.5
    const soft = ctx.createWaveShaper()
    soft.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.92 * Math.tanh(i / 256 - 2))
    limit.connect(half).connect(soft).connect(ctx.destination)
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(limit)
    this.world = ctx.createBiquadFilter()
    this.world.type = 'lowpass'
    this.world.frequency.value = silence.muffle
    this.world.connect(this.master)

    const layer = (
      buffer: AudioBuffer,
      type: BiquadFilterType,
      hz: number,
      q: number,
      out: AudioNode = this.world,
    ): Layer => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = 0.9 + 0.2 * Math.random()
      const tone = ctx.createBiquadFilter()
      tone.type = type
      tone.frequency.value = hz
      tone.Q.value = q
      const gain = ctx.createGain()
      gain.gain.value = 0
      const pan = ctx.createStereoPanner()
      source.connect(tone).connect(gain).connect(pan).connect(out)
      source.start(0, Math.random() * buffer.duration)
      return { gain, tone, pan }
    }
    this.layers = {
      ocean: layer(this.pink, 'lowpass', 750, 0.3),
      roar: layer(this.brown, 'lowpass', 400, 0.5),
      hiss: layer(this.white, 'bandpass', 3000, 0.55),
      spray: layer(this.white, 'highpass', 2600, 0.4),
      // A barrel rings like a wide pipe.
      tube: layer(this.pink, 'bandpass', 210, 3.4),
      wind: layer(this.pink, 'bandpass', 620, 1.3),
      under: layer(this.brown, 'lowpass', 130, 0.8, this.master),
    }
  }

  // pan is the direction of the breaking water, from -1 on the left to 1.
  update(mix: Mix, bursts: Burst[] = [], pan = 0, dt = 1 / 60) {
    const { ctx } = this
    if (!ctx || !this.on || document.hidden) return
    if (ctx.state !== 'running') {
      this.unlock()
      return
    }
    const now = ctx.currentTime
    const ease = (p: AudioParam, v: number, time = 0.07) => p.setTargetAtTime(v, now, time)
    if (!this.audible) {
      clearTimeout(this.rest)
      this.audible = true
      this.master.gain.cancelScheduledValues(now)
      ease(this.master.gain, 0.8, 0.25)
    }
    // Slow sets rise and fall, never in step with one another.
    this.swell += dt
    const t = this.swell
    const set = 1 + 0.17 * Math.sin(t * 0.61) + 0.11 * Math.sin(t * 1.37 + 2) + 0.06 * Math.sin(t * 3.1)
    const gust = 1 + 0.3 * Math.sin(t * 0.83 + 1) * Math.sin(t * 0.29)
    const flutter = 0.82 + 0.36 * Math.random()
    const l = this.layers
    ease(l.ocean.gain.gain, mix.ocean * 0.72 * (2 - set))
    ease(l.roar.gain.gain, mix.roar * 1.9 * set)
    ease(l.roar.tone!.frequency, mix.roarTone * (0.92 + 0.08 * set))
    ease(l.roar.pan!.pan, 0.65 * pan, 0.12)
    ease(l.hiss.gain.gain, mix.hiss * 0.34)
    ease(l.hiss.tone!.frequency, mix.hissTone)
    ease(l.spray.gain.gain, mix.spray * 0.4 * flutter, 0.045)
    ease(l.tube.gain.gain, mix.tube * 2.4 * set, 0.16)
    ease(l.tube.tone!.frequency, 190 + 40 * Math.sin(t * 1.7), 0.2)
    ease(l.wind.gain.gain, mix.wind * 0.7 * gust, 0.15)
    ease(l.wind.tone!.frequency, 480 + 420 * mix.wind + 120 * gust, 0.2)
    ease(l.under.gain.gain, mix.under * 0.7)
    ease(this.world.frequency, mix.muffle, mix.muffle < 1000 ? 0.05 : 0.12)

    if (mix.under > 0) {
      this.bubble -= dt
      if (this.bubble < 0) {
        this.bubble = 0.025 + 0.13 * Math.random()
        this.blip()
      }
    }
    for (const b of bursts) this.burst(b)
  }

  // Fade out, then let the audio device sleep.
  hush() {
    const { ctx } = this
    if (!ctx || !this.audible) return
    this.audible = false
    const now = ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setTargetAtTime(0, now, 0.07)
    clearTimeout(this.rest)
    this.rest = window.setTimeout(() => ctx.suspend().catch(() => {}), 600)
  }

  // One bubble: a short tone that rises as it shrinks.
  private blip() {
    const ctx = this.ctx!
    const at = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const p = ctx.createStereoPanner()
    const hz = 190 + 720 * Math.random() ** 2
    const long = 0.04 + 0.09 * Math.random()
    o.frequency.setValueAtTime(hz, at)
    o.frequency.exponentialRampToValueAtTime(hz * (1.4 + 0.8 * Math.random()), at + long)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(0.035 + 0.06 * Math.random(), at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0006, at + long)
    p.pan.value = 1.4 * Math.random() - 0.7
    o.connect(g).connect(p).connect(this.master)
    o.start(at)
    o.stop(at + long + 0.02)
  }

  // Shaped noise that sweeps between two filter positions.
  private gush(from: number, to: number, long: number, level: number, attack = 0.012, delay = 0) {
    const ctx = this.ctx!
    const at = ctx.currentTime + delay
    const vary = 0.84 + 0.32 * Math.random()
    const s = ctx.createBufferSource()
    s.buffer = Math.random() < 0.5 ? this.white : this.pink
    s.loop = true
    s.playbackRate.value = vary
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 0.6
    f.frequency.setValueAtTime(from * vary, at)
    f.frequency.exponentialRampToValueAtTime(to * vary, at + long)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(level, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0005, at + long)
    const p = ctx.createStereoPanner()
    p.pan.value = 0.5 * Math.random() - 0.25
    s.connect(f).connect(g).connect(p).connect(this.world)
    s.start(at, Math.random() * 5)
    s.stop(at + long + 0.05)
  }

  private thump(hz: number, long: number, level: number) {
    const ctx = this.ctx!
    const at = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const pitch = hz * (0.86 + 0.28 * Math.random())
    o.frequency.setValueAtTime(pitch, at)
    o.frequency.exponentialRampToValueAtTime(pitch * 0.36, at + long)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(level, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0005, at + long)
    o.connect(g).connect(this.world)
    o.start(at)
    o.stop(at + long + 0.02)
  }

  private burst({ kind, strength: v }: Burst) {
    if (kind === 'pop') {
      this.thump(130, 0.13, 0.22 * v)
      this.gush(2600, 700, 0.4, 0.16 * v)
    } else if (kind === 'pump') this.gush(700, 2900, 0.42, 0.2 * v, 0.14)
    else if (kind === 'launch') this.gush(5200, 900, 0.5, 0.2 * v, 0.02)
    else if (kind === 'land') {
      this.thump(120, 0.2, 0.6 * v)
      this.gush(4800, 500, 0.55, 0.42 * v)
    } else if (kind === 'slap') {
      this.thump(210, 0.08, 0.4 * v)
      this.gush(3600, 800, 0.22, 0.26 * v)
    } else if (kind === 'surface') {
      this.gush(6200, 900, 0.75, 0.3 * v, 0.03)
      this.gush(3000, 1400, 0.4, 0.13 * v, 0.06, 0.28 + 0.2 * Math.random())
    } else {
      // The body hits first, then the column of water falls back.
      this.thump(105, 0.34 + 0.2 * v, 0.95 * v)
      this.gush(7600, 420, 0.8 + 0.8 * v, 0.72 * v)
      this.gush(4200, 700, 0.7, 0.3 * v, 0.1, 0.16 + 0.16 * Math.random())
    }
  }
}

export const sound = new Sound()
