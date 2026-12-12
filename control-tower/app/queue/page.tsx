"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConsoleShell, { type DataSource } from "../components/console/ConsoleShell";
import {
  Chip,
  DecisionBadge,
  EmptyState,
  GhostButton,
  Help,
  PrimaryButton,
  RiskScore,
  useListKeys,
} from "../components/console/ui";
import { inr, type QueueRow } from "../lib/mule";

type Filter = "all" | "block" | "review" | "rings";

/** The public dataset mixes 15 currencies, so a rupee sign there would be a lie. */
function units(n: number | null): string {
  if (n == null) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(0);
}

export default function QueuePage() {
  const router = useRouter();
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [source, setSource] = useState<DataSource>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const publicDataset = useMemo(
    () => (typeof window === "undefined" ? false : new URLSearchParams(window.location.search).get("d") === "ibm"),
    [],
  );

  const load = useCallback(() => {
    setLoading(true);
    setFailed(false);
    if (publicDataset) {
      fetch("/api/datasets/accounts?limit=200")
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d?.error ?? "no rows");
          const list: QueueRow[] = (d.rows ?? []).map((x: Record<string, string>) => {
            const pass = Number(x.pass_through);
            const signals: string[] = [`pass ${Math.round(pass * 100)}%`];
            if (x.reciprocity === "1") signals.push("two-way flow");
            if (Number(x.fan_out) >= 10) signals.push(`fan-out ${x.fan_out}`);
            if (Number(x.burst_share) >= 0.05) signals.push(`${(Number(x.burst_share) * 100).toFixed(0)}% in 1h`);
            return {
              account: x.account,
              risk: Number(x.score),
              decision: x.decision as QueueRow["decision"],
              ring: x.ring || null,
              hops: null,
              traceable: Number(x.out_amount),
              signals,
              age: "—",
            };
          });
          setRows(list);
          setSource("public");
          setNote(
            "Public dataset: IBM AML HI-Small (CDLA-Sharing-1.0). The score is the structural score, not the GNN. Amounts are in the dataset's own mixed currencies.",
          );
          setSelected(list[0]?.account ?? null);
        })
        .catch(() => {
          setFailed(true);
          setSource("public");
        })
        .finally(() => setLoading(false));
      return;
    }
    fetch("/api/queue")
      .then((r) => r.json())
      .then((d) => {
        const list: QueueRow[] = d.rows ?? [];
        setRows(list);
        setSource(d.source === "live" ? "live" : "sample");
        setNote(d.note ?? null);
        setSelected(list[0]?.account ?? null);
      })
      .catch(() => {
        setFailed(true);
        setSource("sample");
      })
      .finally(() => setLoading(false));
  }, [publicDataset]);

  useEffect(load, [load]);

  const shown = useMemo(() => {
    if (filter === "block") return rows.filter((r) => r.decision === "BLOCK");
    if (filter === "review") return rows.filter((r) => r.decision === "REVIEW");
    if (filter === "rings") return rows.filter((r) => r.ring);
    return rows;
  }, [rows, filter]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      block: rows.filter((r) => r.decision === "BLOCK").length,
      review: rows.filter((r) => r.decision === "REVIEW").length,
      rings: rows.filter((r) => r.ring).length,
      money: rows.reduce((a, r) => a + (r.traceable ?? 0), 0),
      moneyKnown: rows.some((r) => r.traceable != null),
    }),
    [rows]
  );

  const current = shown.find((r) => r.account === selected) ?? shown[0] ?? null;

  const open = useCallback(() => {
    if (!current) return;
    const q = publicDataset ? "?d=ibm" : "";
    router.push(`/case/${encodeURIComponent(current.account)}${q}`);
  }, [current, router, publicDataset]);
  const flow = useCallback(() => {
    if (current) router.push(`/flow?account=${encodeURIComponent(current.account)}`);
  }, [current, router]);

  useListKeys(
    shown.length,
    (i) => setSelected(shown[i]?.account ?? null),
    open,
    flow
  );

  return (
    <ConsoleShell active="queue" source={source}>

      <div className="flex flex-wrap items-end gap-3 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-white">Alert queue</h1>
          <p className="mt-1 max-w-[620px] text-[14px] leading-snug text-[#9AA3B0]">
            {publicDataset
              ? "Accounts the structural score ranked highest on the public dataset. Pick one and open a case to see the evidence."
              : "Accounts the model scored as risky, highest risk first. Pick one and open a case to see the evidence."}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex h-9 overflow-hidden rounded-md border border-[#2A313B]">
            {(
              [
                ["all", `All ${counts.all}`],
                ["block", `Block ${counts.block}`],
                ["review", `Review ${counts.review}`],
                ["rings", `In a ring ${counts.rings}`],
              ] as [Filter, string][]
            ).map(([id, label], i) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`px-3 text-[13px] font-semibold ${
                  filter === id ? "bg-[#191E26] text-white" : "text-[#8A929E] hover:text-white"
                } ${i > 0 ? "border-l border-[#1C2027]" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
          <Link href="/dashboard?tab=simulator">
            <GhostButton>Score a transaction</GhostButton>
          </Link>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-4 border-b border-[#1C2027]">
        <Kpi label="Open alerts" value={String(counts.all)} sub="accounts scored above 0.45" />
        <Kpi label="Block" value={String(counts.block)} sub="0.75 and above" tone="#F08B8E" />
        <Kpi label="Review" value={String(counts.review)} sub="0.45 to 0.75" tone="#E9B25B" />
        <Kpi
          label="Money at risk"
          value={counts.moneyKnown ? (publicDataset ? units(counts.money) : inr(counts.money)) : "—"}
          sub={
            publicDataset
              ? "paid out, in the dataset's mixed currencies"
              : counts.moneyKnown
                ? "traced downstream, still unspent"
                : "computed when you open a case"
          }
        />
      </div>

      {note && (
        <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-2 text-[13px] text-[#C9A85E]">{note}</p>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-auto">
          {failed ? (
            <EmptyState
              title="Could not load the queue"
              body="The request to the scoring service failed. Check that the backend is running, then try again."
              action={<PrimaryButton onClick={load}>Try again</PrimaryButton>}
            />
          ) : loading ? (
            <p className="px-5 py-10 text-[14px] text-[#8A929E]">Loading scored accounts…</p>
          ) : shown.length === 0 ? (
            <EmptyState
              title="Nothing matches this filter"
              body="No account in the current batch falls in this group. Switch back to All to see every scored account."
              action={<PrimaryButton onClick={() => setFilter("all")}>Show all accounts</PrimaryButton>}
            />
          ) : (
            <table className="w-full table-fixed border-collapse">
              <thead className="sticky top-0 z-10 bg-[#0A0C0F]">
                <tr>
                  <Th className="w-[198px]">Account</Th>
                  <Th className="w-[164px]">
                    Risk score
                    <Help text="The model's 0 to 1 risk score for this account. 0.75 and above blocks, 0.45 to 0.75 goes to review." />
                  </Th>
                  <Th className="w-[104px]">What to do</Th>
                  <Th>Why it was flagged</Th>
                  <Th className="w-[116px]">
                    Money at risk
                    <Help text="Money traced from this account that is still sitting downstream, not yet cashed out." />
                  </Th>
                  <Th className="w-[74px]">Last seen</Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const on = current?.account === r.account;
                  return (
                    <tr
                      key={r.account}
                      onClick={() => setSelected(r.account)}
                      onDoubleClick={open}
                      className={`cursor-pointer border-b border-[#14181E] ${on ? "bg-[#12161C]" : "hover:bg-[#0F1216]"}`}
                    >
                      <td className={`truncate px-3 py-2.5 font-mono text-[14px] text-[#E7EAF0] ${on ? "shadow-[inset_3px_0_0_#EE5A5F]" : ""}`}>
                        {r.account}
                      </td>
                      <td className="px-3 py-2.5">
                        <RiskScore value={r.risk} />
                      </td>
                      <td className="px-3 py-2.5">
                        <DecisionBadge decision={r.decision} />
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex flex-nowrap gap-1 overflow-hidden">
                          {r.signals.slice(0, 1).map((s) => (
                            <Chip key={s} className="max-w-[150px] truncate">{s}</Chip>
                          ))}
                          {r.signals.length > 1 && <Chip className="whitespace-nowrap">+{r.signals.length - 1} more</Chip>}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[14px] text-[#E7EAF0]">{publicDataset ? units(r.traceable) : inr(r.traceable)}</td>
                      <td className="px-3 py-2.5 text-[13px] text-[#8A929E]">{r.age}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <aside className="flex w-[380px] shrink-0 flex-col overflow-hidden border-l border-[#1C2027] bg-[#0D0F13]">
          {current ? (
            <>
              <div className="min-h-0 flex-1 overflow-auto">
              <div className="border-b border-[#1C2027] px-4 py-3.5">
                <p className="font-mono text-[15px] text-white">{current.account}</p>
                <div className="mt-2.5 flex items-end gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">Risk score</p>
                    <p className="font-mono text-[34px] leading-none text-white">
                      {current.risk.toFixed(2)}
                      <span className="ml-2 align-middle text-[14px] font-sans text-[#9AA3B0]">
                        {current.decision === "BLOCK" ? "block" : current.decision === "REVIEW" ? "review" : "approve"}
                      </span>
                    </p>
                  </div>
                  <div className="ml-auto">
                    <DecisionBadge decision={current.decision} />
                  </div>
                </div>
              </div>

              <div className="border-b border-[#1C2027] px-4 py-3">
                <p className="mb-2 flex items-center text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">
                  Why it was flagged
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {current.signals.length ? (
                    current.signals.map((s) => (
                      <Chip key={s} tone="neutral">
                        {s}
                      </Chip>
                    ))
                  ) : (
                    <span className="text-[14px] text-[#8A929E]">No individual signals were recorded for this account.</span>
                  )}
                </div>
              </div>

              <div className="border-b border-[#1C2027] px-4 py-3">
                <Row k="Money at risk" v={publicDataset ? units(current.traceable) : inr(current.traceable)} />
                <Row
                  k={
                    <>
                      Ring
                      <Help text="A group of accounts moving money in a loop between themselves, the usual shape of a money-mule network." />
                    </>
                  }
                  v={current.ring ?? "not in a ring"}
                />
                <Row
                  k={
                    <>
                      Hops from source
                      <Help text="How many transfers the money made before it reached this account. More hops means harder to trace." />
                    </>
                  }
                  v={current.hops != null ? String(current.hops) : "—"}
                />
                <Row k="Last seen" v={current.age} />
              </div>

              <div className="px-4 py-3">
                <p className="text-[13px] leading-relaxed text-[#8A929E]">
                  Opening a case runs 11 checks on this account and writes the evidence down, so you can defend the
                  decision later.
                </p>
              </div>
              </div>

              <div className="shrink-0 border-t border-[#1C2027] px-4 py-3">
                <PrimaryButton onClick={open} className="w-full">
                  Open case for {current.account.split("_")[0]}
                </PrimaryButton>
                {publicDataset ? (
                  <p className="mt-2 rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2 text-center text-[12px] leading-snug text-[#8A929E]">
                    The money-flow view is built for the sample network only. It is not drawn for public accounts yet.
                  </p>
                ) : (
                  <GhostButton onClick={flow} className="mt-2 w-full">
                    See where the money went
                  </GhostButton>
                )}
                <p className="mt-2 text-center text-[12px] text-[#5A6270]">
                  j / k to move · Enter to open · ? for shortcuts
                </p>
              </div>
            </>
          ) : (
            <div className="px-4 py-6 text-[14px] text-[#8A929E]">
              {loading ? "Loading…" : "Select an account on the left to see its details."}
            </div>
          )}
        </aside>
      </div>
    </ConsoleShell>
  );
}

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`border-b border-[#1C2027] px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[0.08em] text-[#7A8391] ${className}`}>
      {children}
    </th>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="border-r border-[#1C2027] px-5 py-2.5 last:border-r-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">{label}</p>
      <p className="mt-1 font-mono text-[22px] tracking-[-0.02em]" style={{ color: tone ?? "#E7EAF0" }}>
        {value}
      </p>
      <p className="mt-0.5 text-[12px] text-[#6B7381]">{sub}</p>
    </div>
  );
}

function Row({ k, v }: { k: React.ReactNode; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#14181E] py-2 last:border-b-0">
      <span className="text-[14px] text-[#9AA3B0]">{k}</span>
      <span className="font-mono text-[14px] text-[#E7EAF0]">{v}</span>
    </div>
  );
}
