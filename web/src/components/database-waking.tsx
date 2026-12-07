"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

/**
 * Shown by the error boundaries (error.tsx) when a screen's data fails to load.
 * The usual cause is the free-tier Azure SQL database waking from auto-pause,
 * which takes about a minute (lib/db.ts already retried for ~50 s), so the
 * copy says that and offers Retry.
 *
 * In production Next.js hides server error details from the browser, so this
 * cannot tell a waking database from other failures; the second line covers both.
 *
 * Retries by itself every RETRY_EVERY seconds, AUTO_RETRIES times (about a minute,
 * the usual resume time), so nobody has to keep pressing Retry. The button stays.
 */
const RETRY_EVERY = 10;
const AUTO_RETRIES = 6;

export function DatabaseWaking({ error, retry }: { error: unknown; retry: () => void }) {
  const [retrying, startRetry] = useTransition();
  const [autoTries, setAutoTries] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(RETRY_EVERY);
  const autoOn = autoTries < AUTO_RETRIES;

  useEffect(() => {
    console.error(error);
  }, [error]);

  // Count down once a second; when it runs out, retry. The boundary stays mounted if it fails again, so the count carries on.
  useEffect(() => {
    if (!autoOn || retrying) return;
    const t = setTimeout(() => {
      if (secondsLeft > 1) {
        setSecondsLeft(secondsLeft - 1);
        return;
      }
      setAutoTries((n) => n + 1);
      setSecondsLeft(RETRY_EVERY);
      startRetry(() => retry());
    }, 1000);
    return () => clearTimeout(t);
  }, [autoOn, retrying, secondsLeft, retry]);

  return (
    <Empty className="min-h-[60vh] border-0">
      <EmptyHeader>
        <EmptyTitle className="text-[22px] font-semibold tracking-[-0.02em] text-[#0b0b0c]">
          Waking up the database, about a minute
        </EmptyTitle>
        <EmptyDescription className="text-[15px] text-[#6b6b72]">
          {autoOn
            ? "The demo database pauses when nobody uses it. This page will load by itself as soon as it is ready."
            : "The demo database pauses when nobody uses it. Press Retry in a moment. If it still fails, something else went wrong."}
        </EmptyDescription>
        {autoOn && (
          <p className="num text-[13px] text-[#6b6b72]">
            {retrying ? "Checking…" : `Trying again in ${secondsLeft} s`}
          </p>
        )}
      </EmptyHeader>
      <EmptyContent>
        <Button
          variant="gloss"
          className="h-11 gap-2 px-5"
          disabled={retrying}
          onClick={() => startRetry(() => retry())}
        >
          {retrying ? <Spinner className="relative size-4" /> : <RotateCw aria-hidden="true" className="relative size-4" />}
          <span className="relative">Retry</span>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
