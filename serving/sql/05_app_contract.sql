-- RM Copilot, Phase 7 Lab 17: widen the app contract so the front end reads everything it shows from SQL.
-- Safe to re-run: column adds are guarded, every view is CREATE OR ALTER.
-- Run after 01-04. Order matters: later views read earlier ones.

------------------------------------------------------------------ 1. brief_log: two new columns
-- signal_kind: which signal the brief was written for (the client's signal can change later).
-- reused: 1 when today's earlier brief was served again instead of calling the model.
IF COL_LENGTH('app.brief_log', 'signal_kind') IS NULL
    ALTER TABLE app.brief_log ADD signal_kind VARCHAR(30) NULL;
IF COL_LENGTH('app.brief_log', 'reused') IS NULL
    ALTER TABLE app.brief_log ADD reused BIT NOT NULL CONSTRAINT df_brief_reused DEFAULT 0;
GO

------------------------------------------------------------------ 2. run info (one row)
CREATE OR ALTER VIEW app.v_run_info AS
-- as_of_date: latest transaction date in the book, the closest thing to the Gold run date we store.
SELECT (SELECT MAX(last_txn_date) FROM serve.client_360)                              AS as_of_date,
       (SELECT MAX(_loaded_at)   FROM serve.client_360)                               AS data_loaded_at_utc,
       (SELECT MAX(finished_at)  FROM serve.load_log WHERE status = 'success')        AS last_load_finished_utc;
GO

------------------------------------------------------------------ 3. fraud totals per client
CREATE OR ALTER VIEW app.v_client_anomaly_summary AS
-- One row per client with flagged payments: what the fraud key figure needs.
SELECT a.client_id,
       COUNT(*)                 AS anomaly_txn_count,
       SUM(-a.amount_zar)       AS anomaly_total_zar,      -- money out, shown positive
       MAX(-a.amount_zar)       AS anomaly_largest_zar,
       MIN(a.txn_hour_sast)     AS earliest_hour_sast,
       MAX(a.txn_hour_sast)     AS latest_hour_sast,
       MIN(a.txn_date_sast)     AS first_date_sast,
       MAX(a.txn_date_sast)     AS last_date_sast
FROM serve.anomaly_transactions a
GROUP BY a.client_id;
GO

------------------------------------------------------------------ 4. client list (the only definition; the Lab 13 version was removed from 03)
CREATE OR ALTER VIEW app.v_client_list AS
-- One line per client. Existing columns kept; new ones added for the Clients, Categories and Dashboard screens.
-- Signal order (risk first, then opportunities): fraud, idle cash, forex growth, salary increase, upgrade.
SELECT c.client_id,
       c.first_name + N' ' + c.last_name                     AS client_name,
       c.segment, c.rm_id, c.rm_name, c.branch, c.city,
       c.years_as_client,
       YEAR(r.as_of_date) - c.years_as_client                AS client_since_year,
       c.monthly_income_zar,
       c.main_balance_zar,
       c.tfsa_balance_zar,
       c.main_balance_zar + c.tfsa_balance_zar               AS total_zar_balance,
       c.offshore_balance_usd,
       c.card_balance_zar, c.credit_limit_zar, c.card_utilisation_pct,
       c.spend_last_90d_zar, c.txns_last_90d,
       s.signal_count,
       s.anomaly, s.idle_cash, s.forex_growth, s.salary_increase, s.upgrade_candidate,
       CASE WHEN s.anomaly = 1           THEN 'possible_fraud'
            WHEN s.idle_cash = 1         THEN 'idle_cash'
            WHEN s.forex_growth = 1      THEN 'forex_growth'
            WHEN s.salary_increase = 1   THEN 'salary_increase'
            WHEN s.upgrade_candidate = 1 THEN 'upgrade_candidate'
       END                                                   AS top_signal_kind,
       CASE WHEN s.anomaly = 1           THEN N'Possible fraud'
            WHEN s.idle_cash = 1         THEN N'Idle cash'
            WHEN s.forex_growth = 1      THEN N'Forex growth'
            WHEN s.salary_increase = 1   THEN N'Salary increase'
            WHEN s.upgrade_candidate = 1 THEN N'Upgrade candidate'
            ELSE N'No action today'
       END                                                   AS top_signal,
       CASE WHEN s.anomaly = 1 THEN 'risk'
            WHEN s.signal_count > 0 THEN 'opportunity'
       END                                                   AS signal_category,
       CASE WHEN s.anomaly = 1           THEN 1
            WHEN s.idle_cash = 1         THEN 2
            WHEN s.forex_growth = 1      THEN 3
            WHEN s.salary_increase = 1   THEN 4
            WHEN s.upgrade_candidate = 1 THEN 5
       END                                                   AS signal_priority,
       -- How strong the top signal is, used to rank clients inside the same signal.
       CASE WHEN s.anomaly = 1           THEN CAST(a.anomaly_total_zar AS DECIMAL(18,2))
            WHEN s.idle_cash = 1         THEN CAST(s.idle_months_of_income AS DECIMAL(18,2))
            WHEN s.forex_growth = 1      THEN CAST(s.forex_trips_last_3m AS DECIMAL(18,2))
            WHEN s.salary_increase = 1   THEN CAST(s.salary_raise_pct AS DECIMAL(18,2))
            WHEN s.upgrade_candidate = 1 THEN CAST(c.monthly_income_zar AS DECIMAL(18,2))
       END                                                   AS signal_strength,
       c.last_txn_date
FROM serve.client_360 c
JOIN serve.client_signals s            ON s.client_id = c.client_id
LEFT JOIN app.v_client_anomaly_summary a ON a.client_id = c.client_id
CROSS JOIN app.v_run_info r;
GO

------------------------------------------------------------------ 5. today's calls, ranked per RM
CREATE OR ALTER VIEW app.v_today_calls AS
-- Clients with a signal, numbered 1..n inside each RM's book: risk first, then strongest first.
SELECT l.*,
       ROW_NUMBER() OVER (PARTITION BY l.rm_id
                          ORDER BY l.signal_priority, l.signal_strength DESC, l.client_id) AS call_rank
FROM app.v_client_list l
WHERE l.top_signal_kind IS NOT NULL;
GO

------------------------------------------------------------------ 6. RMs (Team screen, switcher)
CREATE OR ALTER VIEW app.v_rm_list AS
SELECT c.rm_id, c.rm_name, c.branch, COUNT(*) AS client_count
FROM serve.client_360 c
GROUP BY c.rm_id, c.rm_name, c.branch;
GO

------------------------------------------------------------------ 7. dashboard numbers per RM
CREATE OR ALTER VIEW app.v_rm_summary AS
SELECT l.rm_id,
       COUNT(*)                                                       AS book_size,
       SUM(CASE WHEN l.signal_category = 'risk'        THEN 1 ELSE 0 END) AS risk_count,
       SUM(CASE WHEN l.signal_category = 'opportunity' THEN 1 ELSE 0 END) AS opportunity_count,
       SUM(CASE WHEN l.signal_category IS NULL         THEN 1 ELSE 0 END) AS quiet_count,
       SUM(l.spend_last_90d_zar)                                      AS spend_last_90d_total_zar,
       SUM(l.txns_last_90d)                                           AS txns_last_90d_total
FROM app.v_client_list l
GROUP BY l.rm_id;
GO

------------------------------------------------------------------ 8. top spenders per RM (dashboard chart)
CREATE OR ALTER VIEW app.v_rm_top_spenders AS
-- The app keeps spend_rank <= 8.
SELECT l.rm_id, l.client_id, l.client_name, l.spend_last_90d_zar, l.txns_last_90d,
       ROW_NUMBER() OVER (PARTITION BY l.rm_id ORDER BY l.spend_last_90d_zar DESC, l.client_id) AS spend_rank
FROM app.v_client_list l;
GO

------------------------------------------------------------------ 9. brief history (Briefs screen)
CREATE OR ALTER VIEW app.v_brief_history AS
SELECT b.brief_id, b.client_id,
       c.first_name + N' ' + c.last_name AS client_name,
       c.rm_id,
       b.signal_kind, b.reused,
       b.model, b.prompt_version, b.brief_text,
       b.input_tokens, b.output_tokens,
       b.created_at AS created_at_utc
FROM app.brief_log b
JOIN serve.client_360 c ON c.client_id = b.client_id;
GO
