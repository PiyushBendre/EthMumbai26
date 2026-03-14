'use client'
import { useState } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount } from 'wagmi'
import Link from 'next/link'

import { useRegisterAsOfficer } from '@/hooks/useTransparentService'

export default function RegisterPage() {

  const [submitted, setSubmitted] = useState(false)
  const { address, isConnected } = useAccount()

  // Officer form state
  const [oName, setOName] = useState('')
  const [oDept, setODept] = useState('revenue')
  const [oDistrict, setODistrict] = useState('')
  const [oCredentials, setOCredentials] = useState('')

  const [registering, setRegistering] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [txError, setTxError] = useState('')

  const { register, isPending: isRegisteringOnChain } = useRegisterAsOfficer()

  const handleSubmit = async () => {
    if (!isConnected || !address) return
    setRegistering(true)
    setTxError('')
    try {
      // Step 1: Register on-chain
      setStatusMsg('Registering on-chain...')
      await register(oName, oDistrict, oDept)
     
      setStatusMsg('Sending Approval ...')
      
      setSubmitted(true)
      setRegistering(false)
      setStatusMsg('')
    } catch (e: any) {
      console.warn('Registration error:', e)
      if (e?.message) {
        setTxError(e.message.includes('Already registered')
          ? 'This wallet is already registered as an officer.'
          : e?.shortMessage || e?.message || 'Transaction failed')
        setRegistering(false)
        setStatusMsg('')
        return
      }
      setSubmitted(true)
      setRegistering(false)
      setStatusMsg('')
    }
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
        <div className="card-dark" style={{ maxWidth: '480px', width: '100%', textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>
            ⏳
          </div>
          <div className="display-heading" style={{ fontSize: '2.5rem', color: 'var(--gold)', marginBottom: '1rem' }}>
            Pending Admin Approval
          </div>
          <p style={{ color: 'rgba(255,255,255,0.6)', lineHeight: 1.7, fontSize: '0.9rem' }}>
            Your officer registration is recorded on-chain and is pending admin approval. Once the admin approves your address, you will be able to review applications.
          </p>
          <Link href="/" style={{
            display: 'inline-block', marginTop: '2rem',
            background: 'var(--gold)', color: 'var(--ink)',
            padding: '0.85rem 2rem', borderRadius: '4px',
            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
            letterSpacing: '0.1em', textTransform: 'uppercase',
            textDecoration: 'none', fontWeight: 600,
          }}>
            Back to Home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      

      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '4rem 2rem' }}>
        <div className="mono-label" style={{ color: 'var(--muted)', marginBottom: '0.5rem' }}>Officer Registration</div>
        <h1 className="display-heading" style={{ fontSize: '4rem', marginBottom: '2.5rem' }}>Register</h1>

        {/* Wallet requirement */}
        {!isConnected ? (
          <div style={{
            padding: '1.5rem', background: 'rgba(201,168,76,0.08)',
            border: '1px solid rgba(201,168,76,0.25)', borderRadius: '8px',
            marginBottom: '2rem', textAlign: 'center',
          }}>
            <p className="mono-label" style={{ color: 'var(--gold)', marginBottom: '1rem' }}>Connect your wallet to register</p>
            <ConnectButton />
          </div>
        ) : (
          <div style={{
            padding: '0.75rem 1rem', background: 'rgba(43,181,165,0.08)',
            border: '1px solid rgba(43,181,165,0.25)', borderRadius: '6px',
            marginBottom: '2rem',
          }}>
            <span className="mono-label" style={{ color: 'var(--teal-light)' }}>
              Connected: {address?.slice(0, 6)}...{address?.slice(-4)}
            </span>
          </div>
        )}

        {/* Officer Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <Field label="Full Name" value={oName} onChange={setOName} placeholder="Suresh Kumar" />
        
          <Field label="Enter ENS Domain" value={oDistrict} onChange={setODistrict} placeholder="helloworld.eth" />
        </div>

        {/* Error display */}
        {txError && (
          <div style={{
            marginTop: '1rem', padding: '0.75rem 1rem',
            background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.2)',
            borderRadius: '6px', color: '#e05050', fontSize: '0.82rem',
          }}>
            {txError}
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={!isConnected || registering || isRegisteringOnChain}
          style={{
            marginTop: '2.5rem', width: '100%',
            background: (isConnected && !registering && !isRegisteringOnChain) ? 'var(--ink)' : 'var(--border)',
            color: (isConnected && !registering && !isRegisteringOnChain) ? 'var(--paper)' : 'var(--muted)',
            padding: '1rem', borderRadius: '4px', border: 'none',
            fontFamily: 'JetBrains Mono, monospace', fontSize: '0.75rem',
            letterSpacing: '0.1em', textTransform: 'uppercase',
            cursor: (isConnected && !registering && !isRegisteringOnChain) ? 'pointer' : 'not-allowed',
            fontWeight: 600,
          }}
        >
          {registering
            ? (statusMsg ? `${statusMsg}` : '⏳ Processing...')
            : isRegisteringOnChain
            ? '⏳ Registering on-chain...'
            : 'Submit for Approval →'}
        </button>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder }: {
  label: string; value: string;
  onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div>
      <label className="mono-label" style={{ color: 'var(--muted)', display: 'block', marginBottom: '0.5rem' }}>{label}</label>
      <input
        type="text" value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: '100%', padding: '0.85rem 1rem',
          background: 'transparent', border: '1px solid var(--border)',
          borderRadius: '4px', fontSize: '0.9rem', color: 'var(--ink)',
          outline: 'none', fontFamily: 'DM Sans, sans-serif',
        }}
      />
    </div>
  )
}

const selectStyle: React.CSSProperties = {
  width: '100%', padding: '0.85rem 1rem',
  background: 'var(--paper)', border: '1px solid var(--border)',
  borderRadius: '4px', fontSize: '0.9rem', color: 'var(--ink)',
  outline: 'none', fontFamily: 'DM Sans, sans-serif',
}
