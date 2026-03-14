'use client'
import { useState, useEffect } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { formatEther } from 'viem'
import { CERT_TYPES } from '@/lib/wagmi'
import { useApproveRequest, useRejectRequest, useOfficerRequests, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'
import { issueCertDDoc } from '@/lib/fileverse'

const STATUS_LABELS = ['PENDING', 'VERIFIED', 'REJECTED'] as const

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

export default function OfficerDashboard() {
  const { address } = useAccount()
  const publicClient = usePublicClient()
  const { approve, isPending: approving } = useApproveRequest()
  const { reject, isPending: rejecting } = useRejectRequest()

  const { data: requestIds, refetch: refetchIds } = useOfficerRequests(address)
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [loading, setLoading] = useState(false)

  const [selected, setSelected] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectModal, setShowRejectModal] = useState<bigint | null>(null)
  const [processing, setProcessing] = useState<bigint | null>(null)
  const [txError, setTxError] = useState('')

  const certLabel = (type: string) => CERT_TYPES.find(c => c.id === type)?.label || type
  const certEmoji = (type: string) => CERT_TYPES.find(c => c.id === type)?.emoji || '📄'

  // Fetch all requests by ID from publicClient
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

  const pendingRequests = requests.filter(r => r.status === 0)
  const doneRequests = requests.filter(r => r.status !== 0)

  const handleApprove = async (req: ServiceRequest) => {
    if (!address) return
    setProcessing(req.id)
    setTxError('')
    try {
      const ddoc = await issueCertDDoc({
        appId: req.id.toString(),
        citizenAddress: req.citizen,
        officerAddress: address,
        certType: req.serviceType,
        certTypeLabel: certLabel(req.serviceType),
        details: {
          'Certificate Type': certLabel(req.serviceType),
          'Fee Paid': `${formatEther(req.fee)} ETH`,
          'Issued On': new Date().toISOString(),
        },
      })
      await approve(req.id, ddoc.hash)
      await refetchIds()
    } catch (e: any) {
      setTxError(e?.shortMessage || e?.message || 'Approval failed')
    }
    setProcessing(null)
  }

  const handleReject = async (req: ServiceRequest) => {
    if (!rejectReason.trim()) return
    setProcessing(req.id)
    setTxError('')
    try {
      await reject(req.id, rejectReason)
      setShowRejectModal(null)
      setRejectReason('')
      await refetchIds()
    } catch (e: any) {
      setTxError(e?.shortMessage || e?.message || 'Rejection failed')
    }
    setProcessing(null)
  }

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
          <span className="mono-label" style={{ color: 'var(--rust)', border: '1px solid var(--rust)', padding: '0.3rem 0.7rem', borderRadius: '2px' }}>
            🏛 Officer
          </span>
          <ConnectButton />
        </div>
      </header>

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '4rem 2rem' }}>
        <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Officer Dashboard</div>
        <h1 className="display-heading" style={{ fontSize: '3.5rem', marginBottom: '0.5rem' }}>Review Queue</h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '3rem' }}>
          Approve or reject applications. Your payment is released automatically on approval.
        </p>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '3rem' }}>
          {[
            { label: 'Pending Review', value: requests.filter(r => r.status === 0).length, color: 'var(--gold)' },
            { label: 'Approved', value: requests.filter(r => r.status === 1).length, color: '#2bb55c' },
            { label: 'Rejected', value: requests.filter(r => r.status === 2).length, color: '#e05050' },
          ].map(s => (
            <div key={s.label} className="card-light" style={{ textAlign: 'center' }}>
              <div className="display-heading" style={{ fontSize: '3rem', color: s.color, marginBottom: '0.25rem' }}>{s.value}</div>
              <div className="mono-label" style={{ color: 'var(--muted)' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tx error */}
        {txError && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.5rem', background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '6px', color: '#e05050', fontSize: '0.82rem' }}>
            {txError}
          </div>
        )}

        {/* Wallet not connected */}
        {!address && (
          <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Connect your wallet to see your queue</p>
            <ConnectButton />
          </div>
        )}

        {/* Loading */}
        {address && loading && (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading applications from chain...</p>
          </div>
        )}

        {/* Pending Applications */}
        {address && !loading && pendingRequests.length === 0 && doneRequests.length === 0 && (
          <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>No applications assigned to your address yet.</p>
          </div>
        )}

        {address && !loading && pendingRequests.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '3rem' }}>
            {pendingRequests.map(req => (
              <div key={req.id.toString()} style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                {/* Header */}
                <div style={{
                  padding: '1.25rem 1.75rem',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  borderBottom: '1px solid var(--border)',
                  background: selected === req.id.toString() ? 'rgba(0,0,0,0.02)' : 'transparent',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '1.5rem' }}>{certEmoji(req.serviceType)}</span>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{certLabel(req.serviceType)}</div>
                      <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.2rem' }}>
                        {req.citizen.slice(0, 8)}...{req.citizen.slice(-6)} · {new Date(Number(req.timestamp) * 1000).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className="mono-label status-pending" style={{ padding: '0.3rem 0.7rem', borderRadius: '3px' }}>
                      {formatEther(req.fee)} ETH locked
                    </span>
                    <button
                      onClick={() => setSelected(selected === req.id.toString() ? null : req.id.toString())}
                      style={{
                        padding: '0.5rem 1rem', background: 'var(--ink)', color: 'var(--paper)',
                        border: 'none', borderRadius: '4px', cursor: 'pointer',
                        fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem',
                        letterSpacing: '0.1em', textTransform: 'uppercase',
                      }}
                    >
                      {selected === req.id.toString() ? 'Collapse' : 'Review →'}
                    </button>
                  </div>
                </div>

                {/* Expanded review panel */}
                {selected === req.id.toString() && (
                  <div style={{ padding: '1.75rem' }}>
                    {/* Fileverse doc */}
                    <div style={{
                      padding: '1rem 1.25rem', marginBottom: '1.5rem',
                      background: 'rgba(126,184,247,0.06)', border: '1px solid rgba(126,184,247,0.2)',
                      borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    }}>
                      <div>
                        <div className="mono-label" style={{ color: '#7eb8f7', marginBottom: '0.3rem' }}>🔒 Fileverse Encrypted Document</div>
                        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', color: 'var(--muted)' }}>
                          {req.userDoc || 'No document hash'}
                        </div>
                      </div>
                      {req.userDoc && (
                        <a
                          href={`https://ddocs.new/${req.userDoc}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            padding: '0.6rem 1.2rem', background: '#1a1a2e', color: '#7eb8f7',
                            borderRadius: '4px', textDecoration: 'none', whiteSpace: 'nowrap',
                            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem',
                            letterSpacing: '0.1em', textTransform: 'uppercase',
                          }}
                        >
                          Open in Fileverse ↗
                        </a>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                      <InfoItem label="Citizen Address" value={req.citizen} />
                      <InfoItem label="Request ID" value={req.id.toString()} />
                      <InfoItem label="Certificate Type" value={certLabel(req.serviceType)} />
                      <InfoItem label="Fee in Escrow" value={`${formatEther(req.fee)} ETH`} />
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <button
                        onClick={() => handleApprove(req)}
                        disabled={processing === req.id}
                        style={{
                          flex: 1, padding: '1rem',
                          background: processing === req.id ? 'var(--border)' : '#1a2e1a',
                          color: '#7bf796', border: '1px solid rgba(123,247,150,0.3)',
                          borderRadius: '4px', cursor: processing === req.id ? 'not-allowed' : 'pointer',
                          fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
                          letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
                        }}
                      >
                        {processing === req.id && approving ? '⏳ Confirming...' : '✅ Approve & Release Payment'}
                      </button>
                      <button
                        onClick={() => { setShowRejectModal(req.id); setTxError('') }}
                        disabled={processing === req.id}
                        style={{
                          flex: 1, padding: '1rem',
                          background: '#2e1a1a', color: '#f7a87b',
                          border: '1px solid rgba(247,168,123,0.3)',
                          borderRadius: '4px', cursor: 'pointer',
                          fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
                          letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
                        }}
                      >
                        ❌ Reject & Refund Citizen
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Recent activity */}
        {address && !loading && doneRequests.length > 0 && (
          <div style={{ marginTop: '3rem' }}>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Recent Activity</div>
            {doneRequests.map(req => (
              <div key={req.id.toString()} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '0.75rem 1rem', marginBottom: '0.5rem',
                border: '1px solid var(--border)', borderRadius: '6px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span>{certEmoji(req.serviceType)}</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem' }}>
                    {certLabel(req.serviceType)} · {req.citizen.slice(0, 8)}...{req.citizen.slice(-4)}
                  </span>
                </div>
                <span
                  className={`mono-label status-${req.status === 1 ? 'approved' : 'rejected'}`}
                  style={{ padding: '0.2rem 0.5rem', borderRadius: '3px' }}
                >
                  {STATUS_LABELS[req.status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {showRejectModal !== null && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500,
          padding: '2rem',
        }}>
          <div className="card-dark" style={{ maxWidth: '480px', width: '100%' }}>
            <div className="display-heading" style={{ fontSize: '2rem', color: '#f7a87b', marginBottom: '1rem' }}>
              Reject Application
            </div>
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
              Provide a clear reason. This will be stored on-chain and the citizen's fee will be automatically refunded.
            </p>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="e.g. Income documents are incomplete. Please resubmit with the last 3 months' salary slips."
              style={{
                width: '100%', padding: '0.85rem', height: '120px',
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: '6px', color: 'var(--paper)', fontSize: '0.85rem',
                outline: 'none', resize: 'vertical', fontFamily: 'DM Sans, sans-serif',
                marginBottom: '1.5rem',
              }}
            />
            {txError && (
              <div style={{ marginBottom: '1rem', color: '#e05050', fontSize: '0.82rem' }}>{txError}</div>
            )}
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => { setShowRejectModal(null); setRejectReason(''); setTxError('') }}
                style={{
                  flex: 1, padding: '0.85rem', background: 'rgba(255,255,255,0.08)',
                  color: 'var(--paper)', border: 'none', borderRadius: '4px', cursor: 'pointer',
                  fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
                  letterSpacing: '0.1em', textTransform: 'uppercase',
                }}
              >Cancel</button>
              <button
                onClick={() => {
                  const req = requests.find(r => r.id === showRejectModal)
                  if (req) handleReject(req)
                }}
                disabled={!rejectReason.trim() || processing !== null}
                style={{
                  flex: 1, padding: '0.85rem',
                  background: rejectReason.trim() ? '#2e1a1a' : 'rgba(255,255,255,0.05)',
                  color: '#f7a87b', border: 'none', borderRadius: '4px', cursor: 'pointer',
                  fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem',
                  letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600,
                }}
              >
                {rejecting ? '⏳ Confirming...' : 'Confirm Rejection & Refund →'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>{label}</div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>{value}</div>
    </div>
  )
}
