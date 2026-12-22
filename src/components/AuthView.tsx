import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Camera,
  TrendingUp,
} from 'lucide-react';
import { UserRole } from '../types';
import { GoogleLogoIcon } from './GoogleClassroomModal';

interface AuthViewProps {
  onSignIn: (role: UserRole) => Promise<void>;
  error: string;
  loading: boolean;
}

export function HomeroomMark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="4" width="24" height="20" rx="4" fill="#1F513F" />
        <rect x="4.5" y="6.5" width="19" height="15" rx="2" stroke="#FDE68A" strokeWidth="1.2" opacity="0.7" />
        <path d="M8.5 11.5H15.5M8.5 15.5H19.5M8.5 19H12.5" stroke="#FCFBF7" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight text-[#1C241E] whitespace-nowrap shrink-0">
        Homeroom
      </span>
    </span>
  );
}

export function AuthView({ onSignIn, error, loading }: AuthViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('teacher');

  const roles: { id: UserRole; label: string }[] = [
    { id: 'teacher', label: 'Teacher' },
    { id: 'student', label: 'Student' },
    { id: 'parent', label: 'Parent' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar Contract: 3 zones, single line */}
      <header className="w-full border-b border-[#E2DDD2] bg-[#FCFBF7]/95 backdrop-blur-[2px]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <HomeroomMark />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A554E]">
            <a href="#workflow" className="hover:text-[#1C241E] transition-colors whitespace-nowrap shrink-0">
              Welcome
            </a>
            <a href="#features" className="hover:text-[#1C241E] transition-colors whitespace-nowrap shrink-0">
              In the classroom
            </a>
          </nav>
          <button
            type="button"
            disabled={loading}
            onClick={() => void onSignIn(selectedRole)}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-lg hover:bg-[#163B2E] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? 'Signing in...' : 'Sign in with email'}
          </button>
        </div>
      </header>

      {/* Main Classroom Welcome Hero */}
      <main id="workflow" className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-20">
        <div className="chalkboard-surface rounded-2xl border border-[#163B2E] px-8 py-12 sm:px-12 sm:py-16 shadow-xs text-[#FCFBF7]">
          <div className="max-w-2xl">
            <h1 className="font-display text-[clamp(2.1rem,4vw,3.35rem)] leading-[1.09] font-semibold tracking-tight text-white [text-wrap:balance]">
              Homework, reading, and progress across every year.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#E3ECE6] max-w-[56ch]">
              A warm, straightforward classroom space for teachers to post assignments and textbook readings, students to turn in typed answers or photos with instant feedback, and parents to follow along.
            </p>

            {/* Role Intent Selector */}
            <div className="mt-8 max-w-md">
              <div className="text-xs font-medium text-[#D1E0D7] mb-2">
                Sign in as
              </div>
              <div
                className="inline-flex items-center p-1 bg-white/12 rounded-lg mb-5 border border-white/15"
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
                        ? 'bg-[#FCFBF7] text-[#1F513F] shadow-xs'
                        : 'text-[#E3ECE6] hover:text-white'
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#1C241E] bg-[#FDE68A] rounded-lg hover:bg-[#FCD34D] transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                <span>
                  {loading
                    ? 'Connecting account...'
                    : `Continue as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)} with Google`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <p className="mt-3 text-xs text-[#D1E0D7]">
                Use the email address invited by your teacher or linked to your student. You can switch views anytime.
              </p>

              {error && (
                <div className="mt-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4-column Feature Strip styled like crisp index notes */}
        <section
          id="features"
          className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-6">
            <div className="w-9 h-9 rounded-lg bg-[#EBF3EE] text-[#1F513F] flex items-center justify-center mb-4">
              <CheckSquare className="w-5 h-5 stroke-[1.8]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Email Invites &amp; Codes
            </h2>
            <p className="mt-2 text-sm text-[#4A554E] leading-relaxed">
              Invite students by typing their email or sharing a 6-character join code, and share read-only updates with parents.
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-6">
            <div className="w-9 h-9 rounded-lg bg-[#EAF1F7] text-[#234E70] flex items-center justify-center mb-4">
              <Camera className="w-5 h-5 stroke-[1.8]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Typed &amp; Photo Work
            </h2>
            <p className="mt-2 text-sm text-[#4A554E] leading-relaxed">
              Students type answers, choose multiple-choice options, or attach photos of handwritten notebook pages.
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-6">
            <div className="w-9 h-9 rounded-lg bg-[#F4EEE6] text-[#6B4E2E] flex items-center justify-center mb-4">
              <BookOpen className="w-5 h-5 stroke-[1.8]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Readings &amp; Feedback
            </h2>
            <p className="mt-2 text-sm text-[#4A554E] leading-relaxed">
              Include textbook chapters and excerpts with correct-answer checks so students get clear guidance immediately.
            </p>
          </div>
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-6">
            <div className="w-9 h-9 rounded-lg bg-[#EEEDF4] text-[#3E3C5C] flex items-center justify-center mb-4">
              <TrendingUp className="w-5 h-5 stroke-[1.8]" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Multi-Year Tracking
            </h2>
            <p className="mt-2 text-sm text-[#4A554E] leading-relaxed">
              See each student&apos;s completion progress bars across all classes, co-taught sections, and past academic years.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2DDD2] bg-[#FCFBF7]">
        <div className="max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between text-xs text-[#67726B]">
          <span>Homeroom</span>
          <span>Homework, reading &amp; student progress tracking</span>
        </div>
      </footer>
    </div>
  );
}
