"use client";

import { useEffect } from "react";

/** Re-reads data whenever the server records a new event. Polling in the callers covers dropped streams. */
export function useLive(executionId: string | undefined, active: boolean, onEvent: () => void) {
  useEffect(() => {
    if (!executionId || !active) return;
    const source = new EventSource(`/api/executions/${executionId}/events`);
    source.addEventListener("activity", onEvent);
    source.addEventListener("status", onEvent);
    return () => source.close();
  }, [executionId, active, onEvent]);
}
