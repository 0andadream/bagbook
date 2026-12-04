import type { Metadata } from "next";
import { isAddress } from "viem";
import { notFound } from "next/navigation";
import { RecapPlayer } from "@/components/RecapPlayer";
import { StoryPlayer } from "@/components/story/StoryPlayer";
import { short } from "@/lib/format";
import { isTheme } from "@/lib/story";

type P = { params: Promise<{ address: string }>; searchParams: Promise<{ beat?: string; slide?: string; still?: string; classic?: string; t?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { address } = await params;
  const { t } = await searchParams;
  const theme = isTheme(t) ? t : "lime";
  const title = `My 2026 on Bagbook · ${short(address)}`;
  const description = "A year of tokenized stocks on Base, read straight from the chain.";
  const image = { url: `/api/card/${address}?format=og&theme=${theme}`, width: 1200, height: 630 };
  return {
    title,
    description,
    openGraph: { title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function RecapPage({ params, searchParams }: P) {
  const { address } = await params;
  const sp = await searchParams;
  if (!isAddress(address)) notFound();
  const still = sp.still === "1";
  if (sp.classic === "1") {
    const beat = Math.max(0, Math.min(6, Number(sp.beat ?? 1) - 1 || 0));
    return <RecapPlayer address={address} initialBeat={beat} still={still} />;
  }
  const slide = Math.max(0, Number(sp.slide ?? 1) - 1 || 0);
  return <StoryPlayer address={address} initial={slide} still={still} />;
}
