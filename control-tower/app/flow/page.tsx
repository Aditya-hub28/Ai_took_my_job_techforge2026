"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConsoleShell, { type DataSource } from "../components/console/ConsoleShell";
import { inr, type FlowEdge, type FlowNode, type FlowSummary, type FreezeCandidate, type StrategyOption } from "../lib/mule";

type FlowData = {
  summary: FlowSummary;
  nodes: FlowNode[];
  edges: FlowEdge[];
  candidates: FreezeCandidate[];
  strategies: StrategyOption[];
};

const ROLE_COLOR: Record<string, string> = {
  ORIGIN: "#5B9BF3",
  HUB: "#E9A23B",
  BRIDGE: "#E9A23B",
  MULE: "#E9A23B",
  FRONTIER: "#EE5A5F",
  TERMINAL: "#5A6270",
};

export default function FlowPage() {
  const [data, setData] = useState<FlowData | null>(null);
  const [source, setSource] = useState<DataSource>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [account, setAccount] = useState("1030_mastercard_credit");
  const [strategy, setStrategy] = useState<string>("B");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("account");
    if (q) setAccount(q);
  }, []);

  useEffect(() => {
    if (!account) return;
    let alive = true;
    setData(null);
    fetch(`/api/flow?account=${encodeURIComponent(account)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setData({ summary: d.summary, nodes: d.nodes ?? [], edges: d.edges ?? [], candidates: d.candidates ?? [], strategies: d.strategies ?? [] });
        setSource(d.source === "live" ? "live" : "sample");
        setNote(d.note ?? null);
        const b = (d.strategies ?? []).find((s: StrategyOption) => s.strategyId === "B");
        setStrategy(b ? "B" : (d.strategies ?? [])[0]?.strategyId ?? "");
      })
      .catch(() => alive && setSource("sample"));
    return () => {
      alive = false;
    };
  }, [account]);

  const layout = useMemo(() => computeLayout(data?.nodes ?? [], data?.edges ?? []), [data]);
  const active = data?.strategies.find((s) => s.strategyId === strategy) ?? null;
  const node = data?.nodes.find((n) => n.id === selected) ?? null;

  const byHop = useMemo(() => {
    const m = new Map<number, number>();
    for (const n of data?.nodes ?? []) m.set(n.hop, (m.get(n.hop) ?? 0) + n.amountReceived);
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [data]);

  const maxHopAmount = Math.max(1, ...byHop.map(([, v]) => v));

  return (
    <ConsoleShell active="flow" source={source}>
      <div className="flex items-end gap-3.5 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.015em] text-white">
            Money flow <span className="font-mono text-[13px] font-normal text-[#8A929E]">{account}</span>
          </h1>
          <p className="mt-0.5 text-[11px] text-[#666E7C]">
            {data
              ? `${inr(data.summary.originalAmount)} origin · ${inr(data.summary.traceableAmount)} traceable · ${inr(
                  data.summary.totalRetained
                )} unspent at frontier · BFS depth ${data.summary.hopsExplored} · ${data.summary.totalNodesCount} accounts`
              : "Tracing money flow…"}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <input
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            className="h-7 w-[220px] rounded-md border border-[#262B34] bg-[#0A0C0F] px-2 font-mono text-[11px] text-[#E7EAF0] focus:outline-none"
          />
          <Link
            href={`/case/${encodeURIComponent(account)}`}
            className="flex h-7 items-center rounded-md border border-[#262B34] bg-[#12151A] px-2.5 text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
          >
            Open case →
          </Link>
        </div>
      </div>

      {note && <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-1.5 text-[10px] text-[#C9A85E]">{note}</p>}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className="relative min-w-0 flex-1 overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #0E1116 0%, #08090B 60%), radial-gradient(#151A21 1px, transparent 1px)",
            backgroundSize: "auto, 26px 26px",
          }}
        >
          {data && layout.nodes.length > 0 ? (
            <svg width="100%" height="100%" viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="xMidYMid meet">
              {layout.edges.map((e) => (
                <g key={e.id}>
                  <path
                    d={`M${e.x1},${e.y1} C${(e.x1 + e.x2) / 2},${e.y1} ${(e.x1 + e.x2) / 2},${e.y2} ${e.x2},${e.y2}`}
                    fill="none"
                    stroke={e.high ? "#EE5A5F" : "#2A313B"}
                    strokeWidth={e.high ? 1.6 : 1.1}
                    opacity={e.high ? 0.55 : 0.9}
                  />
                  <circle cx={e.x2 - 1} cy={e.y2} r={2} fill={e.high ? "#EE5A5F" : "#2A313B"} opacity={e.high ? 0.55 : 0.9} />
                  <text
                    x={(e.x1 + e.x2) / 2}
                    y={(e.y1 + e.y2) / 2 - 5}
                    fill="#6B7381"
                    fontSize={9}
                    fontFamily="ui-monospace, monospace"
                    textAnchor="middle"
                  >
                    {inr(e.amount)}
                  </text>
                </g>
              ))}
              {layout.nodes.map((n) => {
                const color = ROLE_COLOR[n.role] ?? "#5A6270";
                return (
                  <g key={n.id} onClick={() => setSelected(n.id)} style={{ cursor: "pointer" }}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={n.r}
                      fill="#0E1116"
                      stroke={color}
                      strokeWidth={n.id === selected ? 2.4 : 1.6}
                      strokeDasharray={n.isFrontier ? "3 3" : undefined}
                    />
                    <circle cx={n.x} cy={n.y} r={Math.max(4, n.r - 4)} fill={color} opacity={0.1} />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      fill={color}
                      fontSize={10.5}
                      fontFamily="ui-monospace, monospace"
                      textAnchor="middle"
                    >
                      {short(n.amountRetained)}
                    </text>
                    <text x={n.x} y={n.y + n.r + 14} fill="#C3C9D2" fontSize={10} fontFamily="ui-monospace, monospace" textAnchor="middle">
                      {n.id}
                    </text>
                    <text x={n.x} y={n.y + n.r + 25} fill="#5A6270" fontSize={8.5} textAnchor="middle">
                      {n.isOrigin ? "origin · victim" : n.isFrontier ? `frontier · hop ${n.hop}` : `hop ${n.hop}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <div className="flex h-full items-center justify-center text-[11px] text-[#666E7C]">
              {data ? "No flow nodes returned for this account." : "Tracing…"}
            </div>
          )}

          <div className="absolute bottom-3.5 left-5 flex flex-wrap items-center gap-3.5 text-[9.5px] text-[#666E7C]">
            {[
              ["Origin", "#5B9BF3"],
              ["Layering hop", "#E9A23B"],
              ["Freeze frontier", "#EE5A5F"],
              ["Passed through", "#5A6270"],
            ].map(([label, c]) => (
              <span key={label} className="flex items-center gap-1.5">
                <i className="inline-block h-[7px] w-[7px] rounded-full" style={{ background: c }} />
                {label}
              </span>
            ))}
            <span className="text-[#4E5562]">node size = ₹ retained · dashed = frontier</span>
          </div>
        </div>

        <aside className="flex w-[400px] shrink-0 flex-col overflow-auto border-l border-[#1C2027] bg-[#0D0F13]">
          <section className="border-b border-[#1C2027] px-4 py-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Freeze aggressiveness</p>
            <input
              type="range"
              min={0}
              max={Math.max(0, (data?.strategies.length ?? 1) - 1)}
              step={1}
              value={Math.max(0, (data?.strategies ?? []).findIndex((s) => s.strategyId === strategy))}
              onChange={(e) => setStrategy(data?.strategies[Number(e.target.value)]?.strategyId ?? strategy)}
              className="mt-3 w-full accent-[#3FBF7F]"
            />
            <div className="mt-1 flex justify-between text-[9.5px] text-[#666E7C]">
              <span>Conservative</span>
              <span className="font-mono text-[#E7EAF0]">{active?.accountsCount ?? 0} accounts</span>
              <span>Aggressive</span>
            </div>
            <div className="mt-3 flex gap-5">
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Recovered</p>
                <p className="font-mono text-[19px] text-[#6FD3A2]">{inr(active?.potentialProtectedAmount ?? 0)}</p>
                <p className="mt-0.5 text-[9px] text-[#5A6270]">{active ? `${active.protectionRate.toFixed(1)}% of traceable` : "—"}</p>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Exposure left</p>
                <p className="font-mono text-[19px] text-[#E9A23B]">{inr(active?.estimatedRemainingExposure ?? 0)}</p>
                <p className="mt-0.5 text-[9px] text-[#5A6270]">after this freeze</p>
              </div>
            </div>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Strategy comparison</h3>
            <div className="mt-2 flex flex-col gap-1.5">
              {(data?.strategies ?? []).map((s) => (
                <button
                  key={s.strategyId}
                  onClick={() => setStrategy(s.strategyId)}
                  className={`rounded-md border px-2.5 py-2 text-left ${
                    strategy === s.strategyId
                      ? "border-[#2E5A46] bg-[#0F1A15]"
                      : "border-[#1C2027] bg-[#111419] hover:border-[#262B34]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#E7EAF0]">
                    <span>
                      {s.strategyId} · {s.title}
                    </span>
                    <span className={`font-mono ${strategy === s.strategyId ? "text-[#6FD3A2]" : "text-[#8D97A5]"}`}>
                      {inr(s.potentialProtectedAmount)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-4">
                    {[
                      [String(s.accountsCount), "accounts"],
                      [`${s.protectionRate.toFixed(1)}%`, "protected"],
                      [inr(s.estimatedRemainingExposure), "left"],
                    ].map(([v, l]) => (
                      <span key={l}>
                        <span className="block font-mono text-[12px] text-[#C3C9D2]">{v}</span>
                        <span className="block text-[8.5px] uppercase tracking-[0.1em] text-[#666E7C]">{l}</span>
                      </span>
                    ))}
                  </div>
                </button>
              ))}
              {!data && <p className="text-[11px] text-[#666E7C]">Loading…</p>}
            </div>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Frontier candidates</h3>
            {(data?.candidates ?? []).map((c) => (
              <div key={c.accountId} className="border-b border-[#14181E] py-1.5 last:border-b-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#C3C9D2]">{c.accountId}</span>
                  <span className="font-mono text-[11px] text-[#E7EAF0]">{inr(c.potentialProtectedAmount)}</span>
                </div>
                <p className="mt-0.5 text-[9px] text-[#4E5562]">
                  hop {c.hopDistance} · {c.traceablePercentage}% retained · {c.connectedSuspiciousCount} suspicious links
                </p>
              </div>
            ))}
            {(!data?.candidates || data.candidates.length === 0) && (
              <p className="mt-1.5 text-[11px] text-[#666E7C]">No frontier candidates.</p>
            )}
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Exposure by hop</h3>
            <div className="mt-2 flex flex-col gap-2">
              {byHop.map(([hop, amount]) => (
                <div key={hop}>
                  <div className="flex justify-between text-[9.5px] text-[#8D97A5]">
                    <span>hop {hop}</span>
                    <span className="font-mono">{inr(amount)}</span>
                  </div>
                  <div className="mt-1 h-[5px] rounded bg-[#171C23]">
                    <i
                      className="block h-[5px] rounded"
                      style={{
                        width: `${Math.round((amount / maxHopAmount) * 100)}%`,
                        background: hop === 0 ? "#5B9BF3" : "#E9A23B",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="px-4 py-3">
            {node ? (
              <>
                <h3 className="text-[11px] font-bold text-white">Selected account</h3>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#C3C9D2]">{node.id}</span>
                  <span className="rounded-[3px] border border-[#20262F] bg-[#141A21] px-1.5 text-[9px] uppercase tracking-[0.1em] text-[#8D97A5]">
                    {node.role}
                  </span>
                </div>
                <p className="mt-1 text-[10.5px] text-[#9AA3B0]">
                  received {inr(node.amountReceived)} · forwarded {inr(node.amountForwarded)} · retained{" "}
                  {inr(node.amountRetained)} · risk {node.riskScore.toFixed(2)}
                </p>
                <Link
                  href={`/case/${encodeURIComponent(node.id)}`}
                  className="mt-2 flex h-7 items-center justify-center rounded-md border border-[#262B34] bg-[#12151A] text-[10.5px] font-semibold text-[#9AA3B0] hover:text-white"
                >
                  Open case for {node.id}
                </Link>
              </>
            ) : (
              <p className="text-[10px] leading-relaxed text-[#5A6270]">
                Click a node to inspect it. Node size is the amount it kept, so a small circle on the frontier is money
                that already moved on.
              </p>
            )}
          </section>
        </aside>
      </div>
    </ConsoleShell>
  );
}

function short(n: number) {
  if (n >= 100000) return `${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

function computeLayout(nodes: FlowNode[], edgesIn: FlowEdge[]) {
  const byHop = new Map<number, FlowNode[]>();
  for (const n of nodes) {
    const arr = byHop.get(n.hop) ?? [];
    arr.push(n);
    byHop.set(n.hop, arr);
  }
  const hops = [...byHop.keys()].sort((a, b) => a - b);
  const maxCount = Math.max(1, ...hops.map((h) => byHop.get(h)!.length));
  const colW = 200;
  const width = 140 + Math.max(1, hops.length - 1) * colW + 140;
  const height = Math.max(420, maxCount * 118 + 120);

  const pos = new Map<string, { x: number; y: number; r: number }>();
  const maxRetained = Math.max(1, ...nodes.map((n) => n.amountRetained));
  for (const hop of hops) {
    const group = byHop.get(hop)!.slice().sort((a, b) => b.amountReceived - a.amountReceived);
    group.forEach((n, i) => {
      const step = height / (group.length + 1);
      const r = 12 + Math.sqrt(n.amountRetained / maxRetained) * 22;
      pos.set(n.id, { x: 90 + hop * colW, y: step * (i + 1), r });
    });
  }

  const outNodes = nodes.map((n) => {
    const p = pos.get(n.id)!;
    return { ...n, x: p.x, y: p.y, r: p.r };
  });

  const edges = edgesIn.flatMap((e) => {
    const a = pos.get(e.source);
    const b = pos.get(e.target);
    if (!a || !b) return [];
    return [
      {
        id: e.id,
        x1: a.x + a.r,
        y1: a.y,
        x2: b.x - b.r,
        y2: b.y,
        amount: e.amount,
        high: e.isHighRisk,
      },
    ];
  });

  return { nodes: outNodes, edges, width, height };
}
