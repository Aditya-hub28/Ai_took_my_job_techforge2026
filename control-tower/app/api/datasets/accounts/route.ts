import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

type Row = Record<string, string>;

let cache: { rows: Row[]; at: number } | null = null;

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

function loadAccounts(): Row[] {
  if (cache && Date.now() - cache.at < 60_000) return cache.rows;
  const dir = sharedDataDir();
  if (!dir) throw new Error("shared-data folder not found");
  const file = path.join(dir, "public", "ibm-hi-small", "accounts.csv");
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split("\n").filter(Boolean);
  const head = lines[0].split(",");
  const rows: Row[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(",");
    const row: Row = {};
    head.forEach((h, j) => (row[h] = cells[j] ?? ""));
    rows.push(row);
  }
  cache = { rows, at: Date.now() };
  return rows;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 40) || 40, 200);
  try {
    const rows = loadAccounts().slice(0, limit);
    return NextResponse.json({ count: rows.length, rows });
  } catch {
    return NextResponse.json(
      { error: "The public dataset account table is missing. Run `python ai-engine/prepare_public_dataset.py` to rebuild it." },
      { status: 500 },
    );
  }
}
