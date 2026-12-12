"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConsoleShell, { type DataSource } from "../components/console/ConsoleShell";
import { inr, riskHex, type QueueRow } from "../lib/mule";

type Filter = "all" | "block" | "review" | "rings";

export default function QueuePage() {
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [source, setSource] = useState<DataSource>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/queue")
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setRows(d.rows ?? []);
        setSource(d.source === "live" ? "live" : "sample");
        setNote(d.note ?? null);
        setSelected((d.rows ?? [])[0]?.account ?? null);
      })
      .catch(() => alive && setSource("sample"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const shown = useMemo(() => {
    if (filter === "all") return rows;
    if (filter === "block") return rows.filter((r) => r.decision === "BLOCK");
    if (filter === "review") return rows.filter((r) => r.decision === "REVIEW");
    return rows.filter((r) => r.ring);
  }, [rows, filter]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      block: rows.filter((r) => r.decision === "BLOCK").length,
      review: rows.filter((r) => r.decision === "REVIEW").length,
      rings: rows.filter((r) => r.ring).length,
      traceable: rows.reduce((a, r) => a + (r.traceable ?? 0), 0),
      traceableKnown: rows.some((r) => r.traceable != null),
    }),
    [rows]
  );

  const current = shown.find((r) => r.account === selected) ?? shown[0] ?? null;

  return (
    <ConsoleShell active="queue" source={source}>
      <div className="flex items-end gap-3.5 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.015em] text-white">Alert queue</h1>
          <p className="mt-0.5 text-[11px] text-[#666E7C]">
            {loading
              ? "Loading scored accounts…"
              : `${rows.length} accounts scored · block ≥ 0.75 · review ≥ 0.45 · GNN risk from /network-snapshot`}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex h-7 overflow-hidden rounded-md border border-[#262B34]">
            {(
              [
                ["all", `All ${counts.all}`],
                ["block", `Block ${counts.block}`],
                ["review", `Review ${counts.review}`],
                ["rings", `Rings ${counts.rings}`],
              ] as [Filter, string][]
            ).map(([id, label], i) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`px-2.5 text-[11px] font-semibold ${
                  filter === id ? "bg-[#191E26] text-white" : "text-[#666E7C] hover:text-[#C3C9D2]"
                } ${i > 0 ? "border-l border-[#1C2027]" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
          <Link
            href="/dashboard?tab=simulator"
            className="flex h-7 items-center rounded-md border border-[#262B34] bg-[#12151A] px-2.5 text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
          >
            Score a transaction
          </Link>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-5 border-b border-[#1C2027]">
        <Kpi label="Open alerts" value={String(counts.all)} sub="scored in the last snapshot" />
        <Kpi label="Block" value={String(counts.block)} sub="risk ≥ 0.75" tone="#F08B8E" />
        <Kpi label="Review" value={String(counts.review)} sub="0.45 – 0.75" tone="#E9B25B" />
        <Kpi label="In a ring" value={String(counts.rings)} sub="ring membership flag" />
        <Kpi
          label="Traceable at risk"
          value={counts.traceableKnown ? inr(counts.traceable) : "—"}
          sub={counts.traceableKnown ? "from the money-flow engine" : "computed per case"}
        />
      </div>

      {note && (
        <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-1.5 text-[10px] text-[#C9A85E]">{note}</p>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-auto">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-[#0A0C0F]">
              <tr>
                {["Account", "Risk", "Decision", "Ring", "Hops", "Traceable", "Why flagged", "Age"].map((h) => (
                  <th
                    key={h}
                    className="border-b border-[#1C2027] px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-[0.14em] text-[#525A67]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const on = current?.account === r.account;
                return (
                  <tr
                    key={r.account}
                    onClick={() => setSelected(r.account)}
                    className={`cursor-pointer border-b border-[#14181E] ${on ? "bg-[#12161C]" : "hover:bg-[#0F1216]"}`}
                  >
                    <td className={`px-2.5 py-[7px] font-mono text-[11px] text-[#D7DCE4] ${on ? "shadow-[inset_2px_0_0_#EE5A5F]" : ""}`}>
                      {r.account}
                    </td>
                    <td className="px-2.5 py-[7px]">
                      <span className="flex items-center gap-2">
                        <span className="inline-block h-[3px] w-[52px] overflow-hidden rounded bg-[#1B2028]">
                          <i
                            className="block h-full rounded"
                            style={{ width: `${Math.round(r.risk * 100)}%`, background: riskHex(r.risk) }}
                          />
                        </span>
                        <span className="font-mono text-[11px]" style={{ color: riskHex(r.risk) }}>
                          {r.risk.toFixed(2)}
                        </span>
                      </span>
                    </td>
                    <td className="px-2.5 py-[7px]">
                      <span className={`inline-flex h-[17px] items-center rounded-[3px] border px-1.5 text-[9.5px] font-semibold ${chip(r.decision)}`}>
                        {r.decision}
                      </span>
                    </td>
                    <td className="px-2.5 py-[7px] font-mono text-[10.5px] text-[#8D97A5]">{r.ring ?? "—"}</td>
                    <td className="px-2.5 py-[7px] font-mono text-[10.5px] text-[#8D97A5]">{r.hops ?? "—"}</td>
                    <td className="px-2.5 py-[7px] font-mono text-[10.5px] text-[#D7DCE4]">{inr(r.traceable)}</td>
                    <td className="px-2.5 py-[7px]">
                      <span className="flex flex-wrap gap-1">
                        {r.signals.map((s) => (
                          <span
                            key={s}
                            className="inline-flex h-4 items-center whitespace-nowrap rounded-[3px] border border-[#20262F] bg-[#141A21] px-1.5 text-[9px] text-[#8D97A5]"
                          >
                            {s}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-2.5 py-[7px] font-mono text-[10px] text-[#5A6270]">{r.age}</td>
                  </tr>
                );
              })}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-[11px] text-[#666E7C]">
                    Nothing matches this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* detail pane */}
        <aside className="flex w-[400px] shrink-0 flex-col overflow-hidden border-l border-[#1C2027] bg-[#0D0F13]">
          {current ? (
            <>
              <div className="border-b border-[#1C2027] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12.5px] text-white">{current.account}</span>
                  <span className={`ml-auto inline-flex h-[17px] items-center rounded-[3px] border px-1.5 text-[9.5px] font-semibold ${chip(current.decision)}`}>
                    {current.decision}
                  </span>
                </div>
                <div className="mt-2.5 flex items-end gap-5">
                  <div>
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">GNN risk</p>
                    <p className="font-mono text-[34px] leading-none" style={{ color: riskHex(current.risk) }}>
                      {current.risk.toFixed(2)}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Ring</p>
                    <p className="font-mono text-[15px] text-[#E9A23B]">{current.ring ?? "—"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Hops</p>
                    <p className="font-mono text-[15px] text-[#E7EAF0]">{current.hops ?? "—"}</p>
                  </div>
                </div>
              </div>

              <div className="border-b border-[#1C2027] px-4 py-3">
                <p className="mb-2 text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">Signals</p>
                <div className="flex flex-wrap gap-1.5">
                  {current.signals.length > 0 ? (
                    current.signals.map((s) => (
                      <span
                        key={s}
                        className="inline-flex h-[19px] items-center rounded-[3px] border border-[#20262F] bg-[#141A21] px-1.5 text-[10px] text-[#9AA3B0]"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10.5px] text-[#666E7C]">No signal chips for this account.</span>
                  )}
                </div>
              </div>

              <div className="border-b border-[#1C2027] px-4 py-3">
                <Row k="Traceable amount" v={inr(current.traceable)} />
                <Row k="PageRank" v={current.pagerank != null ? Number(current.pagerank).toExponential(2) : "—"} />
                <Row k="Dataset fraud label" v={current.fraudLabel != null ? String(current.fraudLabel) : "—"} />
                <Row k="Last scored" v={current.age} />
              </div>

              <div className="flex-1 px-4 py-3">
                <p className="text-[10px] leading-relaxed text-[#5A6270]">
                  Risk comes from the GNN snapshot. Hop depth, traceable amounts and the evidence chain are computed
                  when a case runs, so they stay empty until you open one.
                </p>
              </div>

              <div className="flex gap-2 border-t border-[#1C2027] px-4 py-3">
                <Link
                  href={`/case/${encodeURIComponent(current.account)}`}
                  className="flex h-8 flex-1 items-center justify-center rounded-md bg-[#E7EAF0] text-[11px] font-bold text-[#0A0C0F] hover:bg-white"
                >
                  Open case →
                </Link>
                <Link
                  href={`/flow?account=${encodeURIComponent(current.account)}`}
                  className="flex h-8 items-center justify-center rounded-md border border-[#262B34] bg-[#12151A] px-3 text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
                >
                  Money flow
                </Link>
              </div>
            </>
          ) : (
            <div className="p-5 text-[11px] text-[#666E7C]">{loading ? "Loading…" : "Select an account."}</div>
          )}
        </aside>
      </div>
    </ConsoleShell>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="border-r border-[#1C2027] px-5 py-2.5 last:border-r-0">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.13em] text-[#666E7C]">{label}</p>
      <p className="mt-1 font-mono text-[19px] tracking-[-0.02em]" style={{ color: tone ?? "#E7EAF0" }}>
        {value}
      </p>
      <p className="mt-0.5 text-[9.5px] text-[#5A6270]">{sub}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[#14181E] py-1.5 last:border-b-0">
      <span className="text-[11px] text-[#666E7C]">{k}</span>
      <span className="font-mono text-[11px] text-[#D7DCE4]">{v}</span>
    </div>
  );
}

function chip(decision: string) {
  if (decision === "BLOCK") return "border-[#4A2226] bg-[#201114] text-[#F08B8E]";
  if (decision === "REVIEW") return "border-[#453516] bg-[#1B160C] text-[#E9B25B]";
  return "border-[#1D3A2C] bg-[#0D1913] text-[#6FD3A2]";
}
