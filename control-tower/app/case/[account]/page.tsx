"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import ConsoleShell, { type DataSource } from "../../components/console/ConsoleShell";
import { inr, type CaseRecord } from "../../lib/mule";

export default function CasePage() {
  const params = useParams<{ account: string }>();
  const account = decodeURIComponent(String(params?.account ?? ""));
  const [data, setData] = useState<CaseRecord | null>(null);
  const [source, setSource] = useState<DataSource>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    let alive = true;
    fetch(`/api/case/${encodeURIComponent(account)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setData(d.case ?? null);
        setSource(d.source === "live" ? "live" : "sample");
        setNote(d.note ?? null);
      })
      .catch((e) => alive && setError(String(e?.message ?? e)))
      ;
    return () => {
      alive = false;
    };
  }, [account]);

  const done = data?.steps.filter((s) => s.status === "COMPLETED").length ?? 0;
  const totalMs = data?.steps.reduce((a, s) => a + (s.durationMs ?? 0), 0) ?? 0;

  return (
    <ConsoleShell active="queue" source={source}>
      <div className="flex items-end gap-3.5 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[19px] font-bold tracking-[-0.015em] text-white">
            Case {data?.id ?? "—"}
            <span className="ml-2 font-mono text-[13px] font-normal text-[#8A929E]">{account}</span>
          </h1>
          <p className="mt-0.5 text-[11px] text-[#666E7C]">
            {data
              ? `${data.status} · opened ${data.createdAt}${data.completedAt ? ` · completed ${data.completedAt}` : ""} · max hops ${data.maxHops}`
              : "Running the investigation agent…"}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href={`/flow?account=${encodeURIComponent(account)}`}
            className="flex h-7 items-center rounded-md border border-[#262B34] bg-[#12151A] px-2.5 text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
          >
            Money flow →
          </Link>
          <Link
            href="/queue"
            className="flex h-7 items-center rounded-md border border-[#262B34] bg-[#12151A] px-2.5 text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
          >
            ← Queue
          </Link>
        </div>
      </div>

      {note && <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-1.5 text-[10px] text-[#C9A85E]">{note}</p>}
      {error && <p className="border-b border-[#1C2027] bg-[#1A1012] px-5 py-1.5 text-[10px] text-[#F08B8E]">{error}</p>}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-auto">
          {/* verdict */}
          <div className="mx-5 mt-3 rounded-lg border border-[#3A2226] bg-gradient-to-b from-[#1A1114] to-[#12100F] px-4 py-3">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8C6E70]">Verdict</p>
                <p className="text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-[#F4777B]">
                  {data?.summary?.verdict ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8C6E70]">Confidence</p>
                <p className="font-mono text-[20px] text-[#E7EAF0]">
                  {data?.summary ? data.summary.confidence.toFixed(2) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8C6E70]">Traceable</p>
                <p className="font-mono text-[20px] text-[#E7EAF0]">{inr(data?.summary?.traceableAmount)}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8C6E70]">Recoverable</p>
                <p className="font-mono text-[20px] text-[#6FD3A2]">{inr(data?.summary?.potentiallyProtectedAmount)}</p>
              </div>
              <div className="ml-auto text-right">
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#8C6E70]">Agent run</p>
                <p className="font-mono text-[15px] text-[#E7EAF0]">
                  {done}/{data?.steps.length ?? 0} tools · {(totalMs / 1000).toFixed(2)}s
                </p>
              </div>
            </div>
          </div>

          {/* evidence */}
          <div className="px-5 pb-4">
            <div className="mb-1 mt-4 flex items-center gap-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#666E7C]">
                Evidence chain · {data?.evidence.length ?? 0} items
              </p>
              <p className="ml-auto font-mono text-[9.5px] text-[#565E6B]">
                each item stamped with the tool that produced it
              </p>
            </div>
            {(data?.evidence ?? []).map((ev, i) => (
              <div key={ev.id} className="grid grid-cols-[24px_1fr] gap-3 border-b border-[#14181E] py-2">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[9.5px] ${
                    ev.severity === "CRITICAL"
                      ? "border-[#5A2A2E] bg-[#1E1114] text-[#F08B8E]"
                      : "border-[#2A313B] text-[#8D97A5]"
                  }`}
                >
                  {i + 1}
                </span>
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="rounded-[3px] border border-[#1B2A3D] bg-[#0E1723] px-1.5 py-px font-mono text-[9px] text-[#7FB0F5]">
                      {ev.sourceTool}
                    </span>
                    <span className="font-mono text-[9.5px] text-[#565E6B]">{ev.timestamp}</span>
                    <span className="rounded-[3px] border border-[#20262F] bg-[#141A21] px-1.5 text-[9px] text-[#8D97A5]">
                      {ev.severity}
                    </span>
                    {ev.amount != null && (
                      <span className="font-mono text-[9.5px] text-[#8D97A5]">{inr(ev.amount)}</span>
                    )}
                  </div>
                  <p className="text-[11.5px] leading-[1.45] text-[#C3C9D2]">{ev.description}</p>
                </div>
              </div>
            ))}

            <p className="mb-2 mt-4 text-[9.5px] font-bold uppercase tracking-[0.13em] text-[#666E7C]">
              Tool trace
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(data?.steps ?? []).map((s) => (
                <span
                  key={s.tool}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#20262F] bg-[#12161C] px-2 py-1 font-mono text-[9.5px] text-[#8D97A5]"
                >
                  <span className={s.status === "COMPLETED" ? "text-[#6FD3A2]" : "text-[#E9B25B]"}>
                    {s.status === "COMPLETED" ? "✓" : "!"}
                  </span>
                  {s.tool}
                  <span className="text-[#4E5562]">{s.durationMs}ms</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* right rail */}
        <aside className="flex w-[420px] shrink-0 flex-col overflow-auto border-l border-[#1C2027] bg-[#0D0F13]">
          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Key findings</h3>
            <ul className="mt-2 space-y-1.5">
              {(data?.summary?.keyFindings ?? []).map((f) => (
                <li key={f} className="flex gap-2 text-[11px] leading-snug text-[#C3C9D2]">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#EE5A5F]" />
                  {f}
                </li>
              ))}
              {!data?.summary && <li className="text-[11px] text-[#666E7C]">—</li>}
            </ul>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Suggested next steps</h3>
            <ul className="mt-2 space-y-1.5">
              {(data?.summary?.suggestedNextSteps ?? []).map((s) => (
                <li key={s} className="flex gap-2 text-[11px] leading-snug text-[#C3C9D2]">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-[#E9A23B]" />
                  {s}
                </li>
              ))}
              {!data?.summary && <li className="text-[11px] text-[#666E7C]">—</li>}
            </ul>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Narrative</h3>
            <p className="mt-1.5 text-[11px] leading-[1.5] text-[#9AA3B0]">
              {data?.summary?.fullNarrative ?? "—"}
            </p>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h3 className="text-[11px] font-bold text-white">Audit trail</h3>
            {(data?.auditTrail ?? []).map((a) => (
              <div key={`${a.action}-${a.timestamp}`} className="flex items-center justify-between border-b border-[#14181E] py-1.5 last:border-b-0">
                <span className="text-[11px] text-[#666E7C]">
                  {a.timestamp} · {a.actor}
                </span>
                <span className="font-mono text-[9.5px] text-[#8D97A5]">{a.action}</span>
              </div>
            ))}
            {(!data?.auditTrail || data.auditTrail.length === 0) && (
              <p className="mt-1.5 text-[11px] text-[#666E7C]">No decisions recorded yet.</p>
            )}
          </section>

          <section className="px-4 py-3">
            <p className="text-[10px] leading-relaxed text-[#5A6270]">
              This view is read-only. Confirming, clearing or escalating a case is done from the officer decision
              panel in the dashboard flow, which writes the audit entry.
            </p>
            <Link
              href={`/flow?account=${encodeURIComponent(account)}`}
              className="mt-2.5 flex h-8 w-full items-center justify-center rounded-md border border-[#262B34] bg-[#12151A] text-[11px] font-semibold text-[#9AA3B0] hover:text-white"
            >
              Open money flow for this account →
            </Link>
          </section>
        </aside>
      </div>
    </ConsoleShell>
  );
}
