import * as T from 'three'
import type { Water } from '../ocean/Water'

// A small plane reflection supplements the sky on level patches of water.
// During a ride only the moving rider and board are near the reflecting plane.
export class Reflection {
  private target = new T.WebGLRenderTarget(640, 360, { colorSpace: T.SRGBColorSpace })
  private camera = new T.PerspectiveCamera()
  private clip = new T.Plane(new T.Vector3(0, 1, 0), 0)
  private direction = new T.Vector3()
  private matrix = new T.Matrix4()
  private cached = false

  update(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    view: T.PerspectiveCamera,
    water: Water,
    terrain: T.Group,
    scenic: boolean,
  ) {
    const uniforms = water.uniforms
    const level = scenic ? 0 : Math.max(-0.32, uniforms.board.value.y - 0.07)
    view.updateMatrixWorld()
    const camera = this.camera
    camera.copy(view)
    camera.position.y = 2 * level - view.position.y
    view.getWorldDirection(this.direction)
    this.direction.y *= -1
    camera.up.set(0, -1, 0)
    camera.lookAt(this.direction.add(camera.position))
    camera.updateMatrixWorld()
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (scenic && this.cached && this.matrix.equals(uniforms.reflectedView.value)) return
    this.cached = scenic

    uniforms.reflection.value = this.target.texture
    uniforms.reflectedView.value.copy(this.matrix)
    uniforms.reflectedLevel.value = level
    this.clip.constant = -level
    const planes = renderer.clippingPlanes
    const clearAlpha = renderer.getClearAlpha()
    const shadows = renderer.shadowMap.autoUpdate
    water.visible = false
    terrain.visible = scenic
    renderer.clippingPlanes = [this.clip]
    renderer.shadowMap.autoUpdate = false
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(this.target)
    try {
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(null)
      renderer.setClearAlpha(clearAlpha)
      renderer.clippingPlanes = planes
      renderer.shadowMap.autoUpdate = shadows
      terrain.visible = water.visible = true
    }
  }

  dispose() {
    this.target.dispose()
  }
}
