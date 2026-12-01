"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useTransition } from "react";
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
 */
export function DatabaseWaking({ error, retry }: { error: unknown; retry: () => void }) {
  const [retrying, startRetry] = useTransition();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Empty className="min-h-[60vh] border-0">
      <EmptyHeader>
        <EmptyTitle className="text-[22px] font-semibold tracking-[-0.02em] text-[#0b0b0c]">
          Waking up the database, about a minute
        </EmptyTitle>
        <EmptyDescription className="text-[15px] text-[#6b6b72]">
          The demo database pauses when nobody uses it. Press Retry in a moment. If it still fails after a minute, something
          else went wrong.
        </EmptyDescription>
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
