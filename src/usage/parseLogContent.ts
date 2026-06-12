import { parseUsageRecordValue } from './parseUsageRecord.js';
import { addTotals, emptyTotals } from './totals.js';
import type { ParsedLogFile, UsageTotals } from './types.js';

type JsonRecord = Record<string, unknown>;

type ModelPricing = {
  batchSize: number;
  inputPrice: number;
  outputPrice: number;
  cachePrice: number;
  contextMax: number;
};

type ParseLogOptions = {
  resolveModelPricing?: (modelId: string, promptTokens: number) => ModelPricing | null;
};

type ChatSessionState = {
  nextRequestIndex: number;
  requestTimestamps: Map<number, number>;
  countedRequests: Set<number>;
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

function rememberRequests(state: ChatSessionState, requests: unknown[]): void {
  for (const request of requests) {
    const requestRecord = asRecord(request);
    const timestamp = numberFrom(requestRecord.timestamp, requestRecord.ts);
    if (timestamp) {
      state.requestTimestamps.set(state.nextRequestIndex, timestamp);
    }

    state.nextRequestIndex += 1;
  }
}

function stringFrom(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') {
      return value.trim();
    }
  }

  return '';
}

function creditsFromDetails(details: unknown): number {
  if (typeof details !== 'string') {
    return 0;
  }

  const match = details.match(/([0-9]+(?:\.[0-9]+)?)\s+credits?/i);
  return match ? numberFrom(match[1]) : 0;
}

function inferCachedTokens(
  inputTokens: number,
  outputTokens: number,
  credits: number,
  pricing: ModelPricing | null,
): number {
  if (!pricing || inputTokens <= 0 || credits <= 0) {
    return 0;
  }

  const uncachedCost = (inputTokens * pricing.inputPrice + outputTokens * pricing.outputPrice) / pricing.batchSize;
  const cacheDiscountPerToken = (pricing.inputPrice - pricing.cachePrice) / pricing.batchSize;
  if (cacheDiscountPerToken <= 0 || uncachedCost <= credits) {
    return 0;
  }

  const estimatedCachedTokens = Math.round((uncachedCost - credits) / cacheDiscountPerToken);
  return Math.max(0, Math.min(inputTokens, estimatedCachedTokens));
}

function creditsFromPricing(inputTokens: number, outputTokens: number, cachedTokens: number, pricing: ModelPricing | null): number {
  if (!pricing) {
    return 0;
  }

  const uncachedInputTokens = Math.max(0, inputTokens - cachedTokens);
  return (
    uncachedInputTokens * pricing.inputPrice +
    cachedTokens * pricing.cachePrice +
    outputTokens * pricing.outputPrice
  ) / pricing.batchSize;
}

function parseChatSessionUsage(entry: unknown, state: ChatSessionState, options: ParseLogOptions) {
  const record = asRecord(entry);
  const kind = record.kind;

  if (kind === 0) {
    const snapshot = asRecord(record.v);
    const requests = Array.isArray(snapshot.requests) ? snapshot.requests : [];
    if (requests.length > 0) {
      state.nextRequestIndex = 0;
      rememberRequests(state, requests);
    }
    return null;
  }

  const keyPath = Array.isArray(record.k) ? record.k : [];
  if (kind === 2 && keyPath.length === 1 && keyPath[0] === 'requests' && Array.isArray(record.v)) {
    rememberRequests(state, record.v);
    return null;
  }

  if (kind !== 1 || keyPath.length !== 3 || keyPath[0] !== 'requests' || keyPath[2] !== 'result') {
    return null;
  }

  const requestIndex = keyPath[1];
  if (typeof requestIndex !== 'number' || state.countedRequests.has(requestIndex)) {
    return null;
  }

  const timestamp = state.requestTimestamps.get(requestIndex);
  if (!timestamp) {
    return null;
  }

  const result = asRecord(record.v);
  const metadata = asRecord(result.metadata);
  const inputTokens = numberFrom(metadata.promptTokens, metadata.inputTokens, metadata.input_tokens);
  const outputTokens = numberFrom(metadata.outputTokens, metadata.output_tokens, metadata.completionTokens, metadata.completion_tokens);
  const modelId = stringFrom(
    metadata.resolvedModel,
    asRecord(metadata.selectedModel).id,
    asRecord(metadata.selectedModel).identifier,
    asRecord(Array.isArray(metadata.toolCallRounds) ? metadata.toolCallRounds[0] : {}).modelId,
  );
  const pricing = modelId ? options.resolveModelPricing?.(modelId, inputTokens) ?? null : null;
  const explicitCachedTokens = numberFrom(
    metadata.cachedTokens,
    metadata.cached_tokens,
    metadata.cacheReadInputTokens,
    asRecord(result).cachedTokens,
    asRecord(result).cacheReadInputTokens,
  );
  const explicitCredits = numberFrom(
    metadata.copilotUsageAiu,
    metadata.copilotUsageAIU,
    metadata.usageAiu,
    metadata.usageAIU,
    metadata.credits,
  );
  const detailCredits = creditsFromDetails(result.details);
  const credits = explicitCredits || detailCredits;
  const cachedTokens = explicitCachedTokens || inferCachedTokens(inputTokens, outputTokens, credits, pricing);
  const fallbackCredits = creditsFromPricing(inputTokens, outputTokens, cachedTokens, pricing);
  const usage = parseUsageRecordValue({
    ts: timestamp,
    type: 'llm_request',
    attrs: {
      ...metadata,
      promptTokens: inputTokens,
      outputTokens,
      cachedTokens,
      copilotUsageAiu: credits || fallbackCredits,
    },
  });

  if (usage) {
    state.countedRequests.add(requestIndex);
  }

  return usage;
}

function parseCliShutdownUsage(entry: unknown) {
  const record = asRecord(entry);
  if (record.type !== 'session.shutdown') {
    return null;
  }

  const timestamp = typeof record.timestamp === 'string' ? Date.parse(record.timestamp) : numberFrom(record.timestamp);
  if (!timestamp || Number.isNaN(timestamp)) {
    return null;
  }

  const data = asRecord(record.data);
  const modelMetrics = asRecord(data.modelMetrics);
  let inputTokens = 0;
  let outputTokens = 0;
  let cachedTokens = 0;
  let requests = 0;

  for (const metrics of Object.values(modelMetrics)) {
    const metricRecord = asRecord(metrics);
    const usage = asRecord(metricRecord.usage);
    const requestInfo = asRecord(metricRecord.requests);
    inputTokens += numberFrom(usage.inputTokens);
    outputTokens += numberFrom(usage.outputTokens);
    cachedTokens += numberFrom(usage.cacheReadTokens);
    requests += numberFrom(requestInfo.count);
  }

  if (inputTokens === 0 && outputTokens === 0 && cachedTokens === 0) {
    const tokenDetails = asRecord(data.tokenDetails);
    inputTokens = numberFrom(asRecord(tokenDetails.input).tokenCount);
    outputTokens = numberFrom(asRecord(tokenDetails.output).tokenCount);
    cachedTokens = numberFrom(asRecord(tokenDetails.cache_read).tokenCount);
  }

  const credits = numberFrom(data.totalNanoAiu) / 1_000_000_000;
  if (inputTokens === 0 && outputTokens === 0 && cachedTokens === 0 && credits === 0) {
    return null;
  }

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return {
    dateKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
    inputTokens,
    outputTokens,
    cachedTokens,
    credits,
    nanoAiu: numberFrom(data.totalNanoAiu),
    requests,
  };
}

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
  return parseLogContentWithOptions(content, {});
}

export function parseLogContentWithOptions(content: string, options: ParseLogOptions): ParsedLogFile {
  const parsedLogFile: ParsedLogFile = {
    days: new Map<string, UsageTotals>(),
    total: emptyTotals(),
    parseErrors: 0,
  };
  const chatSessionState: ChatSessionState = {
    nextRequestIndex: 0,
    requestTimestamps: new Map<number, number>(),
    countedRequests: new Set<number>(),
  };
  const lines = content.split(/\r?\n/);
  const endsWithNewline = /\r?\n$/.test(content);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      continue;
    }

    try {
      const parsedLine = JSON.parse(line);
      const usage =
        parseUsageRecordValue(parsedLine) ??
        parseChatSessionUsage(parsedLine, chatSessionState, options) ??
        parseCliShutdownUsage(parsedLine);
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