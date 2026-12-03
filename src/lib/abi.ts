export const bagbookAbi = [
  {
    type: "function",
    name: "mint",
    stateMutability: "nonpayable",
    inputs: [
      { name: "tier", type: "uint8" },
      { name: "daysHeld", type: "uint32" },
      { name: "names", type: "uint16" },
      { name: "longestHold", type: "uint32" },
      { name: "sig", type: "bytes" },
    ],
    outputs: [{ name: "tokenId", type: "uint256" }],
  },
  {
    type: "function",
    name: "issueOf",
    stateMutability: "view",
    inputs: [
      { name: "holder", type: "address" },
      { name: "year", type: "uint16" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "attestationDigest",
    stateMutability: "view",
    inputs: [
      { name: "holder", type: "address" },
      { name: "y", type: "uint16" },
      { name: "tier", type: "uint8" },
      { name: "daysHeld", type: "uint32" },
      { name: "names", type: "uint16" },
      { name: "longestHold", type: "uint32" },
    ],
    outputs: [{ type: "bytes32" }],
  },
  {
    type: "event",
    name: "IssueMinted",
    inputs: [
      { name: "holder", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "year", type: "uint16", indexed: true },
      { name: "tier", type: "uint8", indexed: false },
      { name: "daysHeld", type: "uint32", indexed: false },
      { name: "names", type: "uint16", indexed: false },
      { name: "longestHold", type: "uint32", indexed: false },
    ],
  },
] as const;
