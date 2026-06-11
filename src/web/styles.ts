export const styles = `
:root {
  color-scheme: dark;
  --bg: #0b0d10;
  --surface: #111722;
  --surface-2: #161f2d;
  --line: #263244;
  --text: #eef4ff;
  --muted: #98a6ba;
  --cyan: #67e8f9;
  --green: #86efac;
  --amber: #fcd34d;
  --violet: #c4b5fd;
  --red: #fca5a5;
  --page-x: clamp(12px, 3.2vw, 32px);
  --page-y: clamp(16px, 5vw, 42px);
  --gap: clamp(12px, 2.4vw, 24px);
  --card-pad: clamp(14px, 2.5vw, 24px);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  letter-spacing: 0;
  background: var(--bg);
  color: var(--text);
}

main {
  width: min(1180px, calc(100vw - var(--page-x) - var(--page-x)));
  min-height: 100vh;
  margin: 0 auto;
  display: grid;
  align-content: center;
  gap: var(--gap);
  padding: var(--page-y) 0;
}

.topbar,
.section-heading,
.diagnostics {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: clamp(10px, 2.4vw, 18px);
}

.topbar {
  border-bottom: 1px solid var(--line);
  padding-bottom: clamp(10px, 2.2vw, 18px);
}

.eyebrow,
.stat-label {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 0.74rem;
  font-weight: 760;
  text-transform: uppercase;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: clamp(1.65rem, 8vw, 4.75rem);
  line-height: 1;
  font-weight: 820;
}

h2 {
  font-size: 1rem;
}

.section-heading p,
.diagnostics {
  color: var(--muted);
}

.date-picker {
  display: grid;
  grid-template-columns: 34px minmax(128px, 1fr) 34px;
  gap: 6px;
  align-items: center;
}

.date-picker.has-today-link {
  grid-template-columns: 34px minmax(128px, 1fr) 34px auto;
}

input,
button,
.icon-link,
.today-link {
  height: 34px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
}

input {
  min-width: 0;
  padding: 0 9px;
}

button,
.icon-link,
.today-link {
  display: inline-grid;
  place-items: center;
  padding: 0 12px;
  text-decoration: none;
  cursor: pointer;
}

.icon-link {
  padding: 0;
  font-size: 1.4rem;
  line-height: 1;
}

.today-link {
  font-size: 0.88rem;
  font-weight: 700;
  white-space: nowrap;
}

.focus-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: clamp(10px, 2vw, 14px);
  align-items: stretch;
}

.stats-stack {
  display: grid;
  gap: clamp(10px, 2vw, 14px);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(136px, 100%), 1fr));
  gap: clamp(10px, 2vw, 14px);
}

.credit-hero,
.stat-card,
.history {
  border: 1px solid var(--line);
  border-radius: 8px;
  background: linear-gradient(180deg, var(--surface-2), var(--surface));
}

.credit-hero {
  min-height: clamp(150px, 18vw, 210px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(200px, 300px);
  align-items: end;
  gap: clamp(12px, 2.5vw, 22px);
  padding: var(--card-pad);
}

.credit-value {
  font-size: clamp(2.75rem, 13vw, 7rem);
  line-height: 0.95;
  font-weight: 820;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.credit-context {
  color: var(--muted);
  font-size: 0.92rem;
}

.budget-block {
  display: grid;
  gap: 10px;
}

.budget-track {
  height: 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #0e131c;
  overflow: hidden;
}

.budget-track span {
  display: block;
  width: var(--budget-fill);
  height: 100%;
  background: var(--green);
}

.budget-meta {
  display: grid;
  gap: 6px;
  color: var(--muted);
  font-size: 0.84rem;
}

.stat-card {
  min-height: 96px;
  display: grid;
  align-content: space-between;
  gap: 10px;
  padding: clamp(14px, 2vw, 18px);
}

.stat-value {
  font-size: clamp(1.2rem, 2.4vw, 2rem);
  line-height: 1;
  font-weight: 780;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.input .stat-value {
  color: var(--cyan);
}

.output .stat-value,
.cache .stat-value {
  color: var(--green);
}

.budget-under .credit-value,
.budget-under .bar-value {
  color: var(--green);
}

.budget-under .bar-fill {
  background: linear-gradient(180deg, var(--cyan), var(--green));
}

.budget-near .credit-value,
.budget-near .bar-value {
  color: var(--amber);
}

.budget-near .budget-track span,
.budget-near .bar-fill {
  background: var(--amber);
}

.budget-over .credit-value,
.budget-over .bar-value {
  color: var(--red);
}

.budget-over .budget-track span,
.budget-over .bar-fill {
  background: var(--red);
}

.requests .stat-value {
  color: var(--violet);
}

.history {
  display: grid;
  gap: clamp(10px, 2vw, 18px);
  padding: var(--card-pad);
}

.chart {
  display: grid;
  gap: 10px;
}

.chart-week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: end;
  gap: 8px;
}

.chart-week-header {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  color: var(--muted);
  font-size: 0.68rem;
  font-weight: 760;
  text-align: center;
  text-transform: uppercase;
}

.chart-day {
  min-width: 0;
  display: grid;
  grid-template-rows: 1fr auto auto;
  gap: 7px;
  color: var(--muted);
  text-decoration: none;
}

.bar-track {
  position: relative;
  min-height: clamp(112px, 16vw, 150px);
  border: 1px solid var(--line);
  border-radius: 8px 8px 4px 4px;
  background: #0e131c;
  overflow: hidden;
}

.bar-fill {
  position: absolute;
  inset: auto 0 0;
  height: var(--bar-height);
}

.chart-day.selected .bar-track {
  border-color: var(--text);
}

.chart-day.selected .bar-date,
.chart-day.selected .bar-value {
  color: var(--text);
}

.bar-date,
.bar-value {
  overflow: hidden;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-date {
  font-size: 0.78rem;
}

.bar-value {
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}

.diagnostics {
  flex-wrap: wrap;
  border-top: 1px solid var(--line);
  padding-top: 14px;
  font-size: 0.82rem;
}

.ok {
  color: var(--green);
}

.error {
  color: var(--red);
}

.empty {
  color: var(--muted);
}

@media (max-width: 900px) {
  main {
    align-content: start;
  }

  .topbar,
  .section-heading {
    display: grid;
    align-items: start;
  }

  .focus-grid {
    grid-template-columns: 1fr;
  }

  .credit-hero {
    grid-template-columns: 1fr;
    align-items: stretch;
  }
}

@media (max-width: 560px) {
  :root {
    --page-x: 10px;
    --page-y: 12px;
    --gap: 10px;
    --card-pad: 12px;
  }

  .topbar {
    gap: 10px;
  }

  .eyebrow,
  .stat-label {
    margin-bottom: 4px;
    font-size: 0.66rem;
  }

  h1 {
    font-size: clamp(1.5rem, 8.5vw, 2.2rem);
  }

  .date-picker {
    width: 100%;
    grid-template-columns: 30px minmax(0, 1fr) 30px;
    gap: 5px;
  }

  .date-picker.has-today-link {
    grid-template-columns: 30px minmax(0, 1fr) 30px auto;
  }

  input,
  button,
  .icon-link,
  .today-link {
    height: 32px;
    border-radius: 7px;
    font-size: 0.85rem;
  }

  input {
    padding: 0 8px;
  }

  button,
  .today-link {
    padding: 0 10px;
  }

  .icon-link {
    display: inline-grid;
    font-size: 1.25rem;
  }

  .today-link {
    font-size: 0.78rem;
  }

  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .credit-hero {
    min-height: auto;
    gap: 12px;
    padding: 14px;
  }

  .credit-value {
    font-size: clamp(2.6rem, 14vw, 3.5rem);
  }

  .credit-context,
  .budget-meta {
    font-size: 0.78rem;
  }

  .budget-track {
    height: 10px;
  }

  .stat-card {
    min-height: 76px;
    padding: 12px;
  }

  .stat-value {
    font-size: clamp(1.05rem, 6vw, 1.45rem);
  }

  .section-heading p {
    display: none;
  }

  .chart {
    gap: 6px;
  }

  .chart-week {
    gap: 6px;
  }

  .chart-week-header {
    gap: 6px;
    font-size: 0.6rem;
  }

  .chart-day {
    gap: 5px;
  }

  .bar-track {
    min-height: 72px;
    border-radius: 6px 6px 3px 3px;
  }

  .bar-date {
    font-size: 0.68rem;
  }

  .bar-value {
    font-size: 0.64rem;
  }

  .diagnostics {
    align-items: start;
    gap: 8px;
    padding-top: 10px;
    font-size: 0.72rem;
  }
}
`;