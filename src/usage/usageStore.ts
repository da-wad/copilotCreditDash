import type { UsageReport } from './types.js';
import { UsageScanner } from './usageScanner.js';

export class UsageStore {
  private latestReport: UsageReport | null = null;
  private refreshPromise: Promise<UsageReport> | null = null;

  constructor(private readonly scanner: UsageScanner) {}

  async getReport(): Promise<UsageReport> {
    if (this.latestReport) {
      return this.latestReport;
    }

    return this.refresh();
  }

  async refresh(): Promise<UsageReport> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.scanner
      .scan()
      .then((report) => {
        this.latestReport = report;
        return report;
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (this.latestReport) {
          this.latestReport = {
            ...this.latestReport,
            generatedAt: new Date().toISOString(),
            error: message,
          };
          return this.latestReport;
        }

        throw error;
      })
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }
}