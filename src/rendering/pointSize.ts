import * as T from 'three'

const size = new T.Vector2()
// gl_PointSize counts physical pixels. Measure the surface being drawn, so
// particles cover the same part of the view at every quality and pixel ratio.
export function trackPixels(points: T.Points, pixels: T.IUniform<number>) {
  points.onBeforeRender = (renderer) => {
    pixels.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y
  }
}
