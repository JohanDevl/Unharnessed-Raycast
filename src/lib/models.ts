import { execFile } from "child_process";
import { getSettings } from "@/lib/preferences";
import { getSpawnEnv } from "@/lib/shell-env";

/** A model Unharnessed can use now: one from a provider you are logged in to. */
export interface ModelInfo {
  provider: string;
  id: string;
  /** `provider/id`, the form `--model` accepts. */
  value: string;
  context?: string;
  thinking: boolean;
}

/**
 * Reads the table `unharnessed model list` prints:
 * `provider  model  context  max-out  thinking  images`, one model per line after the header.
 */
export function parseModelList(output: string): ModelInfo[] {
  const lines = output.split(/\r?\n/).map((line) => line.trim().split(/\s+/));
  // Without a provider logged in, the command prints a sentence instead of the table.
  const header = lines.findIndex((cells) => cells[0] === "provider" && cells[1] === "model");
  if (header === -1) return [];
  const models: ModelInfo[] = [];
  for (const [provider, id, context, , thinking] of lines.slice(header + 1)) {
    if (!provider || !id) continue;
    models.push({ provider, id, value: `${provider}/${id}`, context, thinking: thinking === "yes" });
  }
  return models;
}

/** The models of every provider Unharnessed is logged in to, from `unharnessed model list`. */
export async function listModels(): Promise<ModelInfo[]> {
  const { binary } = getSettings();
  const env = await getSpawnEnv();
  const output = await new Promise<string>((resolve, reject) => {
    execFile(binary, ["model", "list"], { env, timeout: 15_000, windowsHide: true }, (error, stdout) =>
      error ? reject(new Error(`Could not list models: ${error.message}`)) : resolve(stdout),
    );
  });
  return parseModelList(output);
}

/** Models keyed by provider, in list order. */
export function groupByProvider(models: ModelInfo[]): Map<string, ModelInfo[]> {
  const groups = new Map<string, ModelInfo[]>();
  for (const model of models) groups.set(model.provider, [...(groups.get(model.provider) ?? []), model]);
  return groups;
}
