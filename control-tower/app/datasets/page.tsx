"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ConsoleShell from "../components/console/ConsoleShell";
import { InlineDetail } from "../components/console/ScreenIntro";
import { Chip, DecisionBadge, EmptyState, Help, PrimaryButton, RiskScore } from "../components/console/ui";

type SampleDataset = {
  id: string;
  name: string;
  kind: string;
  provenance: string;
  licence: string;
  licenceUrl: string | null;
  sourceUrl: string | null;
  note: string;
  metrics: {
    accounts: number;
    transactions: number;
    labelledFraudAccounts: number;
    labelledFraudAccountPct: number;
    labelledFraudTransfers: number;
    labelledFraudTransferPct: number;
    accountsInARing: number | null;
  };
};

type PublicMetrics = {
  dataset: {
    name: string;
    kind: string;
    licence: string;
    licence_url: string;
    source_url: string;
    upstream: string;
    raw_bytes: number;
  };
  recomputed: {
    transactions: number;
    accounts: number;
    laundering_transactions: number;
    laundering_rate_pct: number;
    accounts_touching_laundering: number;
    accounts_touching_laundering_pct: number;
    total_amount: number;
    date_from: string;
    date_to: string;
    payment_formats: Record<string, number>;
    currencies: Record<string, number>;
    laundering_attempts: number;
    attempt_typologies: Record<string, number>;
  };
  score: { kind: string; formula: string; block_at: number; review_at: number; note: string };
  evaluation: {
    truth: string;
    base_rate_pct: number;
    precision_at_100: number;
    precision_at_500: number;
    precision_at_1000: number;
    lift_at_100: number;
    recall_at_review_or_block: number;
    rings_fully_flagged: number;
    rings_total: number;
  };
};

type AccountRow = Record<string, string>;

const num = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("en-US");

function Tile({ label, value, sub, help }: { label: string; value: string; sub?: string; help?: string }) {
  return (
    <div className="rounded-lg border border-[#1C2027] bg-[#0D0F13] px-4 py-3">
      <p className="flex items-center text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">
        {label}
        {help && <Help text={help} />}
      </p>
      <p className="mt-1.5 font-mono text-[24px] leading-none text-white">{value}</p>
      {sub && <p className="mt-1.5 text-[13px] leading-snug text-[#8A929E]">{sub}</p>}
    </div>
  );
}

function Provenance({ label, value, href }: { label: string; value: string; href?: string | null }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">{label}</p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="mt-1 block break-words text-[14px] text-[#8FB7F5] underline decoration-[#2A3B57] underline-offset-2 hover:text-white"
        >
          {value}
        </a>
      ) : (
        <p className="mt-1 break-words text-[14px] text-[#E7EAF0]">{value}</p>
      )}
    </div>
  );
}

export default function DatasetsPage() {
  const [choice, setChoice] = useState<"ibm" | "sample">("ibm");
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("d");
    if (want === "sample" || want === "ibm") setChoice(want);
  }, []);
  const [sample, setSample] = useState<SampleDataset | null>(null);
  const [pub, setPub] = useState<PublicMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<AccountRow[] | null>(null);
  const [rowsError, setRowsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/datasets")
      .then(async (r) => {
        const body = await r.json();
        if (!alive) return;
        if (!r.ok) {
          setError(body?.error ?? "The dataset figures could not be read.");
        } else {
          setSample(body.sample);
          setPub(body.publicDataset);
          if (body.publicError) setError(body.publicError);
        }
      })
      .catch(() => alive && setError("The app could not reach its own dataset endpoint. Reload the page to try again."))
      .finally(() => alive && setLoading(false));
    fetch("/api/datasets/accounts?limit=40")
      .then(async (r) => {
        const body = await r.json();
        if (!alive) return;
        if (!r.ok) setRowsError(body?.error ?? "The account table could not be read.");
        else setRows(body.rows);
      })
      .catch(() => alive && setRowsError("The account table could not be read."));
    return () => {
      alive = false;
    };
  }, []);

  const ibm = pub;

  return (
    <ConsoleShell active="datasets" source="sample">
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto max-w-[1180px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-white">Datasets</h1>
              <p className="mt-1 text-[14px] text-[#9AA3B0]">
                Two labelled sets sit side by side. Pick one to see what it contains and how our scoring does on it.
              </p>
            </div>
            <Link href="/queue">
              <PrimaryButton>Back to the alert queue</PrimaryButton>
            </Link>
          </div>

          {/* selector */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              {
                id: "ibm" as const,
                title: "IBM AML HI-Small",
                tag: "Public benchmark",
                line: "5,078,345 real-shaped synthetic transfers from a published bank simulation, with laundering labels.",
                accent: "#5B9BF3",
              },
              {
                id: "sample" as const,
                title: "Sample network",
                tag: "This repo's generator",
                line: "The 14,318-account teaching set the GNN in this repo is trained on.",
                accent: "#8A929E",
              },
            ].map((c) => {
              const on = choice === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setChoice(c.id)}
                  className={`rounded-lg border p-4 text-left transition ${
                    on ? "border-[#3FBF7F] bg-[#0D1913]" : "border-[#1C2027] bg-[#0D0F13] hover:border-[#2A313B]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        on ? "border-[#3FBF7F] bg-[#3FBF7F]" : "border-[#3A424E]"
                      }`}
                    >
                      {on && <span className="h-1.5 w-1.5 rounded-full bg-[#07080A]" />}
                    </span>
                    <span className="text-[15px] font-semibold text-white">{c.title}</span>
                    <span
                      className="ml-auto rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em]"
                      style={{ borderColor: `${c.accent}44`, color: c.accent, background: `${c.accent}12` }}
                    >
                      {c.tag}
                    </span>
                  </div>
                  <p className="mt-2 text-[14px] leading-snug text-[#9AA3B0]">{c.line}</p>
                </button>
              );
            })}
          </div>

          {loading && <p className="mt-6 text-[14px] text-[#8A929E]">Counting the rows in both datasets…</p>}
          {error && !loading && (
            <p className="mt-6 rounded-lg border border-[#4A3F22] bg-[#1A160D] px-4 py-3 text-[14px] text-[#E9C46A]">
              {error}
            </p>
          )}

          {choice === "ibm" && ibm && (
            <div className="mt-6 space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile
                  label="Accounts"
                  value={num(ibm.recomputed.accounts)}
                  sub="Every distinct bank account that sent or received a transfer."
                />
                <Tile
                  label="Transfers"
                  value={num(ibm.recomputed.transactions)}
                  sub={`${ibm.recomputed.date_from} to ${ibm.recomputed.date_to}.`}
                />
                <Tile
                  label="Laundering transfers"
                  value={num(ibm.recomputed.laundering_transactions)}
                  sub={`${ibm.recomputed.laundering_rate_pct}% of all transfers are labelled laundering.`}
                  help="The dataset ships a label on each transfer. We count it, we never score with it."
                />
                <Tile
                  label="Laundering-linked accounts"
                  value={num(ibm.recomputed.accounts_touching_laundering)}
                  sub={`${ibm.recomputed.accounts_touching_laundering_pct}% of accounts, the base rate any detector has to beat.`}
                  help="An account counts if it appears on at least one transfer labelled laundering, as sender or receiver."
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
                <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                  <h2 className="text-[15px] font-semibold text-white">How our structural score did on this data</h2>
                  <p className="mt-1 text-[13px] text-[#8A929E]">
                    Ranked all {num(ibm.recomputed.accounts)} accounts with the score below, then checked the ranking
                    against the dataset&apos;s own laundering label.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">Precision in the top 100</p>
                      <p className="mt-1 font-mono text-[22px] text-white">{Math.round(ibm.evaluation.precision_at_100 * 100)}%</p>
                      <p className="mt-1 text-[13px] text-[#8A929E]">
                        {ibm.evaluation.lift_at_100}× the base rate of {ibm.evaluation.base_rate_pct}%.
                      </p>
                    </div>
                    <div className="rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">Recall at review or block</p>
                      <p className="mt-1 font-mono text-[22px] text-white">{Math.round(ibm.evaluation.recall_at_review_or_block * 100)}%</p>
                      <p className="mt-1 text-[13px] text-[#8A929E]">
                        of {num(ibm.recomputed.accounts_touching_laundering)} laundering-linked accounts were caught.
                      </p>
                    </div>
                    <div className="rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">Top 500 precision</p>
                      <p className="mt-1 font-mono text-[22px] text-white">{Math.round(ibm.evaluation.precision_at_500 * 100)}%</p>
                      <p className="mt-1 text-[13px] text-[#8A929E]">Top 1,000: {Math.round(ibm.evaluation.precision_at_1000 * 100)}%.</p>
                    </div>
                    <div className="rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">Known rings fully caught</p>
                      <p className="mt-1 font-mono text-[22px] text-white">
                        {ibm.evaluation.rings_fully_flagged}/{ibm.evaluation.rings_total}
                      </p>
                      <p className="mt-1 text-[13px] text-[#8A929E]">Every member at review or above.</p>
                    </div>
                  </div>
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] leading-relaxed text-[#8A929E]">
                    <span>A structural baseline, not a model result.</span>
                    <InlineDetail label="Formula and caveat">
                      The score is <span className="font-mono text-[12px] text-[#C6CCD6]">{ibm.score.formula}</span>.{" "}
                      {ibm.score.note}
                    </InlineDetail>
                  </p>
                </section>

                <section className="space-y-4">
                  <div className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                    <h2 className="text-[15px] font-semibold text-white">Where this data comes from</h2>
                    <div className="mt-3 space-y-3">
                      <Provenance label="Source file" value={ibm.dataset.source_url} href={ibm.dataset.source_url} />
                      <Provenance label="Licence" value={`${ibm.dataset.licence} (opens the licence text)`} href={ibm.dataset.licence_url} />
                      <Provenance label="Upstream" value={ibm.dataset.upstream} />
                      <Provenance label="Type" value={ibm.dataset.kind} />
                    </div>
                    <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px] leading-relaxed text-[#8A929E]">
                      <span>Counted from the raw file, not typed in by hand.</span>
                      <InlineDetail label="How">
                        The files are not committed to this repository. `ai-engine/prepare_public_dataset.py` reads them
                        and writes the tables this screen shows, so every number here is counted from the raw file.
                      </InlineDetail>
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                    <h2 className="flex items-center text-[15px] font-semibold text-white">
                      Laundering attempts in the file
                      <Help text="The dataset ships a list of every laundering attempt it injected, grouped by the pattern used. Each attempt is one ring of accounts." />
                    </h2>
                    <p className="mt-1 text-[13px] text-[#8A929E]">
                      {ibm.recomputed.laundering_attempts} attempts across {Object.keys(ibm.recomputed.attempt_typologies).length} patterns.
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {Object.entries(ibm.recomputed.attempt_typologies).map(([k, v]) => (
                        <Chip key={k}>
                          {k} · {v}
                        </Chip>
                      ))}
                    </div>
                    <p className="mt-3 text-[13px] leading-relaxed text-[#8A929E]">
                      Total moved, every currency added together:{" "}
                      <span className="font-mono text-[12px] text-[#C6CCD6]">
                        {Math.round(ibm.recomputed.total_amount / 1e9).toLocaleString("en-US")} billion units
                      </span>
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#8A929E]">
                      The file mixes {Object.keys(ibm.recomputed.currencies).length} currencies and does not convert them,
                      so that total is a sum of unlike units. Treat it as a size signal only.
                    </p>
                  </div>
                </section>
              </div>

              <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13]">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-white">Highest scoring accounts on this dataset</h2>
                    <p className="mt-0.5 text-[13px] text-[#8A929E]">
                      Real account ids from the public file. The last column is the dataset&apos;s own label, shown so you
                      can check our score, never fed into it.
                    </p>
                    <p className="mt-1 text-[13px] text-[#C9A85E]">
                      Most of the highest scorers here are legitimate high-volume accounts the score cannot tell apart
                      from mules, which is why only {Math.round(ibm.evaluation.precision_at_100 * 100)} of the top 100 are
                      labelled laundering. That gap is the honest result, not a rendering bug.
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-3">
                  <Link href="/queue?d=ibm" className="text-[13px] text-[#8FB7F5] underline decoration-[#2A3B57] underline-offset-2 hover:text-white">
                    Open these accounts as an alert queue →
                  </Link>
                </div>
                {rowsError ? (
                  <p className="border-t border-[#1C2027] px-4 py-4 text-[14px] text-[#C9A85E]">{rowsError}</p>
                ) : !rows ? (
                  <p className="border-t border-[#1C2027] px-4 py-4 text-[14px] text-[#8A929E]">Loading the account table…</p>
                ) : rows.length === 0 ? (
                  <EmptyState title="No accounts in the table" body="The prepared table is empty. Rebuild it with the script named above." />
                ) : (
                  <div className="overflow-x-auto border-t border-[#1C2027]">
                    <table className="w-full table-fixed border-collapse text-[14px]">
                      <thead>
                        <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-[#8A929E]">
                          <th className="w-[190px] px-4 py-2 font-semibold">Account</th>
                          <th className="w-[150px] px-2 py-2 font-semibold">Risk score</th>
                          <th className="w-[110px] px-2 py-2 font-semibold">What to do</th>
                          <th className="w-[110px] px-2 py-2 font-semibold">
                            Pass-through
                          </th>
                          <th className="w-[92px] px-2 py-2 font-semibold">Fan-out</th>
                          <th className="w-[80px] px-2 py-2 font-semibold">Ring</th>
                          <th className="w-[92px] px-2 py-2 font-semibold">Label</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.account} className="border-t border-[#14181E]">
                            <td className="truncate px-4 py-2 font-mono text-[13px] text-[#E7EAF0]">{r.account}</td>
                            <td className="px-2 py-2">
                              <RiskScore value={Number(r.score)} />
                            </td>
                            <td className="px-2 py-2">
                              <DecisionBadge decision={r.decision as "BLOCK" | "REVIEW" | "APPROVE"} />
                            </td>
                            <td className="px-2 py-2 font-mono text-[13px] text-[#C6CCD6]">
                              {(Number(r.pass_through) * 100).toFixed(0)}%
                            </td>
                            <td className="px-2 py-2 font-mono text-[13px] text-[#C6CCD6]">{r.fan_out}</td>
                            <td className="px-2 py-2 font-mono text-[13px] text-[#8A929E]">{r.ring || "—"}</td>
                            <td className="px-2 py-2 text-[13px]">
                              {r.ground_truth_laundering === "1" ? (
                                <span className="text-[#EE5A5F]">laundering</span>
                              ) : (
                                <span className="text-[#5A6270]">clean</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {choice === "sample" && sample && (
            <div className="mt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Tile label="Accounts" value={num(sample.metrics.accounts)} sub="Nodes in the generated graph." />
                <Tile label="Transfers" value={num(sample.metrics.transactions)} sub="Edges in the generated graph." />
                <Tile
                  label="Fraud accounts"
                  value={num(sample.metrics.labelledFraudAccounts)}
                  sub={`${sample.metrics.labelledFraudAccountPct}% of accounts carry the fraud label.`}
                />
                <Tile
                  label="Accounts in a ring"
                  value={num(sample.metrics.accountsInARing)}
                  sub="Accounts the generator placed inside a mule ring."
                />
              </div>
              <div className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                <h2 className="text-[15px] font-semibold text-white">Where this data comes from</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-[#E7EAF0]">{sample.provenance}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-[#8A929E]">{sample.note}</p>
                <p className="mt-2 text-[13px] text-[#8A929E]">
                  {sample.metrics.labelledFraudTransfers === 0
                    ? "The transfer file carries no per-transfer fraud label, only the account label, so precision and recall can only be stated at account level."
                    : `${sample.metrics.labelledFraudTransfers} of its transfers carry the fraud label (${sample.metrics.labelledFraudTransferPct}%).`}{" "}
                  The GNN is trained and evaluated on this set, so its reported scores belong here and nowhere else.
                </p>
              </div>
              <p className="text-[14px] text-[#9AA3B0]">
                Add the public set above when you want a comparison against data this repo did not generate.
              </p>
            </div>
          )}
        </div>
      </div>
    </ConsoleShell>
  );
}
