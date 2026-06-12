import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import Fastify from 'fastify';
import { config } from './config.js';
import { UsageScanner } from './usage/usageScanner.js';
import { UsageStore } from './usage/usageStore.js';
import { renderDashboard, selectedDateFromQuery, selectedMonthFromQuery } from './web/renderDashboard.js';
import { renderPage } from './web/renderPage.js';
import { styles } from './web/styles.js';

type DayQuery = {
  day?: string;
  month?: string;
};

const require = createRequire(import.meta.url);
const htmxPath = require.resolve('htmx.org/dist/htmx.min.js');
const app = Fastify({ logger: false });
const store = new UsageStore(new UsageScanner());
const serverId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

let htmxScript: string | null = null;

function isHtmxRequest(request: { headers: Record<string, string | string[] | undefined> }): boolean {
  return request.headers['hx-request'] === 'true';
}

async function getHtmxScript(): Promise<string> {
  if (!htmxScript) {
    htmxScript = await fs.readFile(htmxPath, 'utf8');
  }

  return htmxScript;
}

app.get<{ Querystring: DayQuery }>('/', async (request, reply) => {
  const report = await store.getReport();
  const selectedDateKey = selectedDateFromQuery(request.query.day, report);
  const selectedMonthKey = selectedMonthFromQuery(request.query.month, selectedDateKey, report.todayKey);
  reply.type('text/html; charset=utf-8').header('cache-control', 'no-store');
  return renderPage({ report, selectedDateKey, selectedMonthKey, refreshMs: config.refreshMs, hotReload: config.hotReload });
});

app.get<{ Querystring: DayQuery }>('/dashboard', async (request, reply) => {
  const report = await store.getReport();
  const selectedDateKey = selectedDateFromQuery(request.query.day, report);
  const selectedMonthKey = selectedMonthFromQuery(request.query.month, selectedDateKey, report.todayKey);
  reply.type('text/html; charset=utf-8').header('cache-control', 'no-store');

  if (isHtmxRequest(request)) {
    return renderDashboard({ report, selectedDateKey, selectedMonthKey, refreshMs: config.refreshMs });
  }

  return renderPage({ report, selectedDateKey, selectedMonthKey, refreshMs: config.refreshMs, hotReload: config.hotReload });
});

app.get('/__hot', async (request, reply) => {
  reply.header('cache-control', 'no-store');
  return { serverId };
});

app.get('/api/usage', async (request, reply) => {
  const report = await store.getReport();
  reply.header('cache-control', 'no-store');
  return report;
});

app.get('/styles.css', async (request, reply) => {
  reply.type('text/css; charset=utf-8').header('cache-control', 'no-store');
  return styles;
});

app.get('/assets/htmx.min.js', async (request, reply) => {
  reply.type('application/javascript; charset=utf-8').header('cache-control', 'public, max-age=86400');
  return getHtmxScript();
});

await store.refresh();
setInterval(() => {
  void store.refresh();
}, config.refreshMs).unref();

await app.listen({ port: config.port, host: config.host });
console.log(`Copilot usage dashboard running at http://localhost:${config.port}`);