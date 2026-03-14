# CertChain — ETHMumbai Hackathon

Privacy-first, decentralised certificate issuance platform.

## Sponsor Tracks
- **Fileverse** — E2E encrypted document storage via ddocs
- **ENS** — On-chain role management via ENS text records
- **Escrow** — Trustless fee settlement via Solidity smart contract

## Quick Start

### 1. Clone & Install

```bash
# Frontend
cd frontend
npm install

# Contracts
cd contracts
npm install
npm install --save-dev @nomicfoundation/hardhat-toolbox
```

### 2. Environment

Copy `.env.example` to `.env.local` in `/frontend` and fill in:

```
NEXT_PUBLIC_WALLETCONNECT_ID=   # from cloud.walletconnect.com
NEXT_PUBLIC_RPC_URL=            # Sepolia RPC (Alchemy/Infura)
NEXT_PUBLIC_ESCROW_ADDRESS=     # after deploying contracts
NEXT_PUBLIC_REGISTRY_ADDRESS=   # after deploying contracts
NEXT_PUBLIC_FILEVERSE_API_KEY=  # from fileverse.io
```

### 3. Deploy Contracts

```bash
cd contracts
cp .env.example .env
# Fill: PRIVATE_KEY, RPC_URL, ETHERSCAN_API_KEY

npx hardhat run scripts/deploy.ts --network sepolia
# Copy output addresses to frontend .env.local
```

### 4. Run Frontend

```bash
cd frontend
npm run dev
# Open http://localhost:3000
```

## Architecture

```
User submits docs → Fileverse API (E2E encrypted ddoc)
                         ↓ ddoc hash
     escrow.submit(certType, ddocHash, officer, {value: fee})
                         ↓ fee locked
     Officer reviews via Fileverse ddoc link
                         ↓
     Officer calls escrow.approve(appId, ensNode, issuedHash)
     → ENS modifier: ensResolver.text(node, "role") == "officer" ✓
     → fee.transfer(officer.address) ✓
     → issuedDdocHash stored on-chain ✓
```

## Smart Contracts (Sepolia)

- `CertEscrow.sol` — Main escrow with ENS role gate
- `CertRegistry.sol` — Issued certificate registry

## Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/register` | Citizen & officer registration |
| `/apply` | Multi-step certificate application |
| `/citizen` | Track applications, download certs |
| `/dashboard/officer` | Review queue, approve/reject |
| `/dashboard/admin` | Role management, fee config |
| `/verify` | Public certificate verification |

## ENS Role System

```
Admin calls: ensResolver.setText(officerNode, "role", "officer")
             ensResolver.setText(officerNode, "district", "mumbai")
             ensResolver.setText(officerNode, "department", "revenue")

Contract gate:
  modifier onlyOfficer(bytes32 ensNode) {
    require(ensResolver.text(ensNode, "role") == "officer");
    _;
  }
```
