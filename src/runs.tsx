import { Action, Icon, List } from "@raycast/api";
import { useState } from "react";
import { RunActions } from "@/lib/components/RunActions";
import { RunDetail } from "@/lib/components/RunDetail";
import {
  KIND_LABEL,
  STATUS_LABEL,
  formatCost,
  formatDuration,
  formatTokens,
  oneLine,
  projectName,
  runDuration,
  runTokens,
  statusColor,
  statusIcon,
} from "@/lib/format";
import { useRuns } from "@/lib/hooks";
import type { RunView } from "@/lib/runs/types";

type Filter = "all" | "active" | "attention" | "done";

const ATTENTION = ["blocked", "budget_limited", "error", "failed", "lost"];

function matches(run: RunView, filter: Filter): boolean {
  if (filter === "active") return run.isActive;
  if (filter === "attention") return ATTENTION.includes(run.status);
  if (filter === "done") return !run.isActive && !ATTENTION.includes(run.status);
  return true;
}

export default function Runs() {
  const { data: runs = [], isLoading, revalidate } = useRuns();
  const [filter, setFilter] = useState<Filter>("all");
  const shown = runs.filter((run) => matches(run, filter));
  const active = shown.filter((run) => run.isActive);
  const others = shown.filter((run) => !run.isActive);

  const item = (run: RunView) => (
    <List.Item
      key={run.meta.id}
      icon={statusIcon(run.status)}
      title={oneLine(run.meta.objective, 70)}
      subtitle={projectName(run)}
      keywords={[run.meta.cwd, run.meta.kind, run.status]}
      accessories={[
        { tag: { value: STATUS_LABEL[run.status], color: statusColor(run.status) } },
        { text: KIND_LABEL[run.meta.kind] },
        { text: formatTokens(runTokens(run)), tooltip: `Cost ${formatCost(run.state?.usage.cost)}` },
        { text: formatDuration(runDuration(run)), tooltip: run.startedAt.toLocaleString() },
      ]}
      actions={
        <RunActions
          run={run}
          onChange={revalidate}
          primary={<Action.Push title="Show Details" icon={Icon.Sidebar} target={<RunDetail runId={run.meta.id} />} />}
        />
      }
    />
  );

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Search runs by objective or project"
      searchBarAccessory={
        <List.Dropdown tooltip="Filter runs" storeValue onChange={(value) => setFilter(value as Filter)}>
          <List.Dropdown.Item value="all" title="All Runs" />
          <List.Dropdown.Item value="active" title="Running" />
          <List.Dropdown.Item value="attention" title="Needs Attention" />
          <List.Dropdown.Item value="done" title="Finished" />
        </List.Dropdown>
      }
    >
      <List.EmptyView
        icon={Icon.Terminal}
        title={runs.length ? "No runs match" : "No runs yet"}
        description="Start one with Start Goal, Autonomous Run or Quick Ask, or ask Raycast AI with @unharnessed."
      />
      <List.Section title="Running" subtitle={String(active.length)}>
        {active.map(item)}
      </List.Section>
      <List.Section title="Recent" subtitle={String(others.length)}>
        {others.map(item)}
      </List.Section>
    </List>
  );
}
