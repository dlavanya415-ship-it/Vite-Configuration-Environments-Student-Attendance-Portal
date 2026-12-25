import type {
  AppBuildMode,
  AppEnvironmentConfig,
  SourceMapMode,
} from '@/types/attendance';

interface RawEnvInput {
  readonly MODE?: string;
  readonly VITE_APP_TITLE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DATASET_SIZE?: string;
  readonly VITE_PAGE_SIZE?: string;
  readonly VITE_MAX_QUERY_LENGTH?: string;
  readonly VITE_SEED_BUDGET_MS?: string;
  readonly VITE_QUERY_BUDGET_MS?: string;
  readonly VITE_ENABLE_SOURCEMAPS?: string;
}

const DEFAULTS = {
  appTitle: 'Student Attendance Portal',
  apiBaseUrl: 'https://api.attendance.edu/v1',
  datasetSize: 55_000,
  pageSize: 25,
  maxQueryLength: 64,
  seedBudgetMs: 1_200,
  queryBudgetMs: 60,
} as const;

const FORBIDDEN_SECRET_KEYS = [
  /SECRET/i,
  /PRIVATE_KEY/i,
  /PASSWORD/i,
  /ACCESS_TOKEN/i,
  /API_KEY/i,
  /DATABASE_URL/i,
];

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min) {
    return fallback;
  }
  return Math.min(parsed, max);
}

function parseMode(raw: string | undefined): AppBuildMode {
  const normalized = (raw ?? 'development').trim().toLowerCase();
  if (normalized === 'production') return 'production';
  if (normalized === 'staging') return 'staging';
  return 'development';
}

function parseApiBaseUrl(raw: string | undefined, fallback: string): string {
  const candidate = (raw ?? '').trim();
  if (!candidate) {
    return fallback;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    return candidate.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

function parseSourceMapMode(
  mode: AppBuildMode,
  raw: string | undefined,
): SourceMapMode {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (normalized === 'hidden') return 'hidden';
  if (normalized === 'inline') return 'inline';
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  if (mode === 'production') return false;
  if (mode === 'staging') return 'hidden';
  return true;
}

export function findForbiddenClientEnvKeys(
  envRecord: Record<string, unknown>,
): string[] {
  return Object.keys(envRecord).filter(
    (key) =>
      key.startsWith('VITE_') &&
      FORBIDDEN_SECRET_KEYS.some((pattern) => pattern.test(key)),
  );
}

export function resolveAppEnv(raw: RawEnvInput): AppEnvironmentConfig {
  const mode = parseMode(
    raw.MODE ??
      (typeof __APP_BUILD_MODE__ !== 'undefined'
        ? __APP_BUILD_MODE__
        : 'development'),
  );

  const sourcemapMode = parseSourceMapMode(
    mode,
    raw.VITE_ENABLE_SOURCEMAPS ??
      (typeof __APP_SOURCEMAP_MODE__ !== 'undefined'
        ? __APP_SOURCEMAP_MODE__
        : undefined),
  );

  const buildTarget =
    typeof __APP_BUILD_TARGET__ !== 'undefined'
      ? __APP_BUILD_TARGET__
      : 'es2022';

  const appTitleRaw = (raw.VITE_APP_TITLE ?? '').trim();

  return Object.freeze({
    mode,
    appTitle: appTitleRaw.length > 0 ? appTitleRaw : DEFAULTS.appTitle,
    apiBaseUrl: parseApiBaseUrl(raw.VITE_API_BASE_URL, DEFAULTS.apiBaseUrl),
    datasetSize: parsePositiveInt(
      raw.VITE_DATASET_SIZE,
      DEFAULTS.datasetSize,
      100,
      250_000,
    ),
    pageSize: parsePositiveInt(raw.VITE_PAGE_SIZE, DEFAULTS.pageSize, 5, 200),
    maxQueryLength: parsePositiveInt(
      raw.VITE_MAX_QUERY_LENGTH,
      DEFAULTS.maxQueryLength,
      8,
      256,
    ),
    seedBudgetMs: parsePositiveInt(
      raw.VITE_SEED_BUDGET_MS,
      DEFAULTS.seedBudgetMs,
      50,
      10_000,
    ),
    queryBudgetMs: parsePositiveInt(
      raw.VITE_QUERY_BUDGET_MS,
      DEFAULTS.queryBudgetMs,
      5,
      5_000,
    ),
    sourcemapMode,
    buildTarget,
  });
}

const runtimeRawEnv: RawEnvInput =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env
    : {};

export const appEnv: AppEnvironmentConfig = resolveAppEnv(runtimeRawEnv);
