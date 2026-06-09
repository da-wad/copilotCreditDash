import { addDays, fillDateRange, isDateKey } from '../usage/dates.js';
import { emptyDailyUsage } from '../usage/totals.js';
import type { DailyUsage, UsageReport } from '../usage/types.js';
import { config } from '../config.js';
import { describeDay, displayDate, formatCredits, formatPercent, formatWhole, shortDate, totalTokens } from './format.js';
import { attribute, escapeHtml } from './html.js';

type DashboardOptions = {
  report: UsageReport;
  selectedDateKey: string;
  refreshMs: number;
};

export function selectedDateFromQuery(value: unknown, report: UsageReport): string {
  if (isDateKey(value)) {
    return value;
  }

  return report.todayKey;
}

function daysByKey(report: UsageReport): Map<string, DailyUsage> {
  return new Map(report.days.map((day) => [day.dateKey, day]));
}

function dailyUsageFor(report: UsageReport, dateKey: string): DailyUsage {
  return daysByKey(report).get(dateKey) || emptyDailyUsage(dateKey);
}

function chartDays(report: UsageReport, selectedDateKey: string): DailyUsage[] {
  const dayMap = daysByKey(report);
  const dateKeys = fillDateRange([...dayMap.keys(), report.todayKey, selectedDateKey]);
  return dateKeys.map((dateKey) => dayMap.get(dateKey) || emptyDailyUsage(dateKey));
}

function dayHref(dateKey: string): string {
  return `/?day=${encodeURIComponent(dateKey)}`;
}

function creditRatio(day: DailyUsage): number {
  if (config.usageBudget.dailyCreditGuide <= 0) {
    return 0;
  }

  return day.credits / config.usageBudget.dailyCreditGuide;
}

function budgetClassFor(day: DailyUsage): string {
  const ratio = creditRatio(day);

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
  const ratio = creditRatio(day);
  const budgetFill = Math.min(Math.round(ratio * 100), 100);

  return `
    <article class="credit-hero ${attribute(budgetClassFor(day))}">
      <div>
        <div class="stat-label">Credits</div>
        <div class="credit-value">${escapeHtml(formatCredits(day.credits))}</div>
        <div class="credit-context">${escapeHtml(formatPercent(ratio))} of ${escapeHtml(formatCredits(config.usageBudget.dailyCreditGuide))} soft daily guide</div>
      </div>
      <div class="budget-block">
        <div class="budget-track" aria-hidden="true">
          <span style="--budget-fill: ${budgetFill}%"></span>
        </div>
        <div class="budget-meta">
          <span>${escapeHtml(formatWhole(config.usageBudget.monthlyCreditBudget))} monthly credits</span>
          <span>${escapeHtml(formatWhole(config.usageBudget.averageWorkdaysPerMonth))} average workdays</span>
        </div>
      </div>
    </article>`;
}

function renderTodayAside(report: UsageReport, selectedDateKey: string): string {
  if (selectedDateKey === report.todayKey) {
    return '';
  }

  const today = dailyUsageFor(report, report.todayKey);
  return `
    <aside class="today-aside" aria-label="Today">
      <div class="aside-label">Today</div>
      <div class="aside-date">${escapeHtml(displayDate(report.todayKey))}</div>
      <div class="aside-grid">
        <span>${escapeHtml(formatCredits(today.credits))} credits</span>
        <span>${escapeHtml(formatWhole(today.requests))} requests</span>
      </div>
    </aside>`;
}

function renderChart(report: UsageReport, selectedDateKey: string): string {
  const days = chartDays(report, selectedDateKey);
  const maxCredits = Math.max(0, ...days.map((day) => day.credits));
  const useCredits = maxCredits > 0;
  const maxValue = useCredits ? maxCredits : Math.max(0, ...days.map(totalTokens));
  const metricLabel = useCredits ? 'credits' : 'tokens';

  const bars = days
    .map((day) => {
      const value = useCredits ? day.credits : totalTokens(day);
      const height = maxValue > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
      const isSelected = day.dateKey === selectedDateKey;
      const isToday = day.dateKey === report.todayKey;
      const href = dayHref(day.dateKey);
      const classes = ['chart-day', budgetClassFor(day), isSelected ? 'selected' : '', isToday ? 'today' : '']
        .filter(Boolean)
        .join(' ');

      return `
        <a class="${attribute(classes)}"
           href="${attribute(href)}"
           aria-label="${attribute(describeDay(day))}"
           title="${attribute(describeDay(day))}"
           style="--bar-height: ${height}%"
           hx-get="/dashboard?day=${attribute(encodeURIComponent(day.dateKey))}"
           hx-target="#dashboard"
           hx-swap="outerHTML"
           hx-push-url="${attribute(href)}">
          <span class="bar-track"><span class="bar-fill"></span></span>
          <span class="bar-date">${escapeHtml(shortDate(day.dateKey))}</span>
          <span class="bar-value">${escapeHtml(useCredits ? formatCredits(day.credits) : formatWhole(totalTokens(day)))}</span>
        </a>`;
    })
    .join('');

  return `
    <section class="history" aria-labelledby="history-title">
      <div class="section-heading">
        <div>
          <h2 id="history-title">Daily History</h2>
          <p>Bar height follows ${escapeHtml(metricLabel)} across the log data currently available.</p>
        </div>
      </div>
      <div class="chart" role="list">
        ${bars || '<p class="empty">No usage records found in the current logs.</p>'}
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

export function renderDashboard({ report, selectedDateKey, refreshMs }: DashboardOptions): string {
  const selectedDay = dailyUsageFor(report, selectedDateKey);
  const selectedIsToday = selectedDateKey === report.todayKey;
  const refreshUrl = `/dashboard?day=${encodeURIComponent(selectedDateKey)}`;
  const previousHref = dayHref(addDays(selectedDateKey, -1));
  const nextHref = dayHref(addDays(selectedDateKey, 1));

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
        <form class="date-picker"
              action="/"
              method="get"
              hx-get="/"
              hx-select="#dashboard"
              hx-target="#dashboard"
              hx-swap="outerHTML"
              hx-push-url="true">
          <a class="icon-link" href="${attribute(previousHref)}" aria-label="Previous day" hx-get="${attribute(previousHref)}" hx-select="#dashboard" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="true">‹</a>
          <input type="date" name="day" value="${attribute(selectedDateKey)}">
          <button type="submit">Show</button>
          <a class="icon-link" href="${attribute(nextHref)}" aria-label="Next day" hx-get="${attribute(nextHref)}" hx-select="#dashboard" hx-target="#dashboard" hx-swap="outerHTML" hx-push-url="true">›</a>
        </form>
      </header>

      <section class="focus-grid" aria-live="polite">
        <div class="stats-stack">
          ${renderCreditHero(selectedDay)}
          <div class="stat-grid">
            ${renderStat('Requests', formatWhole(selectedDay.requests), 'requests')}
            ${renderStat('Input Tokens', formatWhole(selectedDay.inputTokens), 'input')}
            ${renderStat('Output Tokens', formatWhole(selectedDay.outputTokens), 'output')}
            ${renderStat('Cache Hit', formatPercent(cacheHitRatio(selectedDay)), 'cache')}
          </div>
        </div>
        ${renderTodayAside(report, selectedDateKey)}
      </section>

      ${renderChart(report, selectedDateKey)}
      ${renderDiagnostics(report)}
    </main>`;
}