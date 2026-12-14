import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { typedApi, type Schemas } from '@/api/typedApi';
import { AuthBlobImage } from '@/components/ui/AuthBlobImage';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';

export interface ComplaintPhotoGalleryProps {
  complaintId: string;
  attachments: ReadonlyArray<Schemas['AttachmentMetadataDto']>;
}

export const ComplaintPhotoGallery: React.FC<ComplaintPhotoGalleryProps> = ({
  complaintId,
  attachments,
}) => {
  const { t } = useTranslation();
  const validAttachments = attachments.filter(
    (a): a is Schemas['AttachmentMetadataDto'] & { id: string } => Boolean(a.id)
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);
  const [failedFull, setFailedFull] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const currentAttachment =
    lightboxIdx !== null && validAttachments[lightboxIdx]
      ? validAttachments[lightboxIdx]
      : null;

  const goPrev = useCallback(() => {
    setLightboxIdx((idx) => {
      if (idx === null || validAttachments.length === 0) return idx;
      return (idx - 1 + validAttachments.length) % validAttachments.length;
    });
  }, [validAttachments.length]);

  const goNext = useCallback(() => {
    setLightboxIdx((idx) => {
      if (idx === null || validAttachments.length === 0) return idx;
      return (idx + 1) % validAttachments.length;
    });
  }, [validAttachments.length]);

  useEffect(() => {
    if (!currentAttachment?.id) {
      setFullUrl(null);
      return undefined;
    }
    let active = true;
    let objectUrl: string | null = null;
    setLoadingFull(true);
    setFailedFull(false);

    typedApi
      .fetchAttachmentBlob(complaintId, currentAttachment.id, false)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setFullUrl(objectUrl);
      })
      .catch(() => {
        if (!active) return;
        setFailedFull(true);
      })
      .finally(() => {
        if (active) setLoadingFull(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [complaintId, currentAttachment?.id]);

  // ArrowLeft / ArrowRight navigation while lightbox is open (Escape handled by Radix Dialog)
  useEffect(() => {
    if (lightboxIdx === null || validAttachments.length <= 1) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, validAttachments.length, goPrev, goNext]);

  if (validAttachments.length === 0) {
    return (
      <p className="text-xs italic text-ink-muted/80">
        {t('detail.noPhotosAttached', 'No photos attached')}
      </p>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {validAttachments.map((att, idx) => (
          <div key={att.id} className="space-y-1.5">
            <AuthBlobImage
              complaintId={complaintId}
              attachmentId={att.id}
              alt={`${att.attachmentType ?? 'Photo'} attachment ${idx + 1}`}
              className="h-28 w-full rounded-[18px] object-cover transition-transform duration-200 group-hover:scale-105"
              onOpenLightbox={() => setLightboxIdx(idx)}
            />
            <div className="font-ticket text-[11px] font-medium text-ink-muted">
              {att.attachmentType ?? 'PHOTO'}
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={lightboxIdx !== null}
        onOpenChange={(open) => {
          if (!open) setLightboxIdx(null);
        }}
        title={
          currentAttachment
            ? `${currentAttachment.attachmentType ?? 'Photo'} (${(lightboxIdx ?? 0) + 1} / ${validAttachments.length})`
            : ''
        }
        contentClassName="[--dialog-max-w:768px]"
      >
        <div
          className="relative flex min-h-[260px] max-h-[70vh] items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface-muted/50 p-2 dark:border-white/[0.08]"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null || validAttachments.length <= 1) return;
            const deltaX = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(deltaX) > 40) {
              if (deltaX < 0) goNext();
              else goPrev();
            }
          }}
        >
          {loadingFull ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : failedFull || !fullUrl ? (
            <div className="flex flex-col items-center gap-2 py-10 text-ink-muted">
              <ImageOff className="h-7 w-7" aria-hidden="true" />
              <span className="text-xs">
                {t('attachments.loadFailed', 'Photo unavailable')}
              </span>
            </div>
          ) : (
            <img
              src={fullUrl}
              alt={`${currentAttachment?.attachmentType ?? 'Photo'} full preview`}
              className="max-h-[66vh] w-auto rounded-xl object-contain transition-opacity duration-200"
            />
          )}

          {validAttachments.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label={t('attachments.prevPhoto', 'Previous photo')}
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/85 text-ink shadow-floating backdrop-blur-md transition hover:bg-surface active:scale-95 dark:border-white/[0.1]"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label={t('attachments.nextPhoto', 'Next photo')}
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface/85 text-ink shadow-floating backdrop-blur-md transition hover:bg-surface active:scale-95 dark:border-white/[0.1]"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </Dialog>
    </>
  );
};
