import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Check, Copy, Download, QrCode, RefreshCw, Sparkles, ZoomIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Schemas } from '@/api/typedApi';
import { Button } from '@/components/ui/Button';
import {
  downloadComplaintReceipt,
  downloadFullComplaintDetail,
  getReceiptLabels,
  getVerificationUrl,
} from '@/utils/complaintReceipt';
import { encodeQrMatrix } from '@/utils/qrCodeSvg';

const QrLightbox = lazy(() => import('./QrLightbox'));

export interface AiSuggestionSlotProps {
  visible?: boolean;
  suggestedCategory?: string;
  suggestedPriority?: string;
  explanation?: string;
  onConfirm?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
}

/**
 * Reserved AI suggestion slot for Report Issue (hidden until a backend endpoint exists).
 */
export const AiSuggestionSlot: React.FC<AiSuggestionSlotProps> = ({
  visible = false,
  suggestedCategory,
  suggestedPriority,
  explanation,
  onConfirm,
  onReject,
  onEdit,
}) => {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <div className="rounded-[24px] border border-brand/35 bg-brand-soft/40 p-4 shadow-card">
      <div className="flex items-center gap-2 text-sm font-semibold text-brand">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        <span>{t('citizen.aiSuggestionTitle', 'Suggested classification')}</span>
      </div>
      <div className="mt-2 grid gap-2 text-xs text-ink sm:grid-cols-2">
        <div>
          <span className="text-ink-muted">{t('citizen.category', 'Category')}: </span>
          <span className="font-semibold">{suggestedCategory}</span>
        </div>
        <div>
          <span className="text-ink-muted">{t('citizen.priority', 'Priority')}: </span>
          <span className="font-semibold">{suggestedPriority}</span>
        </div>
      </div>
      {explanation && <p className="mt-2 text-xs text-ink-muted">{explanation}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="primary" onClick={onConfirm}>
          {t('common.confirm', 'Confirm')}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onEdit}>
          {t('common.edit', 'Edit')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReject}>
          {t('common.reject', 'Dismiss')}
        </Button>
      </div>
    </div>
  );
};

export interface QrCodeSlotProps {
  ticketNo: string;
  complaint?: Schemas['ComplaintDetailDto'];
  /** Optional shared download state/handler synced with page top bar */
  downloading?: boolean;
  downloadedCheck?: boolean;
  onDownloadDetails?: () => Promise<void> | void;
}

/**
 * Ticket verification code card: renders a real scannable QR code (EC Level M) on the left,
 * copyable ticket reference + shared download action + guarded regenerate popover on the right,
 * and opens a focus-trapped lightbox on click with PNG export.
 */
export const QrCodeSlot: React.FC<QrCodeSlotProps> = ({
  ticketNo,
  complaint,
  downloading: externalDownloading,
  downloadedCheck: externalDownloadedCheck,
  onDownloadDetails,
}) => {
  const { t, i18n } = useTranslation();
  const [nonce, setNonce] = useState(0);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [localDownloading, setLocalDownloading] = useState(false);
  const [localDownloadedCheck, setLocalDownloadedCheck] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const isDownloading = externalDownloading ?? localDownloading;
  const isDownloaded = externalDownloadedCheck ?? localDownloadedCheck;

  const verificationUrl = useMemo(
    () => getVerificationUrl(ticketNo, nonce),
    [ticketNo, nonce]
  );

  const qrMatrix = useMemo(() => encodeQrMatrix(verificationUrl), [verificationUrl]);
  const quiet = 4;
  const totalModules = qrMatrix.size + quiet * 2;
  const qrPathData = useMemo(() => {
    const parts: string[] = [];
    for (let r = 0; r < qrMatrix.size; r += 1) {
      let runStart = -1;
      for (let c = 0; c <= qrMatrix.size; c += 1) {
        const dark = c < qrMatrix.size && qrMatrix.modules[r * qrMatrix.size + c] === 1;
        if (dark && runStart === -1) {
          runStart = c;
        } else if (!dark && runStart !== -1) {
          const w = c - runStart;
          parts.push(`M${runStart + quiet} ${r + quiet}h${w}v1h-${w}z`);
          runStart = -1;
        }
      }
    }
    return parts.join('');
  }, [qrMatrix]);

  const handleDownload = async () => {
    if (onDownloadDetails) {
      await onDownloadDetails();
      return;
    }
    setLocalDownloading(true);
    try {
      const options = { lang: i18n.language, labels: getReceiptLabels(t, i18n.language) };
      if (complaint) {
        await downloadFullComplaintDetail(complaint, { ...options, qrNonce: nonce });
      } else {
        downloadComplaintReceipt({ ticketNo, qrNonce: nonce }, options);
      }
      setLocalDownloadedCheck(true);
      window.setTimeout(() => setLocalDownloadedCheck(false), 2000);
      toast.success(t('detail.downloadedNotice', 'Full complaint record downloaded.'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setLocalDownloading(false);
    }
  };

  const handleCopyTicket = async () => {
    try {
      await navigator.clipboard?.writeText(ticketNo);
      setCopiedTicket(true);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedTicket(false), 1500);
    } catch {
      toast.info(ticketNo);
    }
  };

  const handleConfirmRegenerate = () => {
    setRegenerating(true);
    setConfirmRegen(false);
    window.setTimeout(() => {
      setNonce((n) => n + 1);
      setRegenerating(false);
      toast.success(t('citizen.qrRegenerated', 'Verification code rotated.'));
    }, 320);
  };

  const regenHint = t(
    'citizen.qrRegenHint',
    'Create a new verification code. The old code stops working.'
  );

  return (
    <section
      aria-labelledby="qr-card-heading"
      className="civic-card scroll-mt-[calc(var(--navbar-height,68px)+60px)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* Left column: clickable real scannable QR tile */}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label={t('citizen.qrEnlargeAria', 'Enlarge QR code for ticket {{ticket}}', {
            ticket: ticketNo,
          })}
          className="group/qr relative mx-auto shrink-0 rounded-[14px] border border-border bg-white p-2.5 shadow-card transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:scale-100 sm:mx-0"
        >
          <svg
            width="120"
            height="120"
            viewBox={`0 0 ${totalModules} ${totalModules}`}
            role="img"
            aria-label={`QR code for ticket ${ticketNo}`}
            shapeRendering="crispEdges"
            className="block rounded-[6px]"
          >
            <rect width={totalModules} height={totalModules} fill="#ffffff" />
            <path d={qrPathData} fill="#131a2e" />
          </svg>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 text-ink opacity-0 shadow-sm transition-opacity duration-150 group-hover/qr:opacity-100 group-focus-visible/qr:opacity-100"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </span>
        </button>

        {/* Right column: title, helper text, copyable ticket, shared download & guarded regenerate */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-semibold text-ink">
              <QrCode className="h-4.5 w-4.5 text-[var(--accent-solid)]" aria-hidden="true" />
              <h2 id="qr-card-heading">{t('citizen.qrTitle', 'Ticket verification code')}</h2>
            </div>

            <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2.5 py-1 dark:border-white/[0.08]">
              <span className="font-ticket text-xs font-semibold text-ink">{ticketNo}</span>
              <button
                type="button"
                onClick={() => void handleCopyTicket()}
                aria-label={t('citizen.copyTicketAria', 'Copy ticket ID {{ticket}}', {
                  ticket: ticketNo,
                })}
                title={t('common.copy', 'Copy')}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-ink"
              >
                {copiedTicket ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <p className="max-w-[65ch] text-sm leading-relaxed text-ink-muted">
            {t(
              'citizen.qrSubtitle',
              'Scan this code to verify the ticket. Download the complete record to keep or share, including location, SLA, photos, and timeline.'
            )}
          </p>

          <div className="relative flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={isDownloading}
              data-testid="qr-download-btn"
              leftIcon={
                isDownloaded ? (
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                ) : (
                  <Download
                    className="h-4 w-4 transition-transform duration-150 group-hover/qrdl:translate-y-0.5 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                )
              }
              className="group/qrdl"
              onClick={() => void handleDownload()}
            >
              {t('citizen.qrDownload', 'Download full details')}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={regenerating}
              title={regenHint}
              aria-expanded={confirmRegen}
              onClick={() => setConfirmRegen((v) => !v)}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 transition-transform duration-500 motion-reduce:transition-none ${
                  regenerating ? 'rotate-[360deg]' : ''
                }`}
                aria-hidden="true"
              />
              {t('citizen.qrRegenerate', 'Regenerate')}
            </Button>

            {confirmRegen && (
              <div
                role="dialog"
                aria-label={t('citizen.qrRegenConfirmTitle', 'Confirm verification code reset')}
                className="mt-2 w-full rounded-[18px] border border-border bg-surface-muted p-3 text-xs text-ink shadow-card dark:border-white/[0.1]"
              >
                <p className="font-medium text-ink">{regenHint}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={handleConfirmRegenerate}
                  >
                    {t('common.confirm', 'Confirm')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmRegen(false)}
                  >
                    {t('common.cancel', 'Cancel')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {lightboxOpen && (
        <Suspense fallback={null}>
          <QrLightbox
            open={lightboxOpen}
            onOpenChange={setLightboxOpen}
            ticketNo={ticketNo}
            verificationUrl={verificationUrl}
          />
        </Suspense>
      )}
    </section>
  );
};
