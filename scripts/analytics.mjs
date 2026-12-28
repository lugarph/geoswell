import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { list, get } from '@vercel/blob'
import { summarize } from './gameplay-report.mjs'

const days = Number(process.argv[2] ?? 7)
if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Choose 1 to 30 days.')
function productionToken() {
  const dir = mkdtempSync(join(tmpdir(), 'geoswell-'))
  try {
    const path = join(dir, 'production.env')
    execFileSync('vercel', [
      'env',
      'pull',
      path,
      '--scope',
      'andyu',
      '-p',
      'geoswell-demo',
      '-e',
      'production',
      '--yes',
    ])
    const token = parseEnv(readFileSync(path, 'utf8')).BLOB_READ_WRITE_TOKEN
    if (!token) throw new Error('No GeoSwell gameplay store configured.')
    return token
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const token = process.env.BLOB_READ_WRITE_TOKEN || productionToken()
const since = new Date(Date.now() - days * 86400000)
const batches = []
let cursor
do {
  const page = await list({ prefix: 'gameplay/v1/', cursor, token })
  cursor = page.cursor
  const files = page.blobs.filter((b) => b.uploadedAt >= since)
  for (let i = 0; i < files.length; i += 8) {
    const chunk = await Promise.all(
      files.slice(i, i + 8).map(async (file) => {
        const result = await get(file.url, { access: 'private', token })
        if (!result?.stream) throw new Error('Could not read a gameplay batch.')
        return new Response(result.stream).json()
      }),
    )
    batches.push(...chunk)
  }
} while (cursor)
console.log(JSON.stringify({ since, batches: batches.length, ...summarize(batches) }, null, 2))
