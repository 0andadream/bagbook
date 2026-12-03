// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {BagbookIssue} from "../src/BagbookIssue.sol";

/// forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast --account <keystore-name>
/// Env: BAGBOOK_OWNER (default: deployer), BAGBOOK_ATTESTER (default: none), BAGBOOK_IMAGE_BASE (default: "")
contract Deploy is Script {
    function run() external returns (BagbookIssue nft) {
        vm.startBroadcast();
        address owner = vm.envOr("BAGBOOK_OWNER", msg.sender);
        address attester = vm.envOr("BAGBOOK_ATTESTER", address(0));
        string memory imageBase = vm.envOr("BAGBOOK_IMAGE_BASE", string(""));
        nft = new BagbookIssue(owner, attester, 2026, imageBase);
        vm.stopBroadcast();
        console2.log("BagbookIssue", address(nft));
    }
}
