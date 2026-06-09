export type UsageTotals = {
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  credits: number;
  nanoAiu: number;
  requests: number;
};

export type DailyUsage = UsageTotals & {
  dateKey: string;
};

export type LogFileInfo = {
  filePath: string;
  size: number;
  mtimeMs: number;
};

export type ParsedLogFile = {
  days: Map<string, UsageTotals>;
  total: UsageTotals;
  parseErrors: number;
};

export type SanityCheck = {
  ok: boolean;
  inputTokensDelta: number;
  outputTokensDelta: number;
  cachedTokensDelta: number;
  creditsDelta: number;
  nanoAiuDelta: number;
  requestsDelta: number;
};

export type UsageReport = {
  generatedAt: string;
  todayKey: string;
  workspaceStorageDirs: string[];
  logFiles: number;
  parsedFiles: number;
  unreadableFiles: number;
  duplicateLogFiles: number;
  parseErrors: number;
  days: DailyUsage[];
  total: UsageTotals;
  sanityCheck: SanityCheck;
  error?: string;
};