# RM Copilot

A portfolio MVP for a fictional private bank, **Iris Bank**: an AI copilot that tells a
relationship manager (RM) who to call today, why, and what to say. Built by Mpho Habai
on Azure as a learning project. All data is synthetic.

## How to work with me

- I'm strong on Azure, SQL and Python; newer to front end. When you change front-end
  code, explain what you did and why in plain language, briefly.
- Small steps. Stop and show me before large or multi-file changes.
- **Never run `git commit`, `git push` or merge.** I review and commit myself.
- **Never read, print or edit `.env`, `.env.local` or `serving/.env`.** They hold secrets.
  Use the matching `.env.example` to see which settings exist.
- Don't run Azure CLI commands that create, change or delete resources without asking.
  I run the `serving/sql/` files against the database myself.

## Repo map

| Folder | What it is |
| --- | --- |
| `generator/` | Python synthetic bank generator (seed 42) and validator |
| `adf/`, `infra/` | Azure Data Factory pipeline JSON and PowerShell infra scripts |
| `databricks/` | Notebooks: Bronze, Silver, Gold (Delta tables) |
| `serving/` | Azure SQL schema and views (`serving/sql/`), Gold loader, brief smoke test (`brief_smoke_test.py`, prompt v7) |
| `web/` | **The app (Phase 7).** Next.js front end and API routes |
| `exports/`, `runs/`, `generator/out/` | Generated data, git-ignored. Never commit. |

## Data pipeline (for context)

Generator CSVs → Data Factory → ADLS Gen2 lake → Databricks Bronze → Silver → Gold
(`client_360`, `client_signals`, `anomaly_transactions`) → Azure SQL database `rmcopilot`
(schemas `stg`, `serve`, `app`) → the app reads the `app` views.

Signals (one per demo story): possible fraud (night-time anomalies), forex growth,
idle cash, salary increase, upgrade candidate. Each client also has card balance and
card utilisation. Rules were scored against a sealed answer key: four stories 100%
precision and recall, forex growth about 99%. The answer key (`generator/out/ground_truth`)
must never be read by the app.

The last Gold → SQL load finished 2026-11-26 16:37 SAST and was run by hand.

## The app's contract: the `app` views

The screens read only these views (`serving/sql/03_views.sql` and `05_app_contract.sql`).
Each has a matching type in `web/src/mock/data.ts`, column for column, in camelCase.

| View | Used for |
| --- | --- |
| `app.v_run_info` | As-of date and last load time |
| `app.v_rm_list` | Team screen, RM switcher |
| `app.v_rm_summary` | Dashboard numbers per RM (risk, opportunity, quiet, 90-day spend) |
| `app.v_rm_top_spenders` | Dashboard chart (app keeps `spend_rank <= 8`) |
| `app.v_client_list` | One line per client: Clients and Categories tables |
| `app.v_today_calls` | Flagged clients with `call_rank` |
| `app.v_client_detail` | One client's full row |
| `app.v_client_anomaly_summary`, `app.v_client_anomalies` | Flagged payments |
| `app.v_brief_history` | Logged briefs (from `app.brief_log`) |

## The app: `web/`

- Next.js 16 (App Router, TypeScript, Tailwind), Node 24 LTS. Read `web/AGENTS.md`
  before writing Next.js code; this version has changes from older Next.js.
- **Cache Components is enabled.** Data-loading server components need a `<Suspense>`
  boundary or `'use cache'`; follow the current Next.js docs rather than memory.
- UI components: **shadcn/ui only**, themed to the brand. No other UI libraries.
- One app, one deploy: pages plus API routes under `web/src/app/api/`. The API routes
  are the back end. The browser never sees the SQL token or the DeepSeek key.
- The RM whose book is open comes from the `rm` cookie (`web/src/lib/current-rm.ts`);
  the featured RM until the visitor switches on Team.
- Database: Azure SQL with Entra-only auth via an access token (`@azure/identity` +
  `mssql`). Since 2026-12-02 the database is on provisioned **Basic (5 DTU, 2 GB)** and
  never pauses (`infra/08_sql_always_on.ps1`; the free offer is off for good). About
  USD 0.235 a day from the trial credit; decide after 2026-12-06 whether to keep it.
  Keep the retry and "waking up" state for error 40613 anyway, in case it goes back
  to serverless.
- Hosting (Lab 20): Azure App Service (Linux, Node 24), managed identity to SQL.

### Mock data (until Lab 18)

- All data is in **`web/src/mock/data.ts`** (typed). Keep it in that one file. Lab 18
  replaces the getter bodies with queries against the views and keeps the types and
  signatures, so no screen changes.
- RM-002 (**Nomvula Mahlangu**, the featured RM) holds real Gold rows pasted from
  `exports/gold/` (never from `generator/out/ground_truth`). The other 12 RMs have
  generated books that match the Gold counts per signal.
- RM-002 has 162 clients: 9 risk, 74 opportunity, 79 quiet; R53,932,821.88 of 90-day spend.
- `AS_OF` = 2026-10-07 (stands in for `v_run_info.as_of_date`).

### Briefs (Lab 19)

- DeepSeek `deepseek-flash`, called only from an API route. Prompt **v7**, ported from
  `serving/brief_smoke_test.py`. Layout: Headline / Why now / Suggested action / Watch out,
  parsed by `web/src/lib/parse-brief.ts`.
- Every brief is logged to `app.brief_log`. One brief per client per day, reused after that.
- **The mock briefs are hand-written fakes and must not ship.** Before deploy, every brief
  shown comes from `app.brief_log`.
- Plan: pre-warm briefs for RM-002's top 10 calls with a one-off script; all others
  generate on demand.
- **Before any demo:** client name links must become `/clients/[id]`. They are
  `/clients?q=<name>` today, and RM-002 has two different clients named Johan Ndlovu,
  one of them call 1.

### Definitions

- **Current account** = `main_balance_zar`. Tax-free savings and offshore show as a grey
  line underneath ("+ R209k tax-free savings · $28.9k offshore"), never added in.
- **Credit card used** = `card_utilisation_pct`.
- **90-day spend** = all money out of all accounts, not card spend.
- **Signal order** (a client's top signal): fraud, idle cash, forex growth, salary
  increase, upgrade. Risk (fraud) ranks above opportunities.
- **Ranking** = `call_rank` from `app.v_today_calls`.
- **Idle cash** is judged on the current account only (`idle_months_of_income` =
  main balance ÷ income).

### Times

- Always format in `Africa/Johannesburg`, never the machine's local zone (App Service
  runs on UTC). UTC → SAST goes only through `formatSast()` in `web/src/lib/format.ts`.
- Fraud hours are whole-hour buckets (`txn_hour_sast`), so show a span such as
  "between 01:00 and 03:59 SAST".

## Screens

`/` welcome · `/start` choose tour or app · `/tour?stop=1..4` guided tour of Nomvula's
book · `/dashboard` today's top 10 calls (risk first), stat cards and last data load ·
`/clients` full book (`?q=` search, `?filter=flagged`) · `/categories` the five signals ·
`/categories/[signal]` clients for one signal · `/briefs` brief history · `/team` all
RMs, switch book. Still to come: `/clients/[id]` client page with Generate brief, and
loading, waking-up, empty and error states.

## Design

- Brand: Iris Bank. Logo `web/public/iris-bank-logo.jpg` (light background).
- The look as built: white and light grey surfaces (`#f1f1f3`, `#f4f4f5`), near-black
  ink `#0b0b0c`, metallic gold and red lettering for one headline word at a time
  (`.text-gold`, `.text-red` in `globals.css`), black gloss pill buttons
  (`buttonVariants({ variant: "gloss" })`), the glossy white card (`GLOSS_CARD` in
  `components/gloss.ts`), and dark gradient stat cards on the dashboard. Display face
  Archivo extra-bold italic; body IBM Plex Sans; Plex Mono for model names.
  Keep to this look; don't restyle it without asking.
- Numbers are the hero: tabular figures (`.num`), right-aligned amounts, rand as
  `R104,221.86`. Dense where the RM works, spacious where a visitor lands.
- Always label the app as synthetic data.
- Avoid: glows, glassmorphism; uppercase eyebrow above a giant headline as the default
  hero; three identical 01/02/03 feature cards; pill badges on everything; dark
  full-width CTA bands; emoji or icon-in-a-circle decoration; stacked soft-shadow cards;
  left-border accent cards; filler copy.
- Accessibility: real buttons and links, 4.5:1 contrast for body text (3:1 for large
  metallic headline words), visible focus, works at phone width.
