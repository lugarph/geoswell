import { coasts } from '../locations/coasts'
import { flightDuration, transitionOpacity } from '../camera/Flyover'
import './flyover.css'
import { Flag } from './Flag'
import { Fragment, useState, useRef, useEffect, type ReactNode } from 'react'
import {
  ArrowRight,
  CirclePlay,
  Film,
  SkipForward,
  ChevronDown,
  ChevronRight,
  Compass,
  Settings2,
  Settings,
  Share2,
  Maximize,
  Minimize,
  Timer,
  Wind,
  Waves,
  ArrowDownUp,
  Trophy,
  SlidersHorizontal,
  Camera,
  Pause,
  X,
  RotateCcw,
  MapPin,
  Map as MapIcon,
  LocateFixed,
  Plus,
  Minus,
  Info,
  Copy,
  ArrowLeft,
  Play,
  EyeOff,
  Keyboard,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { BarrelCue, DropCue, PumpTiming, SurfControls } from './SurfControls'
import { HowToPlay } from './HowToPlay'
import { Game, type Screen } from '../engine/Game'
import { gameplay } from '../gameplay'
import { sound } from '../audio/Sound'
import { type Spot, type Conditions } from '../locations/cloud9'
import {
  bounds,
  heightRange,
  parse,
  daily,
  follow,
  fallback,
  share,
  type Mode,
} from '../weather/conditions'

import { clamp } from '../ocean/wave'
const views = ['Chase', 'Follow', 'Board']
const quality = ['Auto', 'Low', 'Medium', 'High', 'Ultra']
const modes: Mode[] = ['Live Surf', 'Free Surf', 'Daily']
const fields: [keyof Conditions, string, string, number][] = [
  ['height', 'Wave face', ' m', 0.1],
  ['period', 'Swell period', ' s', 0.5],
  ['direction', 'Swell direction', '°', 1],
  ['wind', 'Wind speed', ' km/h', 1],
  ['windFrom', 'Wind from', '°', 1],
  ['tide', 'Sea level', ' m', 0.1],
  ['hour', 'Time of day', '', 0.25],
  ['difficulty', 'Difficulty', '', 0.1],
]
const titles = [
  '',
  'Settings',
  'Surf spots',
  'Free Surf',
  'Surf conditions',
  'Share session',
  'Paused',
  'Controls',
  'Daily Challenge',
  'Ride complete',
  'Wipeout',
  'Sources',
]
function icon(name: string, node: ReactNode, click: () => void) {
  return (
    <button className="icon glass" title={name} aria-label={name} onClick={click}>
      {node}
    </button>
  )
}
function metric(icon: ReactNode, label: string, value: string, unit: string) {
  return (
    <div className="metric">
      {icon}
      <div>
        <small>{label}</small>
        <strong>
          {value} <span>{unit}</span>
        </strong>
      </div>
    </div>
  )
}
function Toggle({
  items,
  value,
  onChange,
}: {
  items: string[]
  value: string
  onChange: (s: string) => void
}) {
  return (
    <div className="toggle">
      {items.map((x) => (
        <button key={x} className={x === value ? 'active' : ''} onClick={() => onChange(x)}>
          {x}
        </button>
      ))}
    </div>
  )
}
function DataCredit() {
  return (
    <p>
      Weather and marine data by{' '}
      <a href="https://open-meteo.com/" target="_blank">
        Open-Meteo
      </a>{' '}
      ·{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank">
        CC BY 4.0
      </a>
      . Simulated local waves use adapted forecasts. Best-match providers include ECMWF, NOAA NCEP, DWD
      and Météo-France, with E.U. Copernicus Marine Service Information.{' '}
      <a href="https://open-meteo.com/en/docs/marine-weather-api#attribution" target="_blank">
        Model sources
      </a>
    </p>
  )
}
export function App({ spot, onMap }: { spot: Spot; onMap: () => void }) {
  const [loading, setLoading] = useState<'pending' | 'ready' | 'error'>('pending')
  const [initial] = useState(() => parse(location.search))
  const [firstScreen] = useState<Screen>(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('tutorial') === '1') return 'demo'
    if (params.get('view') === 'coast') return 'explore'
    if (params.get('view') === 'flyover') return 'flyover'
    if (initial.shared || params.has('mode') || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return 'home'
    return 'flyover'
  })
  const defaults = spot.conditions
  const film = useRef<HTMLDivElement>(null)
  const container = useRef<HTMLDivElement>(null),
    ref = useRef<Game | null>(null)
  const [screen, screenTo] = useState<Screen>(firstScreen),
    [mode, setMode] = useState(initial.mode)
  // The newest forecast waits in latest until no ride is under way.
  const [latest, arrive] = useState({ ...fallback, conditions: defaults })
  const [forecast, setForecast] = useState(latest),
    [shared, setShared] = useState(initial.shared)
  const [c, conditions] = useState(initial.conditions),
    [draft, edit] = useState(c),
    [start, setStart] = useState(initial.start)
  const [panel, open] = useState(0),
    [toast, notify] = useState('')
  const [q, setQ] = useState('Auto'),
    [view, setView] = useState(views[0]),
    [hud, show] = useState(true)
  const [full, setFull] = useState(false),
    [, refresh] = useState(0)
  const game = ref.current,
    sim = game?.sim,
    flying = screen === 'flyover',
    play = screen === 'play',
    demo = screen === 'demo',
    explore = screen === 'explore'
  const liveMode = mode === 'Live Surf' && !shared
  const message = (x: string) => {
    notify(x)
    setTimeout(() => notify(''), 2400)
  }
  function go(to: Screen, params = liveMode ? latest.conditions : c, p = start, nextMode = mode) {
    setForecast(latest)
    conditions(params)
    if (explore && game?.rig.scenic) coastalView(false)
    if (demo && to !== 'demo' && firstScreen === 'demo') {
      const url = new URL(location.href)
      url.searchParams.delete('tutorial')
      history.replaceState(null, '', url)
    }
    const g = ref.current
    if (g) {
      g.rig.view = to === 'demo' ? 'Follow' : view
      g.set(to, params, p)
      if (to === 'play') gameplay?.start(g.sim, nextMode, play && mode === nextMode)
      else if (to === 'demo') gameplay?.start(g.sim, 'Lesson')
      else gameplay?.leave()
    }
    screenTo(to)
    open(0)
    show(true)
  }
  function coastalView(on: boolean) {
    const url = new URL(location.href)
    if (on) {
      game?.rig.lookout(spot)
      url.searchParams.set('view', 'coast')
    } else {
      game?.rig.reset()
      url.searchParams.delete('view')
    }
    history.replaceState(history.state, '', url)
  }
  function mute(on = !sound.on) {
    sound.toggle(on)
    refresh((i) => i + 1)
  }
  function toggleDemo() {
    const d = ref.current?.demo
    if (!d || d.finished) return
    d.paused = !d.paused
    refresh((i) => i + 1)
  }
  function choose(m: Mode, params: Conditions) {
    setMode(m)
    if (shared) history.replaceState(null, '', '?spot=' + spot.id)
    setShared(false)
    conditions(params)
    const p = m === 'Daily' ? spot.start : start
    setStart(p)
    go(play ? 'play' : screen, params, p, m)
  }
  function camera(v: string) {
    if (game) game.rig.view = v
    setView(v)
  }
  function close() {
    open(play && panel !== 6 ? 6 : 0)
  }
  useEffect(() => {
    const g = new Game(container.current!, spot)
    ref.current = g
    g.ready
      .then(() => {
        if (ref.current !== g) return
        if (g.demo) gameplay?.start(g.sim, 'Lesson')
        setLoading('ready')
      })
      .catch((error) => {
        console.error(error)
        if (ref.current === g) setLoading('error')
      })
    g.set(firstScreen, initial.conditions, initial.start)
    if (firstScreen === 'explore') g.rig.lookout(spot)
    g.quality(-1)
    const unfollow = follow(spot, arrive)
    const full = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', full)
    return () => {
      ref.current = null
      gameplay?.leave()
      unfollow()
      g.dispose()
      document.removeEventListener('fullscreenchange', full)
    }
  }, [])
  useEffect(() => {
    if (!play) setForecast(latest)
  }, [latest, play])
  useEffect(() => {
    if (liveMode && !play) {
      conditions(forecast.conditions)
      if (!demo) ref.current?.set(screen, forecast.conditions, start)
    }
  }, [forecast, play, liveMode, demo])
  useEffect(() => {
    const g = ref.current!
    g.paused = !!panel || loading !== 'ready'
    if (panel) g.controls.reset()
    g.onPick = (p) => {
      if (mode === 'Daily') {
        message('Daily Challenge has a fixed start')
        return
      }
      if (p) {
        setStart(p)
        g.start = p
        message('Starting point set')
      } else message('Select water inside the marked area')
    }
    g.onFlight = (seconds) => {
      if (!flying || !film.current) return
      const style = film.current.style
      style.setProperty('--progress', String(seconds / flightDuration))
      style.setProperty('--dip', String(transitionOpacity(seconds)))
      if (seconds >= flightDuration) go('home')
    }
    g.onUpdate = () => {
      if (play || explore || demo) refresh((i) => i + 1)
      if (play && g.sim.resultsReady) open(g.sim.phase === 'wipeout' ? 10 : 9)
    }
    function down(e: KeyboardEvent) {
      if (loading !== 'ready') return
      if (flying) {
        if (['Escape', 'Space', 'Enter'].includes(e.code)) {
          e.preventDefault()
          if (!e.repeat) go('home')
        }
        return
      }
      if (g.demo) {
        if (e.code === 'Escape') return go('home')
        if (e.code === 'KeyP' && !e.repeat) toggleDemo()
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
        if (!g.demo.paused) g.controls.keys.add(e.code)
        return
      }
      if (e.code === 'Escape') {
        panel ? close() : play ? open(6) : explore ? go('home') : onMap()
        return
      }
      if (panel === 9 || panel === 10) {
        if (['KeyR', 'Space'].includes(e.code)) go('play')
        return
      }
      if (panel || e.target instanceof HTMLInputElement) return
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      g.controls.keys.add(e.code)
      if (e.repeat) return
      if (e.code === 'KeyR' && play) go('play')
      if (e.code === 'KeyH') show((v) => !v)
      if (e.code === 'KeyM') {
        mute()
        message(sound.on ? 'Sound on' : 'Sound off')
      }
      if (e.code === 'KeyC' && play) camera(views[(views.indexOf(view) + 1) % 3])
      if (e.code === 'Space' && !play) go('play')
    }
    const up = (e: KeyboardEvent) => g.controls.keys.delete(e.code)
    const blur = () => {
      g.controls.reset()
      if (g.demo && !g.demo.paused && !g.demo.finished) toggleDemo()
      if (play && !panel) open(6)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [screen, panel, c, latest, shared, start, mode, view, loading])
  const url = share(mode, c, start, spot)
  const m = forecast.marine
  const point = (x: number, z: number) => {
    if (!game) return {}
    const v = game.rig.cam.position.clone().set(x, 0, z).project(game.rig.cam)
    return {
      left: (v.x + 1) * 50 + '%',
      top: (1 - v.y) * 50 + '%',
      display: v.z > 1 || v.z < 0 ? 'none' : '',
    }
  }
  const l = spot.limits
  const source = shared
    ? 'Shared conditions'
    : liveMode
      ? forecast.time
        ? 'Open-Meteo · ' + forecast.time.slice(11, 16) + ' ' + spot.localTime
        : forecast.source
      : mode === 'Daily'
        ? 'Daily Challenge · UTC'
        : 'Custom conditions'
  return (
    <>
      <div ref={container} className={'scene ' + screen} aria-busy={loading === 'pending'} />
      {loading !== 'ready' && (
        <div
          className="coast-loading"
          role="status"
          style={{ backgroundImage: 'linear-gradient(#02152e24,#02152eba),url(/' + spot.id + '.jpg)' }}
        >
          {loading === 'pending' ? (
            <span>Loading {spot.name}…</span>
          ) : (
            <>
              <span>Couldn’t load {spot.name}</span>
              <button className="primary pill" onClick={() => location.reload()}>
                Try again
              </button>
            </>
          )}
          <button className="glass pill" onClick={onMap}>
            <ArrowLeft />
            Surf map
          </button>
        </div>
      )}
      {loading === 'ready' && demo && game?.demo && (
        <HowToPlay
          demo={game.demo}
          toggle={toggleDemo}
          restart={() => go('demo')}
          controls={game.controls}
          exit={() => go('home')}
          surf={() => go('play')}
        />
      )}
      {loading === 'ready' && flying && (
        <div className="film" ref={film}>
          <div className="film-caption">
            <div>
              <Flag code={spot.code} />
              {spot.country}
            </div>
            <h1>{spot.name}</h1>
            <span>{coasts[spot.id].title}</span>
          </div>
          <button className="pill glass" onClick={() => go('home')} aria-label="Skip flyover">
            Skip <SkipForward />
          </button>
          <div className="film-progress" />
        </div>
      )}
      {loading === 'ready' && hud && !demo && !flying && (
        <>
          <div className={'shade ' + screen} />
          <header>
            {play && sim ? (
              <div className="stats glass">
                <b className="speed">
                  {Math.round(sim.speed * 3.6)} <small>km/h</small>
                  <strong>{spot.name}</strong>
                </b>
                <span>{sim.duration.toFixed(1)} s</span>
                <span>{Math.round(sim.distance)} m</span>
                <span>{sim.barrel.toFixed(1)} s tube</span>
                <b>{sim.score} pts</b>
              </div>
            ) : explore ? (
              <button className="pill glass" onClick={() => go('home')}>
                <ArrowLeft />
                {spot.name}
              </button>
            ) : (
              <div className="brand">
                <img src="/logo.svg" alt="" />
                GeoSwell
              </div>
            )}
            {!play && !explore && (
              <nav className="glass">
                {modes.map((m, i) => (
                  <button
                    key={m}
                    className={mode === m ? 'active' : ''}
                    onClick={() => {
                      if (!i) {
                        choose(m, latest.conditions)
                        if (mode === m) open(4)
                      } else if (i === 1) {
                        edit(c)
                        open(3)
                      } else open(8)
                    }}
                  >
                    {[<i className="light" />, <SlidersHorizontal />, <Trophy />][i]}
                    {m}
                  </button>
                ))}
              </nav>
            )}
            <div className={play ? 'tools' : 'tools menu'}>
              {icon(sound.on ? 'Mute' : 'Unmute', sound.on ? <Volume2 /> : <VolumeX />, () => mute())}
              {play ? (
                <>
                  {icon('Switch camera', <Camera />, () => {
                    const v = views[(views.indexOf(view) + 1) % 3]
                    camera(v)
                    message(v + ' camera')
                  })}
                  {icon('Restart', <RotateCcw />, () => go('play'))}
                  {icon('Pause', <Pause />, () => open(6))}
                </>
              ) : (
                <>
                  {icon('Surf map', <MapIcon />, onMap)}
                  {document.fullscreenEnabled &&
                    icon('Fullscreen', full ? <Minimize /> : <Maximize />, () => {
                      if (full) document.exitFullscreen()
                      else document.documentElement.requestFullscreen()
                    })}
                  {icon('Share', <Share2 />, () => open(5))}
                  {icon('Settings', <Settings />, () => open(1))}
                </>
              )}
            </div>
          </header>
          {!play && (
            <>
              {explore && game && (
                <>
                  {!game.rig.scenic && (
                    <>
                      {' '}
                      <svg className="zone">
                        <polygon
                          points={[
                            [l.xmin, l.zmin],
                            [l.xmax, l.zmin],
                            [l.xmax, l.zmax],
                            [l.xmin, l.zmax],
                          ]
                            .map(([x, z]) => {
                              const p = point(x, z)
                              return (
                                (parseFloat(p.left || '0') * innerWidth) / 100 +
                                ',' +
                                (parseFloat(p.top || '0') * innerHeight) / 100
                              )
                            })
                            .join(' ')}
                        />
                      </svg>
                      <div className="marker" style={point(start.x, start.z)}>
                        <b>Start here</b>
                        <MapPin fill="#7efbd9" />
                      </div>
                      <div className="marker place" style={point(spot.landmark.x, spot.landmark.z)}>
                        {spot.landmark.name}
                      </div>
                    </>
                  )}
                  <aside>
                    {icon(
                      'Zoom in',
                      <Plus />,
                      () => (game.rig.radius = Math.max(10, game.rig.radius * 0.78)),
                    )}
                    {icon(
                      'Zoom out',
                      <Minus />,
                      () => (game.rig.radius = Math.min(615, game.rig.radius * 1.3)),
                    )}
                    {icon('Recenter', <LocateFixed />, () => coastalView(false))}
                  </aside>
                </>
              )}
              <footer>
                <section>
                  {!explore ? (
                    <>
                      <div className="location">
                        <Flag code={spot.code} />
                        {spot.island}, {spot.country}
                      </div>
                      <button className="title" onClick={onMap}>
                        {spot.name}{' '}
                        <span>
                          <ChevronDown />
                        </span>
                      </button>
                    </>
                  ) : (
                    <div className="guide">
                      <b>
                        {game?.rig.scenic
                          ? coasts[spot.id].title
                          : mode === 'Daily'
                            ? 'Challenge start'
                            : 'Choose your starting point'}
                      </b>
                      <p>Drag to orbit · Pinch or scroll to zoom · Two fingers or WASD to fly</p>
                    </div>
                  )}
                  <button className="conditions" onClick={() => open(4)}>
                    {metric(
                      <Waves />,
                      spot.difficulty === 'Extreme' ? 'Sim. face' : 'Wave face',
                      c.height.toFixed(1),
                      'm',
                    )}
                    {metric(<Timer />, 'Period', String(+c.period.toFixed(1)), 's')}
                    {metric(<Wind />, 'Wind', String(Math.round(c.wind)), 'km/h')}
                    {metric(
                      <ArrowDownUp />,
                      'Sea level',
                      Math.abs(c.tide) < 0.05 ? '0.0' : c.tide.toFixed(1),
                      'm',
                    )}
                  </button>
                  <button className="credit" onClick={() => open(4)}>
                    {source}
                    <Info />
                  </button>
                  {explore && (
                    <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank">
                      © OpenStreetMap
                    </a>
                  )}
                </section>
                <div className="actions">
                  {explore && game && (
                    <button className="pill glass vista" onClick={() => coastalView(!game.rig.scenic)}>
                      {game.rig.scenic ? (
                        <>
                          <LocateFixed />
                          Lineup
                        </>
                      ) : (
                        <>
                          <Camera />
                          {coasts[spot.id].button}
                        </>
                      )}
                    </button>
                  )}
                  {!explore && (
                    <div className="previews">
                      <button
                        className="glass how-to"
                        onClick={() => go('flyover')}
                        title="Replay flyover"
                      >
                        <Film />
                        Flyover
                      </button>
                      <button className="glass how-to" onClick={() => go('demo')}>
                        <CirclePlay />
                        How to play
                      </button>
                    </div>
                  )}
                  {!explore && (
                    <button className="pill glass" onClick={() => go('explore')}>
                      <Compass />
                      Explore
                    </button>
                  )}
                  <button className="pill primary" onClick={() => go('play')}>
                    Surf now <ArrowRight />
                  </button>
                </div>
              </footer>
            </>
          )}
          {play && sim && !sim.ended && (
            <>
              {sim.dropCue || (sim.phase === 'ride' && sim.slip > 0.5) ? (
                <DropCue sim={sim} />
              ) : sim.phase === 'ride' && sim.pump.visible && sim.danger < 0.21 ? (
                <PumpTiming sim={sim} />
              ) : sim.phase === 'ride' && sim.ocean.closeoutDistance > 0 ? (
                <BarrelCue sim={sim} />
              ) : (
                <div className="prompt glass">
                  {sim.phase === 'paddle' ? (
                    <>
                      <kbd>Space</kbd>
                      {sim.ready ? 'Take off now' : 'Hold to paddle & catch'}
                    </>
                  ) : sim.danger > 0.21 ? (
                    'Ease off the rail'
                  ) : sim.inTube ? (
                    <>
                      <Waves />
                      In the barrel · {sim.barrel.toFixed(1)} s
                    </>
                  ) : (
                    <>
                      <kbd>D</kbd> + <kbd>Space</kbd> Climb · <kbd>A</kbd> Drive down
                    </>
                  )}
                </div>
              )}
              <SurfControls
                controls={game!.controls}
                action={sim.phase === 'ride' ? 'Pump' : sim.ready ? 'Take off' : 'Paddle'}
              />
            </>
          )}
        </>
      )}
      {!hud && (
        <button className="restore" onClick={() => show(true)} aria-label="Show interface">
          <EyeOff />
        </button>
      )}
      {panel > 0 && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && panel < 9) close()
          }}
        >
          <article role="dialog" aria-label={titles[panel]}>
            <div className="row">
              <h2>{titles[panel]}</h2>
              {panel !== 9 && panel !== 10 && icon('Close', <X />, close)}
            </div>
            {panel === 1 && (
              <>
                <h4>
                  Graphics <small>{game?.fps || '—'} FPS</small>
                </h4>
                <Toggle
                  items={quality}
                  value={q}
                  onChange={(s) => {
                    setQ(s)
                    game?.quality(quality.indexOf(s) - 1)
                  }}
                />
                <h4>Sound</h4>
                <Toggle
                  items={['On', 'Off']}
                  value={sound.on ? 'On' : 'Off'}
                  onChange={(v) => mute(v === 'On')}
                />
                <h4>Surf camera</h4>
                <Toggle items={views} value={view} onChange={camera} />
                <button className="line" onClick={() => open(7)}>
                  <Keyboard />
                  Controls
                  <ChevronRight />
                </button>
                <button
                  className="line"
                  onClick={() => {
                    show(false)
                    open(0)
                  }}
                >
                  <EyeOff />
                  Hide interface<kbd>H</kbd>
                </button>
                <button className="line" onClick={() => open(11)}>
                  <Info />
                  Sources & credits
                  <ChevronRight />
                </button>
              </>
            )}
            {panel === 3 && (
              <>
                {spot.difficulty === 'Extreme' && (
                  <button
                    className="line"
                    onClick={() => edit({ ...draft, height: heightRange(spot)[1], period: 18 })}
                  >
                    <Waves /> Largest set <small>{heightRange(spot)[1]} m · 18 s</small>
                  </button>
                )}
                {fields
                  .filter(([k]) => k !== 'hour' || !spot.night)
                  .map(([k, name, unit, step]) => (
                    <label className="range" key={k}>
                      {name}
                      <output>
                        {k === 'hour'
                          ? String(Math.floor(draft.hour)).padStart(2, '0') +
                            ':' +
                            String(Math.round((draft.hour % 1) * 60)).padStart(2, '0')
                          : draft[k] + unit}
                      </output>
                      <input
                        type="range"
                        step={step}
                        min={k === 'height' ? heightRange(spot)[0] : bounds[k][0]}
                        max={
                          k === 'height'
                            ? heightRange(spot)[1]
                            : k === 'wind'
                              ? 50
                              : k === 'hour'
                                ? 18.75
                                : bounds[k][1]
                        }
                        value={draft[k]}
                        onChange={(e) => edit({ ...draft, [k]: +e.target.value })}
                      />
                    </label>
                  ))}
                <div className="row">
                  <button onClick={() => edit(defaults)}>Reset</button>
                  <button className="primary pill" onClick={() => choose('Free Surf', draft)}>
                    {play ? 'Restart ride' : 'Apply conditions'}
                  </button>
                </div>
              </>
            )}
            {panel === 4 && (
              <>
                <h4>{source}</h4>
                <p>
                  {c.height.toFixed(1)} m simulated face · {c.period.toFixed(1)} s period ·{' '}
                  {Math.round(c.direction)}° swell · {c.wind.toFixed(1)} km/h wind from {c.windFrom}° ·{' '}
                  {c.tide.toFixed(2)} m sea level
                </p>
                {spot.difficulty === 'Extreme' && (
                  <p>
                    {spot.name} simulates a big-wave day. Free Surf lets you set the wave face from{' '}
                    {heightRange(spot)[0]} to {heightRange(spot)[1]} metres.
                  </p>
                )}
                {liveMode && forecast.time ? (
                  <>
                    <h4>Offshore forecast</h4>
                    <p>
                      {forecast.time.replace('T', ' ')} {spot.localTime}
                      <br />
                      Significant waves {m.wave_height} m · {m.wave_period} s · {m.wave_direction}°
                      <br />
                      Swell {m.swell_wave_height} m · {m.swell_wave_period} s · {m.swell_wave_direction}
                      °<br />
                      Wind waves {m.wind_wave_height} m · {m.wind_wave_period} s ·{' '}
                      {m.wind_wave_direction}°<br />
                      {m.secondary_swell_wave_height != null && (
                        <>
                          Secondary swell {m.secondary_swell_wave_height} m ·{' '}
                          {m.secondary_swell_wave_period} s · {m.secondary_swell_wave_direction}°<br />
                        </>
                      )}
                      {forecast.rise
                        ? 'Sunrise ' + forecast.rise.slice(-5) + ' · Sunset ' + forecast.set.slice(-5)
                        : 'Using preset wind'}
                    </p>
                    <DataCredit />
                  </>
                ) : (
                  <p>
                    {shared
                      ? 'This link preserves the original wave settings.'
                      : liveMode
                        ? 'Using preset conditions while the forecast is unavailable.'
                        : 'This session uses simulated conditions.'}
                  </p>
                )}
                <p>
                  The local seabed, sea level response and individual waves are modeled for play. Never
                  use these estimates for navigation.
                </p>
                <button
                  className="line"
                  onClick={() => {
                    edit(c)
                    open(3)
                  }}
                >
                  <SlidersHorizontal />
                  Customize in Free Surf
                  <ChevronRight />
                </button>
              </>
            )}
            {panel === 5 && (
              <>
                <p>Share {spot.name} with the same starting point and wave settings.</p>
                <input className="link" value={url} readOnly onFocus={(e) => e.target.select()} />
                <button
                  className="primary pill wide"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url)
                      message('Link copied')
                      open(0)
                    } catch {
                      message('Select and copy the link above')
                    }
                  }}
                >
                  <Copy />
                  Copy link
                </button>
              </>
            )}
            {panel === 6 && (
              <>
                <button className="primary pill wide" onClick={() => open(0)}>
                  <Play />
                  Continue
                </button>
                <button className="line" onClick={() => go('play')}>
                  <RotateCcw />
                  Restart
                </button>
                <button className="line" onClick={() => go('explore')}>
                  <Compass />
                  Explore coast
                </button>
                <button className="line" onClick={onMap}>
                  <MapPin />
                  Change location
                </button>
                <button
                  className="line"
                  onClick={() => {
                    edit(c)
                    open(3)
                  }}
                >
                  <Settings2 />
                  Change conditions
                </button>
                <button className="line" onClick={() => open(1)}>
                  <Camera />
                  Graphics & camera
                </button>
                <button className="line" onClick={() => open(7)}>
                  <Keyboard />
                  Controls
                </button>
                <button className="line" onClick={() => go('home')}>
                  <ArrowLeft />
                  Back to {spot.name}
                </button>
              </>
            )}
            {panel === 7 && (
              <>
                <p>
                  Hold Space or Paddle as the face approaches to stand.{' '}
                  {c.height > 6
                    ? 'Halfway down, hold D or steer right to set the rail. Release as the board turns across the face. Ease off if the tail slides.'
                    : sim?.ocean.closeoutDistance
                      ? 'Release after takeoff. Hold S or pull the stick down to stall. Release the stall when the lip wraps around you.'
                      : 'Let the board settle, then use short turns.'}
                </p>
                {[
                  'W / S   ·   Accelerate or slow down',
                  'A / D   ·   Turn toward the trough or lip',
                  'S + D   ·   Cut back on the shoulder',
                  'D + Space   ·   Climb and compress',
                  'A   ·   Release Space and drive down on green',
                  'D, then Space at the lip   ·   Launch an air',
                  'Drag   ·   Rotate the camera',
                  'C   ·   Switch camera',
                  'R   ·   Restart',
                  'H   ·   Toggle interface',
                  'M   ·   Mute or unmute',
                  'Esc   ·   Pause or resume',
                ].map((s) => (
                  <div key={s} className="line">
                    {s}
                  </div>
                ))}
                <p>
                  Steer right with Pump to climb. Release Pump on green and steer left to drive down.
                  Repeat on the middle of the face.
                </p>
              </>
            )}
            {panel === 8 && (
              <>
                <p>
                  One wave sequence worldwide each UTC day. Score with fast, deep turns close to the
                  breaking section, time inside the barrel and a clean exit. Mix your turns, as repeats
                  earn less.
                </p>
                <button
                  className="primary pill wide"
                  onClick={() => choose('Daily', daily(undefined, spot))}
                >
                  Select daily wave <Trophy />
                </button>
              </>
            )}
            {(panel === 9 || panel === 10) && sim && (
              <>
                <p>{sim.fall || (sim.ending && sim.ending + ' · ') + spot.name + ' · ' + mode}</p>
                <h1>{sim.score} pts</h1>
                <p>
                  {sim.duration.toFixed(1)} s ride · {Math.round(sim.distance)} m ·{' '}
                  {sim.barrel.toFixed(1)} s barrel
                  {sim.barrelExit && (
                    <>
                      <br />
                      Clean barrel exit · +{sim.barrelBonus} pts
                    </>
                  )}
                  <br />
                  {Object.entries(sim.scoring.moves).map(([move, count]) => (
                    <Fragment key={move}>
                      {count} × {move} ·{' '}
                    </Fragment>
                  ))}
                  {Math.round(sim.maxSpeed * 3.6)} km/h top speed
                </p>
                <button className="primary pill wide" onClick={() => go('play')}>
                  <RotateCcw />
                  Surf again
                </button>
                {mode !== 'Daily' && (
                  <button
                    className="line"
                    onClick={() => {
                      const { x, z } = sim.endPosition ?? sim
                      const p = { x: clamp(x, l.xmin, l.xmax), z: clamp(z, l.zmin, l.zmax) }
                      setStart(p)
                      go('play', undefined, p)
                    }}
                  >
                    <Waves />
                    Paddle from nearest start
                  </button>
                )}
                <button className="line" onClick={() => go('explore')}>
                  <Compass />
                  Explore coast
                </button>
                <button className="line" onClick={() => go('home')}>
                  <ArrowLeft />
                  Back to {spot.name}
                </button>
              </>
            )}
            {panel === 11 && (
              <>
                <p>
                  {spot.name} · {Math.abs(spot.lat)}° {spot.lat < 0 ? 'S' : 'N'}, {Math.abs(spot.lon)}°{' '}
                  {spot.lon < 0 ? 'W' : 'E'}
                </p>
                <p>
                  {spot.id === 'cloud9' ? 'Coast and boardwalk' : 'Coast'} ©{' '}
                  <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>{' '}
                  (ODbL). Mapzen Terrain Tiles,{' '}
                  {spot.code === 'AU' &&
                    'Australian terrain © Commonwealth of Australia (Geoscience Australia) 2017. '}
                  3DEP, SRTM and GMTED2010 courtesy of USGS. ETOPO1 by NOAA.{' '}
                  {spot.code === 'PT' && 'European terrain uses EU-funded Copernicus EU-DEM data. '}
                  Approximate elevations and handcrafted {spot.type === 'Beach' ? 'sand shelf' : 'reef'}
                  .
                </p>
                <p>
                  Sky from{' '}
                  <a href="https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky">Poly Haven</a>{' '}
                  · CC0.
                </p>
                <DataCredit />
                <p>
                  GeoSwell measures lesson progress, ride outcomes and play time. We keep session
                  summaries for 30 days. Your first surf date stays in this browser so we can count
                  returning sessions. Enable Do Not Track or Global Privacy Control to skip gameplay
                  analytics.
                </p>
                <a href="/NOTICES.txt">Third-party licenses</a>
              </>
            )}
          </article>
        </div>
      )}
      {toast && <div className="toast glass">{toast}</div>}
    </>
  )
}
