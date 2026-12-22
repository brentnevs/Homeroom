import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, Users } from 'lucide-react';
import { ClassRoom, Enrollment } from '../types';
import { ProgressBar } from './ProgressBar';
import { formatDuration } from '../lib/validation';

interface CrossYearProgressViewProps {
  enrollments: Enrollment[];
  classes: ClassRoom[];
  loading: boolean;
  onOpenClass: (classId: string) => void;
  initialStudentEmail?: string;
}

interface StudentAggregate {
  email: string;
  name: string;
  enrollments: Enrollment[];
  years: string[];
  parentEmails: string[];
  completedTotal: number;
  assignmentsTotal: number;
  readingsTotal: number;
  timeSpentTotal: number;
  avgScore: number;
}

export function CrossYearProgressView({
  enrollments,
  classes,
  loading,
  onOpenClass,
  initialStudentEmail = '',
}: CrossYearProgressViewProps) {
  const [search, setSearch] = useState(initialStudentEmail);
  const [yearFilter, setYearFilter] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(initialStudentEmail || null);

  const classMap = useMemo(() => {
    const map = new Map<string, ClassRoom>();
    classes.forEach((c) => map.set(c.id, c));
    return map;
  }, [classes]);

  const allYears = useMemo(() => {
    const set = new Set<string>();
    enrollments.forEach((e) => set.add(e.academicYear));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [enrollments]);

  const students = useMemo<StudentAggregate[]>(() => {
    const byEmail = new Map<string, Enrollment[]>();
    enrollments.forEach((e) => {
      if (yearFilter !== 'all' && e.academicYear !== yearFilter) return;
      const list = byEmail.get(e.studentEmail) || [];
      list.push(e);
      byEmail.set(e.studentEmail, list);
    });

    const out: StudentAggregate[] = [];
    byEmail.forEach((list, email) => {
      const sorted = [...list].sort((a, b) => {
        if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
        return a.className.localeCompare(b.className);
      });
      const completedTotal = sorted.reduce((sum, e) => sum + (e.completedCount || 0), 0);
      const assignmentsTotal = sorted.reduce((sum, e) => sum + (e.totalAssignments || 0), 0);
      const readingsTotal = sorted.reduce((sum, e) => sum + (e.readingCompletedCount || 0), 0);
      const timeSpentTotal = sorted.reduce((sum, e) => sum + (e.totalTimeSpentSeconds || 0), 0);
      const scored = sorted.filter((e) => e.completedCount > 0);
      const avgScore =
        scored.length > 0
          ? Math.round(scored.reduce((sum, e) => sum + (e.averageScore || 0), 0) / scored.length)
          : 0;
      const parentSet = new Set<string>();
      sorted.forEach((e) => e.parentEmails.forEach((p) => parentSet.add(p)));
      const years = Array.from(new Set(sorted.map((e) => e.academicYear))).sort((a, b) =>
        b.localeCompare(a)
      );

      out.push({
        email,
        name: sorted[0]?.studentName || email,
        enrollments: sorted,
        years,
        parentEmails: Array.from(parentSet),
        completedTotal,
        assignmentsTotal,
        readingsTotal,
        timeSpentTotal,
        avgScore,
      });
    });

    const q = search.trim().toLowerCase();
    return out
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.enrollments.some((e) => e.className.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [enrollments, yearFilter, search]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-64 bg-[#E2DDD2] rounded-md animate-pulse" />
        <div className="h-48 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C241E]">
          Cross-class &amp; multi-year progress
        </h1>
        <p className="text-sm text-[#4A554E] mt-1">
          Inspect each student&apos;s homework completion across all classes you teach or co-teach, spanning past and current academic years.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2DDD2]">
        <div className="flex items-center gap-1 p-1 bg-[#E2DDD2]/60 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setYearFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              yearFilter === 'all' ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4A554E] hover:text-[#1C241E]'
            }`}
          >
            All years
          </button>
          {allYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                yearFilter === yr ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4A554E] hover:text-[#1C241E]'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#67726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by student, email, or class..."
            aria-label="Filter students"
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
          />
        </div>
      </div>

      {students.length === 0 ? (
        <div className="bg-white border border-[#E2DDD2] rounded-xl px-6 py-12 text-center">
          <Users className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3 stroke-[1.5]" />
          <p className="text-sm font-medium text-[#1C241E]">No student records yet</p>
          <p className="text-xs text-[#67726B] mt-1">
            Invite students by email or share a class join code to track completion across years.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden divide-y divide-[#E2DDD2]">
          {/* Table Header */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-3 bg-[#FAF8F3] text-xs font-medium text-[#67726B]">
            <div className="col-span-4">Student</div>
            <div className="col-span-2">Years &amp; classes</div>
            <div className="col-span-4">Overall completion</div>
            <div className="col-span-2 text-right">Avg score</div>
          </div>

          {students.map((s) => {
            const isOpen = expanded === s.email;
            return (
              <div key={s.email}>
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : s.email)}
                  className="w-full px-5 py-4 hover:bg-[#FAF8F3] transition-colors text-left grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center"
                >
                  <div className="lg:col-span-4 flex items-center gap-2.5 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-[#67726B] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#67726B] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1C241E] truncate">{s.name}</div>
                      <div className="text-xs text-[#67726B] truncate">{s.email}</div>
                    </div>
                  </div>
                  <div className="lg:col-span-2 text-xs text-[#4A554E] tabular-nums pl-6 lg:pl-0">
                    {s.enrollments.length} {s.enrollments.length === 1 ? 'class' : 'classes'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {s.years.length} {s.years.length === 1 ? 'year' : 'years'}
                  </div>
                  <div className="lg:col-span-4 pl-6 lg:pl-0">
                    <ProgressBar completed={s.completedTotal} total={s.assignmentsTotal} />
                  </div>
                  <div className="lg:col-span-2 pl-6 lg:pl-0 lg:text-right font-mono text-sm tabular-nums text-[#1C241E]">
                    {s.completedTotal > 0 ? `${s.avgScore}%` : '—'}
                    <span className="block text-[11px] font-sans text-[#67726B]">
                      {s.readingsTotal} {s.readingsTotal === 1 ? 'reading' : 'readings'}
                      {s.timeSpentTotal > 0 ? ` · ${formatDuration(s.timeSpentTotal, true)}` : ''}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="bg-[#FAF8F3] px-5 sm:px-11 py-4 border-t border-[#E2DDD2] space-y-3">
                    {s.parentEmails.length > 0 && (
                      <div className="text-xs text-[#4A554E]">
                        Parents shared: <span className="text-[#1C241E]">{s.parentEmails.join(', ')}</span>
                      </div>
                    )}
                    <div className="divide-y divide-[#E2DDD2] border-t border-[#E2DDD2]">
                      {s.enrollments.map((enr) => {
                        const canOpen = classMap.has(enr.classId);
                        return (
                          <div
                            key={enr.id}
                            className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                          >
                            <div className="sm:col-span-5 min-w-0">
                              <div className="text-xs text-[#67726B] tabular-nums">
                                {enr.academicYear} · {enr.term} · {enr.teacherName}
                              </div>
                              {canOpen ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenClass(enr.classId)}
                                  className="text-sm font-medium text-[#1F513F] hover:underline truncate block mt-0.5"
                                >
                                  {enr.className}
                                </button>
                              ) : (
                                <div className="text-sm font-medium text-[#1C241E] truncate mt-0.5">
                                  {enr.className}
                                </div>
                              )}
                            </div>
                            <div className="sm:col-span-5">
                              <ProgressBar
                                completed={enr.completedCount || 0}
                                total={enr.totalAssignments || 0}
                                compact
                              />
                            </div>
                            <div className="sm:col-span-2 sm:text-right font-mono text-xs tabular-nums text-[#374151]">
                              {enr.completedCount > 0 ? `${enr.averageScore}% avg` : 'Pending'}
                              {(enr.totalTimeSpentSeconds || 0) > 0 && (
                                <span className="block text-[11px] font-sans text-[#67726B]">
                                  {formatDuration(enr.totalTimeSpentSeconds, true)}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
