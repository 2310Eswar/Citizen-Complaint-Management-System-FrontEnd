import React, { useState } from 'react';
import { MessageSquare, Sparkles } from 'lucide-react';
import { OtpVerify, type OtpVerifyState } from '@/components/auth/OtpVerify';

export const OtpVerifyDemoPage: React.FC = () => {
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [machineState, setMachineState] = useState<OtpVerifyState>('idle');
  const [doneCount, setDoneCount] = useState(0);
  const [autofillTrigger, setAutofillTrigger] = useState<{ code: string; nonce: number } | null>(
    null
  );

  const triggerAutofill = (code: string) => {
    setAutofillTrigger((prev) => ({ code, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  return (
    <div className="space-y-3 py-4">
      {/* Simulated SMS Autofill notification banner (like reference video) */}
      <div className="mx-auto flex max-w-[368px] items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-white/95 px-3.5 py-2.5 shadow-sm backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 text-xs leading-snug">
            <p className="font-semibold uppercase tracking-wider text-slate-400">Messages · Now</p>
            <p className="truncate font-medium text-slate-800">
              <strong className="font-mono">482916</strong> is your sign-in code.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => triggerAutofill('482916')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>Fill</span>
        </button>
      </div>

      <OtpVerify
        length={6}
        phone="+91 98•• ••• 821"
        brandName="CivicCare"
        autofillTrigger={autofillTrigger}
        onStateChange={setMachineState}
        onVerify={async (code) => {
          await new Promise((r) => window.setTimeout(r, 900));
          if (code === '482916' || code === '123456') {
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

      <div className="mx-auto flex max-w-[368px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-[var(--surface-2)] px-4 py-2 text-xs text-ink-muted">
        <span>
          State: <strong className="font-ticket text-ink">{machineState}</strong>
        </span>
        <span>
          Valid: <strong className="font-ticket text-ink">482916</strong> /{' '}
          <strong className="font-ticket text-ink">123456</strong>
        </span>
        {doneCount > 0 && (
          <span className="font-semibold text-success">Continued ({doneCount})</span>
        )}
      </div>
    </div>
  );
};

export default OtpVerifyDemoPage;
