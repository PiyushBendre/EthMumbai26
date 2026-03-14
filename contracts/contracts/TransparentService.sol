// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract TransparentService {
    // Status: Pending → InProgress (rejected) → Verified (approved) → Completed
    enum Status { Pending, InProgress, Verified, Completed }

    struct ServiceRequest {
        uint256 id;
        address citizen;
        string serviceType;
        Status status;
        uint256 timestamp;
        string userDoc;           // Fileverse ddocId — citizen uploaded docs
        string adminDoc;          // Fileverse ddocId — issued certificate
        uint256 verifiedTimestamp;
        uint256 escrowAmount;     // Amount locked by citizen
        address assignedOfficer;  // Officer assigned to verify this request
        bool escrowReleased;      // Has escrow been released to officer?
        string rejectionReason;   // Reason if rejected
    }

    address public mainAdmin;

    struct Officer {
        bool registered;
        bool verified;
        uint256 registeredAt;
        uint256 verifiedAt;
        string name;
        string district;
        string department;
    }

    // Track officers and a list for enumeration
    mapping(address => Officer) public officers;
    address[] public officerList;

    // Escrow tracking
    mapping(uint256 => uint256) public escrowBalance; // requestId => amount
    mapping(address => uint256) public officerEarnings; // officer => total earned

    uint256 public requestCount;
    mapping(uint256 => ServiceRequest) public requests;
    mapping(address => uint256[]) public citizenRequests;
    mapping(address => uint256[]) public officerRequests;

    event RequestCreated(uint256 indexed id, address indexed citizen, address indexed officer, string serviceType, uint256 escrowAmount);
    event UserDocumentUploaded(uint256 indexed id, address indexed citizen, string userDoc);
    event AdminDocumentUploaded(uint256 indexed id, address indexed officer, string adminDoc);
    event RequestVerified(uint256 indexed id, address indexed officer, string adminDoc, uint256 escrowReleased);
    event RequestRejected(uint256 indexed id, address indexed officer, string reason, uint256 escrowRefunded);
    event OfficerRegistered(address indexed officer, string name);
    event OfficerVerified(address indexed officer, bool approved);
    event EscrowReleased(uint256 indexed id, address indexed officer, uint256 amount);
    event EscrowRefunded(uint256 indexed id, address indexed citizen, uint256 amount);
    event OfficerAssigned(uint256 indexed id, address indexed officer);
    event RequestCompleted(uint256 indexed id);

    modifier onlyVerifiedOfficer() {
        require(officers[msg.sender].verified, "Only verified officer");
        _;
    }

    modifier onlyCitizen(uint256 _id) {
        require(_id < requestCount, "Invalid request id");
        require(msg.sender == requests[_id].citizen, "Only citizen owner");
        _;
    }

    modifier onlyMainAdmin() {
        require(msg.sender == mainAdmin, "Only main admin");
        _;
    }

    constructor(address _mainAdmin) {
        mainAdmin = _mainAdmin;
    }

    /// @notice Create a new service request with escrow payment
    /// Citizen locks funds that will be released only when officer approves
    function createRequest(
        string memory _serviceType,
        string memory _userDoc,
        address _officer
    ) public payable {
        require(msg.value > 0, "Must include payment for escrow");
        // Allow submission without an officer (zero address), or with a verified officer
        if (_officer != address(0)) {
            require(officers[_officer].verified, "Officer not verified");
        }

        uint256 id = requestCount;
        ServiceRequest storage req = requests[id];
        
        req.id = id;
        req.citizen = msg.sender;
        req.serviceType = _serviceType;
        req.status = Status.Pending;
        req.timestamp = block.timestamp;
        req.userDoc = _userDoc;
        req.adminDoc = "";
        req.verifiedTimestamp = 0;
        req.escrowAmount = msg.value;
        req.assignedOfficer = _officer;
        req.escrowReleased = false;
        req.rejectionReason = "";

        escrowBalance[id] = msg.value;
        citizenRequests[msg.sender].push(id);
        if (_officer != address(0)) {
            officerRequests[_officer].push(id);
        }
        requestCount++;

        emit RequestCreated(id, msg.sender, _officer, _serviceType, msg.value);
        if (_officer != address(0)) {
            emit OfficerAssigned(id, _officer);
        }
    }

    /// @notice Register sender as an officer candidate (will be verified by main admin)
    /// Officer provides their details (name, district, department)
    function registerAsOfficer(
        string memory _name,
        string memory _district,
        string memory _department
    ) public {
        require(!officers[msg.sender].registered, "Already registered as officer");

        officers[msg.sender] = Officer({
            registered: true,
            verified: false,
            registeredAt: block.timestamp,
            verifiedAt: 0,
            name: _name,
            district: _district,
            department: _department
        });
        officerList.push(msg.sender);
        
        emit OfficerRegistered(msg.sender, _name);
    }

    /// @notice Citizen can upload or replace their document for an existing request
    function uploadUserDocument(uint256 _id, string memory _userDoc) public onlyCitizen(_id) {
        require(requests[_id].status == Status.Pending, "Can only upload for pending requests");
        requests[_id].userDoc = _userDoc;
        emit UserDocumentUploaded(_id, msg.sender, _userDoc);
    }

    /// @notice Officer approves the request and uploads verification document
    /// This triggers the escrow release to the officer
    function approveRequest(uint256 _id, string memory _adminDoc) public onlyVerifiedOfficer {
        require(_id < requestCount, "Invalid request id");
        require(requests[_id].assignedOfficer == msg.sender, "Not assigned to this request");
        require(requests[_id].status == Status.Pending, "Request not pending");
        require(escrowBalance[_id] > 0, "No escrow to release");

        ServiceRequest storage req = requests[_id];
        uint256 amount = escrowBalance[_id];

        // Update request
        req.adminDoc = _adminDoc;
        req.status = Status.Verified;
        req.verifiedTimestamp = block.timestamp;
        escrowBalance[_id] = 0;
        req.escrowReleased = true;

        // Track officer earnings
        officerEarnings[msg.sender] += amount;

        emit AdminDocumentUploaded(_id, msg.sender, _adminDoc);
        emit RequestVerified(_id, msg.sender, _adminDoc, amount);
        emit EscrowReleased(_id, msg.sender, amount);

        // Transfer escrow to officer
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Escrow transfer to officer failed");
    }

    /// @notice Officer rejects the request - escrow is returned to citizen
    /// Citizen gets full refund if officer doesn't approve
    function rejectRequest(uint256 _id, string memory _reason) public onlyVerifiedOfficer {
        require(_id < requestCount, "Invalid request id");
        require(requests[_id].assignedOfficer == msg.sender, "Not assigned to this request");
        require(requests[_id].status == Status.Pending, "Request not pending");
        require(escrowBalance[_id] > 0, "No escrow to refund");

        ServiceRequest storage req = requests[_id];
        uint256 amount = escrowBalance[_id];
        address citizen = req.citizen;

        // Update request
        req.status = Status.InProgress; // Marked as rejected
        req.rejectionReason = _reason;
        escrowBalance[_id] = 0;

        emit RequestRejected(_id, msg.sender, _reason, amount);
        emit EscrowRefunded(_id, citizen, amount);

        // Refund escrow to citizen
        (bool success, ) = payable(citizen).call{value: amount}("");
        require(success, "Refund to citizen failed");
    }

    /// @notice Main admin verifies or rejects a registered officer
    function verifyOfficer(address _officer, bool _approve) public onlyMainAdmin {
        require(officers[_officer].registered, "Officer not registered");
        officers[_officer].verified = _approve;
        if (_approve) {
            officers[_officer].verifiedAt = block.timestamp;
        } else {
            officers[_officer].verifiedAt = 0;
        }
        emit OfficerVerified(_officer, _approve);
    }

    /// @notice Mark request as completed after verification
    function completeRequest(uint256 _id) public onlyVerifiedOfficer {
        require(_id < requestCount, "Invalid request id");
        require(requests[_id].assignedOfficer == msg.sender, "Not assigned to this request");
        require(requests[_id].status == Status.Verified, "Request not verified");
        requests[_id].status = Status.Completed;
        emit RequestCompleted(_id);
    }

    // ==================== VIEW FUNCTIONS ====================

    /// @notice Check if an address is a verified officer
    function isVerifiedOfficer(address _addr) public view returns (bool) {
        return officers[_addr].verified;
    }

    /// @notice Get list of all registered officers
    function getOfficerList() public view returns (address[] memory) {
        return officerList;
    }

    /// @notice Get officer details
    function getOfficer(address _addr) public view returns (Officer memory) {
        return officers[_addr];
    }

    /// @notice Get a single request by id
    function getRequest(uint256 _id) public view returns (ServiceRequest memory) {
        require(_id < requestCount, "Invalid request id");
        return requests[_id];
    }

    /// @notice Get all citizen's requests
    function getCitizenRequests(address _citizen) public view returns (ServiceRequest[] memory) {
        uint256[] memory ids = citizenRequests[_citizen];
        ServiceRequest[] memory result = new ServiceRequest[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = requests[ids[i]];
        }
        return result;
    }

    /// @notice Get all officer's assigned requests
    function getOfficerRequests(address _officer) public view returns (ServiceRequest[] memory) {
        uint256[] memory ids = officerRequests[_officer];
        ServiceRequest[] memory result = new ServiceRequest[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = requests[ids[i]];
        }
        return result;
    }

    /// @notice Get total earnings for an officer
    function getOfficerEarnings(address _officer) public view returns (uint256) {
        return officerEarnings[_officer];
    }

    /// @notice Get escrow balance for a request
    function getEscrowBalance(uint256 _id) public view returns (uint256) {
        return escrowBalance[_id];
    }

    /// @notice Get total request count
    function getRequestCount() public view returns (uint256) {
        return requestCount;
    }
}
