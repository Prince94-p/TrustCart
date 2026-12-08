// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/CredentialRegistry.sol";
import "../src/TrustCartEscrow.sol";

contract TrustCartTest {
    CredentialRegistry registry;
    TrustCartEscrow escrow;

    function setUp() public {
        registry = new CredentialRegistry();
        escrow = new TrustCartEscrow();
    }

    function testRecordAndRevokeCredential() public {
        bytes32 credHash = keccak256("VC-2026-HONEY-ORG");
        bytes32 subjectHash = keccak256("did:pkh:eip155:80002:0x1234");
        registry.recordCredential(credHash, subjectHash, uint64(block.timestamp + 30 days));

        (bool valid, bool revoked, bool expired) = registry.isCredentialValid(credHash);
        assert(valid && !revoked && !expired);

        registry.revokeCredential(credHash, "Audit failure");
        (valid, revoked, expired) = registry.isCredentialValid(credHash);
        assert(!valid && revoked);
    }

    function testEscrowCapAndRelease() public {
        bytes32 orderId = keccak256("order-1001");
        address seller = address(0xBEEF);
        escrow.createEscrow{ value: 0.03 ether }(orderId, seller);
        escrow.confirmDelivery(orderId);
        assert(seller.balance == 0.03 ether);
    }
}
