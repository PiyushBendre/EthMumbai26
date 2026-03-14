'use client'
import { useCallback } from 'react'
import { usePublicClient } from 'wagmi'

/**
 * Hook to resolve ENS names on Sepolia testnet
 * Works around issues with wagmi's useEnsName on testnet
 */
export function useEnsNameSepolia() {
  const publicClient = usePublicClient()

  const resolveEnsName = useCallback(
    async (address: `0x${string}`): Promise<string | null> => {
      if (!publicClient) return null

      try {
        // Try standard getEnsName with Sepolia's Universal Resolver
        const name = await publicClient.getEnsName({
          address,
          universalResolverAddress: '0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A',
        })
        return name || null
      } catch (e) {
        console.log(`Standard ENS resolution failed for ${address}, trying raw RPC...`)
      }

      // Fallback: Try direct RPC call for reverse resolution
      try {
        const name = await publicClient.getEnsName({ address })
        return name || null
      } catch (e) {
        console.log(`Fallback ENS resolution also failed for ${address}`)
        return null
      }
    },
    [publicClient]
  )

  const resolveEnsAvatar = useCallback(
    async (name: string): Promise<string | null> => {
      if (!publicClient) return null
      try {
        const avatar = await publicClient.getEnsAvatar({ name })
        return avatar || null
      } catch {
        return null
      }
    },
    [publicClient]
  )

  return { resolveEnsName, resolveEnsAvatar }
}
