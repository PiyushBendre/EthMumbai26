import { expect } from "chai";
import { ethers } from "hardhat";
import { CertEscrow } from "../typechain-types";

describe("CertEscrow", function () {
  let escrow: CertEscrow;
  let admin: any, citizen: any, officer: any;
  const ENS_REGISTRY = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e";
  const MOCK_ENS_NODE = ethers.keccak256(ethers.toUtf8Bytes("officer.certchain.eth"));
  const CERT_FEE = ethers.parseEther("0.001");

  beforeEach(async () => {
    [admin, citizen, officer] = await ethers.getSigners();
    const CertEscrow = await ethers.getContractFactory("CertEscrow");
    escrow = await CertEscrow.deploy(ENS_REGISTRY);

    // Admin verifies officer with ENS node
    await escrow.connect(admin).verifyOfficer(MOCK_ENS_NODE, officer.address);
  });

  it("allows citizen to submit application with correct fee", async () => {
    const tx = await escrow.connect(citizen).submit(
      "income",
      "fileverse-ddoc-hash-abc123",
      officer.address,
      { value: CERT_FEE }
    );
    const receipt = await tx.wait();
    expect(receipt?.status).to.equal(1);
  });

  it("reverts if fee is incorrect", async () => {
    await expect(
      escrow.connect(citizen).submit(
        "income",
        "hash",
        officer.address,
        { value: ethers.parseEther("0.0005") }
      )
    ).to.be.revertedWith("CertEscrow: incorrect fee");
  });

  it("officer can approve and receives fee", async () => {
    // Submit
    const submitTx = await escrow.connect(citizen).submit(
      "income", "hash-123", officer.address, { value: CERT_FEE }
    );
    const receipt = await submitTx.wait();
    const event = receipt?.logs.find((l: any) => l.fragment?.name === "ApplicationSubmitted");
    const appId = (event as any).args[0];

    const officerBalanceBefore = await ethers.provider.getBalance(officer.address);

    // Approve
    await escrow.connect(officer).approve(appId, MOCK_ENS_NODE, "issued-cert-hash-xyz");

    const officerBalanceAfter = await ethers.provider.getBalance(officer.address);
    expect(officerBalanceAfter).to.be.gt(officerBalanceBefore);

    const app = await escrow.getApplication(appId);
    expect(app.status).to.equal(1); // APPROVED
  });

  it("officer can reject and citizen gets refund", async () => {
    const submitTx = await escrow.connect(citizen).submit(
      "income", "hash-456", officer.address, { value: CERT_FEE }
    );
    const receipt = await submitTx.wait();
    const event = receipt?.logs.find((l: any) => l.fragment?.name === "ApplicationSubmitted");
    const appId = (event as any).args[0];

    const citizenBalanceBefore = await ethers.provider.getBalance(citizen.address);

    await escrow.connect(officer).reject(appId, MOCK_ENS_NODE, "Incomplete documents");

    const citizenBalanceAfter = await ethers.provider.getBalance(citizen.address);
    expect(citizenBalanceAfter).to.be.gt(citizenBalanceBefore);

    const app = await escrow.getApplication(appId);
    expect(app.status).to.equal(2); // REJECTED
    expect(app.rejectionReason).to.equal("Incomplete documents");
  });

  it("unverified officer cannot approve", async () => {
    const [,, , fakeOfficer] = await ethers.getSigners();
    const fakeNode = ethers.keccak256(ethers.toUtf8Bytes("fake.eth"));

    const submitTx = await escrow.connect(citizen).submit(
      "income", "hash-789", fakeOfficer.address, { value: CERT_FEE }
    );
    const receipt = await submitTx.wait();
    const event = receipt?.logs.find((l: any) => l.fragment?.name === "ApplicationSubmitted");
    const appId = (event as any).args[0];

    await expect(
      escrow.connect(fakeOfficer).approve(appId, fakeNode, "cert-hash")
    ).to.be.revertedWith("CertEscrow: ENS node not a verified officer");
  });
});
