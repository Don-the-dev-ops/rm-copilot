# RM Copilot

An AI copilot for relationship managers (RMs) in personal and private banking, built end to end on Azure.

Every morning an RM has to work out which clients to call and what to say. RM Copilot does that work for them: it flags the clients who need a call today, explains why, and writes a short brief for the conversation. For example: *"Salary up 22% since August. Good moment to discuss a retirement annuity."*

**Live app:** https://app-rmcopilot-dh01.azurewebsites.net

The bank behind it, **Iris Bank**, is synthetic. No real client or bank information is used anywhere in this project.

## Status

| Phase | What it covers | Status |
| --- | --- | --- |
| 1. Data sources | Synthetic bank generator, realism checks, planted scenarios, SQL hunts | Done |
| 2. Ingestion | ADLS Gen2 lake, Azure Data Factory, incremental loads, daily trigger, infrastructure as code | Done |
| 3. Processing | Bronze, Silver and Gold Delta tables in Databricks, rules that flag clients | Done on Databricks Free Edition. Move to Azure Databricks planned |
| 4. Machine learning | Anomaly detection model, next-best-action | Planned |
| 5. Serving | Azure SQL Database with staging, serving and app layers | Done |
| 6. AI layer | Client briefs from an LLM (done, DeepSeek). Embeddings and Azure AI Search (planned) | In progress |
| 7. Application | Next.js app on Azure App Service, deployed by GitHub Actions | Done, live |
| 8. Security and operations | Monitoring, failure alerts, pipeline-level audit, hardening | Planned |

## Architecture

![RM Copilot architecture](docs/architecture.png)

Solid boxes are built and running. Dashed boxes are planned or stay on the laptop. An editable version is in [`docs/architecture.svg`](docs/architecture.svg).

In short: a Python script generates the bank on a laptop. Data Factory moves the files into the data lake. Databricks cleans them and runs the rules that flag clients. The results are loaded into Azure SQL, and the web app reads them from there. When an RM asks for a brief, the app sends the client's facts to an LLM and logs the answer.

## Phase 1: the synthetic bank

`generator/generate_bank_data.py` builds a small, realistic private bank. The default run (seed 42, run date 2026-10-07) produces:

| Table | Rows |
| --- | --- |
| relationship_managers | 13 |
| clients | 2,000 |
| accounts | 4,098 |
| cards | 4,000 |
| loans | 1,628 |
| transactions (12 months) | 944,598 |

The same seed always produces byte-identical files, which `compare_runs.py` proves with SHA-256 fingerprints.

### Planted scenarios and the answer key

The generator deliberately gives some clients a scenario (the code calls them "stories"): the kind of pattern that should make an RM pick up the phone. Because the scenarios are planted on purpose, we know exactly which clients should be flagged. The answer key is written to `out/ground_truth/`, separate from the Bronze tables, so no query or model can see it. Only `score_answers.py` opens it.

Each scenario is found with plain SQL rules (no machine learning yet) and scored for precision (of the clients flagged, how many were right) and recall (of the real ones, how many were found).

| Scenario | What it means for the RM | Precision | Recall |
| --- | --- | --- | --- |
| idle_cash | Too much money sitting in a transactional account | 100.0% | 100.0% |
| upgrade_candidate | Earns enough for a higher banking tier | 100.0% | 100.0% |
| forex_growth | Spending more and more overseas | 99.3% | 99.6% |
| anomaly (possible fraud) | Suspicious night-time online card payments | 100.0% | 100.0% |
| salary_increase | Recently got a raise | 100.0% | 100.0% |

### Realism checks

`validate_bank_data.py` runs 39 checks a real bank would never fail: no client joins as a child, no loan the client could not afford, every card belongs to a real account. It exits with code 1 on any failure, so it can block a bad change in CI. In Lab 3, deliberate bugs were planted in the generator to prove the checks catch them.

## Phase 2: ingestion into the data lake

Phase 2 moves the bank's daily extracts from the laptop into Azure and lands them, untouched, in an immutable Bronze layer. Every Azure resource is created by a script in `infra/`, and every Data Factory component is a JSON file in `adf/`, so the whole setup can be rebuilt from this repo.

### The lake

One ADLS Gen2 storage account (hierarchical namespace on, so folders are real) in South Africa North, with four containers:

| Container | Holds | Written by |
| --- | --- | --- |
| landing | Extracts as uploaded, one file per table per run date | AzCopy, from the laptop |
| bronze | Every load kept, never edited, one folder per load date | Data Factory |
| silver | Cleaned, typed, de-duplicated tables | Databricks (Phase 3) |
| gold | Business-ready tables such as the client 360 | Databricks (Phase 3) |

```
bronze/
  clients/ingest_date=2026-11-17/2026-10-10.csv
  transactions/ingest_date=2026-11-17/2026-10-10.jsonl
  ...
  _control/watermark.txt     where the last script-driven run ended
  _audit/ingest_log.csv      what each script-driven run copied, per table
```

The answer key in `out/ground_truth/` never leaves the laptop.

### The pipeline

`pl_ingest_bank` loops over the six tables in parallel and copies each one from landing to `bronze/<table>/ingest_date=<run date>/` as a binary copy, byte for byte. Data Factory signs in to the lake with its system-assigned managed identity, so no keys or connection strings exist anywhere.

| Building block | File | Role |
| --- | --- | --- |
| Linked service | `adf/linkedService/ls_adls_rmcopilot.json` | The lake's address, using the managed identity |
| Datasets | `adf/dataset/ds_landing_binary.json`, `ds_bronze_binary.json` | Source and target folders, with the table and load date as parameters |
| Pipeline | `adf/pipeline/pl_ingest_bank.json` | ForEach over the table list, one parameterised Copy activity inside |
| Trigger | `adf/trigger/tr_ingest_daily.json` | Runs the pipeline every 24 hours |

### Incremental loads

Each run only copies files that **landed since the previous run**. Azure stamps every file with a last-modified time when AzCopy uploads it, and the Copy activity filters landing files to a window (`windowStart` to `windowEnd`). Two safeguards keep each file to exactly one copy:

- AzCopy uploads with `--overwrite=ifSourceNewer`, so older extracts keep their original timestamp.
- Windows are chained: each one starts exactly where the previous one ended.

The daily **tumbling window trigger** supplies the windows: back to back, no gaps, no overlaps, with automatic retries and backfill of missed windows. Before the trigger existed, `infra/06_run_incremental.ps1` did the same job by hand, keeping a watermark file and a per-table audit log.

Tested with three successive extracts:

| Run | Window (UTC, 2026) | Files copied | Why |
| --- | --- | --- | --- |
| A | 11 Nov 17:32 to 14 Nov 14:46 | 0 | The only extract had already been loaded |
| B | 14 Nov 14:46 to 15:06 | 6 | A new extract landed inside the window |
| C | 14 Nov 15:06 to 15:09 | 0 | Nothing new since run B, so nothing copied twice |

For a later extract, the bytes AzCopy uploaded (267,185,229) matched the bytes Data Factory wrote to Bronze exactly.

### Build it yourself

Needs the Azure CLI, AzCopy and an Azure subscription.

```powershell
Copy-Item infra\00_config.example.ps1 infra\00_config.ps1   # then fill in your own values
.\infra\01_foundations.ps1      # resource group and monthly budget alert
.\infra\02_lake.ps1             # ADLS Gen2 account, four containers, your data role
.\infra\03_upload_landing.ps1   # upload the generator's Bronze files to landing
.\infra\04_data_factory.ps1     # Data Factory, its managed identity and its data role
.\infra\05_deploy_adf.ps1       # deploy everything in adf/ (triggers are left stopped)
```

Then start the trigger (`az rest --method post` on `.../triggers/tr_ingest_daily/start`). Every script is idempotent: running it twice gives the same result as running it once. `00_config.ps1` holds your real IDs and is ignored by Git.

### Known limitations

- Incremental loading works at **file** level. Each extract is a full snapshot, so de-duplicating rows across snapshots is the Silver layer's job in Phase 3.
- The audit log is written by the script, so trigger runs show in Data Factory Monitor but not in `ingest_log.csv`. Moving auditing into the pipeline, and failure alerts, are planned for Phase 8.

## Phase 3: processing in Databricks

Three notebooks in `databricks/` turn raw files into business-ready tables, using the medallion pattern:

| Layer | Notebook | What happens |
| --- | --- | --- |
| Bronze | `01_bronze_load.ipynb` | Raw files loaded as Delta tables, exactly as they arrived. Row counts are checked against the source files |
| Silver | `02_silver_build.ipynb` | Types fixed, duplicates removed, dates and hours converted to SAST. Rows that fail a rule go to a quarantine table instead of being dropped silently. Saves use `MERGE`, so re-runs are safe |
| Gold | `03_gold_build.ipynb` | `client_360` (one row per client), `client_signals` (which scenarios each client triggers) and `anomaly_transactions` (the flagged payments) |

`00_config.ipynb` holds the run date and paths. The workspace is linked to this repo as a Databricks Git folder.

The rules from Phase 1 were ported into the Gold notebook and scored again against the answer key, with the same results: four scenarios at 100% precision and recall, forex growth at 99.3% and 99.6%.

Today this runs on **Databricks Free Edition**, with the Bronze files copied in using the Databricks CLI. Moving to Azure Databricks, reading Bronze straight from the lake, is planned.

## Phase 5: serving in Azure SQL

The Gold tables are exported as CSV and loaded into an Azure SQL Database (`rmcopilot`, South Africa North, free tier). The database has three schemas:

| Schema | Holds |
| --- | --- |
| `stg` | A fresh copy of each CSV, reloaded every run |
| `serve` | The trusted tables, updated from `stg` with `MERGE`, plus `load_log` |
| `app` | Views that are the app's only way in, and `brief_log` for every brief written |

`serving/load_gold_to_sql.py` checks each CSV (not empty, no blank or duplicate keys), stages it, checks the staged row count, then merges and logs in one transaction. If any check fails, nothing in `serve` changes. A second run with the same files inserts, updates and deletes nothing.

Security: Microsoft Entra sign-in only (no SQL passwords), and the firewall allows only the laptop and the app. Every table and view is defined in `serving/sql/`, numbered in the order they run.

Lab 15 added credit card balances and card utilisation end to end, from the generator through Gold, SQL and the brief (`serving/sql/04_card_balance.sql`).

## Phase 6: AI briefs

When an RM opens a flagged client and asks for a brief, the app sends the client's facts from SQL to an LLM and gets back four parts: **Headline**, **Why now**, **Suggested action** and **Watch out**.

- The model is DeepSeek, called only from a server-side API route, so the key never reaches the browser. The prompt was developed and tested in `serving/brief_smoke_test.py` (prompt v7).
- Every brief is saved to `app.brief_log` with the model and prompt version. One brief per client per day is reused after that.
- The LLM only sees facts the Gold rules produced. It never sees the answer key.

Embeddings and Azure AI Search, so RMs can search clients and past briefs by meaning, are planned.

### A bug the briefs exposed

Every one of the 62 fraud briefs named the same Hong Kong online shop. The briefs were faithful to the data: the generator had one foreign online store hardcoded, so every planted fraud looked identical. The generator now draws from a pool of foreign online stores, shared with ordinary clients so the store alone gives nothing away. A full rebuild of the pipeline with the fixed data is next.

## Phase 7: the app

`web/` is a Next.js app (App Router, TypeScript, Tailwind, shadcn/ui) hosted on Azure App Service (Linux, Node 24).

| Screen | What it shows |
| --- | --- |
| Welcome, tour | What the app is for and a guided tour of one RM's book, for first-time visitors |
| Dashboard | Today's top calls (risk first), book totals and when the data was last loaded |
| Clients | The RM's full book, searchable, with a flagged filter |
| Categories | The five scenarios and the clients in each |
| Briefs | Every brief written so far |
| Team | All 13 RMs; switch to see another RM's book |

- **One app, one deploy.** The pages and the API routes (`web/src/app/api/`) are the front end and back end.
- **No passwords in code.** The app connects to Azure SQL with its managed identity.
- **Continuous deployment.** `.github/workflows/deploy-web.yml` builds and deploys on every push to `main` that touches `web/`. GitHub signs in to Azure with OIDC, so no Azure secret is stored in GitHub.
- The app only reads the `app` views, never the tables, so the database can change underneath without breaking a screen.

To run it locally, copy `web/.env.example` to `web/.env.local`, fill in your own values, then `npm install` and `npm run dev` in `web/`.

## Run the generator yourself

Requires Python 3. Nothing else to install: SQLite ships with Python.

```powershell
git clone https://github.com/Don-the-dev-ops/rm-copilot.git
cd rm-copilot/generator

python generate_bank_data.py --run-date 2026-10-07
python validate_bank_data.py --run-date 2026-10-07
python load_bank.py --run-date 2026-10-07

python run_query.py queries/hunt/salary_increase.sql --save answers/salary_increase.csv
python score_answers.py answers/salary_increase.csv --story salary_increase --run-date 2026-10-07
```

Useful options: `--seed` and `--clients` on the generator, `--show` on `run_query.py` for how many rows to print.

## Repository layout

```
infra/
  00_config.example.ps1   settings template (copy to 00_config.ps1, which Git ignores)
  01_foundations.ps1      resource group and budget alert
  02_lake.ps1             ADLS Gen2 lake, containers, data role
  03_upload_landing.ps1   AzCopy upload of new or changed files to landing
  04_data_factory.ps1     Data Factory with a managed identity
  05_deploy_adf.ps1       deploys everything in adf/
  06_run_incremental.ps1  manual incremental run with watermark and audit log
  07_sql.ps1              Azure SQL server, database and firewall
adf/
  linkedService/          connection to the lake
  dataset/                landing and bronze folders
  pipeline/               pl_ingest_bank
  trigger/                tr_ingest_daily
databricks/
  00_config.ipynb         run date and paths
  01_bronze_load.ipynb    raw files to Bronze Delta tables
  02_silver_build.ipynb   cleaning, quarantine, MERGE
  03_gold_build.ipynb     client_360, client_signals, anomaly_transactions
serving/
  sql/                    schemas, tables, views and migrations, in run order
  load_gold_to_sql.py     Gold CSVs into Azure SQL
  brief_smoke_test.py     prompt testing for the briefs
web/                      the Next.js app
.github/workflows/        deploy-web.yml
docs/                     architecture diagram
generator/
  generate_bank_data.py   builds the synthetic bank
  validate_bank_data.py   39 realism checks
  compare_runs.py         proves two runs are identical
  load_bank.py            loads Bronze files into SQLite (bank.db)
  run_query.py            runs a .sql file against bank.db
  score_answers.py        marks a hunt against the answer key
  queries/                practice queries
  queries/hunt/           one SQL hunt per story
```

Generated data (`out/`, `bank.db`, `answers/`, `exports/`) and every `.env` file are ignored by Git.

## Design principles

- **Synthetic, POPIA-safe data.** Realistic South African names, cities and merchants, none of them real clients.
- **Reproducible.** A fixed seed and run date give identical output every time.
- **The answer key never touches Bronze.** Models are judged on data they could not have peeked at.
- **Bronze is immutable.** Files land exactly as they arrived, one folder per load, so any later step can be re-run from raw data.
- **Infrastructure and pipelines as code.** Scripts and JSON in Git, no portal clicks, no secrets committed.
- **Managed identity, least privilege.** Data Factory and the web app sign in with managed identities. No keys or passwords in code.
- **The app reads views, not tables.** The `app` schema is a contract between the database and the screens.
- **Checks are independent of the generator.** The validator uses lending norms, not the generator's own settings, so it can catch the generator being wrong.

## Author

Mpho Habai, Software Developer and Technical Business Analyst, Johannesburg.

This repository is shared to show the work. It has no open-source license, so all rights are reserved.