'use client'
import { useState, useEffect, useCallback } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { formatEther } from 'viem'
import { CERT_TYPES } from '@/lib/wagmi'
import { useCitizenRequests, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'
import { generateCertificatePNG, CertificateData } from '@/lib/generateCertificate'

interface ServiceRequest {
  id: bigint
  citizen: `0x${string}`
  officer: `0x${string}`
  serviceType: string
  status: number
  timestamp: bigint
  userDoc: string
  adminDoc: string
  verifiedTimestamp: bigint
  fee: bigint
  rejectionReason: string
}

export default function CitizenDashboard() {
  const { address, isConnected } = useAccount()
  const publicClient = usePublicClient()

  const { data: requestIds, refetch } = useCitizenRequests(address)
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [loading, setLoading]   = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  // Certificate viewer
  const [certModal, setCertModal]     = useState<{ req: ServiceRequest; png: string } | null>(null)
  const [certLoading, setCertLoading] = useState<string | null>(null) // request id being loaded
  const [certError, setCertError]     = useState<string | null>(null)

  const certLabel = (t: string) => CERT_TYPES.find(c => c.id === t)?.label || t
  const certEmoji = (t: string) => CERT_TYPES.find(c => c.id === t)?.emoji || '📄'

  // Fetch requests from chain
  useEffect(() => {
    if (!requestIds || !publicClient || requestIds.length === 0) { setRequests([]); return }
    const run = async () => {
      setLoading(true)
      const fetched: ServiceRequest[] = []
      if (Array.isArray(requestIds) && requestIds.length > 0 && 'id' in requestIds[0]) {
        for (const req of requestIds as any[]) {
          fetched.push({
            id: req.id, citizen: req.citizen, officer: req.assignedOfficer,
            serviceType: req.serviceType, status: Number(req.status),
            timestamp: req.timestamp, userDoc: req.userDoc, adminDoc: req.adminDoc,
            verifiedTimestamp: req.verifiedTimestamp, fee: req.escrowAmount,
            rejectionReason: req.rejectionReason,
          })
        }
      } else if (Array.isArray(requestIds)) {
        for (const id of requestIds) {
          try {
            const r = await publicClient.readContract({ address: SERVICE_ADDRESS, abi: TS_ABI, functionName: 'getRequest', args: [id as bigint] }) as any
            fetched.push({ id: r.id, citizen: r.citizen, officer: r.officer, serviceType: r.serviceType, status: Number(r.status), timestamp: r.timestamp, userDoc: r.userDoc, adminDoc: r.adminDoc, verifiedTimestamp: r.verifiedTimestamp, fee: r.fee, rejectionReason: r.rejectionReason })
          } catch {}
        }
      }
      fetched.sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
      setRequests(fetched)
      setLoading(false)
    }
    run()
  }, [requestIds, publicClient])

  // Extract cert-data JSON from Fileverse markdown content
  const parseCertData = (content: string): CertificateData | null => {
    try {
      const match = content.match(/```cert-data\n([\s\S]*?)\n```/)
      if (!match) return null
      return JSON.parse(match[1]) as CertificateData
    } catch { return null }
  }

  // Resolve adminDoc to a real URL or fetch by ddocId
  const resolveAdminDocId = (adminDoc: string): string | null => {
    if (!adminDoc) return null
    // If it's a full URL: https://docs.fileverse.io/... or https://ddocs.new/...
    if (adminDoc.startsWith('https://docs.fileverse.io/')) {
      // extract ddocId from URL path
      const parts = adminDoc.split('/')
      return parts[parts.length - 1]?.split('#')[0] || null
    }
    if (adminDoc.startsWith('https://ddocs.new/d/')) {
      const parts = adminDoc.split('/d/')
      return parts[1]?.split('#')[0] || null
    }
    if (adminDoc.startsWith('https://ddocs.new/')) {
      const parts = adminDoc.split('/')
      return parts[parts.length - 1]?.split('#')[0] || null
    }
    // Treat as raw ddocId
    if (!adminDoc.startsWith('http') && adminDoc.length > 5) return adminDoc
    return null
  }

  // Load certificate from Fileverse and generate PNG
  const loadCertificate = useCallback(async (req: ServiceRequest) => {
    setCertLoading(req.id.toString())
    setCertError(null)
    try {
      const ddocId = resolveAdminDocId(req.adminDoc)
      if (!ddocId) throw new Error('No certificate document found for this request.')

      const res = await fetch(`/api/fileverse?ddocId=${ddocId}`)
      if (!res.ok) throw new Error(`Could not fetch certificate document (${res.status}).`)
      const data = await res.json()
      const content: string = data?.content ?? data?.data?.content ?? ''
      if (!content) throw new Error('Certificate document is empty or still syncing.')

      const certData = parseCertData(content)
      if (!certData) throw new Error('Certificate data not found. The document may be from an older version or still syncing.')

      const png = generateCertificatePNG(certData)
      setCertModal({ req, png })
    } catch (e: any) {
      setCertError(e?.message || 'Failed to load certificate.')
    } finally {
      setCertLoading(null)
    }
  }, [])

  // Download PNG
  const downloadCert = (png: string, req: ServiceRequest) => {
    const a = document.createElement('a')
    a.href = png
    a.download = `${certLabel(req.serviceType).replace(/\s+/g, '_')}_${req.id.toString()}.png`
    a.click()
  }

  const issuedCerts   = requests.filter(r => r.status === 1)
  const pendingReqs   = requests.filter(r => r.status === 0)
  const rejectedReqs  = requests.filter(r => r.status === 2)

  const docLink = (userDoc: string) => {
    if (!userDoc) return null
    if (userDoc.startsWith('http')) return userDoc
    return `https://ddocs.new/${userDoc}`
  }

  return (
    <div>
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '4rem 2rem' }}>

        {/* Hero row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem' }}>
          <div>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Citizen Dashboard</div>
            <h1 className="display-heading" style={{ fontSize: '3.5rem' }}>My Applications</h1>
            {address && (
              <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>
                {address.slice(0, 6)}...{address.slice(-4)}
              </div>
            )}
          </div>
          <Link href="/apply" style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '0.85rem 1.75rem', borderRadius: '4px', textDecoration: 'none', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600, whiteSpace: 'nowrap' }}>
            + Apply for Certificate
          </Link>
        </div>

        {/* Stats */}
        

        {!isConnected && (
          <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Connect your wallet to view applications</p>
            <ConnectButton />
          </div>
        )}

        {isConnected && loading && (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading your applications from chain...</p>
          </div>
        )}

        {isConnected && !loading && requests.length === 0 && (
          <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📋</div>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>No applications yet</p>
            <Link href="/apply" style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '0.75rem 1.5rem', borderRadius: '4px', textDecoration: 'none', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Apply Now →</Link>
          </div>
        )}

        {certError && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.5rem', background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '6px', color: '#e05050', fontSize: '0.82rem' }}>
            {certError}
          </div>
        )}

        {/* ─── ISSUED CERTIFICATES ─────────────────────────────── */}
        {isConnected && !loading && issuedCerts.length > 0 && (
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2bb55c', boxShadow: '0 0 8px rgba(43,181,92,0.5)' }} />
              <div className="mono-label" style={{ color: '#2bb55c', letterSpacing: '0.12em' }}>Issued Certificates</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {issuedCerts.map(req => (
                <div key={req.id.toString()} style={{ border: '1px solid rgba(43,181,92,0.3)', borderRadius: '10px', overflow: 'hidden', background: 'rgba(43,181,92,0.02)' }}>
                  <div style={{ padding: '1.5rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(43,181,92,0.12)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                      <div style={{ width: '52px', height: '52px', borderRadius: '10px', background: 'rgba(43,181,92,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem' }}>
                        {certEmoji(req.serviceType)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--ink)' }}>{certLabel(req.serviceType)}</div>
                        <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.25rem' }}>
                          Issued on{' '}
                          {new Date(Number(req.verifiedTimestamp || req.timestamp) * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span className="mono-label" style={{ padding: '0.3rem 0.8rem', borderRadius: '20px', background: 'rgba(43,181,92,0.12)', color: '#2bb55c', border: '1px solid rgba(43,181,92,0.3)' }}>
                        ✓ ISSUED
                      </span>
                      {/* Download certificate button */}
                      <button
                        onClick={() => loadCertificate(req)}
                        disabled={certLoading === req.id.toString()}
                        style={{ padding: '0.65rem 1.25rem', background: '#2bb55c', color: '#fff', borderRadius: '6px', border: 'none', cursor: certLoading === req.id.toString() ? 'not-allowed' : 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700, opacity: certLoading === req.id.toString() ? 0.7 : 1 }}
                      >
                        {certLoading === req.id.toString() ? '⏳ Loading...' : '📄 View Certificate'}
                      </button>
                    </div>
                  </div>

                  <div style={{ padding: '1.25rem 1.75rem', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>
                    <MetaItem label="Request ID" value={`#${req.id.toString()}`} />
                    <MetaItem label="Issued by Officer" value={`${req.officer.slice(0, 10)}...${req.officer.slice(-4)}`} />
                    <MetaItem label="Document Hash" value={req.adminDoc ? `${req.adminDoc.slice(0, 18)}...` : '—'} link={req.adminDoc?.startsWith('http') ? req.adminDoc : undefined} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── PENDING APPLICATIONS ────────────────────────────── */}
        {isConnected && !loading && pendingReqs.length > 0 && (
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--gold)' }} />
              <div className="mono-label" style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}>Pending Review</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {pendingReqs.map(req => (
                <div key={req.id.toString()} style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                  <button
                    onClick={() => setExpanded(expanded === req.id.toString() ? null : req.id.toString())}
                    style={{ width: '100%', padding: '1.25rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ fontSize: '1.5rem' }}>{certEmoji(req.serviceType)}</span>
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--ink)' }}>{certLabel(req.serviceType)}</div>
                        <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.2rem' }}>
                          Applied · {new Date(Number(req.timestamp) * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                      <span className="mono-label" style={{ color: 'var(--muted)' }}>{formatEther(req.fee)} ETH</span>
                      <span className="mono-label status-pending" style={{ padding: '0.3rem 0.7rem', borderRadius: '3px' }}>PENDING</span>
                      <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>{expanded === req.id.toString() ? '▲' : '▼'}</span>
                    </div>
                  </button>

                  {expanded === req.id.toString() && (
                    <div style={{ padding: '1.25rem 1.75rem', borderTop: '1px solid var(--border)' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                        {req.userDoc && (
                          <InfoBlock label="Submitted Documents" value={req.userDoc.slice(0, 36) + '...'} link={docLink(req.userDoc) || undefined} />
                        )}
                        <InfoBlock label="Request ID" value={`#${req.id.toString()}`} />
                        <InfoBlock label="Assigned Officer" value={`${req.officer.slice(0, 10)}...${req.officer.slice(-6)}`} />
                        <InfoBlock label="Fee in Escrow" value={`${formatEther(req.fee)} ETH`} />
                      </div>
                      <div style={{ padding: '0.75rem 1rem', background: 'rgba(255,193,7,0.06)', border: '1px solid rgba(255,193,7,0.2)', borderRadius: '6px' }}>
                        <span className="mono-label" style={{ color: 'var(--gold)', fontSize: '0.7rem' }}>
                          ⏳ Awaiting officer review — your documents are being verified
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── REJECTED APPLICATIONS ───────────────────────────── */}
        {isConnected && !loading && rejectedReqs.length > 0 && (
          <div style={{ marginBottom: '3rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#e05050' }} />
              <div className="mono-label" style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}>Rejected Applications</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {rejectedReqs.map(req => (
                <div key={req.id.toString()} style={{ border: '1px solid rgba(224,80,80,0.2)', borderRadius: '8px', overflow: 'hidden' }}>
                  <button
                    onClick={() => setExpanded(expanded === req.id.toString() ? null : req.id.toString())}
                    style={{ width: '100%', padding: '1.25rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ fontSize: '1.5rem' }}>{certEmoji(req.serviceType)}</span>
                      <div>
                        <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--ink)' }}>{certLabel(req.serviceType)}</div>
                        <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.2rem' }}>
                          {new Date(Number(req.timestamp) * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                      <span className="mono-label status-rejected" style={{ padding: '0.3rem 0.7rem', borderRadius: '3px' }}>REJECTED</span>
                      <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>{expanded === req.id.toString() ? '▲' : '▼'}</span>
                    </div>
                  </button>

                  {expanded === req.id.toString() && (
                    <div style={{ padding: '1.25rem 1.75rem', borderTop: '1px solid rgba(224,80,80,0.15)' }}>
                      {req.rejectionReason && (
                        <div style={{ marginBottom: '1rem', padding: '0.85rem 1rem', background: 'rgba(224,80,80,0.06)', border: '1px solid rgba(224,80,80,0.2)', borderRadius: '6px' }}>
                          <div className="mono-label" style={{ color: '#e05050', marginBottom: '0.4rem' }}>Rejection Reason</div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--ink)', lineHeight: 1.6 }}>{req.rejectionReason}</div>
                        </div>
                      )}
                      <Link href="/apply" style={{ display: 'inline-block', padding: '0.6rem 1.25rem', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '4px', textDecoration: 'none', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}>
                        Reapply →
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Certificate Viewer Modal ───────────────────────────────────────────── */}
      {certModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 1000, padding: '2rem', overflowY: 'auto' }}
          onClick={e => { if (e.target === e.currentTarget) setCertModal(null) }}
        >
          <div style={{ background: '#fff', borderRadius: '10px', maxWidth: '860px', width: '100%', overflow: 'hidden', boxShadow: '0 24px 80px rgba(0,0,0,0.6)' }}>
            {/* Toolbar */}
            <div style={{ padding: '1rem 1.5rem', background: 'var(--ink)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="mono-label" style={{ color: 'var(--gold)', fontSize: '0.65rem' }}>CERTIFICATE DOCUMENT</div>
                <div style={{ color: 'var(--paper)', fontSize: '0.9rem', fontWeight: 500 }}>
                  {certLabel(certModal.req.serviceType)} · #{certModal.req.id.toString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  onClick={() => downloadCert(certModal.png, certModal.req)}
                  style={{ padding: '0.6rem 1.2rem', background: 'var(--gold)', color: 'var(--ink)', border: 'none', borderRadius: '5px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700 }}
                >
                  ⬇ Download PNG
                </button>
                <button
                  onClick={() => setCertModal(null)}
                  style={{ padding: '0.6rem 1rem', background: 'rgba(255,255,255,0.1)', color: 'var(--paper)', border: 'none', borderRadius: '5px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem' }}
                >
                  ✕ Close
                </button>
              </div>
            </div>
            {/* Certificate image */}
            <div style={{ background: '#e8e8e8', padding: '2rem', display: 'flex', justifyContent: 'center' }}>
              <img
                src={certModal.png}
                alt="Government Certificate"
                style={{ maxWidth: '100%', borderRadius: '4px', boxShadow: '0 8px 40px rgba(0,0,0,0.25)' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MetaItem({ label, value, link }: { label: string; value: string; link?: string }) {
  return (
    <div>
      <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>{label}</div>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--teal)' }}>{value} ↗</a>
      ) : (
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--ink)' }}>{value}</div>
      )}
    </div>
  )
}

function InfoBlock({ label, value, link }: { label: string; value: string; link?: string }) {
  return (
    <div style={{ padding: '0.75rem 1rem', background: 'rgba(0,0,0,0.02)', border: '1px solid var(--border)', borderRadius: '6px' }}>
      <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.4rem' }}>{label}</div>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.78rem', color: 'var(--teal)', wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>{value} ↗</a>
      ) : (
        <div style={{ fontSize: '0.78rem', color: 'var(--ink)', fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all' }}>{value}</div>
      )}
    </div>
  )
}
