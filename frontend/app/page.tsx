'use client'
import { useState, useEffect, useCallback } from 'react'
import { useAccount, usePublicClient } from 'wagmi'
import Link from 'next/link'
import { SERVICE_ADDRESS, TS_ABI } from '@/hooks/useTransparentService'
import { useEnsNameSepolia } from '@/hooks/useEnsNameSepolia'
import { CERT_TYPES } from '@/lib/wagmi'

interface RequestRow {
  id: number
  citizen: `0x${string}`
  serviceType: string
  status: number
  timestamp: bigint
  escrowAmount: bigint
  txHash: string
}

const STATUS_MAP: Record<number, { label: string; color: string; icon: string }> = {
  0: { label: 'PENDING',   color: '#a07c10', icon: '⏳' },
  1: { label: 'REJECTED',  color: '#b03030', icon: '✕' },
  2: { label: 'APPROVED',  color: '#1a7a3f', icon: '✓' },
  3: { label: 'COMPLETED', color: '#1a7a3f', icon: '✓' },
}

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}

function shortHash(hash: string) {
  return `${hash.slice(0, 8)}...${hash.slice(-4)}`
}

function certLabel(type: string) {
  return CERT_TYPES.find(c => c.id === type)?.label || type
}

export default function RecordPage() {
  const { address, isConnected } = useAccount()
  const publicClient = usePublicClient()
  const { resolveEnsName } = useEnsNameSepolia()

  const [rows, setRows] = useState<RequestRow[]>([])
  const [ensCache, setEnsCache] = useState<Record<string, string | null>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [excludeRejected, setExcludeRejected] = useState(true)

  // Fetch all requests + tx hashes from events
  useEffect(() => {
    if (!publicClient) return
    let cancelled = false

    const load = async () => {
      setLoading(true)
      try {
        // Get total count
        const count = await publicClient.readContract({
          address: SERVICE_ADDRESS,
          abi: TS_ABI,
          functionName: 'getRequestCount',
        }) as bigint

        if (Number(count) === 0) { setRows([]); setLoading(false); return }

        // Fetch all requests
        const fetched: RequestRow[] = []
        for (let i = 0; i < Number(count); i++) {
          try {
            const req = await publicClient.readContract({
              address: SERVICE_ADDRESS,
              abi: TS_ABI,
              functionName: 'getRequest',
              args: [BigInt(i)],
            }) as any
            fetched.push({
              id: i,
              citizen: req.citizen,
              serviceType: req.serviceType,
              status: Number(req.status),
              timestamp: req.timestamp,
              escrowAmount: req.escrowAmount,
              txHash: '',
            })
          } catch {}
        }

        // Fetch tx hashes from RequestCreated events
        try {
          const logs = await publicClient.getLogs({
            address: SERVICE_ADDRESS,
            event: {
              type: 'event',
              name: 'RequestCreated',
              inputs: [
                { indexed: true,  name: 'id',          type: 'uint256' },
                { indexed: true,  name: 'citizen',     type: 'address' },
                { indexed: true,  name: 'officer',     type: 'address' },
                { indexed: false, name: 'serviceType', type: 'string'  },
                { indexed: false, name: 'escrowAmount',type: 'uint256' },
              ],
            },
            fromBlock: 0n,
          })
          for (const log of logs) {
            const reqId = Number((log.args as any).id)
            const row = fetched.find(r => r.id === reqId)
            if (row) row.txHash = log.transactionHash || ''
          }
        } catch {}

        if (!cancelled) setRows(fetched)
      } catch (e) {
        console.error(e)
      }
      if (!cancelled) setLoading(false)
    }

    load()
    return () => { cancelled = true }
  }, [publicClient])

  // Resolve ENS names for visible citizens
  useEffect(() => {
    const unique = [...new Set(rows.map(r => r.citizen.toLowerCase()))]
    for (const addr of unique) {
      if (addr in ensCache) continue
      resolveEnsName(addr as `0x${string}`).then(name => {
        setEnsCache(prev => ({ ...prev, [addr]: name }))
      })
    }
  }, [rows, resolveEnsName])

  const displayName = useCallback((addr: `0x${string}`) => {
    const ens = ensCache[addr.toLowerCase()]
    return ens ?? shortAddr(addr)
  }, [ensCache])

  const filtered = rows.filter(r => {
    if (onlyMine && address && r.citizen.toLowerCase() !== address.toLowerCase()) return false
    if (excludeRejected && r.status === 1) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return (
      r.id.toString().includes(q) ||
      r.citizen.toLowerCase().includes(q) ||
      (ensCache[r.citizen.toLowerCase()] || '').toLowerCase().includes(q) ||
      r.txHash.toLowerCase().includes(q) ||
      certLabel(r.serviceType).toLowerCase().includes(q) ||
      r.serviceType.toLowerCase().includes(q)
    )
  })

  return (
    
    <div style={{ minHeight: '100vh', background: 'var(--paper)', color: 'var(--ink)' }}>  
    
    
      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '3rem 2rem' }}>
        {/* Title */}
        <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.4rem' }}>Public Record</div>
        <h1 className="display-heading" style={{ fontSize: '3rem', marginBottom: '2rem' }}>Record</h1>

        {/* Search + Toggle row */}
        <div style={{
          display: 'flex',
          gap: '1rem',
          alignItems: 'center',
          marginBottom: '2rem',
        }}>
          <input
            type="text"
            placeholder="Search by Request ID, Citizen Address, Service, or Transaction Hash..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              flex: 1,
              padding: '0.8rem 1.2rem',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              fontSize: '0.85rem',
              fontFamily: 'DM Sans, sans-serif',
              background: 'var(--paper)',
              color: 'var(--ink)',
              outline: 'none',
            }}
          />
          
          
          {/* Only Mine toggle */}
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '0.7rem',
            color: 'var(--muted)',
            letterSpacing: '0.05em',
          }}>
            <div
              onClick={() => setOnlyMine(v => !v)}
              style={{
                width: '40px',
                height: '22px',
                borderRadius: '11px',
                background: onlyMine ? 'var(--ink)' : 'var(--border)',
                position: 'relative',
                cursor: 'pointer',
                transition: 'background 0.2s',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{
                position: 'absolute',
                top: '2px',
                left: onlyMine ? '20px' : '2px',
                width: '16px',
                height: '16px',
                borderRadius: '50%',
                background: onlyMine ? 'var(--paper)' : 'var(--muted)',
                transition: 'left 0.2s',
              }} />
            </div>
            Only Mine
          </label>
        </div>

        {/* Stats bar */}
        <div style={{
          display: 'flex',
          gap: '2rem',
          marginBottom: '1.5rem',
          padding: '0.75rem 1.25rem',
          border: '1px solid var(--border)',
          borderRadius: '6px',
          background: '#fafaf8',
        }}>
          {[
            { label: 'Total',     value: rows.length,                               color: 'var(--ink)' },
            { label: 'Pending',   value: rows.filter(r => r.status === 0).length,   color: '#a07c10' },
            { label: 'Approved',  value: rows.filter(r => r.status === 2 || r.status === 3).length, color: '#1a7a3f' },
            { label: 'Rejected',  value: rows.filter(r => r.status === 1).length,   color: '#b03030' },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '1.1rem', fontWeight: 600, color: s.color }}>{s.value}</span>
              <span className="mono-label" style={{ color: 'var(--muted)', fontSize: '0.6rem' }}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8rem' }}>
            Loading records from chain...
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px', color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8rem' }}>
            {search || onlyMine ? 'No records match your search.' : 'No records on-chain yet.'}
          </div>
        ) : (
          <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--paper)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', background: '#fafaf8' }}>
                  {['Request ID', 'Citizen Address', 'Transaction Hash', 'Submitted Time', 'Service', 'Status'].map(h => (
                    <th key={h} style={{
                      padding: '0.85rem 1.25rem',
                      textAlign: 'left',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontSize: '0.6rem',
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: 'var(--muted)',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((row, i) => {
                  const status = STATUS_MAP[row.status] ?? STATUS_MAP[0]
                  const isLast = i === filtered.length - 1
                  return (
                    <tr
                      key={row.id}
                      style={{
                        borderBottom: isLast ? 'none' : '1px solid var(--border)',
                        background: i % 2 === 0 ? 'var(--paper)' : '#fbfbf9',
                      }}
                    >
                      {/* Request ID */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          fontFamily: 'JetBrains Mono, monospace',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          color: 'var(--ink)',
                        }}>
                          #{row.id + 1}
                        </span>
                      </td>

                      {/* Citizen Address / ENS */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{
                            fontFamily: 'JetBrains Mono, monospace',
                            fontSize: '0.75rem',
                            color: 'var(--ink)',
                          }}>
                            {displayName(row.citizen)}
                          </span>
                          <button
                            title="Copy address"
                            onClick={() => navigator.clipboard.writeText(row.citizen)}
                            style={{
                              background: 'none', border: 'none', cursor: 'pointer',
                              color: 'var(--muted)', fontSize: '0.7rem', padding: '0 2px',
                            }}
                          >⧉</button>
                        </div>
                        {/* Show address below ENS if ENS is shown */}
                        {ensCache[row.citizen.toLowerCase()] && (
                          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.62rem', color: 'var(--muted)', marginTop: '0.15rem' }}>
                            {shortAddr(row.citizen)}
                          </div>
                        )}
                      </td>

                      {/* Transaction Hash */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        {row.txHash ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <a
                              href={`https://sepolia.etherscan.io/tx/${row.txHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                fontFamily: 'JetBrains Mono, monospace',
                                fontSize: '0.75rem',
                                color: 'var(--ink)',
                                textDecoration: 'none',
                                borderBottom: '1px dashed var(--border)',
                              }}
                            >
                              {shortHash(row.txHash)}
                            </a>
                            <button
                              title="Copy tx hash"
                              onClick={() => navigator.clipboard.writeText(row.txHash)}
                              style={{
                                background: 'none', border: 'none', cursor: 'pointer',
                                color: 'var(--muted)', fontSize: '0.7rem', padding: '0 2px',
                              }}
                            >⧉</button>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.7rem' }}>—</span>
                        )}
                      </td>

                      {/* Submitted Time */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--ink)', whiteSpace: 'nowrap' }}>
                          {new Date(Number(row.timestamp) * 1000).toLocaleString('en-US', {
                            month: 'long', day: 'numeric', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </span>
                      </td>

                      {/* Service */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{ fontSize: '0.82rem', color: 'var(--ink)', whiteSpace: 'nowrap' }}>
                          {certLabel(row.serviceType)}
                        </span>
                      </td>

                      {/* Status */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.3rem 0.7rem',
                          borderRadius: '4px',
                          border: `1px solid ${status.color}`,
                          color: status.color,
                          fontFamily: 'JetBrains Mono, monospace',
                          fontSize: '0.62rem',
                          fontWeight: 600,
                          letterSpacing: '0.08em',
                          whiteSpace: 'nowrap',
                          background: 'transparent',
                        }}>
                          {status.icon} {status.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer note */}
        {!loading && rows.length > 0 && (
          <div style={{ marginTop: '1.25rem', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.6rem', color: 'var(--muted)' }}>
            {filtered.length} of {rows.length} records · contract {SERVICE_ADDRESS.slice(0, 6)}...{SERVICE_ADDRESS.slice(-4)}
          </div>
        )}
      </div>
    </div>
  )
}

