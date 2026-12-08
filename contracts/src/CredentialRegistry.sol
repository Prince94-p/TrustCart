// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title CredentialRegistry
 * @notice On-chain registry and revocation status tracker for TrustCart W3C Verifiable Credentials.
 *         Stores only cryptographic credential hashes (no personal data or raw credentials).
 */
contract CredentialRegistry {
    address public owner;

    struct Issuer {
        bool active;
        string name;
        uint256 registeredAt;
    }

    struct CredentialRecord {
        address issuer;
        bytes32 subjectHash;
        uint64 issuedAt;
        uint64 expiresAt;
        bool revoked;
        string revocationReason;
    }

    mapping(address => Issuer) public issuers;
    mapping(bytes32 => CredentialRecord) public credentials;

    event IssuerUpdated(address indexed issuer, bool active, string name);
    event CredentialRecorded(bytes32 indexed credentialHash, address indexed issuer, bytes32 subjectHash, uint64 expiresAt);
    event CredentialRevoked(bytes32 indexed credentialHash, address indexed revokedBy, string reason);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only registry owner");
        _;
    }

    modifier onlyActiveIssuer() {
        require(issuers[msg.sender].active, "Not an active issuer");
        _;
    }

    constructor() {
        owner = msg.sender;
        issuers[msg.sender] = Issuer({ active: true, name: "TrustCart Genesis Issuer", registeredAt: block.timestamp });
        emit IssuerUpdated(msg.sender, true, "TrustCart Genesis Issuer");
    }

    function setIssuer(address issuer, bool active, string calldata name) external onlyOwner {
        require(issuer != address(0), "Invalid issuer");
        issuers[issuer] = Issuer({ active: active, name: name, registeredAt: block.timestamp });
        emit IssuerUpdated(issuer, active, name);
    }

    function recordCredential(
        bytes32 credentialHash,
        bytes32 subjectHash,
        uint64 expiresAt
    ) external onlyActiveIssuer {
        require(credentialHash != bytes32(0), "Invalid credential hash");
        require(credentials[credentialHash].issuedAt == 0, "Credential already recorded");
        require(expiresAt > block.timestamp, "Expiration must be in future");

        credentials[credentialHash] = CredentialRecord({
            issuer: msg.sender,
            subjectHash: subjectHash,
            issuedAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            revoked: false,
            revocationReason: ""
        });

        emit CredentialRecorded(credentialHash, msg.sender, subjectHash, expiresAt);
    }

    function revokeCredential(bytes32 credentialHash, string calldata reason) external {
        CredentialRecord storage rec = credentials[credentialHash];
        require(rec.issuedAt != 0, "Credential not found");
        require(msg.sender == rec.issuer || msg.sender == owner, "Not authorized to revoke");
        require(!rec.revoked, "Already revoked");

        rec.revoked = true;
        rec.revocationReason = reason;
        emit CredentialRevoked(credentialHash, msg.sender, reason);
    }

    function isCredentialValid(bytes32 credentialHash) external view returns (bool valid, bool revoked, bool expired) {
        CredentialRecord memory rec = credentials[credentialHash];
        if (rec.issuedAt == 0) {
            return (false, false, false);
        }
        revoked = rec.revoked;
        expired = block.timestamp > rec.expiresAt;
        valid = !revoked && !expired && issuers[rec.issuer].active;
    }
}
