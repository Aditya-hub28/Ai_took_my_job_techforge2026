# Walking through the console

**In a hurry? Open `/start` in the app.** It is four steps, about ten minutes, and
it ends with you closing a case. This file is the longer version.

Written for the morning after the overnight rebuild. Every route below was
opened in a headless browser at 1366x768 and looked at, not just compiled.

## Running it

```bash
cd control-tower
npm install
npm run build
npm start            # http://localhost:3000
```

The app builds and serves with no database and no Python services running. When
a service is missing the screen says so in a sentence instead of showing a zero.

## The routes, in the order to show them

| Route | What it shows | What is real |
| --- | --- | --- |
| `/queue` | Alert queue: ranked accounts, one row per case, with a primary action per row | Sample network, deterministic hashes. The badge says SAMPLE DATA. |
| `/queue?d=ibm` | The same queue built from the public IBM AML HI-Small dataset | Real numbers from the dataset's own files |
| `/case/<id>` | Case file: score, evidence list, indicator checklist, decision buttons | Sample network |
| `/case/<id>?d=ibm` | Case file for a public-dataset account, including the dataset's own label | Real numbers |
| `/flow?account=<id>` | Two-dimensional money flow around one account | Sample network |
| `/datasets` | Dataset selector: sample network or public dataset, with licence, source and measured metrics for each | Both are described from their own files |
| `/mulehunter` | What RBI publishes about MuleHunter.AI, what we reimplemented, the measured result, and what we added | Method numbers are ours, computed on the public dataset |
| `/dashboard` | Model workspace: GNN, EIF, identity, fusion, rings, clusters, blockchain, metrics, simulator | Sample where a service is not running |
| `/stats` | Dataset statistics | Sample where marked |
| `/network` | Live graph view, with a plain fallback when WebGL is unavailable | Sample |
| `/demo` | Payment demo; the status badge is a real backend check, not a hardcoded "Live" | Backend check is real |
| `/login` | Login form for the three roles | Demo only: the seed credentials are printed on the page, so this build has no real access control |

## Two numbers worth knowing before you are asked

1. Structural score on the public dataset: precision@100 of 15% against a 1.23%
   base rate (12.2x), and 69% recall at the review-or-block threshold.
2. MuleHunter-style supervised scoring: 1.688% precision against a 0.5904% base
   rate (2.86x) at a 1% alert budget, versus 1.411% for the pass-through rule
   baseline. Both are small numbers. Say them as they are.

The 11-18 September tail of this release is almost entirely labelled laundering,
so it is excluded from every test window. Without that exclusion every detector
looks perfect, which would be a lie.

## What is still not done

- No live database or Python service in this environment, so every GNN-backed
  figure on the default dataset is sample data and labelled as such.
- `/transaction` and `/admin` redirect (to the dashboard and the login page).
- The pitch deck PDF in `public/` still lists the older repository URL.
- Login is not enforced: the demo credentials are printed on the login page.
