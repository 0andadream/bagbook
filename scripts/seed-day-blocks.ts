// Precompute the first Base block of each UTC day since launch, so recaps skip the search.
import { writeFileSync } from "fs";
import { blockForDay, getHead, knownDayBlocks } from "../src/lib/chain";
import { LAUNCH_DAY } from "../src/lib/config";
(async () => {
  const head = await getHead();
  const today = Math.floor(head.timestamp / 86400) * 86400;
  for (let d = LAUNCH_DAY; d <= today; d += 86400) {
    const b = await blockForDay(d, head);
    console.log(new Date(d * 1000).toISOString().slice(0, 10), b);
  }
  writeFileSync(new URL("../src/data/day-blocks.json", import.meta.url), JSON.stringify(knownDayBlocks(), null, 0));
})();
