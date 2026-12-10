import { Color, Widget } from "@raycast/api";
import path from "path";
import { CardActions } from "@/lib/components/CardActions";
import { ElsewhereActions } from "@/lib/components/ElsewhereActions";
import { WidgetRunActions } from "@/lib/components/WidgetRunActions";
import { STATUS_LABEL, formatTokens, oneLine, projectName, runTokens, statusColor } from "@/lib/format";
import type { RunActivity } from "@/lib/runs/activity";
import type { RunView } from "@/lib/runs/types";
import { useActivity, useBoard } from "@/lib/widgets/data";

/** A run that ended this recently stays on the card, its time stopped at the end. */
const RECENT_MS = 12 * 60 * 60 * 1000;

function doing(activity: RunActivity | null | undefined): string | undefined {
  const tool = activity?.currentTool;
  if (tool) return tool.summary ? `${tool.name}: ${tool.summary}` : `Running ${tool.name}`;
  if (activity?.latestThinking || activity?.recentSteps.length) return "Thinking";
  return undefined;
}

function others(count: number): string | undefined {
  return count > 0 ? `+${count} more running` : undefined;
}

function joined(parts: (string | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

export default function CurrentRun() {
  const { data, isLoading, error, revalidate } = useBoard();
  const runs = data?.runs ?? [];
  const elsewhere = data?.elsewhere ?? [];
  const active = runs.filter((run) => run.isActive);
  const latestEnded = runs.find(
    (run) => !run.isActive && Date.now() - (run.endedAt ?? run.startedAt).getTime() < RECENT_MS,
  );
  // The newest run working now; else a session working outside Raycast; else the run that ended last.
  const run: RunView | undefined = active[0] ?? (elsewhere.length ? undefined : latestEnded);
  const session = run ? undefined : elsewhere[0];
  const { data: activity, isLoading: activityLoading } = useActivity(
    run?.isActive ? run.dir : undefined,
    Boolean(run?.isActive),
  );
  const running = active.length + elsewhere.length;

  if (run) {
    const title = `${projectName(run)} · ${oneLine(run.meta.objective, 60)}`;
    const subtitle = run.isActive
      ? joined([
          oneLine(doing(activity) ?? STATUS_LABEL[run.status], 70),
          `${formatTokens(runTokens(run))} tokens`,
          others(running - 1),
        ])
      : joined([STATUS_LABEL[run.status], `${formatTokens(runTokens(run))} tokens`]);
    return (
      <Widget.Timer
        isLoading={isLoading || activityLoading}
        title={title}
        subtitle={subtitle}
        startedAt={run.startedAt}
        // A finished run's time stays at its full length.
        pausedAt={run.isActive ? undefined : (run.endedAt ?? undefined)}
        color={run.isActive ? Color.Blue : statusColor(run.status)}
        actions={<WidgetRunActions run={run} onChange={revalidate} />}
      >
        <Widget.EmptyState title="Nothing running" subtitle="Press Enter to start a goal" />
      </Widget.Timer>
    );
  }

  if (session) {
    const goal = session.goal && session.goal.status !== "idle" ? session.goal : null;
    const project = session.cwd ? path.basename(session.cwd) : "Session";
    return (
      <Widget.Timer
        isLoading={isLoading}
        title={`${project} · ${oneLine(goal?.objective ?? session.title, 60)}`}
        subtitle={joined([
          "Outside Raycast",
          goal?.tokensUsed !== undefined ? `${formatTokens(goal.tokensUsed)} tokens` : undefined,
          others(running - 1),
        ])}
        startedAt={session.createdAt}
        color={Color.Blue}
        actions={<ElsewhereActions session={session} onRefresh={revalidate} />}
      >
        <Widget.EmptyState title="Nothing running" subtitle="Press Enter to start a goal" />
      </Widget.Timer>
    );
  }

  return (
    <Widget.Timer isLoading={isLoading} title="Unharnessed" actions={<CardActions onRefresh={revalidate} startFirst />}>
      {error ? (
        <Widget.EmptyState title="Couldn't read the runs" subtitle={oneLine(error.message, 80)} />
      ) : (
        <Widget.EmptyState title="Nothing running" subtitle="Press Enter to start a goal" />
      )}
    </Widget.Timer>
  );
}
