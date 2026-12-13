"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import ConsoleShell from "../components/console/ConsoleShell";
import { InlineDetail, ScreenIntro } from "../components/console/ScreenIntro";
import { Chip, Help, PrimaryButton } from "../components/console/ui";

type Metric = {
  alert_rate_pct: number;
  alerts: number;
  precision_pct: number;
  recall_pct: number;
  value_recall_pct: number;
  base_rate_pct: number;
};

type Method = {
  method: {
    name: string;
    split: { feature_window: string; label_window: string; excluded_tail: string; accounts_scored: number };
    features: string[];
    label: string;
    model: string;
    rule_baseline: string;
    alert_budget_pct: number;
  };
  model: Metric;
  rule_baseline: Metric;
  weights: { feature: string; weight: number }[];
  daily: {
    date: string;
    transfers: number;
    laundering_transfers: number;
    accounts_active: number;
    mean_score: number | null;
    share_scored_above_045_pct: number | null;
  }[];
  citations: { claim: string; source: string; url: string }[];
  lift: number | null;
  error?: string;
};

const num = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("en-US"));

function MetricRow({ label, m, highlight }: { label: string; m: Metric; highlight?: boolean }) {
  return (
    <tr className={highlight ? "border-t border-[#1C2027] bg-[#0D1913]" : "border-t border-[#14181E]"}>
      <td className="px-3 py-2 text-[14px] text-[#E7EAF0]">{label}</td>
      <td className="px-2 py-2 font-mono text-[14px] text-white">{m.precision_pct}%</td>
      <td className="px-2 py-2 font-mono text-[14px] text-[#C6CCD6]">{m.recall_pct}%</td>
      <td className="px-2 py-2 font-mono text-[14px] text-[#C6CCD6]">{m.value_recall_pct}%</td>
      <td className="px-2 py-2 font-mono text-[13px] text-[#8A929E]">{num(m.alerts)}</td>
    </tr>
  );
}

export default function MuleHunterPage() {
  const [d, setD] = useState<Method | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/mulehunter")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) setError(body?.error ?? "The method figures could not be read.");
        else setD(body);
      })
      .catch(() => setError("The app could not reach its own method endpoint. Reload the page to try again."));
  }, []);

  const maxW = d ? Math.max(...d.weights.map((w) => Math.abs(w.weight)), 0.001) : 1;

  return (
    <ConsoleShell active="mulehunter" source="sample">
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto max-w-[1180px]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-white">MuleHunter method</h1>
              <ScreenIntro
                line="What RBI publishes about its mule-account model, and what we built from that public description."
                more="RBI publishes the shape of the model but not its internals. The first panel is what is on the record, with the citation for each line. The second is our reimplementation and how it did on the public dataset, next to a simple rule baseline so the numbers have something to sit against."
                moreLabel="What this screen does"
              />
            </div>
            <Link href="/datasets">
              <PrimaryButton>See the dataset behind these numbers</PrimaryButton>
            </Link>
          </div>

          {error && (
            <p className="mt-5 rounded-lg border border-[#4A3F22] bg-[#1A160D] px-4 py-3 text-[14px] text-[#E9C46A]">{error}</p>
          )}
          {!d && !error && <p className="mt-5 text-[14px] text-[#8A929E]">Loading the method figures…</p>}

          {d && (
            <div className="mt-5 space-y-5">
              <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                <h2 className="text-[15px] font-semibold text-white">What is on the record</h2>
                <div className="mt-3 grid gap-3 lg:grid-cols-3">
                  {d.citations.map((c) => (
                    <div key={c.url} className="rounded border border-[#1C2027] bg-[#0A0C0F] p-3">
                      <p className="text-[13px] leading-relaxed text-[#C6CCD6]">{c.claim}</p>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 block break-words text-[13px] text-[#8FB7F5] underline decoration-[#2A3B57] underline-offset-2 hover:text-white"
                      >
                        {c.source}
                      </a>
                    </div>
                  ))}
                </div>
                <p className="mt-3 rounded border border-[#3A2B1A] bg-[#16100A] px-3 py-2 text-[13px] leading-relaxed text-[#E9C46A]">
                  The detailed chapters on docs.rbihub.in are login-gated: the indicator list, the thresholds and the
                  model internals are not published. Nothing on this screen copies or guesses them.
                </p>
              </section>

              <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                <h2 className="text-[15px] font-semibold text-white">Our reimplementation, scored the way they describe it</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] leading-relaxed text-[#8A929E]">
                  <span>
                    Trained on earlier days, tested on later days: {num(d.method.split.accounts_scored)} accounts scored.
                  </span>
                  <InlineDetail label="How the split works">
                    Features come from {d.method.split.feature_window} only. Labels come from transfers on{" "}
                    {d.method.split.label_window} only, so the test always looks at a later period than the history it
                    was given.
                  </InlineDetail>
                </p>
                <p className="mt-1 max-w-[900px] text-[13px] leading-relaxed text-[#8A929E]">
                  Excluded from the test window: {d.method.split.excluded_tail}.
                </p>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: "Precision at the alert budget",
                      value: `${d.model.precision_pct}%`,
                      sub: `${d.lift ?? "—"}× the ${d.model.base_rate_pct}% base rate.`,
                    },
                    { label: "Recall at that budget", value: `${d.model.recall_pct}%`, sub: "of labelled mule accounts caught." },
                    {
                      label: "Value recall",
                      value: `${d.model.value_recall_pct}%`,
                      sub: "of the laundered money caught, not just the account count.",
                      help: "Value recall weighs a caught account by the laundered money that moved through it, so catching big mules counts more than catching small ones.",
                    },
                    {
                      label: "Alert budget",
                      value: `${d.method.alert_budget_pct}%`,
                      sub: `${num(d.model.alerts)} accounts out of ${num(d.method.split.accounts_scored)}.`,
                    },
                  ].map((t) => (
                    <div key={t.label} className="rounded border border-[#1C2027] bg-[#0A0C0F] px-3 py-2.5">
                      <p className="flex items-center text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">
                        {t.label}
                        {t.help && <Help text={t.help} />}
                      </p>
                      <p className="mt-1 font-mono text-[22px] text-white">{t.value}</p>
                      <p className="mt-1 text-[13px] leading-snug text-[#8A929E]">{t.sub}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-[14px]">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-[#8A929E]">
                        <th className="w-[280px] px-3 py-2 font-semibold">What caught them</th>
                        <th className="px-2 py-2 font-semibold">Precision</th>
                        <th className="px-2 py-2 font-semibold">Recall</th>
                        <th className="px-2 py-2 font-semibold">
                          Value recall
                        </th>
                        <th className="px-2 py-2 font-semibold">Alerts</th>
                      </tr>
                    </thead>
                    <tbody>
                      <MetricRow label={d.method.model} m={d.model} highlight />
                      <MetricRow label={d.method.rule_baseline} m={d.rule_baseline} />
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-[#8A929E]">
                  The model beats the fixed rule on precision and recall; the rule edges it on value recall. Both are low
                  in absolute terms because seven days of history is thin, and this is public synthetic data rather than
                  a bank's own book.
                </p>
              </section>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                  <h2 className="flex items-center text-[15px] font-semibold text-white">
                    What the model leans on
                    <Help text="Each bar is a learned weight. Longer to the right means more of that feature pushes an account towards mule; longer to the left means it pushes towards clean." />
                  </h2>
                  <div className="mt-3 space-y-2">
                    {d.weights.map((w) => {
                      const pct = (Math.abs(w.weight) / maxW) * 100;
                      const pos = w.weight >= 0;
                      return (
                        <div key={w.feature} className="flex items-center gap-2">
                          <span className="w-[210px] shrink-0 truncate text-[13px] text-[#C6CCD6]">{w.feature}</span>
                          <span className="relative h-[8px] flex-1 rounded bg-[#14181E]">
                            <span
                              className="absolute top-0 h-full rounded"
                              style={{
                                width: `${pct / 2}%`,
                                left: pos ? "50%" : `${50 - pct / 2}%`,
                                background: pos ? "#EE5A5F" : "#5B9BF3",
                              }}
                            />
                            <span className="absolute left-1/2 top-[-2px] h-[12px] w-px bg-[#2A313B]" />
                          </span>
                          <span className="w-[52px] text-right font-mono text-[12px] text-[#8A929E]">
                            {w.weight.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-[#8A929E]">
                    Red pushes towards mule, blue pushes towards clean. Read it as direction, not proof: these weights
                    were fit on ten days of one synthetic bank world.
                  </p>
                </section>

                <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                  <h2 className="flex items-center text-[15px] font-semibold text-white">
                    Day by day
                    <Help text="A detector that looks fine on average can still drift: the share of accounts scoring above 0.45 moving sharply from one day to the next is the earliest warning." />
                  </h2>
                  <div className="mt-3 max-h-[300px] overflow-auto">
                    <table className="w-full table-fixed border-collapse text-[13px]">
                      <thead className="sticky top-0 bg-[#0D0F13]">
                        <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-[#8A929E]">
                          <th className="w-[92px] px-2 py-2 font-semibold">Day</th>
                          <th className="px-2 py-2 font-semibold">Transfers</th>
                          <th className="px-2 py-2 font-semibold">Laundering</th>
                          <th className="px-2 py-2 font-semibold">Mean score</th>
                          <th className="px-2 py-2 font-semibold">Above 0.45</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.daily.map((r) => (
                          <tr key={r.date} className="border-t border-[#14181E]">
                            <td className="px-2 py-1.5 font-mono text-[12px] text-[#E7EAF0]">{r.date.slice(5)}</td>
                            <td className="px-2 py-1.5 font-mono text-[12px] text-[#C6CCD6]">{num(r.transfers)}</td>
                            <td className="px-2 py-1.5 font-mono text-[12px] text-[#EE5A5F]">{num(r.laundering_transfers)}</td>
                            <td className="px-2 py-1.5 font-mono text-[12px] text-[#C6CCD6]">{r.mean_score ?? "—"}</td>
                            <td className="px-2 py-1.5 font-mono text-[12px] text-[#C6CCD6]">
                              {r.share_scored_above_045_pct == null ? "—" : `${r.share_scored_above_045_pct}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#8A929E]">
                    The last days in the file are almost entirely labelled laundering, which is why they are outside the
                    test window rather than in it.
                  </p>
                </section>
              </div>


              <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                <h2 className="flex items-center text-[15px] font-semibold text-white">
                  The rules around the score
                  <Help text="A model on its own is not a control. These are the fixed rules that run before and after it, read from this repository's own code." />
                </h2>
                <p className="mt-1 max-w-[900px] text-[13px] leading-relaxed text-[#8A929E]">
                  These are this repository&apos;s rules, taken from the code paths named in each row. RBIH&apos;s own rule
                  list is not public, so none of it is borrowed from there.
                </p>
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {[
                    {
                      group: "Before the score",
                      items: [
                        {
                          name: "Numeric account ids only",
                          what: "A transfer is rejected with a named error if either account id is not a numeric node id.",
                          when: "On every submitted transfer, before anything is saved.",
                          reads: "The transfer request.",
                          src: "backend/.../TransactionService.java",
                        },
                        {
                          name: "Request validation first",
                          what: "Validation runs to completion before the transfer is persisted, so a bad request never reaches the model.",
                          when: "First step of the pipeline.",
                          reads: "Amount, currency and account fields.",
                          src: "backend/.../TransactionValidationService",
                        },
                        {
                          name: "Identity collected before scoring",
                          what: "Device, JA3 fingerprint and IP are recorded and scored on their own signal before the model sees the transfer.",
                          when: "Right after the transfer is persisted.",
                          reads: "Request headers and the device id.",
                          src: "backend/.../IdentityCollectorService",
                        },
                        {
                          name: "Features from the account's own history",
                          what: "Velocity, burst and graph neighbourhood features are computed from that account's past activity, not from the single transfer.",
                          when: "Before the model runs, in parallel.",
                          reads: "Transaction history and graph neighbours.",
                          src: "backend/.../BehaviorFeatureService, GraphFeatureService",
                        },
                      ],
                    },
                    {
                      group: "After the score",
                      items: [
                        {
                          name: "Decision policy",
                          what: "0.75 and above blocks, 0.45 to 0.75 goes to review, below 0.45 approves.",
                          when: "On the fused score.",
                          reads: "GNN, EIF, behaviour, velocity, burst and JA3 components.",
                          src: "backend/.../RiskPipelineService.java",
                        },
                        {
                          name: "Suspicion flag",
                          what: "A transfer at 0.45 or above is marked suspected fraud, so review work is queued even when it is not blocked.",
                          when: "When the decision is written.",
                          reads: "The final fused score.",
                          src: "backend/.../TransactionService.java",
                        },
                        {
                          name: "Severity for the queue",
                          what: "0.75 and above is HIGH severity, anything below is MEDIUM, so the queue sorts without reading the score.",
                          when: "When events are written for the stats and queue views.",
                          reads: "The final fused score.",
                          src: "backend/.../StatsService.java",
                        },
                        {
                          name: "Everything is written down",
                          what: "The decision, the score and every component score are stored, which is what the case file and the audit trail read back.",
                          when: "At the end of every scored transfer.",
                          reads: "The whole pipeline result.",
                          src: "backend/.../TransactionService.java",
                        },
                      ],
                    },
                  ].map((g) => (
                    <div key={g.group} className="rounded border border-[#1C2027] bg-[#0A0C0F] p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A929E]">{g.group}</p>
                      <ul className="mt-2 space-y-2.5">
                        {g.items.map((r) => (
                          <li key={r.name}>
                            <p className="text-[14px] font-semibold text-white">{r.name}</p>
                            <p className="mt-0.5 text-[13px] leading-relaxed text-[#C6CCD6]">{r.what}</p>
                            <p className="mt-0.5 text-[12px] leading-snug text-[#8A929E]">
                              When: {r.when} Reads: {r.reads}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#5F6A78]">{r.src}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-lg border border-[#1C2027] bg-[#0D0F13] p-4">
                <h2 className="text-[15px] font-semibold text-white">What we add beyond it</h2>
                <p className="mt-1 text-[13px] text-[#8A929E]">
                  Three things this console does that the published description of MuleHunter.ai does not claim, all
                  built on data already in the app.
                </p>
                <div className="mt-3 grid gap-3 lg:grid-cols-3">
                  {[
                    {
                      t: "Rings, not just accounts",
                      b: "The queue links accounts that move money in a loop, names the ring and its typology, so one case can cover a whole network instead of one account at a time.",
                      href: "/queue",
                      cta: "Open the queue",
                    },
                    {
                      t: "How much is still recoverable",
                      b: "The money-flow screen splits what has already been cashed out from what is still sitting downstream, and prices each freeze option in money kept.",
                      href: "/flow",
                      cta: "Open money flow",
                    },
                    {
                      t: "Evidence written down",
                      b: "Every case records the checks that ran, what each found and the decision, so an analyst can defend a freeze later without rebuilding the reasoning.",
                      href: "/case/10004_visa_debit",
                      cta: "Open a case file",
                    },
                  ].map((x) => (
                    <div key={x.t} className="rounded border border-[#1C2027] bg-[#0A0C0F] p-3">
                      <p className="text-[14px] font-semibold text-white">{x.t}</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#8A929E]">{x.b}</p>
                      <Link href={x.href} className="mt-2 inline-block text-[13px] text-[#8FB7F5] underline decoration-[#2A3B57] underline-offset-2 hover:text-white">
                        {x.cta}
                      </Link>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Chip>features: {d.method.features.length} families</Chip>
                  <Chip>label: {d.method.label}</Chip>
                  <Chip>model: logistic regression, class-weighted</Chip>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </ConsoleShell>
  );
}
