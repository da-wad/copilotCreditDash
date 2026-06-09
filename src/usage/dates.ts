function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function dateKeyFor(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
  return dateKeyFor(new Date());
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function addDays(dateKey: string, amount: number): string {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return dateKeyFor(date);
}

export function compareDateKeys(left: string, right: string): number {
  return left.localeCompare(right);
}

export function fillDateRange(dateKeys: string[]): string[] {
  const validDateKeys = [...new Set(dateKeys.filter(isDateKey))].sort(compareDateKeys);
  if (validDateKeys.length === 0) {
    return [];
  }

  const firstDateKey = validDateKeys[0];
  const lastDateKey = validDateKeys[validDateKeys.length - 1];
  const range: string[] = [];

  for (let dateKey = firstDateKey; dateKey <= lastDateKey; dateKey = addDays(dateKey, 1)) {
    range.push(dateKey);
  }

  return range;
}