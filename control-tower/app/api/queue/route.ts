import { NextResponse } from "next/server";
import { ML_URL, SAMPLE_QUEUE, decisionFor, type QueueRow } from "@/app/lib/mule";

export const dynamic = "force-dynamic";

type SnapshotNode = {
  id: string;
  risk?: number;
  is_fraud?: number;
  ring?: boolean;
  pagerank?: number;
};

/**
 * The alert queue.
 *
 * Live source: the GNN service's /network-snapshot, which exposes per-account
 * risk, ring membership, pagerank and the dataset fraud label. It does not
 * expose hop depth or traceable amounts, so those stay null here and the queue
 * shows "—" instead of inventing them; they come from the money-flow engine when
 * a case is opened.
 *
 * If the ML service is down the route answers with the sample dataset and
 * source: "sample", and the UI labels it as sample data.
 */
export async function GET() {
  try {
    const res = await fetch(`${ML_URL}/network-snapshot?limit=120`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) throw new Error(`snapshot returned HTTP ${res.status}`);
    const data = (await res.json()) as { nodes?: SnapshotNode[] };
    const nodes = data?.nodes ?? [];
    if (nodes.length === 0) throw new Error("snapshot empty");

    const rows: QueueRow[] = nodes
      .map((n) => {
        const risk = Number(n.risk ?? 0);
        const signals: string[] = [];
        if (n.ring) signals.push("ring member");
        if (n.is_fraud) signals.push("dataset fraud label");
        if (n.pagerank) signals.push(`pagerank ${Number(n.pagerank).toExponential(1)}`);
        return {
          account: String(n.id),
          risk,
          decision: decisionFor(risk),
          ring: n.ring ? "ring" : null,
          hops: null,
          traceable: null,
          signals,
          age: "—",
          pagerank: n.pagerank ?? null,
          fraudLabel: n.is_fraud ?? null,
        } satisfies QueueRow;
      })
      .sort((a, b) => b.risk - a.risk)
      .slice(0, 40);

    return NextResponse.json({ source: "live", generatedAt: new Date().toISOString(), rows });
  } catch {
    return NextResponse.json({
      source: "sample",
      generatedAt: new Date().toISOString(),
      rows: SAMPLE_QUEUE,
      note: "GNN service unreachable, showing the sample dataset.",
    });
  }
}
