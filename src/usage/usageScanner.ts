import fs from 'node:fs/promises';
import { configuredWorkspaceStorageDirs, defaultWorkspaceStorageDirs } from '../config.js';
import { compareDateKeys, todayKey } from './dates.js';
import { existingDirectories, findMainLogs } from './discoverLogs.js';
import { parseLogContent } from './parseLogContent.js';
import { addTotals, cloneTotals, compareTotals, emptyTotals, sumDailyUsage } from './totals.js';
import type { DailyUsage, LogFileInfo, ParsedLogFile, UsageReport, UsageTotals } from './types.js';

type CachedParsedLog = {
  size: number;
  mtimeMs: number;
  parsed: ParsedLogFile;
};

export class UsageScanner {
  private readonly fileCache = new Map<string, CachedParsedLog>();

  async scan(): Promise<UsageReport> {
    const workspaceStorageDirs = await existingDirectories([
      ...configuredWorkspaceStorageDirs(),
      ...defaultWorkspaceStorageDirs(),
    ]);
    const { logFiles, duplicateLogFiles } = await findMainLogs(workspaceStorageDirs);
    const seenFiles = new Set(logFiles.map((logFile) => logFile.filePath));
    const daysByKey = new Map<string, UsageTotals>();
    const recordTotal = emptyTotals();
    let parseErrors = 0;
    let parsedFiles = 0;
    let unreadableFiles = 0;

    for (const cachedFile of this.fileCache.keys()) {
      if (!seenFiles.has(cachedFile)) {
        this.fileCache.delete(cachedFile);
      }
    }

    for (const logFile of logFiles) {
      try {
        const parsed = await this.parseFile(logFile);
        parsedFiles += 1;
        parseErrors += parsed.parseErrors;
        addTotals(recordTotal, parsed.total);

        for (const [dateKey, totals] of parsed.days) {
          const existing = daysByKey.get(dateKey);
          if (existing) {
            addTotals(existing, totals);
          } else {
            daysByKey.set(dateKey, cloneTotals(totals));
          }
        }
      } catch (error) {
        unreadableFiles += 1;
      }
    }

    const days: DailyUsage[] = [...daysByKey.entries()]
      .map(([dateKey, totals]) => ({ dateKey, ...cloneTotals(totals) }))
      .sort((left, right) => compareDateKeys(left.dateKey, right.dateKey));
    const dailyTotal = sumDailyUsage(days);

    return {
      generatedAt: new Date().toISOString(),
      todayKey: todayKey(),
      workspaceStorageDirs,
      logFiles: logFiles.length,
      parsedFiles,
      unreadableFiles,
      duplicateLogFiles,
      parseErrors,
      days,
      total: recordTotal,
      sanityCheck: compareTotals(recordTotal, dailyTotal),
    };
  }

  private async parseFile(logFile: LogFileInfo): Promise<ParsedLogFile> {
    const cached = this.fileCache.get(logFile.filePath);
    if (cached && cached.size === logFile.size && cached.mtimeMs === logFile.mtimeMs) {
      return cached.parsed;
    }

    const content = await fs.readFile(logFile.filePath, 'utf8');
    const parsed = parseLogContent(content);
    this.fileCache.set(logFile.filePath, {
      size: logFile.size,
      mtimeMs: logFile.mtimeMs,
      parsed,
    });
    return parsed;
  }
}