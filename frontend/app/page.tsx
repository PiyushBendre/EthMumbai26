'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useAccount, usePublicClient } from 'wagmi'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { SERVICE_ADDRESS, TS_ABI } from '@/hooks/useTransparentService'
import { useEnsNameSepolia } from '@/hooks/useEnsNameSepolia'
import { CERT_TYPES } from '@/lib/wagmi'

// ── Types ─────────────────────────────────────────────────────────────────────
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
  1: { label: 'REJECTED',  color: '#b03030', icon: '✕'  },
  2: { label: 'APPROVED',  color: '#1a7a3f', icon: '✓'  },
  3: { label: 'COMPLETED', color: '#1a7a3f', icon: '✓'  },
}

function shortAddr(a: string) { return `${a.slice(0, 6)}...${a.slice(-4)}` }
function shortHash(h: string) { return `${h.slice(0, 8)}...${h.slice(-4)}` }
function certLabel(t: string) { return CERT_TYPES.find(c => c.id === t)?.label || t }

// ── Preloader ────────────────────────────────────────────────────────────────
function Preloader({ done }: { done: boolean }) {
  const [unmounted, setUnmounted] = useState(false)
  useEffect(() => {
    if (done) setTimeout(() => setUnmounted(true), 700)
  }, [done])
  if (unmounted) return null
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'var(--ink)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: '1.5rem',
      opacity: done ? 0 : 1,
      transition: 'opacity 0.7s cubic-bezier(0.4,0,0.2,1)',
      pointerEvents: done ? 'none' : 'all',
    }}>
      <div className="display-heading" style={{ fontSize: '2.5rem', color: 'var(--paper)', letterSpacing: '0.1em' }}>
        SARKAR<span style={{ color: 'var(--gold)' }}> ON-CHAIN</span>
      </div>
      <div style={{
        width: '160px', height: '1px',
        background: 'rgba(245,240,232,0.1)',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', inset: 0,
          background: 'var(--gold)',
          animation: 'preloader-bar 0.9s cubic-bezier(0.4,0,0.2,1) forwards',
        }} />
      </div>
      <div className="mono-label" style={{ color: 'rgba(245,240,232,0.3)', fontSize: '0.55rem' }}>
        INITIALIZING // SEPOLIA TESTNET
      </div>
    </div>
  )
}

// ── ScrambleText ──────────────────────────────────────────────────────────────
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$&'
function ScrambleText({ text, delay = 0, style, className }: {
  text: string; delay?: number; style?: React.CSSProperties; className?: string
}) {
  const [display, setDisplay] = useState(text)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null
    const timeout = setTimeout(() => {
      setDisplay(text.split('').map(c => c === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(''))
      let frame = 0
      const FRAMES = 28
      interval = setInterval(() => {
        frame++
        if (frame >= FRAMES) { setDisplay(text); clearInterval(interval!); return }
        const p = frame / FRAMES
        setDisplay(text.split('').map((c, i) => {
          if (c === ' ') return ' '
          if (i < p * text.length) return c
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        }).join(''))
      }, 40)
    }, delay)
    return () => { clearTimeout(timeout); if (interval) clearInterval(interval) }
  }, [text, delay])
  return <span className={className} style={style}>{display}</span>
}

// ── OverflowReveal (dacoit-style text rise) ───────────────────────────────────
function OverflowReveal({ children, delay = 0, visible }: {
  children: React.ReactNode; delay?: number; visible: boolean
}) {
  return (
    <div style={{ overflow: 'hidden', display: 'block' }}>
      <div style={{
        transform: visible ? 'translateY(0)' : 'translateY(105%)',
        transition: `transform 0.9s cubic-bezier(0.16,1,0.3,1) ${delay}ms`,
      }}>
        {children}
      </div>
    </div>
  )
}

// ── Marquee Strip ─────────────────────────────────────────────────────────────
const ITEMS = ['IMMUTABLE', 'ON-CHAIN', 'TRANSPARENT', 'VERIFIED', 'ETHEREUM', 'ZERO MIDDLEMEN', 'TAMPER-PROOF', 'ENS RESOLVED', 'SEPOLIA']
function MarqueeStrip({ bg, color, reverse = false }: { bg: string; color: string; reverse?: boolean }) {
  const text = ITEMS.join('  ·  ') + '  ·  '
  return (
    <div style={{ background: bg, overflow: 'hidden', padding: '0.75rem 0', borderTop: '1px solid rgba(128,128,128,0.08)', borderBottom: '1px solid rgba(128,128,128,0.08)' }}>
      <div style={{ display: 'flex', whiteSpace: 'nowrap', width: 'max-content', animation: `marquee 32s linear infinite${reverse ? ' reverse' : ''}` }}>
        {[0, 1, 2].map(k => (
          <span key={k} style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.6rem', letterSpacing: '0.14em', textTransform: 'uppercase', color, fontWeight: 600, paddingRight: '3rem' }}>
            {text}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Sticky Service Cards ──────────────────────────────────────────────────────
const SERVICES = [
  {
    num: '01', tag: 'APPLY',
    lines: ['CERTIFICATE', 'ISSUANCE'],
    desc: 'Submit applications for government certificates — birth, death, marriage, domicile — directly on Ethereum. No paper. No queues.',
    href: '/apply',
    bg: '#0a0a0f', accent: '#c9a84c', text: '#f5f0e8',
    Visual: () => (
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: '260px', opacity: 0.12 }}>
        <circle cx="100" cy="100" r="90" fill="none" stroke="#c9a84c" strokeWidth="1" strokeDasharray="8 6" />
        <circle cx="100" cy="100" r="68" fill="none" stroke="#c9a84c" strokeWidth="2" />
        <circle cx="100" cy="100" r="46" fill="none" stroke="#c9a84c" strokeWidth="0.5" />
        <text x="100" y="107" textAnchor="middle" fill="#c9a84c" fontSize="22" fontFamily="Bebas Neue" letterSpacing="4">CERT</text>
      </svg>
    ),
  },
  {
    num: '02', tag: 'VERIFY',
    lines: ['ON-CHAIN', 'VERIFICATION'],
    desc: 'Every approval is cryptographically signed by a designated officer. Anyone can verify certificate authenticity without a government office.',
    href: '/register',
    bg: '#0b0b08', accent: '#e8cc7a', text: '#f5f0e8',
    Visual: () => (
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: '260px', opacity: 0.12 }}>
        {[0, 1, 2, 3].map(i => (
          <g key={i}>
            <circle cx={50 + i * 34} cy="100" r="18" fill="none" stroke="#c9a84c" strokeWidth="1.5" />
            {i < 3 && <line x1={68 + i * 34} y1="100" x2={84 + i * 34} y2="100" stroke="#c9a84c" strokeWidth="1.5" />}
          </g>
        ))}
        <polyline points="72,88 92,108 128,78" fill="none" stroke="#c9a84c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    num: '03', tag: 'REVIEW',
    lines: ['OFFICER', 'REVIEW'],
    desc: 'Designated officers approve or reject requests with full on-chain accountability. Every decision is transparent, timestamped, and publicly auditable.',
    href: '/dashboard/officer',
    bg: '#080c0c', accent: '#2bb5a5', text: '#f5f0e8',
    Visual: () => (
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: '260px', opacity: 0.12 }}>
        <rect x="30" y="50" width="140" height="100" rx="6" fill="none" stroke="#2bb5a5" strokeWidth="1.5" />
        {[72, 90, 108, 126].map((y, i) => (
          <g key={i}>
            <rect x="48" y={y - 5} width={40 + i * 15} height="6" rx="2" fill="#2bb5a5" opacity="0.6" />
          </g>
        ))}
        <polyline points="140,75 156,91 180,65" fill="none" stroke="#2bb5a5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    num: '04', tag: 'EXPLORE',
    lines: ['PUBLIC', 'LEDGER'],
    desc: 'The complete record of every application is permanently public. Search, filter, and verify any request without permission or login.',
    href: '#records',
    bg: '#f5f0e8', accent: '#0a0a0f', text: '#0a0a0f',
    Visual: () => (
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: '260px', opacity: 0.08 }}>
        {[0, 1, 2, 3, 4].map(row => (
          [0, 1, 2, 3, 4].map(col => (
            <rect key={`${row}-${col}`} x={30 + col * 32} y={30 + row * 32} width="22" height="22" rx="3" fill="#0a0a0f" />
          ))
        ))}
      </svg>
    ),
  },
]

function StickyServiceCard({ num, tag, lines, desc, href, bg, accent, text, Visual, index }: typeof SERVICES[0] & { index: number }) {
  const router = useRouter()
  const [hovered, setHovered] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true) }, { threshold: 0.25 })
    obs.observe(el); return () => obs.disconnect()
  }, [])

  const handleClick = () => {
    if (href.startsWith('#')) document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' })
    else router.push(href)
  }

  return (
    <div style={{ height: '100vh', position: 'relative', zIndex: index + 1 }}>
      <div
        ref={ref}
        onClick={handleClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          position: 'sticky', top: 0, height: '100vh',
          background: bg, overflow: 'hidden', cursor: 'pointer',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '2.5rem 3.5rem',
          borderTop: `1px solid rgba(${bg === '#f5f0e8' ? '10,10,15' : '245,240,232'},0.06)`,
          transition: 'background 0.4s ease',
        }}
      >
        {/* Hover sweep */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: `linear-gradient(135deg, transparent 0%, ${accent}08 50%, transparent 100%)`,
          opacity: hovered ? 1 : 0, transition: 'opacity 0.5s ease',
        }} />

        {/* Huge background number */}
        <div className="display-heading" style={{
          position: 'absolute', bottom: '-2rem', right: '2rem',
          fontSize: 'clamp(14rem, 28vw, 22rem)',
          color: accent, opacity: 0.04, lineHeight: 1,
          userSelect: 'none', pointerEvents: 'none',
          transition: 'opacity 0.4s ease',
        }}>
          {num}
        </div>

        {/* Visual element — top right */}
        <div style={{ position: 'absolute', top: '50%', right: '10%', transform: 'translateY(-50%)', width: 'min(30vw, 280px)', pointerEvents: 'none' }}>
          <Visual />
        </div>

        {/* Top row: number + tag */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 1 }}>
          <OverflowReveal visible={visible}>
            <span className="mono-label" style={{ color: accent, fontSize: '0.65rem', opacity: 0.7 }}>
              {num}
            </span>
          </OverflowReveal>
          <OverflowReveal visible={visible} delay={100}>
            <span style={{
              fontFamily: 'JetBrains Mono, monospace', fontSize: '0.65rem',
              letterSpacing: '0.12em', color: accent,
              border: `1px solid ${accent}40`, padding: '0.35rem 0.8rem', borderRadius: '3px',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              transform: hovered ? 'translateX(4px)' : 'translateX(0)',
              transition: 'transform 0.3s ease',
            }}>
              {tag} <span style={{ transition: 'transform 0.3s ease', transform: hovered ? 'translateX(4px)' : 'none' }}>→</span>
            </span>
          </OverflowReveal>
        </div>

        {/* Center: giant title */}
        <div style={{ zIndex: 1 }}>
          {lines.map((line, i) => (
            <OverflowReveal key={i} visible={visible} delay={i * 120 + 60}>
              <div className="display-heading" style={{
                fontSize: 'clamp(4rem, 10vw, 9rem)',
                color: text, lineHeight: 0.88,
                letterSpacing: '-0.01em',
              }}>
                {line}
              </div>
            </OverflowReveal>
          ))}
        </div>

        {/* Bottom row: description + divider */}
        <div style={{ zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '3rem' }}>
          <OverflowReveal visible={visible} delay={260}>
            <p style={{
              fontFamily: 'DM Sans, sans-serif', fontWeight: 300,
              fontSize: 'clamp(0.82rem, 1.2vw, 0.95rem)',
              color: text, opacity: 0.45, lineHeight: 1.7,
              maxWidth: '420px', margin: 0,
            }}>
              {desc}
            </p>
          </OverflowReveal>
          <OverflowReveal visible={visible} delay={300}>
            <div style={{ width: '48px', height: '1px', background: accent, opacity: 0.3, flexShrink: 0 }} />
          </OverflowReveal>
        </div>
      </div>
    </div>
  )
}

// ── Step ──────────────────────────────────────────────────────────────────────
function Step({ num, title, desc, delay, visible }: { num: string; title: string; desc: string; delay: number; visible: boolean }) {
  return (
    <div style={{
      flex: '1 1 260px',
      padding: '2.5rem 2rem',
      border: '1px solid var(--border)',
      borderRadius: '8px',
      background: 'var(--paper)',
      position: 'relative', overflow: 'hidden',
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(28px)',
      transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms`,
    }}>
      <div className="display-heading" style={{
        position: 'absolute', bottom: '-1rem', right: '0.75rem',
        fontSize: '9rem', color: 'rgba(10,10,15,0.05)', lineHeight: 1,
        userSelect: 'none', pointerEvents: 'none',
      }}>{num}</div>
      <div className="mono-label" style={{ color: 'var(--gold)', fontSize: '0.6rem', marginBottom: '1rem' }}>Step {num}</div>
      <h3 className="display-heading" style={{ fontSize: '1.9rem', color: 'var(--ink)', marginBottom: '0.75rem', lineHeight: 1.05 }}>{title}</h3>
      <p style={{ fontFamily: 'DM Sans', fontSize: '0.85rem', color: 'var(--muted)', lineHeight: 1.7, fontWeight: 300 }}>{desc}</p>
    </div>
  )
}

// ── CountUp ───────────────────────────────────────────────────────────────────
function CountUp({ target, suffix = '', visible }: { target: number; suffix?: string; visible: boolean }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!visible) return
    let cur = 0; const step = target / 55
    const id = setInterval(() => {
      cur = Math.min(cur + step, target); setN(Math.round(cur))
      if (cur >= target) clearInterval(id)
    }, 22)
    return () => clearInterval(id)
  }, [target, visible])
  return <>{n}{suffix}</>
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function RecordPage() {
  const { address } = useAccount()
  const publicClient = usePublicClient()
  const { resolveEnsName } = useEnsNameSepolia()

  const [rows, setRows] = useState<RequestRow[]>([])
  const [ensCache, setEnsCache] = useState<Record<string, string | null>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [excludeRejected, setExcludeRejected] = useState(false)

  // UI state
  const [ready, setReady] = useState(false)       // preloader done
  const [heroVisible, setHeroVisible] = useState(false)
  const glowRef = useRef<HTMLDivElement>(null)

  const recordsRef = useRef<HTMLDivElement>(null)
  const stepsRef = useRef<HTMLElement>(null)
  const statsRef = useRef<HTMLElement>(null)
  const [stepsVisible, setStepsVisible] = useState(false)
  const [statsVisible, setStatsVisible] = useState(false)

  // Preloader
  useEffect(() => {
    const t = setTimeout(() => { setReady(true); setTimeout(() => setHeroVisible(true), 100) }, 1200)
    return () => clearTimeout(t)
  }, [])

  // Mouse tracking — update DOM directly to avoid re-renders
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (glowRef.current) {
        glowRef.current.style.transform = `translate(${e.clientX - 280}px, ${e.clientY - 280}px)`
      }
    }
    window.addEventListener('mousemove', h, { passive: true })
    return () => window.removeEventListener('mousemove', h)
  }, [])

  // Intersection observers
  useEffect(() => {
    const observe = (el: HTMLElement | null, setter: (v: boolean) => void) => {
      if (!el) return null
      const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setter(true) }, { threshold: 0.15 })
      o.observe(el); return o
    }
    const o1 = observe(stepsRef.current, setStepsVisible)
    const o2 = observe(statsRef.current, setStatsVisible)
    return () => { o1?.disconnect(); o2?.disconnect() }
  }, [])

  // Data fetching + auto-refresh every 15s
  useEffect(() => {
    if (!publicClient) return
    let cancelled = false
    const load = async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const count = await publicClient.readContract({ address: SERVICE_ADDRESS, abi: TS_ABI, functionName: 'getRequestCount' }) as bigint
        if (Number(count) === 0) { setRows([]); if (!silent) setLoading(false); return }
        const fetched: RequestRow[] = []
        for (let i = 0; i < Number(count); i++) {
          try {
            const req = await publicClient.readContract({ address: SERVICE_ADDRESS, abi: TS_ABI, functionName: 'getRequest', args: [BigInt(i)] }) as any
            fetched.push({ id: i, citizen: req.citizen, serviceType: req.serviceType, status: Number(req.status), timestamp: req.timestamp, escrowAmount: req.escrowAmount, txHash: '' })
          } catch {}
        }
        // Fetch tx hash per request using RequestCreated event
        try {
          const currentBlockNum = await publicClient.getBlockNumber()
          const currentBlockData = await publicClient.getBlock({ blockNumber: currentBlockNum })
          const currentTs = Number(currentBlockData.timestamp)
          const currentBn = Number(currentBlockNum)

          // Post-merge Sepolia (after Sep 15 2022) uses exactly 12s/block slots.
          // Pre-merge PoW average was ~30s. Using the all-time average (~14s) causes
          // 150k+ block estimation errors for recent requests — fix: use 12s for post-merge.
          const MERGE_TS = 1663224179  // Sepolia merge timestamp
          const GENESIS_TS = 1633267481
          const preMergeAvgBlockTime = (MERGE_TS - GENESIS_TS) / 1450411  // ~14.7s

          const eventAbi = { type: 'event' as const, name: 'RequestCreated', inputs: [
            { indexed: true,  name: 'id',          type: 'uint256' },
            { indexed: true,  name: 'citizen',     type: 'address' },
            { indexed: true,  name: 'officer',     type: 'address' },
            { indexed: false, name: 'serviceType', type: 'string'  },
            { indexed: false, name: 'escrowAmount', type: 'uint256' },
          ]}

          // Sequential to avoid RPC rate limits
          for (const row of fetched) {
            try {
              const reqTs = Number(row.timestamp)
              // Calculate blocks back using accurate per-era block time
              let blocksBack: number
              if (reqTs >= MERGE_TS) {
                // Post-merge: 12s/slot (missed slots average ~12-13s, use 12.5)
                blocksBack = Math.ceil((currentTs - reqTs) / 12.5)
              } else {
                const preMergeBack = (MERGE_TS - reqTs) / preMergeAvgBlockTime
                const postMergeBack = (currentTs - MERGE_TS) / 12.5
                blocksBack = Math.ceil(preMergeBack + postMergeBack)
              }
              const est       = currentBn - blocksBack
              const fromBlock = BigInt(Math.max(0, est - 1500))
              const toBlock   = BigInt(Math.min(currentBn, est + 1500))
              const logs = await publicClient.getLogs({
                address: SERVICE_ADDRESS, event: eventAbi,
                args: { id: BigInt(row.id) },
                fromBlock, toBlock,
              })
              if (logs[0]) row.txHash = logs[0].transactionHash || ''
            } catch (e) {
              console.warn(`getLogs failed for request ${row.id}:`, e)
            }
          }
        } catch (e) { console.error('tx hash fetch error:', e) }
        if (!cancelled) setRows(fetched)
      } catch (e) { console.error(e) }
      if (!cancelled && !silent) setLoading(false)
    }
    load()
    const interval = setInterval(() => { if (!cancelled) load(true) }, 15000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [publicClient])

  useEffect(() => {
    const unique = [...new Set(rows.map(r => r.citizen.toLowerCase()))]
    for (const addr of unique) {
      if (addr in ensCache) continue
      resolveEnsName(addr as `0x${string}`).then(name => setEnsCache(prev => ({ ...prev, [addr]: name })))
    }
  }, [rows, resolveEnsName])

  const displayName = useCallback((addr: `0x${string}`) => ensCache[addr.toLowerCase()] ?? shortAddr(addr), [ensCache])

  const filtered = rows
    .filter(r => {
      if (onlyMine && address && r.citizen.toLowerCase() !== address.toLowerCase()) return false
      if (excludeRejected && r.status === 2) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return r.id.toString().includes(q) || r.citizen.toLowerCase().includes(q) ||
        (ensCache[r.citizen.toLowerCase()] || '').toLowerCase().includes(q) ||
        r.txHash.toLowerCase().includes(q) || certLabel(r.serviceType).toLowerCase().includes(q) ||
        r.serviceType.toLowerCase().includes(q)
    })
    .sort((a, b) => Number(b.timestamp) - Number(a.timestamp))

  return (
    <div style={{ background: 'var(--ink)' }}>
      {/* PRELOADER */}
      <Preloader done={ready} />

      {/* ══════════════════════════════════════════════════════════
          HERO
      ══════════════════════════════════════════════════════════ */}
      <section style={{ position: 'relative', minHeight: '100vh', background: 'var(--ink)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>

        {/* Mouse-following glow — controlled via ref to avoid re-renders */}
        <div ref={glowRef} style={{
          position: 'fixed', top: 0, left: 0,
          width: '560px', height: '560px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(201,168,76,0.09) 0%, transparent 65%)',
          pointerEvents: 'none', zIndex: 0,
          transform: 'translate(-999px, -999px)',
          transition: 'transform 0.12s ease',
          willChange: 'transform',
        }} />

        {/* Grid lines */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'linear-gradient(rgba(201,168,76,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(201,168,76,0.03) 1px, transparent 1px)',
          backgroundSize: '80px 80px',
        }} />

        {/* Decorative gold circle (dacoit-style) */}
        <div style={{
          position: 'absolute', right: '-8vw', top: '50%', transform: 'translateY(-50%)',
          width: 'clamp(300px, 50vw, 680px)', height: 'clamp(300px, 50vw, 680px)',
          borderRadius: '50%',
          border: '1px solid rgba(201,168,76,0.07)',
          boxShadow: 'inset 0 0 120px rgba(201,168,76,0.04)',
          pointerEvents: 'none',
        }}>
          <div style={{
            position: 'absolute', inset: '12%', borderRadius: '50%',
            border: '1px solid rgba(201,168,76,0.05)',
          }}>
            <div style={{
              position: 'absolute', inset: '20%', borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(201,168,76,0.06) 0%, transparent 70%)',
            }} />
          </div>
        </div>

        {/* Main content */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative', zIndex: 1, maxWidth: '1200px', margin: '0 auto', padding: 'clamp(3rem, 8vh, 6rem) clamp(1.5rem, 4vw, 3.5rem)', width: '100%' }}>

          {/* Giant headline — each word its own overflow reveal */}
          <h1 style={{ margin: 0, lineHeight: 1 }}>
            {['GOVERNMENT', 'CITIZEN,', 'ON\u2011CHAIN.'].map((word, i) => (
              <OverflowReveal key={i} visible={heroVisible} delay={i * 130 + 80}>
                <div className="display-heading" style={{
                  fontSize: 'clamp(4rem, 11vw, 9.5rem)',
                  color: i === 1 ? 'var(--gold)' : 'var(--paper)',
                  lineHeight: 0.9,
                  letterSpacing: i === 2 ? '-0.02em' : '0',
                }}>
                  {word === 'RE\u2011ENGINEERED.' ? (
                    <>RE&#8209;<span style={{ color: 'var(--paper)', opacity: 0.4 }}>ENGINEERED.</span></>
                  ) : word}
                </div>
              </OverflowReveal>
            ))}
          </h1>

          {/* Divider + sub + CTAs */}
          <div style={{
            marginTop: 'clamp(2.5rem, 5vh, 3.5rem)',
            display: 'flex', alignItems: 'flex-end',
            justifyContent: 'space-between', gap: '3rem', flexWrap: 'wrap',
            opacity: heroVisible ? 1 : 0,
            transform: heroVisible ? 'none' : 'translateY(20px)',
            transition: 'opacity 0.8s ease 0.55s, transform 0.8s ease 0.55s',
          }}>
            <div>
              <div style={{ width: '52px', height: '1px', background: 'rgba(201,168,76,0.3)', marginBottom: '1.5rem' }} />
              <p style={{ fontFamily: 'DM Sans', fontWeight: 300, fontSize: 'clamp(0.9rem, 1.4vw, 1.05rem)', color: 'rgba(245,240,232,0.45)', lineHeight: 1.75, maxWidth: '380px', margin: 0 }}>
                The first transparent government certificate system. Every request — permanently on the Ethereum blockchain.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.8rem', flexShrink: 0, flexWrap: 'wrap' }}>
              <Link href="/apply" style={{
                padding: '0.9rem 2rem', background: 'var(--gold)', color: 'var(--ink)',
                fontFamily: 'JetBrains Mono', fontSize: '0.72rem', fontWeight: 700,
                letterSpacing: '0.1em', textDecoration: 'none', textTransform: 'uppercase',
                borderRadius: '3px', transition: 'opacity 0.2s, transform 0.2s',
                display: 'inline-block',
              }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = '' }}
              >
                Apply Now →
              </Link>
              <button onClick={() => recordsRef.current?.scrollIntoView({ behavior: 'smooth' })} style={{
                padding: '0.9rem 2rem', background: 'transparent',
                border: '1px solid rgba(245,240,232,0.12)', color: 'rgba(245,240,232,0.55)',
                fontFamily: 'JetBrains Mono', fontSize: '0.72rem', letterSpacing: '0.1em',
                textTransform: 'uppercase', borderRadius: '3px', cursor: 'pointer',
                transition: 'border-color 0.2s, color 0.2s',
              }}
                onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'rgba(201,168,76,0.4)'; el.style.color = 'var(--gold)' }}
                onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'rgba(245,240,232,0.12)'; el.style.color = 'rgba(245,240,232,0.55)' }}
              >
                View Records
              </button>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div style={{
          position: 'relative', zIndex: 1,
          borderTop: '1px solid rgba(245,240,232,0.05)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '1rem clamp(1.5rem, 4vw, 3.5rem)',
          opacity: heroVisible ? 1 : 0, transition: 'opacity 0.8s ease 0.7s',
        }}>
          <span className="mono-label" style={{ color: 'rgba(245,240,232,0.18)', fontSize: '0.52rem' }}>
            {SERVICE_ADDRESS.slice(0, 8)}...{SERVICE_ADDRESS.slice(-6)}
          </span>
          <button onClick={() => recordsRef.current?.scrollIntoView({ behavior: 'smooth' })} style={{
            background: 'none', border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: '0.6rem',
            color: 'rgba(245,240,232,0.2)', fontFamily: 'JetBrains Mono',
            fontSize: '0.52rem', letterSpacing: '0.12em', textTransform: 'uppercase',
          }}>
            Scroll
            <span style={{ animation: 'scroll-bounce 2s ease-in-out infinite' }}>↓</span>
          </button>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          MARQUEE 1
      ══════════════════════════════════════════════════════════ */}
      <MarqueeStrip bg="var(--gold)" color="var(--ink)" />

      {/* ══════════════════════════════════════════════════════════
          STICKY SERVICE CARDS (dacoit.design style)
      ══════════════════════════════════════════════════════════ */}
      <div>
        {SERVICES.map((s, i) => (
          <StickyServiceCard key={s.num} {...s} index={i} />
        ))}
      </div>
      <MarqueeStrip bg="rgba(245,240,232,0.03)" color="rgba(245,240,232,0.2)" reverse />
      <div ref={recordsRef} id="records" style={{ background: 'var(--paper)', color: 'var(--ink)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', padding: 'clamp(2.5rem, 5vh, 3rem) clamp(1.5rem, 4vw, 2rem)' }}>

          <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.4rem' }}>Public Record</div>
          <h1 className="display-heading" style={{ fontSize: '3rem', marginBottom: '2rem' }}>Record</h1>

          {/* Search + toggle */}
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.75rem' }}>
            <input
              type="text"
              placeholder="Search by Request ID, Address, Service, or Tx Hash..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                flex: 1, padding: '0.8rem 1.2rem',
                border: '1px solid var(--border)', borderRadius: '6px',
                fontSize: '0.85rem', fontFamily: 'DM Sans',
                background: 'var(--paper)', color: 'var(--ink)', outline: 'none',
              }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'JetBrains Mono', fontSize: '0.7rem', color: 'var(--muted)', letterSpacing: '0.05em' }}>
              <div onClick={() => setOnlyMine(v => !v)} style={{ width: '40px', height: '22px', borderRadius: '11px', background: onlyMine ? 'var(--ink)' : 'var(--border)', position: 'relative', cursor: 'pointer', transition: 'background 0.2s', border: '1px solid var(--border)' }}>
                <div style={{ position: 'absolute', top: '2px', left: onlyMine ? '20px' : '2px', width: '16px', height: '16px', borderRadius: '50%', background: onlyMine ? 'var(--paper)' : 'var(--muted)', transition: 'left 0.2s' }} />
              </div>
              Only Mine
            </label>
          </div>

          {/* Stats bar */}
          <div style={{ display: 'flex', gap: '2rem', marginBottom: '1.5rem', padding: '0.75rem 1.25rem', border: '1px solid var(--border)', borderRadius: '6px', background: '#fafaf8' }}>
            {[
              { label: 'Total', value: rows.length, color: 'var(--ink)' },
              { label: 'Pending', value: rows.filter(r => r.status === 0).length, color: '#a07c10' },
              { label: 'Approved', value: rows.filter(r => r.status === 2 || r.status === 3).length, color: '#1a7a3f' },
              { label: 'Rejected', value: rows.filter(r => r.status === 1).length, color: '#b03030' },
            ].map(s => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                <span style={{ fontFamily: 'JetBrains Mono', fontSize: '1.1rem', fontWeight: 600, color: s.color }}>{s.value}</span>
                <span className="mono-label" style={{ color: 'var(--muted)', fontSize: '0.6rem' }}>{s.label}</span>
              </div>
            ))}
          </div>

          {/* Table */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--muted)', fontFamily: 'JetBrains Mono', fontSize: '0.8rem' }}>
              Loading records from chain...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '4rem', border: '1px dashed var(--border)', borderRadius: '8px', color: 'var(--muted)', fontFamily: 'JetBrains Mono', fontSize: '0.8rem' }}>
              {search || onlyMine ? 'No records match your search.' : 'No records on-chain yet.'}
            </div>
          ) : (
            <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--paper)' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', background: '#fafaf8' }}>
                    {['Request ID', 'Citizen Address', 'Transaction Hash', 'Submitted Time', 'Service', 'Status'].map(h => (
                      <th key={h} style={{ padding: '0.85rem 1.25rem', textAlign: 'left', fontFamily: 'JetBrains Mono', fontSize: '0.6rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row, i) => {
                    const status = STATUS_MAP[row.status] ?? STATUS_MAP[0]
                    return (
                      <tr key={row.id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none', background: i % 2 === 0 ? 'var(--paper)' : '#fbfbf9' }}>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ fontFamily: 'JetBrains Mono', fontSize: '0.8rem', fontWeight: 600 }}>#{row.id + 1}</span>
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontFamily: 'JetBrains Mono', fontSize: '0.75rem' }}>{displayName(row.citizen)}</span>
                            <button title="Copy" onClick={() => navigator.clipboard.writeText(row.citizen)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '0.7rem', padding: '0 2px' }}>⧉</button>
                          </div>
                          {ensCache[row.citizen.toLowerCase()] && (
                            <div style={{ fontFamily: 'JetBrains Mono', fontSize: '0.62rem', color: 'var(--muted)', marginTop: '0.15rem' }}>{shortAddr(row.citizen)}</div>
                          )}
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          {row.txHash ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <a href={`https://sepolia.etherscan.io/tx/${row.txHash}`} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'JetBrains Mono', fontSize: '0.75rem', color: 'var(--ink)', textDecoration: 'none', borderBottom: '1px dashed var(--border)' }}>{shortHash(row.txHash)}</a>
                              <button onClick={() => navigator.clipboard.writeText(row.txHash)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '0.7rem', padding: '0 2px' }}>⧉</button>
                            </div>
                          ) : <span style={{ color: 'var(--muted)', fontFamily: 'JetBrains Mono', fontSize: '0.7rem' }}>—</span>}
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                            {new Date(Number(row.timestamp) * 1000).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{certLabel(row.serviceType)}</span>
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.3rem 0.7rem', borderRadius: '4px', border: `1px solid ${status.color}`, color: status.color, fontFamily: 'JetBrains Mono', fontSize: '0.62rem', fontWeight: 600, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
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

          {!loading && rows.length > 0 && (
            <div style={{ marginTop: '1.25rem', textAlign: 'right', fontFamily: 'JetBrains Mono', fontSize: '0.6rem', color: 'var(--muted)' }}>
              {filtered.length} of {rows.length} records · contract {SERVICE_ADDRESS.slice(0, 6)}...{SERVICE_ADDRESS.slice(-4)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
