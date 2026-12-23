// Capture the same coastal viewpoints that are available in Explore.
import { spots } from '../src/locations/cloud9.ts'
if (process.argv.length === 2) process.argv.push(...spots.map((s) => s.id))
process.env.COVERS = '1'
await import('./coasts.mjs')
