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

// Max base64 size to embed inline (~750 KB decoded = ~1 MB base64)
const MAX_EMBED_B64 = 1_000_000

/** Render a single uploaded file inline in markdown */
function renderFileInline(doc: { name: string; base64: string; type: string }): string {
  const sizeKB = (doc.base64.length * 0.75 / 1024).toFixed(0)
  const isImage = doc.type.startsWith('image/')
  const isPdf = doc.type === 'application/pdf'
  const tooBig = doc.base64.length > MAX_EMBED_B64

  if (isImage) {
    if (tooBig) {
      return `### 🖼 ${doc.name} (${sizeKB} KB)

> File too large to embed inline. Stored in application record.
`
    }
    return `### 🖼 ${doc.name} (${sizeKB} KB)

![${doc.name}](data:${doc.type};base64,${doc.base64})
`
  }

  if (isPdf) {
    return `### 📄 ${doc.name} (${sizeKB} KB)

> PDF document — open the link below to download and view:

[⬇ Download ${doc.name}](data:${doc.type};base64,${doc.base64})
`
  }

  // Generic binary/text file
  return `### 📎 ${doc.name} (${sizeKB} KB · \`${doc.type}\`)

[⬇ Download ${doc.name}](data:${doc.type};base64,${doc.base64})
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
_This document is end-to-end encrypted via Fileverse and stored on the CertChain platform._
`
}

/** Format issued certificate as a Fileverse markdown document */
function certToMarkdown(params: {
  appId: string
  citizenAddress: string
  officerAddress: string
  certType: string
  certTypeLabel: string
  details: Record<string, string>
  issuedAt: string
}): string {
  const detailLines = Object.entries(params.details)
    .map(([k, v]) => `- **${k}:** ${v}`)
    .join('\n')

  return `# Issued Certificate — ${params.certTypeLabel}

**Certificate Type:** ${params.certTypeLabel}
**Issued To:** \`${params.citizenAddress}\`
**Issued By (Officer):** \`${params.officerAddress}\`
**Application ID:** \`${params.appId}\`
**Issued At:** ${params.issuedAt}
**Blockchain:** Sepolia Testnet
**Platform:** CertChain

## Details
${detailLines || '_None_'}

---
_This certificate is verifiable on-chain via the CertChain smart contract._
`
}

/** Parse the create/update API response into a normalised DDoc */
function parseDDoc(json: any): DDoc {
  // Create response: { data: { ddocId, linkKey, link, ... } }
  // Get response:    { ddocId, link, ... }
  const inner = json?.data ?? json
  const id = inner?.ddocId ?? inner?.id ?? ''

  // After blockchain sync, the API returns the full docs.fileverse.io URL with #key=
  const syncedLink: string = inner?.link ?? ''
  const isSyncedLink = syncedLink.includes('docs.fileverse.io')

  // linkKey is returned immediately on creation — use it to build a ddocs.new viewer URL
  // so the document is viewable without waiting for blockchain sync (~2 min)
  const linkKey: string = inner?.linkKey ?? ''
  const immediateLink = id && linkKey ? `https://ddocs.new/d/${id}#key=${linkKey}` : ''

  const url = isSyncedLink ? syncedLink : (immediateLink || '')
  return { id, hash: id, url }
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
      return mockDDoc(data.applicantAddress + data.certType)
    }
    return parseDDoc(await res.json())
  } catch (e) {
    console.warn('Fileverse unreachable, using mock:', e)
    return mockDDoc(data.applicantAddress + data.certType)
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
      return mockDDoc(params.appId + 'issued')
    }
    return parseDDoc(await res.json())
  } catch (e) {
    console.warn('issueCertDDoc failed, using mock:', e)
    return mockDDoc(params.appId + 'issued')
  }
}

// ─── Mock (fallback when API not reachable) ───────────────────────────────────

function mockDDoc(seed: string): DDoc {
  const id = 'fv_' + Buffer.from(seed).toString('hex').slice(0, 32)
  return { id, hash: id, url: `https://ddocs.new/${id}` }
}
