// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IENSResolver {
    function text(bytes32 node, string calldata key) external view returns (string memory);
}

interface IENSRegistry {
    function resolver(bytes32 node) external view returns (address);
    function owner(bytes32 node) external view returns (address);
}

/**
 * @title CertEscrow
 * @notice Trustless escrow for government certificate issuance.
 *         Documents stored on Fileverse (encrypted ddocs).
 *         Officer roles verified via ENS text records.
 *         Fee released to officer on approval, refunded on rejection.
 */
contract CertEscrow {
    IENSRegistry public ensRegistry;
    address public admin;

    // ENS Registry: 0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e (mainnet + sepolia)
    // For hackathon we simplify: store officer ENS nodes in a mapping approved by admin

    enum Status { PENDING, APPROVED, REJECTED }

    struct Application {
        bytes32 id;
        address payable user;
        address payable officer;
        uint256 fee;
        Status status;
        string filevDdocHash;      // Fileverse encrypted doc hash (submitted docs)
        string issuedDdocHash;     // Fileverse ddoc hash (issued certificate)
        string certType;
        uint256 createdAt;
        string rejectionReason;
    }

    // appId => Application
    mapping(bytes32 => Application) public applications;
    // all application IDs
    bytes32[] public allApplicationIds;
    // user address => their application IDs
    mapping(address => bytes32[]) public userApplications;
    // officer address => assigned application IDs
    mapping(address => bytes32[]) public officerApplications;

    // ENS node => is verified officer (set by admin)
    mapping(bytes32 => bool) public verifiedOfficerNodes;
    // ENS node => officer address
    mapping(bytes32 => address) public officerNodeAddress;

    // Certificate fee per type
    mapping(string => uint256) public certFees;

    event ApplicationSubmitted(
        bytes32 indexed appId,
        address indexed user,
        address indexed officer,
        string certType,
        uint256 fee
    );
    event ApplicationApproved(
        bytes32 indexed appId,
        address indexed officer,
        string issuedDdocHash
    );
    event ApplicationRejected(
        bytes32 indexed appId,
        address indexed officer,
        string reason
    );
    event OfficerVerified(bytes32 indexed ensNode, address indexed officer);
    event OfficerRevoked(bytes32 indexed ensNode);

    constructor(address _ensRegistry) {
        ensRegistry = IENSRegistry(_ensRegistry);
        admin = msg.sender;

        // Default fees (in wei)
        certFees["income"]    = 0.001 ether;
        certFees["caste"]     = 0.001 ether;
        certFees["domicile"]  = 0.001 ether;
        certFees["birth"]     = 0.0005 ether;
        certFees["death"]     = 0.0005 ether;
        certFees["marriage"]  = 0.002 ether;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "CertEscrow: not admin");
        _;
    }

    modifier onlyVerifiedOfficer(bytes32 ensNode) {
        require(verifiedOfficerNodes[ensNode], "CertEscrow: ENS node not a verified officer");
        require(officerNodeAddress[ensNode] == msg.sender, "CertEscrow: caller does not own this ENS node");
        _;
    }

    // ─── ADMIN FUNCTIONS ────────────────────────────────────────────────────

    /// @notice Admin verifies an officer by their ENS node
    function verifyOfficer(bytes32 ensNode, address officerAddress) external onlyAdmin {
        verifiedOfficerNodes[ensNode] = true;
        officerNodeAddress[ensNode] = officerAddress;
        emit OfficerVerified(ensNode, officerAddress);
    }

    /// @notice Admin revokes officer status
    function revokeOfficer(bytes32 ensNode) external onlyAdmin {
        verifiedOfficerNodes[ensNode] = false;
        emit OfficerRevoked(ensNode);
    }

    /// @notice Admin sets fee for a cert type
    function setCertFee(string calldata certType, uint256 fee) external onlyAdmin {
        certFees[certType] = fee;
    }

    // ─── CITIZEN FUNCTIONS ──────────────────────────────────────────────────

    /// @notice Submit a certificate application with encrypted doc hash and fee
    function submit(
        string calldata certType,
        string calldata filevDdocHash,
        address payable officer
    ) external payable returns (bytes32) {
        uint256 requiredFee = certFees[certType];
        require(requiredFee > 0, "CertEscrow: unknown cert type");
        require(msg.value == requiredFee, "CertEscrow: incorrect fee");

        bytes32 appId = keccak256(
            abi.encodePacked(msg.sender, certType, block.timestamp, filevDdocHash)
        );
        require(applications[appId].createdAt == 0, "CertEscrow: duplicate application");

        applications[appId] = Application({
            id: appId,
            user: payable(msg.sender),
            officer: officer,
            fee: msg.value,
            status: Status.PENDING,
            filevDdocHash: filevDdocHash,
            issuedDdocHash: "",
            certType: certType,
            createdAt: block.timestamp,
            rejectionReason: ""
        });

        allApplicationIds.push(appId);
        userApplications[msg.sender].push(appId);
        officerApplications[officer].push(appId);

        emit ApplicationSubmitted(appId, msg.sender, officer, certType, msg.value);
        return appId;
    }

    // ─── OFFICER FUNCTIONS ──────────────────────────────────────────────────

    /// @notice Approve application — releases fee to officer, stores issued cert ddoc
    function approve(
        bytes32 appId,
        bytes32 ensNode,
        string calldata issuedDdocHash
    ) external onlyVerifiedOfficer(ensNode) {
        Application storage app = applications[appId];
        require(app.status == Status.PENDING, "CertEscrow: not pending");
        require(app.officer == msg.sender, "CertEscrow: not assigned officer");

        app.status = Status.APPROVED;
        app.issuedDdocHash = issuedDdocHash;

        // Release fee to officer
        (bool sent,) = app.officer.call{value: app.fee}("");
        require(sent, "CertEscrow: fee transfer failed");

        emit ApplicationApproved(appId, msg.sender, issuedDdocHash);
    }

    /// @notice Reject application — refunds fee to citizen
    function reject(
        bytes32 appId,
        bytes32 ensNode,
        string calldata reason
    ) external onlyVerifiedOfficer(ensNode) {
        Application storage app = applications[appId];
        require(app.status == Status.PENDING, "CertEscrow: not pending");
        require(app.officer == msg.sender, "CertEscrow: not assigned officer");

        app.status = Status.REJECTED;
        app.rejectionReason = reason;

        // Refund fee to citizen
        (bool sent,) = app.user.call{value: app.fee}("");
        require(sent, "CertEscrow: refund failed");

        emit ApplicationRejected(appId, msg.sender, reason);
    }

    // ─── VIEW FUNCTIONS ─────────────────────────────────────────────────────

    function getApplication(bytes32 appId) external view returns (Application memory) {
        return applications[appId];
    }

    function getUserApplications(address user) external view returns (bytes32[] memory) {
        return userApplications[user];
    }

    function getOfficerApplications(address officer) external view returns (bytes32[] memory) {
        return officerApplications[officer];
    }

    function getAllApplicationIds() external view returns (bytes32[] memory) {
        return allApplicationIds;
    }

    function getCertFee(string calldata certType) external view returns (uint256) {
        return certFees[certType];
    }
}
