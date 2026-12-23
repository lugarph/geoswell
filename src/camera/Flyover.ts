import { Vector3 } from 'three'
import type { Spot } from '../locations/cloud9'
import { smooth } from '../ocean/wave'
import type { Rig } from './Rig'

const cut = 5.2
export const flightDuration = cut + 3.2

// The landmark and lineup can be hundreds of metres apart, with cliffs between
// them. Cut under a short dip to black instead of flying through the terrain.
export function transitionOpacity(t: number) {
  return 1 - smooth(0.045, 0.32, Math.abs(t - cut))
}

export function approach(time: number) {
  return time < cut ? 0 : ((flightDuration - time) / (flightDuration - cut)) ** 2
}

export function flyover(r: Rig, spot: Spot, time: number, pos: Vector3, aim: Vector3, fov: number) {
  if (time < cut) {
    r.lookout(spot)
    const u = time / cut
    const descent = (1 - u) ** 2
    const direction = r.yaw < 0 ? -1 : 1
    const yaw = r.yaw - direction * (0.71 - u * 0.83)
    const tilt = r.tilt + (0.82 - r.tilt) * descent
    const radius = r.radius * (1.08 - u * 0.18) + Math.min(r.radius * 2.7, 185) * descent
    const range = radius * Math.cos(tilt)
    pos.set(-Math.sin(yaw) * range, radius * Math.sin(tilt), -Math.cos(yaw) * range).add(r.focus)
    pos.y = Math.max(pos.y, 5.6)
    r.move(0, pos, r.focus, 59 - 5 * u)
    r.cam.rotateZ(direction * 0.025 * Math.sin(u * Math.PI))
    return
  }
  // Finish exactly on the live home framing, including its moving wave and board.
  r.scenic = false
  const pull = approach(time)
  const distance = Math.max(14, pos.distanceTo(aim))
  pos.x += spot.hand * distance * 0.26 * pull
  pos.y += distance * 0.87 * pull
  pos.z += distance * 1.24 * pull
  r.move(0, pos, aim, fov + 6 * pull)
}
