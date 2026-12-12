"""
MuleTrace AI  ·  Public dataset preparation
===========================================
Turns the public IBM "Transactions for Anti-Money Laundering" HI-Small release
(CDLA-Sharing-1.0) into the compact tables the console reads, and recomputes
every metric from the raw files. Nothing here is copied from the sample
network's numbers.

Source
------
IBM Transactions for Anti-Money Laundering (HI-Small), synthetic, CDLA-Sharing-1.0.
Research paper: "Realistic Synthetic Financial Transactions for Anti-Money
Laundering Models" (NeurIPS 2023 Datasets & Benchmarks).
Files used here were fetched from the Hugging Face mirror:
  https://huggingface.co/datasets/OsamaMIT/IBM-AML-HI

Outputs (shared-data/public/ibm-hi-small/)
-----------------------------------------
  metrics.json     dataset facts, score definition, evaluation vs ground truth
  accounts.csv     top accounts by structural score, with their raw features
  rings.json       the laundering attempts recorded in the patterns file

The score computed here is a transparent structural score (pass-through,
reciprocity, fan-out, burst). It is NOT the GNN. The GNN in this repo is
trained on the sample network and is not applied to this dataset.

Usage
-----
  python prepare_public_dataset.py [--raw DIR] [--out DIR]
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
from pathlib import Path

import numpy as np

TRANS = "HI-Small_Trans.csv"
ACCOUNTS = "HI-Small_accounts.csv"
PATTERNS = "HI-Small_Patterns.txt"

BLOCK_AT = 0.75
REVIEW_AT = 0.45


def base_dir() -> Path:
    here = Path(__file__).resolve().parent
    if Path("/app/shared-data").exists():
        return Path("/app/shared-data")
    return here.parent / "shared-data"


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--raw", default=os.environ.get("AML_RAW", "/downloads/aml-raw"))
    p.add_argument("--out", default=str(base_dir() / "public" / "ibm-hi-small"))
    return p.parse_args()


def read_patterns(path: Path):
    """Each BEGIN..END block is one laundering attempt. Returns list of dicts."""
    attempts = []
    cur = None
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            line = line.strip()
            if line.startswith("BEGIN LAUNDERING ATTEMPT"):
                head = line.split("-", 1)[1] if "-" in line else line
                typ = head.split(":", 1)[0].strip()
                cur = {"typology": typ, "accounts": set(), "transactions": 0, "amount": 0.0}
            elif line.startswith("END LAUNDERING ATTEMPT"):
                if cur is not None:
                    attempts.append(cur)
                cur = None
            elif cur is not None and line and not line.startswith("Timestamp"):
                parts = line.split(",")
                if len(parts) >= 6:
                    cur["accounts"].add(f"{parts[1]}_{parts[2]}")
                    cur["accounts"].add(f"{parts[3]}_{parts[4]}")
                    cur["transactions"] += 1
                    try:
                        cur["amount"] += float(parts[5])
                    except ValueError:
                        pass
    return attempts


def main() -> None:
    args = parse_args()
    raw = Path(args.raw)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    idx: dict[str, int] = {}
    src_l: list[int] = []
    dst_l: list[int] = []
    amt_l: list[float] = []
    ts_l: list[int] = []
    lab_l: list[int] = []

    day_no: dict[str, int] = {}
    laundering_tx = 0
    total_amount = 0.0
    currency_amount: dict[str, float] = {}
    format_count: dict[str, int] = {}
    rows = 0

    def nid(a: str) -> int:
        v = idx.get(a)
        if v is None:
            v = len(idx)
            idx[a] = v
        return v

    with open(raw / TRANS, "r", encoding="utf-8", errors="replace", newline="") as fh:
        rd = csv.reader(fh)
        next(rd, None)
        for row in rd:
            if len(row) < 11:
                continue
            rows += 1
            ts = row[0]
            day = ts[0:10]
            d = day_no.get(day)
            if d is None:
                d = len(day_no)
                day_no[day] = d
            try:
                minute = int(ts[11:13]) * 60 + int(ts[14:16])
            except ValueError:
                minute = 0
            src_l.append(nid(f"{row[1]}_{row[2]}"))
            dst_l.append(nid(f"{row[3]}_{row[4]}"))
            try:
                amt = float(row[5])
            except ValueError:
                amt = 0.0
            amt_l.append(amt)
            ts_l.append(d * 1440 + minute)
            lab = 1 if row[10].strip() == "1" else 0
            lab_l.append(lab)
            laundering_tx += lab
            total_amount += amt
            currency_amount[row[6]] = currency_amount.get(row[6], 0.0) + amt
            format_count[row[9]] = format_count.get(row[9], 0) + 1

    n_nodes = len(idx)
    src = np.asarray(src_l, dtype=np.int64)
    dst = np.asarray(dst_l, dtype=np.int64)
    amt = np.asarray(amt_l, dtype=np.float64)
    ts = np.asarray(ts_l, dtype=np.int64)
    lab = np.asarray(lab_l, dtype=np.int64)
    del src_l, dst_l, amt_l, ts_l, lab_l

    # ── per-account aggregates ────────────────────────────────────────────────
    out_n = np.bincount(src, minlength=n_nodes)
    in_n = np.bincount(dst, minlength=n_nodes)
    out_sum = np.bincount(src, weights=amt, minlength=n_nodes)
    in_sum = np.bincount(dst, weights=amt, minlength=n_nodes)
    out_launder = np.bincount(src, weights=lab.astype(np.float64), minlength=n_nodes)
    in_launder = np.bincount(dst, weights=lab.astype(np.float64), minlength=n_nodes)
    first_ts = np.full(n_nodes, 10**9, dtype=np.int64)
    last_ts = np.full(n_nodes, -1, dtype=np.int64)
    np.minimum.at(first_ts, src, ts)
    np.minimum.at(first_ts, dst, ts)
    np.maximum.at(last_ts, src, ts)
    np.maximum.at(last_ts, dst, ts)

    # ── unique edges → distinct counterparties, reciprocity ───────────────────
    packed = src * n_nodes + dst
    uniq = np.unique(packed)
    u_src = uniq // n_nodes
    u_dst = uniq % n_nodes
    distinct_out = np.bincount(u_src, minlength=n_nodes)
    distinct_in = np.bincount(u_dst, minlength=n_nodes)
    rev = u_dst * n_nodes + u_src
    mutual_mask = np.isin(rev, uniq, assume_unique=False)
    mutual_src = u_src[mutual_mask]
    has_mutual = np.zeros(n_nodes, dtype=bool)
    has_mutual[mutual_src] = True
    del packed, rev, mutual_mask, mutual_src

    # ── burst: share of an account's outgoing transfers inside its busiest hour
    hour = (ts // 60) - int(ts.min() // 60)
    span = int(hour.max()) + 1
    keys, counts = np.unique(src * span + hour, return_counts=True)
    node_of = keys // span
    busiest = np.zeros(n_nodes, dtype=np.int64)
    np.maximum.at(busiest, node_of, counts)
    burst = np.where(out_n > 0, busiest / np.maximum(out_n, 1), 0.0).astype(np.float64)
    del keys, counts, node_of

    # ── structural score (labels are never an input) ──────────────────────────
    with np.errstate(divide="ignore", invalid="ignore"):
        pass_through = np.where(in_sum > 0, np.minimum(1.0, out_sum / np.maximum(in_sum, 1e-9)), 0.0)
    pass_through = np.where(out_n > 0, pass_through, 0.0)
    fan_out_ratio = distinct_out / np.maximum(distinct_out + distinct_in, 1)
    fan_norm = np.clip(np.log1p(distinct_out) / math.log(1 + 50), 0, 1)
    recip = has_mutual.astype(np.float64)
    score = 0.40 * pass_through + 0.22 * recip + 0.26 * fan_norm + 0.12 * burst
    score = np.clip(score, 0.0, 1.0)

    # ── ground truth: account touched at least one labelled laundering transfer
    truth = (out_launder + in_launder) > 0
    truth_n = int(truth.sum())

    order = np.argsort(-score)
    top100 = order[:100]
    top500 = order[:500]
    top1000 = order[:1000]
    prec100 = float(truth[top100].mean())
    prec500 = float(truth[top500].mean())
    prec1000 = float(truth[top1000].mean())
    base_rate = float(truth.mean())
    flagged = score >= REVIEW_AT
    recall_at_flag = float(truth[flagged].sum() / max(truth_n, 1))

    # ── rings from the patterns file ──────────────────────────────────────────
    attempts = read_patterns(raw / PATTERNS)
    typology_count: dict[str, int] = {}
    ring_members = 0
    ring_ids: dict[str, str] = {}
    rings = []
    for i, a in enumerate(sorted(attempts, key=lambda x: -x["amount"]), start=1):
        rid = f"R-{i:03d}"
        for acc in a["accounts"]:
            ring_ids.setdefault(acc, rid)
        ring_members += len(a["accounts"])
        typology_count[a["typology"]] = typology_count.get(a["typology"], 0) + 1
        rings.append(
            {
                "ring": rid,
                "typology": a["typology"],
                "accounts": len(a["accounts"]),
                "transfers": a["transactions"],
                "amount": round(a["amount"], 2),
            }
        )

    # how many known rings have every member at REVIEW or above by our score
    idx_of = {a: i for a, i in idx.items()}
    full_rings = 0
    for a in attempts:
        nodes = [idx_of[x] for x in a["accounts"] if x in idx_of]
        if nodes and bool((score[nodes] >= REVIEW_AT).all()):
            full_rings += 1

    # ── write the tables ──────────────────────────────────────────────────────
    account_names = list(idx.keys())
    keep = set(order[:5000].tolist()) | {idx_of[a] for a in ring_ids if a in idx_of}
    rows_out = []
    for i in sorted(keep, key=lambda k: -score[k]):
        rows_out.append(
            {
                "account": account_names[i],
                "in_transfers": int(in_n[i]),
                "out_transfers": int(out_n[i]),
                "in_amount": round(float(in_sum[i]), 2),
                "out_amount": round(float(out_sum[i]), 2),
                "pass_through": round(float(pass_through[i]), 4),
                "reciprocity": round(float(recip[i]), 3),
                "fan_out": int(distinct_out[i]),
                "distinct_payers": int(distinct_in[i]),
                "burst_share": round(float(burst[i]), 4),
                "score": round(float(score[i]), 4),
                "decision": "BLOCK" if score[i] >= BLOCK_AT else "REVIEW" if score[i] >= REVIEW_AT else "APPROVE",
                "ring": ring_ids.get(account_names[i], ""),
                "ground_truth_laundering": int(truth[i]),
            }
        )
    with open(out / "accounts.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows_out[0].keys()))
        w.writeheader()
        w.writerows(rows_out)

    dates = sorted(day_no.keys())
    metrics = {
        "dataset": {
            "name": "IBM AML HI-Small",
            "short": "ibm-hi-small",
            "kind": "public, synthetic, labelled",
            "licence": "CDLA-Sharing-1.0",
            "licence_url": "https://cdla.dev/sharing-1-0/",
            "source_url": "https://huggingface.co/datasets/OsamaMIT/IBM-AML-HI",
            "upstream": "IBM Transactions for Anti-Money Laundering, NeurIPS 2023 Datasets and Benchmarks",
            "files": [TRANS, ACCOUNTS, PATTERNS],
            "raw_bytes": (raw / TRANS).stat().st_size,
        },
        "recomputed": {
            "transactions": int(rows),
            "accounts": int(n_nodes),
            "laundering_transactions": int(laundering_tx),
            "laundering_rate_pct": round(100.0 * laundering_tx / max(rows, 1), 4),
            "accounts_touching_laundering": truth_n,
            "accounts_touching_laundering_pct": round(100.0 * base_rate, 4),
            "total_amount": round(total_amount, 2),
            "date_from": dates[0] if dates else None,
            "date_to": dates[-1] if dates else None,
            "payment_formats": dict(sorted(format_count.items(), key=lambda kv: -kv[1])),
            "currencies": {k: round(v, 2) for k, v in sorted(currency_amount.items(), key=lambda kv: -kv[1])},
            "laundering_attempts": len(attempts),
            "attempt_typologies": dict(sorted(typology_count.items(), key=lambda kv: -kv[1])),
            "ring_member_slots": ring_members,
        },
        "score": {
            "kind": "structural, deterministic, no labels used as input",
            "formula": "0.40*pass_through + 0.22*reciprocity + 0.26*fan_out_norm + 0.12*busiest_hour_share",
            "block_at": BLOCK_AT,
            "review_at": REVIEW_AT,
            "note": "This is not the GNN. The GNN in this repo is trained on the sample network and is not applied here.",
        },
        "evaluation": {
            "truth": "account appears in at least one transfer labelled Is Laundering = 1",
            "base_rate_pct": round(100.0 * base_rate, 4),
            "precision_at_100": round(prec100, 4),
            "precision_at_500": round(prec500, 4),
            "precision_at_1000": round(prec1000, 4),
            "lift_at_100": round(prec100 / max(base_rate, 1e-9), 1),
            "recall_at_review_or_block": round(recall_at_flag, 4),
            "rings_fully_flagged": full_rings,
            "rings_total": len(attempts),
        },
        "generated_by": "ai-engine/prepare_public_dataset.py",
    }
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    (out / "rings.json").write_text(json.dumps(rings, indent=2), encoding="utf-8")

    print(json.dumps({k: metrics[k] for k in ("recomputed", "evaluation")}, indent=2)[:4000])
    print(f"wrote {len(rows_out)} accounts, {len(rings)} rings to {out}")


if __name__ == "__main__":
    main()
