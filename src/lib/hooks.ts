import { usePromise } from "@raycast/utils";
import { useEffect } from "react";
import { listProjects } from "@/lib/projects";
import { listRuns, readRun } from "@/lib/runs/store";

const POLL_MS = 2000;

/** Re-runs `revalidate` every two seconds while `active` is true. */
function usePolling(active: boolean, revalidate: () => void) {
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(revalidate, POLL_MS);
    return () => clearInterval(timer);
  }, [active, revalidate]);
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
