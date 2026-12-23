import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Focus, Minus, Plus, Satellite, Waves } from 'lucide-react'
import { spots, type Spot } from '../locations/cloud9'
import type { Forecast } from '../weather/conditions'
import { Globe } from './Globe'
import { Flag } from './Flag'
import {
  overview,
  countryPin,
  philippines,
  countryView,
  globePoint,
  mapPoint,
  mapZoom,
  mapScale,
  mapCenter,
  startView,
  layoutPins,
} from './geo'

const places = [
  ['ASIA', 39, 102],
  ['AUSTRALIA', -25, 135],
  ['INDIAN OCEAN', -22, 76],
  ['PACIFIC OCEAN', 25, 163],
  ['AFRICA', 10, 18],
  ['EUROPE', 52, 20],
  ['SOUTH AMERICA', -12, -59],
  ['NORTH AMERICA', 43, -101],
  ['ATLANTIC OCEAN', 20, -38],
] as const
type Props = {
  google: boolean
  selected: Spot
  results: Record<string, Forecast>
  choose: (s: Spot) => void
  region: string
  focusCountry: (code: string) => void
  reset: number
}
export function SurfWorld({ google, selected, results, choose, reset, region, focusCountry }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [view, move] = useState(startView)
  const [local, setLocal] = useState(false)
  // A shared Google iframe does not publish camera changes. Remove our projected
  // buttons when the user starts navigating inside it, then recreate the fitted
  // overview when they request All spots.
  const [native, setNative] = useState(false)
  const [generation, remount] = useState(0)
  function restore() {
    setLocal(false)
    setNative(false)
    remount((n) => n + 1)
  }
  useEffect(() => {
    if (!google || local) return
    const focusChanged = () =>
      requestAnimationFrame(() => {
        const iframe = frame.current?.querySelector('iframe')
        if (iframe && document.activeElement === iframe) setNative(true)
      })
    window.addEventListener('blur', focusChanged)
    return () => window.removeEventListener('blur', focusChanged)
  }, [google, local])
  // Synchronize the projection with the panel width before a resized frame is painted.
  useLayoutEffect(() => {
    const { width, height } = frame.current!.getBoundingClientRect()
    if (width !== size.width || height !== size.height) setSize({ width, height })
  })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(restore, [google, reset])
  const animation = useRef(0)
  const stop = () => cancelAnimationFrame(animation.current)
  useEffect(() => {
    if (google || !size.width) return
    const target = region ? countryView(region, size) : startView
    const from = view
    const delta = ((((target.lon - from.lon + 540) % 360) + 360) % 360) - 180
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (Math.abs(delta) < 0.01 && target.lat === from.lat && target.zoom === from.zoom)
    ) {
      move(target)
      return
    }
    const begin = performance.now()
    function frame(now: number) {
      const t = Math.min(1, (now - begin) / 780)
      const ease = (k: number) => k * k * (3 - 2 * k)
      // Center the destination before magnifying the islands.
      const pan = ease(target.zoom > from.zoom ? Math.min(1, t * 1.45) : Math.max(0, t * 1.45 - 0.45))
      move({
        lat: from.lat + (target.lat - from.lat) * pan,
        lon: from.lon + delta * pan,
        zoom: from.zoom * (target.zoom / from.zoom) ** ease(t),
      })
      if (t < 1) animation.current = requestAnimationFrame(frame)
    }
    animation.current = requestAnimationFrame(frame)
    return stop
  }, [google, region, reset, size.width, size.height])
  const zoom = (factor: number) => {
    stop()
    move((v) => ({ ...v, zoom: Math.min(22, Math.max(0.72, v.zoom * factor)) }))
  }
  const shown = google
    ? spots
    : region
      ? spots.filter((s) => s.code === region)
      : view.zoom >= 4
        ? spots
        : overview
  function tap(x: number, y: number) {
    // The geographic dot also works when its text has moved for clearance.
    const nearest = shown
      .map((spot) => {
        const p = globePoint(spot, view, size)
        return { spot, distance: p.visible ? Math.hypot(p.x - x, p.y - y) : Infinity }
      })
      .sort((a, b) => a.distance - b.distance)[0]
    if (!nearest || nearest.distance > 24) return
    if (nearest.spot === countryPin) focusCountry('PH')
    else choose(nearest.spot)
  }
  const scale = local ? 1 : mapScale(size)
  const regional = 'll=' + mapCenter.lat + ',' + mapCenter.lon + '&z=' + mapZoom(size)
  const detail = 'q=' + selected.lat + ',' + selected.lon + '&z=' + selected.mapZoom
  return (
    <div className={'map-view ' + (google ? 'google' : 'globe')} ref={frame}>
      {google ? (
        <>
          {size.width > 0 && (
            <iframe
              key={generation + (local ? detail : regional)}
              style={{
                width: 100 / scale + '%',
                height: 100 / scale + '%',
                transform: 'scale(' + scale + ')',
                transformOrigin: 'top left',
              }}
              title={local ? selected.name + ' satellite map' : 'All surf spots on Google Maps'}
              src={
                'https://www.google.com/maps?' + (local ? detail : regional) + '&t=k&hl=en&output=embed'
              }
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          )}
          {!local && !native && <div className="fixed-region" aria-hidden="true" />}
          <button
            className="map-context"
            onClick={() => (local || native ? restore() : setLocal(true))}
          >
            {local || native ? (
              <>
                <ArrowLeft />
                All spots
              </>
            ) : (
              <>
                <Satellite />
                Zoom to {selected.name}
              </>
            )}
          </button>
        </>
      ) : (
        <>
          <Globe
            tap={tap}
            size={size}
            view={view}
            move={(next) => {
              stop()
              move(next)
            }}
            zoom={zoom}
          />
          {region && (
            <button className="map-context region-back" onClick={() => focusCountry('')}>
              <ArrowLeft />
              All spots
            </button>
          )}
          {(region === 'PH'
            ? ([
                ['LUZON', 15, 120.9],
                ['VISAYAS', 11.4, 123.1],
                ['MINDANAO', 8.3, 124.8],
                ['SULU SEA', 9.6, 120.7],
              ] as const)
            : places
          ).map(([name, lat, lon]) => {
            const { x, y, visible } = globePoint({ lat, lon }, view, size)
            return (
              visible && (
                <span key={name} className="world-label" style={{ left: x, top: y }}>
                  {name}
                </span>
              )
            )
          })}
          {region ? (
            <div className="region-title">
              <Flag code={region} />
              {selected.country}
              <small>{shown.length}</small>
            </div>
          ) : (
            <div className="map-instructions">Drag to rotate · Scroll to zoom · Select a pin</div>
          )}
          <div className="zoom-controls">
            <button title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.35)}>
              <Plus />
            </button>
            <button title="Zoom out" aria-label="Zoom out" onClick={() => zoom(1 / 1.35)}>
              <Minus />
            </button>
            <button title="Show all spots" aria-label="Show all spots" onClick={() => focusCountry('')}>
              <Focus />
            </button>
          </div>
          <a
            className="globe-credit"
            target="_blank"
            rel="noreferrer"
            href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/"
          >
            NASA Blue Marble
          </a>
        </>
      )}
      {size.width > 0 &&
        (!google || (!local && !native)) &&
        layoutPins(
          shown.map((spot) => ({
            spot,
            ...(google ? mapPoint(spot, size) : globePoint(spot, view, size)),
          })),
          size,
          google,
          !!region,
        ).map(({ spot, x, y, flip, ax, ay }) => {
          const cluster = spot === countryPin
          const active = cluster ? selected.code === 'PH' : spot === selected
          const length = Math.hypot(x - ax, y - ay)
          const height = results[spot.id]?.conditions.height
          return (
            <Fragment key={spot.id}>
              {length > 9 && (
                <div
                  className={'pin-link' + (active ? ' active' : '')}
                  style={{
                    left: ax,
                    top: ay,
                    width: length,
                    transform: 'rotate(' + Math.atan2(y - ay, x - ax) + 'rad)',
                  }}
                />
              )}
              <button
                className={'surf-pin' + (flip ? ' flip' : '') + (cluster ? ' country-pin' : '')}
                style={{ left: x, top: y }}
                aria-pressed={active}
                aria-label={cluster ? 'Zoom to Philippines' : 'Select ' + spot.name}
                onClick={() => (cluster ? focusCountry('PH') : choose(spot))}
              >
                <i />
                <span>
                  {cluster ? (
                    <>
                      <Flag code="PH" />
                      Philippines<em>{philippines.length}</em>
                    </>
                  ) : (
                    <>
                      <Waves />
                      {spot.name}
                      {height != null && <b>{height.toFixed(1)} m</b>}
                    </>
                  )}
                </span>
              </button>
            </Fragment>
          )
        })}
    </div>
  )
}
