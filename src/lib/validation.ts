import { BannerKey, ClassSubject } from '../types';

// Exact match to Firestore Security Rules primitives
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const YEAR_PATTERN = /^[0-9]{4}-[0-9]{4}$/;
export const JOIN_CODE_PATTERN = /^[A-Z0-9]{6}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 254);
}

/**
 * Deterministic email key matching firestore.rules `emailKey(email)`:
 * email.lower().replace('[^a-z0-9]', '_')
 */
export function emailKey(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
}

export function isValidEmail(email: string): boolean {
  const n = normalizeEmail(email);
  return n.length >= 3 && n.length <= 254 && EMAIL_PATTERN.test(n);
}

export function isValidYear(yr: string): boolean {
  return yr.length === 9 && YEAR_PATTERN.test(yr);
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.length <= 500 && /^https:\/\/.+/.test(trimmed);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val * 100) / 100));
}

export function subjectToBannerKey(subject: ClassSubject): BannerKey {
  switch (subject) {
    case 'Mathematics':
      return 'math';
    case 'Science':
      return 'science';
    case 'English & Literature':
      return 'literature';
    case 'History':
      return 'history';
    case 'Languages':
      return 'languages';
    case 'Computer Science':
      return 'cs';
    case 'Arts':
      return 'arts';
    default:
      return 'general';
  }
}

export const ACADEMIC_YEARS = [
  '2026-2027',
  '2025-2026',
  '2024-2025',
  '2023-2024',
];

export const SUBJECT_OPTIONS: ClassSubject[] = [
  'Mathematics',
  'Science',
  'English & Literature',
  'History',
  'Languages',
  'Computer Science',
  'Arts',
  'General',
];

export const TERM_OPTIONS = ['Fall', 'Spring', 'Full Year', 'Summer'] as const;

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return 'No due date';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function isPastDue(isoDate: string): boolean {
  if (!isoDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parts = isoDate.split('-');
  if (parts.length !== 3) return false;
  const due = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return due.getTime() < today.getTime();
}

export function completionLabel(rate: number, totalAssignments: number): {
  text: string;
  tone: 'complete' | 'track' | 'attention' | 'idle';
} {
  if (totalAssignments === 0) return { text: 'No work posted', tone: 'idle' };
  if (rate >= 100) return { text: 'Complete', tone: 'complete' };
  if (rate >= 70) return { text: 'On track', tone: 'track' };
  if (rate > 0) return { text: 'Needs attention', tone: 'attention' };
  return { text: 'Not started', tone: 'attention' };
}

export function formatDuration(seconds: number | undefined | null, compact = false): string {
  const total = Math.max(0, Math.round(seconds || 0));
  if (total === 0) return '—';
  if (total < 60) return `${total}s`;
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  if (compact || secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}

