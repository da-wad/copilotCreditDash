import { config } from '../config.js';
import { dateKeyFor } from './dates.js';
import type { UsageTotals } from './types.js';

type JsonRecord = Record<string, unknown>;

export type UsageRecord = UsageTotals & {
  dateKey: string;
};

function asRecord(value: unknown): JsonRecord {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as JsonRecord;
  }

  return {};
}

function numberFrom(...values: unknown[]): number {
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

function getTimestamp(record: JsonRecord, attrs: JsonRecord): number {
  return numberFrom(record.ts, record.timestamp, record.time, attrs.ts, attrs.timestamp);
}

function isUsageRecord(record: JsonRecord, attrs: JsonRecord): boolean {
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

export function parseUsageRecordValue(value: unknown): UsageRecord | null {
  const record = asRecord(value);
  const attrs = asRecord(record.attrs);
  const timestamp = getTimestamp(record, attrs);

  if (!timestamp) {
    return null;
  }

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  if (!isUsageRecord(record, attrs)) {
    return null;
  }

  const inputTokens = numberFrom(attrs.inputTokens, attrs.input_tokens, attrs.promptTokens, attrs.prompt_tokens);
  const outputTokens = numberFrom(attrs.outputTokens, attrs.output_tokens, attrs.completionTokens, attrs.completion_tokens);
  const cachedTokens = numberFrom(attrs.cachedTokens, attrs.cached_tokens, attrs.cacheReadInputTokens);
  const nanoAiu = numberFrom(attrs.copilotUsageNanoAiu, attrs.copilotUsageNanoAIU, attrs.usageNanoAiu, attrs.usageNanoAIU);
  const directCredits = numberFrom(attrs.copilotUsageAiu, attrs.copilotUsageAIU, attrs.usageAiu, attrs.usageAIU);
  const credits = nanoAiu > 0 ? nanoAiu / config.nanoAiuPerCredit : directCredits;

  if (inputTokens === 0 && outputTokens === 0 && cachedTokens === 0 && credits === 0) {
    return null;
  }

  return {
    dateKey: dateKeyFor(date),
    inputTokens,
    outputTokens,
    cachedTokens,
    credits,
    nanoAiu: nanoAiu || credits * config.nanoAiuPerCredit,
    requests: 1,
  };
}

export function parseUsageRecord(line: string): UsageRecord | null {
  return parseUsageRecordValue(JSON.parse(line));
}