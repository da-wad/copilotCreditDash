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

export async function findMainLogs(workspaceStorageDirs: string[]): Promise<DiscoveredLogs> {
  const logFilesByPath = new Map<string, LogFileInfo>();
  let duplicateLogFiles = 0;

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

        const mainLog = path.join(debugLogsDir, sessionEntry.name, config.logFileName);
        try {
          const stat = await fs.stat(mainLog);
          if (!stat.isFile()) {
            continue;
          }

          if (logFilesByPath.has(mainLog)) {
            duplicateLogFiles += 1;
            continue;
          }

          logFilesByPath.set(mainLog, { filePath: mainLog, size: stat.size, mtimeMs: stat.mtimeMs });
        } catch (error) {
          // A session can be created before main.jsonl appears.
        }
      }
    }
  }

  return {
    duplicateLogFiles,
    logFiles: [...logFilesByPath.values()].sort((left, right) => left.filePath.localeCompare(right.filePath)),
  };
}