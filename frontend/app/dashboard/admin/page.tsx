'use client'
import { useState, useEffect } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { CERT_TYPES, SERVICE_ADDRESS, MAIN_ADMIN_ADDRESS } from '@/lib/wagmi'
import {
  useVerifyOfficer,
  useOfficerList,
  TS_ABI,
} from '@/hooks/useTransparentService'

interface OfficerData {
  address: `0x${string}`
  registered: boolean
  verified: boolean
  registeredAt: bigint
  verifiedAt: bigint
}

export default function AdminDashboard() {
  const { address, isConnected } = useAccount()
  const publicClient = usePublicClient()
  const { verifyOfficer, isPending: verifyPending } = useVerifyOfficer()

  const { data: officerAddresses, refetch: refetchOfficers } = useOfficerList()
  const [officers, setOfficers] = useState<OfficerData[]>([])
  const [loading, setLoading] = useState(false)

  const [activeTab, setActiveTab] = useState<'pending' | 'active'>('pending')
  const [txError, setTxError] = useState('')
  const [txSuccess, setTxSuccess] = useState('')
  const [processingAddr, setProcessingAddr] = useState<string | null>(null)

  const isAdmin = address?.toLowerCase() === MAIN_ADMIN_ADDRESS?.toLowerCase()

  // Fetch officer details from chain
  useEffect(() => {
    if (!officerAddresses || !publicClient || officerAddresses.length === 0) {
      setOfficers([])
      return
    }

    const fetchOfficers = async () => {
      setLoading(true)
      const results: OfficerData[] = []
      for (const addr of officerAddresses) {
        try {
          const result = await publicClient.readContract({
            address: SERVICE_ADDRESS,
            abi: TS_ABI,
            functionName: 'getOfficer',
            args: [addr],
          })
          if (result && 'registered' in result) {
            results.push({
              address: addr as `0x${string}`,
              registered: result.registered,
              verified: result.verified,
              registeredAt: result.registeredAt,
              verifiedAt: result.verifiedAt,
            })
          }
        } catch (e) {
          console.warn('Failed to read officer', addr, e)
        }
      }
      setOfficers(results)
      setLoading(false)
    }

    fetchOfficers()
  }, [officerAddresses, publicClient])

  const pendingOfficers = officers.filter(o => o.registered && !o.verified)
  const activeOfficers = officers.filter(o => o.verified)

  const handleVerify = async (officerAddr: `0x${string}`, approve: boolean) => {
    setProcessingAddr(officerAddr)
    setTxError('')
    setTxSuccess('')
    try {
      await verifyOfficer(officerAddr, approve)
      setTxSuccess(`Officer ${officerAddr.slice(0, 8)}... ${approve ? 'approved' : 'rejected'} successfully.`)
      await refetchOfficers()
    } catch (e: any) {
      setTxError(e?.shortMessage || e?.message || 'Transaction failed')
    }
    setProcessingAddr(null)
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
          <span className="mono-label" style={{ color: 'var(--gold)', border: '1px solid var(--gold)', padding: '0.3rem 0.7rem', borderRadius: '2px' }}>
            🔐 Admin
          </span>
          <ConnectButton />
        </div>
      </header>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '4rem 2rem' }}>
        <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Admin Dashboard</div>
        <h1 className="display-heading" style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>Control Panel</h1>

        {/* Admin identity check */}
        {isConnected && !isAdmin && (
          <div style={{
            padding: '1rem 1.25rem', marginBottom: '2rem',
            background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.25)',
            borderRadius: '8px',
          }}>
            <p style={{ color: '#e05050', fontSize: '0.85rem', fontFamily: 'JetBrains Mono, monospace' }}>
              ⚠ Connected address ({address?.slice(0, 8)}...) is not the main admin.
              Admin address: {MAIN_ADMIN_ADDRESS?.slice(0, 8)}...{MAIN_ADMIN_ADDRESS?.slice(-6)}
            </p>
          </div>
        )}
        {isConnected && isAdmin && (
          <div style={{
            padding: '0.75rem 1rem', marginBottom: '2rem',
            background: 'rgba(123,247,150,0.06)', border: '1px solid rgba(123,247,150,0.2)',
            borderRadius: '6px',
          }}>
            <span className="mono-label" style={{ color: '#7bf796' }}>
              Authenticated as main admin: {address?.slice(0, 6)}...{address?.slice(-4)}
            </span>
          </div>
        )}

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '3rem' }}>
          {[
            { label: 'Pending Officers', value: pendingOfficers.length, color: 'var(--gold)' },
            { label: 'Active Officers', value: activeOfficers.length, color: 'var(--teal)' },
            { label: 'Total Registered', value: officers.length, color: 'var(--ink)' },
            { label: 'Contract', value: `${SERVICE_ADDRESS.slice(0, 6)}...`, color: 'var(--muted)' },
          ].map(s => (
            <div key={s.label} className="card-light" style={{ textAlign: 'center' }}>
              <div className="display-heading" style={{ fontSize: '2.5rem', color: s.color, marginBottom: '0.25rem' }}>{s.value}</div>
              <div className="mono-label" style={{ color: 'var(--muted)', fontSize: '0.55rem' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tx feedback */}
        {txError && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.5rem', background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)', borderRadius: '6px', color: '#e05050', fontSize: '0.82rem' }}>
            {txError}
          </div>
        )}
        {txSuccess && (
          <div style={{ padding: '0.75rem 1rem', marginBottom: '1.5rem', background: 'rgba(123,247,150,0.08)', border: '1px solid rgba(123,247,150,0.2)', borderRadius: '6px', color: '#7bf796', fontSize: '0.82rem' }}>
            {txSuccess}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', marginBottom: '2.5rem' }}>
          {([
            { id: 'pending', label: `Pending Officers (${pendingOfficers.length})` },
            { id: 'active', label: `Active Officers (${activeOfficers.length})` },
          ] as const).map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setTxError(''); setTxSuccess('') }}
              style={{
                padding: '0.85rem 1.5rem', background: 'none', border: 'none', cursor: 'pointer',
                fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem',
                letterSpacing: '0.1em', textTransform: 'uppercase',
                color: activeTab === tab.id ? 'var(--ink)' : 'var(--muted)',
                borderBottom: activeTab === tab.id ? '2px solid var(--gold)' : '2px solid transparent',
                marginBottom: '-1px', fontWeight: activeTab === tab.id ? 600 : 400,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── PENDING OFFICERS ── */}
        {activeTab === 'pending' && (
          <>
            {loading && (
              <div style={{ textAlign: 'center', padding: '2rem' }}>
                <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading officers from chain...</p>
              </div>
            )}
            {!loading && pendingOfficers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
                <p className="mono-label" style={{ color: 'var(--muted)' }}>No pending officer registrations</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {pendingOfficers.map(officer => (
                  <div key={officer.address} className="card-light">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start' }}>
                        <div style={{
                          width: '48px', height: '48px', borderRadius: '50%',
                          background: 'rgba(201,168,76,0.15)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem',
                          flexShrink: 0,
                        }}>
                          🏛
                        </div>
                        <div>
                          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 500, fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                            {officer.address}
                          </div>
                          <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.4rem' }}>
                            Registered: {new Date(Number(officer.registeredAt) * 1000).toLocaleString()}
                          </div>
                          <span className="mono-label" style={{
                            padding: '0.2rem 0.5rem', background: 'rgba(201,168,76,0.1)',
                            border: '1px solid rgba(201,168,76,0.2)', borderRadius: '3px', color: 'var(--gold)',
                          }}>Pending Approval</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <button
                          onClick={() => handleVerify(officer.address, false)}
                          disabled={processingAddr === officer.address || !isAdmin}
                          style={{
                            padding: '0.6rem 1rem', background: 'transparent',
                            border: '1px solid rgba(255,80,80,0.3)', color: '#e05050',
                            borderRadius: '4px', cursor: 'pointer',
                            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.6rem',
                            letterSpacing: '0.08em', textTransform: 'uppercase',
                          }}
                        >
                          {processingAddr === officer.address ? '⏳' : 'Reject'}
                        </button>
                        <button
                          onClick={() => handleVerify(officer.address, true)}
                          disabled={processingAddr === officer.address || !isAdmin}
                          style={{
                            padding: '0.6rem 1.25rem',
                            background: isAdmin ? 'var(--ink)' : 'var(--border)',
                            color: isAdmin ? 'var(--paper)' : 'var(--muted)',
                            border: 'none', borderRadius: '4px', cursor: isAdmin ? 'pointer' : 'not-allowed',
                            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.6rem',
                            letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600,
                          }}
                        >
                          {processingAddr === officer.address && verifyPending ? '⏳ Signing...' : 'Approve Officer'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── ACTIVE OFFICERS ── */}
        {activeTab === 'active' && (
          <>
            {loading && (
              <div style={{ textAlign: 'center', padding: '2rem' }}>
                <p className="mono-label" style={{ color: 'var(--muted)' }}>Loading officers from chain...</p>
              </div>
            )}
            {!loading && activeOfficers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', border: '1px dashed var(--border)', borderRadius: '8px' }}>
                <p className="mono-label" style={{ color: 'var(--muted)' }}>No active officers yet</p>
              </div>
            ) : (
              activeOfficers.map(officer => (
                <div key={officer.address} className="card-light" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 500, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                      {officer.address}
                    </div>
                    <div className="mono-label" style={{ color: 'var(--muted)' }}>
                      Verified: {new Date(Number(officer.verifiedAt) * 1000).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <code style={{ fontSize: '0.7rem', background: 'rgba(123,247,150,0.1)', color: '#2bb55c', padding: '0.2rem 0.5rem', borderRadius: '3px', border: '1px solid rgba(123,247,150,0.2)' }}>
                      verified
                    </code>
                    <button
                      onClick={() => handleVerify(officer.address, false)}
                      disabled={processingAddr === officer.address || !isAdmin}
                      style={{
                        padding: '0.5rem 1rem', background: 'transparent',
                        border: '1px solid rgba(255,80,80,0.3)', color: '#e05050',
                        borderRadius: '4px', cursor: isAdmin ? 'pointer' : 'not-allowed',
                        fontFamily: 'JetBrains Mono, monospace', fontSize: '0.6rem',
                        letterSpacing: '0.08em', textTransform: 'uppercase',
                      }}
                    >
                      {processingAddr === officer.address ? '⏳' : 'Revoke'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  )
}
