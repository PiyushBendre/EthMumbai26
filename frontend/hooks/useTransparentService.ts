'use client'
import { useCallback, useState } from 'react'
import { useWriteContract, useReadContract, useAccount } from 'wagmi'
import { parseEther } from 'viem'
import { SERVICE_ADDRESS } from '@/lib/wagmi'

export { SERVICE_ADDRESS }

// ─── ABI ─────────────────────────────────────────────────────────────────────

export const TS_ABI =  [
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_mainAdmin",
          "type": "address"
        }
      ],
      "stateMutability": "nonpayable",
      "type": "constructor"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "adminDoc",
          "type": "string"
        }
      ],
      "name": "AdminDocumentUploaded",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "citizen",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "EscrowRefunded",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "amount",
          "type": "uint256"
        }
      ],
      "name": "EscrowReleased",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        }
      ],
      "name": "OfficerAssigned",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "name",
          "type": "string"
        }
      ],
      "name": "OfficerRegistered",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "bool",
          "name": "approved",
          "type": "bool"
        }
      ],
      "name": "OfficerVerified",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        }
      ],
      "name": "RequestCompleted",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "citizen",
          "type": "address"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "serviceType",
          "type": "string"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "escrowAmount",
          "type": "uint256"
        }
      ],
      "name": "RequestCreated",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "reason",
          "type": "string"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "escrowRefunded",
          "type": "uint256"
        }
      ],
      "name": "RequestRejected",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "officer",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "adminDoc",
          "type": "string"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "escrowReleased",
          "type": "uint256"
        }
      ],
      "name": "RequestVerified",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "citizen",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "userDoc",
          "type": "string"
        }
      ],
      "name": "UserDocumentUploaded",
      "type": "event"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "_adminDoc",
          "type": "string"
        }
      ],
      "name": "approveRequest",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        },
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "citizenRequests",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        }
      ],
      "name": "completeRequest",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "string",
          "name": "_serviceType",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "_userDoc",
          "type": "string"
        },
        {
          "internalType": "address",
          "name": "_officer",
          "type": "address"
        }
      ],
      "name": "createRequest",
      "outputs": [],
      "stateMutability": "payable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "escrowBalance",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_citizen",
          "type": "address"
        }
      ],
      "name": "getCitizenRequests",
      "outputs": [
        {
          "components": [
            {
              "internalType": "uint256",
              "name": "id",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "citizen",
              "type": "address"
            },
            {
              "internalType": "string",
              "name": "serviceType",
              "type": "string"
            },
            {
              "internalType": "enum TransparentService.Status",
              "name": "status",
              "type": "uint8"
            },
            {
              "internalType": "uint256",
              "name": "timestamp",
              "type": "uint256"
            },
            {
              "internalType": "string",
              "name": "userDoc",
              "type": "string"
            },
            {
              "internalType": "string",
              "name": "adminDoc",
              "type": "string"
            },
            {
              "internalType": "uint256",
              "name": "verifiedTimestamp",
              "type": "uint256"
            },
            {
              "internalType": "uint256",
              "name": "escrowAmount",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "assignedOfficer",
              "type": "address"
            },
            {
              "internalType": "bool",
              "name": "escrowReleased",
              "type": "bool"
            },
            {
              "internalType": "string",
              "name": "rejectionReason",
              "type": "string"
            }
          ],
          "internalType": "struct TransparentService.ServiceRequest[]",
          "name": "",
          "type": "tuple[]"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        }
      ],
      "name": "getEscrowBalance",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_addr",
          "type": "address"
        }
      ],
      "name": "getOfficer",
      "outputs": [
        {
          "components": [
            {
              "internalType": "bool",
              "name": "registered",
              "type": "bool"
            },
            {
              "internalType": "bool",
              "name": "verified",
              "type": "bool"
            },
            {
              "internalType": "uint256",
              "name": "registeredAt",
              "type": "uint256"
            },
            {
              "internalType": "uint256",
              "name": "verifiedAt",
              "type": "uint256"
            },
            {
              "internalType": "string",
              "name": "name",
              "type": "string"
            },
            {
              "internalType": "string",
              "name": "district",
              "type": "string"
            },
            {
              "internalType": "string",
              "name": "department",
              "type": "string"
            }
          ],
          "internalType": "struct TransparentService.Officer",
          "name": "",
          "type": "tuple"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_officer",
          "type": "address"
        }
      ],
      "name": "getOfficerEarnings",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "getOfficerList",
      "outputs": [
        {
          "internalType": "address[]",
          "name": "",
          "type": "address[]"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_officer",
          "type": "address"
        }
      ],
      "name": "getOfficerRequests",
      "outputs": [
        {
          "components": [
            {
              "internalType": "uint256",
              "name": "id",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "citizen",
              "type": "address"
            },
            {
              "internalType": "string",
              "name": "serviceType",
              "type": "string"
            },
            {
              "internalType": "enum TransparentService.Status",
              "name": "status",
              "type": "uint8"
            },
            {
              "internalType": "uint256",
              "name": "timestamp",
              "type": "uint256"
            },
            {
              "internalType": "string",
              "name": "userDoc",
              "type": "string"
            },
            {
              "internalType": "string",
              "name": "adminDoc",
              "type": "string"
            },
            {
              "internalType": "uint256",
              "name": "verifiedTimestamp",
              "type": "uint256"
            },
            {
              "internalType": "uint256",
              "name": "escrowAmount",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "assignedOfficer",
              "type": "address"
            },
            {
              "internalType": "bool",
              "name": "escrowReleased",
              "type": "bool"
            },
            {
              "internalType": "string",
              "name": "rejectionReason",
              "type": "string"
            }
          ],
          "internalType": "struct TransparentService.ServiceRequest[]",
          "name": "",
          "type": "tuple[]"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        }
      ],
      "name": "getRequest",
      "outputs": [
        {
          "components": [
            {
              "internalType": "uint256",
              "name": "id",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "citizen",
              "type": "address"
            },
            {
              "internalType": "string",
              "name": "serviceType",
              "type": "string"
            },
            {
              "internalType": "enum TransparentService.Status",
              "name": "status",
              "type": "uint8"
            },
            {
              "internalType": "uint256",
              "name": "timestamp",
              "type": "uint256"
            },
            {
              "internalType": "string",
              "name": "userDoc",
              "type": "string"
            },
            {
              "internalType": "string",
              "name": "adminDoc",
              "type": "string"
            },
            {
              "internalType": "uint256",
              "name": "verifiedTimestamp",
              "type": "uint256"
            },
            {
              "internalType": "uint256",
              "name": "escrowAmount",
              "type": "uint256"
            },
            {
              "internalType": "address",
              "name": "assignedOfficer",
              "type": "address"
            },
            {
              "internalType": "bool",
              "name": "escrowReleased",
              "type": "bool"
            },
            {
              "internalType": "string",
              "name": "rejectionReason",
              "type": "string"
            }
          ],
          "internalType": "struct TransparentService.ServiceRequest",
          "name": "",
          "type": "tuple"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "getRequestCount",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_addr",
          "type": "address"
        }
      ],
      "name": "isVerifiedOfficer",
      "outputs": [
        {
          "internalType": "bool",
          "name": "",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "mainAdmin",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "name": "officerEarnings",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "officerList",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        },
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "officerRequests",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        }
      ],
      "name": "officers",
      "outputs": [
        {
          "internalType": "bool",
          "name": "registered",
          "type": "bool"
        },
        {
          "internalType": "bool",
          "name": "verified",
          "type": "bool"
        },
        {
          "internalType": "uint256",
          "name": "registeredAt",
          "type": "uint256"
        },
        {
          "internalType": "uint256",
          "name": "verifiedAt",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "name",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "district",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "department",
          "type": "string"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "string",
          "name": "_name",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "_district",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "_department",
          "type": "string"
        }
      ],
      "name": "registerAsOfficer",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "_reason",
          "type": "string"
        }
      ],
      "name": "rejectRequest",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "requestCount",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "requests",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "id",
          "type": "uint256"
        },
        {
          "internalType": "address",
          "name": "citizen",
          "type": "address"
        },
        {
          "internalType": "string",
          "name": "serviceType",
          "type": "string"
        },
        {
          "internalType": "enum TransparentService.Status",
          "name": "status",
          "type": "uint8"
        },
        {
          "internalType": "uint256",
          "name": "timestamp",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "userDoc",
          "type": "string"
        },
        {
          "internalType": "string",
          "name": "adminDoc",
          "type": "string"
        },
        {
          "internalType": "uint256",
          "name": "verifiedTimestamp",
          "type": "uint256"
        },
        {
          "internalType": "uint256",
          "name": "escrowAmount",
          "type": "uint256"
        },
        {
          "internalType": "address",
          "name": "assignedOfficer",
          "type": "address"
        },
        {
          "internalType": "bool",
          "name": "escrowReleased",
          "type": "bool"
        },
        {
          "internalType": "string",
          "name": "rejectionReason",
          "type": "string"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_id",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "_userDoc",
          "type": "string"
        }
      ],
      "name": "uploadUserDocument",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "address",
          "name": "_officer",
          "type": "address"
        },
        {
          "internalType": "bool",
          "name": "_approve",
          "type": "bool"
        }
      ],
      "name": "verifyOfficer",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ] as const

// ─── Write Hooks ─────────────────────────────────────────────────────────────

export function useRegisterAsOfficer() {
  const { writeContract, isPending } = useWriteContract()

  const register = useCallback(
    (name: string, district: string, department: string) => {
      writeContract({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'registerAsOfficer',
        args: [name, district, department],
      })
    },
    [writeContract]
  )

  return { register, isPending }
}

export function useCreateRequest() {
  const { writeContractAsync, isPending } = useWriteContract()

  const createRequest = useCallback(
    async (serviceType: string, userDoc: string, officerAddress: string, escrowAmount: string) => {
      return writeContractAsync({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'createRequest',
        args: [serviceType, userDoc, officerAddress as `0x${string}`],
        value: parseEther(escrowAmount),
      })
    },
    [writeContractAsync]
  )

  return { createRequest, isPending }
}

export function useApproveRequest() {
  const { writeContractAsync, isPending } = useWriteContract()

  const approve = useCallback(
    async (id: bigint, adminDoc: string) => {
      return writeContractAsync({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'approveRequest',
        args: [id, adminDoc],
        gas: 500000n,
      })
    },
    [writeContractAsync]
  )

  return { approve, isPending }
}

export function useRejectRequest() {
  const { writeContractAsync, isPending } = useWriteContract()

  const reject = useCallback(
    async (id: bigint, reason: string) => {
      return writeContractAsync({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'rejectRequest',
        args: [id, reason],
      })
    },
    [writeContractAsync]
  )

  return { reject, isPending }
}

export function useUploadUserDocument() {
  const { writeContract, isPending } = useWriteContract()

  const upload = useCallback(
    (id: bigint, userDoc: string) => {
      writeContract({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'uploadUserDocument',
        args: [id, userDoc],
      })
    },
    [writeContract]
  )

  return { upload, isPending }
}

export function useVerifyOfficer() {
  const { writeContractAsync, isPending } = useWriteContract()

  const verifyOfficer = useCallback(
    async (officerAddress: string, approve: boolean) => {
      return writeContractAsync({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'verifyOfficer',
        args: [officerAddress as `0x${string}`, approve],
        gas: 100000n,
      })
    },
    [writeContractAsync]
  )

  return { verifyOfficer, isPending }
}

export function useCompleteRequest() {
  const { writeContract, isPending } = useWriteContract()

  const complete = useCallback(
    (id: bigint) => {
      writeContract({
        address: SERVICE_ADDRESS,
        abi: TS_ABI,
        functionName: 'completeRequest',
        args: [id],
      })
    },
    [writeContract]
  )

  return { complete, isPending }
}

export function useRequest(id: bigint | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getRequest',
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined },
  })
}

export function useCitizenRequests(citizenAddress: string | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getCitizenRequests',
    args: citizenAddress ? [citizenAddress as `0x${string}`] : undefined,
    query: { enabled: !!citizenAddress },
  })
}

export function useOfficerRequests(officerAddress: string | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getOfficerRequests',
    args: officerAddress ? [officerAddress as `0x${string}`] : undefined,
    query: { enabled: !!officerAddress },
  })
}

export function useOfficer(officerAddress: string | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getOfficer',
    args: officerAddress ? [officerAddress as `0x${string}`] : undefined,
    query: { enabled: !!officerAddress },
  })
}

export function useIsVerifiedOfficer(officerAddress: string | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'isVerifiedOfficer',
    args: officerAddress ? [officerAddress as `0x${string}`] : undefined,
    query: { enabled: !!officerAddress },
  })
}

export function useOfficerEarnings(officerAddress: string | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getOfficerEarnings',
    args: officerAddress ? [officerAddress as `0x${string}`] : undefined,
    query: { enabled: !!officerAddress },
  })
}

export function useOfficerList() {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getOfficerList',
  })
}

export function useRequestCount() {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getRequestCount',
  })
}

export function useEscrowBalance(id: bigint | undefined) {
  return useReadContract({
    address: SERVICE_ADDRESS,
    abi: TS_ABI,
    functionName: 'getEscrowBalance',
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined },
  })
}
