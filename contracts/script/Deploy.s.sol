// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/CredentialRegistry.sol";
import "../src/TrustCartEscrow.sol";

contract DeployScript {
    function run() external returns (CredentialRegistry registry, TrustCartEscrow escrow) {
        registry = new CredentialRegistry();
        escrow = new TrustCartEscrow();
    }
}
