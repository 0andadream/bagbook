// Template "personality line" generator. Deterministic, no LLM, no API key.
// Same wallet → same line, so the share card never changes under you.

export type LineInput = {
  names: number;
  heldNow: number;
  daysInMarket: number;
  longestHoldDays: number;
  turnover: number; // outbound transfers / inbound transfers
  topShare: number; // 0..1 share of book in the largest position
  bestTicker: string | null;
  bestPct: number | null;
  address: string;
};

export type Persona = { title: string; line: string };

function pick<T>(arr: T[], seed: string, salt: number): T {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return arr[Math.abs(h) % arr.length];
}

export function persona(i: LineInput): Persona {
  const s = i.address.toLowerCase();
  let title: string;
  if (i.names >= 12) title = "The Index Fund of One";
  else if (i.topShare >= 0.6 && i.names >= 2) title = "The Conviction Buyer";
  else if (i.turnover >= 0.8 && i.names >= 3) title = "The Desk Trader";
  else if (i.longestHoldDays >= 60) title = "The Long Sitter";
  else if (i.names >= 5) title = "The Collector";
  else if (i.daysInMarket <= 7) title = "The Fresh Face";
  else title = "The Quiet Holder";

  const openers = [
    `${i.names} ${i.names === 1 ? "name" : "names"}, ${i.daysInMarket} days, zero closing bells.`,
    `You treated Base like a brokerage that never closes.`,
    `Markets slept. Your wallet didn't.`,
    `Onchain, after hours, every hour.`,
  ];
  const middles: string[] = [];
  if (i.bestTicker && i.bestPct != null && i.bestPct >= 0.01)
    middles.push(`${i.bestTicker} did the heavy lifting (~${Math.round(i.bestPct * 100)}%).`, `${i.bestTicker} carried the book.`);
  else if (i.bestTicker) middles.push(`${i.bestTicker} was the one you trusted most.`);
  if (i.longestHoldDays >= 30) middles.push(`${i.longestHoldDays} days without blinking on one name.`);
  if (i.turnover >= 0.8) middles.push(`In, out, in again: you kept the desk busy.`);
  if (i.topShare >= 0.6) middles.push(`One big bet, sized like you meant it.`);
  if (i.names >= 8) middles.push(`More names than most ETFs' top ten.`);
  if (!middles.length) middles.push(`Small book, steady hands.`, `Started small. Still here.`);
  const closers = [`See you in Issue 2027.`, `Same time next year.`, `Bag noted.`, `Filed under: held.`];

  return { title, line: `${pick(openers, s, 1)} ${pick(middles, s, 2)} ${pick(closers, s, 3)}` };
}
