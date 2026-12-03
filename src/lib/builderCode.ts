import { Attribution } from "ox/erc8021";
import { concat, type Hex } from "viem";
import { BUILDER_CODE } from "./config";

/**
 * ERC-8021 transaction attribution suffix for Base Builder Codes.
 * Appended to the end of calldata; contracts ignore trailing bytes, indexers read them.
 * BUILDER_CODE is a placeholder until registered on Base Dashboard.
 */
export const DATA_SUFFIX: Hex = Attribution.toDataSuffix({ codes: [BUILDER_CODE] });

export const withBuilderCode = (data: Hex): Hex => concat([data, DATA_SUFFIX]);
