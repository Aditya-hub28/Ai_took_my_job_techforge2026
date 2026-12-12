"use client";

import React, { useEffect, useState } from "react";

/* Small shared kit for the console screens. Everything here is sized for a
   1366x768 laptop: body copy at 14px, labels at 11px, and one obvious primary
   action per screen. */

export type Tone = "danger" | "warn" | "ok" | "info" | "neutral";

const TONE: Record<Tone, string> = {
  danger: "border-[#4A2226] bg-[#201114] text-[#F08B8E]",
  warn: "border-[#453516] bg-[#1B160C] text-[#E9B25B]",
  ok: "border-[#1D3A2C] bg-[#0D1913] text-[#6FD3A2]",
  info: "border-[#1B2A3D] bg-[#0E1723] text-[#7FB0F5]",
  neutral: "border-[#262B34] bg-[#141A21] text-[#9AA3B0]",
};

export function Chip({ tone = "neutral", children, className = "" }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${TONE[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function decisionTone(d: string): Tone {
  if (d === "BLOCK" || d === "CONFIRMED") return "danger";
  if (d === "REVIEW" || d === "ESCALATED") return "warn";
  if (d === "APPROVE" || d === "CLEARED") return "ok";
  return "neutral";
}

/* Colour is never the only signal: each state also carries a word and a glyph. */
const GLYPH: Record<string, string> = { BLOCK: "▲", REVIEW: "●", APPROVE: "✓" };
const WORD: Record<string, string> = { BLOCK: "Block", REVIEW: "Review", APPROVE: "Approve" };

export function DecisionBadge({ decision }: { decision: string }) {
  return (
    <Chip tone={decisionTone(decision)}>
      <span aria-hidden>{GLYPH[decision] ?? "•"}</span>
      {WORD[decision] ?? decision}
    </Chip>
  );
}

export function RiskScore({ value, label = "Risk" }: { value: number; label?: string }) {
  const word = value >= 0.75 ? "Block" : value >= 0.45 ? "Review" : "Approve";
  const color = value >= 0.75 ? "#EE5A5F" : value >= 0.45 ? "#E9A23B" : "#3FBF7F";
  return (
    <div className="flex items-center gap-2" title={`${label} ${value.toFixed(2)} of 1.00. 0.75 and above blocks, 0.45 to 0.75 goes to review.`}>
      <span className="h-[6px] w-14 overflow-hidden rounded-full bg-[#1B2028]">
        <span className="block h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
      </span>
      <span className="font-mono text-[14px] tabular-nums" style={{ color }}>
        {value.toFixed(2)}
      </span>
      <span className="text-[12px] text-[#8A929E]">{word}</span>
    </div>
  );
}

/** A "?" that explains a term in one line. Native title, so it works on hover and focus. */
export function Help({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
      className="ml-1 inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-[#2E3540] text-[10px] font-bold text-[#8A929E] align-middle"
    >
      ?
    </span>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  className = "",
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#E7EAF0] px-4 text-[14px] font-bold text-[#0A0C0F] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  onClick,
  className = "",
  title,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#2A313B] bg-[#12151A] px-3.5 text-[14px] font-semibold text-[#C3C9D2] transition-colors hover:border-[#3A4250] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[420px] px-6 py-14 text-center">
      <p className="text-[15px] font-semibold text-[#E7EAF0]">{title}</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[#8A929E]">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={onClose}>
      <div
        className="w-full max-w-[520px] rounded-xl border border-[#2A313B] bg-[#0F1216] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center">
          <h2 className="text-[16px] font-bold text-white">{title}</h2>
          <button onClick={onClose} className="ml-auto text-[13px] text-[#8A929E] hover:text-white">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const SHORTCUTS: [string, string][] = [
  ["j / ↓", "Next account"],
  ["k / ↑", "Previous account"],
  ["Enter", "Open the selected case"],
  ["m", "Money flow for the selected account"],
  ["/", "Jump to search"],
  ["?", "Show this list"],
];

export function ShortcutHelp({ inline = false }: { inline?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "?") setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        title="Keyboard shortcuts"
        className={
          inline
            ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#2A313B] bg-[#12151A] text-[15px] font-bold text-[#9AA3B0] hover:text-white"
            : "fixed bottom-4 right-4 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-[#2A313B] bg-[#12151A] text-[15px] font-bold text-[#9AA3B0] hover:text-white"
        }
      >
        ?
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Keyboard shortcuts">
        <div className="space-y-1.5">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b border-[#1C2027] py-1.5 last:border-0">
              <span className="rounded border border-[#2A313B] bg-[#151A21] px-2 py-0.5 font-mono text-[12px] text-[#C3C9D2]">{k}</span>
              <span className="text-[14px] text-[#9AA3B0]">{v}</span>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}

/** j/k/enter/m navigation shared by the queue and the case view. */
export function useListKeys(count: number, onMove: (i: number) => void, onEnter: () => void, onFlow?: () => void) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const n = Math.min(count - 1, index + 1);
        setIndex(n);
        onMove(n);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = Math.max(0, index - 1);
        setIndex(n);
        onMove(n);
      } else if (e.key === "Enter") {
        onEnter();
      } else if (e.key === "m" && onFlow) {
        onFlow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, index, onMove, onEnter, onFlow]);
  return { index, setIndex };
}
