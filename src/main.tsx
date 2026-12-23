import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './ui/style.css'
import './ui/how-to-play.css'
import { spotFor, type Spot } from './locations/cloud9'
import { SpotMap } from './ui/SpotMap'

const GameApp = lazy(async () => ({ default: (await import('./ui/App')).App }))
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
  return map ? (
    <SpotMap initial={spot} enter={navigate} />
  ) : (
    <Suspense fallback={<div className="loading-spot">Loading {spot.name}…</div>}>
      <GameApp key={spot.id} spot={spot} onMap={() => navigate(spot, 'map')} />
    </Suspense>
  )
}
createRoot(document.querySelector('#root')!).render(<GeoSwell />)
