# Copilot Usage

A local dashboard for Copilot debug-log usage. It scans VS Code workspace storage for Copilot Chat `main.jsonl` files, aggregates usage by day, and serves a Fastify + TypeScript dashboard with today's usage front and center plus a daily history chart.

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

Credits are read from `attrs.copilotUsageNanoAiu`, converted from nano AIU divided by `1,000,000,000`, and rounded to whole credits in the UI. Historical data is limited to the records still present in the current Copilot debug logs.

## Development

```bash
pnpm run check
```