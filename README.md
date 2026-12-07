# Unharnessed for Raycast

> Launch and watch long-running [Unharnessed](https://github.com/unharnessed-agent/Unharnessed) goals from Raycast.

Unharnessed is a coding agent harness built around a single tool, a persistent Python REPL. It is at its best on long work: goals that span many turns, autonomous runs checked by your own gate commands, and background commands that wake the session when they finish.

This extension makes Raycast the launcher and the monitor for that work. It is **not** another chat UI: the conversation stays in the Unharnessed terminal UI or VS Code panel. To chat with Unharnessed inside Raycast, the existing [Agent Client Protocol](https://www.raycast.com/Yukai/agent-client-protocol) extension can drive `unharnessed --mode acp` directly.

> [!WARNING]
> Unharnessed never asks before running a command. The model's code runs with your user permissions. Runs execute directly on your machine: the extension only starts them inside the project roots you allow, and asks for confirmation before each one. Only allow folders you are ready to let an agent change.

## Status

Planning. Nothing is implemented yet. See the project brief for the full design.

## Planned commands

| Command | Raycast mode | Platforms | What it does |
| --- | --- | --- | --- |
| Start Goal | form | macOS, Windows | Pick a project folder and an objective, then spawn a detached `unharnessed -p --goal "…" --mode json` run |
| Unharnessed Runs | list | macOS, Windows | Running and finished runs, goal state, tokens and duration; kill, open log, resume |
| Runs in Menu Bar | menu bar | macOS only | The same runs at a glance, with notifications on complete, blocked or budget limited |
| Resume Session | list | macOS, Windows | Saved sessions from `~/.unharnessed/sessions`, opened with `unharnessed -r <id>` in the terminal or in VS Code |
| Autonomous Run | form | macOS, Windows | Objective plus gate commands (`cargo test`, `npm run lint`) and limits, run with `--autonomous` |
| Quick Ask | form + detail | macOS, Windows | One-shot `-p` question in a chosen folder (lowest priority) |

## Planned AI tools

Raycast AI can start and follow runs through these tools, for example *"@unharnessed start a goal in radarr-raycast: migrate the tests to vitest"* or *"@unharnessed where is my goal on Klef?"*.

| Tool | What it does | Confirmation |
| --- | --- | --- |
| `start-goal` | Starts a detached goal in an allowed project folder and returns the run id | Required |
| `start-autonomous-run` | Same, with gate commands and limits (`--autonomous`) | Required |
| `list-runs` | Lists running and finished runs with their goal state | None (read-only) |
| `get-run-status` | Returns one run's state, tokens used and last message or block reason | None (read-only) |
| `list-sessions` | Lists recent sessions, optionally filtered by project | None (read-only) |

- Every tool that starts a run asks for confirmation, showing the folder, objective and model. Since Unharnessed never asks before running a command, this is the only gate.
- Tools return at once: they spawn the run detached and hand back its id, without waiting for it to finish.
- The project-root allow-list applies to tools as it does to the forms.

## How it works

```text
Raycast extension                 Run registry (disk)            unharnessed -p --mode json
┌──────────────────────┐ record  ┌──────────────────────┐ events ┌──────────────────────────┐
│ Start Goal / Auto    │───────▶ │ runs.json (PID, goal)│ ◀───── │ detached process,        │
│                      │──────────── spawn detached ───────────▶ │ survives Raycast closing │
│ Unharnessed Runs     │─ poll ▶ │ one event log / run  │        └──────────────────────────┘
│ Resume Session       │─ read ▶ ~/.unharnessed/sessions ── open ▶ Terminal or VS Code
└──────────────────────┘
```

- Runs are spawned **detached**, with their output written to a log file. Raycast stops a command's process when its window closes, so the extension never owns a run.
- The run list and the menu bar read the logs; neither holds a connection to the agent. The menu bar refreshes every minute.
- Every goal gets a token budget (`--goal-token-budget`), 2,000,000 by default.
- Conversations are handed off to `unharnessed -r <id>` in the terminal, or to VS Code.

## Platforms

The extension targets macOS and Windows. Raycast for Windows has no menu bar commands, so on Windows runs are followed from the Unharnessed Runs list.

| | macOS | Windows |
| --- | --- | --- |
| `unharnessed` binary | `~/.local/bin/unharnessed` | `%LOCALAPPDATA%\unharnessed\current\unharnessed.exe` |
| Sessions | `~/.unharnessed/sessions` | `%USERPROFILE%\.unharnessed\sessions` |
| Default project root | `~/Developer` | `%USERPROFILE%\Developer` |
| Default terminal | Ghostty | Windows Terminal |
| Run monitor | menu bar and list | list |

## Requirements

- Raycast for macOS or Windows
- [Unharnessed](https://github.com/unharnessed-agent/Unharnessed#install) installed
- [uv](https://docs.astral.sh/uv/), which Unharnessed needs to build its Python kernel
- A provider configured in Unharnessed (subscription sign-in or API key)

## Planned preferences

| Preference | Default |
| --- | --- |
| Path to the `unharnessed` binary | see [Platforms](#platforms) |
| Project roots the extension may start runs in | `~/Developer` (`%USERPROFILE%\Developer` on Windows) |
| Default model and reasoning effort | Unharnessed's own defaults |
| Goal token budget | 2,000,000 tokens |
| Terminal app for handoff | Ghostty on macOS (iTerm2, Terminal, Warp), Windows Terminal on Windows (PowerShell) |

## Development

Not scaffolded yet. Once it is:

```bash
npm install
npm run dev
```

## License

MIT
