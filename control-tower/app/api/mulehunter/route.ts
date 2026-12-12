import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

function sharedDataDir(): string | null {
  const candidates = [
    process.env.SHARED_DATA,
    path.join(process.cwd(), "..", "shared-data"),
    "/app/shared-data",
    path.join(process.cwd(), "shared-data"),
  ].filter(Boolean) as string[];
  for (const c of candidates) {
    try {
      if (fs.statSync(c).isDirectory()) return c;
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

export async function GET() {
  const dir = sharedDataDir();
  if (!dir) {
    return NextResponse.json(
      { error: "The shared-data folder was not found next to the app, so the method figures cannot be read." },
      { status: 500 },
    );
  }
  try {
    const raw = fs.readFileSync(path.join(dir, "public", "ibm-hi-small", "method.json"), "utf8");
    const data = JSON.parse(raw);
    const lift = data.model.base_rate_pct > 0 ? data.model.precision_pct / data.model.base_rate_pct : null;
    return NextResponse.json({ ...data, lift: lift == null ? null : Number(lift.toFixed(2)) });
  } catch {
    return NextResponse.json(
      { error: "The method figures are missing. Run `python ai-engine/mulehunter_method.py` to rebuild them." },
      { status: 500 },
    );
  }
}
