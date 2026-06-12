import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { LogFileInfo } from './types.js';

export async function existingDirectories(candidates: string[]): Promise<string[]> {
  const unique = [...new Set(candidates)];
  const existing: string[] = [];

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

export type DiscoveredLogs = {
  logFiles: LogFileInfo[];
  duplicateLogFiles: number;
};

async function addLogFileIfPresent(
  logFilesByPath: Map<string, LogFileInfo>,
  filePath: string,
): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      return false;
    }

    if (logFilesByPath.has(filePath)) {
      return true;
    }

    logFilesByPath.set(filePath, { filePath, size: stat.size, mtimeMs: stat.mtimeMs });
    return false;
  } catch (error) {
    return false;
  }
}

async function findCliSessionLogs(sessionStateDir: string, logFilesByPath: Map<string, LogFileInfo>): Promise<number> {
  let duplicateLogFiles = 0;
  let sessionEntries;
  try {
    sessionEntries = await fs.readdir(sessionStateDir, { withFileTypes: true });
  } catch (error) {
    return duplicateLogFiles;
  }

  for (const sessionEntry of sessionEntries) {
    if (!sessionEntry.isDirectory()) {
      continue;
    }

    const eventsLog = path.join(sessionStateDir, sessionEntry.name, 'events.jsonl');
    const isDuplicate = await addLogFileIfPresent(logFilesByPath, eventsLog);
    if (isDuplicate) {
      duplicateLogFiles += 1;
    }
  }

  return duplicateLogFiles;
}

export async function findMainLogs(workspaceStorageDirs: string[]): Promise<DiscoveredLogs> {
  const logFilesByPath = new Map<string, LogFileInfo>();
  let duplicateLogFiles = 0;

  for (const workspaceStorageDir of workspaceStorageDirs) {
    if (path.basename(workspaceStorageDir) === 'session-state') {
      duplicateLogFiles += await findCliSessionLogs(workspaceStorageDir, logFilesByPath);
      continue;
    }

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

        const mainLog = path.join(debugLogsDir, sessionEntry.name, config.logFileName);
        const isDuplicate = await addLogFileIfPresent(logFilesByPath, mainLog);
        if (isDuplicate) {
          duplicateLogFiles += 1;
        }
      }

      const chatSessionsDir = path.join(workspaceStorageDir, workspaceEntry.name, 'chatSessions');
      try {
        sessionEntries = await fs.readdir(chatSessionsDir, { withFileTypes: true });
      } catch (error) {
        continue;
      }

      for (const sessionEntry of sessionEntries) {
        if (!sessionEntry.isFile() || !sessionEntry.name.endsWith('.jsonl')) {
          continue;
        }

        const chatSessionLog = path.join(chatSessionsDir, sessionEntry.name);
        const isDuplicate = await addLogFileIfPresent(logFilesByPath, chatSessionLog);
        if (isDuplicate) {
          duplicateLogFiles += 1;
        }
      }
    }
  }

  return {
    duplicateLogFiles,
    logFiles: [...logFilesByPath.values()].sort((left, right) => left.filePath.localeCompare(right.filePath)),
  };
}