"use client";

import React, { useState } from "react";

/**
 * The one-line answer to "what is this screen for", with the longer
 * explanation folded away. A first-time viewer should get the screen from the
 * line; someone who wants the reasoning opens the disclosure.
 */
export function ScreenIntro({
  line,
  more,
  moreLabel = "Why this screen",
}: {
  line: React.ReactNode;
  more?: React.ReactNode;
  moreLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="text-[14px] leading-snug text-[#9AA3B0]">{line}</p>
        {more && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="shrink-0 rounded border border-[#262B34] px-1.5 py-0.5 text-[11px] font-semibold text-[#8FB7F5] transition-colors hover:border-[#3A4453] hover:text-white"
          >
            {open ? "Hide" : moreLabel}
          </button>
        )}
      </div>
      {open && more && (
        <div className="mt-2 max-w-[80ch] rounded-lg border border-[#1C2027] bg-[#0D0F13] px-3 py-2 text-[13px] leading-relaxed text-[#9AA3B0]">
          {more}
        </div>
      )}
    </div>
  );
}

/**
 * The honesty panel. It is never collapsed and never reworded: it says which
 * numbers on this build are measured and which are sample.
 */
export function WhatIsReal({ items }: { items: { label: string; body: React.ReactNode }[] }) {
  return (
    <div className="rounded-lg border border-[#4A3F22] bg-[#161307] px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E9C46A]">What is real on these screens</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((it) => (
          <li key={it.label} className="text-[13px] leading-relaxed text-[#C9C3AE]">
            <span className="font-semibold text-[#E9C46A]">{it.label}: </span>
            {it.body}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The same idea for a panel: keep the number, fold the paragraph that explains
 * where it came from. The button is small and stays next to the heading so the
 * detail is one click away rather than in the reading path.
 */
export function InlineDetail({ label = "Detail", children }: { label?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="rounded border border-[#262B34] px-1.5 py-0.5 align-middle text-[11px] font-semibold text-[#8FB7F5] transition-colors hover:border-[#3A4453] hover:text-white"
      >
        {open ? "Hide" : label}
      </button>
      {open && (
        <span className="mt-2 block max-w-[80ch] rounded-lg border border-[#1C2027] bg-[#0A0C0F] px-3 py-2 text-[13px] font-normal leading-relaxed text-[#9AA3B0]">
          {children}
        </span>
      )}
    </span>
  );
}
