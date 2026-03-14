// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CertRegistry
 * @notice On-chain registry of issued certificates.
 *         Each certificate references a Fileverse ddoc hash.
 *         Anyone can verify a certificate's validity by certId.
 */
contract CertRegistry {
    struct Certificate {
        bytes32 certId;
        bytes32 appId;
        address citizen;
        address officer;
        string certType;
        string ddocHash;       // Fileverse issued certificate ddoc
        uint256 issuedAt;
        bool valid;
    }

    // certId => Certificate
    mapping(bytes32 => Certificate) public certificates;
    // citizen address => their cert IDs
    mapping(address => bytes32[]) public citizenCerts;
    // appId => certId (one app → one cert)
    mapping(bytes32 => bytes32) public appToCert;

    address public escrowContract;
    address public admin;

    event CertificateIssued(
        bytes32 indexed certId,
        address indexed citizen,
        address indexed officer,
        string certType,
        string ddocHash
    );
    event CertificateRevoked(bytes32 indexed certId, string reason);

    modifier onlyEscrow() {
        require(msg.sender == escrowContract, "CertRegistry: only escrow can register");
        _;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "CertRegistry: not admin");
        _;
    }

    constructor(address _escrow) {
        escrowContract = _escrow;
        admin = msg.sender;
    }

    /// @notice Register a new issued certificate (called by CertEscrow on approval)
    function register(
        bytes32 appId,
        address citizen,
        address officer,
        string calldata certType,
        string calldata ddocHash
    ) external onlyEscrow returns (bytes32) {
        bytes32 certId = keccak256(
            abi.encodePacked(appId, citizen, officer, block.timestamp)
        );

        certificates[certId] = Certificate({
            certId: certId,
            appId: appId,
            citizen: citizen,
            officer: officer,
            certType: certType,
            ddocHash: ddocHash,
            issuedAt: block.timestamp,
            valid: true
        });

        citizenCerts[citizen].push(certId);
        appToCert[appId] = certId;

        emit CertificateIssued(certId, citizen, officer, certType, ddocHash);
        return certId;
    }

    /// @notice Revoke a certificate (admin only, e.g. fraud discovered)
    function revoke(bytes32 certId, string calldata reason) external onlyAdmin {
        require(certificates[certId].issuedAt > 0, "CertRegistry: cert not found");
        certificates[certId].valid = false;
        emit CertificateRevoked(certId, reason);
    }

    /// @notice Verify a certificate — returns validity and full data
    function verify(bytes32 certId)
        external
        view
        returns (bool isValid, Certificate memory cert)
    {
        cert = certificates[certId];
        isValid = cert.valid && cert.issuedAt > 0;
    }

    /// @notice Get all cert IDs for a citizen
    function getCitizenCerts(address citizen) external view returns (bytes32[] memory) {
        return citizenCerts[citizen];
    }

    /// @notice Get cert by application ID
    function getCertByApp(bytes32 appId) external view returns (Certificate memory) {
        return certificates[appToCert[appId]];
    }
}
