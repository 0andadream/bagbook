// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {BagbookIssue} from "../src/BagbookIssue.sol";

contract BagbookIssueTest is Test {
    BagbookIssue nft;
    address owner = makeAddr("owner");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    uint256 attesterKey = 0xA11CE;
    address attester;

    function setUp() public {
        attester = vm.addr(attesterKey);
        nft = new BagbookIssue(owner, address(0), 2026, "");
    }

    function _sign(address holder, uint8 tier, uint32 d, uint16 n, uint32 l) internal view returns (bytes memory) {
        bytes32 digest = nft.attestationDigest(holder, nft.year(), tier, d, n, l);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(attesterKey, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_MintStoresIssue() public {
        vm.prank(alice);
        uint256 id = nft.mint(3, 100, 6, 100, "");
        assertEq(id, 1);
        assertEq(nft.ownerOf(1), alice);
        assertEq(nft.balanceOf(alice), 1);
        assertEq(nft.totalSupply(), 1);
        assertEq(nft.issueOf(alice, 2026), 1);
        (uint16 y, uint8 tier, uint32 d, uint16 n, uint32 l, uint40 at) = nft.issues(1);
        assertEq(y, 2026);
        assertEq(tier, 3);
        assertEq(d, 100);
        assertEq(n, 6);
        assertEq(l, 100);
        assertEq(at, block.timestamp);
        assertTrue(nft.locked(1));
    }

    function test_MintEmitsEvents() public {
        vm.expectEmit(true, true, true, true);
        emit BagbookIssue.Transfer(address(0), alice, 1);
        vm.expectEmit(false, false, false, true);
        emit BagbookIssue.Locked(1);
        vm.expectEmit(true, true, true, true);
        emit BagbookIssue.IssueMinted(alice, 1, 2026, 1, 12, 3, 9);
        vm.prank(alice);
        nft.mint(1, 12, 3, 9, "");
    }

    function test_OnePerAddressPerYear() public {
        vm.startPrank(alice);
        nft.mint(0, 1, 1, 1, "");
        vm.expectRevert(BagbookIssue.AlreadyMinted.selector);
        nft.mint(0, 1, 1, 1, "");
        vm.stopPrank();

        vm.prank(owner);
        nft.setYear(2027);
        vm.prank(alice);
        uint256 id2 = nft.mint(2, 40, 4, 35, "");
        assertEq(id2, 2);
        assertEq(nft.balanceOf(alice), 2);
        assertEq(nft.issueOf(alice, 2027), 2);
    }

    function test_RejectsBadTier() public {
        vm.prank(alice);
        vm.expectRevert(BagbookIssue.BadTier.selector);
        nft.mint(4, 1, 1, 1, "");
    }

    function test_SoulboundEverywhere() public {
        vm.prank(alice);
        nft.mint(0, 1, 1, 1, "");
        vm.startPrank(alice);
        vm.expectRevert(BagbookIssue.Soulbound.selector);
        nft.transferFrom(alice, bob, 1);
        vm.expectRevert(BagbookIssue.Soulbound.selector);
        nft.safeTransferFrom(alice, bob, 1);
        vm.expectRevert(BagbookIssue.Soulbound.selector);
        nft.safeTransferFrom(alice, bob, 1, "");
        vm.expectRevert(BagbookIssue.Soulbound.selector);
        nft.approve(bob, 1);
        vm.expectRevert(BagbookIssue.Soulbound.selector);
        nft.setApprovalForAll(bob, true);
        vm.stopPrank();
        assertEq(nft.ownerOf(1), alice);
        assertEq(nft.getApproved(1), address(0));
        assertFalse(nft.isApprovedForAll(alice, bob));
    }

    function test_AttesterRequired() public {
        vm.prank(owner);
        nft.setAttester(attester);

        // no signature
        vm.prank(alice);
        vm.expectRevert(BagbookIssue.BadSignature.selector);
        nft.mint(3, 100, 6, 100, "");

        // signature for different stats (inflated tier)
        bytes memory sig = _sign(alice, 1, 10, 2, 8);
        vm.prank(alice);
        vm.expectRevert(BagbookIssue.BadSignature.selector);
        nft.mint(3, 10, 2, 8, sig);

        // signature for someone else
        bytes memory bobSig = _sign(bob, 1, 10, 2, 8);
        vm.prank(alice);
        vm.expectRevert(BagbookIssue.BadSignature.selector);
        nft.mint(1, 10, 2, 8, bobSig);

        // valid
        vm.prank(alice);
        nft.mint(1, 10, 2, 8, sig);
        assertEq(nft.ownerOf(1), alice);
    }

    function test_OnlyOwnerAdmin() public {
        vm.startPrank(alice);
        vm.expectRevert(BagbookIssue.NotOwner.selector);
        nft.setAttester(alice);
        vm.expectRevert(BagbookIssue.NotOwner.selector);
        nft.setYear(2030);
        vm.expectRevert(BagbookIssue.NotOwner.selector);
        nft.setImageBase("x");
        vm.expectRevert(BagbookIssue.NotOwner.selector);
        nft.transferOwnership(alice);
        vm.stopPrank();
    }

    function test_InterfacesAndMissingToken() public {
        assertTrue(nft.supportsInterface(0x80ac58cd));
        assertTrue(nft.supportsInterface(0x5b5e139f));
        assertTrue(nft.supportsInterface(0xb45a3c0e));
        assertTrue(nft.supportsInterface(0x01ffc9a7));
        assertFalse(nft.supportsInterface(0xdeadbeef));
        vm.expectRevert(BagbookIssue.NoToken.selector);
        nft.ownerOf(9);
        vm.expectRevert(BagbookIssue.NoToken.selector);
        nft.tokenURI(9);
    }

    function test_TokenURIOnchain() public {
        vm.prank(alice);
        nft.mint(3, 100, 6, 100, "");
        string memory uri = nft.tokenURI(1);
        assertEq(_prefix(uri, 29), "data:application/json;base64,");
        assertGt(bytes(uri).length, 400);
    }

    function test_TokenURIImageBase() public {
        vm.prank(owner);
        nft.setImageBase("https://bagbook.app/api/card/");
        vm.prank(alice);
        nft.mint(0, 3, 1, 3, "");
        assertGt(bytes(nft.tokenURI(1)).length, 100);
    }

    function testFuzz_MintAnyStats(address who, uint8 tier, uint32 d, uint16 n, uint32 l) public {
        vm.assume(who != address(0));
        tier = uint8(bound(tier, 0, 3));
        vm.prank(who);
        uint256 id = nft.mint(tier, d, n, l, "");
        assertEq(nft.ownerOf(id), who);
        (, uint8 t,,,,) = nft.issues(id);
        assertEq(t, tier);
    }

    function _prefix(string memory s, uint256 n) internal pure returns (string memory) {
        bytes memory b = bytes(s);
        bytes memory out = new bytes(n);
        for (uint256 i; i < n; i++) out[i] = b[i];
        return string(out);
    }
}
