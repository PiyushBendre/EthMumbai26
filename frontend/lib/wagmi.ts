'use client'
import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { sepolia } from 'wagmi/chains'
import { http, fallback } from 'wagmi'

export const wagmiConfig = getDefaultConfig({
  appName: 'Sarkar On-Chain',
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_ID || 'demo',
  chains: [sepolia],
  transports: {
    [sepolia.id]: fallback([
      http('https://ethereum-sepolia-rpc.publicnode.com'),
      http('https://rpc.ankr.com/eth_sepolia'),
      http('https://1rpc.io/sepolia'),
      http('https://eth-sepolia.g.alchemy.com/v2/-CLnDmJnC8W5ppfIxoXkr'),
      http('https://sepolia.infura.io/v3/'),
    ]),
  },
  ssr: true,
})

export const ESCROW_ADDRESS = (process.env.NEXT_PUBLIC_ESCROW_ADDRESS || '0x0') as `0x${string}`
export const REGISTRY_ADDRESS = (process.env.NEXT_PUBLIC_REGISTRY_ADDRESS || '0x0') as `0x${string}`
export const SERVICE_ADDRESS = (process.env.NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS || '0x0') as `0x${string}`
export const MAIN_ADMIN_ADDRESS = (process.env.NEXT_PUBLIC_MAIN_ADMIN_ADDRESS || '0x0') as `0x${string}`

export const CERT_TYPES = [
  { id: 'income',   label: 'Income Certificate',   fee: '0.001', emoji: '💼' },
  { id: 'caste',    label: 'Caste Certificate',     fee: '0.001', emoji: '📋' },
  { id: 'domicile', label: 'Domicile Certificate',  fee: '0.001', emoji: '🏠' },
  { id: 'birth',    label: 'Birth Certificate',     fee: '0.0005', emoji: '👶' },
  { id: 'death',    label: 'Death Certificate',     fee: '0.0005', emoji: '📜' },
  { id: 'marriage', label: 'Marriage Certificate',  fee: '0.002', emoji: '💍' },
]
