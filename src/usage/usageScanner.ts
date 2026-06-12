import fs from 'node:fs/promises';
import path from 'node:path';
import { configuredWorkspaceStorageDirs, defaultWorkspaceStorageDirs } from '../config.js';
import { compareDateKeys, todayKey } from './dates.js';
import { existingDirectories, findMainLogs } from './discoverLogs.js';
import { parseLogContentWithOptions } from './parseLogContent.js';
import { addTotals, cloneTotals, compareTotals, emptyTotals, sumDailyUsage } from './totals.js';
import type { DailyUsage, LogFileInfo, ParsedLogFile, UsageReport, UsageTotals } from './types.js';

type ModelPricing = {
  batchSize: number;
  inputPrice: number;
  outputPrice: number;
  cachePrice: number;
  contextMax: number;
};

type CachedParsedLog = {
  size: number;
  mtimeMs: number;
  parsed: ParsedLogFile;
};

export class UsageScanner {
  private readonly fileCache = new Map<string, CachedParsedLog>();
  private readonly pricingCache = new Map<string, Map<string, ModelPricing>>();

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
    const parsed = parseLogContentWithOptions(content, {
      resolveModelPricing: asyncModelPricingResolver(await this.modelPricingFor(logFile.filePath)),
    });
    this.fileCache.set(logFile.filePath, {
      size: logFile.size,
      mtimeMs: logFile.mtimeMs,
      parsed,
    });
    return parsed;
  }

  private async modelPricingFor(filePath: string): Promise<Map<string, ModelPricing>> {
    const modelsPath = modelsPathFor(filePath);
    if (!modelsPath) {
      return new Map<string, ModelPricing>();
    }

    const cached = this.pricingCache.get(modelsPath);
    if (cached) {
      return cached;
    }

    try {
      const raw = await fs.readFile(modelsPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown[];
      const pricingByModel = new Map<string, ModelPricing>();

      for (const item of parsed) {
        const record = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : null;
        if (!record) {
          continue;
        }

        const billing = record.billing && typeof record.billing === 'object' ? (record.billing as Record<string, unknown>) : null;
        const tokenPrices = billing?.token_prices && typeof billing.token_prices === 'object'
          ? (billing.token_prices as Record<string, unknown>)
          : null;
        const batchSize = typeof tokenPrices?.batch_size === 'number' ? tokenPrices.batch_size : 1_000_000;

        for (const key of ['default', 'long_context'] as const) {
          const priceRecord = tokenPrices?.[key];
          if (!priceRecord || typeof priceRecord !== 'object' || Array.isArray(priceRecord)) {
            continue;
          }

          const price = priceRecord as Record<string, unknown>;
          const modelPricing: ModelPricing = {
            batchSize,
            inputPrice: typeof price.input_price === 'number' ? price.input_price : 0,
            outputPrice: typeof price.output_price === 'number' ? price.output_price : 0,
            cachePrice: typeof price.cache_price === 'number' ? price.cache_price : 0,
            contextMax: typeof price.context_max === 'number' ? price.context_max : 0,
          };

          const ids = [record.id, record.version].filter((value): value is string => typeof value === 'string' && value.length > 0);
          for (const id of ids) {
            pricingByModel.set(key === 'default' ? id : `${id}#${key}`, modelPricing);
          }
        }
      }

      this.pricingCache.set(modelsPath, pricingByModel);
      return pricingByModel;
    } catch (error) {
      const empty = new Map<string, ModelPricing>();
      this.pricingCache.set(modelsPath, empty);
      return empty;
    }
  }
}

function asyncModelPricingResolver(pricingByModel: Map<string, ModelPricing>) {
  return (modelId: string, promptTokens: number): ModelPricing | null => {
    const candidates = uniqueModelIds(modelId);
    for (const candidate of candidates) {
      const longContext = pricingByModel.get(`${candidate}#long_context`);
      if (longContext && longContext.contextMax > 0 && promptTokens > longContext.contextMax) {
        return longContext;
      }

      const standard = pricingByModel.get(candidate);
      if (standard) {
        if (longContext && standard.contextMax > 0 && promptTokens > standard.contextMax) {
          return longContext;
        }

        return standard;
      }

      if (longContext) {
        return longContext;
      }
    }

    return null;
  };
}

function uniqueModelIds(modelId: string): string[] {
  const strippedDateSuffix = modelId.replace(/-\d{4}-\d{2}-\d{2}$/, '');
  return [...new Set([modelId, strippedDateSuffix])];
}

function modelsPathFor(filePath: string): string | null {
  const normalizedPath = path.normalize(filePath);
  const debugLogsMarker = `${path.sep}GitHub.copilot-chat${path.sep}debug-logs${path.sep}`;
  if (normalizedPath.includes(debugLogsMarker)) {
    return path.join(path.dirname(normalizedPath), 'models.json');
  }

  const chatSessionsMarker = `${path.sep}chatSessions${path.sep}`;
  const chatSessionsIndex = normalizedPath.indexOf(chatSessionsMarker);
  if (chatSessionsIndex < 0) {
    return null;
  }

  const workspaceDir = normalizedPath.slice(0, chatSessionsIndex);
  const sessionId = path.basename(normalizedPath, path.extname(normalizedPath));
  return path.join(workspaceDir, 'GitHub.copilot-chat', 'debug-logs', sessionId, 'models.json');
}