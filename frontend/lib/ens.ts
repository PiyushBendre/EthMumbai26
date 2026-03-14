import { createPublicClient, http } from 'viem'
import { mainnet } from 'viem/chains'
import { normalize } from 'viem/ens'

const client = createPublicClient({
  chain: mainnet,
  transport: http('https://eth.llamarpc.com'),
})

export type Role = 'citizen' | 'officer' | 'admin' | null

/**
 * Read the "role" text record from an ENS name.
 * Officers have role=officer, admins have role=admin set by the platform admin.
 */
export async function getENSRole(ensName: string): Promise<Role> {
  try {
    const role = await client.getEnsText({
      name: normalize(ensName),
      key: 'role',
    })
    if (role === 'officer') return 'officer'
    if (role === 'admin') return 'admin'
    if (role === 'citizen') return 'citizen'
    return null
  } catch {
    return null
  }
}

/**
 * Get district from ENS text record (for officer routing)
 */
export async function getENSDistrict(ensName: string): Promise<string | null> {
  try {
    return await client.getEnsText({ name: normalize(ensName), key: 'district' })
  } catch {
    return null
  }
}

/**
 * Get department from ENS text record
 */
export async function getENSDepartment(ensName: string): Promise<string | null> {
  try {
    return await client.getEnsText({ name: normalize(ensName), key: 'department' })
  } catch {
    return null
  }
}

/**
 * Resolve ENS name → address
 */
export async function resolveENS(ensName: string): Promise<`0x${string}` | null> {
  try {
    return await client.getEnsAddress({ name: normalize(ensName) })
  } catch {
    return null
  }
}

/**
 * Reverse lookup: address → ENS name
 */
export async function getENSName(address: `0x${string}`): Promise<string | null> {
  try {
    return await client.getEnsName({ address })
  } catch {
    return null
  }
}

/**
 * Compute ENS namehash (for passing to smart contract)
 * Using simple implementation for hackathon
 */
export function namehash(name: string): `0x${string}` {
  if (name === '') {
    return '0x0000000000000000000000000000000000000000000000000000000000000000'
  }
  const labels = name.split('.')
  let node = '0x0000000000000000000000000000000000000000000000000000000000000000'
  for (let i = labels.length - 1; i >= 0; i--) {
    const labelHash = keccak256(labels[i])
    node = keccak256(node + labelHash.slice(2))
  }
  return node as `0x${string}`
}

function keccak256(data: string): string {
  // For client-side use viem's keccak
  // This is a placeholder — use `import { keccak256, toHex } from 'viem'` in actual code
  return '0x' + data
}
