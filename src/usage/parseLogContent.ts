import { parseUsageRecord } from './parseUsageRecord.js';
import { addTotals, emptyTotals } from './totals.js';
import type { ParsedLogFile, UsageTotals } from './types.js';

function totalsForDay(days: Map<string, UsageTotals>, dateKey: string): UsageTotals {
  const existing = days.get(dateKey);
  if (existing) {
    return existing;
  }

  const created = emptyTotals();
  days.set(dateKey, created);
  return created;
}

export function parseLogContent(content: string): ParsedLogFile {
  const parsedLogFile: ParsedLogFile = {
    days: new Map<string, UsageTotals>(),
    total: emptyTotals(),
    parseErrors: 0,
  };
  const lines = content.split(/\r?\n/);
  const endsWithNewline = /\r?\n$/.test(content);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      continue;
    }

    try {
      const usage = parseUsageRecord(line);
      if (!usage) {
        continue;
      }

      addTotals(totalsForDay(parsedLogFile.days, usage.dateKey), usage);
      addTotals(parsedLogFile.total, usage);
    } catch (error) {
      const isLastPossiblyPartialLine = !endsWithNewline && index === lines.length - 1;
      if (!isLastPossiblyPartialLine) {
        parsedLogFile.parseErrors += 1;
      }
    }
  }

  return parsedLogFile;
}