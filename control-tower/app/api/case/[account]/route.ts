import { NextResponse } from "next/server";
import { API_URL, sampleCase, type CaseRecord } from "@/app/lib/mule";

export const dynamic = "force-dynamic";

/**
 * One case file, built by the 11-tool investigation agent.
 *
 * Live source: POST /api/investigation/start on the Spring backend, which runs
 * the tool registry and returns steps, evidence, audit trail and summary.
 * If the backend is unreachable the route answers with a sample case for the
 * requested account and source: "sample".
 */
export async function GET(_req: Request, { params }: { params: Promise<{ account: string }> }) {
  const { account } = await params;
  const target = decodeURIComponent(account);

  try {
    const res = await fetch(`${API_URL}/api/investigation/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetAccount: target, customAmount: 50000, maxHops: 2 }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`investigation returned HTTP ${res.status}`);
    const data = (await res.json()) as CaseRecord;
    if (!data || !data.targetAccount) throw new Error("investigation returned no record");
    return NextResponse.json({ source: "live", case: data });
  } catch {
    return NextResponse.json({
      source: "sample",
      case: sampleCase(target),
      note: "Backend unreachable, showing a sample case for this account.",
    });
  }
}
