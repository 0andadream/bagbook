import { getBoard } from "@/lib/leaderboard";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(await getBoard());
}
