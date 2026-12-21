import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Camera,
  TrendingUp,
} from 'lucide-react';
import { UserRole } from '../types';

interface AuthViewProps {
  onSignIn: (role: UserRole) => Promise<void>;
  error: string;
  loading: boolean;
}

export function AuthView({ onSignIn, error, loading }: AuthViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('teacher');

  const roles: { id: UserRole; label: string }[] = [
    { id: 'teacher', label: 'Teacher' },
    { id: 'student', label: 'Student' },
    { id: 'parent', label: 'Parent' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Top Bar Contract: 3 zones, single line */}
      <header className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
            Homeroom
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5563]">
            <a href="#workflow" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#features" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
          </nav>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onSignIn(selectedRole)}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? 'Signing in...' : 'Sign in with email'}
          </button>
        </div>
      </header>

      {/* Main Hero */}
      <main id="workflow" className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-12 lg:py-20">
        <div className="max-w-2xl">
          <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-[#111827] [text-wrap:balance]">
            Homework, reading, and progress across every year.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#4B5563] max-w-[58ch]">
            A calm classroom workspace for teachers to post homework and textbook readings, students to submit typed answers or photos with instant feedback, and parents to follow completion together.
          </p>

          {/* Role Intent Selector */}
          <div className="mt-8 max-w-md">
            <div className="text-xs font-medium text-[#6B7280] mb-2">
              Continue as
            </div>
            <div
              className="inline-flex items-center p-1 bg-[#E5E7EB]/70 rounded-lg mb-4"
              role="tablist"
              aria-label="Workspace role"
            >
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedRole === r.id}
                  onClick={() => setSelectedRole(r.id)}
                  className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedRole === r.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onSignIn(selectedRole)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <span>
                {loading
                  ? 'Connecting account...'
                  : `Sign in as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)} with Google`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="mt-3 text-xs text-[#6B7280]">
              Sign in using the email address invited by your teacher or linked to your student. You can switch workspace views anytime.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* 4-column Feature Strip */}
        <section
          id="features"
          className="mt-14 pt-10 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8"
        >
          <div>
            <CheckSquare className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#111827]">
              Email Invites &amp; Join Codes
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Add students by typing their email or sharing a 6-character classroom code, and share read-only progress with parents.
            </p>
          </div>
          <div>
            <Camera className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#111827]">
              Typed Work &amp; Photo Upload
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Students type short answers, choose multiple-choice options, or snap photos of handwritten notebook pages directly from their device.
            </p>
          </div>
          <div>
            <BookOpen className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#111827]">
              Readings &amp; Instant Feedback
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Pair textbook chapters and excerpts with correct-answer checks so students get clear guidance the moment they submit.
            </p>
          </div>
          <div>
            <TrendingUp className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#111827]">
              Multi-Year Completion View
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              Track every student with completion progress bars across all classes, co-taught sections, and past academic years.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex items-center justify-between text-xs text-[#6B7280]">
          <span>Homeroom</span>
          <span>Homework, reading &amp; student progress tracking</span>
        </div>
      </footer>
    </div>
  );
}
