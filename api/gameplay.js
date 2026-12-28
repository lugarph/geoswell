import { put } from '@vercel/blob'
import { z } from 'zod'

const seconds = z.number().min(0).max(86400)
const attempt = z
  .strictObject({
    index: z.int().positive(),
    spot: z.enum([
      'cloud9',
      'seminyak',
      'uluwatu',
      'waikiki',
      'pipeline',
      'teahupoo',
      'nazare',
      'mavericks',
      'guiuan',
      'sanjuan',
      'sabang',
      'elnido',
      'longbeach',
      'bondi',
      'esperance',
      'unstad',
    ]),
    mode: z.enum(['Live Surf', 'Free Surf', 'Daily', 'Lesson']),
    retry: z.boolean(),
    phase: z.enum(['paddle', 'ride', 'wipeout', 'complete']),
    seconds,
    rideSeconds: seconds,
  })
  .refine((a) => a.rideSeconds <= a.seconds && (a.phase !== 'paddle' || !a.rideSeconds))
const batch = z.strictObject({
  session: z.uuidv4(),
  returning: z.boolean().nullable(),
  attempts: z.array(attempt).min(1).max(24),
})

export async function collect(request, write) {
  const reply = (status) => new Response(null, { status })
  if (request.method !== 'POST') return reply(405)
  const headers = request.headers
  if (
    headers.get('origin') !== 'https://geoswell.vercel.app' ||
    (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin')
  )
    return reply(403)
  if (headers.get('content-type') !== 'application/json') return reply(415)
  if (Number(headers.get('content-length')) > 8192) return reply(413)
  const body = await request.text()
  if (body.length > 8192) return reply(413)
  let data
  try {
    data = batch.parse(JSON.parse(body))
  } catch {
    return reply(400)
  }
  const date = new Date().toISOString().slice(0, 10)
  await write('gameplay/v1/' + date + '/' + crypto.randomUUID() + '.json', JSON.stringify(data), {
    access: 'private',
    contentType: 'application/json',
    ttlDays: 30,
  })
  return reply(204)
}

export default {
  fetch(request) {
    return collect(request, put)
  },
}
