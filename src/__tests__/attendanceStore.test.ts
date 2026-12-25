import {
  findForbiddenClientEnvKeys,
  resolveAppEnv,
} from '@config/env';
import {
  AttendanceStore,
  buildAttendanceCsv,
  escapeCsvCell,
  sanitizeNotes,
  sanitizeQuery,
} from '@data/attendanceStore';
import {beforeAll, describe, expect, it} from 'vitest';

const TARGET_DATASET_SIZE = 55_000;
const SEED_BUDGET_MS = 1_000;
const QUERY_BUDGET_MS = 50;

describe('Environment configuration resolution (@config/env)', () => {
  it('resolves mode-aware staging and production defaults safely', () => {
    const devEnv = resolveAppEnv({
      MODE: 'development',
      VITE_API_BASE_URL: 'http://localhost:3000/api/',
      VITE_DATASET_SIZE: '55000',
      VITE_PAGE_SIZE: '25',
      VITE_MAX_QUERY_LENGTH: '64',
      VITE_SEED_BUDGET_MS: '1500',
      VITE_QUERY_BUDGET_MS: '80',
      VITE_ENABLE_SOURCEMAPS: 'true',
    });
    expect(devEnv.mode).toBe('development');
    expect(devEnv.apiBaseUrl).toBe('http://localhost:3000/api');
    expect(devEnv.sourcemapMode).toBe(true);

    const stagingEnv = resolveAppEnv({
      MODE: 'staging',
      VITE_ENABLE_SOURCEMAPS: 'hidden',
    });
    expect(stagingEnv.mode).toBe('staging');
    expect(stagingEnv.sourcemapMode).toBe('hidden');
    expect(stagingEnv.datasetSize).toBe(55_000);

    const prodEnv = resolveAppEnv({
      MODE: 'production',
      VITE_API_BASE_URL: 'javascript:alert(1)',
      VITE_DATASET_SIZE: '-500',
      VITE_PAGE_SIZE: 'abc',
      VITE_MAX_QUERY_LENGTH: '99999',
    });
    expect(prodEnv.mode).toBe('production');
    expect(prodEnv.sourcemapMode).toBe(false);
    expect(prodEnv.apiBaseUrl).toBe('https://api.attendance.edu/v1');
    expect(prodEnv.datasetSize).toBe(55_000);
    expect(prodEnv.pageSize).toBe(25);
    expect(prodEnv.maxQueryLength).toBe(256);
  });

  it('detects forbidden secret-like VITE_* environment variable names', () => {
    const flagged = findForbiddenClientEnvKeys({
      VITE_API_BASE_URL: 'https://api.attendance.edu/v1',
      VITE_GEMINI_API_KEY: 'should-fail',
      VITE_DB_PASSWORD: 'should-fail',
      VITE_AUTH_SECRET: 'should-fail',
      GEMINI_API_KEY: 'server-only-allowed',
    });
    expect(flagged).toEqual([
      'VITE_GEMINI_API_KEY',
      'VITE_DB_PASSWORD',
      'VITE_AUTH_SECRET',
    ]);
  });
});

describe('Input sanitization and CSV neutralization', () => {
  it('strips ASCII C0/C1 control characters, zero-width, and bidi overrides', () => {
    const dirty = '\u0000Aarav\u0007\u001B\tPatel\r\n\u007F\u202E\u200B';
    const result = sanitizeQuery(dirty, 64);
    expect(result.value).toBe('Aarav Patel');
    expect(result.strippedChars).toBeGreaterThanOrEqual(7);
    expect(result.wasTruncated).toBe(false);
  });

  it('enforces maxQueryLength and flags truncation', () => {
    const longQuery = 'computer science '.repeat(10);
    const result = sanitizeQuery(longQuery, 32);
    expect(result.value.length).toBeLessThanOrEqual(32);
    expect(result.wasTruncated).toBe(true);
    expect(result.maxLength).toBe(32);
  });

  it('safely handles non-string query inputs without throwing', () => {
    expect(sanitizeQuery(null, 64).value).toBe('');
    expect(sanitizeQuery(undefined, 64).value).toBe('');
    expect(sanitizeQuery(12345, 64).value).toBe('');
    expect(sanitizeQuery({nested: true}, 64).value).toBe('');
  });

  it('strips control characters and caps note length in sanitizeNotes', () => {
    const clean = sanitizeNotes('Arrived\x00 late\x1B\n' + 'x'.repeat(300), 120);
    expect(clean.length).toBe(120);
    expect(clean.includes('\x00')).toBe(false);
    expect(clean.includes('\x1B')).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection payloads', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+SUM(A1:A5)')).toBe('"\'+SUM(A1:A5)"');
    expect(escapeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(escapeCsvCell('@IMPORTXML()')).toBe('"\'@IMPORTXML()"');
    expect(escapeCsvCell('Present')).toBe('"Present"');
  });
});

describe('AttendanceStore (55,000 records, indexing, edge cases & timing budgets)', () => {
  let store: AttendanceStore;

  beforeAll(() => {
    store = new AttendanceStore({
      datasetSize: TARGET_DATASET_SIZE,
      seed: 20261225,
      defaultPageSize: 25,
      maxQueryLength: 64,
      seedBudgetMs: SEED_BUDGET_MS,
      queryBudgetMs: QUERY_BUDGET_MS,
    });
  });

  it('seeds exactly 55,000 deterministic records within seed timing budget', () => {
    const summary = store.getSummary();
    expect(summary.total).toBe(TARGET_DATASET_SIZE);
    expect(summary.present + summary.late + summary.absent + summary.excused).toBe(
      TARGET_DATASET_SIZE,
    );
    expect(store.seedMs).toBeGreaterThanOrEqual(0);
    expect(store.seedMs).toBeLessThanOrEqual(SEED_BUDGET_MS);

    // Verify deterministic repeatability on a matching subset
    const twin = new AttendanceStore({datasetSize: 200, seed: 20261225});
    const a = store.getRecordById(1);
    const b = twin.getRecordById(1);
    expect(b?.studentId).toBe(a?.studentId);
    expect(b?.studentName).toBe(a?.studentName);
    expect(b?.courseCode).toBe(a?.courseCode);
    expect(b?.status).toBe(a?.status);
  });

  it('filters, sorts, and paginates within query timing budget', () => {
    const fullScan = store.query({page: 1, pageSize: 25});
    expect(fullScan.totalMatched).toBe(TARGET_DATASET_SIZE);
    expect(fullScan.items).toHaveLength(25);
    expect(fullScan.queryMs).toBeLessThanOrEqual(QUERY_BUDGET_MS);

    const deptStatus = store.query({
      department: 'Computer Science',
      status: 'Absent',
      sortBy: 'studentName',
      sortDir: 'asc',
      page: 1,
      pageSize: 25,
    });
    expect(deptStatus.totalMatched).toBeGreaterThan(0);
    expect(
      deptStatus.items.every(
        (r) => r.department === 'Computer Science' && r.status === 'Absent',
      ),
    ).toBe(true);
    expect(deptStatus.queryMs).toBeLessThanOrEqual(QUERY_BUDGET_MS);

    const search = store.query({
      query: '  CS-101\u0000\t ',
      page: 1,
      pageSize: 50,
    });
    expect(search.sanitization.value).toBe('CS-101');
    expect(search.sanitization.strippedChars).toBe(2);
    expect(search.totalMatched).toBeGreaterThan(0);
    expect(search.items.every((r) => r.courseCode === 'CS-101')).toBe(true);
    expect(search.queryMs).toBeLessThanOrEqual(QUERY_BUDGET_MS);
  });

  it('clamps invalid, negative, NaN, and out-of-range pagination values safely', () => {
    const zeroPage = store.query({page: 0, pageSize: 25});
    expect(zeroPage.page).toBe(1);

    const negPage = store.query({page: -99, pageSize: -10});
    expect(negPage.page).toBe(1);
    expect(negPage.pageSize).toBe(25);

    const nanPage = store.query({page: Number.NaN, pageSize: Number.NaN});
    expect(nanPage.page).toBe(1);
    expect(nanPage.pageSize).toBe(25);

    const overflowPage = store.query({page: 999_999, pageSize: 100});
    expect(overflowPage.page).toBe(overflowPage.totalPages);
    expect(overflowPage.items.length).toBeGreaterThan(0);
  });

  it('handles inverted date ranges safely by swapping bounds', () => {
    const normal = store.query({
      dateFrom: '2026-09-10',
      dateTo: '2026-09-25',
    });
    const inverted = store.query({
      dateFrom: '2026-09-25',
      dateTo: '2026-09-10',
    });
    expect(inverted.totalMatched).toBe(normal.totalMatched);
  });

  it('updates record status and keeps overall and department totals consistent', () => {
    const original = store.getRecordById(42);
    expect(original).toBeDefined();
    if (!original) return;

    const prevStatus = original.status;
    const nextStatus = prevStatus === 'Absent' ? 'Present' : 'Absent';
    const beforeSummary = store.getSummary();

    store.updateRecordStatus(42, nextStatus, 'Updated via\x00 test');
    const afterSummary = store.getSummary();
    expect(afterSummary.total).toBe(beforeSummary.total);
    expect(store.getRecordById(42)?.notes).toBe('Updated via test');

    // Restore original status to avoid polluting subsequent reads
    store.updateRecordStatus(42, prevStatus, '');
    expect(store.getSummary().present).toBe(beforeSummary.present);
    expect(store.getSummary().absent).toBe(beforeSummary.absent);
  });

  it('exports valid CSV rows with headers matching column count', () => {
    const pageResult = store.query({page: 1, pageSize: 5});
    const csv = buildAttendanceCsv(pageResult.items);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(6); // header + 5 rows
    expect(lines[0]).toContain('"Student ID","Student Name","Email"');
  });
});
