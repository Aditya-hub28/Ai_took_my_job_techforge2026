"""
MuleTrace AI  ·  MuleHunter-style evaluation on the public dataset
==================================================================
RBIH publishes the shape of the MuleHunter.ai process but keeps the detailed
chapters behind a login, so nothing here copies internals. What is public and
what this script implements:

  public: "a supervised ML model designed for near-real-time identification of
  mule accounts ... learn patterns of mule account activity from data, achieving
  higher accuracy as compared to the traditional systems" — RBI Annual Report
  2024-25, para VI.54.

  public chapter titles on https://docs.rbihub.in/mule-hunter: label dates and
  offsets, a training window, a test split that mimics the future, class
  imbalance handling, threshold setting, a business rule engine with pre-scoring
  and post-scoring rules, and "value recall" in the glossary.

  not public: the indicator list, thresholds, feature names and model internals.

So this script does the part that is published and checkable on our side:
  1. build account features from the FIRST 10 DAYS only
  2. label accounts from transfers in the LAST 8 DAYS only (a future label)
  3. train a supervised model on that, score the future window
  4. compare against a fixed rule baseline
  5. report precision, recall and value recall at a fixed alert budget

Output: shared-data/public/ibm-hi-small/method.json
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


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--raw", default=os.environ.get("AML_RAW", "/downloads/aml-raw"))
    p.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "shared-data" / "public" / "ibm-hi-small"))
    p.add_argument("--split-day", type=int, default=7)
    p.add_argument("--future-end-day", type=int, default=10)
    p.add_argument("--alert-rate", type=float, default=0.01)
    return p.parse_args()


def load(raw: Path):
    idx: dict[str, int] = {}
    day_no: dict[str, int] = {}
    src, dst, amt, ts, lab, day = [], [], [], [], [], []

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
            d = day_no.get(row[0][0:10])
            if d is None:
                d = len(day_no)
                day_no[row[0][0:10]] = d
            src.append(nid(f"{row[1]}_{row[2]}"))
            dst.append(nid(f"{row[3]}_{row[4]}"))
            try:
                amt.append(float(row[5]))
            except ValueError:
                amt.append(0.0)
            try:
                ts.append(int(row[0][11:13]))
            except ValueError:
                ts.append(0)
            lab.append(1 if row[10].strip() == "1" else 0)
            day.append(d)
    return (
        np.asarray(src), np.asarray(dst), np.asarray(amt, dtype=np.float64),
        np.asarray(ts), np.asarray(lab), np.asarray(day), len(idx), day_no,
    )


def features(n_nodes: int, src, dst, amt, hour, lab, mask) -> tuple[np.ndarray, list[str]]:
    s, d, a, h = src[mask], dst[mask], amt[mask], hour[mask]
    in_n = np.bincount(d, minlength=n_nodes).astype(np.float64)
    out_n = np.bincount(s, minlength=n_nodes).astype(np.float64)
    in_sum = np.bincount(d, weights=a, minlength=n_nodes)
    out_sum = np.bincount(s, weights=a, minlength=n_nodes)
    out_max = np.zeros(n_nodes)
    np.maximum.at(out_max, s, a)
    night = np.bincount(s[h < 6], minlength=n_nodes).astype(np.float64)

    uniq = np.unique(s * n_nodes + d)
    u_src, u_dst = uniq // n_nodes, uniq % n_nodes
    distinct_out = np.bincount(u_src, minlength=n_nodes).astype(np.float64)
    distinct_in = np.bincount(u_dst, minlength=n_nodes).astype(np.float64)
    mutual = np.isin(u_dst * n_nodes + u_src, uniq)
    recip = np.zeros(n_nodes)
    recip[u_src[mutual]] = 1.0

    span = int(hour.max()) + 1
    keys, counts = np.unique(s * span + hour[mask], return_counts=True)
    busiest = np.zeros(n_nodes)
    np.maximum.at(busiest, keys // span, counts.astype(np.float64))

    eps = 1e-9
    pass_through = np.where(in_sum > eps, np.minimum(1.0, out_sum / np.maximum(in_sum, eps)), 0.0)
    burst = busiest / np.maximum(out_n, 1)
    night_share = night / np.maximum(out_n, 1)
    fan_out_norm = np.clip(np.log1p(distinct_out) / math.log(51), 0, 1)
    amt_skew = out_max / np.maximum(out_sum, 1)

    X = np.column_stack([
        np.log1p(in_n), np.log1p(out_n), np.log1p(in_sum), np.log1p(out_sum),
        pass_through, recip, fan_out_norm, burst, night_share, amt_skew,
        np.log1p(distinct_out), np.log1p(distinct_in),
    ])
    names = [
        "log inbound transfers", "log outbound transfers", "log money in", "log money out",
        "pass-through ratio", "two-way transfers with a counterparty", "fan-out breadth",
        "busiest-hour share", "night share", "largest transfer share of outflow",
        "log distinct payees", "log distinct payers",
    ]
    return X, names


def fit_logreg(X, y, l2=1.0, iters=400, lr=0.5):
    mu, sd = X.mean(0), X.std(0) + 1e-9
    Z = np.column_stack([np.ones(len(X)), (X - mu) / sd])
    w = np.zeros(Z.shape[1])
    pos = max(y.sum(), 1.0)
    cw = np.where(y > 0.5, len(y) / (2 * pos), len(y) / (2 * (len(y) - pos)))
    for _ in range(iters):
        p = 1.0 / (1.0 + np.exp(-np.clip(Z @ w, -30, 30)))
        g = Z.T @ (cw * (p - y)) / len(y) + l2 * np.concatenate([[0.0], w[1:]]) / len(y)
        w -= lr * g
    return w, mu, sd


def predict(w, mu, sd, X):
    Z = np.column_stack([np.ones(len(X)), (X - mu) / sd])
    return 1.0 / (1.0 + np.exp(-np.clip(Z @ w, -30, 30)))


def metrics_at(score, y, value, alert_rate):
    k = max(1, int(round(alert_rate * len(score))))
    order = np.argsort(-score)
    top = order[:k]
    caught = y[top].sum()
    return {
        "alert_rate_pct": round(100.0 * k / len(score), 3),
        "alerts": int(k),
        "precision_pct": round(100.0 * y[top].mean(), 3),
        "recall_pct": round(100.0 * caught / max(y.sum(), 1), 3),
        "value_recall_pct": round(100.0 * value[top].sum() / max(value.sum(), 1e-9), 3),
        "base_rate_pct": round(100.0 * y.mean(), 4),
    }


def main() -> None:
    args = parse_args()
    raw = Path(args.raw)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    src, dst, amt, hour, lab, day, n_nodes, day_no = load(raw)
    split = args.split_day
    end = args.future_end_day
    past = day < split
    future = (day >= split) & (day < end)

    X, names = features(n_nodes, src, dst, amt, hour, lab, past)

    # future labels: mule if the account appears on a labelled laundering
    # transfer in the future window; value is the laundered money it touched
    f_lab = lab[future]
    f_amt = amt[future] * f_lab
    y_value = np.bincount(src[future], weights=f_amt, minlength=n_nodes) + np.bincount(
        dst[future], weights=f_amt, minlength=n_nodes
    )
    y = (y_value > 0).astype(np.float64)

    # only accounts that actually transacted in the future window can be judged
    active = (np.bincount(src[future], minlength=n_nodes) + np.bincount(dst[future], minlength=n_nodes)) > 0
    idx_active = np.where(active)[0]
    Xa, ya, va = X[idx_active], y[idx_active], y_value[idx_active]

    w, mu, sd = fit_logreg(Xa, ya)
    p = predict(w, mu, sd, Xa)

    rule = ((Xa[:, 4] >= 0.9) & (Xa[:, 1] >= math.log1p(5))).astype(np.float64)

    days = sorted(day_no, key=lambda k: day_no[k])
    result = {
        "method": {
            "name": "MuleHunter-style supervised scoring, reimplemented",
            "split": {
                "feature_window": f"{days[0]} to {days[split - 1]}",
                "label_window": f"{days[split]} to {days[end - 1]}",
                "excluded_tail": f"{days[end]} to {days[-1]} (in this release the days after the main period are almost entirely labelled laundering, so they are not a fair test window)",
                "accounts_scored": int(len(idx_active)),
            },
            "features": names,
            "label": "account touched a transfer labelled laundering inside the future window",
            "model": "L2 logistic regression, class-weighted, fit in numpy",
            "rule_baseline": "pass-through at or above 0.90 and at least 5 outbound transfers",
            "alert_budget_pct": round(100 * args.alert_rate, 2),
        },
        "model": metrics_at(p, ya, va, args.alert_rate),
        "rule_baseline": metrics_at(rule, ya, va, args.alert_rate),
        "weights": [
            {"feature": n, "weight": round(float(w[i + 1]), 4)}
            for i, n in enumerate(names)
        ],
        "daily": [],
        "citations": [
            {
                "claim": "MuleHunter.ai is a supervised ML model for near-real-time mule account identification, learning patterns from data, with higher accuracy than traditional systems.",
                "source": "RBI Annual Report 2024-25, para VI.54",
                "url": "https://rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1436",
            },
            {
                "claim": "The model was piloted by RBIH with two large public sector banks.",
                "source": "RBI Statement on Developmental and Regulatory Policies, 6 December 2024, item 10 (Press Release 2024-2025/1648)",
                "url": "https://rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=59245",
            },
            {
                "claim": "Published process chapters cover label dates and offsets, a training window, a test split that mimics the future, class imbalance, threshold setting, pre- and post-scoring rules, and value recall. The detailed chapters are behind a login, so no internals are reproduced here.",
                "source": "RBIH MuleHunter.ai documentation index",
                "url": "https://docs.rbihub.in/mule-hunter",
            },
        ],
    }

    # per-day alert volume at the chosen budget, for the drift view
    pos = np.full(n_nodes, -1, dtype=np.int64)
    pos[idx_active] = np.arange(len(idx_active))
    for d in range(int(day.max()) + 1):
        m = day == d
        if not m.any():
            continue
        accounts = np.unique(np.concatenate([src[m], dst[m]]))
        known = pos[accounts]
        keep = known >= 0
        sc = p[known[keep]] if keep.any() else np.array([])
        result["daily"].append(
            {
                "date": [k for k, v in day_no.items() if v == d][0],
                "transfers": int(m.sum()),
                "laundering_transfers": int(lab[m].sum()),
                "accounts_active": int(len(accounts)),
                "mean_score": round(float(sc.mean()), 4) if len(sc) else None,
                "share_scored_above_045_pct": round(100.0 * float((sc >= 0.45).mean()), 3) if len(sc) else None,
            }
        )

    (out / "method.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps({"model": result["model"], "rule_baseline": result["rule_baseline"], "split": result["method"]["split"]}, indent=2))
    print("top weights:", sorted(result["weights"], key=lambda r: -abs(r["weight"]))[:5])


if __name__ == "__main__":
    main()
