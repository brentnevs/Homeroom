import React, { useMemo, useState } from 'react';
import { Plus, Copy, Check, Search, BookOpen, Layers } from 'lucide-react';
import { ClassRoom, Enrollment } from '../types';
import { ClassBanner } from './ClassBanner';
import { ProgressBar } from './ProgressBar';
import { GoogleLogoIcon } from './GoogleClassroomModal';

interface TeacherClassesHomeProps {
  classes: ClassRoom[];
  allEnrollments: Enrollment[];
  loading: boolean;
  seeding: boolean;
  onCreateClass: () => void;
  onOpenClassroomImport: () => void;
  onOpenClass: (room: ClassRoom) => void;
  onLoadSample: () => void;
}

export function TeacherClassesHome({
  classes,
  allEnrollments,
  loading,
  seeding,
  onCreateClass,
  onOpenClassroomImport,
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
        <div className="h-9 w-56 bg-[#E2DDD2] rounded-md animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C241E]">
            Your classes
          </h1>
          <p className="text-sm text-[#4A554E] mt-1 tabular-nums">
            {classes.length} {classes.length === 1 ? 'class' : 'classes'} across {years.length || 1} academic {years.length === 1 ? 'year' : 'years'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenClassroomImport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-md hover:bg-[#FAF8F3] transition-colors whitespace-nowrap shrink-0"
          >
            <GoogleLogoIcon className="w-4 h-4 shrink-0" />
            Google Classroom
          </button>
          <button
            type="button"
            onClick={onCreateClass}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add class
          </button>
        </div>
      </div>

      {/* Filters */}
      {classes.length > 0 && (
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
            {years.map((yr) => (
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

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#67726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search classes or codes..."
              aria-label="Search classes or codes"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
            />
          </div>
        </div>
      )}

      {/* Empty State */}
      {classes.length === 0 ? (
        <div className="bg-white border border-[#E2DDD2] rounded-xl px-6 py-14 text-center max-w-2xl mx-auto">
          <BookOpen className="w-10 h-10 text-[#1F513F] mx-auto mb-3 stroke-[1.5]" />
          <h2 className="font-display text-xl font-semibold text-[#1C241E]">
            Create your first class
          </h2>
          <p className="text-sm text-[#4A554E] mt-2 max-w-md mx-auto leading-relaxed">
            Set up a class to generate a join code, invite students and parents by email, post homework and textbook readings, and track completion over time.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateClass}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add class
            </button>
            <button
              type="button"
              onClick={onOpenClassroomImport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C241E] border border-[#D4CEC0] bg-white rounded-md hover:bg-[#FAF8F3] transition-colors whitespace-nowrap"
            >
              <GoogleLogoIcon className="w-4 h-4 shrink-0" />
              Import from Google Classroom
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#374151] border border-[#D4CEC0] bg-white rounded-md hover:bg-[#F2EEE5] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-[#1F513F]" />
              {seeding ? 'Loading examples...' : 'Load sample classes (2 years)'}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E2DDD2] rounded-xl p-10 text-center">
          <p className="text-sm text-[#4A554E]">No classes match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setYearFilter('all');
              setSearch('');
            }}
            className="mt-3 text-sm font-medium text-[#1F513F] hover:underline"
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
                className="group bg-white border border-[#E2DDD2] rounded-xl overflow-hidden text-left hover:border-[#1F513F]/50 transition-colors flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F513F]"
              >
                <ClassBanner bannerKey={room.bannerKey} title={room.name} className="h-32" />
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#67726B] flex items-center gap-1.5 flex-wrap tabular-nums">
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
                  <h2 className="font-display text-lg font-semibold text-[#1C241E] mt-1 group-hover:text-[#1F513F] transition-colors truncate">
                    {room.name}
                  </h2>
                  <p className="text-xs text-[#4A554E] mt-0.5 tabular-nums">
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

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-[#E2DDD2] mt-5">
                    <div className="text-xs text-[#67726B]">
                      Join code{' '}
                      <span className="font-mono font-medium text-[#1C241E] tracking-wider ml-1">
                        {room.joinCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => copyJoinCode(e, room.joinCode)}
                      aria-label={`Copy join code ${room.joinCode}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1F513F] hover:text-[#163B2E] px-2 py-1 rounded hover:bg-[#EBF3EE] transition-colors whitespace-nowrap"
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
