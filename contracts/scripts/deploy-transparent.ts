import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying TransparentService with:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");

  const TransparentService = await ethers.getContractFactory("TransparentService");
  const contract = await TransparentService.deploy(deployer.address);
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  console.log("TransparentService deployed to:", address);
  console.log("Main admin:", deployer.address);

  // Update frontend .env.local
  const envPath = path.join(__dirname, "../../frontend/.env.local");
  let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  if (env.includes("NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=")) {
    env = env.replace(/NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=.*/g, `NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=${address}`);
  } else {
    env += `\nNEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=${address}`;
  }
  if (env.includes("NEXT_PUBLIC_MAIN_ADMIN_ADDRESS=")) {
    env = env.replace(/NEXT_PUBLIC_MAIN_ADMIN_ADDRESS=.*/g, `NEXT_PUBLIC_MAIN_ADMIN_ADDRESS=${deployer.address}`);
  } else {
    env += `\nNEXT_PUBLIC_MAIN_ADMIN_ADDRESS=${deployer.address}`;
  }
  fs.writeFileSync(envPath, env.trim() + "\n");

  console.log("\n=== .env.local updated ===");
  console.log(`NEXT_PUBLIC_TRANSPARENT_SERVICE_ADDRESS=${address}`);
  console.log(`NEXT_PUBLIC_MAIN_ADMIN_ADDRESS=${deployer.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
