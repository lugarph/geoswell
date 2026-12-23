import { ArrowRight, Check, CirclePlay, Pause, Play, RotateCcw, X } from 'lucide-react'
import { chapters, type Demo } from '../engine/Demo'
import type { Controls } from '../input/Controls'
import { SurfControls } from './SurfControls'

type Props = {
  demo: Demo
  controls: Controls
  restart: () => void
  toggle: () => void
  exit: () => void
  surf: () => void
}

function cue(demo: Demo, touch: boolean) {
  const { key, wrong, index, paused, finished, matches } = demo
  if (finished) return 'You rode the barrel. Start a fresh ride at full speed.'
  if (paused) return 'Resume when you’re ready to continue.'
  if (index === 5) {
    if (demo.pumpTurn > 0)
      return touch ? 'Steer right and press Pump to climb.' : 'Hold D and Space to climb the face.'
    if (demo.pumpTurn < 0)
      return touch
        ? 'Release Pump and steer left to drive down.'
        : 'Release D and Space. Hold A to drive down.'
    return touch ? 'Center the stick.' : 'Release A to trim.'
  }
  if (!key) {
    if (matches) return index === 1 ? 'Let the board turn as you stand.' : 'Let the board settle.'
    if (index === 1) return touch ? 'Release Paddle to stand up.' : 'Release Space to stand up.'
    return touch
      ? 'Let go of the stick to finish the turn.'
      : 'Release ' + demo.chapter.key + ' to finish the turn.'
  }
  if (wrong)
    return touch
      ? 'Let go, then use the highlighted control.'
      : 'Release the other keys and hold ' + key + '.'
  if (index === 0)
    return touch ? 'Hold Paddle until you catch the wave.' : 'Hold Space until you catch the wave.'
  if (index === 4)
    return touch
      ? 'Pull the stick down to let the lip catch up.'
      : 'Hold S to slow down and let the lip catch up.'
  if (index === 2)
    return touch
      ? 'Move the stick left to drop down the wave.'
      : 'Hold A to drop down the face of the wave.'
  return touch ? 'Move the stick right to climb the wave.' : 'Hold D to climb back up the face.'
}

export function HowToPlay({ demo, controls, restart, toggle, exit, surf }: Props) {
  const { chapter, progress, index, finished, paused, key, input } = demo
  const direction = demo.pumpTurn > 0 ? 'D' : demo.pumpTurn < 0 ? 'A' : undefined
  return (
    <div className={'tutorial' + (finished ? ' finished' : '')}>
      <header>
        <div className="demo-label">
          <CirclePlay />
          How to play
        </div>
        <div className="tools">
          {!finished && (
            <button
              className="icon glass"
              aria-label={paused ? 'Resume lesson' : 'Pause lesson'}
              title="Pause or resume (P)"
              onClick={toggle}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <button className="icon glass" aria-label="Exit demo" title="Exit demo (Esc)" onClick={exit}>
            <X />
          </button>
        </div>
      </header>
      <section
        hidden={demo.celebrating && !paused}
        className="lesson glass"
        aria-label="Surfing lesson"
      >
        <div
          className="chapters"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={chapters.length}
          aria-valuenow={index + progress}
        >
          {chapters.map((item, i) => (
            <span key={item.title} aria-current={i === index ? 'step' : undefined}>
              <i
                style={{ transform: 'scaleX(' + (i < index ? 1 : i === index ? progress : 0) + ')' }}
              />
            </span>
          ))}
        </div>
        <div className="lesson-row">
          <div aria-live="polite" className="lesson-text">
            <h2>{finished ? 'Lesson complete' : paused ? 'Lesson paused' : chapter.title}</h2>
            <p className="keyboard-cue">{cue(demo, false)}</p>
            <p className="touch-cue">{cue(demo, true)}</p>
          </div>
          {finished ? (
            <button className="primary pill" onClick={surf}>
              Surf now <ArrowRight />
            </button>
          ) : paused ? (
            <button className="primary pill" onClick={toggle}>
              <Play />
              Resume
            </button>
          ) : (
            <div className="demo-keys keyboard-cue">
              {(['A', 'S', 'D', 'Space'] as const).map((k) => {
                const pressed =
                  k === 'Space'
                    ? input.action
                    : k === 'S'
                      ? input.drive < -0.45
                      : k === 'A'
                        ? input.turn < -0.45
                        : input.turn > 0.45
                const code = k === 'Space' ? k : 'Key' + k
                return (
                  <button
                    key={k}
                    className={
                      (key === k || direction === k ? 'target ' : '') + (pressed ? 'pressed' : '')
                    }
                    aria-pressed={pressed}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      controls.keys.add(code)
                    }}
                    onLostPointerCapture={() => controls.keys.delete(code)}
                  >
                    {k}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="transport">
          <span>
            {finished ? (
              <>
                <Check />
                All six steps complete
              </>
            ) : (
              'Step ' + (index + 1) + ' of ' + chapters.length
            )}
          </span>
          <button onClick={restart}>
            <RotateCcw />
            Restart lesson
          </button>
        </div>
      </section>
      {!finished && !paused && !demo.celebrating && (
        <SurfControls
          controls={controls}
          action={index < 2 ? 'Paddle' : 'Pump'}
          target={key}
          direction={direction}
        />
      )}
    </div>
  )
}
