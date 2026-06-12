import os from 'node:os';
import path from 'node:path';

function integerFromEnv(name: string, fallback: number): number {
  const rawValue = process.env[name];
  if (!rawValue) {
    return fallback;
  }

  const value = Number.parseInt(rawValue, 10);
  return Number.isFinite(value) ? value : fallback;
}

function booleanFromEnv(name: string, fallback: boolean): boolean {
  const rawValue = process.env[name];
  if (!rawValue) {
    return fallback;
  }

  const normalized = rawValue.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return fallback;
}

function expandHome(entry: string): string {
  return path.resolve(entry.replace(/^~(?=$|\/)/, os.homedir()));
}

const monthlyCreditBudget = integerFromEnv('COPILOT_USAGE_MONTHLY_CREDITS', 40_000);
const averageWorkdaysPerMonth = integerFromEnv('COPILOT_USAGE_AVERAGE_WORKDAYS', 21);
const dailyCreditGuide = integerFromEnv(
  'COPILOT_USAGE_DAILY_CREDIT_GUIDE',
  Math.round(monthlyCreditBudget / averageWorkdaysPerMonth / 100) * 100,
);

export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: integerFromEnv('PORT', 6789),
  refreshMs: integerFromEnv('REFRESH_MS', 2000),
  hotReload: booleanFromEnv('HOT_RELOAD', process.env.NODE_ENV !== 'production'),
  logFileName: 'main.jsonl',
  nanoAiuPerCredit: 1_000_000_000,
  usageBudget: {
    monthlyCreditBudget,
    averageWorkdaysPerMonth,
    dailyCreditGuide,
  },
};

export function configuredWorkspaceStorageDirs(): string[] {
  const configured = process.env.COPILOT_USAGE_WORKSPACE_STORAGE || process.env.WORKSPACE_STORAGE_DIR || '';

  if (!configured.trim()) {
    return [];
  }

  return configured
    .split(path.delimiter)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map(expandHome);
}

export function defaultWorkspaceStorageDirs(): string[] {
  const home = os.homedir();
  return [
    path.join(home, 'Library', 'Application Support', 'Code', 'User', 'workspaceStorage'),
    path.join(home, '.copilot', 'session-state'),
    path.join(home, '.vscode-server', 'data', 'User', 'workspaceStorage'),
    path.join(home, '.vscode-server-insiders', 'data', 'User', 'workspaceStorage'),
    path.join(home, '.config', 'Code', 'User', 'workspaceStorage'),
    path.join(home, '.config', 'Code - Insiders', 'User', 'workspaceStorage'),
    path.join(home, 'AppData', 'Roaming', 'Code', 'User', 'workspaceStorage'),
  ];
}