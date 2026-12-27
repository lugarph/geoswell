import { sound } from '../audio/Sound'
import { Ears, shoreline } from '../audio/listen'
import { Reflection } from '../rendering/Reflection'
import { CoastMaterials } from '../terrain/Materials'
import { coasts } from '../locations/coasts'
import * as T from 'three'
import { island } from '../terrain/Island'
import { Surfer } from '../surfer/Surfer'
import { Water } from '../ocean/Water'
import { Ocean, clamp, smooth } from '../ocean/wave'
import { type Spot, type Conditions } from '../locations/cloud9'
import { Simulation, step, type Start } from './Simulation'
import { flyover, flightDuration, approach } from '../camera/Flyover'
import { Rig } from '../camera/Rig'
import { Controls } from '../input/Controls'
import { boardScale } from './Board'
import { Demo } from './Demo'
import { AutoQuality } from './AutoQuality'
import { Whitewater } from '../rendering/Whitewater'
import { SharkPass } from '../rendering/Shark'
import { Impact } from '../rendering/Impact'
import { Wake } from '../rendering/Wake'
import { Finish } from '../rendering/Finish'
import { NightSky } from '../rendering/NightSky'
import { daylight, sunBearing, sunsetBearing } from '../rendering/daylight'
import { Splash } from './Splash'
const display = { cap: 0 }
export type Screen = 'flyover' | 'home' | 'explore' | 'play' | 'demo'
export class Game {
  scene = new T.Scene()
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  private whitewater?: Whitewater
  private sharkPass?: SharkPass
  private reflection = new Reflection()
  private finish = new Finish()
  private nightSky?: NightSky
  private skylight = new T.HemisphereLight(0xa9ccff, 0x5d959f, 1.6)
  private terrain?: T.Group
  materials = new CoastMaterials()
  water = new Water()
  rig = new Rig()
  abort = new AbortController()
  surfer: Surfer
  wake = new Wake(this.water.detail)
  private splash = new Splash()
  impact = new Impact(this.water.detail)
  controls = new Controls()
  private ears = new Ears()
  private side = new T.Vector3()
  ocean: Ocean
  sim: Simulation
  spot: Spot
  landmarkTarget = new T.Object3D()
  sun = new T.DirectionalLight(0xfff2d9, 3.5)
  screen: Screen = 'home'
  demo?: Demo
  flightTime = 0
  onFlight = (_seconds: number) => {}
  entering = 0
  paused = false
  time = 0
  prev = 0
  acc = 0
  fps = 0
  frames = 0
  private tuner = new AutoQuality(display)
  auto = true
  level = 2
  start: Start
  onUpdate = () => {}
  onPick = (_p: Start | null) => {}
  readonly ready: Promise<void>
  constructor(parent: HTMLElement, spot: Spot) {
    this.spot = spot
    this.surfer = new Surfer(this.abort.signal, spot.difficulty, spot.night)

    if (spot.id === 'esperance') this.sharkPass = new SharkPass(this.water.detail)
    this.start = spot.start
    this.ocean = new Ocean(spot.conditions, spot)
    this.sim = new Simulation(this.ocean)
    this.water.update(this.ocean, 0)
    if (spot.night) {
      const [x, z] = sunBearing
      this.nightSky = new NightSky(new T.Vector3(x, daylight(0, true).height, z))
      this.water.uniforms.sky.value = this.nightSky.texture
    }
    const r = this.renderer
    parent.append(r.domElement)
    this.scene.add(this.surfer, this.water, this.skylight, this.sun)
    this.scene.add(this.landmarkTarget, this.impact)
    this.sun.shadow.mapSize.set(1536, 1536)
    r.shadowMap.type = T.PCFShadowMap
    this.scene.add(this.wake)
    this.surfer.deck.scale.z = boardScale(spot)
    this.scene.fog = new T.FogExp2(0xb1d7e6, coasts[spot.id].water?.fog ?? 0.00112)
    const terrain = island(spot, this.materials, this.water.field).then((i) => {
      if (this.abort.signal.aborted) this.release(i)
      else {
        this.terrain = i
        this.scene.add(i)
      }
    })
    this.ready = Promise.all([terrain, this.water.ready, this.surfer.ready]).then(() => {
      if (this.abort.signal.aborted) return
      this.draw(0)
      this.render()
    })
    this.resize()
    window.addEventListener('resize', this.resize, { signal: this.abort.signal })
    this.pointer()
    this.set('home', spot.conditions, spot.start)
    r.setAnimationLoop(this.frame)
  }
  resize = () => {
    const c = this.rig.cam
    c.aspect = innerWidth / innerHeight
    c.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [0.72, 1, 1.35, 2][this.level]))
    this.renderer.setSize(innerWidth, innerHeight)
    if (this.demo?.paused || this.demo?.finished) this.render()
  }
  quality(level: number) {
    this.auto = level === -1
    this.tuner = new AutoQuality(display)
    this.setLevel(this.auto ? 2 : level)
  }
  private setLevel(level: number) {
    this.level = level
    this.water.resolution(this.level)
    this.resize()
    this.renderer.shadowMap.enabled = this.level >= 2
    this.sun.castShadow = this.level >= 2
  }
  pointer() {
    const el = this.renderer.domElement,
      opts = { signal: this.abort.signal },
      pointers = new Map<number, PointerEvent>()
    let moved = false
    const distance = () => {
      const [a, b] = [...pointers.values()]
      return b ? Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) : 0
    }
    el.addEventListener(
      'pointerdown',
      (e) => {
        el.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, e)
        moved = pointers.size > 1
      },
      opts,
    )
    const zoom = (d: number) => {
      if (this.screen === 'explore') this.rig.radius = clamp(this.rig.radius * d, 10, 615)
      else this.rig.zoom = clamp(this.rig.zoom * d, 0.72, 1.65)
    }
    el.addEventListener('wheel', (e) => zoom(Math.exp(e.deltaY * 0.001)), opts)
    el.addEventListener(
      'pointermove',
      (e) => {
        const last = pointers.get(e.pointerId)
        if (!last) return
        const d = distance()
        pointers.set(e.pointerId, e)
        if (d) {
          zoom(d / Math.max(1, distance()))
          if (this.screen === 'explore') {
            const { yaw, radius } = this.rig,
              u = ((e.clientX - last.clientX) * radius) / innerHeight,
              v = ((e.clientY - last.clientY) * radius) / innerHeight
            this.rig.pan(u * Math.cos(yaw) + v * Math.sin(yaw), v * Math.cos(yaw) - u * Math.sin(yaw))
          }
          return
        }
        const x = e.clientX - last.clientX,
          y = e.clientY - last.clientY
        moved ||= Math.abs(x) + Math.abs(y) > 1
        const r = this.rig
        if (this.screen === 'explore') {
          r.yaw -= x * 0.006
          r.tilt = clamp(r.tilt + y * 0.006, 0.08, 1.5)
        } else {
          r.orbit = clamp(r.orbit - x * 0.004, -1.8, 1.8)
          r.pitch = clamp(r.pitch + y * 0.01, -0.48, 2)
        }
      },
      opts,
    )
    for (const event of ['pointerup', 'pointercancel'] as const)
      el.addEventListener(
        event,
        (e) => {
          pointers.delete(e.pointerId)
          if (event === 'pointerup' && !moved && this.screen === 'explore' && !this.rig.scenic)
            this.onPick(this.rig.pick(e.clientX, e.clientY, this.spot))
        },
        opts,
      )
  }
  set(screen: Screen, c: Conditions, start: Start) {
    this.entering = this.screen === 'explore' && screen === 'play' ? 0.65 : 0
    const keepCamera = this.screen === 'explore' && screen === 'explore'
    if (screen !== this.screen) this.flightTime = 0
    this.screen = screen
    this.start = start
    this.demo = screen === 'demo' ? new Demo(this.spot) : undefined
    this.sim = this.demo?.sim ?? new Simulation(new Ocean(c, this.spot), start)
    this.ocean = this.sim.ocean
    if (screen !== 'play' && !this.demo) this.ocean.anchor = 0
    if (!keepCamera) this.rig.reset()
    this.controls.reset()
    this.ears = new Ears()
    this.acc = 0
    this.wake.reset()
    this.splash.reset()
    this.water.uniforms.session.value = Math.random() * 50
    const { warmth } = daylight(c.hour, this.spot.night)
    this.sun.color.set(0xfff0d8).lerp(new T.Color(0xffb47a), warmth)
    this.skylight.color.set(0xb4d4ff).lerp(new T.Color(0x93abe8), warmth)
    const fog = this.scene.fog as T.FogExp2
    fog.color.set(0xc3dcee).lerp(new T.Color(0xc4c6d8), warmth)
    if (this.spot.night) {
      this.sun.color.set(0xb9d4ff)
      this.sun.intensity = 2.3
      // The aurora lights everything a little from above.
      this.skylight.color.set(0x7fd8c4)
      this.skylight.groundColor.set(0x1d3a48)
      this.skylight.intensity = 1.05
      fog.color.set(0x1d3c48)
    }
    fog.density = (coasts[this.spot.id].water?.fog ?? 0.00112) * (screen === 'explore' ? 1.1 : 1.6)
    if (!this.entering) this.draw(0)
  }
  draw(dt: number) {
    const s = this.sim,
      o = this.ocean,
      r = this.rig,
      g = this.surfer,
      t = this.time
    const play = this.screen === 'play' || !!this.demo
    const frame = s.sample(s.crash ? 1 : (this.demo?.alpha ?? this.acc / step))
    const age = play
      ? frame.age
      : this.screen === 'home' || this.screen === 'flyover'
        ? (o.big ? 1.05 : 0.22) * Math.sin(t * 0.35) -
          (this.screen === 'flyover' ? 1.25 * approach(this.flightTime) : 0)
        : ((t * 0.6 + o.cycle / 2) % o.cycle) - o.cycle / 2
    const clock = play ? age : t * 0.55
    this.water.update(o, age, clock)
    const chase =
      play && s.phase === 'ride' && r.view === 'Chase' && o.closeoutDistance && Math.abs(r.orbit) < 0.45
    this.water.uniforms.chase.value.set(frame.x, chase ? o.section(frame.x, age).plunge : 2)
    g.visible = this.screen !== 'explore' && (!play || r.view !== 'Board')
    this.impact.visible = false
    if (this.whitewater) this.whitewater.visible = false
    if (play && s.crash) {
      const { rider } = s.crash
      const surface = o.surface(rider.x, rider.z, s.age)
      this.wake.visible = false
      g.visible = true
      g.tumble(s, s.crash)
      if (s.crash.hold) {
        if (!this.whitewater) {
          this.whitewater = new Whitewater(this.water.detail)
          this.scene.add(this.whitewater)
        }
        this.whitewater.update(s.crash.hold, g.position)
      }
      this.impact.update(s.crash, surface, o.speed)
      r.wipeout(s, s.crash, surface)
    } else if (play) {
      g.position.set(frame.x, frame.y, frame.z)
      g.rotation.set(-frame.pitch, frame.yaw, frame.bank, 'YXZ')
      const stoked = s.phase === 'complete'
      if (stoked) g.visible = true
      g.pose(frame, o.spot.hand)
      this.wake.visible = s.phase !== 'paddle'
      const edge = frame.carve * o.spot.hand
      const speed = smooth(1, 16, frame.speed)
      this.wake.update(
        g,
        frame.time,
        frame.contact *
          smooth(0, 0.42, frame.duration) *
          (0.44 +
            0.53 * speed +
            0.65 * frame.slip +
            1.2 * frame.impact +
            0.66 * Math.abs(edge) +
            0.41 * frame.bottomLoad +
            0.89 * frame.rebound +
            0.46 * smooth(0, 0.7, frame.glide)),
        edge,
        o.speed * 0.56,
        o.big ? this.water.uniforms.track.value : undefined,
      )
      if (this.demo) {
        const view = this.demo.chapter.camera
        // Cut to the view down the barrel for the last step.
        if (r.view !== view) dt = 0
        r.view = view
      }
      if (stoked) r.celebrate(s, frame)
      else r.surf(dt, s, frame, !!this.demo)
    } else if (this.screen === 'explore') r.explore(dt, this.controls.read())
    else {
      const h = o.c.height / 3.3
      const hand = o.spot.hand
      const offset = o.big
        ? o.c.height * (0.09 + 0.17 * Math.sin(t * 0.84))
        : ['unstad', 'uluwatu'].includes(o.spot.id)
          ? 4.2
          : 1.55
      const x = o.section(0, age).pocket + hand * offset
      const z = o.section(x, age).crest + h * 1.46
      g.position.set(x, o.surface(x, z, age) + 0.056 + o.ripple(x, z, clock) - o.ripple(x, z, age), z)
      g.rotation.set(-0.075, hand * (1.09 - 0.065 * Math.sin(t)), hand * 0.17, 'YXZ')
      g.pose(
        {
          duration: 2,
          coil: 0,
          extension: 0,
          glide: 0,
          trim: 0.16 * Math.cos(t * 2.8),
          carve: -0.36 + 0.32 * Math.sin(t * 1.5),
          twist: -0.36 + 0.32 * Math.sin(t * 1.5 + 0.42),
          tuck: o.curl > 0.72 ? 0.65 : 0,
          rebound: 0,
          bottomLoad: 0,
          time: t,
          bank: g.rotation.z,
          pitch: 0.075,
          paddling: 0,
          stroke: 0,
          compression: (o.curl > 0.72 ? 0.71 : 0.41) + 0.13 * Math.sin(t * 2.8),
          leanX: 0,
          leanY: 0,
          leanZ: 0,
          swingX: 0,
          swingY: 0,
          swingZ: 0,
        },
        hand,
      )
      this.wake.visible = true
      this.wake.update(g, t * 0.75, 1.14, hand * (-0.36 + 0.32 * Math.sin(t * 1.5)), 0)
      const mobile = r.cam.aspect < 0.86
      const aim = new T.Vector3(
        x - hand * 1.7,
        Math.max(1.05, h * (mobile ? 0.81 : 1.26)),
        z + (mobile ? 0.03 : -0.04),
      )
      const cx = x + hand * Math.max(7.5, h * 5.9)
      const pos = new T.Vector3(
        cx,
        Math.max(1.76, h * 1.67),
        Math.max(z + h * (hand === 1 ? 2.65 : 1.57), o.section(cx, age).crest + h * 3.03),
      )
      if (this.spot.difficulty === 'Extreme') {
        // Look back at the wall from the trough so the shoulder can't hide the surfer.
        const height = o.c.height
        pos.set(x + hand * height * 0.32, height * 0.71, z + height * (mobile ? 1.36 : 1.31))
        aim.set(x - hand * height * (mobile ? 0.095 : 0.24), g.position.y + height * 0.084, z)
      }
      if (this.spot.id === 'bondi') {
        pos.y += mobile ? 0.38 : 0.72
        pos.z -= 0.64
        aim.z += 0.54
      }
      if (this.spot.id === 'esperance') {
        pos.y += 0.6
        aim.y += 0.13
      }
      pos
        .sub(aim)
        .applyAxisAngle(new T.Vector3(0, 1, 0), r.orbit)
        .multiplyScalar(r.zoom)
        .add(aim)
      pos.y += r.pitch + 0.06 * Math.sin(t * 0.45)
      pos.y = Math.max(pos.y, o.surface(pos.x, pos.z, age) + 0.38)
      // Keep the board above the stacked controls on short portrait screens.
      if (mobile && innerHeight < 720)
        aim.y -= pos.distanceTo(aim) * Math.min(0.21, 0.56 * (720 / innerHeight - 1))
      const fov = mobile ? 62 : 48
      if (this.screen === 'flyover') flyover(r, this.spot, this.flightTime, pos, aim, fov)
      else r.move(dt, pos, aim, fov)
    }
    if (play) this.splash.update(o, s, frame)
    this.water.disturb(this.splash.ripples, play ? 1 : 0)
    this.water.uniforms.resurface.value = s.crash?.hold?.surfaceTime ?? -10
    this.water.uniforms.impactAge.value = s.crash?.sinceImpact ?? -1
    this.water.uniforms.board.value.copy(g.position)
    this.water.uniforms.hull.value.set(s.length, play && !s.crash ? frame.contact : 1)
    const course = this.water.uniforms.course.value
    if (g.visible && this.wake.visible) course.set(Math.sin(g.rotation.y), Math.cos(g.rotation.y))
    else course.set(0, 0)
    if (this.screen === 'explore') this.water.uniforms.board.value.y = -22
    this.water.follow(o, this.screen === 'explore' ? undefined : g.position.x)
    const coast = r.scenic
    const extent = coast ? Math.max(40, r.radius * 1.1) : 5
    const shadow = this.sun.shadow
    if (shadow.camera.right !== extent) {
      Object.assign(shadow.camera, {
        left: -extent,
        right: extent,
        top: extent,
        bottom: -extent,
        far: Math.max(500, extent * 6),
      })
      shadow.camera.updateProjectionMatrix()
      shadow.normalBias = coast ? 0.065 : 0.004
      shadow.bias = coast ? -0.00012 : -0.000008
    }
    const [x, z] = this.spot.id === 'seminyak' ? sunsetBearing : sunBearing
    this.landmarkTarget.position.copy(r.focus)
    this.sun.target = coast ? this.landmarkTarget : g
    this.sun.position
      .set(x, daylight(o.c.hour, this.spot.night).height, z)
      .multiplyScalar(coast ? extent * 2.2 : 10)
      .add(this.sun.target.position)
  }
  private listen(dt: number) {
    const { ocean: o, sim: s } = this
    const cam = this.rig.cam.position
    if (this.screen !== 'play' && !this.demo) {
      const distance = Math.hypot(cam.y, cam.z, Math.max(0, Math.abs(cam.x) - 60))
      sound.update(shoreline(o.c.height, o.c.wind, distance), [], 0, dt)
      return
    }
    const { mix, bursts } = this.ears.hear(s)
    // The wave breaks behind the board, on the side it is peeling from.
    const { x, z } = this.surfer.position
    this.side.setFromMatrixColumn(this.rig.cam.matrixWorld, 0)
    const dx = x - o.spot.hand * 7 - cam.x,
      dz = z - 2 - cam.z
    const pan = (dx * this.side.x + dz * this.side.z) / Math.max(4, Math.hypot(dx, dz))
    sound.update(mix, bursts, pan, dt)
  }
  private render() {
    this.nightSky?.update(this.renderer, this.time)
    this.scenery()
    const hold = this.sim.crash?.hold
    this.finish.apply(this.renderer, {
      warmth: daylight(this.ocean.c.hour, this.spot.night).warmth,
      under: !!(this.whitewater && hold?.submerged) || !!this.sim.crash?.showingShark,
      glow: this.level > 0,
      night: this.spot.night,
    })
  }
  private scenery() {
    const crash = this.sim.crash
    if (this.sharkPass && crash?.showingShark) {
      this.sharkPass.update(crash.sharkTime, this.rig.cam.aspect, crash.sharkDirection)
      this.renderer.render(this.sharkPass, this.sharkPass.camera)
      return
    }
    if (this.whitewater && crash?.hold?.submerged) {
      // Keep the skinned rider in world space throughout the hold-down.
      const fog = this.scene.fog
      const sunlight = this.sun.color.clone()
      this.scene.fog = this.whitewater.fog
      this.sun.color.set(0x53c6db)
      this.water.visible = this.impact.visible = false
      if (this.terrain) this.terrain.visible = false
      try {
        this.renderer.render(this.scene, this.rig.cam)
      } finally {
        this.scene.fog = fog
        this.sun.color.copy(sunlight)
        this.water.visible = true
        if (this.terrain) this.terrain.visible = true
      }
      return
    }
    if (this.level >= 2 && this.terrain) {
      this.reflection.update(
        this.renderer,
        this.scene,
        this.rig.cam,
        this.water,
        this.terrain,
        this.rig.scenic || this.screen === 'explore',
      )
    }
    this.renderer.render(this.scene, this.rig.cam)
  }
  frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.prev) * 0.001)
    this.prev = now
    if (this.paused || this.demo?.paused || this.demo?.finished) {
      this.tuner.pause()
      sound.hush()
      return
    }
    if (this.demo) {
      this.demo.update(dt, this.controls.read())
    } else if (this.entering > 0) this.entering = Math.max(0, this.entering - dt)
    else if (this.screen === 'play') {
      // Stretch the launch briefly, returning to real time on impact.
      const crash = this.sim.crash
      this.acc += dt * (crash ? 0.56 + 0.44 * smooth(0.33, 0.94, crash.elapsed) : 1)
      const a = this.controls.read()
      while (this.acc >= step) {
        this.sim.tick(a)
        this.acc -= step
      }
    }
    if (this.screen === 'flyover') {
      this.flightTime = Math.min(flightDuration, this.flightTime + dt)
      this.onFlight(this.flightTime)
    }
    this.time += dt
    this.draw(dt)
    this.render()
    this.listen(dt)
    const refresh = this.screen === 'play' && this.sim.pump.visible ? 2 : 5
    if (++this.frames % refresh === 0 || this.demo?.finished) this.onUpdate()
    const level = this.tuner.frame(now, this.level, this.screen !== 'play' || this.sim.phase !== 'ride')
    this.fps = this.tuner.fps
    if (this.auto && level !== this.level) this.setLevel(level)
  }
  private release(root: T.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof T.Mesh || obj instanceof T.Points) {
        if (obj instanceof T.InstancedMesh) obj.dispose()
        obj.geometry.dispose()
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    })
  }
  dispose() {
    this.abort.abort()
    sound.hush()
    this.renderer.setAnimationLoop(null)
    this.surfer.body.traverse((obj) => {
      if (obj instanceof T.SkinnedMesh) obj.skeleton.dispose()
    })
    if (this.sharkPass) this.release(this.sharkPass)
    this.release(this.scene)
    this.reflection.dispose()
    this.finish.dispose()
    this.nightSky?.dispose()
    this.materials.dispose()
    this.water.sky?.dispose()
    this.water.field?.dispose()
    this.water.coastline?.dispose()
    this.water.detail.dispose()
    this.sun.shadow.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
