'use client'
import { useState, useEffect, useRef } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import { formatEther } from 'viem'
import { CERT_TYPES } from '@/lib/wagmi'
import { useApproveRequest, useRejectRequest, useOfficerRequests, TS_ABI, SERVICE_ADDRESS } from '@/hooks/useTransparentService'
import { generateCertificatePNG, downloadCertificateAsPdf, CertificateData } from '@/lib/generateCertificate'

// ── Types ─────────────────────────────────────────────────────────────────────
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

// Certificate-type specific form fields
const CERT_FIELDS: Record<string, { label: string; key: string; placeholder?: string }[]> = {
  income: [
    { label: 'Annual Income (e.g. Rs. 4,50,000)', key: 'Annual Income', placeholder: 'Rs. 4,50,000' },
    { label: 'Financial Year', key: 'Financial Year', placeholder: '2025-2026' },
    { label: 'Residential Address', key: 'Residential Address', placeholder: 'Village/Town, District, State' },
  ],
  caste: [
    { label: 'Caste Name', key: 'Caste', placeholder: 'e.g. Yadav, Kurmi, Rajput...' },
    { label: 'Category (SC / ST / OBC / General)', key: 'Category', placeholder: 'OBC' },
    { label: 'Sub-Caste (if applicable)', key: 'Sub-Caste', placeholder: 'Leave blank if none' },
  ],
  liquor: [
    { label: 'Business / Establishment Name', key: 'Business Name', placeholder: 'e.g. Sharma Wines & Spirits' },
    { label: 'Business Address', key: 'Business Address', placeholder: 'Full address of premises' },
    { label: 'Licence Type', key: 'Licence Type', placeholder: 'e.g. FL-1 / FL-2 / CL-3' },
    { label: 'Validity Period', key: 'Validity Period', placeholder: 'e.g. 01/04/2025 – 31/03/2026' },
  ],
  driving: [
    { label: 'Date of Birth (DD/MM/YYYY)', key: 'Date of Birth', placeholder: '01/01/1995' },
    { label: 'Blood Group', key: 'Blood Group', placeholder: 'e.g. B+' },
    { label: 'Vehicle Class', key: 'Vehicle Class', placeholder: 'e.g. LMV / MCWG / HMV' },
    { label: 'Validity (Non-Transport)', key: 'Validity', placeholder: 'e.g. Valid till 01/01/2045' },
  ],
}

// Relation label per cert type for "fatherName" field
const RELATION_LABEL: Record<string, string> = {
  income:  "Father's / Husband's Name",
  caste:   "Father's Name",
  liquor:  "Owner / Authorised Signatory Name",
  driving: "Father's Name",
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function OfficerDashboard() {
  const { address } = useAccount()
  const publicClient = usePublicClient()
  const { approve, isPending: approving } = useApproveRequest()
  const { reject, isPending: rejecting } = useRejectRequest()

  const { data: requestIds, refetch: refetchIds } = useOfficerRequests(address)
  const [requests, setRequests]   = useState<ServiceRequest[]>([])
  const [loading, setLoading]     = useState(false)
  const [selected, setSelected]   = useState<string | null>(null)
  const [processing, setProcessing] = useState<bigint | null>(null)
  const [txError, setTxError]     = useState('')

  // Reject modal
  const [showRejectModal, setShowRejectModal]   = useState<bigint | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  // Cert-details modal (shown before approval)
  const [approveModal, setApproveModal]   = useState<ServiceRequest | null>(null)
  const [citizenName, setCitizenName]     = useState('')
  const [fatherName, setFatherName]       = useState('')
  const [certFieldValues, setCertFieldValues] = useState<Record<string, string>>({})
  const [successAlert, setSuccessAlert]   = useState<{ name: string; type: string; txHash: string } | null>(null)

  const certLabel = (t: string) => CERT_TYPES.find(c => c.id === t)?.label || t

  // Auto-refresh records every 10s
  useEffect(() => {
    if (!address) return
    const id = setInterval(() => { refetchIds() }, 10000)
    return () => clearInterval(id)
  }, [address, refetchIds])

  // Fetch requests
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


  // Open cert-details modal
  const openApproveModal = (req: ServiceRequest) => {
    setCitizenName('')
    setFatherName('')
    const fields = CERT_FIELDS[req.serviceType] || []
    const init: Record<string, string> = {}
    fields.forEach(f => { init[f.key] = '' })
    setCertFieldValues(init)
    setApproveModal(req)
    setTxError('')
  }

  // Submit approval with cert details
  const handleApprove = async () => {
    if (!address || !approveModal) return
    if (!citizenName.trim()) { setTxError('Citizen name is required.'); return }

    setProcessing(approveModal.id)
    setTxError('')
    try {
      const certRecord = JSON.stringify({
        certType:       approveModal.serviceType,
        certTypeLabel:  certLabel(approveModal.serviceType),
        citizenName:    citizenName.trim(),
        fatherName:     fatherName.trim() || undefined,
        citizen:        approveModal.citizen,
        officer:        address,
        issuedOn:       new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
        feePaid:        `${formatEther(approveModal.fee)} ETH`,
        blockchain:     'Ethereum Sepolia',
        ...certFieldValues,
      })

      const txHash = await approve(approveModal.id, certRecord)
      const approved = { name: citizenName.trim(), type: certLabel(approveModal.serviceType), txHash: txHash || '' }
      setApproveModal(null)
      await refetchIds()
      setSuccessAlert(approved)
      setTimeout(() => setSuccessAlert(null), 8000)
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

  const pendingRequests = requests.filter(r => r.status === 0)
  const doneRequests    = requests.filter(r => r.status !== 0)

  // userDoc is now a SHA-256 hash stored on-chain — no external link
  const docLink = (_userDoc: string) => null

  return (
    <div style={{ minHeight: '100vh' }}>
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '4rem 2rem' }}>
        <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Officer Dashboard</div>
        <h1 className="display-heading" style={{ fontSize: '3.5rem', marginBottom: '2rem' }}>Review Queue</h1>

        {txError && !approveModal && !showRejectModal && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.5rem', background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '6px', color: '#e05050', fontSize: '0.82rem' }}>
            {txError}
          </div>
        )}

        {!address && (
          <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <p className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Connect your wallet to see your queue</p>
            <ConnectButton />
          </div>
        )}

        {address && loading && (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading applications from chain...</p>
          </div>
        )}

        {address && !loading && pendingRequests.length === 0 && doneRequests.length === 0 && (
          <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
            <p className="mono-label" style={{ color: 'var(--muted)' }}>No applications assigned to your address yet.</p>
          </div>
        )}

        {/* Pending queue */}
        {address && !loading && pendingRequests.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '3rem' }}>
            {pendingRequests.map(req => (
              <div key={req.id.toString()} style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                {/* Card header */}
                <div style={{ padding: '1.25rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: selected === req.id.toString() ? '1px solid var(--border)' : 'none', background: selected === req.id.toString() ? 'rgba(0,0,0,0.02)' : 'transparent' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div>
                      <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{certLabel(req.serviceType)}</div>
                      <div className="mono-label" style={{ color: 'var(--muted)', marginTop: '0.2rem' }}>
                        {req.citizen.slice(0, 8)}...{req.citizen.slice(-6)} · {new Date(Number(req.timestamp) * 1000).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className="mono-label status-pending" style={{ padding: '0.3rem 0.7rem', borderRadius: '3px' }}>
                      {formatEther(req.fee)} ETH locked
                    </span>
                    <button
                      onClick={() => setSelected(selected === req.id.toString() ? null : req.id.toString())}
                      style={{ padding: '0.5rem 1rem', background: 'var(--ink)', color: 'var(--paper)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}
                    >
                      {selected === req.id.toString() ? 'Collapse' : 'Review →'}
                    </button>
                  </div>
                </div>

                {/* Expanded panel */}
                {selected === req.id.toString() && (
                  <div style={{ padding: '1.75rem' }}>
                    {/* Step 1 */}
                    <div style={{ marginBottom: '1.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                        <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: '#7eb8f7', color: '#0a0a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', fontWeight: 700, flexShrink: 0 }}>1</div>
                        <div className="mono-label" style={{ color: '#7eb8f7' }}>Review Citizen Documents</div>
                      </div>
                      <div style={{ padding: '1.25rem', background: 'rgba(126,184,247,0.06)', border: '1px solid rgba(126,184,247,0.2)', borderRadius: '8px', marginBottom: '1rem' }}>
                        <div className="mono-label" style={{ color: '#7eb8f7', marginBottom: '0.5rem' }}>Submitted Document Hash</div>
                        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.68rem', color: 'var(--muted)', wordBreak: 'break-all', padding: '0.5rem 0.75rem', background: 'rgba(0,0,0,0.15)', borderRadius: '4px' }}>
                          {req.userDoc || 'No document reference'}
                        </div>
                        <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.85rem', background: 'rgba(126,184,247,0.08)', borderRadius: '4px', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', color: 'rgba(126,184,247,0.7)' }}>
                          SHA-256 fingerprint of citizen-submitted files, stored on-chain as proof of submission.
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <InfoItem label="Citizen Address" value={req.citizen} />
                        <InfoItem label="Request ID" value={`#${req.id.toString()}`} />
                        <InfoItem label="Certificate Type" value={certLabel(req.serviceType)} />
                        <InfoItem label="Fee in Escrow" value={`${formatEther(req.fee)} ETH`} />
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', marginBottom: '1.75rem' }} />

                    {/* Step 2 */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                        <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: 'var(--muted)', color: 'var(--paper)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', fontWeight: 700, flexShrink: 0 }}>2</div>
                        <div className="mono-label" style={{ color: 'var(--muted)' }}>Take Action</div>
                      </div>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <button
                          onClick={() => openApproveModal(req)}
                          disabled={processing === req.id}
                          style={{ flex: 1, padding: '1rem', background: processing === req.id ? 'var(--border)' : '#1a2e1a', color: '#7bf796', border: '1px solid rgba(123,247,150,0.3)', borderRadius: '6px', cursor: processing === req.id ? 'not-allowed' : 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}
                        >
                          Approve & Issue Certificate
                        </button>
                        <button
                          onClick={() => { setShowRejectModal(req.id); setTxError('') }}
                          disabled={processing === req.id}
                          style={{ flex: 1, padding: '1rem', background: '#2e1a1a', color: '#f7a87b', border: '1px solid rgba(247,168,123,0.3)', borderRadius: '6px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}
                        >
                          Reject & Refund Citizen
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Done requests summary */}
        {address && !loading && doneRequests.length > 0 && (
          <div>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '1rem' }}>Processed Requests</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {doneRequests.map(req => (
                <div key={req.id.toString()} style={{ padding: '1rem 1.5rem', border: '1px solid var(--border)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '0.85rem' }}>{certLabel(req.serviceType)}</span>
                    <span className="mono-label" style={{ color: 'var(--muted)', fontSize: '0.65rem' }}>#{req.id.toString()}</span>
                  </div>
                  <span className="mono-label" style={{ padding: '0.25rem 0.65rem', borderRadius: '3px', background: req.status === 2 ? 'rgba(43,181,92,0.12)' : 'rgba(224,80,80,0.1)', color: req.status === 2 ? '#2bb55c' : '#e05050', border: `1px solid ${req.status === 2 ? 'rgba(43,181,92,0.3)' : 'rgba(224,80,80,0.2)'}` }}>
                    {req.status === 2 ? 'ISSUED' : 'REJECTED'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Certificate Details Modal ─────────────────────────────────────────── */}
      {approveModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500, padding: '1.5rem', overflowY: 'auto' }}>
          <div style={{ background: 'var(--paper)', borderRadius: '10px', maxWidth: '560px', width: '100%', padding: '2.5rem', border: '1px solid var(--border)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>Step 2 of 2</div>
            <div className="display-heading" style={{ fontSize: '2rem', color: 'var(--ink)', marginBottom: '0.5rem' }}>
              Certificate Details
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '1.75rem', lineHeight: 1.6 }}>
              Fill in the citizen's details. These will be printed on the official certificate document.
            </p>

            {/* Cert type label */}
            <div style={{ padding: '0.6rem 1rem', background: 'rgba(201,168,76,0.07)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: '6px', marginBottom: '1.5rem', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.72rem', color: 'var(--gold)' }}>
              {certLabel(approveModal.serviceType).toUpperCase()}  ·  Request #{approveModal.id.toString()}
            </div>

            {/* Common fields */}
            <div style={{ marginBottom: '1rem' }}>
              <label style={labelStyle}>Citizen's Full Name *</label>
              <input
                value={citizenName}
                onChange={e => setCitizenName(e.target.value)}
                placeholder="Full name as it should appear on certificate"
                style={inputStyle}
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={labelStyle}>{RELATION_LABEL[approveModal.serviceType] || "Father's Name"}</label>
              <input
                value={fatherName}
                onChange={e => setFatherName(e.target.value)}
                placeholder="Full name"
                style={inputStyle}
              />
            </div>

            {/* Type-specific fields */}
            {(CERT_FIELDS[approveModal.serviceType] || []).map(field => (
              <div key={field.key} style={{ marginBottom: '1rem' }}>
                <label style={labelStyle}>{field.label}</label>
                <input
                  value={certFieldValues[field.key] || ''}
                  onChange={e => setCertFieldValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                  placeholder={field.placeholder}
                  style={inputStyle}
                />
              </div>
            ))}

            {txError && (
              <div style={{ marginBottom: '1rem', padding: '0.65rem 0.9rem', background: 'rgba(255,80,80,0.07)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '5px', color: '#c04040', fontSize: '0.8rem' }}>
                {txError}
              </div>
            )}

            {/* PDF preview button */}
            {citizenName.trim() && approveModal && (
              <button
                onClick={() => {
                  const knownKeys = new Set(['certType', 'certTypeLabel', 'citizenName', 'fatherName', 'citizen', 'officer', 'issuedOn', 'feePaid', 'blockchain'])
                  const details: Record<string, string> = {}
                  for (const [k, v] of Object.entries(certFieldValues)) {
                    if (!knownKeys.has(k) && v) details[k] = v
                  }
                  const preview: CertificateData = {
                    certType: approveModal.serviceType,
                    certTypeLabel: certLabel(approveModal.serviceType),
                    citizenName: citizenName.trim(),
                    fatherName: fatherName.trim() || undefined,
                    citizenAddress: approveModal.citizen,
                    officerAddress: address || '0x',
                    appId: approveModal.id.toString(),
                    issuedAt: new Date().toISOString(),
                    details,
                  }
                  downloadCertificateAsPdf(preview, `${certLabel(approveModal.serviceType).replace(/\s+/g, '_')}_preview.pdf`)
                }}
                style={{ width: '100%', padding: '0.7rem', marginTop: '1rem', background: 'rgba(201,168,76,0.08)', color: 'var(--gold)', border: '1px solid rgba(201,168,76,0.25)', borderRadius: '4px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}
              >
                ⬇ Preview Certificate PDF
              </button>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button
                onClick={() => { setApproveModal(null); setTxError('') }}
                style={{ flex: 1, padding: '0.85rem', background: 'transparent', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: '4px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}
              >
                Cancel
              </button>
              <button
                onClick={handleApprove}
                disabled={!citizenName.trim() || processing !== null}
                style={{ flex: 2, padding: '0.85rem', background: !citizenName.trim() || processing !== null ? 'var(--border)' : '#1a2e1a', color: '#7bf796', border: '1px solid rgba(123,247,150,0.3)', borderRadius: '4px', cursor: !citizenName.trim() || processing !== null ? 'not-allowed' : 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}
              >
                {processing !== null ? 'Issuing on blockchain...' : 'Issue Certificate →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reject Modal ─────────────────────────────────────────────────────── */}
      {showRejectModal !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 500, padding: '2rem' }}>
          <div className="card-dark" style={{ maxWidth: '480px', width: '100%' }}>
            <div className="display-heading" style={{ fontSize: '2rem', color: '#f7a87b', marginBottom: '1rem' }}>Reject Application</div>
            <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
              Provide a clear reason. This will be stored on-chain and the citizen's fee will be automatically refunded.
            </p>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="e.g. Income documents are incomplete. Please resubmit with the last 3 months' salary slips."
              style={{ width: '100%', padding: '0.85rem', height: '120px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', color: 'var(--paper)', fontSize: '0.85rem', outline: 'none', resize: 'vertical', fontFamily: 'DM Sans, sans-serif', marginBottom: '1.5rem', boxSizing: 'border-box' }}
            />
            {txError && <div style={{ marginBottom: '1rem', color: '#e05050', fontSize: '0.82rem' }}>{txError}</div>}
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => { setShowRejectModal(null); setRejectReason(''); setTxError('') }}
                style={{ flex: 1, padding: '0.85rem', background: 'rgba(255,255,255,0.08)', color: 'var(--paper)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}
              >
                Cancel
              </button>
              <button
                onClick={() => { const r = requests.find(r => r.id === showRejectModal); if (r) handleReject(r) }}
                disabled={!rejectReason.trim() || processing !== null}
                style={{ flex: 1, padding: '0.85rem', background: rejectReason.trim() ? '#2e1a1a' : 'rgba(255,255,255,0.05)', color: '#f7a87b', border: 'none', borderRadius: '4px', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}
              >
                {rejecting ? 'Confirming...' : 'Confirm Rejection →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Alert */}
      {successAlert && (
        <div style={{
          position: 'fixed', top: '1.5rem', right: '1.5rem', zIndex: 9999,
          background: '#0f1f0f', border: '1px solid rgba(123,247,150,0.35)',
          borderRadius: '10px', padding: '1.25rem 1.5rem',
          display: 'flex', alignItems: 'flex-start', gap: '1rem',
          boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
          animation: 'slideIn 0.35s cubic-bezier(0.16,1,0.3,1)',
          maxWidth: '360px',
        }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0,
            background: 'rgba(123,247,150,0.15)', border: '1px solid rgba(123,247,150,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7bf796" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.72rem', color: '#7bf796', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '0.3rem' }}>
              Certificate Issued
            </div>
            <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.8)', fontFamily: 'DM Sans, sans-serif', marginBottom: '0.6rem' }}>
              {successAlert.type} issued to <strong>{successAlert.name}</strong> and recorded on-chain.
            </div>
            {successAlert.txHash && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.62rem', color: 'rgba(255,255,255,0.35)' }}>TX</span>
                <a
                  href={`https://sepolia.etherscan.io/tx/${successAlert.txHash}`}
                  target="_blank" rel="noopener noreferrer"
                  style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem', color: '#7eb8f7', textDecoration: 'none', borderBottom: '1px solid rgba(126,184,247,0.3)', wordBreak: 'break-all' }}
                >
                  {successAlert.txHash.slice(0, 12)}...{successAlert.txHash.slice(-8)}
                </a>
                <button onClick={() => navigator.clipboard.writeText(successAlert.txHash)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', fontSize: '0.7rem', padding: 0, flexShrink: 0 }}>
                  ⧉
                </button>
              </div>
            )}
          </div>
          <button onClick={() => setSuccessAlert(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.3)', fontSize: '1rem', lineHeight: 1, padding: '0', marginLeft: 'auto', flexShrink: 0 }}>×</button>
        </div>
      )}
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: 'JetBrains Mono, monospace',
  fontSize: '0.68rem',
  color: 'var(--muted)',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  marginBottom: '0.4rem',
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem 0.9rem',
  border: '1px solid var(--border)',
  borderRadius: '5px',
  fontSize: '0.9rem',
  color: 'var(--ink)',
  background: 'transparent',
  outline: 'none',
  fontFamily: 'DM Sans, sans-serif',
  boxSizing: 'border-box',
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.3rem' }}>{label}</div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>{value}</div>
    </div>
  )
}
