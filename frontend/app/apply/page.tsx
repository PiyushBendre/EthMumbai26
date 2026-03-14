'use client'
import { useState, useEffect, useRef } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { CERT_TYPES } from '@/lib/wagmi'
import { useCreateRequest, useOfficerList, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'
import { createApplicationDDoc } from '@/lib/fileverse'

interface DDocState {
  id: string
  hash: string
  content: string | null
  link: string | null
  syncStatus: string
  uploading: boolean
  error: string | null
}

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
  const [ddoc, setDdoc] = useState<DDocState | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [showAlert, setShowAlert] = useState(false)
  const [uploading, setUploading] = useState(false)
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  useEffect(() => {
    if (!ddoc?.id || ddoc.id.startsWith('fv_') || ddoc.link?.includes('docs.fileverse.io')) return
    let attempts = 0
    const poll = async () => {
      try {
        const r = await fetch(`/api/fileverse?ddocId=${ddoc.id}`)
        const d = await r.json()
        const syncedLink = d.link && d.link.includes('docs.fileverse.io') ? d.link : null
        setDdoc(prev => {
          if (!prev) return prev
          if (syncedLink && prev.hash) {
            try { localStorage.setItem('fv_link_' + prev.hash, syncedLink) } catch {}
          }
          return {
            ...prev,
            content: d.content || prev.content,
            syncStatus: d.syncStatus || prev.syncStatus,
            link: syncedLink || prev.link,
          }
        })
        if (!syncedLink && attempts < 60) {
          attempts++
          pollRef.current = setTimeout(poll, 3000)
        }
      } catch {}
    }
    pollRef.current = setTimeout(poll, 3000)
    return () => { if (pollRef.current) clearTimeout(pollRef.current) }
  }, [ddoc?.id])

  const uploadToFileverse = async () => {
    if (!address) return
    setDdoc({ id: '', hash: '', content: null, link: null, syncStatus: 'pending', uploading: true, error: null })
    setUploading(true)
    try {
      const encodedFiles = await Promise.all(
        files.map(async f => ({
          name: f.name,
          type: f.type,
          base64: await fileToBase64(f),
        }))
      )
      const result = await createApplicationDDoc({
        applicantAddress: address,
        certType,
        documents: encodedFiles,
        submittedAt: new Date().toISOString(),
        notes,
      })
      const initialLink = result.url || null
      if (initialLink && result.hash) {
        try { localStorage.setItem('fv_link_' + result.hash, initialLink) } catch {}
      }
      setDdoc({ id: result.id, hash: result.hash, content: null, link: initialLink, syncStatus: 'pending', uploading: false, error: null })
    } catch (e: any) {
      setDdoc({ id: '', hash: '', content: null, link: null, syncStatus: 'failed', uploading: false, error: e?.message || 'Upload failed' })
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async () => {
    if (!address || !certType || !selectedCert || !ddoc?.hash) return
    setTxError('')
    try {
      const officerAddress = selectedOfficer || '0x0000000000000000000000000000000000000000'
      const hash = await createRequest(certType, ddoc.hash, officerAddress, selectedCert.fee)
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

  if (submitted) {
    return (
      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '4rem 2rem', textAlign: 'center' }}>
        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--gold)', margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h1 className="display-heading" style={{ fontSize: '3rem', color: 'var(--gold)', marginBottom: '1rem' }}>Application Submitted</h1>
        <p style={{ color: 'var(--muted)', marginBottom: '2rem', lineHeight: 1.7, fontSize: '0.9rem' }}>
          Your {selectedCert?.label} application is live on Sepolia. Documents are encrypted on Fileverse and the fee is locked in escrow.
        </p>
        <div className="card-dark" style={{ marginBottom: '1.5rem', textAlign: 'left' }}>
          <SummaryRow label="Fileverse Doc ID" value={ddoc?.id || 'N/A'} />
          <SummaryRow label="Transaction" value={txHash ? txHash.slice(0, 16) + '...' : 'N/A'} />
          <SummaryRow label="Status" value="PENDING REVIEW" />
        </div>
        {ddoc?.link && (
          <a href={ddoc.link} target="_blank" rel="noopener noreferrer" style={outlineLinkStyle}>
            View on Fileverse
          </a>
        )}
        <Link href="/citizen" style={goldLinkStyle}>Track Application</Link>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto', padding: '4rem 2rem' }}>
      <h1 className="display-heading" style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>Apply for Certificate</h1>
 
      <div  style={{ padding: '1.5rem', border: '1px solid var(--border)', borderRadius: '8px' }} >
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

        <p style={{ color: 'var(--muted)', fontSize: '0.82rem', marginBottom: '1rem', lineHeight: 1.6 }}>
          Files are <strong style={{ color: 'var(--teal)' }}>end-to-end encrypted</strong> via Fileverse before being stored.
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

        {files.length > 0 && certType && !ddoc && (
          <button onClick={uploadToFileverse} disabled={uploading} style={{
            marginTop: '1rem', padding: '0.75rem 1.5rem',
            background: uploading ? 'var(--border)' : 'var(--ink)',
            color: uploading ? 'var(--muted)' : 'var(--paper)',
            border: 'none', borderRadius: '4px', cursor: uploading ? 'not-allowed' : 'pointer',
            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {uploading ? 'Encrypting...' : 'Encrypt & Upload to Fileverse'}
          </button>
        )}

        {ddoc && <FileverseStatus ddoc={ddoc} onRetry={uploadToFileverse} />}

        <div className="card-dark" style={{ marginBottom: '1.25rem' }}>
          
          <div className="mono-label" style={{ color: 'var(--gold)', marginBottom: '1.25rem' }}>Summary</div>
          <SummaryRow label="Certificate Type" value={selectedCert?.label || '—'} />
          <SummaryRow
            label="Assigned Officer"
            value={selectedOfficer
              ? (verifiedOfficers.find(o => o.address === selectedOfficer)?.ensName || `${selectedOfficer.slice(0, 6)}...${selectedOfficer.slice(-4)}`)
              : 'Unassigned (Admin will assign)'}
          />
          <SummaryRow label="Documents" value={files.length > 0 ? `${files.length} file(s) — Fileverse encrypted` : '—'} />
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
            disabled={!certType || files.length === 0 || isPending || ddoc?.uploading || !ddoc?.hash || !!ddoc?.id.startsWith('fv_')}
            style={{
              width: '100%', padding: '1rem',
              background: (!certType || files.length === 0 || isPending || ddoc?.uploading || !ddoc?.hash || !!ddoc?.id.startsWith('fv_'))
                ? 'var(--border)' : 'var(--ink)',
              color: (!certType || files.length === 0 || isPending || ddoc?.uploading || !ddoc?.hash || !!ddoc?.id.startsWith('fv_'))
                ? 'var(--muted)' : 'var(--paper)',
              border: 'none', borderRadius: '4px',
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
              letterSpacing: '0.1em', textTransform: 'uppercase',
              cursor: (!certType || files.length === 0 || isPending || ddoc?.uploading || !ddoc?.hash || !!ddoc?.id.startsWith('fv_'))
                ? 'not-allowed' : 'pointer',
              fontWeight: 600,
            }}
          >
            {ddoc?.uploading ? 'Encrypting to Fileverse...' : isPending ? 'Confirming on Sepolia...' : selectedCert ? `Submit & Lock ${selectedCert.fee} ETH` : 'Submit Application'}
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

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '2.5rem' }}>
      <div className="mono-label" style={{ color: 'var(--gold)', marginBottom: '1rem', fontSize: '0.7rem', letterSpacing: '0.12em' }}>{label}</div>
      <div style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '1.5rem' }}>
        {children}
      </div>
    </div>
  )
}

function FileverseStatus({ ddoc, onRetry }: { ddoc: DDocState; onRetry: () => void }) {
  const isMock = !ddoc.id || ddoc.id.startsWith('fv_')
  const isSynced = ddoc.link?.includes('docs.fileverse.io') ?? false

  return (
    <div style={{
      marginTop: '1rem',
      border: `1px solid ${isMock ? 'rgba(247,168,123,0.3)' : 'rgba(126,184,247,0.35)'}`,
      borderRadius: '8px', overflow: 'hidden',
    }}>
      <div style={{
        padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: isMock ? 'rgba(247,168,123,0.08)' : 'rgba(126,184,247,0.1)',
        borderBottom: `1px solid ${isMock ? 'rgba(247,168,123,0.2)' : 'rgba(126,184,247,0.2)'}`,
      }}>
        <span className="mono-label" style={{ color: isMock ? '#f7a87b' : '#7eb8f7' }}>
          {ddoc.uploading ? 'Uploading to Fileverse...' : isMock ? 'Fileverse Upload Failed' : 'Fileverse Encrypted Document'}
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {!ddoc.uploading && !isMock && (
            <span style={{
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.58rem',
              padding: '0.15rem 0.45rem', borderRadius: '3px',
              background: isSynced ? 'rgba(123,247,150,0.15)' : 'rgba(201,168,76,0.15)',
              color: isSynced ? '#7bf796' : 'var(--gold)',
            }}>
              {isSynced ? 'ON-CHAIN' : ddoc.link ? 'ENCRYPTED' : 'SYNCING...'}
            </span>
          )}
          {ddoc.link ? (
            <a href={ddoc.link} target="_blank" rel="noopener noreferrer" style={{
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.62rem',
              padding: '0.3rem 0.75rem', borderRadius: '4px', textDecoration: 'none',
              background: 'rgba(123,247,150,0.15)', color: '#7bf796',
              border: '1px solid rgba(123,247,150,0.35)',
            }}>View</a>
          ) : isMock && !ddoc.uploading ? (
            <button onClick={onRetry} style={{
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.62rem',
              padding: '0.3rem 0.75rem', borderRadius: '4px', cursor: 'pointer',
              background: 'rgba(247,168,123,0.15)', color: '#f7a87b',
              border: '1px solid rgba(247,168,123,0.35)',
            }}>Retry</button>
          ) : null}
        </div>
      </div>
      <div style={{ padding: '0.85rem 1rem' }}>
        {ddoc.uploading ? (
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Uploading your documents...</span>
        ) : isMock ? (
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{ddoc.error || 'Could not reach Fileverse API.'}</span>
        ) : (
          <div>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>Fileverse Doc ID</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem', color: '#7eb8f7', wordBreak: 'break-all' }}>
              {ddoc.id}
            </div>
          </div>
        )}
      </div>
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

const outlineLinkStyle: React.CSSProperties = {
  display: 'inline-block', marginBottom: '1rem', marginRight: '1rem',
  background: 'rgba(126,184,247,0.15)', color: '#7eb8f7',
  padding: '0.85rem 2rem', borderRadius: '4px', textDecoration: 'none',
  fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
  letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
  border: '1px solid rgba(126,184,247,0.3)',
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
