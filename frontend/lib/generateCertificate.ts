// lib/generateCertificate.ts
// Canvas-based government certificate generator — browser only

export interface CertificateData {
  certType: string
  certTypeLabel: string
  citizenName: string
  fatherName?: string
  citizenAddress: string
  officerAddress: string
  appId: string
  issuedAt: string // ISO string
  details: Record<string, string>
}

const NAVY    = '#1B3A6B'
const GOLD    = '#B8962E'
const GOLD_LT = '#D4AE50'
const INK     = '#1A1A2E'
const MUTED   = '#5A5550'
const CREAM   = '#FDFAF4'
const RED_STAMP = '#8B1C1C'

// ── Entry point ───────────────────────────────────────────────────────────────
export function generateCertificatePNG(data: CertificateData): string {
  const W = 794
  const H = 1123
  const DPR = 2 // retina quality

  const canvas = document.createElement('canvas')
  canvas.width  = W * DPR
  canvas.height = H * DPR

  const ctx = canvas.getContext('2d')!
  ctx.scale(DPR, DPR)

  drawBackground(ctx, W, H)
  drawBorders(ctx, W, H)
  drawWatermark(ctx, W, H)
  drawCornerOrnaments(ctx, W, H)
  const headerBottom = drawHeader(ctx, W, data)
  const bodyBottom   = drawBody(ctx, W, headerBottom, data)
  drawSignatureSection(ctx, W, bodyBottom, data)
  drawFooter(ctx, W, H, data)

  return canvas.toDataURL('image/png')
}

// ── PDF Download ───────────────────────────────────────────────────────────────
/**
 * Generates the certificate PNG and opens a print-to-PDF dialog in a new window.
 * Falls back to PNG download if popups are blocked.
 */
export function downloadCertificateAsPdf(data: CertificateData, filename: string) {
  const png = generateCertificatePNG(data)
  const win = window.open('', '_blank')
  if (!win) {
    // Popup blocked — fall back to PNG download
    const a = document.createElement('a')
    a.href = png
    a.download = filename.replace(/\.pdf$/i, '.png')
    a.click()
    return
  }
  win.document.write(`<!DOCTYPE html><html><head>
    <title>${filename}</title>
    <style>
      *{margin:0;padding:0;box-sizing:border-box;}
      body{background:#fff;}
      img{width:210mm;max-width:100%;display:block;margin:0 auto;}
      @media print{@page{margin:0;size:A4 portrait;} body{margin:0;}}
    </style>
  </head><body>
    <img src="${png}">
    <script>window.addEventListener('load',function(){setTimeout(function(){window.print();},200);});<\/script>
  </body></html>`)
  win.document.close()
}

// ── Background ────────────────────────────────────────────────────────────────
function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = CREAM
  ctx.fillRect(0, 0, W, H)

  // Subtle aged paper texture via very faint lines
  ctx.strokeStyle = 'rgba(180,160,120,0.06)'
  ctx.lineWidth = 0.5
  for (let y = 0; y < H; y += 6) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
  }
}

// ── Borders ───────────────────────────────────────────────────────────────────
function drawBorders(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // Outer thick navy border
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 5
  ctx.strokeRect(12, 12, W - 24, H - 24)

  // Gold middle border
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 1.5
  ctx.strokeRect(20, 20, W - 40, H - 40)

  // Navy thin inner border
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.8
  ctx.strokeRect(26, 26, W - 52, H - 52)
}

// ── Watermark ─────────────────────────────────────────────────────────────────
function drawWatermark(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.rotate(-Math.PI / 6)
  ctx.font = 'bold 68px Georgia, serif'
  ctx.fillStyle = 'rgba(27, 58, 107, 0.035)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SARKAR ON-CHAIN', 0, 0)
  ctx.restore()
}

// ── Corner Ornaments ──────────────────────────────────────────────────────────
function drawCornerOrnaments(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const pts = [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]] as [number, number][]
  for (const [cx, cy] of pts) {
    // Diamond
    ctx.beginPath()
    ctx.moveTo(cx, cy - 9)
    ctx.lineTo(cx + 9, cy)
    ctx.lineTo(cx, cy + 9)
    ctx.lineTo(cx - 9, cy)
    ctx.closePath()
    ctx.fillStyle = GOLD
    ctx.fill()
    ctx.strokeStyle = NAVY
    ctx.lineWidth = 0.8
    ctx.stroke()
    // Small center dot
    ctx.beginPath()
    ctx.arc(cx, cy, 2, 0, Math.PI * 2)
    ctx.fillStyle = NAVY
    ctx.fill()
  }
}

// ── Government Seal ───────────────────────────────────────────────────────────
function drawSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  // Background circle fill
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(27, 58, 107, 0.04)'
  ctx.fill()

  // Outer ring
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 2
  ctx.stroke()

  // Inner ring
  ctx.beginPath()
  ctx.arc(cx, cy, r - 8, 0, Math.PI * 2)
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.8
  ctx.stroke()

  // 24 spokes (Ashoka Chakra inspired)
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 - Math.PI / 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * (r - 22), cy + Math.sin(angle) * (r - 22))
    ctx.lineTo(cx + Math.cos(angle) * (r - 10), cy + Math.sin(angle) * (r - 10))
    ctx.strokeStyle = NAVY
    ctx.lineWidth = 0.9
    ctx.stroke()
  }

  // Hub circle
  ctx.beginPath()
  ctx.arc(cx, cy, 6, 0, Math.PI * 2)
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 3, 0, Math.PI * 2)
  ctx.fillStyle = NAVY
  ctx.fill()

  // Arc text around seal
  drawArcText(ctx, 'SARKAR ON-CHAIN', cx, cy, r - 3, -Math.PI * 0.82, Math.PI * 0.82, NAVY, '6px Arial', false)
  drawArcText(ctx, 'INDIA', cx, cy, r - 3, Math.PI * 0.25, Math.PI * 0.75, NAVY, 'bold 6.5px Arial', true)
}

// ── Arc Text ──────────────────────────────────────────────────────────────────
function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string, cx: number, cy: number, r: number,
  startAngle: number, endAngle: number,
  color: string, font: string, flip: boolean
) {
  ctx.save()
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const totalAngle = endAngle - startAngle
  const chars = text.split('')
  const step = totalAngle / (chars.length - 1 || 1)

  chars.forEach((ch, i) => {
    const angle = startAngle + i * step
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle + (flip ? Math.PI : 0))
    ctx.translate(0, flip ? r : -r)
    ctx.fillText(ch, 0, 0)
    ctx.restore()
  })

  ctx.restore()
}

// ── Header (returns bottom Y) ─────────────────────────────────────────────────
function drawHeader(ctx: CanvasRenderingContext2D, W: number, data: CertificateData): number {
  const SEAL_CX = 85
  const SEAL_CY = 95
  const SEAL_R  = 46
  drawSeal(ctx, SEAL_CX, SEAL_CY, SEAL_R)

  // Top label
  ctx.textAlign = 'center'
  ctx.font = 'bold 8px "Courier New", monospace'
  ctx.fillStyle = GOLD
  ctx.fillText('★   SARKAR ON-CHAIN   ★', W / 2, 50)

  // Main header
  ctx.font = 'bold 17px Georgia, "Times New Roman", serif'
  ctx.fillStyle = NAVY
  ctx.fillText('GOVERNMENT OF INDIA', W / 2, 72)

  // Sub header
  ctx.font = '9.5px Arial, sans-serif'
  ctx.fillStyle = MUTED
  ctx.fillText('Department of Citizen Services — Blockchain Division', W / 2, 90)

  // Cert Number block (top right)
  const certNo = `CERT/${new Date(data.issuedAt).getFullYear()}/${data.appId.padStart(5, '0')}`
  ctx.textAlign = 'right'
  ctx.font = '8px "Courier New", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText('Certificate No.', W - 38, 58)
  ctx.font = 'bold 10.5px "Courier New", monospace'
  ctx.fillStyle = NAVY
  ctx.fillText(certNo, W - 38, 72)
  ctx.font = '8px "Courier New", monospace'
  ctx.fillStyle = MUTED
  const dt = new Date(data.issuedAt)
  ctx.fillText(dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase(), W - 38, 86)

  ctx.textAlign = 'center'

  // Double divider
  const Y = 115
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(34, Y); ctx.lineTo(W - 34, Y); ctx.stroke()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.6
  ctx.beginPath(); ctx.moveTo(34, Y + 4); ctx.lineTo(W - 34, Y + 4); ctx.stroke()

  // Certificate type title
  ctx.font = `bold 26px Georgia, "Times New Roman", serif`
  ctx.fillStyle = NAVY
  ctx.fillText(data.certTypeLabel.toUpperCase(), W / 2, 148)

  // Dot underline under title
  const dotY = 157
  ctx.fillStyle = GOLD
  for (let x = W / 2 - 110; x < W / 2 + 112; x += 8) {
    ctx.beginPath()
    ctx.arc(x, dotY, 1.2, 0, Math.PI * 2)
    ctx.fill()
  }

  return 172
}

// ── Body (returns bottom Y) ───────────────────────────────────────────────────
function drawBody(
  ctx: CanvasRenderingContext2D, W: number, startY: number, data: CertificateData
): number {
  let Y = startY

  // "This is to certify that"
  ctx.textAlign = 'center'
  ctx.font = 'italic 13px Georgia, serif'
  ctx.fillStyle = MUTED
  ctx.fillText('This is to certify that', W / 2, Y)
  Y += 30

  // Citizen name
  ctx.font = 'bold 23px Georgia, "Times New Roman", serif'
  ctx.fillStyle = NAVY
  const displayName = (data.citizenName || 'NOT SPECIFIED').toUpperCase()
  ctx.fillText(displayName, W / 2, Y)
  Y += 5

  // Underline under name
  const nameW = Math.min(ctx.measureText(displayName).width + 50, 380)
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(W / 2 - nameW / 2, Y)
  ctx.lineTo(W / 2 + nameW / 2, Y)
  ctx.stroke()
  Y += 22

  // Father/relation line
  if (data.fatherName) {
    const relLabel = data.certType === 'marriage' ? 'and' :
                     data.certType === 'death' ? 'Next of Kin:' :
                     data.certType === 'birth' ? 'born to' : 'son / daughter of'
    ctx.font = 'italic 12.5px Georgia, serif'
    ctx.fillStyle = INK
    ctx.fillText(`${relLabel}  ${data.fatherName}`, W / 2, Y)
    Y += 28
  }

  // Body paragraph
  const bodyText = getCertBodyText(data)
  ctx.font = '12.5px Arial, sans-serif'
  ctx.fillStyle = INK
  Y = drawWrappedText(ctx, bodyText, 50, Y, W - 100, 20) + 18

  // Details box
  Y = drawDetailsBox(ctx, W, Y, data)
  Y += 28

  // Main divider
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(40, Y); ctx.lineTo(W - 40, Y); ctx.stroke()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.5
  ctx.beginPath(); ctx.moveTo(40, Y + 3); ctx.lineTo(W - 40, Y + 3); ctx.stroke()

  return Y + 20
}

// ── Details Box (returns bottom Y) ───────────────────────────────────────────
function drawDetailsBox(ctx: CanvasRenderingContext2D, W: number, Y: number, data: CertificateData): number {
  const entries = Object.entries(data.details)
  if (entries.length === 0) return Y

  const BOX_X = 44
  const BOX_W = W - 88
  const ROW_H = 26
  const BOX_H = entries.length * ROW_H + 46

  // Box background
  ctx.fillStyle = 'rgba(27,58,107,0.04)'
  roundRect(ctx, BOX_X, Y, BOX_W, BOX_H, 5)
  ctx.fill()

  // Box border
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.8
  roundRect(ctx, BOX_X, Y, BOX_W, BOX_H, 5)
  ctx.stroke()

  // Box header label
  ctx.textAlign = 'left'
  ctx.font = 'bold 8px "Courier New", monospace'
  ctx.fillStyle = NAVY
  ctx.fillText('CERTIFICATE DETAILS', BOX_X + 16, Y + 15)

  // Gold divider
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.moveTo(BOX_X + 12, Y + 20)
  ctx.lineTo(BOX_X + BOX_W - 12, Y + 20)
  ctx.stroke()

  // Rows
  entries.forEach(([key, val], i) => {
    const rowY = Y + 34 + i * ROW_H

    ctx.font = '8px "Courier New", monospace'
    ctx.fillStyle = MUTED
    ctx.textAlign = 'left'
    ctx.fillText(key.toUpperCase(), BOX_X + 16, rowY + 3)

    ctx.font = 'bold 11.5px Arial, sans-serif'
    ctx.fillStyle = INK
    const valX = BOX_X + Math.max(180, BOX_W * 0.38)
    ctx.fillText(String(val).slice(0, 60), valX, rowY + 3)

    if (i < entries.length - 1) {
      ctx.strokeStyle = 'rgba(200,190,170,0.45)'
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(BOX_X + 12, rowY + ROW_H - 4)
      ctx.lineTo(BOX_X + BOX_W - 12, rowY + ROW_H - 4)
      ctx.stroke()
    }
  })

  ctx.textAlign = 'center'
  return Y + BOX_H
}

// ── Signature Section ─────────────────────────────────────────────────────────
function drawSignatureSection(ctx: CanvasRenderingContext2D, W: number, Y: number, data: CertificateData) {
  // Left block: issue info
  ctx.textAlign = 'left'
  ctx.font = '8px "Courier New", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText('DATE OF ISSUE', 50, Y + 14)

  const dt = new Date(data.issuedAt)
  ctx.font = 'bold 12px Arial, sans-serif'
  ctx.fillStyle = INK
  ctx.fillText(dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), 50, Y + 30)

  ctx.font = '8px "Courier New", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText('PLACE OF ISSUE', 50, Y + 50)
  ctx.font = 'bold 12px Arial, sans-serif'
  ctx.fillStyle = INK
  ctx.fillText('New Delhi, India', 50, Y + 66)

  // Center: signature line
  const SIG_X = W / 2
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(SIG_X - 90, Y + 70)
  ctx.lineTo(SIG_X + 90, Y + 70)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.font = '8px "Courier New", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText('AUTHORIZED SIGNATURE', SIG_X, Y + 83)
  ctx.fillText(`Officer: ${data.officerAddress.slice(0, 10)}...${data.officerAddress.slice(-4)}`, SIG_X, Y + 96)

  // Right: official stamp
  const STAMP_CX = W - 95
  const STAMP_CY = Y + 50
  const STAMP_R  = 40

  ctx.beginPath()
  ctx.arc(STAMP_CX, STAMP_CY, STAMP_R, 0, Math.PI * 2)
  ctx.strokeStyle = RED_STAMP
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(STAMP_CX, STAMP_CY, STAMP_R - 5, 0, Math.PI * 2)
  ctx.strokeStyle = RED_STAMP
  ctx.lineWidth = 0.8
  ctx.stroke()

  drawArcText(ctx, 'SARKAR ON-CHAIN', STAMP_CX, STAMP_CY, STAMP_R - 2, -Math.PI * 0.82, Math.PI * 0.82, RED_STAMP, 'bold 6px Arial', false)
  drawArcText(ctx, 'VERIFIED', STAMP_CX, STAMP_CY, STAMP_R - 2, Math.PI * 0.22, Math.PI * 0.78, RED_STAMP, 'bold 7px Arial', true)

  // Stamp center checkmark
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 20px Arial'
  ctx.fillStyle = RED_STAMP
  ctx.fillText('✓', STAMP_CX, STAMP_CY)
  ctx.textBaseline = 'alphabetic'
}

// ── Footer ────────────────────────────────────────────────────────────────────
function drawFooter(ctx: CanvasRenderingContext2D, W: number, H: number, data: CertificateData) {
  const BAR_Y = H - 118
  const BAR_H = 52

  // Blockchain bar background
  ctx.fillStyle = 'rgba(27,58,107,0.05)'
  ctx.fillRect(36, BAR_Y, W - 72, BAR_H)
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 0.6
  ctx.strokeRect(36, BAR_Y, W - 72, BAR_H)

  // Mini QR placeholder on right
  drawMiniQR(ctx, W - 100, BAR_Y + 5, 42, data.appId)

  ctx.textAlign = 'left'
  ctx.font = 'bold 7.5px "Courier New", monospace'
  ctx.fillStyle = NAVY
  ctx.fillText('▌ BLOCKCHAIN VERIFIED — ETHEREUM SEPOLIA', 52, BAR_Y + 16)

  ctx.font = '7px "Courier New", monospace'
  ctx.fillStyle = MUTED
  ctx.fillText(`Wallet: ${data.citizenAddress}`, 52, BAR_Y + 28)
  ctx.fillText(`Request ID: #${data.appId}  |  Platform: Sarkar On-Chain  |  Network: Sepolia Testnet`, 52, BAR_Y + 40)

  // Footer divider
  const FD_Y = H - 58
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.5
  ctx.beginPath(); ctx.moveTo(34, FD_Y); ctx.lineTo(W - 34, FD_Y); ctx.stroke()

  ctx.textAlign = 'center'
  ctx.font = '7.5px Arial, sans-serif'
  ctx.fillStyle = MUTED
  ctx.fillText('This certificate is electronically issued and verified on the Ethereum blockchain via Sarkar On-Chain.', W / 2, FD_Y + 14)
  ctx.fillText('Any alteration renders this document invalid. Verify at: sarkar-on-chain.eth', W / 2, FD_Y + 26)
  ctx.fillText(`Generated: ${new Date(data.issuedAt).toISOString()}`, W / 2, FD_Y + 38)
}

// ── Mini QR Pattern ───────────────────────────────────────────────────────────
function drawMiniQR(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: string) {
  const CELLS = 9
  const cell  = size / CELLS

  // Deterministic "random" from seed string
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0

  const filled = (r: number, c: number): boolean => {
    // QR corner squares (3x3)
    if ((r < 3 && c < 3) || (r < 3 && c >= CELLS - 3) || (r >= CELLS - 3 && c < 3)) {
      const lr = r < 3 ? r : r - (CELLS - 3)
      const lc = c < 3 ? c : c - (CELLS - 3)
      if (lr === 0 || lr === 2 || lc === 0 || lc === 2) return true
      if (lr === 1 && lc === 1) return true
      return false
    }
    // Data cells — deterministic based on hash + position
    const n = Math.abs((hash ^ (r * 31 + c * 17)) % 3)
    return n < 1
  }

  ctx.fillStyle = NAVY
  for (let r = 0; r < CELLS; r++) {
    for (let c = 0; c < CELLS; c++) {
      if (filled(r, c)) {
        ctx.fillRect(x + c * cell, y + r * cell, cell - 0.5, cell - 0.5)
      }
    }
  }
}

// ── Word-wrapped text (returns new Y) ─────────────────────────────────────────
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string, x: number, startY: number, maxWidth: number, lineHeight: number
): number {
  ctx.textAlign = 'center'
  const centerX = x + maxWidth / 2
  const words = text.split(' ')
  let line = ''
  let Y = startY

  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, centerX, Y)
      line = word
      Y += lineHeight
    } else {
      line = test
    }
  }
  if (line) { ctx.fillText(line, centerX, Y); Y += lineHeight }
  return Y
}

// ── Rounded rectangle helper ──────────────────────────────────────────────────
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

// ── Certificate body text per type ────────────────────────────────────────────
function getCertBodyText(data: CertificateData): string {
  const d = data.details
  switch (data.certType) {
    case 'income':
      return `has an annual income of ${d['Annual Income'] || 'as stated below'} from all sources ` +
        `for the financial year ${d['Financial Year'] || new Date(data.issuedAt).getFullYear()}–${Number(new Date(data.issuedAt).getFullYear()) + 1}. ` +
        `This certificate is issued for official and legal purposes and is valid for the current financial year.`

    case 'caste':
      return `belongs to the ${d['Caste'] || d['Caste Name'] || 'mentioned'} community, which is recognized under the ` +
        `${d['Category'] || 'stated'} category as per the provisions of the Constitution of India. ` +
        `This certificate is issued for official, educational, and employment purposes.`

    case 'domicile':
      return `is a bonafide permanent resident of India and has been continuously residing ` +
        `at the address mentioned herein for ${d['Duration of Residence'] || 'the period stated below'}. ` +
        `This certificate is issued to establish domicile status for official purposes.`

    case 'birth':
      return `was born on ${d['Date of Birth'] || 'the date stated below'} at ` +
        `${d['Place of Birth'] || 'the place stated below'}. ` +
        `This birth certificate is issued on the basis of registered birth records and is valid for all official purposes.`

    case 'death':
      return `passed away on ${d['Date of Death'] || 'the date stated below'} ` +
        `at ${d['Place of Death'] || 'the place stated below'}. ` +
        `This death certificate is issued on the basis of registered death records and is valid for all legal purposes.`

    case 'marriage':
      return `solemnized their marriage with ${data.fatherName || 'the named individual'} on ` +
        `${d['Date of Marriage'] || 'the date stated below'} at ${d['Place of Marriage'] || 'the place stated below'}, ` +
        `in accordance with the applicable laws of India. This certificate confirms the legal registration of the said marriage.`

    default:
      return `is hereby granted this official certificate for the purpose stated above. ` +
        `This document is electronically generated and blockchain-verified.`
  }
}
