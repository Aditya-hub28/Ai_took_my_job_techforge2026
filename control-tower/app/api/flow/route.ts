import { NextResponse } from "next/server";
import {
  API_URL,
  SAMPLE_FLOW,
  type FlowEdge,
  type FlowNode,
  type FlowSummary,
  type FreezeCandidate,
  type StrategyOption,
} from "@/app/lib/mule";

export const dynamic = "force-dynamic";

type FlowResponse = {
  summary: FlowSummary;
  nodes: FlowNode[];
  edges: FlowEdge[];
  candidates: FreezeCandidate[];
  strategies: StrategyOption[];
};

/**
 * Money flow plus freeze frontier for one origin account.
 *
 * Live source: POST /api/investigation/money-flow and /freeze-frontier on the
 * Spring backend. Both are needed for the screen, so either one failing drops
 * the whole response to the sample dataset with source: "sample".
 */
export async function GET(req: Request) {
  const account = new URL(req.url).searchParams.get("account")?.trim() || "1030_mastercard_credit";
  const payload = JSON.stringify({ originAccount: account });

  try {
    const [flowRes, frontierRes] = await Promise.all([
      fetch(`${API_URL}/api/investigation/money-flow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }),
      fetch(`${API_URL}/api/investigation/freeze-frontier`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }),
    ]);
    if (!flowRes.ok) throw new Error(`money-flow returned HTTP ${flowRes.status}`);
    if (!frontierRes.ok) throw new Error(`freeze-frontier returned HTTP ${frontierRes.status}`);

    const flow = await flowRes.json();
    const frontier = await frontierRes.json();
    const body: FlowResponse = {
      summary: flow.summary,
      nodes: flow.nodes ?? [],
      edges: flow.edges ?? [],
      candidates: frontier.candidates ?? [],
      strategies: frontier.strategies ?? [],
    };
    if (!body.summary || body.nodes.length === 0) throw new Error("money-flow returned no nodes");
    return NextResponse.json({ source: "live", ...body });
  } catch {
    return NextResponse.json({
      source: "sample",
      ...SAMPLE_FLOW,
      note: "Backend unreachable, showing the sample money flow.",
    });
  }
}
