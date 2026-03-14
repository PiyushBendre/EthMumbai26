'use client'
import Link from 'next/link'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount } from 'wagmi'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import { MAIN_ADMIN_ADDRESS } from '@/lib/wagmi'
import { useIsVerifiedOfficer } from '@/hooks/useTransparentService'
import { useEnsNameSepolia } from '@/hooks/useEnsNameSepolia'

// Single main admin wallet
const ADMIN_ADDRESS = (MAIN_ADMIN_ADDRESS || '0x30e77463369433E6D3d33873C1CCD965ca308440').toLowerCase()

// Temporary hardcoded officers (until contract is redeployed with new admin)
const TEMP_OFFICERS = [
  '0x196256511cdD5e4b678e6A08F3d3Ab56117a4b26'.toLowerCase(),
]

interface NavLink {
  href: string
  label: string
  icon: string
  roles: string[]
}

const NAV_LINKS: NavLink[] = [
  { href: '/', label: 'Home', icon: '🏠', roles: ['public'] },
  { href: '/register', label: 'Register', icon: '📝', roles: ['public', 'citizen', 'officer', 'admin'] },
  { href: '/apply', label: 'Apply for Certificate', icon: '📄', roles: ['citizen'] },
  { href: '/citizen', label: 'My Applications', icon: '📋', roles: ['citizen'] },
  { href: '/officer', label: 'Review Requests', icon: '👮', roles: ['officer'] },
  { href: '/admin', label: 'Admin Panel', icon: '🔐', roles: ['admin'] }

]

const ROLE_CONFIG = {
  citizen: {
    title: '👤 Citizen',
    color: '#7bf796',
    bgColor: 'rgba(123, 247, 150, 0.1)',
  },
  officer: {
    title: '👮 Officer',
    color: '#7eb8f7',
    bgColor: 'rgba(126, 184, 247, 0.1)',
  },
  admin: {
    title: '🔐 Main Admin',
    color: '#f7a87b',
    bgColor: 'rgba(247, 168, 123, 0.1)',
  },
}

export function Navbar() {
  const { address, isConnected } = useAccount()
  const pathname = usePathname()
  const { resolveEnsName, resolveEnsAvatar } = useEnsNameSepolia()
  const [ensName, setEnsName] = useState<string | null>(null)
  const [ensAvatar, setEnsAvatar] = useState<string | null>(null)

  // Check if connected wallet is a verified officer on-chain
  const { data: isOfficerOnChain } = useIsVerifiedOfficer(address)

  // Resolve ENS name + avatar on Sepolia whenever address changes
  useEffect(() => {
    if (!address) {
      setEnsName(null)
      setEnsAvatar(null)
      return
    }
    resolveEnsName(address).then(name => {
      setEnsName(name)
      if (name) resolveEnsAvatar(name).then(avatar => setEnsAvatar(avatar))
      else setEnsAvatar(null)
    })
  }, [address, resolveEnsName, resolveEnsAvatar])

  const getRole = (): 'admin' | 'officer' | 'citizen' | 'public' => {
    if (!isConnected || !address) return 'public'
    if (address.toLowerCase() === ADMIN_ADDRESS) return 'admin'
    if (isOfficerOnChain || TEMP_OFFICERS.includes(address.toLowerCase())) return 'officer'
    return 'citizen'
  }

  const role = getRole()
  const roleConfig = role !== 'public' ? ROLE_CONFIG[role] : null

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/')

  const visibleLinks = NAV_LINKS.filter(link =>
    link.roles.includes('public') || (role !== 'public' && link.roles.includes(role))
  )

  return (
    <nav style={{
      padding: '1rem 2rem',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '2rem',
      background: 'var(--paper)',
    }}>
      {/* Logo */}
      <Link href="/" className="display-heading" style={{ fontSize: '1.8rem', textDecoration: 'none', color: 'var(--ink)' }}>
          Cert<span style={{ color: 'var(--gold)' }}>Chain</span>
        </Link>
      {/* Navigation Links */}
      <div style={{
        display: 'flex',
        gap: '0.5rem',
        flex: 1,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}>
        {visibleLinks.map(link => (
          <Link
            key={link.href + link.label}
            href={link.href}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              textDecoration: 'none',
              fontSize: '0.75rem',
              fontFamily: 'JetBrains Mono, monospace',
              fontWeight: isActive(link.href) ? 600 : 400,
              color: isActive(link.href) ? 'var(--ink)' : 'var(--muted)',
              background: isActive(link.href) ? 'var(--border)' : 'transparent',
              transition: 'all 0.2s ease',
              letterSpacing: '0.05em',
              cursor: 'pointer',
              border: '1px solid transparent',
            }}
          >
            {link.icon} {link.label}
          </Link>
        ))}
      </div>

      {/* Connect Button (custom account display) */}
      <ConnectButton.Custom>
        {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
          const ready = mounted
          if (!ready) return <div aria-hidden style={{ opacity: 0, pointerEvents: 'none', userSelect: 'none' }} />

          if (!account) {
            return (
              <button onClick={openConnectModal} style={{
                padding: '0.5rem 1.2rem',
                borderRadius: '6px',
                border: '1px solid var(--border)',
                background: 'var(--paper)',
                color: 'var(--ink)',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}>
                Connect Wallet
              </button>
            )
          }

          const avatarSrc = ensAvatar ?? account.ensAvatar ?? `https://effigy.im/a/${account.address}.svg`
          const displayName = ensName ?? account.ensName ?? account.displayName

          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              {/* Chain button — only Sepolia */}
             

              {/* Account button with avatar + ENS + role */}
              <button onClick={openAccountModal} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                padding: '0.4rem 0.8rem',
                borderRadius: '6px',
                border: roleConfig ? `1px solid ${roleConfig.color}` : '1px solid var(--border)',
                background: roleConfig ? roleConfig.bgColor : 'var(--paper)',
                cursor: 'pointer',
              }}>
                <img
                  src={avatarSrc}
                  alt="avatar"
                  width={24}
                  height={24}
                  style={{ borderRadius: '50%', flexShrink: 0 }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.1rem' }}>
                  <span style={{
                    fontSize: '0.78rem',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontWeight: 600,
                    color: roleConfig ? roleConfig.color : 'var(--ink)',
                  }}>
                    {displayName}
                  </span>
                  {roleConfig && (
                    <span style={{
                      fontSize: '0.6rem',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 600,
                      color: roleConfig.color,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      opacity: 0.8,
                    }}>
                      {role}
                    </span>
                  )}
                </div>
              </button>
            </div>
          )
        }}
      </ConnectButton.Custom>
    </nav>
  )
}
