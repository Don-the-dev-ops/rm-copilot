"use client";

import { useEffect } from "react";

/**
 * Renders nothing. When a welcome screen opens, asks the server to start waking the
 * free-tier database (POST /api/wake), so it is ready by the time the visitor reaches
 * the dashboard. Once per browser tab: each wake keeps the database up for at least
 * 15 minutes, which spends some of the free monthly allowance.
 */
export function WakeDatabase() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("rm-db-wake")) return;
      sessionStorage.setItem("rm-db-wake", "1");
    } catch {
      // storage blocked (private mode): wake anyway
    }
    fetch("/api/wake", { method: "POST", keepalive: true }).catch(() => {});
  }, []);
  return null;
}
