import React from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { encodeQrMatrix } from '@/utils/qrCodeSvg';

export interface QrLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketNo: string;
  verificationUrl: string;
}

export const QrLightbox: React.FC<QrLightboxProps> = ({
  open,
  onOpenChange,
  ticketNo,
  verificationUrl,
}) => {
  const { t } = useTranslation();
  const matrix = React.useMemo(() => encodeQrMatrix(verificationUrl), [verificationUrl]);
  const quiet = 4;
  const total = matrix.size + quiet * 2;

  const pathData = React.useMemo(() => {
    const parts: string[] = [];
    for (let r = 0; r < matrix.size; r += 1) {
      let runStart = -1;
      for (let c = 0; c <= matrix.size; c += 1) {
        const dark = c < matrix.size && matrix.modules[r * matrix.size + c] === 1;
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
  }, [matrix]);

  const handleDownloadPng = () => {
    try {
      const scale = 12;
      const canvasSize = total * scale;
      const canvas = document.createElement('canvas');
      canvas.width = canvasSize;
      canvas.height = canvasSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasSize, canvasSize);
      ctx.fillStyle = '#131a2e';
      for (let r = 0; r < matrix.size; r += 1) {
        for (let c = 0; c < matrix.size; c += 1) {
          if (matrix.modules[r * matrix.size + c] === 1) {
            ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
          }
        }
      }

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${ticketNo.replace(/[^a-zA-Z0-9_-]/g, '_')}-qr.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success(t('citizen.qrPngDownloaded', 'QR code PNG downloaded.'));
    } catch {
      toast.error(t('errors.generic', 'Unable to export PNG right now.'));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('citizen.qrLightboxTitle', 'Ticket verification code')}
      description={verificationUrl}
      contentClassName="[--dialog-max-w:384px]"
    >
      <div className="flex flex-col items-center gap-4 py-2">
        <div className="rounded-[18px] border border-border bg-white p-4 shadow-card">
          <svg
            width="240"
            height="240"
            viewBox={`0 0 ${total} ${total}`}
            role="img"
            aria-label={`QR code for ticket ${ticketNo}`}
            shapeRendering="crispEdges"
          >
            <rect width={total} height={total} fill="#ffffff" />
            <path d={pathData} fill="#131a2e" />
          </svg>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--surface-2)] px-3 py-1 font-ticket text-xs font-semibold text-ink">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-solid)]" aria-hidden="true" />
          <span>{ticketNo}</span>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
          onClick={handleDownloadPng}
        >
          {t('citizen.downloadQrPng', 'Download QR as PNG')}
        </Button>
      </div>
    </Dialog>
  );
};
export default QrLightbox;
