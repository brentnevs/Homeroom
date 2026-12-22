import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  Search,
  TrendingUp,
} from 'lucide-react';
import { ClassRoom, Enrollment } from '../types';
import { exportEnrollmentsReportCsv } from '../lib/csvExport';
import { completionLabel, formatDuration } from '../lib/validation';

interface TeacherReportsViewProps {
  classes: ClassRoom[];
  enrollments: Enrollment[];
  loading: boolean;
  onOpenClass: (classId: string) => void;
  onInspectStudent: (studentEmail: string) => void;
}

type SortKey = 'name' | 'completion' | 'score' | 'time';

interface StudentRow {
  email: string;
  name: string;
  classCount: number;
  yearsCount: number;
  completedTotal: number;
  assignmentsTotal: number;
  completionRate: number;
  avgScore: number;
  readingsTotal: number;
  timeSpentSecs: number;
  status: ReturnType<typeof completionLabel>;
}

interface ClassRow {
  id: string;
  name: string;
  academicYear: string;
  term: string;
  studentCount: number;
  completedSum: number;
  totalSum: number;
  completionRate: number;
  avgScore: number;
  timeSpentSecs: number;
  readingsTotal: number;
}

export function TeacherReportsView({
  classes,
  enrollments,
  loading,
  onOpenClass,
  onInspectStudent,
}: TeacherReportsViewProps) {
  const [yearFilter, setYearFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('completion');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [hoveredDot, setHoveredDot] = useState<StudentRow | null>(null);

  const years = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => set.add(c.academicYear));
    enrollments.forEach((e) => set.add(e.academicYear));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [classes, enrollments]);

  const classOptions = useMemo(() => {
    return classes
      .filter((c) => yearFilter === 'all' || c.academicYear === yearFilter)
      .sort((a, b) => {
        if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
        return a.name.localeCompare(b.name);
      });
  }, [classes, yearFilter]);

  const scopedEnrollments = useMemo(() => {
    return enrollments.filter((e) => {
      if (yearFilter !== 'all' && e.academicYear !== yearFilter) return false;
      if (classFilter !== 'all' && e.classId !== classFilter) return false;
      return true;
    });
  }, [enrollments, yearFilter, classFilter]);

  const summary = useMemo(() => {
    const completedSum = scopedEnrollments.reduce((s, e) => s + (e.completedCount || 0), 0);
    const totalSum = scopedEnrollments.reduce((s, e) => s + (e.totalAssignments || 0), 0);
    const completionRate = totalSum > 0 ? Math.min(100, Math.round((completedSum / totalSum) * 100)) : 0;
    const scored = scopedEnrollments.filter((e) => (e.completedCount || 0) > 0);
    const avgScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, e) => s + (e.averageScore || 0), 0) / scored.length)
        : 0;
    const totalTimeSecs = scopedEnrollments.reduce((s, e) => s + (e.totalTimeSpentSeconds || 0), 0);
    const readingsTotal = scopedEnrollments.reduce((s, e) => s + (e.readingCompletedCount || 0), 0);
    const avgTimePerAsg = completedSum > 0 ? Math.round(totalTimeSecs / completedSum) : 0;
    const uniqueStudents = new Set(scopedEnrollments.map((e) => e.studentEmail)).size;

    return {
      completedSum,
      totalSum,
      completionRate,
      avgScore,
      hasScores: scored.length > 0,
      totalTimeSecs,
      avgTimePerAsg,
      readingsTotal,
      uniqueStudents,
    };
  }, [scopedEnrollments]);

  const classRows = useMemo<ClassRow[]>(() => {
    const map = new Map<string, Enrollment[]>();
    scopedEnrollments.forEach((e) => {
      const list = map.get(e.classId) || [];
      list.push(e);
      map.set(e.classId, list);
    });
    const out: ClassRow[] = [];
    map.forEach((list, id) => {
      const first = list[0];
      const completedSum = list.reduce((s, e) => s + (e.completedCount || 0), 0);
      const totalSum = list.reduce((s, e) => s + (e.totalAssignments || 0), 0);
      const scored = list.filter((e) => (e.completedCount || 0) > 0);
      const avgScore =
        scored.length > 0
          ? Math.round(scored.reduce((s, e) => s + (e.averageScore || 0), 0) / scored.length)
          : 0;
      const timeSpentSecs = list.reduce((s, e) => s + (e.totalTimeSpentSeconds || 0), 0);
      const readingsTotal = list.reduce((s, e) => s + (e.readingCompletedCount || 0), 0);
      out.push({
        id,
        name: first.className,
        academicYear: first.academicYear,
        term: first.term,
        studentCount: list.length,
        completedSum,
        totalSum,
        completionRate: totalSum > 0 ? Math.min(100, Math.round((completedSum / totalSum) * 100)) : 0,
        avgScore,
        timeSpentSecs,
        readingsTotal,
      });
    });
    return out.sort((a, b) => b.completionRate - a.completionRate || a.name.localeCompare(b.name));
  }, [scopedEnrollments]);

  const studentRows = useMemo<StudentRow[]>(() => {
    const byEmail = new Map<string, Enrollment[]>();
    scopedEnrollments.forEach((e) => {
      const list = byEmail.get(e.studentEmail) || [];
      list.push(e);
      byEmail.set(e.studentEmail, list);
    });

    const out: StudentRow[] = [];
    byEmail.forEach((list, email) => {
      const completedTotal = list.reduce((s, e) => s + (e.completedCount || 0), 0);
      const assignmentsTotal = list.reduce((s, e) => s + (e.totalAssignments || 0), 0);
      const completionRate =
        assignmentsTotal > 0 ? Math.min(100, Math.round((completedTotal / assignmentsTotal) * 100)) : 0;
      const scored = list.filter((e) => (e.completedCount || 0) > 0);
      const avgScore =
        scored.length > 0
          ? Math.round(scored.reduce((s, e) => s + (e.averageScore || 0), 0) / scored.length)
          : 0;
      const readingsTotal = list.reduce((s, e) => s + (e.readingCompletedCount || 0), 0);
      const timeSpentSecs = list.reduce((s, e) => s + (e.totalTimeSpentSeconds || 0), 0);
      const yearsCount = new Set(list.map((e) => e.academicYear)).size;
      out.push({
        email,
        name: list[0]?.studentName || email,
        classCount: list.length,
        yearsCount,
        completedTotal,
        assignmentsTotal,
        completionRate,
        avgScore,
        readingsTotal,
        timeSpentSecs,
        status: completionLabel(completionRate, assignmentsTotal),
      });
    });
    return out;
  }, [scopedEnrollments]);

  const standingCounts = useMemo(() => {
    let complete = 0;
    let onTrack = 0;
    let attention = 0;
    let notStarted = 0;
    let idle = 0;
    studentRows.forEach((r) => {
      if (r.assignmentsTotal === 0) idle += 1;
      else if (r.completionRate >= 100) complete += 1;
      else if (r.completionRate >= 70) onTrack += 1;
      else if (r.completionRate > 0) attention += 1;
      else notStarted += 1;
    });
    const activeTotal = complete + onTrack + attention + notStarted;
    return { complete, onTrack, attention, notStarted, idle, activeTotal };
  }, [studentRows]);

  const tableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = studentRows.filter((r) => {
      if (attentionOnly && !(r.assignmentsTotal > 0 && r.completionRate < 70)) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q);
    });
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortKey === 'completion') cmp = a.completionRate - b.completionRate;
      else if (sortKey === 'score') cmp = a.avgScore - b.avgScore;
      else if (sortKey === 'time') cmp = a.timeSpentSecs - b.timeSpentSecs;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [studentRows, search, attentionOnly, sortKey, sortDir]);

  const scatterStudents = useMemo(
    () => studentRows.filter((r) => r.completedTotal > 0 && r.timeSpentSecs > 0),
    [studentRows]
  );

  const maxTimeMinutes = useMemo(() => {
    const maxSec = scatterStudents.reduce((m, r) => Math.max(m, r.timeSpentSecs), 0);
    return Math.max(10, Math.ceil((maxSec / 60) / 10) * 10);
  }, [scatterStudents]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  }

  function handleExportCsv() {
    const selectedClass = classes.find((c) => c.id === classFilter);
    const label = selectedClass
      ? selectedClass.name
      : yearFilter !== 'all'
      ? yearFilter
      : 'all-classes';
    exportEnrollmentsReportCsv(scopedEnrollments, label);
  }

  const classIdSet = useMemo(() => new Set(classes.map((c) => c.id)), [classes]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-56 bg-[#E2DDD2] rounded-md animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
      </div>
    );
  }

  const activeFilterLabel =
    classFilter !== 'all'
      ? classes.find((c) => c.id === classFilter)?.name || 'Selected class'
      : yearFilter !== 'all'
      ? `Academic year ${yearFilter}`
      : 'All classes & academic years';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C241E]">
            Class reports &amp; insights
          </h1>
          <p className="text-sm text-[#4A554E] mt-1 tabular-nums">
            {activeFilterLabel} · {summary.uniqueStudents} {summary.uniqueStudents === 1 ? 'student' : 'students'} · {classRows.length} {classRows.length === 1 ? 'class' : 'classes'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            disabled={scopedEnrollments.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-md hover:bg-[#FAF8F3] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#1F513F]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-[#E2DDD2] print:hidden">
        <select
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setClassFilter('all');
          }}
          aria-label="Filter by academic year"
          className="px-3 py-1.5 text-sm bg-white border border-[#D4CEC0] rounded-md text-[#1C241E] tabular-nums focus:border-[#1F513F] outline-none"
        >
          <option value="all">All academic years</option>
          {years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          aria-label="Filter by class"
          className="px-3 py-1.5 text-sm bg-white border border-[#D4CEC0] rounded-md text-[#1C241E] focus:border-[#1F513F] outline-none max-w-xs"
        >
          <option value="all">All classes ({classOptions.length})</option>
          {classOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.academicYear})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setAttentionOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
            attentionOnly
              ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
              : 'bg-white border-[#D4CEC0] text-[#4A554E] hover:bg-[#FAF8F3]'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          Needs attention (&lt;70%)
        </button>

        <div className="relative flex-1 min-w-[200px] sm:max-w-xs sm:ml-auto">
          <Search className="w-4 h-4 text-[#67726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a student..."
            aria-label="Find a student"
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
          />
        </div>
      </div>

      {scopedEnrollments.length === 0 ? (
        <div className="bg-white border border-[#E2DDD2] rounded-xl px-6 py-14 text-center">
          <BarChart3 className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3 stroke-[1.5]" />
          <p className="text-sm font-medium text-[#1C241E]">No report data yet</p>
          <p className="text-xs text-[#67726B] mt-1 max-w-md mx-auto">
            Once students join your classes and turn in assignments, completion rates, scores, reading totals, and homework time appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-avoid-break">
            <div className="bg-white border border-[#E2DDD2] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#67726B]">
                <span>Overall completion</span>
                <CheckCircle2 className="w-4 h-4 text-[#1F513F]" />
              </div>
              <div className="mt-2 font-display text-3xl font-semibold text-[#1C241E] tabular-nums">
                {summary.completionRate}%
              </div>
              <div className="mt-1 text-xs text-[#4A554E] tabular-nums">
                {summary.completedSum} of {summary.totalSum} assignments turned in
              </div>
            </div>

            <div className="bg-white border border-[#E2DDD2] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#67726B]">
                <span>Average score</span>
                <TrendingUp className="w-4 h-4 text-[#234E70]" />
              </div>
              <div className="mt-2 font-display text-3xl font-semibold text-[#1C241E] tabular-nums">
                {summary.hasScores ? `${summary.avgScore}%` : '—'}
              </div>
              <div className="mt-1 text-xs text-[#4A554E] tabular-nums">
                Across {summary.uniqueStudents} {summary.uniqueStudents === 1 ? 'student' : 'students'}
              </div>
            </div>

            <div className="bg-white border border-[#E2DDD2] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#67726B]">
                <span>Homework time</span>
                <Clock className="w-4 h-4 text-[#6B4E2E]" />
              </div>
              <div className="mt-2 font-display text-3xl font-semibold text-[#1C241E] tabular-nums">
                {formatDuration(summary.totalTimeSecs)}
              </div>
              <div className="mt-1 text-xs text-[#4A554E] tabular-nums">
                {summary.avgTimePerAsg > 0
                  ? `Avg ${formatDuration(summary.avgTimePerAsg, true)} per assignment`
                  : 'Teacher-only tracking'}
              </div>
            </div>

            <div className="bg-white border border-[#E2DDD2] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#67726B]">
                <span>Readings completed</span>
                <BookOpen className="w-4 h-4 text-[#3E3C5C]" />
              </div>
              <div className="mt-2 font-display text-3xl font-semibold text-[#1C241E] tabular-nums">
                {summary.readingsTotal}
              </div>
              <div className="mt-1 text-xs text-[#4A554E] tabular-nums">
                {standingCounts.attention + standingCounts.notStarted}{' '}
                {standingCounts.attention + standingCounts.notStarted === 1 ? 'student' : 'students'} below 70%
              </div>
            </div>
          </div>

          {/* Visual Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-avoid-break">
            {/* Class Comparison Bars */}
            <section className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                  Completion &amp; score by class
                </h2>
                <p className="text-xs text-[#67726B] mt-0.5">
                  Green bar shows assignment completion; blue bar shows average score.
                </p>
              </div>
              <div className="space-y-4">
                {classRows.map((c) => {
                  const canOpen = classIdSet.has(c.id);
                  return (
                    <div key={c.id} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="min-w-0">
                          {canOpen ? (
                            <button
                              type="button"
                              onClick={() => onOpenClass(c.id)}
                              className="text-sm font-semibold text-[#1C241E] hover:text-[#1F513F] hover:underline truncate block print:no-underline"
                            >
                              {c.name}
                            </button>
                          ) : (
                            <span className="text-sm font-semibold text-[#1C241E] truncate block">
                              {c.name}
                            </span>
                          )}
                          <span className="text-[11px] text-[#67726B] tabular-nums">
                            {c.academicYear} · {c.studentCount} {c.studentCount === 1 ? 'student' : 'students'}
                            {c.timeSpentSecs > 0 ? ` · ${formatDuration(c.timeSpentSecs, true)} logged` : ''}
                          </span>
                        </div>
                        <div className="text-right font-mono text-xs tabular-nums whitespace-nowrap shrink-0">
                          <span className="text-[#1F513F] font-semibold">{c.completionRate}%</span>
                          <span className="text-[#9CA3AF] mx-1.5">/</span>
                          <span className="text-[#234E70]">{c.completedSum > 0 ? `${c.avgScore}%` : '—'}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-full bg-[#ECE7DC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#1F513F] rounded-full transition-all"
                            style={{ width: `${c.completionRate}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full bg-[#ECE7DC] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#234E70]/85 rounded-full transition-all"
                            style={{ width: `${c.completedSum > 0 ? c.avgScore : 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Student Standing Breakdown + Time vs Score */}
            <section className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                  Student standing breakdown
                </h2>
                <p className="text-xs text-[#67726B] mt-0.5 tabular-nums">
                  Distribution of {standingCounts.activeTotal} students with assigned work.
                </p>
              </div>

              {standingCounts.activeTotal > 0 ? (
                <>
                  <div className="h-5 w-full rounded-md overflow-hidden flex bg-[#ECE7DC]">
                    {standingCounts.complete > 0 && (
                      <div
                        className="h-full bg-[#15803D]"
                        style={{ width: `${(standingCounts.complete / standingCounts.activeTotal) * 100}%` }}
                        title={`Complete: ${standingCounts.complete}`}
                      />
                    )}
                    {standingCounts.onTrack > 0 && (
                      <div
                        className="h-full bg-[#1F513F]"
                        style={{ width: `${(standingCounts.onTrack / standingCounts.activeTotal) * 100}%` }}
                        title={`On track: ${standingCounts.onTrack}`}
                      />
                    )}
                    {standingCounts.attention > 0 && (
                      <div
                        className="h-full bg-[#D97706]"
                        style={{ width: `${(standingCounts.attention / standingCounts.activeTotal) * 100}%` }}
                        title={`Needs attention: ${standingCounts.attention}`}
                      />
                    )}
                    {standingCounts.notStarted > 0 && (
                      <div
                        className="h-full bg-[#B91C1C]"
                        style={{ width: `${(standingCounts.notStarted / standingCounts.activeTotal) * 100}%` }}
                        title={`Not started: ${standingCounts.notStarted}`}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    {[
                      { label: 'Complete (100%)', count: standingCounts.complete, swatch: 'bg-[#15803D]' },
                      { label: 'On track (70–99%)', count: standingCounts.onTrack, swatch: 'bg-[#1F513F]' },
                      { label: 'Needs attention (1–69%)', count: standingCounts.attention, swatch: 'bg-[#D97706]' },
                      { label: 'Not started (0%)', count: standingCounts.notStarted, swatch: 'bg-[#B91C1C]' },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#E2DDD2]">
                        <span className="inline-flex items-center gap-2 text-xs text-[#374151] min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${item.swatch}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#1C241E]">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-[#67726B]">No published assignments yet.</p>
              )}

              {/* Homework Time vs Score Scatter Plot */}
              <div className="pt-4 border-t border-[#E2DDD2] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1C241E]">
                    Homework time vs. average score
                  </h3>
                  <span className="text-[11px] text-[#67726B] tabular-nums">
                    {scatterStudents.length} tracked
                  </span>
                </div>
                {scatterStudents.length === 0 ? (
                  <p className="text-xs text-[#67726B] py-4">
                    Tracked homework minutes will plot against average scores once students submit timed work.
                  </p>
                ) : (
                  <div className="relative">
                    <svg
                      viewBox="0 0 360 175"
                      className="w-full h-44"
                      role="img"
                      aria-label="Scatter plot comparing homework time in minutes against average score percentage"
                    >
                      {/* Horizontal grid lines */}
                      {[0, 25, 50, 75, 100].map((val) => {
                        const y = 142 - (val / 100) * 124;
                        return (
                          <g key={val}>
                            <line
                              x1="36"
                              x2="346"
                              y1={y}
                              y2={y}
                              stroke="#E2DDD2"
                              strokeDasharray={val === 0 ? undefined : '2 3'}
                              strokeWidth="1"
                            />
                            <text
                              x="30"
                              y={y + 3}
                              textAnchor="end"
                              fill="#67726B"
                              fontSize="9"
                              fontFamily="IBM Plex Mono, monospace"
                            >
                              {val}%
                            </text>
                          </g>
                        );
                      })}
                      {/* X axis ticks */}
                      {[0, 0.5, 1].map((frac) => {
                        const x = 36 + frac * 310;
                        const minLabel = Math.round(maxTimeMinutes * frac);
                        return (
                          <text
                            key={frac}
                            x={x}
                            y="160"
                            textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                            fill="#67726B"
                            fontSize="9"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {minLabel}m
                          </text>
                        );
                      })}
                      {/* Student dots */}
                      {scatterStudents.map((st) => {
                        const mins = st.timeSpentSecs / 60;
                        const cx = 36 + Math.min(1, mins / maxTimeMinutes) * 310;
                        const cy = 142 - (Math.min(100, Math.max(0, st.avgScore)) / 100) * 124;
                        const isActive = hoveredDot?.email === st.email;
                        const fill =
                          st.completionRate >= 70
                            ? '#1F513F'
                            : st.completionRate > 0
                            ? '#D97706'
                            : '#B91C1C';
                        return (
                          <circle
                            key={st.email}
                            cx={cx}
                            cy={cy}
                            r={isActive ? 7 : 5}
                            fill={fill}
                            fillOpacity={isActive ? 1 : 0.85}
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                            className="cursor-pointer transition-all"
                            onMouseEnter={() => setHoveredDot(st)}
                            onMouseLeave={() => setHoveredDot(null)}
                            onClick={() => onInspectStudent(st.email)}
                          >
                            <title>
                              {`${st.name}: ${st.avgScore}% avg · ${formatDuration(st.timeSpentSecs)} · ${st.completionRate}% complete`}
                            </title>
                          </circle>
                        );
                      })}
                    </svg>
                    {hoveredDot && (
                      <div className="text-xs text-[#1C241E] bg-[#FAF8F3] border border-[#D4CEC0] rounded-md px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                        <span className="font-semibold">{hoveredDot.name}</span>
                        <span className="text-[#4A554E]">
                          {hoveredDot.avgScore}% avg · {formatDuration(hoveredDot.timeSpentSecs)} · {hoveredDot.completionRate}% complete
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Sortable Student Summary Table */}
          <section className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2DDD2] flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#1C241E]">
                Student summary
              </h2>
              <span className="text-xs text-[#67726B] tabular-nums">
                {tableRows.length} {tableRows.length === 1 ? 'student' : 'students'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F3] border-b border-[#E2DDD2] text-xs font-medium text-[#67726B]">
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-[#1C241E]"
                      >
                        Student
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">Classes</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('completion')}
                        className="inline-flex items-center gap-1 hover:text-[#1C241E]"
                      >
                        Completion
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('score')}
                        className="inline-flex items-center gap-1 hover:text-[#1C241E]"
                      >
                        Avg score
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Readings</th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('time')}
                        className="inline-flex items-center gap-1 hover:text-[#1C241E]"
                      >
                        Time spent
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right whitespace-nowrap">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD2]">
                  {tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-sm text-[#67726B]">
                        No students match the current filters.
                      </td>
                    </tr>
                  ) : (
                    tableRows.map((row) => {
                      const toneColor =
                        row.status.tone === 'complete'
                          ? 'text-[#15803D]'
                          : row.status.tone === 'track'
                          ? 'text-[#1F513F]'
                          : row.status.tone === 'attention'
                          ? 'text-[#B45309]'
                          : 'text-[#67726B]';
                      return (
                        <tr key={row.email} className="hover:bg-[#FAF8F3] transition-colors">
                          <td className="px-5 py-3.5 min-w-[180px]">
                            <button
                              type="button"
                              onClick={() => onInspectStudent(row.email)}
                              className="font-semibold text-[#1C241E] hover:text-[#1F513F] hover:underline text-left block print:no-underline"
                            >
                              {row.name}
                            </button>
                            <div className="text-xs text-[#67726B] truncate">{row.email}</div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#4A554E] tabular-nums whitespace-nowrap">
                            {row.classCount}
                            {row.yearsCount > 1 ? ` (${row.yearsCount} yrs)` : ''}
                          </td>
                          <td className="px-4 py-3.5 min-w-[150px]">
                            <div className="flex items-center gap-2.5">
                              <div className="flex-1 h-2 bg-[#ECE7DC] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    row.status.tone === 'complete'
                                      ? 'bg-[#15803D]'
                                      : row.status.tone === 'track'
                                      ? 'bg-[#1F513F]'
                                      : row.status.tone === 'attention'
                                      ? 'bg-[#D97706]'
                                      : 'bg-[#9CA3AF]'
                                  }`}
                                  style={{ width: `${row.completionRate}%` }}
                                />
                              </div>
                              <span className="font-mono text-xs tabular-nums text-[#1C241E] w-10 text-right">
                                {row.completionRate}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#1C241E]">
                            {row.completedTotal > 0 ? `${row.avgScore}%` : '—'}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#4A554E]">
                            {row.readingsTotal}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#1C241E] whitespace-nowrap">
                            {formatDuration(row.timeSpentSecs)}
                          </td>
                          <td className={`px-5 py-3.5 text-right text-xs font-medium whitespace-nowrap ${toneColor}`}>
                            {row.status.text}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
