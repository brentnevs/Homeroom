import React from 'react';
import {
  BookOpen,
  Compass,
  FlaskConical,
  Globe,
  Code2,
  Palette,
  Clock,
  FileText,
} from 'lucide-react';
import { BannerKey } from '../types';

interface BannerTheme {
  surface: string;
  ink: string;
  accentLine: string;
  icon: React.FC<{ className?: string }>;
  pattern: React.ReactNode;
}

const BANNER_THEMES: Record<BannerKey, BannerTheme> = {
  math: {
    surface: 'bg-[#E9F1F3]',
    ink: 'text-[#0F4C5C]',
    accentLine: '#0F4C5C',
    icon: Compass,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="hm-math-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" stroke="#0F4C5C" strokeWidth="0.6" opacity="0.14" />
          </pattern>
        </defs>
        <rect width="400" height="140" fill="url(#hm-math-grid)" />
        <line x1="0" y1="92" x2="400" y2="92" stroke="#0F4C5C" strokeWidth="1" opacity="0.22" />
        <path
          d="M 180 120 Q 250 18 320 120"
          stroke="#0F4C5C"
          strokeWidth="1.6"
          opacity="0.32"
        />
        <circle cx="250" cy="69" r="3.5" fill="#0F4C5C" opacity="0.45" />
        <circle cx="330" cy="54" r="24" stroke="#0F4C5C" strokeWidth="1" opacity="0.18" strokeDasharray="3 3" />
      </svg>
    ),
  },
  science: {
    surface: 'bg-[#EBF2EF]',
    ink: 'text-[#155748]',
    accentLine: '#155748',
    icon: FlaskConical,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <ellipse cx="290" cy="70" rx="88" ry="28" transform="rotate(-18 290 70)" stroke="#155748" strokeWidth="1.2" opacity="0.22" />
        <ellipse cx="290" cy="70" rx="88" ry="28" transform="rotate(24 290 70)" stroke="#155748" strokeWidth="1.2" opacity="0.18" />
        <circle cx="290" cy="70" r="10" stroke="#155748" strokeWidth="1.4" opacity="0.3" />
        <circle cx="222" cy="48" r="3.5" fill="#155748" opacity="0.4" />
        <circle cx="348" cy="84" r="3.5" fill="#155748" opacity="0.4" />
        <line x1="20" y1="112" x2="170" y2="112" stroke="#155748" strokeWidth="0.8" opacity="0.16" />
        <line x1="20" y1="122" x2="120" y2="122" stroke="#155748" strokeWidth="0.8" opacity="0.12" />
      </svg>
    ),
  },
  literature: {
    surface: 'bg-[#EEF0F4]',
    ink: 'text-[#2B3D54]',
    accentLine: '#2B3D54',
    icon: BookOpen,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {[26, 42, 58, 74, 90, 106, 122].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="400"
            y2={y}
            stroke="#2B3D54"
            strokeWidth="0.7"
            opacity="0.12"
          />
        ))}
        <line x1="54" y1="0" x2="54" y2="140" stroke="#2B3D54" strokeWidth="1" opacity="0.16" />
        <rect x="242" y="26" width="52" height="84" rx="2" stroke="#2B3D54" strokeWidth="1.2" opacity="0.22" />
        <rect x="294" y="26" width="52" height="84" rx="2" stroke="#2B3D54" strokeWidth="1.2" opacity="0.22" />
        <line x1="254" y1="48" x2="282" y2="48" stroke="#2B3D54" strokeWidth="1" opacity="0.22" />
        <line x1="254" y1="60" x2="282" y2="60" stroke="#2B3D54" strokeWidth="1" opacity="0.18" />
        <line x1="306" y1="48" x2="334" y2="48" stroke="#2B3D54" strokeWidth="1" opacity="0.22" />
        <line x1="306" y1="60" x2="328" y2="60" stroke="#2B3D54" strokeWidth="1" opacity="0.18" />
      </svg>
    ),
  },
  history: {
    surface: 'bg-[#F0EEEA]',
    ink: 'text-[#4B4436]',
    accentLine: '#4B4436',
    icon: Clock,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <line x1="30" y1="74" x2="370" y2="74" stroke="#4B4436" strokeWidth="1.2" opacity="0.25" />
        {[80, 150, 220, 290, 345].map((x, idx) => (
          <g key={x}>
            <line
              x1={x}
              y1={idx % 2 === 0 ? 44 : 74}
              x2={x}
              y2={idx % 2 === 0 ? 74 : 104}
              stroke="#4B4436"
              strokeWidth="1"
              opacity="0.22"
            />
            <circle cx={x} cy="74" r="3.5" fill="#4B4436" opacity="0.32" />
          </g>
        ))}
      </svg>
    ),
  },
  languages: {
    surface: 'bg-[#EDF1F4]',
    ink: 'text-[#1E4B5C]',
    accentLine: '#1E4B5C',
    icon: Globe,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="305" cy="70" r="50" stroke="#1E4B5C" strokeWidth="1.1" opacity="0.22" />
        <ellipse cx="305" cy="70" rx="22" ry="50" stroke="#1E4B5C" strokeWidth="1" opacity="0.18" />
        <line x1="255" y1="70" x2="355" y2="70" stroke="#1E4B5C" strokeWidth="1" opacity="0.18" />
        <line x1="262" y1="48" x2="348" y2="48" stroke="#1E4B5C" strokeWidth="0.9" opacity="0.14" />
        <line x1="262" y1="92" x2="348" y2="92" stroke="#1E4B5C" strokeWidth="0.9" opacity="0.14" />
      </svg>
    ),
  },
  cs: {
    surface: 'bg-[#ECEFF3]',
    ink: 'text-[#1F3A52]',
    accentLine: '#1F3A52',
    icon: Code2,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {[210, 260, 310, 360].map((x) =>
          [32, 70, 108].map((y) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.5" fill="#1F3A52" opacity="0.25" />
          ))
        )}
        <path
          d="M 210 70 L 260 32 L 310 70 L 360 32 M 260 108 L 310 70 L 360 108"
          stroke="#1F3A52"
          strokeWidth="1.1"
          opacity="0.2"
        />
      </svg>
    ),
  },
  arts: {
    surface: 'bg-[#F2EEF0]',
    ink: 'text-[#553B47]',
    accentLine: '#553B47',
    icon: Palette,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="275" cy="70" r="44" stroke="#553B47" strokeWidth="1.1" opacity="0.2" />
        <circle cx="320" cy="70" r="44" stroke="#553B47" strokeWidth="1.1" opacity="0.16" />
        <rect x="242" y="42" width="110" height="56" stroke="#553B47" strokeWidth="0.9" opacity="0.14" />
      </svg>
    ),
  },
  general: {
    surface: 'bg-[#EEF0F2]',
    ink: 'text-[#334155]',
    accentLine: '#334155',
    icon: FileText,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <pattern id="hm-gen-dots" width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="#334155" opacity="0.18" />
          </pattern>
        </defs>
        <rect width="400" height="140" fill="url(#hm-gen-dots)" />
        <line x1="220" y1="36" x2="360" y2="36" stroke="#334155" strokeWidth="1" opacity="0.22" />
        <line x1="220" y1="68" x2="340" y2="68" stroke="#334155" strokeWidth="1" opacity="0.18" />
        <line x1="220" y1="100" x2="300" y2="100" stroke="#334155" strokeWidth="1" opacity="0.14" />
      </svg>
    ),
  },
};

interface ClassBannerProps {
  bannerKey: BannerKey;
  title: string;
  className?: string;
}

export function ClassBanner({ bannerKey, title, className = 'h-32' }: ClassBannerProps) {
  const theme = BANNER_THEMES[bannerKey] || BANNER_THEMES.general;
  const Icon = theme.icon;

  return (
    <div
      className={`relative w-full overflow-hidden ${theme.surface} ${className} border-b border-[#E5E7EB]/80`}
      role="img"
      aria-label={`${title} header graphic`}
    >
      <div className="absolute inset-0">{theme.pattern}</div>
      <div className="relative h-full w-full flex items-end justify-between px-5 py-4">
        <div className={`w-9 h-9 rounded-md bg-white/80 border border-[#E5E7EB] flex items-center justify-center ${theme.ink}`}>
          <Icon className="w-4 h-4 stroke-[1.75]" />
        </div>
      </div>
    </div>
  );
}
