// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Bagbook Issue
/// @notice A soulbound ERC-721 "issue" that records one holder's year in Coinbase tokenized stocks on Base.
///         One issue per address per year. Free to mint. Cannot be transferred or approved (ERC-5192 locked).
/// @dev Stats are attested by the Bagbook app when `attester` is set (EIP-191 signature over the stats);
///      with no attester the stats are self-reported, which is fine for testnets and demos.
contract BagbookIssue {
    // ---------------------------------------------------------------- types

    struct Issue {
        uint16 year;
        uint8 tier; // 0 Scout, 1 Steward, 2 Clutch, 3 Diamond
        uint32 daysHeld; // days in the market
        uint16 names; // distinct tokenized stocks held
        uint32 longestHold; // longest single hold, days
        uint40 mintedAt;
    }

    // ---------------------------------------------------------------- errors

    error Soulbound();
    error AlreadyMinted();
    error BadTier();
    error BadSignature();
    error NotOwner();
    error NoToken();

    // ---------------------------------------------------------------- events

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    /// @notice ERC-5192: emitted once at mint; the token stays locked forever.
    event Locked(uint256 tokenId);
    event IssueMinted(
        address indexed holder, uint256 indexed tokenId, uint16 indexed year, uint8 tier, uint32 daysHeld, uint16 names, uint32 longestHold
    );
    event AttesterSet(address attester);
    event YearSet(uint16 year);
    event ImageBaseSet(string imageBase);

    // ---------------------------------------------------------------- storage

    string public constant name = "Bagbook Issue";
    string public constant symbol = "BAGBOOK";

    address public owner;
    address public attester;
    uint16 public year;
    string public imageBase; // e.g. https://bagbook.app/api/card/  (address + ".png" appended)

    uint256 public totalSupply;
    mapping(uint256 => address) private _ownerOf;
    mapping(address => uint256) public balanceOf;
    mapping(uint256 => Issue) public issues;
    /// @notice holder => year => tokenId (0 = none)
    mapping(address => mapping(uint16 => uint256)) public issueOf;

    constructor(address _owner, address _attester, uint16 _year, string memory _imageBase) {
        owner = _owner;
        attester = _attester;
        year = _year;
        imageBase = _imageBase;
    }

    // ---------------------------------------------------------------- mint

    /// @notice Mint this year's issue for msg.sender. Free. One per address per year.
    /// @param sig EIP-191 signature from `attester` over (chainid, this, sender, year, tier, daysHeld, names, longestHold).
    ///        Ignored when no attester is configured.
    function mint(uint8 tier, uint32 daysHeld, uint16 names, uint32 longestHold, bytes calldata sig) external returns (uint256 tokenId) {
        if (tier > 3) revert BadTier();
        uint16 y = year;
        if (issueOf[msg.sender][y] != 0) revert AlreadyMinted();
        if (attester != address(0)) {
            bytes32 digest = attestationDigest(msg.sender, y, tier, daysHeld, names, longestHold);
            if (_recover(digest, sig) != attester) revert BadSignature();
        }

        tokenId = ++totalSupply;
        _ownerOf[tokenId] = msg.sender;
        unchecked {
            balanceOf[msg.sender] += 1;
        }
        issueOf[msg.sender][y] = tokenId;
        issues[tokenId] = Issue(y, tier, daysHeld, names, longestHold, uint40(block.timestamp));

        emit Transfer(address(0), msg.sender, tokenId);
        emit Locked(tokenId);
        emit IssueMinted(msg.sender, tokenId, y, tier, daysHeld, names, longestHold);
    }

    /// @notice The EIP-191 digest the attester signs.
    function attestationDigest(address holder, uint16 y, uint8 tier, uint32 daysHeld, uint16 names, uint32 longestHold)
        public
        view
        returns (bytes32)
    {
        bytes32 inner = keccak256(abi.encode(block.chainid, address(this), holder, y, tier, daysHeld, names, longestHold));
        return keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", inner));
    }

    function _recover(bytes32 digest, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (v < 27) v += 27;
        // Reject malleable signatures (upper-half s).
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) return address(0);
        return ecrecover(digest, v, r, s);
    }

    // ---------------------------------------------------------------- ERC-721 views

    function ownerOf(uint256 tokenId) public view returns (address o) {
        o = _ownerOf[tokenId];
        if (o == address(0)) revert NoToken();
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        ownerOf(tokenId);
        return address(0);
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }

    /// @notice ERC-5192
    function locked(uint256 tokenId) external view returns (bool) {
        ownerOf(tokenId);
        return true;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7 // ERC-165
            || id == 0x80ac58cd // ERC-721
            || id == 0x5b5e139f // ERC-721 Metadata
            || id == 0xb45a3c0e; // ERC-5192
    }

    // ---------------------------------------------------------------- soulbound: every transfer path reverts

    function approve(address, uint256) external pure {
        revert Soulbound();
    }

    function setApprovalForAll(address, bool) external pure {
        revert Soulbound();
    }

    function transferFrom(address, address, uint256) external pure {
        revert Soulbound();
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert Soulbound();
    }

    function safeTransferFrom(address, address, uint256, bytes calldata) external pure {
        revert Soulbound();
    }

    // ---------------------------------------------------------------- metadata (fully on-chain JSON)

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        address holder = ownerOf(tokenId);
        Issue memory it = issues[tokenId];
        string memory tierName = _tierName(it.tier);
        string memory image = bytes(imageBase).length > 0
            ? string.concat(imageBase, _toHex(holder), ".png")
            : string.concat("data:image/svg+xml;base64,", _b64(bytes(_svg(it, tierName))));
        string memory json = string.concat(
            '{"name":"Bagbook Issue ',
            _u(it.year),
            " #",
            _u(tokenId),
            '","description":"A soulbound record of one wallet\'s year in Coinbase tokenized stocks on Base. Not financial advice. Confers no shareholder or voting rights.","image":"',
            image,
            '","attributes":[{"trait_type":"Year","value":',
            _u(it.year),
            '},{"trait_type":"Tier","value":"',
            tierName,
            '"},{"trait_type":"Days in market","value":',
            _u(it.daysHeld),
            '},{"trait_type":"Names held","value":',
            _u(it.names),
            '},{"trait_type":"Longest hold (days)","value":',
            _u(it.longestHold),
            "}]}"
        );
        return string.concat("data:application/json;base64,", _b64(bytes(json)));
    }

    function _svg(Issue memory it, string memory tierName) internal pure returns (string memory) {
        string[4] memory colors = ["#00B3A4", "#F5D65A", "#FF6A00", "#1C4BFF"];
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="#151515"/>',
            '<rect x="60" y="60" width="960" height="1230" rx="48" fill="',
            colors[it.tier],
            '"/><text x="120" y="220" font-family="sans-serif" font-size="96" font-weight="800" fill="#141414">BAGBOOK</text>',
            '<text x="120" y="300" font-family="monospace" font-size="44" fill="#141414">ISSUE ',
            _u(it.year),
            '</text><text x="120" y="760" font-family="sans-serif" font-size="180" font-weight="800" fill="#141414">',
            tierName,
            '</text><text x="120" y="1180" font-family="monospace" font-size="40" fill="#141414">',
            _u(it.daysHeld),
            " DAYS / ",
            _u(it.names),
            " NAMES</text></svg>"
        );
    }

    function _tierName(uint8 t) internal pure returns (string memory) {
        if (t == 3) return "Diamond";
        if (t == 2) return "Clutch";
        if (t == 1) return "Steward";
        return "Scout";
    }

    // ---------------------------------------------------------------- admin

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function setAttester(address a) external onlyOwner {
        attester = a;
        emit AttesterSet(a);
    }

    /// @notice Open the next year's issue.
    function setYear(uint16 y) external onlyOwner {
        year = y;
        emit YearSet(y);
    }

    function setImageBase(string calldata b) external onlyOwner {
        imageBase = b;
        emit ImageBaseSet(b);
    }

    function transferOwnership(address o) external onlyOwner {
        owner = o;
    }

    // ---------------------------------------------------------------- string helpers

    function _u(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        for (uint256 t = v; t != 0; t /= 10) len++;
        bytes memory b = new bytes(len);
        while (v != 0) {
            b[--len] = bytes1(uint8(48 + (v % 10)));
            v /= 10;
        }
        return string(b);
    }

    function _toHex(address a) internal pure returns (string memory) {
        bytes memory s = new bytes(42);
        s[0] = "0";
        s[1] = "x";
        bytes16 hexd = "0123456789abcdef";
        uint160 x = uint160(a);
        for (uint256 i = 0; i < 20; i++) {
            uint8 bt = uint8(x >> (8 * (19 - i)));
            s[2 + 2 * i] = hexd[bt >> 4];
            s[3 + 2 * i] = hexd[bt & 0x0f];
        }
        return string(s);
    }

    function _b64(bytes memory data) internal pure returns (string memory) {
        if (data.length == 0) return "";
        string memory table = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        uint256 encodedLen = 4 * ((data.length + 2) / 3);
        bytes memory result = new bytes(encodedLen);
        bytes memory tbl = bytes(table);
        uint256 j;
        for (uint256 i = 0; i < data.length; i += 3) {
            uint256 a = uint8(data[i]);
            uint256 b = i + 1 < data.length ? uint8(data[i + 1]) : 0;
            uint256 c = i + 2 < data.length ? uint8(data[i + 2]) : 0;
            uint256 triple = (a << 16) | (b << 8) | c;
            result[j++] = tbl[(triple >> 18) & 63];
            result[j++] = tbl[(triple >> 12) & 63];
            result[j++] = i + 1 < data.length ? tbl[(triple >> 6) & 63] : bytes1("=");
            result[j++] = i + 2 < data.length ? tbl[triple & 63] : bytes1("=");
        }
        return string(result);
    }
}
