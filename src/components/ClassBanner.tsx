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
  accentHex: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  pattern: React.ReactNode;
}

const BANNER_THEMES: Record<BannerKey, BannerTheme> = {
  math: {
    surface: 'bg-[#234E70]',
    ink: 'text-[#234E70]',
    accentHex: '#FFFFFF',
    label: 'Mathematics',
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
            <path d="M 20 0 L 0 0 0 20" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.12" />
          </pattern>
        </defs>
        <rect width="400" height="140" fill="url(#hm-math-grid)" />
        <line x1="0" y1="98" x2="400" y2="98" stroke="#FFFFFF" strokeWidth="1" opacity="0.22" />
        <path
          d="M 190 124 Q 260 12 330 124"
          stroke="#FDE68A"
          strokeWidth="2"
          opacity="0.7"
        />
        <circle cx="260" cy="68" r="4" fill="#FDE68A" opacity="0.9" />
        <circle cx="338" cy="48" r="24" stroke="#FFFFFF" strokeWidth="1" opacity="0.2" strokeDasharray="3 3" />
      </svg>
    ),
  },
  science: {
    surface: 'bg-[#1F513F]',
    ink: 'text-[#1F513F]',
    accentHex: '#FFFFFF',
    label: 'Science',
    icon: FlaskConical,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <ellipse cx="295" cy="70" rx="88" ry="26" transform="rotate(-18 295 70)" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.24" />
        <ellipse cx="295" cy="70" rx="88" ry="26" transform="rotate(24 295 70)" stroke="#FDE68A" strokeWidth="1.3" opacity="0.52" />
        <circle cx="295" cy="70" r="10" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.36" />
        <circle cx="228" cy="46" r="4" fill="#FDE68A" opacity="0.85" />
        <circle cx="352" cy="84" r="3.5" fill="#FFFFFF" opacity="0.65" />
        <line x1="20" y1="112" x2="170" y2="112" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.18" />
        <line x1="20" y1="122" x2="120" y2="122" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.12" />
      </svg>
    ),
  },
  literature: {
    surface: 'bg-[#3E3C5C]',
    ink: 'text-[#3E3C5C]',
    accentHex: '#FFFFFF',
    label: 'Literature',
    icon: BookOpen,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {[24, 42, 60, 78, 96, 114].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="400"
            y2={y}
            stroke="#FFFFFF"
            strokeWidth="0.7"
            opacity="0.12"
          />
        ))}
        <rect x="242" y="24" width="54" height="88" rx="2" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.28" />
        <rect x="296" y="24" width="54" height="88" rx="2" stroke="#FDE68A" strokeWidth="1.4" opacity="0.58" />
        <line x1="254" y1="48" x2="282" y2="48" stroke="#FFFFFF" strokeWidth="1" opacity="0.28" />
        <line x1="254" y1="62" x2="282" y2="62" stroke="#FFFFFF" strokeWidth="1" opacity="0.22" />
        <line x1="308" y1="48" x2="338" y2="48" stroke="#FDE68A" strokeWidth="1.1" opacity="0.6" />
        <line x1="308" y1="62" x2="332" y2="62" stroke="#FDE68A" strokeWidth="1" opacity="0.45" />
      </svg>
    ),
  },
  history: {
    surface: 'bg-[#6B4E2E]',
    ink: 'text-[#6B4E2E]',
    accentHex: '#FFFFFF',
    label: 'History',
    icon: Clock,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <line x1="30" y1="74" x2="370" y2="74" stroke="#FDE68A" strokeWidth="1.4" opacity="0.55" />
        {[80, 150, 220, 290, 345].map((x, idx) => (
          <g key={x}>
            <line
              x1={x}
              y1={idx % 2 === 0 ? 44 : 74}
              x2={x}
              y2={idx % 2 === 0 ? 74 : 104}
              stroke="#FFFFFF"
              strokeWidth="1"
              opacity="0.28"
            />
            <circle cx={x} cy="74" r="4" fill={idx % 2 === 0 ? '#FDE68A' : '#FFFFFF'} opacity="0.8" />
          </g>
        ))}
      </svg>
    ),
  },
  languages: {
    surface: 'bg-[#7C3D34]',
    ink: 'text-[#7C3D34]',
    accentHex: '#FFFFFF',
    label: 'Languages',
    icon: Globe,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="305" cy="70" r="50" stroke="#FDE68A" strokeWidth="1.3" opacity="0.55" />
        <ellipse cx="305" cy="70" rx="22" ry="50" stroke="#FFFFFF" strokeWidth="1" opacity="0.26" />
        <line x1="255" y1="70" x2="355" y2="70" stroke="#FFFFFF" strokeWidth="1" opacity="0.26" />
        <line x1="262" y1="48" x2="348" y2="48" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.18" />
        <line x1="262" y1="92" x2="348" y2="92" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.18" />
      </svg>
    ),
  },
  cs: {
    surface: 'bg-[#2C4459]',
    ink: 'text-[#2C4459]',
    accentHex: '#FFFFFF',
    label: 'Computer Science',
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
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.8" fill="#FFFFFF" opacity="0.32" />
          ))
        )}
        <path
          d="M 210 70 L 260 32 L 310 70 L 360 32 M 260 108 L 310 70 L 360 108"
          stroke="#FDE68A"
          strokeWidth="1.4"
          opacity="0.6"
        />
      </svg>
    ),
  },
  arts: {
    surface: 'bg-[#5E3A54]',
    ink: 'text-[#5E3A54]',
    accentHex: '#FFFFFF',
    label: 'Arts',
    icon: Palette,
    pattern: (
      <svg
        className="w-full h-full"
        viewBox="0 0 400 140"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <circle cx="275" cy="70" r="44" stroke="#FDE68A" strokeWidth="1.3" opacity="0.52" />
        <circle cx="320" cy="70" r="44" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.24" />
        <rect x="242" y="42" width="110" height="56" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.18" />
      </svg>
    ),
  },
  general: {
    surface: 'bg-[#4A463E]',
    ink: 'text-[#4A463E]',
    accentHex: '#FFFFFF',
    label: 'General',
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
            <circle cx="2" cy="2" r="1" fill="#FFFFFF" opacity="0.2" />
          </pattern>
        </defs>
        <rect width="400" height="140" fill="url(#hm-gen-dots)" />
        <line x1="220" y1="36" x2="360" y2="36" stroke="#FDE68A" strokeWidth="1.2" opacity="0.55" />
        <line x1="220" y1="68" x2="340" y2="68" stroke="#FFFFFF" strokeWidth="1" opacity="0.26" />
        <line x1="220" y1="100" x2="300" y2="100" stroke="#FFFFFF" strokeWidth="1" opacity="0.2" />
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
      className={`relative w-full overflow-hidden ${theme.surface} ${className} border-b-4 border-[#FDE68A]/25`}
      role="img"
      aria-label={`${title} classroom notebook banner`}
    >
      <div className="absolute inset-0">{theme.pattern}</div>
      {/* Subtle composition-notebook spine stitch dots */}
      <div className="absolute inset-y-0 left-3.5 flex flex-col justify-evenly py-2 pointer-events-none opacity-25" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className="w-1.5 h-1.5 rounded-full bg-white" />
        ))}
      </div>
      <div className="relative h-full w-full flex items-end justify-between pl-9 pr-5 py-4">
        <div className={`w-9 h-9 rounded-md bg-[#FCFBF7] shadow-xs flex items-center justify-center ${theme.ink}`}>
          <Icon className="w-4 h-4 stroke-[1.9]" />
        </div>
        <span className="font-mono text-[11px] font-medium text-white/85 tracking-wide">
          {theme.label}
        </span>
      </div>
    </div>
  );
}
