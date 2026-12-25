import {appEnv} from '@config/env';
import type {
  AttendanceQueryParams,
  AttendanceQueryResponse,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceSummary,
  DepartmentBreakdown,
  SanitizedQueryResult,
  SortDirection,
  SortField,
} from '@/types/attendance';

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'Present',
  'Late',
  'Absent',
  'Excused',
] as const;

export const DEPARTMENTS: readonly string[] = [
  'Computer Science',
  'Electrical Engineering',
  'Mathematics',
  'Mechanical Engineering',
  'Physics',
  'Economics',
  'Biology',
  'Data Science',
] as const;

const COURSES_BY_DEPT: Record<string, readonly string[]> = {
  'Computer Science': ['CS-101', 'CS-214', 'CS-308', 'CS-412', 'CS-445'],
  'Electrical Engineering': ['EE-110', 'EE-225', 'EE-310', 'EE-360', 'EE-420'],
  Mathematics: ['MATH-120', 'MATH-215', 'MATH-301', 'MATH-340', 'MATH-410'],
  'Mechanical Engineering': ['ME-105', 'ME-210', 'ME-305', 'ME-355', 'ME-418'],
  Physics: ['PHYS-115', 'PHYS-205', 'PHYS-312', 'PHYS-350', 'PHYS-402'],
  Economics: ['ECON-102', 'ECON-208', 'ECON-314', 'ECON-360', 'ECON-415'],
  Biology: ['BIO-104', 'BIO-212', 'BIO-308', 'BIO-344', 'BIO-410'],
  'Data Science': ['DS-101', 'DS-220', 'DS-315', 'DS-380', 'DS-430'],
};

const FIRST_NAMES: readonly string[] = [
  'Aarav', 'Maya', 'Liam', 'Sophia', 'Noah', 'Priya', 'Ethan', 'Zoe',
  'Lucas', 'Ananya', 'Mateo', 'Chloe', 'Owen', 'Hana', 'Julian', 'Amara',
  'Caleb', 'Nadia', 'Daniel', 'Clara', 'Arjun', 'Elena', 'Isaac', 'Mei',
  'Samuel', 'Riya', 'Nathan', 'Isla', 'Leo', 'Tessa', 'Kieran', 'Sana',
  'Felix', 'Layla', 'Adrian', 'Grace', 'Marcus', 'Iris', 'Devon', 'Leah',
];

const LAST_NAMES: readonly string[] = [
  'Patel', 'Chen', 'Okafor', 'Garcia', 'Nair', 'Kim', 'Bennett', 'Alvarez',
  'Haddad', 'Sharma', 'Rivera', 'Novak', 'Singh', 'Kowalski', 'Tanaka', 'Brooks',
  'Desai', 'Moreau', 'Park', 'Foster', 'Reddy', 'Silva', 'Vargas', 'Sullivan',
  'Iyer', 'Rahman', 'Hoffman', 'Cho', 'Hayes', 'Mendes', 'Gupta', 'Wallace',
  'Mehta', 'Keller', 'Santos', 'Price', 'Banerjee', 'Olsen', 'Rao', 'Mercer',
];

const SESSION_SLOTS: readonly string[] = [
  '08:30 AM',
  '10:00 AM',
  '11:30 AM',
  '01:30 PM',
  '03:00 PM',
  '04:30 PM',
];

const STATUS_RANK: Record<AttendanceStatus, number> = {
  Present: 0,
  Late: 1,
  Excused: 2,
  Absent: 3,
};

// Strips C0/C1 control chars, DEL, zero-width spaces, BOM, and bidi overrides
const CONTROL_CHAR_REGEX =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const WHITESPACE_COLLAPSE_REGEX = /\s+/g;

const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const FORMULA_INJECTION_REGEX = /^[=+\-@\t\r]/;

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function dateIsoToInt(iso: string): number {
  if (!DATE_ISO_REGEX.test(iso)) {
    return 0;
  }
  const y = Number.parseInt(iso.slice(0, 4), 10);
  const m = Number.parseInt(iso.slice(5, 7), 10);
  const d = Number.parseInt(iso.slice(8, 10), 10);
  if (m < 1 || m > 12 || d < 1 || d > 31) {
    return 0;
  }
  return y * 10000 + m * 100 + d;
}

function buildAcademicDates(): {isoDates: string[]; intDates: number[]} {
  const isoDates: string[] = [];
  const intDates: number[] = [];
  // 80 weekday instruction sessions spanning Sep 2026 - Dec 2026
  const start = new Date(Date.UTC(2026, 8, 1));
  const cursor = new Date(start.getTime());
  while (isoDates.length < 80) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cursor.getUTCDate()).padStart(2, '0');
      const iso = `${y}-${m}-${d}`;
      isoDates.push(iso);
      intDates.push(y * 10000 + (cursor.getUTCMonth() + 1) * 100 + cursor.getUTCDate());
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return {isoDates, intDates};
}

function pickStatus(rand: number): AttendanceStatus {
  if (rand < 0.815) return 'Present';
  if (rand < 0.905) return 'Late';
  if (rand < 0.968) return 'Absent';
  return 'Excused';
}

function calcRate(present: number, late: number, excused: number, total: number): number {
  if (total === 0) return 0;
  // Present & Excused count full credit; Late counts as 0.75 attendance credit
  const weighted = present + excused + late * 0.75;
  return Math.round((weighted / total) * 1000) / 10;
}

export function sanitizeQuery(
  rawInput: unknown,
  maxLength: number = appEnv.maxQueryLength,
): SanitizedQueryResult {
  const safeMax = Number.isFinite(maxLength) && maxLength > 0 ? Math.floor(maxLength) : 64;
  const raw = typeof rawInput === 'string' ? rawInput : '';

  let strippedChars = 0;
  const withoutControls = raw.replace(CONTROL_CHAR_REGEX, () => {
    strippedChars += 1;
    return ' ';
  });

  const normalized = withoutControls.replace(WHITESPACE_COLLAPSE_REGEX, ' ').trim();
  const wasTruncated = normalized.length > safeMax;
  const value = wasTruncated ? normalized.slice(0, safeMax).trim() : normalized;

  return {
    raw,
    value,
    strippedChars,
    wasTruncated,
    maxLength: safeMax,
  };
}

export function sanitizeNotes(rawInput: unknown, maxLength: number = 240): string {
  if (typeof rawInput !== 'string') return '';
  return rawInput
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(WHITESPACE_COLLAPSE_REGEX, ' ')
    .trim()
    .slice(0, maxLength);
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value);
  const neutralized = FORMULA_INJECTION_REGEX.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildAttendanceCsv(records: readonly AttendanceRecord[]): string {
  const header = [
    'Student ID',
    'Student Name',
    'Email',
    'Department',
    'Course Code',
    'Session Date',
    'Session Slot',
    'Status',
    'Notes',
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines = records.map((row) =>
    [
      row.studentId,
      row.studentName,
      row.email,
      row.department,
      row.courseCode,
      row.sessionDate,
      row.sessionSlot,
      row.status,
      row.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...lines].join('\n');
}

export interface AttendanceStoreOptions {
  readonly datasetSize?: number;
  readonly seed?: number;
  readonly defaultPageSize?: number;
  readonly maxQueryLength?: number;
  readonly seedBudgetMs?: number;
  readonly queryBudgetMs?: number;
}

export class AttendanceStore {
  public readonly datasetSize: number;
  public readonly seedMs: number;
  public readonly seedBudgetMs: number;
  public readonly queryBudgetMs: number;
  public readonly defaultPageSize: number;
  public readonly maxQueryLength: number;
  public readonly dateBounds: {readonly min: string; readonly max: string};

  private readonly records: AttendanceRecord[];
  private readonly searchIndex: string[];
  private readonly dateKeys: Int32Array;
  private readonly allIndices: number[];
  private readonly sortedByDateDesc: number[];
  private readonly statusBuckets: Record<AttendanceStatus, number[]>;
  private readonly deptBuckets: Map<string, number[]>;
  private readonly deptSummaryMap: Map<
    string,
    {total: number; present: number; late: number; absent: number; excused: number}
  >;
  private overallCounts: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
  };
  private lastQueryMs: number = 0;

  constructor(options: AttendanceStoreOptions = {}) {
    const size = options.datasetSize ?? appEnv.datasetSize;
    this.datasetSize = Math.max(0, Math.floor(size));
    this.seedBudgetMs = options.seedBudgetMs ?? appEnv.seedBudgetMs;
    this.queryBudgetMs = options.queryBudgetMs ?? appEnv.queryBudgetMs;
    this.defaultPageSize = options.defaultPageSize ?? appEnv.pageSize;
    this.maxQueryLength = options.maxQueryLength ?? appEnv.maxQueryLength;

    const start = nowMs();
    const rand = createMulberry32(options.seed ?? 20261225);
    const {isoDates, intDates} = buildAcademicDates();

    this.dateBounds = {
      min: isoDates[0],
      max: isoDates[isoDates.length - 1],
    };

    // Build a deterministic roster of 2,200 unique students reused across sessions
    const rosterCount = 2200;
    const rosterIds = new Array<string>(rosterCount);
    const rosterNames = new Array<string>(rosterCount);
    const rosterEmails = new Array<string>(rosterCount);
    const rosterDepts = new Array<string>(rosterCount);
    const rosterLower = new Array<string>(rosterCount);

    for (let r = 0; r < rosterCount; r += 1) {
      const fn = FIRST_NAMES[r % FIRST_NAMES.length];
      const ln = LAST_NAMES[Math.floor(r / FIRST_NAMES.length) % LAST_NAMES.length];
      const suffix = r >= FIRST_NAMES.length * LAST_NAMES.length ? ` ${Math.floor(r / 1600) + 1}` : '';
      const fullName = `${fn} ${ln}${suffix}`;
      const idNum = 100000 + r;
      const studentId = `STU-${idNum}`;
      const email = `${fn.toLowerCase()}.${ln.toLowerCase()}.${idNum}@university.edu`;
      const dept = DEPARTMENTS[r % DEPARTMENTS.length];

      rosterIds[r] = studentId;
      rosterNames[r] = fullName;
      rosterEmails[r] = email;
      rosterDepts[r] = dept;
      rosterLower[r] = `${studentId.toLowerCase()} ${fullName.toLowerCase()} ${email.toLowerCase()} ${dept.toLowerCase()}`;
    }

    this.records = new Array<AttendanceRecord>(this.datasetSize);
    this.searchIndex = new Array<string>(this.datasetSize);
    this.dateKeys = new Int32Array(this.datasetSize);
    this.allIndices = new Array<number>(this.datasetSize);

    this.statusBuckets = {
      Present: [],
      Late: [],
      Absent: [],
      Excused: [],
    };
    this.deptBuckets = new Map<string, number[]>();
    this.deptSummaryMap = new Map();

    for (const dept of DEPARTMENTS) {
      this.deptBuckets.set(dept, []);
      this.deptSummaryMap.set(dept, {
        total: 0,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
      });
    }

    let presentTotal = 0;
    let lateTotal = 0;
    let absentTotal = 0;
    let excusedTotal = 0;

    const notePool: readonly string[] = [
      '',
      '',
      '',
      '',
      '',
      'Arrived 10 min after roll call',
      'Lab safety check completed',
      'Medical note submitted',
      'University athletics travel',
      'Prior faculty approval logged',
      'Follow-up advising scheduled',
    ];

    const dateLen = isoDates.length;
    const slotLen = SESSION_SLOTS.length;
    const noteLen = notePool.length;

    for (let i = 0; i < this.datasetSize; i += 1) {
      const rIdx = i % rosterCount;
      const department = rosterDepts[rIdx];
      const courses = COURSES_BY_DEPT[department];
      const courseCode = courses[Math.floor(rand() * courses.length)];
      const dIdx = Math.floor(rand() * dateLen);
      const sessionDate = isoDates[dIdx];
      const sessionSlot = SESSION_SLOTS[Math.floor(rand() * slotLen)];
      const status = pickStatus(rand());
      const notes =
        status === 'Present'
          ? ''
          : status === 'Excused'
            ? 'Prior faculty approval logged'
            : notePool[Math.floor(rand() * noteLen)];

      this.records[i] = {
        id: i + 1,
        studentId: rosterIds[rIdx],
        studentName: rosterNames[rIdx],
        email: rosterEmails[rIdx],
        department,
        courseCode,
        sessionDate,
        sessionSlot,
        status,
        notes,
      };

      this.searchIndex[i] = `${rosterLower[rIdx]} ${courseCode.toLowerCase()}`;
      this.dateKeys[i] = intDates[dIdx];
      this.allIndices[i] = i;

      this.statusBuckets[status].push(i);
      this.deptBuckets.get(department)?.push(i);

      const deptCounts = this.deptSummaryMap.get(department)!;
      deptCounts.total += 1;

      if (status === 'Present') {
        presentTotal += 1;
        deptCounts.present += 1;
      } else if (status === 'Late') {
        lateTotal += 1;
        deptCounts.late += 1;
      } else if (status === 'Absent') {
        absentTotal += 1;
        deptCounts.absent += 1;
      } else {
        excusedTotal += 1;
        deptCounts.excused += 1;
      }
    }

    // Pre-sort index order by date descending so unfiltered pagination is O(pageSize)
    this.sortedByDateDesc = this.allIndices.slice().sort((a, b) => {
      const diff = this.dateKeys[b] - this.dateKeys[a];
      return diff !== 0 ? diff : b - a;
    });

    this.overallCounts = {
      total: this.datasetSize,
      present: presentTotal,
      late: lateTotal,
      absent: absentTotal,
      excused: excusedTotal,
    };

    this.seedMs = Math.round((nowMs() - start) * 100) / 100;
  }

  public getLastQueryMs(): number {
    return this.lastQueryMs;
  }

  public getSummary(): AttendanceSummary {
    const {total, present, late, absent, excused} = this.overallCounts;
    return {
      total,
      present,
      late,
      absent,
      excused,
      attendanceRate: calcRate(present, late, excused, total),
    };
  }

  public getDepartmentBreakdowns(): DepartmentBreakdown[] {
    return DEPARTMENTS.map((department) => {
      const c = this.deptSummaryMap.get(department)!;
      return {
        department,
        total: c.total,
        present: c.present,
        late: c.late,
        absent: c.absent,
        excused: c.excused,
        attendanceRate: calcRate(c.present, c.late, c.excused, c.total),
      };
    }).sort((a, b) => b.attendanceRate - a.attendanceRate);
  }

  public getRecordById(id: number): AttendanceRecord | undefined {
    const idx = id - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.records.length) {
      return undefined;
    }
    return this.records[idx];
  }

  public updateRecordStatus(
    id: number,
    nextStatus: AttendanceStatus,
    notes?: string,
  ): AttendanceRecord | undefined {
    const idx = id - 1;
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.records.length) {
      return undefined;
    }
    const record = this.records[idx];
    const prevStatus = record.status;

    if (prevStatus !== nextStatus) {
      record.status = nextStatus;

      // Update status buckets cleanly
      const prevBucket = this.statusBuckets[prevStatus];
      const pos = prevBucket.indexOf(idx);
      if (pos !== -1) {
        prevBucket[pos] = prevBucket[prevBucket.length - 1];
        prevBucket.pop();
      }
      this.statusBuckets[nextStatus].push(idx);

      // Update overall and department counters in O(1)
      const deptCounts = this.deptSummaryMap.get(record.department);
      if (prevStatus === 'Present') {
        this.overallCounts.present -= 1;
        if (deptCounts) deptCounts.present -= 1;
      } else if (prevStatus === 'Late') {
        this.overallCounts.late -= 1;
        if (deptCounts) deptCounts.late -= 1;
      } else if (prevStatus === 'Absent') {
        this.overallCounts.absent -= 1;
        if (deptCounts) deptCounts.absent -= 1;
      } else {
        this.overallCounts.excused -= 1;
        if (deptCounts) deptCounts.excused -= 1;
      }

      if (nextStatus === 'Present') {
        this.overallCounts.present += 1;
        if (deptCounts) deptCounts.present += 1;
      } else if (nextStatus === 'Late') {
        this.overallCounts.late += 1;
        if (deptCounts) deptCounts.late += 1;
      } else if (nextStatus === 'Absent') {
        this.overallCounts.absent += 1;
        if (deptCounts) deptCounts.absent += 1;
      } else {
        this.overallCounts.excused += 1;
        if (deptCounts) deptCounts.excused += 1;
      }
    }

    if (notes !== undefined) {
      record.notes = sanitizeNotes(notes);
    }

    return record;
  }

  public query(params: AttendanceQueryParams = {}): AttendanceQueryResponse {
    const start = nowMs();

    const sanitization = sanitizeQuery(params.query, this.maxQueryLength);
    const searchLower = sanitization.value.toLowerCase();
    const tokens = searchLower ? searchLower.split(' ').filter(Boolean) : [];

    const statusFilter: AttendanceStatus | 'All' =
      params.status && params.status !== 'All' && ATTENDANCE_STATUSES.includes(params.status)
        ? params.status
        : 'All';

    const deptFilter =
      params.department &&
      params.department !== 'All' &&
      this.deptBuckets.has(params.department)
        ? params.department
        : 'All';

    let fromInt = params.dateFrom ? dateIsoToInt(params.dateFrom) : 0;
    let toInt = params.dateTo ? dateIsoToInt(params.dateTo) : 0;
    // Defensive guard: if user selects inverted range, swap safely
    if (fromInt > 0 && toInt > 0 && fromInt > toInt) {
      const tmp = fromInt;
      fromInt = toInt;
      toInt = tmp;
    }

    const sortBy: SortField = params.sortBy ?? 'date';
    const sortDir: SortDirection = params.sortDir === 'asc' ? 'asc' : 'desc';

    // Safe page size & page clamping
    const rawPageSize = params.pageSize ?? this.defaultPageSize;
    const pageSize =
      Number.isFinite(rawPageSize) && rawPageSize > 0
        ? Math.min(200, Math.max(5, Math.floor(rawPageSize)))
        : this.defaultPageSize;

    // Fast path: unfiltered date sort uses pre-computed sorted index in O(pageSize)
    const isUnfiltered =
      tokens.length === 0 &&
      statusFilter === 'All' &&
      deptFilter === 'All' &&
      fromInt === 0 &&
      toInt === 0;

    if (isUnfiltered && sortBy === 'date') {
      const totalMatched = this.datasetSize;
      const totalPages = Math.max(1, Math.ceil(totalMatched / pageSize));
      const rawPage = params.page ?? 1;
      const safePage =
        Number.isFinite(rawPage) && rawPage >= 1
          ? Math.min(totalPages, Math.floor(rawPage))
          : 1;
      const offset = (safePage - 1) * pageSize;
      const end = Math.min(totalMatched, offset + pageSize);
      const count = Math.max(0, end - offset);
      const items: AttendanceRecord[] = new Array(count);

      if (sortDir === 'desc') {
        for (let i = 0; i < count; i += 1) {
          items[i] = this.records[this.sortedByDateDesc[offset + i]];
        }
      } else {
        for (let i = 0; i < count; i += 1) {
          items[i] = this.records[this.sortedByDateDesc[totalMatched - 1 - offset - i]];
        }
      }

      const elapsed = Math.round((nowMs() - start) * 100) / 100;
      this.lastQueryMs = elapsed;

      return {
        items,
        totalMatched,
        page: safePage,
        pageSize,
        totalPages,
        queryMs: elapsed,
        queryBudgetMs: this.queryBudgetMs,
        budgetExceeded: elapsed > this.queryBudgetMs,
        sanitization,
        filteredSummary: this.getSummary(),
      };
    }

    // Pick smallest candidate bucket to minimize scan work
    let candidates: number[] = this.allIndices;
    if (statusFilter !== 'All' && deptFilter !== 'All') {
      const sBucket = this.statusBuckets[statusFilter];
      const dBucket = this.deptBuckets.get(deptFilter)!;
      candidates = sBucket.length <= dBucket.length ? sBucket : dBucket;
    } else if (statusFilter !== 'All') {
      candidates = this.statusBuckets[statusFilter];
    } else if (deptFilter !== 'All') {
      candidates = this.deptBuckets.get(deptFilter)!;
    }

    const matched: number[] = [];
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;

    const hasTokens = tokens.length > 0;
    const hasFrom = fromInt > 0;
    const hasTo = toInt > 0;
    const checkStatus = statusFilter !== 'All' && candidates !== this.statusBuckets[statusFilter];
    const checkDept = deptFilter !== 'All' && candidates !== this.deptBuckets.get(deptFilter);

    const len = candidates.length;
    for (let i = 0; i < len; i += 1) {
      const idx = candidates[i];
      const rec = this.records[idx];

      if (checkStatus && rec.status !== statusFilter) continue;
      if (checkDept && rec.department !== deptFilter) continue;

      if (hasFrom || hasTo) {
        const dk = this.dateKeys[idx];
        if (hasFrom && dk < fromInt) continue;
        if (hasTo && dk > toInt) continue;
      }

      if (hasTokens) {
        const hay = this.searchIndex[idx];
        let allMatch = true;
        for (let t = 0; t < tokens.length; t += 1) {
          if (!hay.includes(tokens[t])) {
            allMatch = false;
            break;
          }
        }
        if (!allMatch) continue;
      }

      matched.push(idx);
      if (rec.status === 'Present') present += 1;
      else if (rec.status === 'Late') late += 1;
      else if (rec.status === 'Absent') absent += 1;
      else excused += 1;
    }

    const totalMatched = matched.length;
    const dirFactor = sortDir === 'asc' ? 1 : -1;

    if (totalMatched > 1) {
      if (sortBy === 'date') {
        matched.sort((a, b) => {
          const diff = this.dateKeys[a] - this.dateKeys[b];
          return diff !== 0 ? diff * dirFactor : (a - b) * dirFactor;
        });
      } else if (sortBy === 'studentName') {
        matched.sort(
          (a, b) =>
            this.records[a].studentName.localeCompare(this.records[b].studentName) *
            dirFactor,
        );
      } else if (sortBy === 'studentId') {
        matched.sort((a, b) =>
          this.records[a].studentId.localeCompare(this.records[b].studentId) *
          dirFactor,
        );
      } else if (sortBy === 'courseCode') {
        matched.sort((a, b) =>
          this.records[a].courseCode.localeCompare(this.records[b].courseCode) *
          dirFactor,
        );
      } else if (sortBy === 'status') {
        matched.sort(
          (a, b) =>
            (STATUS_RANK[this.records[a].status] -
              STATUS_RANK[this.records[b].status]) *
            dirFactor,
        );
      }
    }

    const totalPages = Math.max(1, Math.ceil(totalMatched / pageSize));
    const rawPage = params.page ?? 1;
    const safePage =
      Number.isFinite(rawPage) && rawPage >= 1
        ? Math.min(totalPages, Math.floor(rawPage))
        : 1;

    const offset = (safePage - 1) * pageSize;
    const end = Math.min(totalMatched, offset + pageSize);
    const items: AttendanceRecord[] = new Array(Math.max(0, end - offset));
    for (let i = offset; i < end; i += 1) {
      items[i - offset] = this.records[matched[i]];
    }

    const elapsed = Math.round((nowMs() - start) * 100) / 100;
    this.lastQueryMs = elapsed;

    return {
      items,
      totalMatched,
      page: safePage,
      pageSize,
      totalPages,
      queryMs: elapsed,
      queryBudgetMs: this.queryBudgetMs,
      budgetExceeded: elapsed > this.queryBudgetMs,
      sanitization,
      filteredSummary: {
        total: totalMatched,
        present,
        late,
        absent,
        excused,
        attendanceRate: calcRate(present, late, excused, totalMatched),
      },
    };
  }
}

let singletonStore: AttendanceStore | null = null;

export function getAttendanceStore(): AttendanceStore {
  if (!singletonStore) {
    singletonStore = new AttendanceStore();
  }
  return singletonStore;
}
