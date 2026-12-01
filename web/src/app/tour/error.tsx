"use client";

import { DatabaseWaking } from "@/components/database-waking";

/** Error boundary: a data load failed, most often because the database is waking up. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <DatabaseWaking error={error} retry={retry} />;
}
