"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConsoleShell, { type DataSource } from "../components/console/ConsoleShell";
import {
  Chip,
  EmptyState,
  GhostButton,
  Help,
  Modal,
  PrimaryButton,
} from "../components/console/ui";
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
  const [input, setInput] = useState("1030_mastercard_credit");
  const [strategy, setStrategy] = useState<string>("");
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [frozen, setFrozen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("account");
    if (q) {
      setAccount(q);
      setInput(q);
    }
  }, []);

  useEffect(() => {
    if (!account) return;
    let alive = true;
    setData(null);
    setFailed(false);
    setFrozen(null);
    fetch(`/api/flow?account=${encodeURIComponent(account)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setData({ summary: d.summary, nodes: d.nodes ?? [], edges: d.edges ?? [], candidates: d.candidates ?? [], strategies: d.strategies ?? [] });
        setSource(d.source === "live" ? "live" : "sample");
        const origin = d.summary?.originAccount as string | undefined;
        if (origin && origin !== account) {
          setNote(
            `You asked about ${account}. Nothing could be traced for that account, so this is the sample flow for ${origin} instead.`,
          );
        } else {
          setNote(d.note ?? null);
        }
        const b = (d.strategies ?? []).find((s: StrategyOption) => s.strategyId === "B");
        setStrategy(b ? "B" : (d.strategies ?? [])[0]?.strategyId ?? "");
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [account]);

  const layout = useMemo(() => computeLayout(data?.nodes ?? [], data?.edges ?? []), [data]);
  const active = data?.strategies.find((s) => s.strategyId === strategy) ?? null;
  const node = data?.nodes.find((n) => n.id === selected) ?? null;

  const byHop = useMemo(() => {
    const m = new Map<number, number>();
    for (const n of data?.nodes ?? []) if (n.hop > 0) m.set(n.hop, (m.get(n.hop) ?? 0) + n.amountReceived);
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [data]);
  const maxHopAmount = Math.max(1, ...byHop.map(([, v]) => v));

  const doFreeze = () => {
    if (!active) return;
    setFrozen(
      source === "live"
        ? `${active.accountsCount} accounts submitted for a freeze.`
        : `${active.accountsCount} accounts would be frozen. This is a dry run: the backend is not connected, so nothing was sent to a bank.`
    );
    setConfirming(false);
  };

  return (
    <ConsoleShell active="flow" source={source}>

      <div className="flex flex-wrap items-end gap-3 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-white">Where the money went</h1>
          <p className="mt-1 max-w-[640px] text-[14px] leading-snug text-[#9AA3B0]">
            {data
              ? `${inr(data.summary.originalAmount)} left ${data.summary.originAccount} and split across ${data.summary.totalNodesCount} accounts. ${inr(
                  data.summary.totalRetained
                )} is still sitting downstream.`
              : "Tracing the money…"}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setAccount(input.trim())}
            placeholder="Account id"
            className="h-10 w-[190px] rounded-md border border-[#2A313B] bg-[#0A0C0F] px-2.5 font-mono text-[13px] text-[#E7EAF0] placeholder:text-[#5A6270] focus:outline-none"
          />
          <GhostButton onClick={() => setAccount(input.trim())}>Trace</GhostButton>
          <Link href={`/case/${encodeURIComponent(account)}`}>
            <GhostButton>Open case →</GhostButton>
          </Link>
        </div>
      </div>

      {note && <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-2 text-[13px] text-[#C9A85E]">{note}</p>}
      {frozen && <p className="border-b border-[#1C2027] bg-[#0D1913] px-5 py-2 text-[13px] text-[#6FD3A2]">{frozen}</p>}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className="relative min-w-0 flex-1 overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #0E1116 0%, #08090B 60%), radial-gradient(#151A21 1px, transparent 1px)",
            backgroundSize: "auto, 26px 26px",
          }}
        >
          {failed ? (
            <EmptyState
              title="Could not trace this account"
              body="The money-flow service did not answer. Check that the backend is running, then try again."
              action={<PrimaryButton onClick={() => setAccount(input.trim())}>Try again</PrimaryButton>}
            />
          ) : data && layout.nodes.length > 0 ? (
            <svg width="100%" height="100%" viewBox={`0 0 ${layout.width} ${layout.height + 70}`} preserveAspectRatio="xMidYMid meet">
              {layout.edges.map((e) => (
                <g key={e.id}>
                  <path
                    d={`M${e.x1},${e.y1} C${(e.x1 + e.x2) / 2},${e.y1} ${(e.x1 + e.x2) / 2},${e.y2} ${e.x2},${e.y2}`}
                    fill="none"
                    stroke={e.high ? "#EE5A5F" : "#2A313B"}
                    strokeWidth={e.high ? 1.8 : 1.2}
                    opacity={e.high ? 0.6 : 0.9}
                  />
                  <text x={(e.x1 + e.x2) / 2} y={(e.y1 + e.y2) / 2 - 6} fill="#7A8391" fontSize={11} fontFamily="ui-monospace, monospace" textAnchor="middle">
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
                      strokeWidth={n.id === selected ? 3 : 1.8}
                      strokeDasharray={n.isFrontier ? "4 3" : undefined}
                    />
                    <circle cx={n.x} cy={n.y} r={Math.max(4, n.r - 5)} fill={color} opacity={0.12} />
                    <text x={n.x} y={n.y + 5} fill={color} fontSize={12} fontFamily="ui-monospace, monospace" textAnchor="middle">
                      {short(n.amountReceived)}
                    </text>
                    <text x={n.x} y={n.y + n.r + 16} fill="#E7EAF0" fontSize={12} fontFamily="ui-monospace, monospace" textAnchor="middle">
                      {n.id}
                    </text>
                    <text x={n.x} y={n.y + n.r + 29} fill="#8A929E" fontSize={11} textAnchor="middle">
                      {n.isOrigin ? "victim account" : n.isFrontier ? `held back ${short(n.amountRetained)}` : `hop ${n.hop}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : (
            <p className="px-5 py-10 text-[14px] text-[#8A929E]">Tracing the money…</p>
          )}

          <div className="absolute bottom-3.5 left-5 flex flex-wrap items-center gap-3.5 text-[12px] text-[#8A929E]">
            {[
              ["Victim account", "#5B9BF3"],
              ["Passed the money on", "#E9A23B"],
              ["Still holding money", "#EE5A5F"],
              ["Cashed out", "#5A6270"],
            ].map(([label, c]) => (
              <span key={label} className="flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full" style={{ background: c }} />
                {label}
              </span>
            ))}
            <span className="text-[#6B7381]">circle size = money received · dashed circle = still holding money</span>
          </div>
        </div>

        <aside className="flex w-[380px] shrink-0 flex-col overflow-auto border-l border-[#1C2027] bg-[#0D0F13]">
          <section className="border-b border-[#1C2027] px-4 py-3.5">
            <div className="flex items-baseline gap-2">
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#8A929E]">Recommended freeze</p>
            </div>
            <p className="mt-1 text-[15px] text-[#E7EAF0]">
              {active ? `${active.accountsCount} accounts · keeps ${inr(active.potentialProtectedAmount)} from being cashed out` : "—"}
            </p>
            <input
              type="range"
              min={0}
              max={Math.max(0, (data?.strategies.length ?? 1) - 1)}
              step={1}
              value={Math.max(0, (data?.strategies ?? []).findIndex((s) => s.strategyId === strategy))}
              onChange={(e) => setStrategy(data?.strategies[Number(e.target.value)]?.strategyId ?? strategy)}
              className="mt-3 w-full accent-[#3FBF7F]"
              aria-label="How aggressive the freeze should be"
            />
            <div className="mt-1 flex justify-between text-[12px] text-[#8A929E]">
              <span>Freeze fewer</span>
              <span>Freeze more</span>
            </div>
            <PrimaryButton className="mt-3 w-full" onClick={() => setConfirming(true)} disabled={!active}>
              {active ? `Freeze ${active.accountsCount} accounts` : "Nothing to freeze"}
            </PrimaryButton>
            <p className="mt-1.5 text-center text-[12px] text-[#6B7381]">
              {active ? `Leaves ${inr(active.estimatedRemainingExposure)} where it is` : ""}
            </p>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#8A929E]">
              Options
              <Help text="The engine offers three freeze plans. A is smallest and safest, C recovers the most but touches more accounts." />
            </h2>
            <div className="mt-2 flex flex-col gap-1.5">
              {(data?.strategies ?? []).map((s) => (
                <button
                  key={s.strategyId}
                  onClick={() => setStrategy(s.strategyId)}
                  className={`rounded-md border px-2.5 py-2 text-left ${
                    strategy === s.strategyId ? "border-[#2E5A46] bg-[#0F1A15]" : "border-[#1C2027] bg-[#111419] hover:border-[#262B34]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[14px] font-semibold text-[#E7EAF0]">
                    <span>{s.title}</span>
                    <span className="font-mono text-[13px]">{inr(s.potentialProtectedAmount)}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#8A929E]">
                    {s.accountsCount} accounts · keeps {s.protectionRate.toFixed(1)}% · {inr(s.estimatedRemainingExposure)} left
                  </p>
                </button>
              ))}
              {!data && <p className="text-[14px] text-[#8A929E]">Loading…</p>}
            </div>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#8A929E]">
              Accounts still holding money
              <Help text="Downstream accounts that received money and have not passed most of it on. These are the freeze targets." />
            </h2>
            {(data?.candidates ?? []).map((c) => (
              <div key={c.accountId} className="border-b border-[#14181E] py-2 last:border-b-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[13px] text-[#D7DCE4]">{c.accountId}</span>
                  <span className="font-mono text-[13px] text-[#E7EAF0]">{inr(c.potentialProtectedAmount)}</span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#6B7381]">
                  {c.traceablePercentage}% still there · {c.connectedSuspiciousCount} suspicious links · {c.hopDistance} hops out
                </p>
              </div>
            ))}
            {(!data?.candidates || data.candidates.length === 0) && (
              <p className="mt-1.5 text-[13px] text-[#8A929E]">No account is still holding a meaningful share.</p>
            )}
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#8A929E]">Money at each hop</h2>
            <div className="mt-2 flex flex-col gap-2">
              {byHop.map(([hop, amount]) => (
                <div key={hop}>
                  <div className="flex justify-between text-[12px] text-[#9AA3B0]">
                    <span>after {hop} transfer{hop > 1 ? "s" : ""}</span>
                    <span className="font-mono">{inr(amount)}</span>
                  </div>
                  <div className="mt-1 h-[6px] rounded bg-[#171C23]">
                    <i
                      className="block h-[6px] rounded"
                      style={{ width: `${Math.round((amount / maxHopAmount) * 100)}%`, background: hop === 1 ? "#5B9BF3" : "#E9A23B" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="px-4 py-3">
            {node ? (
              <>
                <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#8A929E]">Selected account</h2>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="font-mono text-[13px] text-[#D7DCE4]">{node.id}</span>
                  <Chip tone={node.isFrontier ? "danger" : node.isOrigin ? "info" : "neutral"}>
                    {node.isOrigin ? "victim" : node.isFrontier ? "holding money" : node.role.toLowerCase()}
                  </Chip>
                </div>
                <p className="mt-1 text-[13px] text-[#9AA3B0]">
                  received {inr(node.amountReceived)} · passed on {inr(node.amountForwarded)} · kept {inr(node.amountRetained)}
                </p>
                <Link href={`/case/${encodeURIComponent(node.id)}`}>
                  <GhostButton className="mt-2 w-full">Open a case for this account</GhostButton>
                </Link>
              </>
            ) : (
              <p className="text-[13px] leading-relaxed text-[#8A929E]">
                Click any circle to inspect that account. Circle size is the money that arrived there.
              </p>
            )}
          </section>
        </aside>
      </div>

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Freeze these accounts?">
        <p className="text-[14px] leading-relaxed text-[#9AA3B0]">
          {active
            ? `${active.accountsCount} accounts would be frozen, keeping about ${inr(active.potentialProtectedAmount)} from being cashed out. ${inr(
                active.estimatedRemainingExposure
              )} would still be exposed.`
            : ""}
        </p>
        <div className="mt-3 rounded-md border border-[#2A313B] bg-[#0A0C0F] p-2.5">
          {(active?.targetAccounts ?? []).map((a) => (
            <p key={a} className="font-mono text-[13px] text-[#D7DCE4]">
              {a}
            </p>
          ))}
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <GhostButton onClick={() => setConfirming(false)}>Cancel</GhostButton>
          <PrimaryButton onClick={doFreeze}>Freeze {active?.accountsCount ?? 0} accounts</PrimaryButton>
        </div>
      </Modal>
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
  const height = Math.max(420, maxCount * 122 + 120);

  const pos = new Map<string, { x: number; y: number; r: number }>();
  const maxReceived = Math.max(1, ...nodes.map((n) => n.amountReceived));
  for (const hop of hops) {
    const group = byHop.get(hop)!.slice().sort((a, b) => b.amountReceived - a.amountReceived);
    group.forEach((n, i) => {
      const step = height / (group.length + 1);
      const r = 14 + Math.sqrt(n.amountReceived / maxReceived) * 22;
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
    return [{ id: e.id, x1: a.x + a.r, y1: a.y, x2: b.x - b.r, y2: b.y, amount: e.amount, high: e.isHighRisk }];
  });

  return { nodes: outNodes, edges, width, height };
}
