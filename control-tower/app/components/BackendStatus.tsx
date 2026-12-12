"use client";

import { useEffect, useState } from "react";

type State = "checking" | "live" | "offline";

/**
 * The demo page used to print "Live System" whatever the truth was.
 * This asks the app's own queue endpoint which source it is reading and says
 * so, in the same words the rest of the console uses.
 */
export default function BackendStatus() {
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    let alive = true;
    fetch("/api/queue")
      .then(async (r) => {
        const d = await r.json();
        if (!alive) return;
        setState(r.ok && d?.source === "live" ? "live" : "offline");
      })
      .catch(() => alive && setState("offline"));
    return () => {
      alive = false;
    };
  }, []);

  const dot =
    state === "live" ? "bg-[#3FBF7F]" : state === "checking" ? "bg-[#8A929E]" : "bg-[#E9A23B]";
  const text =
    state === "live" ? "text-[#6FD3A2]" : state === "checking" ? "text-[#8A929E]" : "text-[#E9C46A]";
  const label =
    state === "live" ? "Live system" : state === "checking" ? "Checking the backend" : "Backend not connected";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5">
          {state === "live" && (
            <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-[#3FBF7F] opacity-60" />
          )}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dot}`} />
        </span>
        <span className={`font-mono text-[12px] uppercase tracking-widest ${text}`}>{label}</span>
      </div>
      {state === "offline" && (
        <p className="max-w-lg text-[13px] leading-relaxed text-[#8A929E]">
          The scoring service is not answering, so a payment submitted now will fail rather than return a made-up
          verdict. The rest of the console stays readable and says which figures are samples.
        </p>
      )}
    </div>
  );
}
