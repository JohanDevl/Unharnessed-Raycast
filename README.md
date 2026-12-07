# Unharnessed for Raycast

> Launch and watch long-running [Unharnessed](https://github.com/unharnessed-agent/Unharnessed) goals from Raycast.

Unharnessed is a coding agent harness built around a single tool, a persistent Python REPL. It is at its best on long work: goals that span many turns, autonomous runs checked by your own gate commands, and background commands that wake the session when they finish.

This extension makes Raycast the launcher and the monitor for that work. It is **not** another chat UI: the conversation stays in the Unharnessed terminal UI or VS Code panel. To chat with Unharnessed inside Raycast, the existing [Agent Client Protocol](https://www.raycast.com/Yukai/agent-client-protocol) extension can drive `unharnessed --mode acp` directly.

> [!WARNING]
> Unharnessed never asks before running a command. The model's code runs with your user permissions. Only point this extension at folders you are ready to let an agent change, ideally inside a container or a disposable checkout.

## Status

Planning. Nothing is implemented yet. See the project brief for the full design.

## Planned commands

| Command | Raycast mode | What it does |
| --- | --- | --- |
| Start Goal | form | Pick a project folder and an objective, then spawn a detached `unharnessed -p --goal "…" --mode json` run |
| Unharnessed Runs | menu bar | Running and finished runs, goal state, tokens and duration; notifications on complete, blocked or budget limited |
| Resume Session | list | Saved sessions from `~/.unharnessed/sessions`, opened with `unharnessed -r <id>` in the terminal or in VS Code |
| Autonomous Run | form | Objective plus gate commands (`cargo test`, `npm run lint`) and limits, run with `--autonomous` |
| Quick Ask | form + detail | One-shot `-p` question in a chosen folder (lowest priority) |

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
- The menu bar command refreshes every minute and reads the logs; it does not hold a connection to the agent.
- Conversations are handed off to `unharnessed -r <id>` in the terminal, or to VS Code.

## Requirements

- Raycast for macOS
- [Unharnessed](https://github.com/unharnessed-agent/Unharnessed#install) installed (`~/.local/bin/unharnessed` by default)
- [uv](https://docs.astral.sh/uv/), which Unharnessed needs to build its Python kernel
- A provider configured in Unharnessed (subscription sign-in or API key)

## Planned preferences

- Path to the `unharnessed` binary
- Project roots the extension may start runs in
- Default model and reasoning effort
- Terminal app for handoff (Ghostty, iTerm2, Terminal)

## Development

Not scaffolded yet. Once it is:

```bash
npm install
npm run dev
```

## License

MIT
