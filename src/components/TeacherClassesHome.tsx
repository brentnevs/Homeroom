import React, { useMemo, useState } from 'react';
import { Plus, Copy, Check, Search, BookOpen, Layers } from 'lucide-react';
import { ClassRoom, Enrollment } from '../types';
import { ClassBanner } from './ClassBanner';
import { ProgressBar } from './ProgressBar';

interface TeacherClassesHomeProps {
  classes: ClassRoom[];
  allEnrollments: Enrollment[];
  loading: boolean;
  seeding: boolean;
  onCreateClass: () => void;
  onOpenClass: (room: ClassRoom) => void;
  onLoadSample: () => void;
}

export function TeacherClassesHome({
  classes,
  allEnrollments,
  loading,
  seeding,
  onCreateClass,
  onOpenClass,
  onLoadSample,
}: TeacherClassesHomeProps) {
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const years = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => set.add(c.academicYear));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [classes]);

  const classStats = useMemo(() => {
    const map = new Map<string, { studentCount: number; completedSum: number; possibleSum: number }>();
    allEnrollments.forEach((e) => {
      const prev = map.get(e.classId) || { studentCount: 0, completedSum: 0, possibleSum: 0 };
      prev.studentCount += 1;
      prev.completedSum += e.completedCount || 0;
      prev.possibleSum += e.totalAssignments || 0;
      map.set(e.classId, prev);
    });
    return map;
  }, [allEnrollments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((c) => {
      if (yearFilter !== 'all' && c.academicYear !== yearFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.joinCode.toLowerCase().includes(q) ||
        c.section.toLowerCase().includes(q)
      );
    });
  }, [classes, yearFilter, search]);

  function copyJoinCode(e: React.MouseEvent, code: string) {
    e.stopPropagation();
    void navigator.clipboard.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1600);
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-56 bg-[#E5E7EB] rounded-md animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 bg-white border border-[#E5E7EB] rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#111827]">
            Your classes
          </h1>
          <p className="text-sm text-[#4B5563] mt-1 tabular-nums">
            {classes.length} {classes.length === 1 ? 'class' : 'classes'} across {years.length || 1} academic {years.length === 1 ? 'year' : 'years'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateClass}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add class
        </button>
      </div>

      {/* Filters */}
      {classes.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-1 p-1 bg-[#E5E7EB]/60 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setYearFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                yearFilter === 'all' ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              All years
            </button>
            {years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYearFilter(yr)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  yearFilter === yr ? 'bg-white text-[#111827] shadow-xs' : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search classes or codes..."
              aria-label="Search classes or codes"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
            />
          </div>
        </div>
      )}

      {/* Empty State */}
      {classes.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg px-6 py-14 text-center max-w-2xl mx-auto">
          <BookOpen className="w-10 h-10 text-[#0F4C5C] mx-auto mb-3 stroke-[1.5]" />
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            Create your first class
          </h2>
          <p className="text-sm text-[#4B5563] mt-2 max-w-md mx-auto leading-relaxed">
            Set up a class to generate a join code, invite students and parents by email, post homework and textbook readings, and track completion over time.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateClass}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add class
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#374151] border border-[#D1D5DB] bg-white rounded-md hover:bg-[#F3F4F6] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-[#0F4C5C]" />
              {seeding ? 'Loading examples...' : 'Load sample classes (2 years)'}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-10 text-center">
          <p className="text-sm text-[#4B5563]">No classes match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setYearFilter('all');
              setSearch('');
            }}
            className="mt-3 text-sm font-medium text-[#0F4C5C] hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((room) => {
            const st = classStats.get(room.id) || {
              studentCount: room.studentCount || 0,
              completedSum: 0,
              possibleSum: 0,
            };
            const isCopied = copiedCode === room.joinCode;
            return (
              <div
                key={room.id}
                onClick={() => onOpenClass(room)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenClass(room);
                  }
                }}
                role="button"
                tabIndex={0}
                className="group bg-white border border-[#E5E7EB] rounded-lg overflow-hidden text-left hover:border-[#0F4C5C]/50 transition-colors flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F4C5C]"
              >
                <ClassBanner bannerKey={room.bannerKey} title={room.name} className="h-32" />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#6B7280] flex items-center gap-1.5 flex-wrap tabular-nums">
                    <span>{room.academicYear}</span>
                    <span aria-hidden="true">·</span>
                    <span>{room.term}</span>
                    {room.section && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{room.section}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#111827] mt-1 group-hover:text-[#0F4C5C] transition-colors truncate">
                    {room.name}
                  </h2>
                  <p className="text-xs text-[#4B5563] mt-0.5 tabular-nums">
                    {st.studentCount} {st.studentCount === 1 ? 'student' : 'students'}
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {room.assignmentCount || 0} {room.assignmentCount === 1 ? 'assignment' : 'assignments'}
                    {room.room ? ` · ${room.room}` : ''}
                  </p>

                  <div className="mt-5">
                    <ProgressBar
                      completed={st.completedSum}
                      total={st.possibleSum}
                      compact
                    />
                  </div>

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E5E7EB] mt-5">
                    <div className="text-xs text-[#6B7280]">
                      Join code{' '}
                      <span className="font-mono font-medium text-[#111827] tracking-wider ml-1">
                        {room.joinCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => copyJoinCode(e, room.joinCode)}
                      aria-label={`Copy join code ${room.joinCode}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:text-[#0B3A47] px-2 py-1 rounded hover:bg-[#EBF3F5] transition-colors whitespace-nowrap"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
