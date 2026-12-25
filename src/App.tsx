import {EnvironmentPanel} from '@/components/EnvironmentPanel';
import {ErrorBoundary} from '@/components/ErrorBoundary';
import {RecordDetailDrawer} from '@/components/RecordDetailDrawer';
import {appEnv} from '@config/env';
import {
  ATTENDANCE_STATUSES,
  DEPARTMENTS,
  buildAttendanceCsv,
  getAttendanceStore,
} from '@data/attendanceStore';
import type {
  AttendanceRecord,
  AttendanceStatus,
  SortDirection,
  SortField,
} from '@/types/attendance';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';

type ActiveTab = 'overview' | 'records' | 'config';

const STATUS_INK: Record<AttendanceStatus, string> = {
  Present: 'text-[#15803D]',
  Late: 'text-[#B45309]',
  Absent: 'text-[#B91C1C]',
  Excused: 'text-slate-600',
};

const PAGE_SIZE_OPTIONS = [15, 25, 50, 100] as const;

function AttendancePortal() {
  const store = useMemo(() => getAttendanceStore(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [searchInput, setSearchInput] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'All'>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(appEnv.pageSize);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const [notice, setNotice] = useState<string | null>(null);

  const summary = useMemo(() => {
    void dataVersion;
    return store.getSummary();
  }, [store, dataVersion]);

  const departments = useMemo(() => {
    void dataVersion;
    return store.getDepartmentBreakdowns();
  }, [store, dataVersion]);

  const queryResult = useMemo(() => {
    void dataVersion;
    return store.query({
      query: searchInput,
      status: statusFilter,
      department: departmentFilter,
      dateFrom,
      dateTo,
      sortBy,
      sortDir,
      page,
      pageSize,
    });
  }, [
    store,
    dataVersion,
    searchInput,
    statusFilter,
    departmentFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
    page,
    pageSize,
  ]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((current) => (current === message ? null : current));
    }, 3200);
  };

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    statusFilter !== 'All' ||
    departmentFilter !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('All');
    setDepartmentFilter('All');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir(field === 'date' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const handleExportCsv = () => {
    try {
      // Export current page slice (up to 100 rows) or up to 500 matched rows safely
      const exportResult = store.query({
        query: searchInput,
        status: statusFilter,
        department: departmentFilter,
        dateFrom,
        dateTo,
        sortBy,
        sortDir,
        page: 1,
        pageSize: 200,
      });
      const csv = buildAttendanceCsv(exportResult.items);
      const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `attendance-${appEnv.mode}-export.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotice(`Exported ${exportResult.items.length} sanitized rows to CSV.`);
    } catch {
      showNotice('Could not generate CSV export. Please retry.');
    }
  };

  const handleSaveRecord = (
    id: number,
    nextStatus: AttendanceStatus,
    notes: string,
  ) => {
    const updated = store.updateRecordStatus(id, nextStatus, notes);
    if (updated) {
      setDataVersion((v) => v + 1);
      setSelectedRecord(null);
      showNotice(`Updated ${updated.studentName} to ${nextStatus}.`);
    }
  };

  const handleDepartmentJump = (dept: string) => {
    setDepartmentFilter(dept);
    setPage(1);
    setActiveTab('records');
  };

  const startRow =
    queryResult.totalMatched === 0
      ? 0
      : (queryResult.page - 1) * queryResult.pageSize + 1;
  const endRow = Math.min(
    queryResult.totalMatched,
    queryResult.page * queryResult.pageSize,
  );

  const presentPct =
    summary.total > 0 ? (summary.present / summary.total) * 100 : 0;
  const latePct = summary.total > 0 ? (summary.late / summary.total) * 100 : 0;
  const excusedPct =
    summary.total > 0 ? (summary.excused / summary.total) * 100 : 0;
  const absentPct =
    summary.total > 0 ? (summary.absent / summary.total) * 100 : 0;

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-slate-900 flex flex-col">
      {/* Three-zone single-row header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {appEnv.appTitle}
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'overview'
                  ? 'border-[#1E3A5F] text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('records')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'records'
                  ? 'border-[#1E3A5F] text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Records
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'config'
                  ? 'border-[#1E3A5F] text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Build Config
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center justify-between gap-4 px-4 py-2.5 bg-white border border-slate-300 rounded-md text-sm text-slate-800"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                  Fall 2026 Attendance Overview
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  {summary.total.toLocaleString()} indexed session records ·{' '}
                  {store.dateBounds.min} to {store.dateBounds.max} · {appEnv.mode} build
                </p>
              </div>
              <div className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
                Seed: {store.seedMs.toFixed(1)} ms · Query: {queryResult.queryMs.toFixed(1)} ms
              </div>
            </div>

            {/* 4-column unboxed hairline KPI strip */}
            <section
              aria-label="Attendance summary metrics"
              className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
            >
              <div className="p-6">
                <p className="text-xs font-medium text-slate-500">
                  Attendance Rate
                </p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                  {summary.attendanceRate.toFixed(1)}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Weighted across {summary.total.toLocaleString()} entries
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs font-medium text-slate-500">Present</p>
                <p className="mt-2 text-3xl font-semibold text-[#15803D] font-mono tabular-nums">
                  {summary.present.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {presentPct.toFixed(1)}% of total sessions
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs font-medium text-slate-500">
                  Late Arrivals
                </p>
                <p className="mt-2 text-3xl font-semibold text-[#B45309] font-mono tabular-nums">
                  {summary.late.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {latePct.toFixed(1)}% of total sessions
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs font-medium text-slate-500">
                  Absent &amp; Excused
                </p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                  {(summary.absent + summary.excused).toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {summary.absent.toLocaleString()} absent · {summary.excused.toLocaleString()} excused
                </p>
              </div>
            </section>

            {/* Distribution bar */}
            <section
              aria-labelledby="distribution-heading"
              className="bg-white border border-slate-200 rounded-lg p-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
                <h2
                  id="distribution-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Term Status Distribution
                </h2>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                  <span>
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#16A34A] mr-1.5 align-middle" />
                    Present {presentPct.toFixed(1)}%
                  </span>
                  <span>
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#D97706] mr-1.5 align-middle" />
                    Late {latePct.toFixed(1)}%
                  </span>
                  <span>
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#64748B] mr-1.5 align-middle" />
                    Excused {excusedPct.toFixed(1)}%
                  </span>
                  <span>
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#DC2626] mr-1.5 align-middle" />
                    Absent {absentPct.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div
                className="h-3.5 w-full rounded-sm overflow-hidden flex bg-slate-100"
                role="img"
                aria-label={`Present ${presentPct.toFixed(1)}%, Late ${latePct.toFixed(1)}%, Excused ${excusedPct.toFixed(1)}%, Absent ${absentPct.toFixed(1)}%`}
              >
                <div
                  className="bg-[#16A34A] h-full"
                  style={{width: `${presentPct}%`}}
                />
                <div
                  className="bg-[#D97706] h-full"
                  style={{width: `${latePct}%`}}
                />
                <div
                  className="bg-[#64748B] h-full"
                  style={{width: `${excusedPct}%`}}
                />
                <div
                  className="bg-[#DC2626] h-full"
                  style={{width: `${absentPct}%`}}
                />
              </div>
            </section>

            {/* Department Breakdown Table */}
            <section aria-labelledby="departments-heading">
              <div className="flex items-baseline justify-between gap-4 mb-3">
                <h2
                  id="departments-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Department Breakdown
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('records')}
                  className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Browse all records
                </button>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-sm min-w-[680px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="py-3 px-4 text-left">Department</th>
                      <th className="py-3 px-4 text-right">Sessions</th>
                      <th className="py-3 px-4 text-right">Present</th>
                      <th className="py-3 px-4 text-right">Late</th>
                      <th className="py-3 px-4 text-right">Absent</th>
                      <th className="py-3 px-4 text-right">Excused</th>
                      <th className="py-3 px-4 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {departments.map((dept) => (
                      <tr
                        key={dept.department}
                        onClick={() => handleDepartmentJump(dept.department)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {dept.department}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {dept.total.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#15803D] tabular-nums">
                          {dept.present.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#B45309] tabular-nums">
                          {dept.late.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#B91C1C] tabular-nums">
                          {dept.absent.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {dept.excused.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {dept.attendanceRate.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'records' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                  Attendance Records
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {queryResult.totalMatched.toLocaleString()} matched of{' '}
                  {summary.total.toLocaleString()} · Filtered rate{' '}
                  {queryResult.filteredSummary.attendanceRate.toFixed(1)}%
                </p>
              </div>
              <div className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap shrink-0">
                Query: {queryResult.queryMs.toFixed(2)} ms / {queryResult.queryBudgetMs} ms
              </div>
            </div>

            {/* Filter Toolbar */}
            <section
              aria-label="Filter attendance records"
              className="bg-white border border-slate-200 rounded-lg p-4 space-y-4"
            >
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search student ID, name, email, or course code..."
                    aria-label="Search attendance records"
                    className="w-full pl-9 pr-9 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-md focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setPage(1);
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={departmentFilter}
                    onChange={(e) => {
                      setDepartmentFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by department"
                    className="px-3 py-2 text-sm text-slate-800 bg-white border border-slate-200 rounded-md focus:border-[#1E3A5F] focus:outline-none cursor-pointer"
                  >
                    <option value="All">All departments</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={dateFrom}
                    min={store.dateBounds.min}
                    max={store.dateBounds.max}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Start date"
                    className="px-3 py-2 text-sm text-slate-800 bg-white border border-slate-200 rounded-md focus:border-[#1E3A5F] focus:outline-none font-mono"
                  />

                  <input
                    type="date"
                    value={dateTo}
                    min={store.dateBounds.min}
                    max={store.dateBounds.max}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    aria-label="End date"
                    className="px-3 py-2 text-sm text-slate-800 bg-white border border-slate-200 rounded-md focus:border-[#1E3A5F] focus:outline-none font-mono"
                  />

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
                  role="group"
                  aria-label="Filter by attendance status"
                >
                  {(['All', ...ATTENDANCE_STATUSES] as const).map((option) => {
                    const active = statusFilter === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setStatusFilter(option);
                          setPage(1);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                {(queryResult.sanitization.strippedChars > 0 ||
                  queryResult.sanitization.wasTruncated) && (
                  <p className="text-xs text-[#B45309] font-mono">
                    Input sanitized:{' '}
                    {queryResult.sanitization.strippedChars > 0 &&
                      `${queryResult.sanitization.strippedChars} control char(s) stripped`}
                    {queryResult.sanitization.strippedChars > 0 &&
                      queryResult.sanitization.wasTruncated &&
                      ' · '}
                    {queryResult.sanitization.wasTruncated &&
                      `capped at ${queryResult.sanitization.maxLength} chars`}
                  </p>
                )}
              </div>
            </section>

            {/* Data Table */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[820px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleSort('studentId')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                        >
                          Student ID {renderSortIcon('studentId')}
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleSort('studentName')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                        >
                          Student {renderSortIcon('studentName')}
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-left">Department</th>
                      <th className="py-2.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleSort('courseCode')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                        >
                          Course {renderSortIcon('courseCode')}
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleSort('date')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                        >
                          Session Date {renderSortIcon('date')}
                        </button>
                      </th>
                      <th className="py-2.5 px-4 text-left">Slot</th>
                      <th className="py-2.5 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => handleSort('status')}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                        >
                          Status {renderSortIcon('status')}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {queryResult.items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16 px-4 text-center">
                          <p className="text-sm font-medium text-slate-900">
                            No matching attendance records
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Adjust your search terms or clear active filters to view results.
                          </p>
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors cursor-pointer"
                          >
                            Clear filters
                          </button>
                        </td>
                      </tr>
                    ) : (
                      queryResult.items.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedRecord(row)}
                          className="h-10 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <td className="px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {row.studentId}
                          </td>
                          <td className="px-4 font-medium text-slate-900 whitespace-nowrap">
                            {row.studentName}
                          </td>
                          <td className="px-4 text-slate-600 whitespace-nowrap">
                            {row.department}
                          </td>
                          <td className="px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                            {row.courseCode}
                          </td>
                          <td className="px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {row.sessionDate}
                          </td>
                          <td className="px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {row.sessionSlot}
                          </td>
                          <td
                            className={`px-4 text-xs font-semibold whitespace-nowrap ${STATUS_INK[row.status]}`}
                          >
                            {row.status}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
                  <span>
                    {startRow.toLocaleString()}–{endRow.toLocaleString()} of{' '}
                    {queryResult.totalMatched.toLocaleString()}
                  </span>
                  <label className="inline-flex items-center gap-2">
                    <span className="font-sans text-slate-500">Rows</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      className="px-2 py-1 text-xs text-slate-800 bg-white border border-slate-200 rounded-sm cursor-pointer"
                    >
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={queryResult.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Previous
                  </button>
                  <span className="px-2 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                    Page {queryResult.page.toLocaleString()} /{' '}
                    {queryResult.totalPages.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={queryResult.page >= queryResult.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(queryResult.totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <EnvironmentPanel
            seedMs={store.seedMs}
            lastQueryMs={queryResult.queryMs}
            recordCount={summary.total}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 mt-8">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{appEnv.appTitle} · Fall 2026 Academic Term</span>
          <span className="font-mono tabular-nums">
            {summary.total.toLocaleString()} records indexed locally
          </span>
        </div>
      </footer>

      <RecordDetailDrawer
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onSave={handleSaveRecord}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AttendancePortal />
    </ErrorBoundary>
  );
}
