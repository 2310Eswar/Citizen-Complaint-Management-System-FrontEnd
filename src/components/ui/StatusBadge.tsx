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
      'border-amber-signal/45 bg-amber-bg/75 text-amber-text backdrop-blur-md shadow-xs',
    dotClass: 'bg-amber-signal',
  },
  WARD_ASSIGNED: {
    icon: ShieldCheck,
    classes:
      'border-[rgb(var(--rgb-info)/0.45)] bg-[rgb(var(--rgb-info-bg)/0.78)] text-[rgb(var(--rgb-info))] backdrop-blur-md shadow-xs',
    dotClass: 'bg-[rgb(var(--rgb-info))]',
  },
  ASSIGNED: {
    icon: UserCheck,
    classes:
      'border-[rgb(var(--rgb-info)/0.45)] bg-[rgb(var(--rgb-info-bg)/0.78)] text-[rgb(var(--rgb-info))] backdrop-blur-md shadow-xs',
    dotClass: 'bg-[rgb(var(--rgb-info))]',
  },
  IN_PROGRESS: {
    icon: Wrench,
    classes:
      'border-[rgb(var(--rgb-info)/0.5)] bg-[rgb(var(--rgb-info-bg)/0.82)] text-[rgb(var(--rgb-info))] backdrop-blur-md shadow-xs',
    dotClass: 'bg-[rgb(var(--rgb-info))]',
  },
  AWAITING_WARD_REVIEW: {
    icon: ClipboardCheck,
    classes:
      'border-amber-signal/45 bg-amber-bg/75 text-amber-text backdrop-blur-md shadow-xs',
    dotClass: 'bg-amber-signal',
  },
  AWAITING_REVIEW: {
    icon: ClipboardCheck,
    classes:
      'border-amber-signal/45 bg-amber-bg/75 text-amber-text backdrop-blur-md shadow-xs',
    dotClass: 'bg-amber-signal',
  },
  AWAITING_INFO: {
    icon: HelpCircle,
    classes:
      'border-amber-signal/45 bg-amber-bg/75 text-amber-text backdrop-blur-md shadow-xs',
    dotClass: 'bg-amber-signal',
  },
  ESCALATED: {
    icon: ArrowUpRight,
    classes:
      'border-crimson/45 bg-crimson-bg/80 text-crimson backdrop-blur-md shadow-xs',
    dotClass: 'bg-crimson',
    urgentPulse: true,
  },
  RESOLVED: {
    icon: CheckCircle2,
    classes:
      'border-success/45 bg-success-bg/80 text-success backdrop-blur-md shadow-xs',
    dotClass: 'bg-success',
  },
  CLOSED: {
    icon: Lock,
    classes:
      'border-success/35 bg-success-bg/55 text-success backdrop-blur-md shadow-xs',
    dotClass: 'bg-success',
  },
  REOPENED: {
    icon: RotateCcw,
    classes:
      'border-amber-signal/45 bg-amber-bg/75 text-amber-text backdrop-blur-md shadow-xs',
    dotClass: 'bg-amber-signal',
    urgentPulse: true,
  },
  REJECTED: {
    icon: XCircle,
    classes:
      'border-crimson/45 bg-crimson-bg/80 text-crimson backdrop-blur-md shadow-xs',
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
