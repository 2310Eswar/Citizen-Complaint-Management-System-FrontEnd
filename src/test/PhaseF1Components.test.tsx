import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { LazyMotion, domAnimation } from 'motion/react';
import i18n from '@/i18n';
import { SLARing } from '@/components/ui/SLARing';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EscalationLadder } from '@/components/ui/EscalationLadder';
import { clampFraction, computeElapsedFraction } from '@/utils/slaMath';
import { getServerNowMs, resetServerClockForTest, syncServerClock } from '@/hooks/useServerClock';
import type { ComplaintStatus } from '@/types';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nextProvider i18n={i18n}>
    <LazyMotion features={domAnimation}>{children}</LazyMotion>
  </I18nextProvider>
);

describe('Phase F1 Core Components & SLA Maths', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    resetServerClockForTest();
  });

  it('clamps SLA elapsed fraction cleanly to [0, 1]', () => {
    expect(clampFraction(-0.5)).toBe(0);
    expect(clampFraction(1.75)).toBe(1);
    expect(clampFraction(0.5)).toBe(0.5);

    const now = Date.parse('2026-11-30T12:00:00Z');
    const dueInHalf = '2026-11-30T14:00:00Z';
    expect(computeElapsedFraction(dueInHalf, 14_400, now)).toBeCloseTo(0.5, 4);

    const overdue = '2026-11-30T11:00:00Z';
    expect(computeElapsedFraction(overdue, 14_400, now)).toBe(1);
  });

  it('renders SLARing states including PAUSED with hatch pattern and Clock paused label', () => {
    const due = new Date(Date.now() + 7200 * 1000).toISOString();
    const { container, rerender } = render(
      <SLARing slaState="ON_TRACK" slaDueAt={due} slaWindowSeconds={14_400} />,
      { wrapper }
    );
    expect(screen.getByText('On track')).toBeInTheDocument();

    rerender(<SLARing slaState="BREACHED" slaDueAt={due} slaWindowSeconds={14_400} />);
    expect(screen.getByText('Breached')).toBeInTheDocument();

    rerender(
      <SLARing
        slaState="PAUSED"
        slaDueAt={due}
        slaWindowSeconds={14_400}
        slaPausedAt={new Date().toISOString()}
        slaFraction={0.62}
      />
    );
    expect(screen.getAllByText('Clock paused')).toHaveLength(1);
    expect(container.querySelector('pattern')).not.toBeNull();
  });

  it('renders all 9 StatusBadge variants with icon and text label', () => {
    const statuses: ComplaintStatus[] = [
      'SUBMITTED',
      'ASSIGNED',
      'IN_PROGRESS',
      'AWAITING_INFO',
      'ESCALATED',
      'RESOLVED',
      'CLOSED',
      'REOPENED',
      'REJECTED',
    ];
    render(
      <div>
        {statuses.map((st) => (
          <StatusBadge key={st} status={st} />
        ))}
      </div>,
      { wrapper }
    );
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByText('Awaiting info')).toBeInTheDocument();
    expect(screen.getByText('Escalated')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
  });

  it('renders EscalationLadder with accessible level label', () => {
    render(<EscalationLadder currentLevel={2} />, { wrapper });
    expect(screen.getByLabelText('Escalation level 2 of 3')).toBeInTheDocument();
    expect(screen.getByText('L2')).toBeInTheDocument();
  });

  it('adjusts shared server clock from server Date header', () => {
    const futureServer = new Date(Date.now() + 60_000).toISOString();
    syncServerClock(futureServer);
    const diff = getServerNowMs() - Date.now();
    expect(diff).toBeGreaterThan(55_000);
    expect(diff).toBeLessThan(65_000);
  });
});
