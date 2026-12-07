import { execFile } from "child_process";
import path from "path";
import { isProcessAlive } from "@/lib/fs-utils";
import { isWindows } from "@/lib/platform";

/** What identifies the process a run started, beyond its pid (pids are reused). */
export interface ProcessIdentity {
  pid: number;
  /** POSIX: the start time printed by `ps -o lstart=`. */
  startedAt?: string;
  /** Windows: the executable's file name, as `tasklist` prints it. */
  image?: string;
}

function run(file: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: 5000 }, (error, stdout) => resolve(error ? "" : stdout));
  });
}

async function posixStartTime(pid: number): Promise<string | undefined> {
  const out = (await run("ps", ["-o", "lstart=", "-p", String(pid)])).trim();
  return out || undefined;
}

async function windowsImage(pid: number): Promise<string | undefined> {
  const out = (await run("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"])).trim();
  const match = /^"([^"]+)","(\d+)"/.exec(out);
  return match && Number(match[2]) === pid ? match[1] : undefined;
}

/** Records the identity of a process just started from `executable`. */
export async function captureIdentity(pid: number, executable: string): Promise<ProcessIdentity> {
  if (isWindows) return { pid, image: path.basename(executable) };
  return { pid, startedAt: await posixStartTime(pid) };
}

/** True only when the process is alive and is still the one the run started. */
export async function isSameProcess(identity: ProcessIdentity | undefined): Promise<boolean> {
  if (!identity || !isProcessAlive(identity.pid)) return false;
  if (isWindows) {
    if (!identity.image) return true;
    const image = await windowsImage(identity.pid);
    return Boolean(image && image.toLowerCase() === identity.image.toLowerCase());
  }
  if (!identity.startedAt) return true;
  return (await posixStartTime(identity.pid)) === identity.startedAt;
}
