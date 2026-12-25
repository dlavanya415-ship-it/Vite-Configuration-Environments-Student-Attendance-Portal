import {ATTENDANCE_STATUSES, sanitizeNotes} from '@data/attendanceStore';
import type {AttendanceRecord, AttendanceStatus} from '@/types/attendance';
import {X} from 'lucide-react';
import {useEffect, useState} from 'react';

interface RecordDetailDrawerProps {
  record: AttendanceRecord | null;
  onClose: () => void;
  onSave: (id: number, status: AttendanceStatus, notes: string) => void;
}

const STATUS_TEXT_COLOR: Record<AttendanceStatus, string> = {
  Present: 'text-[#15803D]',
  Late: 'text-[#B45309]',
  Absent: 'text-[#B91C1C]',
  Excused: 'text-slate-600',
};

export function RecordDetailDrawer({
  record,
  onClose,
  onSave,
}: RecordDetailDrawerProps) {
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (record) {
      setStatus(record.status);
      setNotes(record.notes);
    }
  }, [record]);

  useEffect(() => {
    if (!record) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [record, onClose]);

  if (!record) {
    return null;
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSave(record.id, status, sanitizeNotes(notes));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/25"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-white border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="min-w-0">
            <h2
              id="record-drawer-title"
              className="text-lg font-semibold text-slate-900 truncate"
            >
              {record.studentName}
            </h2>
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {record.studentId} · {record.courseCode} · {record.sessionDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close record details"
            className="p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-y-auto">
          <div className="p-6 space-y-6 flex-1">
            <dl className="divide-y divide-slate-100 border-t border-b border-slate-200 text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-slate-900 font-mono text-xs truncate">
                  {record.email}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-500">Department</dt>
                <dd className="text-slate-900">{record.department}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-500">Session</dt>
                <dd className="text-slate-900 font-mono text-xs tabular-nums">
                  {record.sessionDate} · {record.sessionSlot}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-500">Current Status</dt>
                <dd className={`font-medium ${STATUS_TEXT_COLOR[record.status]}`}>
                  {record.status}
                </dd>
              </div>
            </dl>

            <fieldset>
              <legend className="text-xs font-medium text-slate-700 mb-2.5">
                Update Attendance Status
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {ATTENDANCE_STATUSES.map((option) => {
                  const selected = status === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatus(option)}
                      className={`px-3 py-2.5 text-sm font-medium rounded-md border transition-colors cursor-pointer text-left ${
                        selected
                          ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="attendance-notes"
                className="block text-xs font-medium text-slate-700 mb-2"
              >
                Session Notes
              </label>
              <textarea
                id="attendance-notes"
                rows={4}
                maxLength={240}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (control characters stripped on save)"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-md focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] focus:outline-none resize-none"
              />
              <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                {notes.length} / 240 characters
              </p>
            </div>
          </div>

          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors cursor-pointer whitespace-nowrap"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
