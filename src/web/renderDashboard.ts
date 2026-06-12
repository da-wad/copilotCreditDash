import { addDays, isDateKey } from '../usage/dates.js';
import { emptyDailyUsage } from '../usage/totals.js';
import type { DailyUsage, UsageReport } from '../usage/types.js';
import { config } from '../config.js';
import { describeDay, displayDate, formatCredits, formatPercent, formatWhole, shortDate, totalTokens } from './format.js';
import { attribute, escapeHtml } from './html.js';

type DashboardOptions = {
  report: UsageReport;
  selectedDateKey: string;
  selectedMonthKey: string;
  refreshMs: number;
};

export function selectedDateFromQuery(value: unknown, report: UsageReport): string {
  if (isDateKey(value)) {
    return value;
  }

  return report.todayKey;
}

function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value);
}

function monthKeyFromDate(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function selectedMonthFromQuery(value: unknown, selectedDateKey: string, todayKey: string): string {
  const latestMonthKey = monthKeyFromDate(todayKey);

  if (isMonthKey(value)) {
    return value <= latestMonthKey ? value : latestMonthKey;
  }

  return monthKeyFromDate(selectedDateKey);
}

function daysByKey(report: UsageReport): Map<string, DailyUsage> {
  return new Map(report.days.map((day) => [day.dateKey, day]));
}

function dailyUsageFor(report: UsageReport, dateKey: string): DailyUsage {
  return daysByKey(report).get(dateKey) || emptyDailyUsage(dateKey);
}

function displayMonth(monthKey: string): string {
  return new Date(`${monthKey}-01T00:00:00`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

function monthUsageFor(report: UsageReport, dateKey: string): DailyUsage {
  const monthKey = dateKey.slice(0, 7);
  const total = emptyDailyUsage(monthKey);

  for (const day of report.days) {
    if (day.dateKey.startsWith(`${monthKey}-`)) {
      total.inputTokens += day.inputTokens;
      total.outputTokens += day.outputTokens;
      total.cachedTokens += day.cachedTokens;
      total.credits += day.credits;
      total.nanoAiu += day.nanoAiu;
      total.requests += day.requests;
    }
  }

  return total;
}

function weekStartFor(dateKey: string): string {
  const dayOfWeek = new Date(`${dateKey}T00:00:00`).getDay();
  const offsetFromMonday = (dayOfWeek + 6) % 7;
  return addDays(dateKey, -offsetFromMonday);
}

function addMonths(monthKey: string, amount: number): string {
  const [year, month] = monthKey.split('-').map((value) => Number.parseInt(value, 10));
  const date = new Date(year, month - 1 + amount, 1);
  const monthPart = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${monthPart}`;
}

type ChartCell = {
  day: DailyUsage;
  inMonth: boolean;
  isFuture: boolean;
};

function chartWeeks(report: UsageReport, monthKey: string): ChartCell[][] {
  const dayMap = daysByKey(report);
  const monthStart = `${monthKey}-01`;
  const [year, month] = monthKey.split('-').map((value) => Number.parseInt(value, 10));
  const monthEnd = `${monthKey}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
  const firstWeekStart = weekStartFor(monthStart);
  const lastVisibleDateKey = monthEnd < report.todayKey ? monthEnd : report.todayKey;
  const lastWeekStart = weekStartFor(lastVisibleDateKey);
  const weeks: ChartCell[][] = [];

  for (let weekStart = firstWeekStart; weekStart <= lastWeekStart; weekStart = addDays(weekStart, 7)) {
    const week = Array.from({ length: 7 }, (_, offset) => {
      const dateKey = addDays(weekStart, offset);
      const inMonth = dateKey.startsWith(`${monthKey}-`);
      const isFuture = dateKey > report.todayKey;
      return {
        day: dayMap.get(dateKey) || emptyDailyUsage(dateKey),
        inMonth,
        isFuture,
      };
    });

    weeks.push(week);
  }

  return weeks;
}

function historyHref(dateKey: string, monthKey: string): string {
  return `/?day=${encodeURIComponent(dateKey)}&month=${encodeURIComponent(monthKey)}`;
}

function dashboardHref(dateKey: string, monthKey: string): string {
  return `/dashboard?day=${encodeURIComponent(dateKey)}&month=${encodeURIComponent(monthKey)}`;
}

function creditRatio(day: DailyUsage): number {
  if (config.usageBudget.dailyCreditGuide <= 0) {
    return 0;
  }

  return day.credits / config.usageBudget.dailyCreditGuide;
}

function dayBarClassFor(day: DailyUsage): string {
  const ratio = creditRatio(day);

  if (ratio >= 1) {
    return 'budget-over';
  }

  if (ratio >= 0.6) {
    return 'budget-near';
  }

  return 'budget-under';
}

function monthlyCreditRatio(day: DailyUsage): number {
  if (config.usageBudget.monthlyCreditBudget <= 0) {
    return 0;
  }

  return day.credits / config.usageBudget.monthlyCreditBudget;
}

function monthlyBudgetClassFor(day: DailyUsage): string {
  const ratio = monthlyCreditRatio(day);

  if (ratio >= 1) {
    return 'budget-over';
  }

  if (ratio >= 0.85) {
    return 'budget-near';
  }

  return 'budget-under';
}

function cacheHitRatio(day: DailyUsage): number {
  if (day.inputTokens <= 0) {
    return 0;
  }

  return Math.min(day.cachedTokens / day.inputTokens, 1);
}

function renderStat(label: string, value: string, className = ''): string {
  return `
    <article class="stat-card ${attribute(className)}">
      <div class="stat-label">${escapeHtml(label)}</div>
      <div class="stat-value">${escapeHtml(value)}</div>
    </article>`;
}

function renderCreditHero(day: DailyUsage): string {
  const dayBudgetClass = dayBarClassFor(day);
  const dayRatio = creditRatio(day);
  const dayBudgetFill = Math.min(Math.round(dayRatio * 100), 100);
  const dayBudgetUsed = `${formatCredits(day.credits)}/${formatCredits(config.usageBudget.dailyCreditGuide)} credits used`;
  const dayBudgetUsedPercent = `${formatPercent(dayRatio)} credits used`;
 
  return `
    <article class="credit-hero">
      <div class="credit-day-panel ${attribute(dayBudgetClass)}">
        <div class="stat-label">Daily credits used</div>
        <div class="credit-value">${escapeHtml(formatCredits(day.credits))}</div>
        <div class="budget-block credit-day-budget">
          <div class="budget-track" aria-label="${attribute(dayBudgetUsed)}">
            <span class="budget-fill" style="--budget-fill: ${dayBudgetFill}%" aria-hidden="true"></span>
            <span class="budget-status budget-status-default">${escapeHtml(dayBudgetUsedPercent)}</span>
            <span class="budget-status budget-status-hover" aria-hidden="true">${escapeHtml(dayBudgetUsed)}</span>
          </div>
          <p class="credit-day-guide">${escapeHtml(formatCredits(config.usageBudget.dailyCreditGuide))} daily guide limit</p>
        </div>
      </div>
    </article>`;
}

function renderMonthlyLimit(month: DailyUsage): string {
  const monthRatio = monthlyCreditRatio(month);
  const monthBudgetClass = monthlyBudgetClassFor(month);
  const monthBudgetFill = Math.min(Math.round(monthRatio * 100), 100);
  const monthBudgetUsed = `${formatCredits(month.credits)}/${formatCredits(config.usageBudget.monthlyCreditBudget)} credits used`;
  const monthBudgetUsedPercent = `${formatPercent(monthRatio)} credits used`;

  return `
    <article class="credit-month-panel ${attribute(monthBudgetClass)}">
      <div class="stat-label">Montly credits used</div>
      <div class="credit-value">${escapeHtml(formatCredits(month.credits))}</div>
      <div class="budget-block credit-month-budget">
        <div class="budget-track" aria-label="${attribute(monthBudgetUsed)}">
          <span class="budget-fill" style="--budget-fill: ${monthBudgetFill}%" aria-hidden="true"></span>
          <span class="budget-status budget-status-default">${escapeHtml(monthBudgetUsedPercent)}</span>
          <span class="budget-status budget-status-hover" aria-hidden="true">${escapeHtml(monthBudgetUsed)}</span>
        </div>
        <p class="credit-day-guide">${escapeHtml(formatWhole(config.usageBudget.monthlyCreditBudget))} monthly limit - ${escapeHtml(formatWhole(config.usageBudget.averageWorkdaysPerMonth))} average workdays</p>
      </div>
    </article>`;
}

function renderChart(report: UsageReport, selectedDateKey: string, selectedMonthKey: string): string {
  const weeks = chartWeeks(report, selectedMonthKey);
  const visibleDays = weeks.flat().filter((cell) => cell.inMonth && !cell.isFuture).map((cell) => cell.day);
  const maxCredits = Math.max(0, ...visibleDays.map((day) => day.credits));
  const useCredits = maxCredits > 0;
  const maxValue = useCredits ? maxCredits : Math.max(0, ...visibleDays.map(totalTokens));
  const metricLabel = useCredits ? 'credits' : 'tokens';
  const previousMonthKey = addMonths(selectedMonthKey, -1);
  const nextMonthKey = addMonths(selectedMonthKey, 1);
  const currentMonthKey = monthKeyFromDate(report.todayKey);
  const canAdvanceMonth = nextMonthKey <= currentMonthKey;
  const previousMonthHref = historyHref(selectedDateKey, previousMonthKey);
  const nextMonthHref = historyHref(selectedDateKey, nextMonthKey);
  const monthPickerId = 'history-month-picker';
  const dayHeader = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    .map((dayName) => `<span>${escapeHtml(dayName)}</span>`)
    .join('');

  const weekRows = weeks
    .map((week) => {
      const weekLabel = `Week of ${displayDate(week[0].day.dateKey)} through ${displayDate(week[6].day.dateKey)}`;
      const bars = week.map((cell) => {
      if (!cell.inMonth || cell.isFuture) {
        return `<span class="chart-day chart-day-empty" aria-hidden="true">
          <span class="bar-track"></span>
          <span class="bar-date">00/00</span>
          <span class="bar-value">0.0</span>
        </span>`;
      }

      const day = cell.day;
      const value = useCredits ? day.credits : totalTokens(day);
      const height = maxValue > 0 && value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
      const creditPercent = creditRatio(day);
      const dayCreditPercent = formatPercent(creditPercent);
      const barFillPercent = Math.min(Math.round(creditPercent * 100), 100);
      const dayBarClass = dayBarClassFor(day);
      const isSelected = day.dateKey === selectedDateKey;
      const isToday = day.dateKey === report.todayKey;
      const href = historyHref(day.dateKey, selectedMonthKey);
      const dashboardRequestHref = dashboardHref(day.dateKey, selectedMonthKey);
      const percentDisplay = `<span class="bar-percent ${attribute(dayBarClass)}">${escapeHtml(dayCreditPercent)}</span>`;
      const classes = ['chart-day', dayBarClass, isSelected ? 'selected' : '', isToday ? 'today' : '']
        .filter(Boolean)
        .join(' ');

      return `
        <a class="${attribute(classes)}"
           href="${attribute(href)}"
           aria-label="${attribute(describeDay(day))}"
           title="${attribute(describeDay(day))}"
           style="--bar-height: ${height}%"
           hx-get="${attribute(dashboardRequestHref)}"
           hx-target="#dashboard"
           hx-swap="outerHTML"
           hx-push-url="${attribute(href)}">
          <span class="bar-track" style="--bar-fill-percent: ${barFillPercent}%">
            <span class="bar-fill"></span>
            ${percentDisplay}
          </span>
          <span class="bar-date">${escapeHtml(shortDate(day.dateKey))}</span>
          <span class="bar-value">${escapeHtml(useCredits ? formatCredits(day.credits) : formatWhole(totalTokens(day)))}</span>
        </a>`;
      }).join('');

      return `<div class="chart-week" role="group" aria-label="${attribute(weekLabel)}">${bars}</div>`;
    })
    .join('');

  return `
    <section class="history" aria-labelledby="history-title">
      <div class="section-heading">
        <div>
          <h2 id="history-title">Daily History</h2>
          <p>Monday-Sunday weeks; bar height follows ${escapeHtml(metricLabel)}.</p>
        </div>
        <form class="month-picker"
              action="/"
              method="get"
              hx-get="/"
            hx-trigger="change from:input[type='month']"
              hx-select="#dashboard"
              hx-target="#dashboard"
              hx-swap="outerHTML"
              hx-push-url="true">
          <input type="hidden" name="day" value="${attribute(selectedDateKey)}">
          <a class="icon-link" href="${attribute(previousMonthHref)}" aria-label="Previous month" hx-get="${attribute(dashboardHref(selectedDateKey, previousMonthKey))}" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="${attribute(previousMonthHref)}">‹</a>
          <label class="sr-only" for="${monthPickerId}">Select month</label>
          <input id="${monthPickerId}" type="month" name="month" value="${attribute(selectedMonthKey)}">
          ${canAdvanceMonth
            ? `<a class="icon-link" href="${attribute(nextMonthHref)}" aria-label="Next month" hx-get="${attribute(dashboardHref(selectedDateKey, nextMonthKey))}" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="${attribute(nextMonthHref)}">›</a>`
            : '<span class="icon-link disabled" aria-hidden="true">›</span>'}
        </form>
      </div>
      <div class="chart" role="list">
        ${weekRows ? `<div class="chart-week-header" aria-hidden="true">${dayHeader}</div>${weekRows}` : '<p class="empty">No usage records found in the current logs.</p>'}
      </div>
    </section>`;
}

function renderDiagnostics(report: UsageReport): string {
  const problemCount = report.parseErrors + report.unreadableFiles;
  const totalCheck = report.sanityCheck.ok ? 'Total check passed' : 'Total check needs review';

  return `
    <footer class="diagnostics">
      <span>${escapeHtml(formatWhole(report.parsedFiles))} parsed files</span>
      <span>${escapeHtml(formatWhole(report.logFiles))} logs found</span>
      <span>${escapeHtml(formatWhole(report.days.length))} days with usage</span>
      <span class="${attribute(report.sanityCheck.ok ? 'ok' : 'error')}">${escapeHtml(totalCheck)}</span>
      ${report.duplicateLogFiles ? `<span class="error">${escapeHtml(formatWhole(report.duplicateLogFiles))} duplicate log paths skipped</span>` : ''}
      ${problemCount ? `<span class="error">${escapeHtml(formatWhole(problemCount))} skipped lines/files</span>` : ''}
      ${report.error ? `<span class="error">${escapeHtml(report.error)}</span>` : ''}
      <span>Updated ${escapeHtml(new Date(report.generatedAt).toLocaleTimeString())}</span>
    </footer>`;
}

export function renderDashboard({ report, selectedDateKey, selectedMonthKey, refreshMs }: DashboardOptions): string {
  const selectedDay = dailyUsageFor(report, selectedDateKey);
  const selectedMonth = monthUsageFor(report, selectedDateKey);
  const selectedIsToday = selectedDateKey === report.todayKey;
  const refreshUrl = dashboardHref(selectedDateKey, selectedMonthKey);
  const previousDayKey = addDays(selectedDateKey, -1);
  const nextDayKey = addDays(selectedDateKey, 1);
  const previousHref = historyHref(previousDayKey, monthKeyFromDate(previousDayKey));
  const nextHref = historyHref(nextDayKey, monthKeyFromDate(nextDayKey));
  const todayHref = historyHref(report.todayKey, monthKeyFromDate(report.todayKey));
  const previousDashboardHref = dashboardHref(previousDayKey, monthKeyFromDate(previousDayKey));
  const nextDashboardHref = dashboardHref(nextDayKey, monthKeyFromDate(nextDayKey));
  const datePickerClass = selectedIsToday ? 'date-picker' : 'date-picker has-today-link';
  const jumpToToday = selectedIsToday
    ? ''
    : `<a class="today-link" href="${attribute(todayHref)}" aria-label="Jump to today" hx-get="${attribute(todayHref)}" hx-select="#dashboard" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="true">Jump to today</a>`;

  return `
    <main id="dashboard"
          hx-get="${attribute(refreshUrl)}"
          hx-trigger="every ${attribute(refreshMs)}ms"
          hx-swap="outerHTML">
      <header class="topbar">
        <div>
          <p class="eyebrow">${selectedIsToday ? 'Today' : 'Selected Day'}</p>
          <h1>${escapeHtml(displayDate(selectedDateKey))}</h1>
        </div>
          <form class="${attribute(datePickerClass)}"
              action="/"
              method="get"
              hx-get="/"
              hx-select="#dashboard"
              hx-target="#dashboard"
              hx-swap="outerHTML"
              hx-push-url="true">
          <a class="icon-link" href="${attribute(previousHref)}" aria-label="Previous day" hx-get="${attribute(previousDashboardHref)}" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="${attribute(previousHref)}">‹</a>
          <input type="date" name="day" value="${attribute(selectedDateKey)}">
          <a class="icon-link" href="${attribute(nextHref)}" aria-label="Next day" hx-get="${attribute(nextDashboardHref)}" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="${attribute(nextHref)}">›</a>
          ${jumpToToday}
        </form>
      </header>

      <section class="focus-grid" aria-live="polite">
        <div class="stats-stack">
          <div class="credit-row">
            ${renderCreditHero(selectedDay)}
            ${renderMonthlyLimit(selectedMonth)}
          </div>
          <div class="stat-grid">
            ${renderStat('Requests', formatWhole(selectedDay.requests), 'requests')}
            ${renderStat('Input Tokens', formatWhole(selectedDay.inputTokens), 'input')}
            ${renderStat('Output Tokens', formatWhole(selectedDay.outputTokens), 'output')}
            ${renderStat('Cache Hit', formatPercent(cacheHitRatio(selectedDay)), 'cache')}
          </div>
        </div>
      </section>

      ${renderChart(report, selectedDateKey, selectedMonthKey)}
      ${renderDiagnostics(report)}
    </main>`;
}