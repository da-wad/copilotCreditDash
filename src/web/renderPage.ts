import type { UsageReport } from '../usage/types.js';
import { renderDashboard } from './renderDashboard.js';

type PageOptions = {
  report: UsageReport;
  selectedDateKey: string;
  refreshMs: number;
};

export function renderPage(options: PageOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Copilot Usage</title>
  <link rel="stylesheet" href="/styles.css">
  <script src="/assets/htmx.min.js" defer></script>
</head>
<body>
  ${renderDashboard(options)}
</body>
</html>`;
}