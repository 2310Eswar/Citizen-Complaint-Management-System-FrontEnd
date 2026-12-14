import React, { useEffect, useState } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import { Check, Copy, Crosshair, Loader2, Maximize2, Minimize2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  AppMap,
  AppMapCircle,
  AppMapGeoJsonLayer,
  AppMapPin,
  type AppMapFallbackContext,
} from './AppMap';

export interface ReportLocationMapProps {
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
  zoom?: number;
  interactive?: boolean;
  /** Show glass zoom, recenter, and fullscreen controls even in read-only mode */
  showControls?: boolean;
  onChange?: (lat: number, lng: number) => void;
  heightClassName?: string;
  wardBoundary?: { type?: string; coordinates?: unknown } | null;
  wardName?: string;
  onLocate?: () => void;
  locating?: boolean;
  fallbackContext?: AppMapFallbackContext;
  ariaLabel?: string;
  showCoordinateChip?: boolean;
}

const RecenterButtonOverlay: React.FC<{
  latitude: number;
  longitude: number;
  zoom: number;
  className: string;
  label: string;
}> = ({ latitude, longitude, zoom, className, label }) => {
  const map = useMap();

  const handleRecenter = () => {
    if (!map) return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      map.setCenter({ lat: latitude, lng: longitude });
    } else {
      map.panTo({ lat: latitude, lng: longitude });
    }
    map.setZoom(zoom);
  };

  return (
    <button
      type="button"
      onClick={handleRecenter}
      aria-label={label}
      title={label}
      className={className}
    >
      <Crosshair className="h-4.5 w-4.5 text-[var(--accent-solid)]" aria-hidden="true" />
    </button>
  );
};

export const ReportLocationMap: React.FC<ReportLocationMapProps> = ({
  latitude,
  longitude,
  accuracyMeters,
  zoom = 15,
  interactive = true,
  showControls = false,
  onChange,
  heightClassName = 'h-[280px] sm:h-80',
  wardBoundary,
  wardName,
  onLocate,
  locating = false,
  fallbackContext,
  ariaLabel,
  showCoordinateChip = false,
}) => {
  const { t } = useTranslation();
  const [fullscreen, setFullscreen] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [showHint, setShowHint] = useState(interactive || showControls);

  const controlsVisible = interactive || showControls;

  useEffect(() => {
    if (!showHint) return undefined;
    const timer = window.setTimeout(() => setShowHint(false), 4000);
    return () => window.clearTimeout(timer);
  }, [showHint]);

  const coordsText = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

  const handleCopyCoords = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(coordsText);
      setCopiedCoords(true);
      toast.success(t('common.copied', 'Copied'));
      window.setTimeout(() => setCopiedCoords(false), 1500);
    } catch {
      toast.info(coordsText);
    }
  };

  const handlePinChange = (lat: number, lng: number) => {
    setShowHint(false);
    onChange?.(lat, lng);
  };

  const glassControlClass =
    'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-surface/85 text-ink shadow-floating backdrop-blur-md transition-[transform,background-color,border-color] duration-150 hover:border-border-strong hover:bg-surface active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow disabled:opacity-60 dark:border-white/[0.12]';

  const overlayTopRight = controlsVisible ? (
    <div className="flex flex-col items-end gap-2">
      {interactive && onLocate ? (
        <button
          type="button"
          data-testid="map-locate-btn"
          onClick={() => {
            setShowHint(false);
            onLocate();
          }}
          disabled={locating}
          aria-label={t('report.centerOnGpsAria', 'Center map on current GPS location')}
          title={t('report.centerOnGpsAria', 'Center map on current GPS location')}
          className={glassControlClass}
        >
          {locating ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin text-[var(--accent-solid)]" aria-hidden="true" />
          ) : (
            <Crosshair className="h-4.5 w-4.5 text-[var(--accent-solid)]" aria-hidden="true" />
          )}
        </button>
      ) : (
        <RecenterButtonOverlay
          latitude={latitude}
          longitude={longitude}
          zoom={zoom}
          className={glassControlClass}
          label={t('map.recenterPin', 'Recenter on pin')}
        />
      )}

      <button
        type="button"
        onClick={() => setFullscreen((f) => !f)}
        aria-label={
          fullscreen
            ? t('map.exitFullscreen', 'Exit expanded map')
            : t('map.fullscreen', 'Expand map')
        }
        title={
          fullscreen
            ? t('map.exitFullscreen', 'Exit expanded map')
            : t('map.fullscreen', 'Expand map')
        }
        className={glassControlClass}
      >
        {fullscreen ? (
          <Minimize2 className="h-4 w-4 text-ink" aria-hidden="true" />
        ) : (
          <Maximize2 className="h-4 w-4 text-ink" aria-hidden="true" />
        )}
      </button>
    </div>
  ) : undefined;

  const overlayBottomLeft =
    showCoordinateChip || showHint ? (
      <div className="flex flex-col items-start gap-2 pb-4 sm:pb-5">
        {showHint && (
          <div
            aria-live="polite"
            className="rounded-full border border-border bg-surface/90 px-3 py-1 text-[11px] font-medium text-ink shadow-floating backdrop-blur-md transition-opacity duration-300 dark:border-white/[0.1]"
          >
            {interactive
              ? t('report.mapAdjustHint', 'Drag the pin or tap the map to adjust')
              : t('map.zoomHint', 'Pinch or scroll to zoom')}
          </div>
        )}
        {showCoordinateChip && (
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3 py-1.5 text-xs text-ink shadow-floating backdrop-blur-md dark:border-white/[0.1]">
            <span className="font-ticket">{coordsText}</span>
            <button
              type="button"
              onClick={(e) => void handleCopyCoords(e)}
              aria-label={t('report.copyCoordinatesAria', 'Copy coordinates')}
              title={t('common.copy', 'Copy')}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              {copiedCoords ? (
                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>
    ) : undefined;

  const activeHeight = fullscreen ? 'h-[440px] sm:h-[520px]' : heightClassName;

  return (
    <AppMap
      center={{ lat: latitude, lng: longitude }}
      zoom={zoom}
      interactive={interactive}
      showZoomControls={controlsVisible}
      heightClassName={activeHeight}
      ariaLabel={ariaLabel ?? t('map.ariaLabel', 'Interactive municipal complaint map')}
      onClick={interactive && onChange ? handlePinChange : undefined}
      overlayTopRight={overlayTopRight}
      overlayBottomLeft={overlayBottomLeft}
      fallbackContext={fallbackContext}
    >
      {Boolean(wardBoundary?.coordinates) && wardBoundary && (
        <AppMapGeoJsonLayer geometry={wardBoundary} label={wardName} />
      )}
      <AppMapCircle
        center={{ lat: latitude, lng: longitude }}
        radiusMeters={accuracyMeters && accuracyMeters > 0 ? accuracyMeters : 0}
      />
      <AppMapPin
        position={{ lat: latitude, lng: longitude }}
        draggable={interactive}
        onDragEnd={interactive && onChange ? handlePinChange : undefined}
      />
    </AppMap>
  );
};

export default ReportLocationMap;
