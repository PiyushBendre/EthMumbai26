/**
 * Fileverse API — via Cloudflare Worker proxy
 * Worker: https://ethmum26.piyushbendre2004.workers.dev
 * Docs: GET / on the worker for full API reference.
 *
 * Auth: ?apiKey=<key> query param on all authenticated routes.
 * Create response shape: { message, data: { ddocId, title, syncStatus, ... } }
 * Get response shape:    { ddocId, title, content, link, syncStatus, ... }
 */

/** Use Next.js server-side proxy to avoid CORS issues in the browser */
function url(path = '') {
  const base = typeof window !== 'undefined' ? '' : (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3003')
  return `${base}/api/fileverse${path ? `?ddocId=${path.replace('/', '')}` : ''}`
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DDoc {
  id: string   // ddocId
  hash: string // same as id — used as on-chain reference
  url: string  // ddocs.new share link (available once synced)
}

export interface ApplicationDDoc {
  applicantAddress: string
  certType: string
  documents: { name: string; base64: string; type: string }[]
  submittedAt: string
  notes?: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Render a single uploaded file as metadata only (no base64 to keep payload small) */
function renderFileInline(doc: { name: string; base64: string; type: string }): string {
  const sizeKB = (doc.base64.length * 0.75 / 1024).toFixed(0)
  return `### ${doc.name}

- **Type:** \`${doc.type}\`
- **Size:** ~${sizeKB} KB
- **Status:** Submitted with application
`
}

/** Format application data as a Fileverse markdown document */
function applicationToMarkdown(data: ApplicationDDoc): string {
  const docSections = data.documents.length
    ? data.documents.map(renderFileInline).join('\n---\n\n')
    : '_No documents attached_'

  return `# Certificate Application — ${data.certType}

**Applicant:** \`${data.applicantAddress}\`
**Certificate Type:** ${data.certType}
**Submitted At:** ${data.submittedAt}

## Notes
${data.notes || '_None provided_'}

## Documents Uploaded (${data.documents.length} file${data.documents.length !== 1 ? 's' : ''})

${docSections}

---
_This document is end-to-end encrypted via Fileverse and stored on the Sarkar On-Chain platform._
`
}

/** Format issued certificate as a Fileverse markdown document with embedded JSON */
function certToMarkdown(params: {
  appId: string
  citizenAddress: string
  officerAddress: string
  certType: string
  certTypeLabel: string
  citizenName: string
  fatherName?: string
  details: Record<string, string>
  issuedAt: string
}): string {
  const detailLines = Object.entries(params.details)
    .map(([k, v]) => `- **${k}:** ${v}`)
    .join('\n')

  // Machine-readable data block — parsed by citizen page to regenerate certificate PNG
  const certData = {
    version: '1.0',
    certType: params.certType,
    certTypeLabel: params.certTypeLabel,
    citizenName: params.citizenName,
    fatherName: params.fatherName || '',
    citizenAddress: params.citizenAddress,
    officerAddress: params.officerAddress,
    appId: params.appId,
    issuedAt: params.issuedAt,
    details: params.details,
  }

  return `# Issued Certificate — ${params.certTypeLabel}

**Certificate Type:** ${params.certTypeLabel}
**Issued To:** \`${params.citizenAddress}\`
**Name:** ${params.citizenName}${params.fatherName ? `\n**Father / Guardian:** ${params.fatherName}` : ''}
**Issued By (Officer):** \`${params.officerAddress}\`
**Application ID:** \`${params.appId}\`
**Issued At:** ${params.issuedAt}
**Blockchain:** Sepolia Testnet
**Platform:** Sarkar On-Chain

## Details
${detailLines || '_None_'}

---
_This certificate is verifiable on-chain via the Sarkar On-Chain smart contract._

\`\`\`cert-data
${JSON.stringify(certData)}
\`\`\`
`
}

/** Parse the create/update API response into a normalised DDoc */
function parseDDoc(json: any): DDoc {
  // Create response: { data: { ddocId, linkKey, link, ... } }
  // Get response:    { ddocId, link, ... }
  const inner = json?.data ?? json
  const id = inner?.ddocId ?? inner?.id ?? ''
  const apiLink: string = inner?.link ?? ''
  const linkKey: string = inner?.linkKey ?? ''

  // '/document/create' is a placeholder returned during creation — not a real doc URL
  const isRealLink = apiLink && !apiLink.includes('/document/create')

  const url = isRealLink
    ? apiLink
    : linkKey
      ? `https://ddocs.new/d/${id}#key=${linkKey}`
      : `https://ddocs.new/${id}`

  // hash = full viewable URL so req.userDoc on-chain IS the clickable link
  return { id, hash: url, url }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * After creation, do a follow-up GET to resolve the real docs.fileverse.io URL
 * with the assigned slot number (e.g. /49#key=...).
 */
async function resolveRealUrl(ddoc: DDoc): Promise<DDoc> {
  if (!ddoc.id || ddoc.id.startsWith('fv_')) return ddoc // mock — skip
  try {
    const res = await fetch(url(`/${ddoc.id}`))
    if (!res.ok) return ddoc
    const data = await res.json()
    const realUrl: string = data?.link ?? data?.data?.link ?? ''
    if (realUrl.startsWith('https://docs.fileverse.io/')) {
      return { ...ddoc, hash: realUrl, url: realUrl }
    }
  } catch { /* ignore */ }
  return ddoc
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Create an encrypted ddoc for a certificate application.
 * Falls back to a mock ddoc if the API is unreachable.
 */
export async function createApplicationDDoc(
  data: ApplicationDDoc
): Promise<DDoc> {
  try {
    const res = await fetch(url(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `Application — ${data.certType} — ${data.applicantAddress.slice(0, 8)}`,
        content: applicationToMarkdown(data),
      }),
    })
    if (!res.ok) {
      console.warn('Fileverse create error:', res.status, await res.text().catch(() => ''))
      return await offlineDDoc({ appId: data.applicantAddress + data.certType, content: applicationToMarkdown(data) })
    }
    const ddoc = parseDDoc(await res.json())
    return await resolveRealUrl(ddoc)
  } catch (e) {
    console.warn('Fileverse unreachable, using offline hash:', e)
    return await offlineDDoc({ appId: data.applicantAddress + data.certType, content: applicationToMarkdown(data) })
  }
}

/**
 * Read a ddoc by ddocId (officer reviewing citizen documents).
 */
export async function readDDoc(ddocId: string): Promise<ApplicationDDoc | null> {
  try {
    const res = await fetch(url(`/${ddocId}`))
    if (!res.ok) {
      console.warn('Could not read ddoc:', ddocId, res.status)
      return null
    }
    const data = await res.json()
    // Content is markdown — we don't parse it back into structured data
    // but we return a minimal object so callers know it was fetched
    return {
      applicantAddress: '',
      certType: '',
      documents: [],
      submittedAt: data.createdAt ?? '',
      notes: data.content ?? '',
    }
  } catch (e) {
    console.warn('readDDoc failed:', e)
    return null
  }
}

/**
 * Create an issued certificate ddoc (called by officer on approval).
 */
export async function issueCertDDoc(params: {
  appId: string
  citizenAddress: string
  officerAddress: string
  certType: string
  certTypeLabel: string
  citizenName: string
  fatherName?: string
  details: Record<string, string>
}): Promise<DDoc> {
  const issuedAt = new Date().toISOString()
  try {
    const res = await fetch(url(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `Certificate — ${params.certTypeLabel} — ${params.citizenAddress.slice(0, 8)}`,
        content: certToMarkdown({ ...params, issuedAt }),
      }),
    })
    if (!res.ok) {
      console.warn('Fileverse cert error:', res.status, await res.text().catch(() => ''))
      return await offlineDDoc({ appId: params.appId, content: certToMarkdown({ ...params, issuedAt }) })
    }
    const ddoc = parseDDoc(await res.json())
    return await resolveRealUrl(ddoc)
  } catch (e) {
    console.warn('issueCertDDoc failed, using offline hash:', e)
    return await offlineDDoc({ appId: params.appId, content: certToMarkdown({ ...params, issuedAt }) })
  }
}

// ─── Offline fallback (Fileverse unreachable) ────────────────────────────────

/**
 * When Fileverse is unavailable, produce a deterministic content-addressed hash
 * from the certificate data so the on-chain reference is still meaningful.
 * Uses SHA-256 via SubtleCrypto (browser) or Node crypto (server).
 */
async function contentHash(data: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))
      return 'cert:' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
    }
  } catch {}
  // Fallback: simple deterministic hex from charCodes
  let h = 0
  for (let i = 0; i < data.length; i++) { h = (Math.imul(31, h) + data.charCodeAt(i)) | 0 }
  return 'cert:' + Math.abs(h).toString(16).padStart(8, '0') + Buffer.from(data.slice(0, 64)).toString('hex').slice(0, 48)
}

async function offlineDDoc(params: { appId: string; content: string }): Promise<DDoc> {
  const id = await contentHash(params.appId + params.content)
  return { id, hash: id, url: '' }
}
