# SARKAR ONCHAIN

> **Transparent, tamper-proof, corruption-resistant government certificate issuance — powered by blockchain.**

SARKAR ON-CHAIN  moves the entire government certificate workflow onto the blockchain, replacing opaque, corruption-prone paper processes with a system that is transparent, verifiable, and accountable by design.

---

## The Problem

Getting a government certificate — income, caste, domicile, birth, death, or marriage — is a nightmare for hundreds of millions of people:

- **Opaque** — You submit an application and have no way to track what's happening.
- **Corrupt** — Fees are collected in cash with no receipts. Officers can delay indefinitely or demand bribes.
- **Inefficient** — Paper-based, manual, siloed. Lost files, re-submissions, endless waiting.
- **Unverifiable** — Certificates are trivially forged. Verification requires calling an office or trusting a photocopy.

---

## Our Solution

CertChain digitizes the entire lifecycle — application, review, issuance, and verification — on the Ethereum blockchain, introducing economic incentives that make corruption structurally impossible.

### How It Works

The system has three actors:

#### 1. Citizen

- Navigate to `/apply` and select a certificate type (Income, Caste, Domicile, Birth, Death, Marriage).
- Upload supporting documents — they are **end-to-end encrypted via Fileverse** before anything touches the blockchain.
- On submission, a small ETH fee is **locked in a smart-contract escrow** (not sent to anyone).
- Track application status in real time on your dashboard.

#### 2. Officer

- Government officers register and await admin approval.
- Approved officers see a queue of assigned applications.
- They review the encrypted documents and take action:
  - **Approve** → Certificate is issued on-chain. Escrow is **automatically released** to the officer's wallet.
  - **Reject** → A written reason is recorded on-chain. Escrow is **automatically refunded** to the citizen.
- **Key insight:** Officers only get paid when they actually do their job. No room to collect a fee and sit on the application.

#### 3. Admin

- Controls officer onboarding — reviews and approves or revokes officer registrations.
- Acts as the governance layer ensuring only legitimate officials operate in the system.


## Privacy by Design

SARKAR ONCHAIN protects citizen identity while interacting with a public blockchain:

- **ENS Identities** — Users interact through human-readable names (`citizen.eth`) rather than exposing raw 32-character wallet addresses. This makes the system safer and more accessible for both citizens and officers.
- **Off-chain Document Storage** — Sensitive documents are stored securely off-chain via Fileverse. Only their **hash references** are recorded on the blockchain.
- **End-to-End Encryption** — Documents are encrypted using the Fileverse npm package before upload. The encrypted hash is routed through Fileverse and can only be verified by the AI agent and the assigned officer.
- **Zero Exposure** — Personal information is never revealed publicly on-chain. Verification happens without compromising privacy.

---
## Challenges We Faced

### Fileverse Integration
- After deployment, encrypted document hashes were sometimes not detected or displayed on Fileverse.
- Initial document retrieval took ~5 minutes due to time-complexity issues. We optimized the process and **reduced the delay significantly**.
- Uploaded documents were not being retrieved properly in the records table. After continuous overnight debugging, we identified and resolved all root causes.

### Encrypted Hash Routing
- Fileverse was not accepting the encrypted hash directly. We solved this by **routing the particular key to the encrypted hash**, enabling proper verification.

### Cloudflare Latency
- Document approval through Cloudflare was initially slow. We **minimized the response time to ~10 seconds**.

---

## Why This Matters

| Traditional System | SARKAR ONCHAIN |
|---|---|
| Submit and pray | Real-time tracking on dashboard |
| Cash fees, no receipts | ETH escrow with automatic settlement |
| Officers delay without consequence | Officers only paid on approval |
| Paper certificates, easy to forge | On-chain certificates, tamper-proof |
| No verification mechanism | Publicly verifiable on blockchain |
| Wallet addresses expose identity | ENS names protect privacy |


---

> *"An officer only gets paid when they actually do their job. There's no room to collect a fee and sit on the application."*
