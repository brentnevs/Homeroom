import { CheckCircle2, Clock, AlertCircle, MinusCircle } from 'lucide-react';
import { completionLabel } from '../lib/validation';

interface ProgressBarProps {
  completed: number;
  total: number;
  showLabel?: boolean;
  compact?: boolean;
}

export function ProgressBar({ completed, total, showLabel = true, compact = false }: ProgressBarProps) {
  const safeTotal = Math.max(0, total);
  const safeCompleted = Math.min(Math.max(0, completed), safeTotal || 0);
  const percent = safeTotal > 0 ? Math.round((safeCompleted / safeTotal) * 100) : 0;
  const status = completionLabel(percent, safeTotal);

  const fillClass =
    status.tone === 'complete'
      ? 'bg-[#15803D]'
      : status.tone === 'track'
      ? 'bg-[#0F4C5C]'
      : status.tone === 'attention'
      ? 'bg-[#B45309]'
      : 'bg-[#9CA3AF]';

  const textClass =
    status.tone === 'complete'
      ? 'text-[#15803D]'
      : status.tone === 'track'
      ? 'text-[#0F4C5C]'
      : status.tone === 'attention'
      ? 'text-[#B45309]'
      : 'text-[#6B7280]';

  const StatusIcon =
    status.tone === 'complete'
      ? CheckCircle2
      : status.tone === 'track'
      ? Clock
      : status.tone === 'attention'
      ? AlertCircle
      : MinusCircle;

  return (
    <div className="w-full min-w-[140px]">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <div className="flex items-center gap-1.5 text-xs font-medium min-w-0">
          <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${textClass}`} />
          <span className={`truncate ${textClass}`}>
            {showLabel ? status.text : `${percent}%`}
          </span>
        </div>
        <div className="font-mono text-xs tabular-nums text-[#374151] whitespace-nowrap shrink-0">
          {safeCompleted}/{safeTotal}
          {!compact && (
            <span className="text-[#6B7280] ml-1.5">({percent}%)</span>
          )}
        </div>
      </div>
      <div
        className={`w-full bg-[#E5E7EB] rounded-full overflow-hidden ${compact ? 'h-1.5' : 'h-2'}`}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${safeCompleted} of ${safeTotal} assignments completed (${percent}%)`}
      >
        <div
          className={`h-full rounded-full ${fillClass}`}
          style={{ width: `${percent}%`, transition: 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </div>
    </div>
  );
}
