'use client'
import { useState, useEffect } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { formatEther } from 'viem'
import { CERT_TYPES } from '@/lib/wagmi'
import { useCitizenRequests, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'

// 0=Pending, 1=Verified, 2=Rejected
const STATUS_LABELS = ['PENDING', 'VERIFIED', 'REJECTED'] as const
const STATUS_CLASSES = ['pending', 'approved', 'rejected'] as const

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
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const certLabel = (type: string) => CERT_TYPES.find(c => c.id === type)?.label || type
  const certEmoji = (type: string) => CERT_TYPES.find(c => c.id === type)?.emoji || '📄'

  useEffect(() => {
    if (!requestIds || !publicClient || requestIds.length === 0) {
      setRequests([])
      return
    }

  const fetchRequests = async () => {
    setLoading(true)
    const fetched: ServiceRequest[] = []
    // requestIds is now the full array of ServiceRequest objects
    if (Array.isArray(requestIds) && requestIds.length > 0 && 'id' in requestIds[0]) {
      for (const req of requestIds) {
        try {
          fetched.push({
            id: req.id,
            citizen: req.citizen,
            officer: req.assignedOfficer,
            serviceType: req.serviceType,
            status: Number(req.status),
            timestamp: req.timestamp,
            userDoc: req.userDoc,
            adminDoc: req.adminDoc,
            verifiedTimestamp: req.verifiedTimestamp,
            fee: req.escrowAmount,
            rejectionReason: req.rejectionReason,
          })
        } catch (e) {
          console.warn('Failed to process request', req, e)
        }
      }
    } else if (Array.isArray(requestIds)) {
      // Fall back to old behavior if IDs are returned
      for (const id of requestIds) {
        try {
          const result = await publicClient.readContract({
            address: SERVICE_ADDRESS,
            abi: TS_ABI,
            functionName: 'getRequest',
            args: [id as bigint],
          }) as any
          fetched.push({
            id: result.id,
            citizen: result.citizen,
            officer: result.officer,
            serviceType: result.serviceType,
            status: Number(result.status),
            timestamp: result.timestamp,
            userDoc: result.userDoc,
            adminDoc: result.adminDoc,
            verifiedTimestamp: result.verifiedTimestamp,
            fee: result.fee,
            rejectionReason: result.rejectionReason,
          })
        } catch (e) {
          console.warn('Failed to fetch request', id, e)
        }
      }
    }
    fetched.sort((a, b) => Number(b.timestamp) - Number(a.timestamp))
    setRequests(fetched)
    setLoading(false)
  }

    fetchRequests()
  }, [requestIds, publicClient])

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{
        padding: '1.5rem 4rem', display: 'flex',
        justifyContent: 'space-between', alignItems: 'center',
        borderBottom: '1px solid var(--border)',
      }}>
        <Link href="/" className="display-heading" style={{ fontSize: '1.8rem', textDecoration: 'none', color: 'var(--ink)' }}>
          Cert<span style={{ color: 'var(--gold)' }}>Chain</span>
        </Link>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span className="mono-label" style={{ color: 'var(--teal)', border: '1px solid var(--teal)', padding: '0.3rem 0.7rem', borderRadius: '2px' }}>
            👤 Citizen
          </span>
          <ConnectButton />
        </div>
      </header>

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
          <Link href="/apply" style={{
            background: 'var(--ink)', color: 'var(--paper)',
            padding: '0.85rem 1.75rem', borderRadius: '4px', textDecoration: 'none',
            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
            letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
            whiteSpace: 'nowrap',
          }}>
            + Apply for Certificate
          </Link>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '3rem' }}>
          {[
            { label: 'Total Applications', value: requests.length, color: 'var(--ink)' },
            { label: 'Verified', value: requests.filter(r => r.status === 1).length, color: '#2bb55c' },
            { label: 'Pending', value: requests.filter(r => r.status === 0).length, color: 'var(--gold)' },
          ].map(stat => (
            <div key={stat.label} className="card-light" style={{ textAlign: 'center' }}>
              <div className="display-heading" style={{ fontSize: '3rem', color: stat.color, marginBottom: '0.25rem' }}>
                {stat.value}
              </div>
              <div className="mono-label" style={{ color: 'var(--muted)' }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Not connected */}
        {!isConnected && (
          <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Connect your wallet to view applications</p>
            <ConnectButton />
          </div>
        )}

        {/* Loading */}
        {isConnected && loading && (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading your applications from chain...</p>
          </div>
        )}

        {/* Empty state */}
        {isConnected && !loading && requests.length === 0 && (
          <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📋</div>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>No applications yet</p>
            <Link href="/apply" style={{
              background: 'var(--ink)', color: 'var(--paper)',
              padding: '0.75rem 1.5rem', borderRadius: '4px', textDecoration: 'none',
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
              letterSpacing: '0.1em', textTransform: 'uppercase',
            }}>Apply Now →</Link>
          </div>
        )}

        {/* Applications list */}
        {isConnected && !loading && requests.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {requests.map(req => (
              <div key={req.id.toString()} style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                {/* Row */}
                <button
                  onClick={() => setExpanded(expanded === req.id.toString() ? null : req.id.toString())}
                  style={{
                    width: '100%', padding: '1.25rem 1.75rem',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left',
                  }}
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
                    <span className="mono-label" style={{ color: 'var(--muted)' }}>
                      {formatEther(req.fee)} ETH
                    </span>
                    <span
                      className={`mono-label status-${STATUS_CLASSES[req.status]}`}
                      style={{ padding: '0.3rem 0.7rem', borderRadius: '3px' }}
                    >
                      {STATUS_LABELS[req.status]}
                    </span>
                    <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>
                      {expanded === req.id.toString() ? '▲' : '▼'}
                    </span>
                  </div>
                </button>

                {/* Expanded */}
                {expanded === req.id.toString() && (
                  <div style={{
                    padding: '0 1.75rem 1.75rem',
                    borderTop: '1px solid var(--border)',
                    paddingTop: '1.25rem',
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      {req.userDoc && (
                        <InfoBlock
                          label="Submitted Documents (Fileverse)"
                          value={req.userDoc}
                          link={`https://ddocs.new/${req.userDoc}`}
                        />
                      )}
                      {req.adminDoc && (
                        <InfoBlock
                          label="Issued Certificate (Fileverse)"
                          value={req.adminDoc}
                          link={`https://ddocs.new/${req.adminDoc}`}
                          highlight
                        />
                      )}
                      <InfoBlock label="Request ID" value={req.id.toString()} />
                      <InfoBlock
                        label="Assigned Officer"
                        value={`${req.officer.slice(0, 8)}...${req.officer.slice(-6)}`}
                      />
                      {req.rejectionReason && (
                        <InfoBlock label="Rejection Reason" value={req.rejectionReason} error />
                      )}
                    </div>

                    {req.status === 1 && req.adminDoc && (
                      <a
                        href={`https://ddocs.new/${req.adminDoc}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-block', marginTop: '1rem',
                          background: 'var(--teal)', color: '#fff',
                          padding: '0.65rem 1.25rem', borderRadius: '4px', textDecoration: 'none',
                          fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem',
                          letterSpacing: '0.1em', textTransform: 'uppercase',
                        }}
                      >
                        Download Certificate ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function InfoBlock({ label, value, link, highlight, error }: {
  label: string; value: string; link?: string; highlight?: boolean; error?: boolean
}) {
  return (
    <div style={{
      padding: '0.75rem 1rem',
      background: highlight ? 'rgba(43,181,165,0.05)' : error ? 'rgba(255,80,80,0.05)' : 'rgba(0,0,0,0.02)',
      border: `1px solid ${highlight ? 'rgba(43,181,165,0.2)' : error ? 'rgba(255,80,80,0.2)' : 'var(--border)'}`,
      borderRadius: '6px',
    }}>
      <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.4rem' }}>{label}</div>
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" style={{
          fontSize: '0.78rem', color: 'var(--teal)', wordBreak: 'break-all',
          fontFamily: 'JetBrains Mono, monospace',
        }}>{value.length > 30 ? value.slice(0, 30) + '...' : value} ↗</a>
      ) : (
        <div style={{
          fontSize: '0.78rem', color: error ? '#e05050' : 'var(--ink)',
          fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all',
        }}>{value}</div>
      )}
    </div>
  )
}
