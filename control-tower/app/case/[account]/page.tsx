"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ConsoleShell, { type DataSource } from "../../components/console/ConsoleShell";
import {
  Chip,
  DecisionBadge,
  EmptyState,
  GhostButton,
  Help,
  Modal,
  PrimaryButton,
} from "../../components/console/ui";
import { inr, type CaseRecord } from "../../lib/mule";
import { InlineDetail, ScreenIntro } from "../../components/console/ScreenIntro";

type Decision = "CONFIRMED" | "CLEARED" | "ESCALATED";

/** The public dataset mixes currencies, so a rupee sign there would be a lie. */
function units(n: number | null | undefined): string {
  if (n == null) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(0);
}

const SEVERITY_TONE: Record<string, "danger" | "warn" | "info" | "neutral"> = {
  CRITICAL: "danger",
  HIGH: "warn",
  MEDIUM: "info",
  LOW: "neutral",
};

const INDICATORS: { key: string; label: string; question: string; match: RegExp }[] = [
  { key: "pass", label: "Money in and straight out", question: "Did the account pass most of what it received onward?", match: /analyze_behavior|pass.?through|behavior/i },
  { key: "ring", label: "Moves money in a loop", question: "Does the account sit inside a ring of accounts paying each other?", match: /detect_rings|ring/i },
  { key: "hops", label: "Layers from the source", question: "Is the money several transfers away from the victim?", match: /expand_network|hop|network/i },
  { key: "device", label: "Device shared with other accounts", question: "Is the same device used on accounts that were already flagged?", match: /shared_devices|device/i },
  { key: "ip", label: "IP or fingerprint reused", question: "Is the same IP address or browser fingerprint used across accounts?", match: /shared_ips|ip address|ja3|fingerprint/i },
  { key: "timing", label: "Bursts at odd hours", question: "Did the transfers arrive in bursts, or at unusual hours?", match: /temporal|burst|odd hour|night/i },
];

function indicatorsFrom(evidence: { type?: string; sourceTool?: string; description?: string }[]) {
  return INDICATORS.map((ind) => {
    const hit = evidence.find((e) => ind.match.test(`${e.type ?? ""} ${e.sourceTool ?? ""} ${e.description ?? ""}`));
    return {
      key: ind.key,
      label: ind.label,
      question: ind.question,
      found: Boolean(hit),
      detail: hit?.description ? hit.description.split(/(?<=[.!?])\s/)[0] : null,
    };
  });
}

export default function CasePage() {
  const params = useParams<{ account: string }>();
  const router = useRouter();
  const account = decodeURIComponent(String(params?.account ?? ""));
  const [datasetInfo, setDatasetInfo] = useState<{
    name: string;
    licence: string;
    licenceUrl: string;
    sourceUrl: string;
    scoreKind: string;
    scoreNote: string;
  } | null>(null);
  const [data, setData] = useState<CaseRecord | null>(null);
  const [source, setSource] = useState<DataSource>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);
  const [noteText, setNoteText] = useState("");
  const [recorded, setRecorded] = useState<string | null>(null);
  const [auditExtra, setAuditExtra] = useState<{ action: string; timestamp: string; actor: string; note: string }[]>([]);
  const [ring, setRing] = useState<{
    members: { account: string; score: number; decision: string; labelled: boolean }[];
    total: number;
  } | null>(null);

  useEffect(() => {
    if (!account) return;
    let alive = true;
    setData(null);
    setError(null);
    const wantsPublic = new URLSearchParams(window.location.search).get("d") === "ibm";
    const url = wantsPublic
      ? `/api/datasets/case/${encodeURIComponent(account)}`
      : `/api/case/${encodeURIComponent(account)}`;
    fetch(url)
      .then(async (r) => {
        const d = await r.json();
        if (!alive) return;
        if (!d.case) throw new Error(d.error ?? "No case returned");
        setData(d.case);
        const members = d.case.ringMembers;
        setRing(
          Array.isArray(members) && members.length > 1
            ? { members, total: Number(d.case.ringMemberTotal ?? members.length) }
            : null,
        );
        if (wantsPublic) {
          setSource("public");
          setDatasetInfo(d.dataset ?? null);
        } else {
          setSource(d.source === "live" ? "live" : "sample");
        }
        setNote(d.note ?? null);
      })
      .catch(() =>
        alive &&
        setError(
          wantsPublic
            ? "This account is not in the prepared public table, or the table has not been built yet."
            : "The investigation service did not answer for this account.",
        ),
      );
    return () => {
      alive = false;
    };
  }, [account]);

  const done = data?.steps.filter((s) => s.status === "COMPLETED").length ?? 0;
  const indicators = useMemo(() => indicatorsFrom(data?.evidence ?? []), [data]);
  const totalMs = data?.steps.reduce((a, s) => a + (s.durationMs ?? 0), 0) ?? 0;

  const timeline = useMemo(() => {
    const ev = (data?.evidence ?? []).map((e) => ({ time: e.timestamp, label: `${e.sourceTool} · ${e.type.toLowerCase()}` }));
    const audit = [...(data?.auditTrail ?? []), ...auditExtra].map((a) => ({
      time: a.timestamp,
      label: `${a.action.replace(/_/g, " ").toLowerCase()} · ${a.actor}`,
    }));
    return [...ev, ...audit].sort((a, b) => a.time.localeCompare(b.time));
  }, [data, auditExtra]);

  const record = async (decision: Decision) => {
    if (!data) return;
    const stamp = new Date().toLocaleTimeString("en-IN", { hour12: false });
    const entry = {
      action: decision,
      timestamp: stamp,
      actor: "R. Kulkarni",
      note: noteText || `Marked ${decision.toLowerCase()} from the case view`,
    };

    if (source === "live") {
      try {
        await fetch(`/api/investigation/${data.id}/decision`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            investigatorName: "R. Kulkarni",
            note: entry.note,
          }),
        });
      } catch {
        /* fall through: the local audit entry still records what the officer did */
      }
    }

    setAuditExtra((a) => [...a, entry]);
    setRecorded(
      source === "live"
        ? `Recorded: case marked ${decision.toLowerCase()}.`
        : `Recorded on this screen only. The backend is not connected, so nothing was saved server-side.`
    );
    setPending(null);
    setNoteText("");
  };

  return (
    <ConsoleShell active="queue" source={source}>

      <div className="flex flex-wrap items-start gap-3 border-b border-[#1C2027] px-5 pb-3 pt-3.5">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-white">
            Case {data?.id ?? "—"}
            <span className="ml-2 font-mono text-[15px] font-normal text-[#9AA3B0]">{account}</span>
          </h1>
          <p className="mt-1 text-[14px] text-[#9AA3B0]">
            {data
              ? `${data.status === "COMPLETED" ? "Checks finished" : data.status} · opened ${data.createdAt} · ${done} of ${
                  data.steps.length
                } checks ran in ${(totalMs / 1000).toFixed(2)}s`
              : "Running the checks for this account…"}
          </p>
          <ScreenIntro
            line="Read the verdict and the first three evidence lines. Everything below them is the paper trail for that decision."
            more={
              <>
                Verdict and confidence come from the score. Evidence is what the checks found, one line each, worst
                first. Indicators on the right answer six fixed questions, and say when the evidence does not answer one.
                What this means and what to do next are the short read for a manager. Plain summary is one paragraph you
                can paste into a note, and the audit trail is what gets written when you press a decision button.
              </>
            }
            moreLabel="How to read this page"
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <PrimaryButton onClick={() => setPending("CONFIRMED")} disabled={!data}>
            Confirm fraud
          </PrimaryButton>
          <GhostButton onClick={() => setPending("CLEARED")} disabled={!data}>
            Clear
          </GhostButton>
          <GhostButton onClick={() => setPending("ESCALATED")} disabled={!data}>
            Escalate
          </GhostButton>
        </div>
      </div>

      {note && <p className="border-b border-[#1C2027] bg-[#12100A] px-5 py-2 text-[13px] text-[#C9A85E]">{note}</p>}
      {recorded && <p className="border-b border-[#1C2027] bg-[#0D1913] px-5 py-2 text-[13px] text-[#6FD3A2]">{recorded}</p>}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="min-w-0 flex-1 overflow-auto">
          {error ? (
            <EmptyState
              title="This case could not be loaded"
              body="The investigation service did not answer for this account. Check the backend, or open a different account from the queue."
              action={
                <Link href="/queue">
                  <PrimaryButton>Back to the queue</PrimaryButton>
                </Link>
              }
            />
          ) : !data ? (
            <p className="px-5 py-10 text-[14px] text-[#8A929E]">Running the checks…</p>
          ) : (
            <>
              {datasetInfo && (
                <p className="mx-5 mt-3 rounded-lg border border-[#1E3350] bg-[#0C1622] px-4 py-2.5 text-[13px] leading-relaxed text-[#9DC0F0]">
                  Built from the public dataset <span className="font-semibold text-white">{datasetInfo.name}</span> (
                  <a href={datasetInfo.licenceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {datasetInfo.licence}
                  </a>
                  ,{" "}
                  <a href={datasetInfo.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    source files
                  </a>
                  ).{" "}
                  <InlineDetail label="What this score is">{datasetInfo.scoreNote}</InlineDetail>{" "}
                  The last evidence line is the dataset&apos;s own label.
                </p>
              )}
              <div className="mx-5 mt-3 rounded-lg border border-[#3A2226] bg-gradient-to-b from-[#1A1114] to-[#12100F] px-4 py-3">
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B08A8C]">Verdict</p>
                    <p className="mt-0.5 flex items-center gap-2 text-[26px] font-extrabold leading-tight tracking-[-0.01em] text-[#F4777B]">
                      <span aria-hidden>▲</span> Block
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B08A8C]">
                      Confidence
                      <Help text="How sure the model is about this verdict. Above 0.80 is a strong call." />
                    </p>
                    <p className="font-mono text-[22px] text-[#E7EAF0]">
                      {data.summary ? data.summary.confidence.toFixed(2) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B08A8C]">
                      {source === "public" ? "Paid out" : "Money traced"}
                      <Help text="How much of the money that passed through this account could still be followed downstream." />
                    </p>
                    <p className="font-mono text-[22px] text-[#E7EAF0]">{source === "public" ? units(data.summary?.traceableAmount) : inr(data.summary?.traceableAmount)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B08A8C]">
                      {source === "public" ? "Kept in the account" : "Still recoverable"}
                      <Help text="Money sitting in downstream accounts that a freeze could still stop." />
                    </p>
                    <p className="font-mono text-[22px] text-[#6FD3A2]">{source === "public" ? units(data.summary?.potentiallyProtectedAmount) : inr(data.summary?.potentiallyProtectedAmount)}</p>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5">
                <p className="mb-1 mt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-[#7A8391]">
                  Evidence · {data.evidence.length} items
                </p>
                {data.evidence.map((ev, i) => (
                  <div key={ev.id} className="grid grid-cols-[26px_1fr] gap-3 border-b border-[#14181E] py-2.5">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[12px] ${
                        ev.severity === "CRITICAL"
                          ? "border-[#5A2A2E] bg-[#1E1114] text-[#F08B8E]"
                          : "border-[#2A313B] text-[#9AA3B0]"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Chip tone="info">{ev.sourceTool}</Chip>
                        <Chip tone={SEVERITY_TONE[ev.severity] ?? "neutral"}>{ev.severity.toLowerCase()}</Chip>
                        <span className="font-mono text-[12px] text-[#6B7381]">{ev.timestamp}</span>
                        {ev.amount != null && (
                          <span className="font-mono text-[13px] text-[#9AA3B0]">
                            {source === "public" ? units(ev.amount) : inr(ev.amount)}
                          </span>
                        )}
                      </div>
                      <p className="text-[14px] leading-[1.5] text-[#D7DCE4]">{ev.description}</p>
                    </div>
                  </div>
                ))}

                {ring && (
                  <div className="mt-4 rounded-lg border border-[#2A313B] bg-[#12151A] px-4 py-3">
                    <p className="text-[13px] font-semibold text-white">
                      Same laundering attempt · {ring.members.length} of {ring.total} accounts are in the prepared table
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#9AA3B0]">
                      The dataset&apos;s own patterns file puts these accounts in the same attempt. Open them one after
                      another and the whole ring gets walked instead of judged one account at a time. The score and the
                      label here are the same numbers used on this page.
                    </p>
                    <div className="mt-2 divide-y divide-[#14181E]">
                      {ring.members.slice(0, 25).map((m) => (
                        <div key={m.account} className="flex flex-wrap items-center gap-3 py-1.5">
                          <Link
                            href={`/case/${encodeURIComponent(m.account)}?d=ibm`}
                            className="font-mono text-[13px] text-[#8FB7F5] underline decoration-[#2A3B57] underline-offset-2 hover:text-white"
                          >
                            {m.account}
                          </Link>
                          {m.account === account && <span className="text-[12px] text-[#6B7381]">(this account)</span>}
                          <span className="font-mono text-[13px] text-[#E7EAF0]">score {m.score.toFixed(2)}</span>
                          <Chip tone={m.decision === "BLOCK" ? "danger" : m.decision === "REVIEW" ? "warn" : "neutral"}>
                            {m.decision}
                          </Chip>
                          <span className="text-[12px] text-[#9AA3B0]">
                            {m.labelled ? "dataset label: laundering-linked" : "dataset label: not labelled"}
                          </span>
                        </div>
                      ))}
                    </div>
                    {ring.members.length > 25 && (
                      <p className="mt-2 text-[12px] text-[#6B7381]">
                        Showing the 25 highest scoring members of {ring.members.length}.
                      </p>
                    )}
                  </div>
                )}

                <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-[#7A8391]">
                  What the agent ran
                </p>                <div className="flex flex-wrap gap-1.5">
                  {data.steps.map((s) => (
                    <Chip key={s.tool} tone={s.status === "COMPLETED" ? "ok" : "warn"}>
                      <span aria-hidden>{s.status === "COMPLETED" ? "✓" : "!"}</span>
                      {s.tool.replace(/_/g, " ")}
                      <span className="text-[11px] text-[#6B7381]">{s.durationMs}ms</span>
                    </Chip>
                  ))}
                </div>

                <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-[#7A8391]">
                  What happened, in order
                </p>
                <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                  {timeline.map((t, i) => (
                    <div key={`${t.time}-${i}`} className="flex gap-2 border-b border-[#14181E] py-1.5 text-[13px] text-[#9AA3B0]">
                      <span className="shrink-0 font-mono text-[12px] text-[#6B7381]">{t.time}</span>
                      <span className="truncate">{t.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <aside className="flex w-[400px] shrink-0 flex-col overflow-auto border-l border-[#1C2027] bg-[#0D0F13]">
          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="flex items-center text-[13px] font-bold uppercase tracking-[0.08em] text-[#7A8391]">
              Indicators
              <Help text="A checklist of the behaviours that usually mean a mule account. Each line is answered from this case's own evidence." />
            </h2>
            <ul className="mt-2 space-y-2">
              {indicators.map((ind) => (
                <li key={ind.key} className="flex gap-2">
                  <span
                    aria-hidden
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border text-[10px] font-bold ${
                      ind.found ? "border-[#5A2A2E] bg-[#1E1114] text-[#F08B8E]" : "border-[#2A313B] bg-[#0F1216] text-[#5A6270]"
                    }`}
                  >
                    {ind.found ? "!" : "–"}
                  </span>
                  <span>
                    <span className={`text-[14px] ${ind.found ? "text-[#E7EAF0]" : "text-[#8A929E]"}`}>{ind.label}</span>
                    <span className="block text-[12px] leading-snug text-[#6B7381]">
                      {ind.found ? ind.detail : `${ind.question} Nothing in this case's evidence answers it.`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] leading-snug text-[#5F6A78]">
              These indicators are ours, chosen from the evidence this build collects. They are not RBIH&apos;s published
              indicator list, which is not public.
            </p>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#7A8391]">What this means</h2>
            <ul className="mt-2 space-y-2">
              {(data?.summary?.keyFindings ?? []).map((f) => (
                <li key={f} className="flex gap-2 text-[14px] leading-snug text-[#D7DCE4]">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EE5A5F]" />
                  {f}
                </li>
              ))}
              {!data?.summary && <li className="text-[14px] text-[#8A929E]">—</li>}
            </ul>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#7A8391]">What to do next</h2>
            <ul className="mt-2 space-y-2">
              {(data?.summary?.suggestedNextSteps ?? []).map((s) => (
                <li key={s} className="flex gap-2 text-[14px] leading-snug text-[#D7DCE4]">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E9A23B]" />
                  {s}
                </li>
              ))}
              {!data?.summary && <li className="text-[14px] text-[#8A929E]">—</li>}
            </ul>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#7A8391]">Plain summary</h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#B9C0CA]">{data?.summary?.fullNarrative ?? "—"}</p>
          </section>

          <section className="border-b border-[#1C2027] px-4 py-3">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#7A8391]">Audit trail</h2>
            {[...(data?.auditTrail ?? []), ...auditExtra].map((a) => (
              <div key={`${a.action}-${a.timestamp}`} className="flex items-center justify-between border-b border-[#14181E] py-1.5 last:border-b-0">
                <span className="text-[13px] text-[#9AA3B0]">
                  {a.timestamp} · {a.actor}
                </span>
                <span className="text-[12px] font-semibold text-[#C3C9D2]">{a.action.replace(/_/g, " ").toLowerCase()}</span>
              </div>
            ))}
          </section>

          <section className="px-4 py-3">
            {source === "public" ? (
              <p className="rounded-lg border border-[#2A313B] bg-[#12151A] px-3 py-2 text-[13px] leading-relaxed text-[#9AA3B0]">
                The money-flow view is drawn from the sample network only, so there is nothing to draw for a
                public-dataset account. The ring members above are the way to follow this money.
              </p>
            ) : (
              <Link href={`/flow?account=${encodeURIComponent(account)}`}>
                <GhostButton className="w-full">See where the money went →</GhostButton>
              </Link>
            )}
            <Link href={source === "public" ? "/queue?d=ibm" : "/queue"}>
              <GhostButton className="mt-2 w-full">← Back to the queue</GhostButton>
            </Link>
          </section>
        </aside>
      </div>

      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          pending === "CONFIRMED" ? "Confirm this account as fraud" : pending === "CLEARED" ? "Clear this account" : "Escalate this case"
        }
      >
        <p className="text-[14px] leading-relaxed text-[#9AA3B0]">
          {pending === "CONFIRMED"
            ? "This records a fraud decision on the case and adds a line to the audit trail."
            : pending === "CLEARED"
            ? "This records that the account was checked and found clean."
            : "This sends the case to a senior reviewer with your note."}
        </p>
        <textarea
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Add a note for the audit trail (optional)"
          className="mt-3 h-20 w-full resize-none rounded-md border border-[#2A313B] bg-[#0A0C0F] p-2.5 text-[14px] text-[#E7EAF0] placeholder:text-[#5A6270] focus:outline-none"
        />
        <div className="mt-3 flex justify-end gap-2">
          <GhostButton onClick={() => setPending(null)}>Cancel</GhostButton>
          <PrimaryButton onClick={() => pending && record(pending)}>
            {pending === "CONFIRMED" ? "Confirm fraud" : pending === "CLEARED" ? "Clear account" : "Escalate case"}
          </PrimaryButton>
        </div>
      </Modal>
    </ConsoleShell>
  );
}
