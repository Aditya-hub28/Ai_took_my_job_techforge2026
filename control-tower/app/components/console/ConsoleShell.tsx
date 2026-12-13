"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShortcutHelp } from "./ui";
import {
  ListOrdered,
  Share2,
  GitBranch,
  Cpu,
  ScrollText,
  PlayCircle,
  Search,
  Database,
  Radar,
  Compass,
} from "lucide-react";

export type ConsoleNav = "start" | "queue" | "network" | "flow" | "models" | "audit" | "demo" | "datasets" | "mulehunter";
export type DataSource = "live" | "sample" | "public" | "unknown";

const NAV: { id: ConsoleNav; label: string; href: string; icon: React.ElementType }[] = [
  { id: "start", label: "Start here", href: "/start", icon: Compass },
  { id: "queue", label: "Queue", href: "/queue", icon: ListOrdered },
  { id: "network", label: "Network", href: "/network", icon: Share2 },
  { id: "flow", label: "Money flow", href: "/flow", icon: GitBranch },
  { id: "datasets", label: "Datasets", href: "/datasets", icon: Database },
  { id: "mulehunter", label: "MuleHunter method", href: "/mulehunter", icon: Radar },
  { id: "models", label: "Models", href: "/dashboard?tab=gnn", icon: Cpu },
  { id: "audit", label: "Audit log", href: "/dashboard?tab=blockchain", icon: ScrollText },
  { id: "demo", label: "Payment demo", href: "/demo", icon: PlayCircle },
];

export function SourceBadge({ source }: { source: DataSource }) {
  if (source === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#1D3A2C] bg-[#0D1913] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#6FD3A2]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#3FBF7F]" />
        Live
      </span>
    );
  }
  if (source === "sample") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#4A3F22] bg-[#1A160D] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#E9C46A]">
        Sample data
      </span>
    );
  }
  if (source === "public") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-[#1E3350] bg-[#0C1622] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#8FB7F5]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#5B9BF3]" />
        Public dataset
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[#262B34] bg-[#111419] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#8A929E]">
      Checking source
    </span>
  );
}

export default function ConsoleShell({
  active,
  source = "unknown",
  children,
}: {
  active: ConsoleNav;
  source?: DataSource;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#07080A] text-[#E7EAF0]">
      {/* top bar */}
      <header className="flex h-[52px] shrink-0 items-center gap-4 border-b border-[#1C2027] bg-[#0D0F13] px-4">
        <Link href="/" className="flex w-[196px] items-center gap-2.5">
          <span className="relative h-[22px] w-[22px] rounded-[5px] border border-[#2E3540] bg-gradient-to-br from-[#151A21] to-[#0C0E12]">
            <span className="absolute left-[5px] top-[5px] h-[9px] w-[9px] rounded-[2px] bg-[#3FBF7F]" />
          </span>
          <span>
            <span className="block text-[12px] font-bold tracking-[0.02em] text-white">MULETRACE</span>
            <span className="block text-[8.5px] font-semibold uppercase tracking-[0.16em] text-[#666E7C]">
              Fraud intelligence
            </span>
          </span>
        </Link>

        <div className="flex h-[30px] max-w-[460px] flex-1 items-center gap-2 rounded-[7px] border border-[#1C2027] bg-[#0A0C0F] px-2.5">
          <Search className="h-3.5 w-3.5 text-[#5A6270]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q.trim()) router.push(`/case/${encodeURIComponent(q.trim())}`);
            }}
            placeholder="Search account id and press Enter to open a case"
            className="w-full bg-transparent text-[11.5px] text-[#E7EAF0] placeholder:text-[#5A6270] focus:outline-none"
          />
          <span className="rounded border border-[#262B34] px-1.5 py-0.5 font-mono text-[9.5px] text-[#5A6270]">⏎</span>
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          <Link href="/datasets" title="Which dataset this screen is reading, and where it comes from">
            <SourceBadge source={source} />
          </Link>
          <ShortcutHelp inline />
          <span className="rounded-full border border-[#262B34] bg-[#1B2029] px-2.5 py-1 text-[10px] font-semibold text-[#9AA3B0]">
            Analyst console
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* rail */}
        <nav className="flex w-[196px] shrink-0 flex-col gap-0.5 border-r border-[#1C2027] bg-[#0D0F13] px-2.5 py-3.5">
          <p className="px-2 pb-1.5 pt-2 text-[8.5px] font-bold uppercase tracking-[0.18em] text-[#4C5361]">
            Workspace
          </p>
          {NAV.map(({ id, label, href, icon: Icon }) => (
            <Link
              key={id}
              href={href}
              className={`flex items-center gap-2.5 rounded-md border px-2 py-2 text-[11.5px] font-medium transition-colors ${
                active === id
                  ? "border-[#242A33] bg-[#171B22] text-white"
                  : "border-transparent text-[#9AA3B0] hover:bg-[#12151A] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Link>
          ))}

          <div className="mt-auto border-t border-[#1C2027] pt-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#262B34] bg-[#1B2029] text-[9px] font-bold text-[#9AA3B0]">
                RK
              </span>
              <span>
                <span className="block text-[10.5px] font-semibold text-[#E7EAF0]">R. Kulkarni</span>
                <span className="block text-[9px] text-[#666E7C]">Fraud analyst · L2</span>
              </span>
            </div>
          </div>
        </nav>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
