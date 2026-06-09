import type { DailyUsage, SanityCheck, UsageTotals } from './types.js';

const CREDIT_EPSILON = 0.000001;

export function emptyTotals(): UsageTotals {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
    credits: 0,
    nanoAiu: 0,
    requests: 0,
  };
}

export function emptyDailyUsage(dateKey: string): DailyUsage {
  return {
    dateKey,
    ...emptyTotals(),
  };
}

export function addTotals(target: UsageTotals, source: UsageTotals): void {
  target.inputTokens += source.inputTokens;
  target.outputTokens += source.outputTokens;
  target.cachedTokens += source.cachedTokens;
  target.credits += source.credits;
  target.nanoAiu += source.nanoAiu;
  target.requests += source.requests;
}

export function cloneTotals(source: UsageTotals): UsageTotals {
  return {
    inputTokens: source.inputTokens,
    outputTokens: source.outputTokens,
    cachedTokens: source.cachedTokens,
    credits: source.credits,
    nanoAiu: source.nanoAiu,
    requests: source.requests,
  };
}

export function sumDailyUsage(days: DailyUsage[]): UsageTotals {
  const total = emptyTotals();
  for (const day of days) {
    addTotals(total, day);
  }
  return total;
}

export function compareTotals(recordTotal: UsageTotals, dailyTotal: UsageTotals): SanityCheck {
  const check = {
    inputTokensDelta: recordTotal.inputTokens - dailyTotal.inputTokens,
    outputTokensDelta: recordTotal.outputTokens - dailyTotal.outputTokens,
    cachedTokensDelta: recordTotal.cachedTokens - dailyTotal.cachedTokens,
    creditsDelta: recordTotal.credits - dailyTotal.credits,
    nanoAiuDelta: recordTotal.nanoAiu - dailyTotal.nanoAiu,
    requestsDelta: recordTotal.requests - dailyTotal.requests,
  };

  return {
    ...check,
    ok:
      check.inputTokensDelta === 0 &&
      check.outputTokensDelta === 0 &&
      check.cachedTokensDelta === 0 &&
      Math.abs(check.creditsDelta) < CREDIT_EPSILON &&
      Math.abs(check.nanoAiuDelta) < CREDIT_EPSILON &&
      check.requestsDelta === 0,
  };
}