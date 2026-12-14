import React from 'react';
import { AlertOctagon, ArrowUp, Circle, Minus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface PriorityChipProps {
  priority: string;
  className?: string;
}

const PRIORITY_META: Record<
  string,
  { labelFallback: string; Icon: typeof AlertOctagon; classes: string }
> = {
  CRITICAL: {
    labelFallback: 'Critical',
    Icon: AlertOctagon,
    classes: 'border-crimson/45 bg-crimson-bg text-crimson',
  },
  HIGH: {
    labelFallback: 'High',
    Icon: ArrowUp,
    classes: 'border-crimson/40 bg-crimson-bg/80 text-crimson',
  },
  MEDIUM: {
    labelFallback: 'Medium',
    Icon: Minus,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
  },
  LOW: {
    labelFallback: 'Low',
    Icon: Circle,
    classes: 'border-border bg-surface-muted text-ink-muted dark:border-white/[0.1]',
  },
};

/**
 * Accessible proportional-font Priority chip in sentence case with icon + tinted border.
 */
export const PriorityChip: React.FC<PriorityChipProps> = ({ priority, className = '' }) => {
  const { t } = useTranslation();
  const key = priority.toUpperCase();
  const meta = PRIORITY_META[key] ?? PRIORITY_META.LOW;
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.classes} ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(`priority.${key}`, meta.labelFallback)}</span>
    </span>
  );
};
