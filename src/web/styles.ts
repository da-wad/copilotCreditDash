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
  width: min(1180px, calc(100vw - 32px));
  min-height: 100vh;
  margin: 0 auto;
  display: grid;
  align-content: center;
  gap: 24px;
  padding: 42px 0;
}

.topbar,
.section-heading,
.diagnostics {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 18px;
}

.topbar {
  border-bottom: 1px solid var(--line);
  padding-bottom: 18px;
}

.eyebrow,
.stat-label,
.aside-label {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 760;
  text-transform: uppercase;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: clamp(2.2rem, 6vw, 5rem);
  line-height: 0.95;
  font-weight: 820;
}

h2 {
  font-size: 1.1rem;
}

.section-heading p,
.diagnostics,
.aside-date {
  color: var(--muted);
}

.date-picker {
  display: grid;
  grid-template-columns: 38px minmax(150px, 1fr) auto 38px;
  gap: 8px;
  align-items: center;
}

input,
button,
.icon-link {
  height: 38px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
}

input {
  min-width: 0;
  padding: 0 10px;
}

button,
.icon-link {
  display: inline-grid;
  place-items: center;
  padding: 0 14px;
  text-decoration: none;
  cursor: pointer;
}

.icon-link {
  padding: 0;
  font-size: 1.6rem;
  line-height: 1;
}

.focus-grid {
  display: grid;
  grid-template-columns: 1fr minmax(220px, 280px);
  gap: 14px;
  align-items: stretch;
}

.stats-stack {
  display: grid;
  gap: 14px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 14px;
}

.credit-hero,
.stat-card,
.today-aside,
.history {
  border: 1px solid var(--line);
  border-radius: 8px;
  background: linear-gradient(180deg, var(--surface-2), var(--surface));
}

.credit-hero {
  min-height: 210px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 320px);
  align-items: end;
  gap: 22px;
  padding: 24px;
}

.credit-value {
  font-size: clamp(4rem, 14vw, 8rem);
  line-height: 0.95;
  font-weight: 820;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.credit-context {
  color: var(--muted);
  font-size: 1rem;
}

.budget-block {
  display: grid;
  gap: 12px;
}

.budget-track {
  height: 16px;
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
  font-size: 0.9rem;
}

.stat-card {
  min-height: 112px;
  display: grid;
  align-content: space-between;
  gap: 16px;
  padding: 18px;
}

.stat-value {
  font-size: clamp(1.35rem, 3vw, 2.2rem);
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

.today-aside {
  display: grid;
  align-content: space-between;
  gap: 18px;
  padding: 20px;
}

.aside-grid {
  display: grid;
  gap: 8px;
  font-size: 1.1rem;
  font-weight: 720;
}

.history {
  display: grid;
  gap: 18px;
  padding: 20px;
}

.chart {
  min-height: 230px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(48px, 1fr));
  align-items: end;
  gap: 8px;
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
  min-height: 150px;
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
  font-size: 0.82rem;
}

.bar-value {
  font-size: 0.76rem;
  font-variant-numeric: tabular-nums;
}

.diagnostics {
  flex-wrap: wrap;
  border-top: 1px solid var(--line);
  padding-top: 16px;
  font-size: 0.9rem;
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
    padding-top: 28px;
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
  .date-picker {
    grid-template-columns: 1fr;
  }

  .icon-link {
    display: none;
  }

  .stat-grid {
    grid-template-columns: 1fr;
  }

  .credit-value {
    font-size: 4rem;
  }
}
`;