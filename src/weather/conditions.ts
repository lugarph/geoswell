import { spot as cloud9, spotFor, type Spot, type Conditions } from '../locations/cloud9.ts'
import { clamp } from '../ocean/wave.ts'
import type { Start } from '../engine/Simulation.ts'
export type Mode = 'Live Surf' | 'Free Surf' | 'Daily'
export type Forecast = {
  time: string
  source: string
  marine: Record<string, number>
  weather: Record<string, number>
  rise: string
  set: string
  conditions: Conditions
}
export const fallback: Forecast = {
  time: '',
  source: 'Demo conditions',
  marine: {},
  weather: {},
  rise: '',
  set: '',
  conditions: cloud9.conditions,
}
export function heightRange(spot: Spot): [number, number] {
  switch (spot.id) {
    case 'bondi':
      return [1.7, 3.8]
    case 'esperance':
      return [2.4, 4.8]
    case 'longbeach':
      return [1.2, 2.4]
    case 'sabang':
      return [1.4, 2.8]
    case 'sanjuan':
      return [1.7, 3.6]
    case 'elnido':
      return [1.9, 3.9]
    case 'waikiki':
      return [1.1, 2.1]
    case 'teahupoo':
      return [3.6, 6]
    case 'pipeline':
      return [3, 5.5]
    case 'mavericks':
      return [8, 23.1]
    case 'nazare':
      return [12, 30]
    default:
      return [2.2, 5]
  }
}
export function localFace(m: Record<string, number>, w: Record<string, number>, spot: Spot = cloud9) {
  const direction = m.swell_wave_direction ?? m.wave_direction ?? spot.bearing
  const defaults = spot.conditions
  const swell = m.swell_wave_height ?? m.wave_height
  const period = m.swell_wave_period || m.wave_period || 10
  const exposure = 0.48 + 0.52 * Math.max(0, Math.cos(((direction - spot.bearing) * Math.PI) / 180))
  const energy =
    (0.72 * swell + 0.28 * m.wave_height) * spot.exposure * exposure * Math.sqrt(period / 8)
  const tide = m.sea_level_height_msl ?? 0
  // Stage big-wave events at Praia do Norte and Mavericks. Retain the raw
  // offshore data separately for the forecast panel.
  const face =
    spot.id === 'nazare'
      ? 9 + energy * 1.45
      : spot.id === 'mavericks'
        ? 6 + energy * 1.32
        : 0.95 + energy * 1.24
  return {
    ...defaults,
    height: clamp(face - tide * 0.13, ...heightRange(spot)),
    period: clamp(period, 6, 18),
    direction,
    wind: w.wind_speed_10m ?? defaults.wind,
    windFrom: w.wind_direction_10m ?? defaults.windFrom,
    tide,
  }
}
export async function live(spot: Spot): Promise<Forecast> {
  const key = spot.id + '-forecast-3'
  try {
    const cache = JSON.parse(localStorage.getItem(key) || 'null')
    if (cache && Date.now() - cache.at < 900000) return cache.value
  } catch {}
  const base =
    '?latitude=' +
    spot.lat +
    '&longitude=' +
    spot.lon +
    '&timezone=' +
    encodeURIComponent(spot.timezone) +
    '&forecast_days=1&current='
  const json = async (url: string) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) })
    if (!r.ok) throw Error(r.statusText)
    return r.json()
  }
  try {
    const [m, w] = await Promise.all([
      json(
        'https://marine-api.open-meteo.com/v1/marine' +
          base +
          'wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,swell_wave_direction,secondary_swell_wave_height,secondary_swell_wave_direction,secondary_swell_wave_period,wind_wave_height,wind_wave_direction,wind_wave_period,sea_level_height_msl',
      ),
      json(
        'https://api.open-meteo.com/v1/forecast' +
          base +
          'wind_speed_10m,wind_direction_10m,weather_code&daily=sunrise,sunset',
      ).catch(() => null),
    ])
    if (!Number.isFinite(m.current.wave_height)) return { ...fallback, conditions: spot.conditions }
    const value = {
      time: m.current.time,
      source: 'Open-Meteo',
      marine: m.current,
      weather: w?.current ?? {},
      rise: w?.daily.sunrise[0] ?? '',
      set: w?.daily.sunset[0] ?? '',
      conditions: localFace(m.current, w?.current ?? {}, spot),
    }
    // Without the wind the forecast is only half there, so ask again next time.
    try {
      if (w) localStorage.setItem(key, JSON.stringify({ at: Date.now(), value }))
    } catch {}
    return value
  } catch {
    return { ...fallback, conditions: spot.conditions }
  }
}
const refresh = 900000
// Keep a spot's forecast up to date. A slow or failed reply is tried again,
// at first after a few seconds, and never replaces a better one.
export function follow(spot: Spot, update: (forecast: Forecast) => void) {
  let timer: ReturnType<typeof setTimeout>,
    stopped = false,
    wait = 4000,
    best = -1
  const load = async () => {
    const next = await live(spot)
    if (stopped) return
    const parts = (next.time ? 1 : 0) + (next.rise ? 1 : 0)
    if (parts > best || parts === 2) {
      best = parts
      update(next)
    }
    timer = setTimeout(load, parts === 2 ? refresh : wait)
    wait = parts === 2 ? 4000 : Math.min(wait * 3, refresh)
  }
  load()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
export function daily(day = Math.floor(Date.now() / 86400000), spot: Spot = cloud9) {
  return {
    ...spot.conditions,
    seed: day,
    height: clamp(spot.conditions.height + Math.sin(day) * 0.55, ...heightRange(spot)),
    period: Math.min(18, spot.conditions.period - 2 + (day % 5)),
    wind: 7 + (day % 10),
    difficulty: Math.max(spot.conditions.difficulty, spot.difficulty === 'Beginner' ? 0.6 : 1.4),
  }
}
export const bounds: Record<keyof Conditions, [number, number]> = {
  height: [2.2, 5],
  period: [6, 18],
  direction: [0, 360],
  wind: [0, 100],
  windFrom: [0, 360],
  tide: [-3, 3],
  hour: [8, 18.8],
  difficulty: [0.5, 2],
  seed: [0, 1e7],
}
export function share(mode: Mode, c: Conditions, start: Start, spot: Spot = cloud9) {
  return (
    location.origin +
    location.pathname +
    '?' +
    new URLSearchParams({
      spot: spot.id,
      mode,
      ...Object.fromEntries(Object.entries({ ...c, ...start }).map(([k, v]) => [k, String(v)])),
    })
  )
}
export function parse(query: string) {
  const p = new URLSearchParams(query)
  const mode =
    (['Live Surf', 'Free Surf', 'Daily'] as Mode[]).find((x) => x === p.get('mode')) ?? 'Live Surf'
  const read = (key: string, def: number, min: number, max: number) =>
    p.has(key) && Number.isFinite(Number(p.get(key))) ? clamp(Number(p.get(key)), min, max) : def
  const spot = spotFor(p.get('spot'))
  const c = { ...spot.conditions }
  for (const k of Object.keys(bounds) as (keyof Conditions)[])
    c[k] = read(k, c[k], ...(k === 'height' ? heightRange(spot) : bounds[k]))
  const l = spot.limits
  return {
    mode,
    shared: p.get('spot') === spot.id && p.has('seed'),
    conditions: mode === 'Daily' ? daily(p.has('seed') ? Math.floor(c.seed) : undefined, spot) : c,
    start:
      mode === 'Daily'
        ? spot.start
        : { x: read('x', spot.start.x, l.xmin, l.xmax), z: read('z', spot.start.z, l.zmin, l.zmax) },
  }
}
