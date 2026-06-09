const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const PORT = Number.parseInt(process.env.PORT || '6789', 10);
const REFRESH_MS = Number.parseInt(process.env.REFRESH_MS || '2000', 10);
const LOG_FILE_NAME = 'main.jsonl';
const NANO_AIU_PER_CREDIT = 1_000_000_000;

const clients = new Set();
const fileCache = new Map();

let latestSnapshot = emptySnapshot(todayKey());
let latestDateKey = latestSnapshot.dateKey;
let refreshInFlight = false;

function pad2(value) {
  return String(value).padStart(2, '0');
}

function dateKeyFor(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function todayKey() {
  return dateKeyFor(new Date());
}

function emptyTotals() {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
    credits: 0,
    nanoAiu: 0,
    requests: 0,
    parseErrors: 0,
  };
}

function emptySnapshot(dateKey) {
  return {
    dateKey,
    generatedAt: new Date().toISOString(),
    workspaceStorageDirs: [],
    logFiles: 0,
    parsedFiles: 0,
    unreadableFiles: 0,
    ...emptyTotals(),
  };
}

function addTotals(target, source) {
  target.inputTokens += source.inputTokens;
  target.outputTokens += source.outputTokens;
  target.cachedTokens += source.cachedTokens;
  target.credits += source.credits;
  target.nanoAiu += source.nanoAiu;
  target.requests += source.requests;
  target.parseErrors += source.parseErrors;
}

function numberFrom(...values) {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string' && value.trim() !== '') {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }

  return 0;
}

function getTimestamp(record) {
  return numberFrom(record.ts, record.timestamp, record.time, record.attrs?.ts, record.attrs?.timestamp);
}

function isUsageRecord(record, attrs) {
  if (record.type === 'llm_request') {
    return true;
  }

  return [
    attrs.inputTokens,
    attrs.outputTokens,
    attrs.prompt_tokens,
    attrs.completion_tokens,
    attrs.copilotUsageNanoAiu,
    attrs.copilotUsageNanoAIU,
    attrs.copilotUsageAiu,
    attrs.copilotUsageAIU,
  ].some((value) => value !== undefined);
}

function parseUsageLine(line, dateKey) {
  const record = JSON.parse(line);
  const timestamp = getTimestamp(record);

  if (!timestamp || dateKeyFor(new Date(timestamp)) !== dateKey) {
    return null;
  }

  const attrs = record.attrs || {};
  if (!isUsageRecord(record, attrs)) {
    return null;
  }

  const inputTokens = numberFrom(attrs.inputTokens, attrs.input_tokens, attrs.promptTokens, attrs.prompt_tokens);
  const outputTokens = numberFrom(attrs.outputTokens, attrs.output_tokens, attrs.completionTokens, attrs.completion_tokens);
  const cachedTokens = numberFrom(attrs.cachedTokens, attrs.cached_tokens, attrs.cacheReadInputTokens);
  const nanoAiu = numberFrom(attrs.copilotUsageNanoAiu, attrs.copilotUsageNanoAIU, attrs.usageNanoAiu, attrs.usageNanoAIU);
  const directCredits = numberFrom(attrs.copilotUsageAiu, attrs.copilotUsageAIU, attrs.usageAiu, attrs.usageAIU);
  const credits = nanoAiu > 0 ? nanoAiu / NANO_AIU_PER_CREDIT : directCredits;

  if (inputTokens === 0 && outputTokens === 0 && cachedTokens === 0 && credits === 0) {
    return null;
  }

  return {
    inputTokens,
    outputTokens,
    cachedTokens,
    credits,
    nanoAiu: nanoAiu || credits * NANO_AIU_PER_CREDIT,
    requests: 1,
    parseErrors: 0,
  };
}

function parseLogContent(content, dateKey) {
  const totals = emptyTotals();
  const lines = content.split(/\r?\n/);
  const endsWithNewline = /\r?\n$/.test(content);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      continue;
    }

    try {
      const usage = parseUsageLine(line, dateKey);
      if (usage) {
        addTotals(totals, usage);
      }
    } catch (error) {
      const isLastPossiblyPartialLine = !endsWithNewline && index === lines.length - 1;
      if (!isLastPossiblyPartialLine) {
        totals.parseErrors += 1;
      }
    }
  }

  return totals;
}

function configuredWorkspaceStorageDirs() {
  const configured = process.env.COPILOT_USAGE_WORKSPACE_STORAGE || process.env.WORKSPACE_STORAGE_DIR || '';

  if (!configured.trim()) {
    return [];
  }

  return configured
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => path.resolve(entry.replace(/^~(?=$|\/)/, os.homedir())));
}

function defaultWorkspaceStorageDirs() {
  const home = os.homedir();
  return [
    path.join(home, '.vscode-server', 'data', 'User', 'workspaceStorage'),
    path.join(home, '.vscode-server-insiders', 'data', 'User', 'workspaceStorage'),
    path.join(home, '.config', 'Code', 'User', 'workspaceStorage'),
    path.join(home, '.config', 'Code - Insiders', 'User', 'workspaceStorage'),
  ];
}

async function existingDirectories(candidates) {
  const unique = [...new Set(candidates)];
  const existing = [];

  for (const directory of unique) {
    try {
      const stat = await fs.stat(directory);
      if (stat.isDirectory()) {
        existing.push(directory);
      }
    } catch (error) {
      // Missing candidate directories are normal across local and remote VS Code installs.
    }
  }

  return existing;
}

async function findMainLogs(workspaceStorageDirs) {
  const logFiles = [];

  for (const workspaceStorageDir of workspaceStorageDirs) {
    let workspaceEntries;
    try {
      workspaceEntries = await fs.readdir(workspaceStorageDir, { withFileTypes: true });
    } catch (error) {
      continue;
    }

    for (const workspaceEntry of workspaceEntries) {
      if (!workspaceEntry.isDirectory()) {
        continue;
      }

      const debugLogsDir = path.join(workspaceStorageDir, workspaceEntry.name, 'GitHub.copilot-chat', 'debug-logs');
      let sessionEntries;
      try {
        sessionEntries = await fs.readdir(debugLogsDir, { withFileTypes: true });
      } catch (error) {
        continue;
      }

      for (const sessionEntry of sessionEntries) {
        if (!sessionEntry.isDirectory()) {
          continue;
        }

        const mainLog = path.join(debugLogsDir, sessionEntry.name, LOG_FILE_NAME);
        try {
          const stat = await fs.stat(mainLog);
          if (stat.isFile()) {
            logFiles.push({ filePath: mainLog, size: stat.size, mtimeMs: stat.mtimeMs });
          }
        } catch (error) {
          // A session can be created before main.jsonl appears.
        }
      }
    }
  }

  return logFiles.sort((left, right) => left.filePath.localeCompare(right.filePath));
}

async function totalsForFile(logFile, dateKey) {
  const cached = fileCache.get(logFile.filePath);
  if (cached && cached.dateKey === dateKey && cached.size === logFile.size && cached.mtimeMs === logFile.mtimeMs) {
    return cached.totals;
  }

  const content = await fs.readFile(logFile.filePath, 'utf8');
  const totals = parseLogContent(content, dateKey);
  fileCache.set(logFile.filePath, {
    dateKey,
    size: logFile.size,
    mtimeMs: logFile.mtimeMs,
    totals,
  });

  return totals;
}

async function buildSnapshot() {
  const dateKey = todayKey();
  if (dateKey !== latestDateKey) {
    fileCache.clear();
    latestDateKey = dateKey;
  }

  const workspaceStorageDirs = await existingDirectories([
    ...configuredWorkspaceStorageDirs(),
    ...defaultWorkspaceStorageDirs(),
  ]);
  const logFiles = await findMainLogs(workspaceStorageDirs);
  const seenFiles = new Set(logFiles.map((logFile) => logFile.filePath));
  const snapshot = emptySnapshot(dateKey);

  snapshot.workspaceStorageDirs = workspaceStorageDirs;
  snapshot.logFiles = logFiles.length;

  for (const cachedFile of fileCache.keys()) {
    if (!seenFiles.has(cachedFile)) {
      fileCache.delete(cachedFile);
    }
  }

  for (const logFile of logFiles) {
    try {
      const totals = await totalsForFile(logFile, dateKey);
      addTotals(snapshot, totals);
      snapshot.parsedFiles += 1;
    } catch (error) {
      snapshot.unreadableFiles += 1;
    }
  }

  snapshot.generatedAt = new Date().toISOString();
  return snapshot;
}

function sendSse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function broadcastSnapshot() {
  for (const res of clients) {
    sendSse(res, 'usage', latestSnapshot);
  }
}

async function refreshUsage() {
  if (refreshInFlight) {
    return;
  }

  refreshInFlight = true;
  try {
    latestSnapshot = await buildSnapshot();
    broadcastSnapshot();
  } catch (error) {
    latestSnapshot = {
      ...latestSnapshot,
      generatedAt: new Date().toISOString(),
      error: error.message,
    };
    broadcastSnapshot();
  } finally {
    refreshInFlight = false;
  }
}

function html() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Copilot Usage Today</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0b0d10;
      --panel: #151922;
      --panel-2: #10151d;
      --text: #eef4ff;
      --muted: #94a3b8;
      --line: #263041;
      --cyan: #67e8f9;
      --green: #86efac;
      --amber: #fcd34d;
      --red: #fca5a5;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      min-height: 100vh;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      letter-spacing: 0;
      background: var(--bg);
      color: var(--text);
    }

    main {
      width: min(1160px, calc(100vw - 32px));
      min-height: 100vh;
      margin: 0 auto;
      display: grid;
      align-content: center;
      gap: 22px;
      padding: 48px 0;
    }

    header {
      display: flex;
      align-items: end;
      justify-content: space-between;
      gap: 18px;
      border-bottom: 1px solid var(--line);
      padding-bottom: 18px;
    }

    h1 {
      margin: 0;
      font-size: clamp(2rem, 5vw, 4.2rem);
      line-height: 0.95;
      font-weight: 780;
    }

    .meta {
      color: var(--muted);
      text-align: right;
      font-size: 0.95rem;
      line-height: 1.7;
      white-space: nowrap;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
      gap: 14px;
    }

    .metric {
      min-height: 178px;
      display: grid;
      align-content: space-between;
      gap: 24px;
      padding: 22px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: linear-gradient(180deg, var(--panel), var(--panel-2));
    }

    .label {
      color: var(--muted);
      font-size: 0.92rem;
      text-transform: uppercase;
    }

    .value {
      white-space: nowrap;
      font-size: clamp(2rem, 6vw, 4.8rem);
      line-height: 0.95;
      font-weight: 820;
      font-variant-numeric: tabular-nums;
    }

    .input .value {
      color: var(--cyan);
    }

    .output .value {
      color: var(--green);
    }

    .credits .value {
      color: var(--amber);
    }

    footer {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      color: var(--muted);
      font-size: 0.9rem;
      border-top: 1px solid var(--line);
      padding-top: 16px;
    }

    .error {
      color: var(--red);
    }

    @media (max-width: 760px) {
      main {
        align-content: start;
        padding-top: 28px;
      }

      header {
        display: grid;
      }

      .meta {
        text-align: left;
        white-space: normal;
      }

      .grid {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>Copilot Usage Today</h1>
      <div class="meta">
        <div id="date">Today</div>
        <div id="status">Connecting</div>
      </div>
    </header>

    <section class="grid" aria-live="polite">
      <article class="metric input">
        <div class="label">Input Tokens</div>
        <div class="value" id="inputTokens">0</div>
      </article>
      <article class="metric output">
        <div class="label">Output Tokens</div>
        <div class="value" id="outputTokens">0</div>
      </article>
      <article class="metric credits">
        <div class="label">Credits</div>
        <div class="value" id="credits">0.000</div>
      </article>
    </section>

    <footer>
      <span id="requests">0 requests</span>
      <span id="files">0 logs</span>
      <span id="errors"></span>
    </footer>
  </main>

  <script>
    const whole = new Intl.NumberFormat();
    const creditFormat = new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 0,
    });

    const elements = {
      inputTokens: document.getElementById('inputTokens'),
      outputTokens: document.getElementById('outputTokens'),
      credits: document.getElementById('credits'),
      date: document.getElementById('date'),
      status: document.getElementById('status'),
      requests: document.getElementById('requests'),
      files: document.getElementById('files'),
      errors: document.getElementById('errors'),
    };

    function setText(name, text) {
      elements[name].textContent = text;
    }

    function render(snapshot) {
      setText('inputTokens', whole.format(snapshot.inputTokens || 0));
      setText('outputTokens', whole.format(snapshot.outputTokens || 0));
      setText('credits', creditFormat.format(snapshot.credits || 0));
      setText('date', snapshot.dateKey || 'Today');
      setText('status', 'Updated ' + new Date(snapshot.generatedAt).toLocaleTimeString());
      setText('requests', whole.format(snapshot.requests || 0) + ' requests');
      setText('files', whole.format(snapshot.logFiles || 0) + ' logs');

      const problemCount = (snapshot.parseErrors || 0) + (snapshot.unreadableFiles || 0);
      elements.errors.className = problemCount ? 'error' : '';
      setText('errors', problemCount ? whole.format(problemCount) + ' skipped lines/files' : '');
    }

    fetch('/api/usage')
      .then((response) => response.json())
      .then(render)
      .catch(() => setText('status', 'Waiting for stream'));

    const events = new EventSource('/events');
    events.addEventListener('usage', (event) => render(JSON.parse(event.data)));
    events.addEventListener('open', () => setText('status', 'Connected'));
    events.addEventListener('error', () => setText('status', 'Reconnecting'));
  </script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);

  if (url.pathname === '/') {
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    });
    res.end(html());
    return;
  }

  if (url.pathname === '/api/usage') {
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify(latestSnapshot));
    return;
  }

  if (url.pathname === '/events') {
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write(': connected\n\n');
    sendSse(res, 'usage', latestSnapshot);
    clients.add(res);

    req.on('close', () => {
      clients.delete(res);
    });
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, () => {
  refreshUsage();
  setInterval(refreshUsage, REFRESH_MS).unref();
  console.log(`Copilot usage dashboard running at http://localhost:${PORT}`);
});