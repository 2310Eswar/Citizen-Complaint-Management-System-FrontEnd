import React, { useEffect, useState } from 'react';
import { ImageOff, Maximize2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { typedApi } from '@/api/typedApi';
import { Skeleton } from './Skeleton';
import { Dialog } from './Dialog';

export interface AuthBlobImageProps {
  complaintId: string;
  attachmentId: string;
  alt: string;
  className?: string;
  allowEnlarge?: boolean;
  onOpenLightbox?: () => void;
}

export const AuthBlobImage: React.FC<AuthBlobImageProps> = ({
  complaintId,
  attachmentId,
  alt,
  className = 'h-24 w-24 rounded-md object-cover',
  allowEnlarge = true,
  onOpenLightbox,
}) => {
  const { t } = useTranslation();
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [fullUrl, setFullUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [imgVisible, setImgVisible] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setFailed(false);

    typedApi
      .fetchAttachmentBlob(complaintId, attachmentId, true)
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setThumbUrl(createdUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [complaintId, attachmentId]);

  useEffect(() => {
    if (!open || fullUrl) return undefined;
    let active = true;
    let createdFull: string | null = null;
    typedApi
      .fetchAttachmentBlob(complaintId, attachmentId, false)
      .then((blob) => {
        if (!active) return;
        createdFull = URL.createObjectURL(blob);
        setFullUrl(createdFull);
      })
      .catch(() => {
        // Fallback to thumbnail in dialog
      });

    return () => {
      active = false;
      if (createdFull) {
        URL.revokeObjectURL(createdFull);
      }
    };
  }, [open, fullUrl, complaintId, attachmentId]);

  useEffect(() => {
    return () => {
      if (fullUrl) URL.revokeObjectURL(fullUrl);
    };
  }, [fullUrl]);

  if (loading) {
    return <Skeleton className={className} />;
  }

  if (failed || !thumbUrl) {
    return (
      <div
        className={`flex items-center justify-center border border-border bg-surface-muted text-ink-muted ${className}`}
        aria-label={t('attachments.loadFailed', 'Photo unavailable')}
      >
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <>
      <div className="group relative inline-block overflow-hidden rounded-2xl">
        <img
          src={thumbUrl}
          alt={alt}
          loading="lazy"
          onLoad={() => setImgVisible(true)}
          className={`border border-border transition-[opacity,transform,filter] duration-300 ${
            imgVisible ? 'opacity-100 blur-0' : 'opacity-0 blur-sm'
          } ${className}`}
        />
        {(allowEnlarge || onOpenLightbox) && (
          <button
            type="button"
            onClick={() => {
              if (onOpenLightbox) {
                onOpenLightbox();
              } else {
                setOpen(true);
              }
            }}
            aria-label={t('attachments.enlarge', 'View full-size photo')}
            className="absolute bottom-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#131a2e]/80 text-white opacity-90 backdrop-blur-sm transition hover:opacity-100 focus-visible:opacity-100"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {allowEnlarge && !onOpenLightbox && (
        <Dialog open={open} onOpenChange={setOpen} title={alt}>
          <div className="flex max-h-[70vh] items-center justify-center overflow-auto">
            <img
              src={fullUrl || thumbUrl}
              alt={alt}
              className="max-h-[65vh] max-w-full rounded-md object-contain"
            />
          </div>
        </Dialog>
      )}
    </>
  );
};
