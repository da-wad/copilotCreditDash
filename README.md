# Copilot Usage Today

A tiny local dashboard for today's Copilot debug-log usage. It scans VS Code workspace storage for Copilot Chat `main.jsonl` files, totals today's input tokens, output tokens, and Copilot usage credits, then streams the numbers to a dark UI.

## Run

```bash
npm start
```

Open http://localhost:6789.

## Configuration

- `PORT`: HTTP port. Defaults to `6789`.
- `REFRESH_MS`: log scan interval in milliseconds. Defaults to `2000`.
- `COPILOT_USAGE_WORKSPACE_STORAGE`: optional path list for workspace storage roots. Defaults include `~/.vscode-server/data/User/workspaceStorage` and common local VS Code storage paths.

Credits are read from `attrs.copilotUsageNanoAiu` and displayed as nano AIU divided by `1,000,000,000`.