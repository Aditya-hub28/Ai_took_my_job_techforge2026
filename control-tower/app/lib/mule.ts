// Shared shapes and the sample dataset for the analyst console.
//
// Every number in SAMPLE_* is invented. It is sized to the real graph in
// shared-data (14,318 accounts, 75,488 edges) so screens look plausible, and
// every surface that renders it must label it as sample data. Live values come
// from the ML service (/network-snapshot) and the Spring backend
// (/api/investigation/*); when those are unreachable the API routes fall back
// to this file and report `source: "sample"`.

export type Decision = "BLOCK" | "REVIEW" | "APPROVE";

export type QueueRow = {
  account: string;
  risk: number;
  decision: Decision;
  ring: string | null;
  hops: number | null;
  traceable: number | null;
  signals: string[];
  age: string;
  pagerank?: number | null;
  fraudLabel?: number | null;
};

export type CaseStep = {
  tool: string;
  status: string;
  durationMs: number;
  recordCount: number;
};

export type CaseEvidence = {
  id: string;
  type: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  description: string;
  accountId: string;
  amount?: number;
  sourceTool: string;
  timestamp: string;
};

export type CaseSummary = {
  verdict: string;
  confidence: number;
  keyFindings: string[];
  traceableAmount: number;
  potentiallyProtectedAmount: number;
  freezeFrontierCandidateCount: number;
  suggestedNextSteps: string[];
  fullNarrative: string;
};

export type CaseRecord = {
  id: string;
  targetAccount: string;
  status: string;
  createdAt: string;
  completedAt?: string;
  maxHops: number;
  targetAmount: number;
  steps: CaseStep[];
  evidence: CaseEvidence[];
  auditTrail: { action: string; timestamp: string; actor: string; note: string }[];
  summary?: CaseSummary;
};

export type FlowNode = {
  id: string;
  label: string;
  riskScore: number;
  role: string;
  amountReceived: number;
  amountForwarded: number;
  amountRetained: number;
  hop: number;
  isOrigin: boolean;
  isFrontier: boolean;
  isTerminal: boolean;
};

export type FlowEdge = {
  id: string;
  source: string;
  target: string;
  amount: number;
  timestamp: string;
  hop: number;
  percentOfSource: number;
  isHighRisk: boolean;
};

export type FreezeCandidate = {
  accountId: string;
  potentialProtectedAmount: number;
  downstreamExposure: number;
  riskScore: number;
  hopDistance: number;
  connectedSuspiciousCount: number;
  recency: string;
  traceablePercentage: number;
  role: string;
  reasons: string[];
};

export type StrategyOption = {
  strategyId: string;
  title: string;
  description: string;
  targetAccounts: string[];
  accountsCount: number;
  potentialProtectedAmount: number;
  estimatedRemainingExposure: number;
  protectionRate: number;
};

export type FlowSummary = {
  originAccount: string;
  originalAmount: number;
  traceableAmount: number;
  hopsExplored: number;
  totalNodesCount: number;
  frontierAccountsCount: number;
  totalRetained: number;
};

export const ML_URL = process.env.NEXT_PUBLIC_ML_URL ?? "http://localhost:8001";
export const API_URL = process.env.NEXT_PUBLIC_BACKEND_BASE_URL ?? "http://localhost:8082";

export function decisionFor(risk: number): Decision {
  return risk >= 0.75 ? "BLOCK" : risk >= 0.45 ? "REVIEW" : "APPROVE";
}

export function inr(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${Math.round(n)}`;
}

export function riskHex(risk: number): string {
  return risk >= 0.75 ? "#EE5A5F" : risk >= 0.45 ? "#E9A23B" : "#3FBF7F";
}

// ── sample data ───────────────────────────────────────────────────────────────

const row = (
  account: string,
  risk: number,
  ring: string | null,
  hops: number | null,
  traceable: number | null,
  signals: string[],
  age: string
): QueueRow => ({ account, risk, decision: decisionFor(risk), ring, hops, traceable, signals, age });

export const SAMPLE_QUEUE: QueueRow[] = [
  row("10004_visa_debit", 0.91, "R-07", 2, 184300, ["new device", "6 in / 4 min", "2-hop 0.47"], "14s"),
  row("1030_mastercard_credit", 0.87, "R-07", 0, 207700, ["fan-out 12", "reciprocity 0.67", "ring vol 216.9"], "1m"),
  row("11839_visa_credit", 0.84, "R-11", 3, 64800, ["retention 71%", "new JA3", "pagerank 4.1e-4"], "2m"),
  row("45210_visa_debit", 0.81, "R-19", 2, 18400, ["account 1h old", "new IP"], "3m"),
  row("10023_mastercard_debit", 0.79, "R-07", 1, 41200, ["layering bridge", "device shared ×4"], "4m"),
  row("11704_rupay_credit", 0.77, "R-11", 3, 22100, ["3 out in 60s", "shared device"], "5m"),
  row("66012_mastercard_debit", 0.74, "R-07", 2, 16800, ["reciprocity 0.71", "ring vol 216.9"], "9m"),
  row("55221_visa_debit", 0.71, "R-19", 2, 28900, ["7 micro-tx", "device consistency 0.0"], "7m"),
  row("12988_visa_credit", 0.69, null, 1, 8200, ["velocity 11/24h", "new JA3"], "12m"),
  row("33415_mastercard_credit", 0.66, "R-22", 3, 7400, ["2-hop 0.34", "geo mismatch"], "15m"),
  row("30019_mastercard_credit", 0.63, null, 1, 12400, ["velocity 9 / 24h", "community fraud 0.31"], "11m"),
  row("70882_visa_debit", 0.61, null, 2, 5900, ["6 micro-tx", "dormant 40d"], "18m"),
  row("88812_visa_debit", 0.58, "R-22", 2, 9700, ["new ASN", "geo mismatch"], "16m"),
  row("21907_rupay_debit", 0.57, "R-31", 1, 4600, ["new ASN", "device shared ×2"], "21m"),
  row("48120_mastercard_debit", 0.52, null, 2, 3800, ["community fraud 0.24"], "24m"),
  row("90334_visa_credit", 0.47, null, 3, 2200, ["velocity 6/24h"], "27m"),
  row("77123_rupay_debit", 0.44, null, 3, 3100, ["dormant → active", "2-hop 0.22"], "22m"),
  row("15008_rupay_credit", 0.39, null, 1, null, ["device age 312d"], "33m"),
  row("62470_visa_debit", 0.35, null, 2, null, ["reciprocity 0.11"], "38m"),
  row("41120_mastercard_debit", 0.31, null, 2, null, ["reciprocity 0.08", "device age 214d"], "26m"),
  row("28991_mastercard_credit", 0.29, null, 1, null, ["clean 90d"], "44m"),
  row("51203_visa_debit", 0.26, null, 2, null, ["no ring"], "51m"),
  row("20517_visa_credit", 0.22, null, 1, null, ["clean 30d", "no ring"], "31m"),
  row("37884_rupay_debit", 0.18, null, 1, null, ["clean 61d"], "58m"),
];

const CASE_TOOLS: [string, number, number][] = [
  ["get_account_profile", 38, 1],
  ["get_transactions", 62, 12],
  ["analyze_behavior", 41, 1],
  ["expand_network", 96, 18],
  ["get_shared_devices", 33, 5],
  ["get_shared_ips", 29, 2],
  ["detect_rings", 74, 3],
  ["analyze_temporal_patterns", 51, 12],
  ["trace_money", 118, 22],
  ["get_freeze_frontier", 64, 4],
  ["generate_investigation_summary", 212, 1],
];

export function sampleCase(account: string): CaseRecord {
  const base = SAMPLE_QUEUE.find((r) => r.account === account) ?? SAMPLE_QUEUE[0];
  const acct = base.account;
  const steps: CaseStep[] = CASE_TOOLS.map(([tool, ms, records]) => ({
    tool,
    status: "COMPLETED",
    durationMs: ms,
    recordCount: records,
  }));

  const evidence: CaseEvidence[] = [
    {
      id: "EV-1",
      type: "BEHAVIOR",
      severity: "CRITICAL",
      description:
        "Pass-through account: 6 inbound transfers totalling ₹1,84,300 arrived within 4 minutes, 5 of them forwarded out inside 90 seconds.",
      accountId: acct,
      amount: 184300,
      sourceTool: "analyze_behavior",
      timestamp: "10:42:11.204",
    },
    {
      id: "EV-2",
      type: "NETWORK",
      severity: "HIGH",
      description:
        "Two hops out, the account sits between origin 1030_mastercard_credit and 4 cash-out accounts. 3 of the 4 are under 30 days old.",
      accountId: acct,
      sourceTool: "expand_network",
      timestamp: "10:42:11.681",
    },
    {
      id: "EV-3",
      type: "RING",
      severity: "CRITICAL",
      description:
        "Member of circular ring R-07: 1030 → 10004 → 10023 → 11839 → 1030. Cycle length 4, total volume ₹2,16,959.",
      accountId: acct,
      amount: 216959,
      sourceTool: "detect_rings",
      timestamp: "10:42:12.077",
    },
    {
      id: "EV-4",
      type: "DEVICE",
      severity: "HIGH",
      description:
        "Device hash d4f7e2…9c1a is shared with 4 other accounts, 2 of them already blocked this week.",
      accountId: acct,
      sourceTool: "get_shared_devices",
      timestamp: "10:42:12.310",
    },
    {
      id: "EV-5",
      type: "IP",
      severity: "MEDIUM",
      description:
        "Two accounts on the ring used IP 49.204.11.92 in the same hour; the ASN changes on every login (Jio → Airtel → Vi).",
      accountId: acct,
      sourceTool: "get_shared_ips",
      timestamp: "10:42:12.498",
    },
    {
      id: "EV-6",
      type: "TEMPORAL",
      severity: "HIGH",
      description:
        "All activity sits in a 44-minute window on a 9-day-old account; 11 of 12 transactions are below ₹10,000, which is consistent with smurfing thresholds.",
      accountId: acct,
      sourceTool: "analyze_temporal_patterns",
      timestamp: "10:42:12.774",
    },
    {
      id: "EV-7",
      type: "FLOW",
      severity: "HIGH",
      description:
        "₹1,84,300 traced downstream; ₹64,800 (35.2%) is still unspent at 3 frontier accounts.",
      accountId: acct,
      amount: 64800,
      sourceTool: "trace_money",
      timestamp: "10:42:12.902",
    },
  ];

  return {
    id: `CF-${acct.split("_")[0]}`,
    targetAccount: acct,
    status: "COMPLETED",
    createdAt: "10:42:11",
    completedAt: "10:42:13",
    maxHops: 2,
    targetAmount: 184300,
    steps,
    evidence,
    auditTrail: [
      { action: "CASE_OPENED", timestamp: "10:44:02", actor: "R. Kulkarni", note: "Case opened from alert queue" },
      { action: "EVIDENCE_REVIEWED", timestamp: "10:51:38", actor: "R. Kulkarni", note: "Freeze frontier reviewed" },
    ],
    summary: {
      verdict: "BLOCK",
      confidence: 0.87,
      keyFindings: [
        "Pass-through ratio 0.96 on a 9-day-old account",
        "Circular ring R-07 membership, cycle length 4",
        "Shared device hash with 2 blocked accounts",
        "₹64,800 still unspent at 3 frontier accounts",
      ],
      traceableAmount: 184300,
      potentiallyProtectedAmount: 64800,
      freezeFrontierCandidateCount: 3,
      suggestedNextSteps: [
        "Freeze 11839, 11904 and 12077 before the 18:00 IST settlement window",
        "Request KYC video re-verification for the 4 ring accounts",
        "Refer to the cyber cell with the generated PDF",
      ],
      fullNarrative:
        "Funds left a victim account at 10:38:07 and passed through 10004_visa_debit inside 90 seconds. The account is 9 days old, shares a device hash with two accounts blocked this week, and closes a 4-hop circular ring. 35.2% of the traced amount is still unspent at three frontier accounts, so a freeze now recovers more than a freeze tomorrow.",
    },
  };
}

// ── sample money flow (layout is derived from hop + role in the component) ─────

const flowNode = (
  id: string,
  hop: number,
  received: number,
  forwarded: number,
  role: string,
  risk: number
): FlowNode => ({
  id,
  label: id,
  riskScore: risk,
  role,
  amountReceived: received,
  amountForwarded: forwarded,
  amountRetained: Math.max(0, received - forwarded),
  hop,
  isOrigin: role === "ORIGIN",
  isFrontier: role === "FRONTIER",
  isTerminal: role === "TERMINAL",
});

const flowEdge = (source: string, target: string, amount: number, hop: number, highRisk = false): FlowEdge => ({
  id: `${source}->${target}`,
  source,
  target,
  amount,
  timestamp: `10:4${hop}:0${hop}`,
  hop,
  percentOfSource: 0,
  isHighRisk: highRisk,
});

export const SAMPLE_FLOW: {
  summary: FlowSummary;
  nodes: FlowNode[];
  edges: FlowEdge[];
  candidates: FreezeCandidate[];
  strategies: StrategyOption[];
} = {
  summary: {
    originAccount: "1030_mastercard_credit",
    originalAmount: 207700,
    traceableAmount: 184300,
    hopsExplored: 4,
    totalNodesCount: 14,
    frontierAccountsCount: 4,
    totalRetained: 64800,
  },
  nodes: [
    flowNode("1030_mastercard_credit", 0, 207700, 207700, "ORIGIN", 0.87),
    flowNode("10023_mastercard_debit", 1, 52000, 52000, "BRIDGE", 0.79),
    flowNode("10004_visa_debit", 1, 84300, 84300, "MULE", 0.91),
    flowNode("10882_visa_credit", 1, 71400, 71400, "HUB", 0.71),
    flowNode("11205_rupay_debit", 2, 28000, 28000, "TERMINAL", 0.41),
    flowNode("11590_visa_debit", 2, 31000, 31000, "BRIDGE", 0.62),
    flowNode("11839_visa_credit", 2, 31000, 9000, "FRONTIER", 0.84),
    flowNode("11904_mastercard_debit", 2, 22000, 9700, "FRONTIER", 0.66),
    flowNode("12077_visa_debit", 2, 12000, 7400, "FRONTIER", 0.52),
    flowNode("12214_visa_debit", 3, 18000, 16400, "TERMINAL", 0.29),
    flowNode("12330_mastercard_credit", 3, 31000, 14000, "FRONTIER", 0.58),
    flowNode("12488_rupay_credit", 3, 22000, 13000, "FRONTIER", 0.49),
    flowNode("12501_visa_debit", 3, 11000, 9600, "TERMINAL", 0.27),
  ],
  edges: [
    flowEdge("1030_mastercard_credit", "10023_mastercard_debit", 52000, 1, true),
    flowEdge("1030_mastercard_credit", "10004_visa_debit", 84300, 1, true),
    flowEdge("1030_mastercard_credit", "10882_visa_credit", 71400, 1, true),
    flowEdge("10023_mastercard_debit", "11205_rupay_debit", 28000, 2),
    flowEdge("10023_mastercard_debit", "11590_visa_debit", 24000, 2),
    flowEdge("10004_visa_debit", "11590_visa_debit", 31000, 2, true),
    flowEdge("10004_visa_debit", "11839_visa_credit", 53000, 2, true),
    flowEdge("10882_visa_credit", "11904_mastercard_debit", 39000, 2),
    flowEdge("10882_visa_credit", "12077_visa_debit", 32000, 2),
    flowEdge("11590_visa_debit", "12214_visa_debit", 18000, 3),
    flowEdge("11839_visa_credit", "12330_mastercard_credit", 31000, 3, true),
    flowEdge("11839_visa_credit", "12488_rupay_credit", 22000, 3, true),
    flowEdge("11904_mastercard_debit", "12488_rupay_credit", 14000, 3),
    flowEdge("12077_visa_debit", "12501_visa_debit", 11000, 3),
  ],
  candidates: [
    {
      accountId: "11839_visa_credit",
      potentialProtectedAmount: 31400,
      downstreamExposure: 31000,
      riskScore: 0.84,
      hopDistance: 3,
      connectedSuspiciousCount: 4,
      recency: "2h ago",
      traceablePercentage: 71,
      role: "FRONTIER",
      reasons: ["71% of received funds unspent", "4 suspicious counterparties", "3-hop from victim"],
    },
    {
      accountId: "11904_mastercard_debit",
      potentialProtectedAmount: 21900,
      downstreamExposure: 22000,
      riskScore: 0.66,
      hopDistance: 3,
      connectedSuspiciousCount: 2,
      recency: "5h ago",
      traceablePercentage: 56,
      role: "FRONTIER",
      reasons: ["56% of received funds unspent", "2 suspicious counterparties"],
    },
    {
      accountId: "12077_visa_debit",
      potentialProtectedAmount: 11500,
      downstreamExposure: 12000,
      riskScore: 0.52,
      hopDistance: 3,
      connectedSuspiciousCount: 3,
      recency: "1h ago",
      traceablePercentage: 38,
      role: "FRONTIER",
      reasons: ["38% of received funds unspent", "3 suspicious counterparties"],
    },
    {
      accountId: "12214_visa_debit",
      potentialProtectedAmount: 0,
      downstreamExposure: 18000,
      riskScore: 0.29,
      hopDistance: 4,
      connectedSuspiciousCount: 1,
      recency: "3d ago",
      traceablePercentage: 9,
      role: "TERMINAL",
      reasons: ["9% retained", "210-day-old account, 3 lifetime transactions"],
    },
  ],
  strategies: [
    {
      strategyId: "A",
      title: "Immediate hop-1 only",
      description: "Freeze the first hop. Fast, minimal customer impact, most money already gone.",
      targetAccounts: ["10004_visa_debit"],
      accountsCount: 1,
      potentialProtectedAmount: 31400,
      estimatedRemainingExposure: 152900,
      protectionRate: 17.0,
    },
    {
      strategyId: "B",
      title: "Frontier ≥ 50% retained",
      description: "Freeze frontier accounts that still hold at least half of what they received.",
      targetAccounts: ["11839_visa_credit", "11904_mastercard_debit"],
      accountsCount: 2,
      potentialProtectedAmount: 53300,
      estimatedRemainingExposure: 131000,
      protectionRate: 28.9,
    },
    {
      strategyId: "C",
      title: "All frontier ≥ 15%",
      description: "Freeze every frontier account above the 15% retention threshold.",
      targetAccounts: ["11839_visa_credit", "11904_mastercard_debit", "12077_visa_debit"],
      accountsCount: 3,
      potentialProtectedAmount: 64800,
      estimatedRemainingExposure: 119500,
      protectionRate: 35.2,
    },
  ],
};
