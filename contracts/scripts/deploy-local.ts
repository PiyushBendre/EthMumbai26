import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();

  const ENS_REGISTRY = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e";

  // Deploy CertEscrow
  const CertEscrow = await ethers.getContractFactory("CertEscrow");
  const escrow = await CertEscrow.deploy(ENS_REGISTRY);
  await escrow.waitForDeployment();
  const escrowAddress = await escrow.getAddress();

  // Deploy CertRegistry
  const CertRegistry = await ethers.getContractFactory("CertRegistry");
  const registry = await CertRegistry.deploy(escrowAddress);
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();

  // Write addresses to frontend .env.local
  const envPath = path.resolve(__dirname, "../../frontend/.env.local");
  const envContent = `NEXT_PUBLIC_WALLETCONNECT_ID=demo
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
NEXT_PUBLIC_ESCROW_ADDRESS=${escrowAddress}
NEXT_PUBLIC_REGISTRY_ADDRESS=${registryAddress}
NEXT_PUBLIC_FILEVERSE_API_KEY=
`;
  fs.writeFileSync(envPath, envContent, "utf8");

  // Also write a JSON for easy reading
  const jsonPath = path.resolve(__dirname, "../../deployed_addresses.json");
  fs.writeFileSync(jsonPath, JSON.stringify({
    escrow: escrowAddress,
    registry: registryAddress,
    deployer: deployer.address
  }, null, 2), "utf8");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
