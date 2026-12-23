import { clamp } from '../ocean/wave'
import type { Simulation } from '../engine/Simulation'
import type { Controls } from '../input/Controls'

type Props = {
  controls: Controls
  action: string
  target?: string
  direction?: string
}

export function SurfControls({ controls, action, target, direction = target }: Props) {
  function touch(e: React.PointerEvent<HTMLButtonElement>, press = false) {
    e.currentTarget.setPointerCapture(e.pointerId)
    const a = controls.touch
    if (press) a.action = true
    else {
      const r = e.currentTarget.getBoundingClientRect()
      a.turn = clamp((e.clientX - r.x - r.width / 2) / 28, -1, 1)
      a.drive = clamp((r.y + r.height / 2 - e.clientY) / 28, -1, 1)
    }
  }
  const stick = direction === 'A' || direction === 'D' || direction === 'S'
  return (
    <div className="mobile">
      <button
        className={'stick glass' + (stick ? ' target' : '')}
        aria-label="Steer"
        onPointerDown={(e) => touch(e)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) touch(e)
        }}
        onLostPointerCapture={() => {
          controls.touch.drive = controls.touch.turn = 0
        }}
      >
        {stick && (
          <b className={'direction ' + direction} aria-hidden="true">
            {direction === 'S' ? '↓' : direction === 'A' ? '←' : '→'}
          </b>
        )}
        <span
          style={{
            transform:
              'translate(' + controls.touch.turn * 28 + 'px,' + -controls.touch.drive * 28 + 'px)',
          }}
        />
      </button>
      <button
        className={'paddle primary' + (target === 'Space' ? ' target' : '')}
        onPointerDown={(e) => touch(e, true)}
        onLostPointerCapture={() => (controls.touch.action = false)}
      >
        {action}
      </button>
    </div>
  )
}

export function DropCue({ sim }: { sim: Simulation }) {
  const stage = sim.dropCue
  const sliding = sim.slip > 0.5
  return (
    <div className="prompt glass barrel-cue">
      <span className="keyboard-cue">
        {sliding ? (
          'Sliding · ease off the rail'
        ) : stage === 'run' ? (
          'Let the board run'
        ) : stage === 'set' ? (
          <>
            <kbd>D</kbd> Hold to turn across the face
          </>
        ) : (
          'Release D · ride out the turn'
        )}
      </span>
      <span className="touch-cue">
        {sliding
          ? 'Ease off'
          : stage === 'run'
            ? 'Let it run'
            : stage === 'set'
              ? '→ Hold right to turn'
              : 'Center the stick'}
      </span>
    </div>
  )
}

export function PumpTiming({ sim }: { sim: Simulation }) {
  const { pump } = sim
  return (
    <div className="prompt glass barrel-cue pump-timing">
      <span>{pump.cue}</span>
      <div className="pump-track" aria-hidden="true">
        <i style={{ left: Math.min(100, pump.timing * 50) + '%' }} />
      </div>
    </div>
  )
}

export function BarrelCue({ sim }: { sim: Simulation }) {
  const wave = sim.wave
  const since = sim.ocean.sinceClose(sim.age)
  const closing = wave.plunge > 0.94 || (since > -3 && since < 1)
  const pump = sim.inTube || closing || (sim.barrel > 0 && wave.release > 0.18)
  const exit = sim.barrelExit && !sim.inTube && wave.release < 0.27
  const railRisk = sim.danger > 0.21 && wave.plunge < 1
  const cue = railRisk
    ? 'Ease off the rail'
    : exit
      ? 'Clean exit +' + sim.barrelBonus
      : pump
        ? wave.plunge > 0.94
          ? 'Closing'
          : sim.inTube
            ? 'In the barrel'
            : closing
              ? 'Closing'
              : 'Find the exit'
        : sim.drive < -0.35
          ? 'Stalling'
          : 'Stall into the barrel'
  return (
    <div className="prompt glass barrel-cue">
      <span className="keyboard-cue">
        {exit || railRisk ? (
          cue
        ) : pump ? (
          <>
            {cue} · <kbd>D</kbd> + <kbd>Space</kbd> Climb
          </>
        ) : (
          <>
            <kbd>S</kbd> {cue}
          </>
        )}
      </span>
      <span className="touch-cue">{exit || railRisk ? cue : pump ? '→ + Pump' : '↓ Stall'}</span>
    </div>
  )
}
