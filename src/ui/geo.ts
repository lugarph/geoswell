import { spots } from '../locations/cloud9.ts'
export type Point = { lat: number; lon: number }
export type Size = { width: number; height: number }
export type View = Point & { zoom: number }
export const rad = Math.PI / 180
const mercator = (lat: number) => Math.asinh(Math.tan(lat * rad)) / (2 * Math.PI)
const latitudes = spots.map((s) => mercator(s.lat))
const longitudes = spots.map((s) => s.lon)
const north = Math.max(...latitudes),
  south = Math.min(...latitudes)
const west = Math.min(...longitudes),
  east = Math.max(...longitudes)
// Tilt north over the Pacific so both Portugal and Tahiti clear the limb.
export const startView: View = { lat: 50.5, lon: 148, zoom: 1 }
export const mapCenter = {
  lat: Math.atan(Math.sinh(Math.PI * (north + south))) / rad,
  lon: (west + east) / 2,
}
export const radius = ({ width, height }: Size, zoom: number) => Math.min(width, height) * 0.435 * zoom

// Fit the lineup bounds within the controls, including on short phones.
export function countryView(code: string, size: Size): View {
  const local = spots.filter((s) => s.code === code)
  if (!local.length || !size.width || !size.height) return startView
  const lat = local.map((s) => s.lat),
    lon = local.map((s) => s.lon)
  const north = Math.max(...lat),
    south = Math.min(...lat),
    west = Math.min(...lon),
    east = Math.max(...lon)
  const middle = (north + south) / 2
  const pad = size.width < 480 ? 64 : 188
  const scale = Math.min(
    (size.width - pad) / (Math.max(1, east - west) * rad * Math.cos(middle * rad)),
    (size.height - 158) / (Math.max(1, north - south) * rad),
  )
  return {
    lat: middle,
    lon: (west + east) / 2,
    zoom: Math.max(1.4, Math.min(16, scale / radius(size, 1))),
  }
}
export const philippines = spots.filter((s) => s.code === 'PH')
export const countryPin = { ...philippines[0], lat: 13, lon: 122.5 }
export const overview = [countryPin, ...spots.filter((s) => s.code !== 'PH')]

// Orthographic projection with the same centre and scale as the globe shader.
export function globePoint(point: Point, view: View, size: Size) {
  const a = point.lat * rad,
    b = (point.lon - view.lon) * rad,
    c = view.lat * rad
  const z = Math.cos(a) * Math.cos(b)
  const scale = radius(size, view.zoom)
  return {
    x: size.width / 2 + scale * Math.cos(a) * Math.sin(b),
    y: size.height / 2 - scale * (Math.sin(a) * Math.cos(c) - z * Math.sin(c)),
    visible: z * Math.cos(c) + Math.sin(a) * Math.sin(c) > 0.02,
  }
}

// Fit both ends of the regional view, including space for the map controls.
export const mapScale = ({ width }: Size) => Math.min(1, width / 535)
export function mapZoom({ width, height }: Size) {
  const scale = Math.min(
    (Math.max(100, width - 100) * 360) / (east - west),
    Math.max(60, height - 152) / (north - south),
  )
  return Math.max(1, Math.min(15, Math.floor(Math.log2(scale / 256))))
}
export function mapPoint(point: Point, size: Size) {
  const scale = 256 * 2 ** mapZoom(size) * mapScale(size)
  return {
    x: size.width / 2 + ((point.lon - mapCenter.lon) / 360) * scale,
    y: size.height / 2 + (mercator(mapCenter.lat) - mercator(point.lat)) * scale,
    visible: true,
  }
}

// Projected anchors stay geographic. Pack nearby touch targets vertically on
// each half of the screen, leaving the globe controls and map credits clear.
export function layoutPins<T extends { x: number; y: number; visible: boolean }>(
  points: T[],
  size: Size,
  google: boolean,
  focused = false,
) {
  const { width: w, height: h } = size
  const visible = points.filter((p) => p.visible && p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h)
  const margin = w < 345 ? 123 : w < 725 ? 149 : 210
  const minY = google ? 63 : focused || w >= 725 ? 72 : 24
  const maxY = h - (google ? 53 : 58)
  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
  // Portugal and Norway share the west column on the flat world map.
  const split = w / 2 + (google ? 0.05 * 256 * 2 ** mapZoom(size) * mapScale(size) : 0)
  return [false, true].flatMap((right) => {
    const group = visible.filter((p) => (right ? p.x >= split : p.x < split)).sort((a, b) => a.y - b.y)
    const gap = Math.min(w < 725 ? 42 : 48, (maxY - minY) / Math.max(group.length - 1, 1))
    const rows = group.map((p) => p.y)
    // Merge overlapping runs about their mean rather than displacing the
    // last item down the screen every time a pair comes into view.
    for (let i = 0; i < rows.length; i++) {
      let start = i
      while (start > 0 && rows[start - 1] + gap > rows[start] + 0.01) {
        start--
        let sum = 0
        for (let k = start; k <= i; k++) sum += group[k].y
        const middle = sum / (i - start + 1)
        for (let k = start; k <= i; k++) rows[k] = middle + (k - (i + start) / 2) * gap
      }
    }
    return group.map((p, i) => {
      const y = clamp(rows[i], minY + i * gap, maxY - (group.length - i - 1) * gap)
      const edge = right ? w - p.x : p.x
      const inset = right && !google && w >= 480 && y > h - 202 ? 85 : 22
      const outward =
        edge >= margin + inset - 15 || (!right && !google && w >= 900 && edge >= margin - 20)
      const span = Math.min(60, Math.abs(y - p.y) * 0.5)
      const clearance = outward ? margin + inset - 16 : inset
      const compact = !focused && group.length >= 6 && w < 725
      const labelFitsOutside = edge >= margin + inset
      const distance = focused
        ? clamp(edge, inset, w / 2 - (w < 365 ? 106 : 20))
        : compact
          ? google && right && y > h - 76 && w >= 400
            ? 74
            : 22 + (gap < 27 && i % 2 ? 18 : 0)
          : outward
            ? clamp(edge - span, clearance, w / 2 - 20)
            : clamp(edge - span, inset, w / 2 - margin)
      return {
        ...p,
        ax: p.x,
        ay: p.y,
        x: right ? w - distance : distance,
        y,
        flip: focused ? right !== labelFitsOutside : compact ? right : right !== outward,
      }
    })
  })
}
