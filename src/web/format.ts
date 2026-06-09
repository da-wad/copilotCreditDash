import type { DailyUsage, UsageTotals } from '../usage/types.js';

const wholeNumber = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
});

const creditNumber = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
});

const percentNumber = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
  style: 'percent',
});

export function formatWhole(value: number): string {
  return wholeNumber.format(value);
}

export function formatCredits(value: number): string {
  return creditNumber.format(Math.round(value));
}

export function formatPercent(value: number): string {
  return percentNumber.format(value);
}

export function totalTokens(day: UsageTotals): number {
  return day.inputTokens + day.outputTokens + day.cachedTokens;
}

export function displayDate(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function shortDate(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function describeDay(day: DailyUsage): string {
  return `${displayDate(day.dateKey)}: ${formatCredits(day.credits)} credits, ${formatWhole(day.inputTokens)} input tokens, ${formatWhole(day.outputTokens)} output tokens`;
}