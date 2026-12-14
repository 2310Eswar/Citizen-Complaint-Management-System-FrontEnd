import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Inbox,
  Lock,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Wrench,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ComplaintStatus } from '@/types';

interface StatusMeta {
  icon: LucideIcon;
  classes: string;
  dotClass?: string;
  urgentPulse?: boolean;
}

const STATUS_META: Record<ComplaintStatus, StatusMeta> = {
  SUBMITTED: {
    icon: Inbox,
    classes:
      'border-[rgb(var(--rgb-info)/0.4)] bg-[rgb(var(--rgb-info-bg))] text-[rgb(var(--rgb-info))]',
    dotClass: 'bg-[rgb(var(--rgb-info))]',
  },
  WARD_ASSIGNED: {
    icon: ShieldCheck,
    classes: 'border-indigo-signal/35 bg-indigo-bg text-indigo-signal',
    dotClass: 'bg-indigo-signal',
  },
  ASSIGNED: {
    icon: UserCheck,
    classes: 'border-indigo-signal/35 bg-indigo-bg text-indigo-signal',
    dotClass: 'bg-indigo-signal',
  },
  IN_PROGRESS: {
    icon: Wrench,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
    dotClass: 'bg-amber-signal',
  },
  AWAITING_WARD_REVIEW: {
    icon: ClipboardCheck,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
    dotClass: 'bg-amber-signal',
  },
  AWAITING_REVIEW: {
    icon: ClipboardCheck,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
    dotClass: 'bg-amber-signal',
  },
  AWAITING_INFO: {
    icon: HelpCircle,
    classes: 'border-amber-signal/45 bg-amber-bg text-amber-text',
    dotClass: 'bg-amber-signal',
  },
  ESCALATED: {
    icon: ArrowUpRight,
    classes: 'border-crimson/40 bg-crimson-bg text-crimson',
    dotClass: 'bg-crimson',
    urgentPulse: true,
  },
  RESOLVED: {
    icon: CheckCircle2,
    classes: 'border-success/40 bg-success-bg text-success',
    dotClass: 'bg-success',
  },
  CLOSED: {
    icon: Lock,
    classes: 'border-border bg-surface-muted text-ink-muted',
    dotClass: 'bg-ink-muted',
  },
  REOPENED: {
    icon: RotateCcw,
    classes: 'border-urgent/45 bg-urgent-bg text-urgent',
    dotClass: 'bg-urgent',
    urgentPulse: true,
  },
  REJECTED: {
    icon: XCircle,
    classes: 'border-crimson/40 bg-crimson-bg text-crimson',
    dotClass: 'bg-crimson',
    urgentPulse: true,
  },
};

export interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const { t } = useTranslation();
  const meta = STATUS_META[status] ?? STATUS_META.SUBMITTED;
  const Icon = meta.icon;

  return (
    <span
      key={status}
      className={`civic-badge-pop inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.classes} ${className}`}
    >
      {meta.dotClass && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass} ${
            meta.urgentPulse ? 'animate-pulse motion-reduce:animate-none' : ''
          }`}
        />
      )}
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{t(`status.${status}`, status)}</span>
    </span>
  );
};
