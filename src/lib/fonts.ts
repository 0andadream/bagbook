import { readFile } from "fs/promises";
import { join } from "path";

const dir = join(process.cwd(), "src", "assets", "fonts");
let fonts: { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 800; style: "normal" }[] | null = null;

const load = async (f: string) => {
  const b = await readFile(join(dir, f));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** Bricolage Grotesque (display), Instrument Sans (body), DM Mono (numbers). All SIL OFL 1.1. */
export async function cardFonts() {
  if (fonts) return fonts;
  fonts = [
    { name: "Bricolage", data: await load("bricolage-grotesque-latin-800-normal.woff"), weight: 800, style: "normal" },
    { name: "Bricolage", data: await load("bricolage-grotesque-latin-600-normal.woff"), weight: 600, style: "normal" },
    { name: "Instrument", data: await load("instrument-sans-latin-500-normal.woff"), weight: 500, style: "normal" },
    { name: "Instrument", data: await load("instrument-sans-latin-600-normal.woff"), weight: 600, style: "normal" },
    { name: "DMMono", data: await load("dm-mono-latin-400-normal.woff"), weight: 400, style: "normal" },
    { name: "DMMono", data: await load("dm-mono-latin-500-normal.woff"), weight: 500, style: "normal" },
  ];
  return fonts;
}
