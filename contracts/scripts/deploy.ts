import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  // ENS Registry address (same on mainnet + all testnets)
  const ENS_REGISTRY = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e";

  // Deploy CertEscrow
  const CertEscrow = await ethers.getContractFactory("CertEscrow");
  const escrow = await CertEscrow.deploy(ENS_REGISTRY);
  await escrow.waitForDeployment();
  console.log("CertEscrow deployed to:", await escrow.getAddress());

  // Deploy CertRegistry (pass escrow address)
  const CertRegistry = await ethers.getContractFactory("CertRegistry");
  const registry = await CertRegistry.deploy(await escrow.getAddress());
  await registry.waitForDeployment();
  console.log("CertRegistry deployed to:", await registry.getAddress());

  // Deploy TransparentService with specified mainAdmin
  const MAIN_ADMIN = "0x30e77463369433E6D3d33873C1CCD965ca308440";
  const TransparentService = await ethers.getContractFactory("TransparentService");
  const transparentService = await TransparentService.deploy(MAIN_ADMIN);
  await transparentService.waitForDeployment();
  console.log("TransparentService deployed to:", await transparentService.getAddress());
  console.log("Main Admin set to:", MAIN_ADMIN);

  console.log("\n=== Add to your .env.local ===");
  console.log(`NEXT_PUBLIC_ESCROW_ADDRESS=${await escrow.getAddress()}`);
  console.log(`NEXT_PUBLIC_REGISTRY_ADDRESS=${await registry.getAddress()}`);
  console.log(`NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=${await transparentService.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
