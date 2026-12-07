import fs from "fs";
import path from "path";
import { samePathKey } from "@/lib/platform";
import { resolveAgentDir } from "@/lib/shell-env";
import { getSettings } from "@/lib/preferences";
import { isProcessAlive, readHead, readJson, readTail } from "@/lib/fs-utils";
import type { GoalState } from "@/lib/runs/types";

const HEAD_BYTES = 64 * 1024;
const TAIL_BYTES = 256 * 1024;
const TITLE_LENGTH = 80;

export interface SessionInfo {
  id: string;
  file: string;
  cwd: string;
  createdAt: Date;
  updatedAt: Date;
  title: string;
  goal: GoalState | null;
  running: boolean;
}

interface SessionHeader {
  type?: string;
  id?: string;
  cwd?: string;
  timestamp?: string;
}

interface SessionEntry {
  type?: string;
  customType?: string;
  data?: unknown;
  message?: { role?: string; content?: unknown };
  content?: unknown;
}

function parseLines(text: string, dropFirst: boolean): SessionEntry[] {
  const lines = text.split("\n");
  if (dropFirst) lines.shift();
  const entries: SessionEntry[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line) as SessionEntry);
    } catch {
      // A line cut by the byte window.
    }
  }
  return entries;
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => (part && typeof part === "object" && "text" in part ? String((part as { text: unknown }).text) : ""))
    .join(" ");
}

function titleFrom(entries: SessionEntry[]): string {
  for (const entry of entries) {
    if (entry.type === "message" && entry.message?.role === "user") {
      const text = textOf(entry.message.content).replace(/\s+/g, " ").trim();
      if (text) return text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH - 1)}…` : text;
    }
    if (entry.type === "custom_message" && entry.customType === "session_slash_command") {
      const text = textOf(entry.content).trim();
      if (text) return text.slice(0, TITLE_LENGTH);
    }
  }
  return "Untitled session";
}

function lastGoal(entries: SessionEntry[]): GoalState | null {
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index];
    if (entry.type === "custom" && entry.customType === "thread_goal_state" && entry.data) {
      return entry.data as GoalState;
    }
  }
  return null;
}

/** Session files held by a live Unharnessed process, from the session leases. */
async function runningSessionFiles(): Promise<Set<string>> {
  const leases = path.join(await resolveAgentDir(), "session-leases");
  const running = new Set<string>();
  let entries: string[] = [];
  try {
    entries = await fs.promises.readdir(leases);
  } catch {
    return running;
  }
  await Promise.all(
    entries
      .filter((name) => name.endsWith(".lock"))
      .map(async (name) => {
        const owner = await readJson<{ pid?: number; sessionPath?: string }>(path.join(leases, name, "owner.json"));
        if (owner?.sessionPath && isProcessAlive(owner.pid)) {
          running.add(samePathKey(owner.sessionPath.replace(/^\\\\\?\\/, "")));
        }
      }),
  );
  return running;
}

async function readSession(file: string, running: Set<string>): Promise<SessionInfo | null> {
  try {
    const stat = await fs.promises.stat(file);
    const head = await readHead(file, HEAD_BYTES);
    const firstLine = head.slice(0, head.indexOf("\n") === -1 ? undefined : head.indexOf("\n"));
    const header = JSON.parse(firstLine) as SessionHeader;
    if (header.type !== "session" || !header.id) return null;
    const tail = stat.size > HEAD_BYTES ? await readTail(file, TAIL_BYTES) : head;
    let real = file;
    try {
      real = await fs.promises.realpath(file);
    } catch {
      // Keep the listed path.
    }
    return {
      id: header.id,
      file,
      cwd: header.cwd ?? "",
      createdAt: header.timestamp ? new Date(header.timestamp) : stat.birthtime,
      updatedAt: stat.mtime,
      title: titleFrom(parseLines(head, true)),
      goal: lastGoal(parseLines(tail, tail === head)),
      running: running.has(samePathKey(real)) || running.has(samePathKey(file)),
    };
  } catch {
    return null;
  }
}

export interface SessionQuery {
  project?: string;
  limit?: number;
}

/** Saved sessions, newest first. A project filters on the session folder's name or path. */
export async function listSessions(query: SessionQuery = {}): Promise<SessionInfo[]> {
  const sessionsDir = await getSessionsDir();
  let names: string[] = [];
  try {
    names = (await fs.promises.readdir(sessionsDir)).filter((name) => name.endsWith(".jsonl"));
  } catch {
    return [];
  }
  const files = await Promise.all(
    names.map(async (name) => {
      const file = path.join(sessionsDir, name);
      try {
        return { file, mtime: (await fs.promises.stat(file)).mtimeMs };
      } catch {
        return null;
      }
    }),
  );
  const ordered = files
    .filter((entry): entry is { file: string; mtime: number } => Boolean(entry))
    .sort((a, b) => b.mtime - a.mtime);

  const running = await runningSessionFiles();
  const limit = query.limit ?? 100;
  const wanted = query.project?.trim().toLowerCase();
  const sessions: SessionInfo[] = [];
  // Read in order, stopping once enough sessions match.
  for (let index = 0; index < ordered.length && sessions.length < limit; index += 20) {
    const batch = await Promise.all(ordered.slice(index, index + 20).map((entry) => readSession(entry.file, running)));
    for (const session of batch) {
      if (!session) continue;
      if (wanted && !matchesProject(session.cwd, wanted)) continue;
      if (sessions.length < limit) sessions.push(session);
    }
  }
  return sessions;
}

function matchesProject(cwd: string, wanted: string): boolean {
  const lower = cwd.toLowerCase();
  return path.basename(lower) === wanted || lower === wanted || lower.includes(wanted);
}

/** Where Unharnessed saves sessions: the preference, else `<agent dir>/sessions`. */
export async function getSessionsDir(): Promise<string> {
  return getSettings().sessionsDirOverride ?? path.join(await resolveAgentDir(), "sessions");
}

/** The session file a run wrote to, when the run has reported its session id. */
export async function sessionFileFor(sessionId: string): Promise<string> {
  return path.join(await getSessionsDir(), `${sessionId}.jsonl`);
}
