'use client'
import { useEffect, useState } from 'react'
import { useAccount, useEnsName } from 'wagmi'
import { getENSRole, getENSDistrict, getENSDepartment, type Role } from '@/lib/ens'

export interface UserProfile {
  address: `0x${string}` | undefined
  ensName: string | null
  role: Role
  district: string | null
  department: string | null
  loading: boolean
  isConnected: boolean
}

export function useRole(): UserProfile {
  const { address, isConnected } = useAccount()
  const { data: ensName } = useEnsName({ address })
  const [role, setRole] = useState<Role>(null)
  const [district, setDistrict] = useState<string | null>(null)
  const [department, setDepartment] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!ensName) {
      setRole(null)
      setLoading(false)
      return
    }

    setLoading(true)
    Promise.all([
      getENSRole(ensName),
      getENSDistrict(ensName),
      getENSDepartment(ensName),
    ]).then(([r, d, dept]) => {
      setRole(r)
      setDistrict(d)
      setDepartment(dept)
      setLoading(false)
    })
  }, [ensName])

  return {
    address,
    ensName: ensName || null,
    role,
    district,
    department,
    loading,
    isConnected,
  }
}
