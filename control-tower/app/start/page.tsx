import Link from "next/link";
import ConsoleShell from "../components/console/ConsoleShell";
import { PrimaryButton } from "../components/console/ui";
import { WhatIsReal } from "../components/console/ScreenIntro";

const STEPS = [
  {
    n: 1,
    title: "Read the queue",
    line: "Every account our score rates risky, worst first, with the reason on each row. This is the public IBM dataset, so the numbers are measured, not sample.",
    href: "/queue?d=ibm",
    action: "Open the queue",
  },
  {
    n: 2,
    title: "Open one case",
    line: "Pick a single account and read why it was flagged: the evidence, its severity, and the 14 accounts in the same laundering attempt. Confirm fraud at the top writes the decision into the audit trail.",
    href: "/case/0121_8000E1590?d=ibm",
    action: "Open a case",
  },
  {
    n: 3,
    title: "Follow the money",
    line: "See where the money went and which freeze keeps the most of it from being cashed out. The three options are priced in money kept.",
    href: "/flow?account=10004_visa_debit",
    action: "Open the money flow",
  },
  {
    n: 4,
    title: "Check the numbers yourself",
    line: "Both datasets side by side with licence and source, and how the score actually does on each. This is where the honest precision numbers live.",
    href: "/datasets",
    action: "Open the datasets",
  },
];

export default function StartPage() {
  return (
    <ConsoleShell active="start" source="public">
      <div className="min-h-0 flex-1 overflow-auto px-6 py-6">
        <div className="mx-auto max-w-[980px]">
          <h1 className="text-[26px] font-semibold tracking-tight text-white">Start here</h1>
          <p className="mt-1 text-[14px] leading-snug text-[#9AA3B0]">
            Four steps, about ten minutes, nobody explaining. Each step opens the real screen.
          </p>

          <ol className="mt-5 space-y-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-lg border border-[#1C2027] bg-[#0D0F13] px-4 py-3">
                <div className="flex flex-wrap items-start gap-4">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#2A313B] font-mono text-[13px] text-[#9AA3B0]">
                    {s.n}
                  </span>
                  <div className="min-w-[240px] flex-1">
                    <p className="text-[15px] font-semibold text-white">{s.title}</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-[#9AA3B0]">{s.line}</p>
                  </div>
                  <Link href={s.href} className="shrink-0">
                    <PrimaryButton>{s.action} →</PrimaryButton>
                  </Link>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6">
            <WhatIsReal
              items={[
                {
                  label: "Sample network",
                  body: "The teaching network this repo's model is trained on. Its screens carry a SAMPLE DATA badge, because no database or scoring service is running in this build.",
                },
                {
                  label: "Public dataset",
                  body: (
                    <>
                      IBM AML HI-Small, CDLA-Sharing-1.0. Every number on those screens is recomputed from the
                      dataset&apos;s own files; licence and source are on{" "}
                      <Link href="/datasets" className="underline underline-offset-2 hover:text-white">
                        Datasets
                      </Link>
                      .
                    </>
                  ),
                },
                {
                  label: "Unreachable services",
                  body: "When a service does not answer, the screen says so in a sentence and the bar reads unreachable. It never shows a zero as if it were a measurement.",
                },
                {
                  label: "MuleHunter method",
                  body: (
                    <>
                      Indicator lists and thresholds are ours, not RBI&apos;s. RBIH&apos;s detailed chapters are behind a
                      login, so nothing there is copied or guessed. The measured numbers and the rule baseline are on{" "}
                      <Link href="/mulehunter" className="underline underline-offset-2 hover:text-white">
                        MuleHunter method
                      </Link>
                      .
                    </>
                  ),
                },
                {
                  label: "The model is not perfect",
                  body: "Precision at the 1% alert budget is 1.688% against a 0.5904% base rate. Small on purpose, and shown next to the rule baseline rather than hidden.",
                },
              ]}
            />
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-[#7A8391]">
            Longer reading: <span className="font-mono text-[12px] text-[#9AA3B0]">docs/DEMO.md</span> walks every route
            and says what is real on each. The repository README tells the story in order.
          </p>
        </div>
      </div>
    </ConsoleShell>
  );
}
