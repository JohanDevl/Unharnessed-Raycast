import { usePromise } from "@raycast/utils";
import { useEffect } from "react";
import { listProjects } from "@/lib/projects";
import { listRuns, readRun } from "@/lib/runs/store";
import { listRunningSessions } from "@/lib/sessions";

const POLL_MS = 2000;
const SESSIONS_POLL_MS = 5000;

/** Re-runs `revalidate` every `intervalMs` while `active` is true. */
function usePolling(active: boolean, revalidate: () => void, intervalMs = POLL_MS) {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(revalidate, intervalMs);
    return () => clearInterval(timer);
  }, [active, revalidate, intervalMs]);
}

export function useRuns() {
  const result = usePromise(listRuns, []);
  usePolling(Boolean(result.data?.some((run) => run.isActive)), result.revalidate);
  return result;
}

export function useRun(runId: string) {
  const result = usePromise(readRun, [runId]);
  usePolling(Boolean(result.data?.isActive), result.revalidate);
  return result;
}

export function useProjects() {
  return usePromise(listProjects, []);
}

/** Sessions held by a live Unharnessed process. Polled while shown, since one may start anywhere. */
export function useRunningSessions() {
  const result = usePromise(listRunningSessions, []);
  usePolling(true, result.revalidate, SESSIONS_POLL_MS);
  return result;
}
