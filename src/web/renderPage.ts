import type { UsageReport } from '../usage/types.js';
import { renderDashboard } from './renderDashboard.js';

type PageOptions = {
  report: UsageReport;
  selectedDateKey: string;
  selectedMonthKey: string;
  refreshMs: number;
  hotReload: boolean;
};

function renderHotReloadScript(enabled: boolean): string {
  if (!enabled) {
    return '';
  }

  return `<script>
(() => {
  const endpoint = '/__hot';
  let previousServerId = null;

  async function checkServer() {
    try {
      const response = await fetch(endpoint, { cache: 'no-store' });
      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      const nextServerId = typeof payload?.serverId === 'string' ? payload.serverId : null;
      if (!nextServerId) {
        return;
      }

      if (previousServerId === null) {
        previousServerId = nextServerId;
        return;
      }

      if (previousServerId !== nextServerId) {
        window.location.reload();
      }
    } catch {
      // Ignore transient errors while the server is restarting.
    }
  }

  setInterval(checkServer, 900);
  void checkServer();
})();
</script>`;
}

export function renderPage(options: PageOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Copilot Usage</title>
  <link rel="stylesheet" href="/styles.css">
  <script src="/assets/htmx.min.js" defer></script>
  ${renderHotReloadScript(options.hotReload)}
</head>
<body>
  ${renderDashboard(options)}
</body>
</html>`;
}