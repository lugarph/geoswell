import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './ui/style.css'
import './ui/how-to-play.css'
import { spotFor, type Spot } from './locations/cloud9'
import { SpotMap } from './ui/SpotMap'

const GameApp = lazy(async () => ({ default: (await import('./ui/App')).App }))
// Count real visits only, not local runs or automated tests.
const counted = import.meta.env.PROD && location.hostname !== 'localhost' && !navigator.webdriver
function route() {
  const params = new URLSearchParams(location.search)
  const map = !params.has('spot') && params.get('tutorial') !== '1'
  return { map, spot: spotFor(params.get(map ? 'map' : 'spot')) }
}
function GeoSwell() {
  const [{ map, spot }, setRoute] = useState(route)
  useEffect(() => {
    const back = () => setRoute(route())
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    document.title = map ? 'GeoSwell — Surf map' : 'GeoSwell — ' + spot.name + ', ' + spot.island
  }, [map, spot])
  function navigate(destination: Spot, mode: 'map' | 'home' | 'demo') {
    const query =
      mode === 'map'
        ? '?map=' + destination.id
        : '?spot=' + destination.id + (mode === 'demo' ? '&tutorial=1' : '')
    const country =
      mode === 'map' ? history.state?.country : new URLSearchParams(location.search).get('country')
    history.pushState(
      { country },
      '',
      query + (mode === 'map' && country === destination.code ? '&country=' + country : ''),
    )
    setRoute(route())
  }
  // Breaks differ only by query, so report each one as its own page.
  const lesson = new URLSearchParams(location.search).get('tutorial') === '1'
  const page = map ? '/' : lesson ? '/lesson' : '/surf/' + spot.id
  const screen = map ? (
    <SpotMap initial={spot} enter={navigate} />
  ) : (
    <Suspense fallback={<div className="loading-spot">Loading {spot.name}…</div>}>
      <GameApp key={spot.id} spot={spot} onMap={() => navigate(spot, 'map')} />
    </Suspense>
  )
  return (
    <>
      {screen}
      {counted && <Analytics route={page} path={page} />}
    </>
  )
}
createRoot(document.querySelector('#root')!).render(<GeoSwell />)
