/**
 * Server-side proxy for the Fileverse API.
 * Supports both http:// (local dev) and https:// (deployed) base URLs.
 */

const FILEVERSE_BASE = (
  process.env.NEXT_PUBLIC_FILEVERSE_BASE_URL ||
  'http://localhost:8001'
).replace(/\/$/, '')

const API_KEY = process.env.NEXT_PUBLIC_FILEVERSE_API_KEY || ''

export async function GET(req: Request) {
  const ddocId = new URL(req.url).searchParams.get('ddocId') || ''
  const path = `/api/ddocs${ddocId ? `/${ddocId}` : ''}`
  try {
    const res = await fetch(`${FILEVERSE_BASE}${path}?apiKey=${API_KEY}`)
    const text = await res.text()
    return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } })
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 502 })
  }
}

export async function POST(req: Request) {
  const body = await req.text()
  try {
    const res = await fetch(`${FILEVERSE_BASE}/api/ddocs?apiKey=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    const text = await res.text()
    return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } })
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { status: 502 })
  }
}
