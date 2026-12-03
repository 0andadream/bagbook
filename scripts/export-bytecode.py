#!/usr/bin/env python3
"""Copy the compiled BagbookIssue bytecode + ABI into src/data for the /deploy page. Run after `forge build`."""
import json
a = json.load(open("out/BagbookIssue.sol/BagbookIssue.json"))
json.dump(
    {
        "contract": "BagbookIssue",
        "solc": a["metadata"]["compiler"]["version"],
        "optimizer": {"enabled": True, "runs": 200, "viaIR": True, "evm": "shanghai"},
        "bytecode": a["bytecode"]["object"],
        "abi": a["abi"],
    },
    open("../src/data/bagbook-issue.json", "w"),
)
print("wrote src/data/bagbook-issue.json")
