/**
 * Server-side proxy for Fileverse API — avoids browser CORS and uses
 * Node.js https module directly to handle Cloudflare TLS correctly.
 */
import https from 'node:https'

const FILEVERSE_BASE = (
  process.env.NEXT_PUBLIC_FILEVERSE_BASE_URL ||
  'https://ethmum26.piyushbendre2004.workers.dev'
).replace(/\/$/, '')

const API_KEY = process.env.NEXT_PUBLIC_FILEVERSE_API_KEY || ''

/** Make an HTTPS request using Node's native module (handles Cloudflare TLS) */
function httpsRequest(
  method: string,
  path: string,
  body?: string
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(`${FILEVERSE_BASE}${path}?apiKey=${API_KEY}`)
    const options: https.RequestOptions = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Sarkar-On-Chain/1.0',
        ...(body ? { 'Content-Length': Buffer.byteLength(body).toString() } : {}),
      },
      timeout: 20000,
    }

    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => resolve({ status: res.statusCode ?? 500, text: data }))
    })

    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')) })
    req.on('error', reject)

    if (body) req.write(body)
    req.end()
  })
}

export async function GET(req: Request) {
  const ddocId = new URL(req.url).searchParams.get('ddocId') || ''
  const path = `/api/ddocs${ddocId ? `/${ddocId}` : ''}`
  try {
    const { status, text } = await httpsRequest('GET', path)
    return new Response(text, { status, headers: { 'Content-Type': 'application/json' } })
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 502 })
  }
}

export async function POST(req: Request) {
  const body = await req.text()
  try {
    const { status, text } = await httpsRequest('POST', '/api/ddocs', body)
    return new Response(text, { status, headers: { 'Content-Type': 'application/json' } })
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 502 })
  }
}
