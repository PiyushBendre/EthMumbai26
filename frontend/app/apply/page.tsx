'use client'
import { useState, useEffect } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { CERT_TYPES } from '@/lib/wagmi'
import { useCreateRequest, useOfficerList, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'

interface OfficerEntry {
  address: `0x${string}`
  verified: boolean
  ensName?: string | null
}

export default function ApplyPage() {
  const { address, isConnected } = useAccount()
  const publicClient = usePublicClient()
  const [certType, setCertType] = useState('')
  const [selectedOfficer, setSelectedOfficer] = useState<`0x${string}` | null>(null)
  const [files, setFiles] = useState<File[]>([])
  const [notes, setNotes] = useState('')
  const [txHash, setTxHash] = useState('')
  const [txError, setTxError] = useState('')
  const [appHash, setAppHash] = useState<string | null>(null)
  const [hashing, setHashing] = useState(false)
  const [hashError, setHashError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [showAlert, setShowAlert] = useState(false)

  const { data: officerAddresses } = useOfficerList()
  const [verifiedOfficers, setVerifiedOfficers] = useState<OfficerEntry[]>([])
  const { createRequest, isPending } = useCreateRequest()
  const selectedCert = CERT_TYPES.find(c => c.id === certType)

  useEffect(() => {
    if (!officerAddresses || !publicClient || officerAddresses.length === 0) return
    const fetchOfficers = async () => {
      const results: OfficerEntry[] = []
      for (const addr of officerAddresses) {
        try {
          const result = await publicClient.readContract({
            address: SERVICE_ADDRESS,
            abi: TS_ABI,
            functionName: 'getOfficer',
            args: [addr],
          })
          if (result && 'verified' in result && result.verified) {
            let ensName: string | null = null
            const checksumAddr = addr as `0x${string}`
            try {
              const name = await publicClient.getEnsName({
                address: checksumAddr,
                universalResolverAddress: '0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A',
              })
              if (name) ensName = name
            } catch {
              try {
                const name = await publicClient.getEnsName({ address: checksumAddr })
                if (name) ensName = name
              } catch {}
            }
            results.push({ address: checksumAddr, verified: true, ensName })
          }
        } catch {}
      }
      setVerifiedOfficers(results)
      if (results.length > 0 && !selectedOfficer) {
        setSelectedOfficer(results[0].address)
      }
    }
    fetchOfficers()
  }, [officerAddresses, publicClient])

  // Reset hash when files change
  useEffect(() => {
    setAppHash(null)
    setHashError(null)
  }, [files])

  const prepareApplication = async () => {
    if (!files.length) return
    setHashing(true)
    setHashError(null)
    try {
      const buffers = await Promise.all(files.map(f => f.arrayBuffer()))
      const totalSize = buffers.reduce((s, b) => s + b.byteLength, 0)
      const combined = new Uint8Array(totalSize)
      let offset = 0
      for (const buf of buffers) { combined.set(new Uint8Array(buf), offset); offset += buf.byteLength }
      const hashBuf = await crypto.subtle.digest('SHA-256', combined)
      const hex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('')
      setAppHash('sha256:' + hex)
    } catch (e: any) {
      setHashError(e?.message || 'Failed to hash files')
    } finally {
      setHashing(false)
    }
  }

  const handleSubmit = async () => {
    if (!address || !certType || !selectedCert || !appHash) return
    setTxError('')
    try {
      const officerAddress = selectedOfficer || '0x0000000000000000000000000000000000000000'
      const hash = await createRequest(certType, appHash, officerAddress, selectedCert.fee)
      setTxHash(hash || '')
      setShowAlert(true)
      setTimeout(() => {
        setShowAlert(false)
        setSubmitted(true)
      }, 5000)
    } catch (err: any) {
      setTxError(err?.shortMessage || err?.message || 'Transaction failed')
    }
  }

  const downloadApplicationPdf = () => {
    if (!address || !selectedCert) return
    const fileList = files.map(f =>
      `<li style="margin:4px 0">${f.name} <span style="color:#888">(${(f.size / 1024).toFixed(0)} KB)</span></li>`
    ).join('')
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`<!DOCTYPE html><html><head>
      <title>Application — ${selectedCert.label}</title>
      <style>
        body{font-family:Georgia,serif;max-width:700px;margin:40px auto;color:#1A1A2E;line-height:1.6;}
        h1{color:#1B3A6B;border-bottom:2px solid #B8962E;padding-bottom:10px;margin-bottom:24px;}
        .field{margin:16px 0;}
        .label{font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#5A5550;font-family:monospace;margin-bottom:4px;}
        .value{font-size:14px;}
        .hash{font-family:monospace;font-size:11px;word-break:break-all;background:#f5f5f5;padding:8px;border-radius:4px;border:1px solid #ddd;}
        ul{padding-left:20px;margin-top:6px;}
        .footer{margin-top:40px;font-size:11px;color:#888;font-family:monospace;border-top:1px solid #ddd;padding-top:12px;}
        @media print{@page{margin:20mm;} body{margin:0;}}
      </style>
    </head><body>
      <h1>${selectedCert.label} — Certificate Application</h1>
      <div class="field"><div class="label">Applicant Wallet Address</div><div class="value hash">${address}</div></div>
      <div class="field"><div class="label">Certificate Type</div><div class="value">${selectedCert.label}</div></div>
      <div class="field"><div class="label">Fee Paid (Escrow)</div><div class="value">${selectedCert.fee} ETH</div></div>
      <div class="field"><div class="label">Submitted At</div><div class="value">${new Date().toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></div>
      <div class="field"><div class="label">Documents Submitted (${files.length} file${files.length !== 1 ? 's' : ''})</div><ul>${fileList}</ul></div>
      ${notes ? `<div class="field"><div class="label">Additional Notes</div><div class="value">${notes}</div></div>` : ''}
      <div class="field"><div class="label">Document Hash (On-Chain Reference)</div><div class="value hash">${appHash || '—'}</div></div>
      ${txHash ? `<div class="field"><div class="label">Transaction Hash</div><div class="value hash">${txHash}</div></div>` : ''}
      <div class="footer">
        Generated by Sarkar On-Chain &nbsp;|&nbsp; Network: Ethereum Sepolia &nbsp;|&nbsp; ${new Date().toISOString()}
      </div>
      <script>window.addEventListener('load',function(){setTimeout(function(){window.print();},200);});<\/script>
    </body></html>`)
    win.document.close()
  }

  if (submitted) {
    return (
      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '4rem 2rem', textAlign: 'center' }}>
        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--gold)', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h1 className="display-heading" style={{ fontSize: '3rem', color: 'var(--gold)', marginBottom: '1rem' }}>Application Submitted</h1>
        <p style={{ color: 'var(--muted)', marginBottom: '2rem', lineHeight: 1.7, fontSize: '0.9rem' }}>
          Your {selectedCert?.label} application is live on Sepolia. The fee is locked in escrow awaiting officer review.
        </p>
        <div className="card-dark" style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
          <SummaryRow label="Document Hash" value={appHash ? appHash.slice(0, 20) + '...' : 'N/A'} />
          <SummaryRow label="Transaction" value={txHash ? txHash.slice(0, 16) + '...' : 'N/A'} />
          <SummaryRow label="Status" value="PENDING REVIEW" />
        </div>
        <button onClick={downloadApplicationPdf} style={outlineBtnStyle}>
          ⬇ Download Application PDF
        </button>
        <Link href="/citizen" style={goldLinkStyle}>Track Application</Link>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto', padding: '4rem 2rem' }}>
      <h1 className="display-heading" style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>Apply for Certificate</h1>

      <div style={{ padding: '1.5rem', border: '1px solid var(--border)', borderRadius: '8px' }}>
        <select
          value={certType}
          onChange={e => setCertType(e.target.value)}
          style={selectStyle}
        >
          <option value="">Select certificate type...</option>
          {CERT_TYPES.map(ct => (
            <option key={ct.id} value={ct.id}>{ct.label} — {ct.fee} ETH</option>
          ))}
        </select>

        {certType && (
          <div style={{ marginTop: '1.25rem' }}>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.75rem' }}>Assign Officer (Optional)</div>
            {verifiedOfficers.length === 0 ? (
              <div style={{ padding: '1rem', border: '1px dashed var(--border)', borderRadius: '6px' }}>
                <p className="mono-label" style={{ color: 'var(--muted)', margin: 0 }}>
                  {officerAddresses === undefined ? 'Loading officers from chain...' : 'No verified officers available yet.'}
                </p>
              </div>
            ) : (
              verifiedOfficers.map(o => (
                <button key={o.address} onClick={() => setSelectedOfficer(o.address)} style={{
                  width: '100%', padding: '0.85rem 1.25rem', marginBottom: '0.5rem',
                  textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: selectedOfficer === o.address ? 'rgba(201,168,76,0.08)' : 'transparent',
                  border: `1px solid ${selectedOfficer === o.address ? 'var(--gold)' : 'var(--border)'}`,
                  borderRadius: '6px', color: 'var(--ink)',
                }}>
                  <div>
                    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 500, fontSize: '0.82rem' }}>
                      {o.ensName || `${o.address.slice(0, 6)}...${o.address.slice(-4)}`}
                    </div>
                    <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.15rem' }}>
                      {o.ensName ? `${o.address.slice(0, 6)}...${o.address.slice(-4)}` : 'Verified Officer'}
                    </div>
                  </div>
                  {selectedOfficer === o.address && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        <div style={{ marginTop: '1.25rem' }}>
          <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginBottom: '1rem', lineHeight: 1.6 }}>
            Upload your supporting documents. A <strong style={{ color: 'var(--teal)' }}>SHA-256 hash</strong> of the files will be stored on-chain as proof of submission.
          </p>
          <div style={{
            border: '2px dashed var(--border)', borderRadius: '8px',
            padding: '2rem', textAlign: 'center',
            background: files.length > 0 ? 'rgba(43,181,165,0.04)' : 'transparent',
          }}>
            <input type="file" multiple onChange={e => { if (e.target.files) setFiles(Array.from(e.target.files)) }} id="fileInput" style={{ display: 'none' }} />
            <label htmlFor="fileInput" style={{
              cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace',
              fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase',
              padding: '0.75rem 1.5rem', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '4px',
            }}>Choose Files</label>
            {files.length > 0 && (
              <div style={{ marginTop: '1.25rem' }}>
                {files.map(f => (
                  <div key={f.name} style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    padding: '0.5rem 1rem', background: 'rgba(0,0,0,0.04)',
                    borderRadius: '4px', marginBottom: '0.5rem', fontSize: '0.82rem', textAlign: 'left',
                  }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    {f.name}
                    <span className="mono-label" style={{ marginLeft: 'auto', color: 'var(--muted)' }}>{(f.size / 1024).toFixed(0)} KB</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <label className="mono-label" style={{ color: 'var(--muted)', display: 'block', marginBottom: '0.5rem' }}>Additional Notes (optional)</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Any additional information for the officer..."
            style={{
              width: '100%', padding: '0.85rem 1rem', height: '90px',
              background: 'transparent', border: '1px solid var(--border)',
              borderRadius: '4px', fontSize: '0.9rem', color: 'var(--ink)',
              outline: 'none', fontFamily: 'DM Sans, sans-serif', resize: 'vertical',
            }} />
        </div>

        {/* Hash button */}
        {files.length > 0 && certType && !appHash && (
          <button onClick={prepareApplication} disabled={hashing} style={{
            marginTop: '1rem', padding: '0.75rem 1.5rem',
            background: hashing ? 'var(--border)' : 'var(--ink)',
            color: hashing ? 'var(--muted)' : 'var(--paper)',
            border: 'none', borderRadius: '4px', cursor: hashing ? 'not-allowed' : 'pointer',
            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {hashing ? 'Hashing Files...' : 'Prepare Application'}
          </button>
        )}

        {/* Hash status */}
        {appHash && (
          <div style={{ marginTop: '1rem', padding: '0.85rem 1rem', border: '1px solid rgba(43,181,165,0.35)', borderRadius: '6px', background: 'rgba(43,181,165,0.05)' }}>
            <div className="mono-label" style={{ color: 'var(--teal)', marginBottom: '0.35rem' }}>Document Hash Ready</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.68rem', color: 'var(--muted)', wordBreak: 'break-all' }}>{appHash}</div>
          </div>
        )}
        {hashError && (
          <div style={{ marginTop: '0.75rem', padding: '0.6rem 1rem', background: 'rgba(255,80,80,0.07)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '5px', color: '#e05050', fontSize: '0.8rem' }}>
            {hashError}
          </div>
        )}

        <div className="card-dark" style={{ marginBottom: '1.25rem', marginTop: '1.25rem' }}>
          <div className="mono-label" style={{ color: 'var(--gold)', marginBottom: '1.25rem' }}>Summary</div>
          <SummaryRow label="Certificate Type" value={selectedCert?.label || '—'} />
          <SummaryRow
            label="Assigned Officer"
            value={selectedOfficer
              ? (verifiedOfficers.find(o => o.address === selectedOfficer)?.ensName || `${selectedOfficer.slice(0, 6)}...${selectedOfficer.slice(-4)}`)
              : 'Unassigned (Admin will assign)'}
          />
          <SummaryRow label="Documents" value={files.length > 0 ? `${files.length} file(s)` : '—'} />
          <SummaryRow label="Fees" value={selectedCert ? `${selectedCert.fee} ETH` : '—'} gold />
        </div>

        {txError && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.25rem', background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '6px', color: '#e05050', fontSize: '0.82rem' }}>
            {txError}
          </div>
        )}

        {!isConnected ? (
          <div style={{ padding: '1rem 0' }}>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.75rem' }}>Connect wallet to submit</p>
            <ConnectButton />
          </div>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!certType || files.length === 0 || isPending || !appHash}
            style={{
              width: '100%', padding: '1rem',
              background: (!certType || files.length === 0 || isPending || !appHash)
                ? 'var(--border)' : 'var(--ink)',
              color: (!certType || files.length === 0 || isPending || !appHash)
                ? 'var(--muted)' : 'var(--paper)',
              border: 'none', borderRadius: '4px',
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
              letterSpacing: '0.1em', textTransform: 'uppercase',
              cursor: (!certType || files.length === 0 || isPending || !appHash)
                ? 'not-allowed' : 'pointer',
              fontWeight: 600,
            }}
          >
            {isPending ? 'Confirming on Sepolia...' : !appHash ? 'Prepare Application First' : selectedCert ? `Submit & Lock ${selectedCert.fee} ETH` : 'Submit Application'}
          </button>
        )}
      </div>

      {showAlert && (
        <div style={{
          position: 'fixed', top: '1.5rem', right: '1.5rem',
          padding: '1rem 1.5rem', borderRadius: '8px',
          background: 'var(--ink)', border: '1px solid var(--gold)',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          boxShadow: '0 4px 24px rgba(0,0,0,0.4)', zIndex: 9999,
        }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '50%',
            background: 'var(--gold)', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--gold)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.2rem' }}>Application Submitted</div>
            <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)' }}>Transaction confirmed on Sepolia.</div>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryRow({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '0.65rem 0', borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      <span className="mono-label" style={{ color: 'rgba(255,255,255,0.4)' }}>{label}</span>
      <span style={{ fontSize: '0.85rem', color: gold ? 'var(--gold)' : 'var(--paper)', fontWeight: gold ? 500 : 300 }}>{value}</span>
    </div>
  )
}

const selectStyle: React.CSSProperties = {
  width: '100%', padding: '0.85rem 1rem',
  background: 'transparent', border: '1px solid var(--border)',
  borderRadius: '6px', fontSize: '0.9rem', color: 'var(--ink)',
  fontFamily: 'DM Sans, sans-serif', outline: 'none', cursor: 'pointer',
  appearance: 'auto',
}

const goldLinkStyle: React.CSSProperties = {
  display: 'inline-block', background: 'var(--gold)', color: 'var(--ink)',
  padding: '0.85rem 2rem', borderRadius: '4px', textDecoration: 'none',
  fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
  letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
}

const outlineBtnStyle: React.CSSProperties = {
  display: 'inline-block', marginBottom: '1rem', marginRight: '1rem',
  background: 'rgba(126,184,247,0.15)', color: '#7eb8f7',
  padding: '0.85rem 2rem', borderRadius: '4px', textDecoration: 'none',
  fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
  letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
  border: '1px solid rgba(126,184,247,0.3)', cursor: 'pointer',
}
