import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AcademicTerm, ClassRoom, ClassSubject } from '../types';
import { ACADEMIC_YEARS, SUBJECT_OPTIONS, TERM_OPTIONS } from '../lib/validation';
import { createClassRoom } from '../lib/store';

interface CreateClassModalProps {
  teacherUid: string;
  teacherName: string;
  teacherEmail: string;
  onClose: () => void;
  onCreated: (room: ClassRoom) => void;
}

export function CreateClassModal({
  teacherUid,
  teacherName,
  teacherEmail,
  onClose,
  onCreated,
}: CreateClassModalProps) {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState<ClassSubject>('Mathematics');
  const [academicYear, setAcademicYear] = useState(ACADEMIC_YEARS[0]);
  const [term, setTerm] = useState<AcademicTerm>('Fall');
  const [section, setSection] = useState('');
  const [room, setRoom] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a class name.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await createClassRoom({
        name: name.trim(),
        subject,
        academicYear,
        term,
        section: section.trim(),
        room: room.trim(),
        teacherUid,
        teacherName,
        teacherEmail,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create class.');
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg bg-white border border-[#E5E7EB] rounded-lg shadow-lg overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-class-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 id="create-class-title" className="font-display text-lg font-semibold text-[#111827]">
            Create a new class
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="cls-name" className="block text-sm font-medium text-[#111827] mb-1.5">
              Class name
            </label>
            <input
              id="cls-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Algebra II or World History"
              className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] focus:ring-1 focus:ring-[#0F4C5C] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cls-subject" className="block text-sm font-medium text-[#111827] mb-1.5">
                Subject
              </label>
              <select
                id="cls-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as ClassSubject)}
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] outline-none"
              >
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cls-year" className="block text-sm font-medium text-[#111827] mb-1.5">
                Academic year
              </label>
              <select
                id="cls-year"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] outline-none tabular-nums"
              >
                {ACADEMIC_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cls-term" className="block text-sm font-medium text-[#111827] mb-1.5">
                Term
              </label>
              <select
                id="cls-term"
                value={term}
                onChange={(e) => setTerm(e.target.value as AcademicTerm)}
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] outline-none"
              >
                {TERM_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cls-section" className="block text-sm font-medium text-[#111827] mb-1.5">
                Section / Period
              </label>
              <input
                id="cls-section"
                type="text"
                maxLength={40}
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="Period 2"
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] outline-none"
              />
            </div>
            <div>
              <label htmlFor="cls-room" className="block text-sm font-medium text-[#111827] mb-1.5">
                Room
              </label>
              <input
                id="cls-room"
                type="text"
                maxLength={40}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Room 204"
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white text-[#111827] focus:border-[#0F4C5C] outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-[#6B7280]">
            A unique 6-character classroom join code will be generated automatically so students can join right away or via email invitation.
          </p>

          {error && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F3F4F6] rounded-md transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Creating...' : 'Create class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
