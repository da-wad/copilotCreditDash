# Copilot Usage

A local dashboard for Copilot debug-log usage. It scans VS Code workspace storage for Copilot Chat `main.jsonl` and `chatSessions/*.jsonl` files, plus Copilot CLI session logs under `~/.copilot/session-state/*/events.jsonl`, aggregates usage by day, and serves a Fastify + TypeScript dashboard with today's usage front and center plus a daily history chart.

## Fork Differences From Parent

This fork (`copilotCreditDash`) is based on `OsetEspen/tinyCopilotUsageDash`.

Compared to the parent repository, this fork focuses on MacOS compatibility and cleaner Copilot credit tracking:

- MacOs usage discovery and parsing for current Copilot debug/session log formats, including copilot cli.
- Dashboard refinements centered on daily credit visibility and trend monitoring.
- Development workflow improvements for local iteration (including optional hot reload behavior).

## Run

```bash
pnpm start
```

Open http://localhost:6789.

## Configuration

- `PORT`: HTTP port. Defaults to `6789`.
- `HOST`: HTTP host. Defaults to `127.0.0.1`.
- `REFRESH_MS`: log scan interval in milliseconds. Defaults to `2000`.
- `COPILOT_USAGE_WORKSPACE_STORAGE`: optional path list for workspace storage roots. Defaults include `~/.vscode-server/data/User/workspaceStorage` and common local VS Code storage paths.
- `COPILOT_USAGE_MONTHLY_CREDITS`: monthly credit budget. Defaults to `40000`.
- `COPILOT_USAGE_AVERAGE_WORKDAYS`: average workdays per month. Defaults to `21`.
- `COPILOT_USAGE_DAILY_CREDIT_GUIDE`: soft daily credit guide. Defaults to the monthly budget divided by workdays, rounded to the nearest hundred.

Credits are read from `attrs.copilotUsageNanoAiu` when available, or from newer session metadata such as chat-session details and Copilot CLI `session.shutdown` events. Historical data is limited to the records still present in the current Copilot debug/session logs.

## Development

```bash
pnpm run dev
```

This starts the server in watch mode. When backend files change, the process restarts and connected browser tabs automatically reload.

To disable browser auto-reload in development, set:

```bash
HOT_RELOAD=0 pnpm run dev
```

For type-checking:

```bash
pnpm run check
```
