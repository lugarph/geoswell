import { coasts } from '../locations/coasts'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  CirclePlay,
  Compass,
  Earth,
  ExternalLink,
  Globe,
  Map as MapIcon,
  Search,
  Timer,
  Waves,
  Wind,
  X,
} from 'lucide-react'
import { spots, type Spot } from '../locations/cloud9'
import { live, type Forecast } from '../weather/conditions'
import { Flag } from './Flag'
import { SurfWorld } from './SurfWorld'
import './spot-map.css'

const destinations = [...new Set(spots.map((s) => s.code))]
  .map((code) => spots.filter((s) => s.code === code))
  .sort((a, b) => a[0].country.localeCompare(b[0].country))
type Props = { initial: Spot; enter: (spot: Spot, mode: 'home' | 'demo') => void }
export function SpotMap({ initial, enter }: Props) {
  const [selected, select] = useState(initial)
  const [results, setResults] = useState<Record<string, Forecast>>({})
  const [search, setSearch] = useState('')
  const [finding, find] = useState(false)
  const [countries, setCountries] = useState(false)
  const [collapsed, collapse] = useState(false)
  const [expanded, expand] = useState(false)
  const [google, setGoogle] = useState(
    () => new URLSearchParams(location.search).get('view') === 'google',
  )
  const [region, setRegion] = useState(() =>
    !google && new URLSearchParams(location.search).get('country') === initial.code ? initial.code : '',
  )
  const visibleSpots = region ? spots.filter((s) => s.code === region) : spots
  const [reset, resetView] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    const refresh = () =>
      Promise.all(
        spots.map(async (spot) => {
          const result = await live(spot)
          if (active) setResults((old) => ({ ...old, [spot.id]: result }))
        }),
      )
    refresh()
    const timer = setInterval(refresh, 900000)
    const shortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === 'Escape') {
        input.current?.blur()
        find(false)
        expand(false)
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('keydown', shortcuts)
    }
  }, [])
  const forecast = results[selected.id]
  const conditions = forecast?.conditions ?? selected.conditions
  const normalize = (v: string) =>
    v
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036fʻ’']/g, '')
  const matches = spots.filter((s) =>
    normalize(
      [
        s.name,
        s.id,
        s.island,
        s.country,
        s.type,
        s.landmark.name,
        coasts[s.id].title,
        s.id === 'guiuan' ? 'Guian' : '',
      ].join(' '),
    ).includes(normalize(search.trim())),
  )
  const countryMatches = search.trim()
    ? destinations.filter(([s]) => normalize(s.country).startsWith(normalize(search.trim())))
    : []
  function remember(spot: Spot, maps: boolean, code = '') {
    history.replaceState(
      null,
      '',
      '?map=' + spot.id + (maps ? '&view=google' : code ? '&country=' + code : ''),
    )
  }
  function focusCountry(code: string) {
    const next = code && selected.code !== code ? spots.find((s) => s.code === code)! : selected
    setRegion(code)
    select(next)
    setGoogle(false)
    setCountries(false)
    expand(false)
    collapse(false)
    find(false)
    setSearch('')
    resetView((n) => n + 1)
    remember(next, false, code)
  }
  function choose(spot: Spot, fromList = false) {
    select(spot)
    setSearch('')
    find(false)
    expand(false)
    collapse(false)
    const code = google ? '' : spot.code === region || spot.code === 'PH' ? spot.code : ''
    setRegion(code)
    if (fromList) resetView((n) => n + 1)
    remember(spot, google, code)
  }
  function changeView(maps: boolean) {
    setRegion('')
    setGoogle(maps)
    remember(selected, maps)
    expand(false)
    resetView((n) => n + 1)
  }
  const countryChoice = (group: Spot[]) => {
    const s = group[0]
    return (
      <button
        key={s.code}
        className="spot-result"
        aria-label={s.country}
        onClick={() => focusCountry(s.code)}
      >
        <Flag code={s.code} />
        <span>
          <strong>{s.country}</strong>
          <small>
            {group.length} {group.length === 1 ? 'surf spot' : 'surf spots'}
          </small>
        </span>
        <ArrowRight />
      </button>
    )
  }
  const choice = (spot: Spot) => (
    <button className="spot-result" key={spot.id} onClick={() => choose(spot, true)}>
      <Flag code={spot.code} />
      <span>
        <strong>{spot.name}</strong>
        <small>{spot.island + ', ' + spot.country}</small>
      </span>
      {selected === spot && <Check />}
    </button>
  )
  return (
    <main className={'atlas' + (collapsed ? ' collapsed' : '') + (expanded ? ' expanded' : '')}>
      <div className="map-header">
        <div className="brand">
          <img src="/logo.svg" alt="" />
          <span>GeoSwell</span>
        </div>
        <div
          className="spot-search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) find(false)
          }}
        >
          <Search />
          <input
            ref={input}
            aria-label="Search surf spots"
            placeholder="Search surf spots"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              find(true)
            }}
            onFocus={() => find(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length) {
                if (countryMatches.length) focusCountry(countryMatches[0][0].code)
                else choose(matches[0], true)
                input.current?.blur()
              }
            }}
          />
          {search ? (
            <button
              aria-label="Clear search"
              onClick={() => {
                setSearch('')
                input.current?.focus()
              }}
            >
              <X />
            </button>
          ) : (
            <kbd>⌘ K</kbd>
          )}
          {finding && (
            <div className="map-results">
              {countryMatches.map(countryChoice)}
              {matches.map((s) => choice(s))}
              {!matches.length && <p>No matching spots</p>}
            </div>
          )}
        </div>
        <div className="map-modes">
          <button
            aria-label="Globe"
            title="Globe"
            aria-pressed={!google}
            onClick={() => changeView(false)}
          >
            <Earth />
            <span>Globe</span>
          </button>
          <button
            aria-label="Google Maps"
            title="Google Maps"
            aria-pressed={google}
            onClick={() => changeView(true)}
          >
            <MapIcon />
            <span>Google Maps</span>
          </button>
        </div>
        <button className="learn" aria-label="How to play" onClick={() => enter(selected, 'demo')}>
          <CirclePlay />
          <span>How to play</span>
        </button>
      </div>
      <SurfWorld
        region={region}
        focusCountry={focusCountry}
        google={google}
        selected={selected}
        results={results}
        reset={reset}
        choose={choose}
      />
      <button className="open-panel" onClick={() => collapse(false)}>
        <Compass />
        Discover
      </button>
      <div className="map-panel">
        <div className="discover">
          <div className="discover-tabs">
            <button aria-pressed={!countries} onClick={() => setCountries(false)}>
              <Compass />
              Discover
            </button>
            <button aria-pressed={countries} onClick={() => setCountries(true)}>
              <Globe />
              Countries
            </button>
            <button
              aria-label="Collapse panel"
              onClick={() => {
                collapse(true)
                expand(false)
              }}
            >
              <ChevronLeft />
            </button>
          </div>
          {countries ? (
            <div className="country-list">{destinations.map(countryChoice)}</div>
          ) : (
            <>
              <h2>
                {region ? selected.country : 'Surf spots'} <small>{visibleSpots.length}</small>
              </h2>
              <div className="spot-list">
                {visibleSpots.map((s) => (
                  <button
                    key={s.id}
                    className="spot-choice"
                    aria-pressed={selected === s}
                    onClick={() => choose(s, true)}
                  >
                    <div>
                      <img alt="" src={'/' + s.id + '.jpg'} />
                      {selected === s && (
                        <i>
                          <Check />
                        </i>
                      )}
                    </div>
                    <b>{s.name}</b>
                    <small>
                      <Flag code={s.code} />
                      {s.island}, {s.country}
                    </small>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="map-detail">
          <div className="spot-heading">
            <div>
              <h1>{selected.name}</h1>
              <span>
                <Flag code={selected.code} />
                {selected.island}, {selected.country}
              </span>
            </div>
            <button
              aria-label={expanded ? 'Hide surf spots' : 'Browse surf spots'}
              onClick={() => expand((v) => !v)}
            >
              Spots {expanded ? <ChevronDown /> : <ChevronUp />}
            </button>
          </div>
          <div className="break-type">
            {selected.type} break <i /> {selected.difficulty} <i />{' '}
            {selected.hand === 1 ? 'Left' : 'Right'}
          </div>
          <div className="forecast-grid">
            <div>
              <small>
                <Waves />
                {selected.difficulty === 'Extreme' ? 'Sim. face' : 'Wave face'}
              </small>
              <b>{conditions.height.toFixed(1)} m</b>
            </div>
            <div>
              <small>
                <Timer />
                Period
              </small>
              <b>{+conditions.period.toFixed(1)} s</b>
            </div>
            <div>
              <small>
                <Wind />
                Wind
              </small>
              <b>{Math.round(conditions.wind)} km/h</b>
            </div>
          </div>
          <div className="map-meta">
            <span>
              {forecast?.time
                ? 'Open-Meteo · ' + forecast.time.slice(11, 16) + ' ' + selected.localTime
                : forecast
                  ? 'Demo conditions'
                  : 'Loading forecast…'}
            </span>
            <a
              href={
                'https://www.google.com/maps/search/?api=1&query=' + selected.lat + ',' + selected.lon
              }
              target="_blank"
              rel="noreferrer"
            >
              Google Maps <ExternalLink />
            </a>
          </div>
          <button className="primary pill" onClick={() => enter(selected, 'home')}>
            Enter {selected.name}
            <ArrowRight />
          </button>
        </div>
      </div>
    </main>
  )
}
