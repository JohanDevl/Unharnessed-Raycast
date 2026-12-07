import { Color, Icon, LaunchType, LocalStorage, MenuBarExtra, launchCommand } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { STATUS_LABEL, formatTokens, oneLine, projectName, runTokens, statusIcon } from "@/lib/format";
import { notify, openInVSCode } from "@/lib/handoff";
import { isWindows } from "@/lib/platform";
import { listRuns } from "@/lib/runs/store";
import type { RunView } from "@/lib/runs/types";

const NOTIFIED_KEY = "notified-runs";
const RECENT_LIMIT = 8;

/** Sends one macOS notification per run that reached a final state since the last refresh. */
async function notifyFinished(runs: RunView[]): Promise<void> {
  const stored = await LocalStorage.getItem<string>(NOTIFIED_KEY);
  const finished = runs.filter((run) => !run.isActive).map((run) => run.meta.id);
  if (stored === undefined) {
    // First refresh: remember what already ended without notifying about it.
    await LocalStorage.setItem(NOTIFIED_KEY, JSON.stringify(finished));
    return;
  }
  const seen = new Set<string>(JSON.parse(stored) as string[]);
  for (const run of runs) {
    if (run.isActive || seen.has(run.meta.id)) continue;
    await notify(
      `Unharnessed: ${STATUS_LABEL[run.status]}`,
      `${projectName(run)} · ${oneLine(run.meta.objective, 80)}`,
    ).catch(() => undefined);
  }
  await LocalStorage.setItem(NOTIFIED_KEY, JSON.stringify(finished));
}

async function load(): Promise<RunView[]> {
  const runs = await listRuns();
  await notifyFinished(runs);
  return runs;
}

function openRuns() {
  return launchCommand({ name: "runs", type: LaunchType.UserInitiated });
}

export default function RunsMenuBar() {
  // Raycast for Windows has no menu bar: render nothing there.
  const { data: runs = [], isLoading } = usePromise(load, [], { execute: !isWindows });
  if (isWindows) return null;

  const active = runs.filter((run) => run.isActive);
  const recent = runs.filter((run) => !run.isActive).slice(0, RECENT_LIMIT);
  const title = active.length ? String(active.length) : undefined;

  const item = (run: RunView) => (
    <MenuBarExtra.Item
      key={run.meta.id}
      icon={statusIcon(run.status)}
      title={`${projectName(run)} — ${oneLine(run.meta.objective, 50)}`}
      subtitle={`${STATUS_LABEL[run.status]} · ${formatTokens(runTokens(run))}`}
      onAction={openRuns}
      alternate={
        <MenuBarExtra.Item
          icon={Icon.Code}
          title={`Open ${projectName(run)} in VS Code`}
          onAction={() => openInVSCode(run.meta.cwd)}
        />
      }
    />
  );

  return (
    <MenuBarExtra
      icon={{ source: "menubar-icon.png", tintColor: Color.PrimaryText }}
      title={title}
      tooltip={active.length ? `${active.length} Unharnessed run(s) in progress` : "Unharnessed"}
      isLoading={isLoading}
    >
      <MenuBarExtra.Section title={active.length ? "Running" : "Nothing running"}>
        {active.map(item)}
      </MenuBarExtra.Section>
      {recent.length > 0 && <MenuBarExtra.Section title="Recent">{recent.map(item)}</MenuBarExtra.Section>}
      <MenuBarExtra.Section>
        <MenuBarExtra.Item title="Open Unharnessed Runs" icon={Icon.List} onAction={openRuns} />
        <MenuBarExtra.Item
          title="Start Goal"
          icon={Icon.Play}
          onAction={() => launchCommand({ name: "start-goal", type: LaunchType.UserInitiated })}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}
