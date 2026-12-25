export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'Excused';

export type SortField = 'date' | 'studentName' | 'studentId' | 'courseCode' | 'status';

export type SortDirection = 'asc' | 'desc';

export type AppBuildMode = 'development' | 'staging' | 'production';

export type SourceMapMode = boolean | 'hidden' | 'inline';

export interface AttendanceRecord {
  readonly id: number;
  readonly studentId: string;
  readonly studentName: string;
  readonly email: string;
  readonly department: string;
  readonly courseCode: string;
  readonly sessionDate: string; // YYYY-MM-DD
  readonly sessionSlot: string;
  status: AttendanceStatus;
  notes: string;
}

export interface SanitizedQueryResult {
  readonly raw: string;
  readonly value: string;
  readonly strippedChars: number;
  readonly wasTruncated: boolean;
  readonly maxLength: number;
}

export interface AttendanceQueryParams {
  readonly query?: unknown;
  readonly status?: AttendanceStatus | 'All';
  readonly department?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly sortBy?: SortField;
  readonly sortDir?: SortDirection;
  readonly page?: number;
  readonly pageSize?: number;
}

export interface AttendanceSummary {
  readonly total: number;
  readonly present: number;
  readonly late: number;
  readonly absent: number;
  readonly excused: number;
  readonly attendanceRate: number;
}

export interface DepartmentBreakdown {
  readonly department: string;
  readonly total: number;
  readonly present: number;
  readonly late: number;
  readonly absent: number;
  readonly excused: number;
  readonly attendanceRate: number;
}

export interface AttendanceQueryResponse {
  readonly items: readonly AttendanceRecord[];
  readonly totalMatched: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly queryMs: number;
  readonly queryBudgetMs: number;
  readonly budgetExceeded: boolean;
  readonly sanitization: SanitizedQueryResult;
  readonly filteredSummary: AttendanceSummary;
}

export interface AppEnvironmentConfig {
  readonly mode: AppBuildMode;
  readonly appTitle: string;
  readonly apiBaseUrl: string;
  readonly datasetSize: number;
  readonly pageSize: number;
  readonly maxQueryLength: number;
  readonly seedBudgetMs: number;
  readonly queryBudgetMs: number;
  readonly sourcemapMode: SourceMapMode;
  readonly buildTarget: string;
}
