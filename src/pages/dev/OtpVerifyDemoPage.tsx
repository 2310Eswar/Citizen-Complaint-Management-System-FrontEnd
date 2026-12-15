import React, { useState } from 'react';
import { OtpVerify, type OtpVerifyState } from '@/components/auth/OtpVerify';

export const OtpVerifyDemoPage: React.FC = () => {
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [machineState, setMachineState] = useState<OtpVerifyState>('idle');
  const [doneCount, setDoneCount] = useState(0);

  return (
    <div className="space-y-4 py-4">
      <div className="mx-auto flex max-w-[368px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-[var(--surface-2)] px-4 py-2 text-xs text-ink-muted">
        <span>
          State: <strong className="font-ticket text-ink">{machineState}</strong>
        </span>
        <span>
          Demo code: <strong className="font-ticket text-ink">123456</strong>
        </span>
        {doneCount > 0 && (
          <span className="font-semibold text-success">Continued ({doneCount})</span>
        )}
      </div>

      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        brandName="CivicCare"
        onStateChange={setMachineState}
        onVerify={async (code) => {
          await new Promise((r) => window.setTimeout(r, 900));
          if (code === '123456') {
            return { ok: true };
          }
          const next = Math.max(0, attemptsLeft - 1);
          setAttemptsLeft(next);
          return { ok: false, attemptsLeft: next };
        }}
        onResend={() => {
          setAttemptsLeft(3);
        }}
        onSuccess={() => {
          setDoneCount((c) => c + 1);
        }}
      />
    </div>
  );
};

export default OtpVerifyDemoPage;
