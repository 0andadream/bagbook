import type { Metadata } from "next";
import { isAddress } from "viem";
import { notFound } from "next/navigation";
import { RecapPlayer } from "@/components/RecapPlayer";
import { short } from "@/lib/format";

type P = { params: Promise<{ address: string }>; searchParams: Promise<{ beat?: string; still?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { address } = await params;
  const title = `Bagbook Issue 2026 · ${short(address)}`;
  const image = { url: `/api/card/${address}`, width: 1080, height: 1350 };
  return {
    title,
    openGraph: { title, images: [image] },
    twitter: { card: "summary_large_image", title, images: [image.url] },
  };
}

export default async function RecapPage({ params, searchParams }: P) {
  const { address } = await params;
  const sp = await searchParams;
  if (!isAddress(address)) notFound();
  const beat = Math.max(0, Math.min(6, Number(sp.beat ?? 1) - 1 || 0));
  return <RecapPlayer address={address} initialBeat={beat} still={sp.still === "1"} />;
}
