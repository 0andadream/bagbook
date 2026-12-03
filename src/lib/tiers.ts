export const TIERS = ["Scout", "Steward", "Clutch", "Diamond"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_RULES: Record<Tier, string> = {
  Scout: "Just got here. Any tokenized stock, any size.",
  Steward: "Held a name for 7+ days, or spread across 3+ names.",
  Clutch: "Held a name for 30+ days across 3+ names.",
  Diamond: "Held a name for 60+ days across 5+ names.",
};

export const TIER_COLORS: Record<Tier, string> = {
  Scout: "#00B3A4",
  Steward: "#F5D65A",
  Clutch: "#FF6A00",
  Diamond: "#1C4BFF",
};

/** Tier from longest single hold (days) and number of names ever held. */
export function tierFor(longestHoldDays: number, names: number): { tier: Tier; index: number } {
  let index = 0;
  if (longestHoldDays >= 60 && names >= 5) index = 3;
  else if (longestHoldDays >= 30 && names >= 3) index = 2;
  else if (longestHoldDays >= 7 || names >= 3) index = 1;
  return { tier: TIERS[index], index };
}
