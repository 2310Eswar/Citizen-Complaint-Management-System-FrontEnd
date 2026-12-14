import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { computeBoundaryCenter } from '@/utils/wardGeoJson';
import {
  AppMap,
  AppMapAllWardsLayer,
  AppMapGeoJsonLayer,
  type GeoJsonFeatureCollection,
  type WardFeatureProperties,
} from './AppMap';

export interface WardBoundaryMapProps {
  boundary?: { type?: string; coordinates?: unknown } | null;
  wardName?: string;
  center?: { lat: number; lng: number } | null;
  backgroundWards?: GeoJsonFeatureCollection | null;
  activeWardId?: string | null;
  onSelectWard?: (wardId: string) => void;
}

const DEFAULT_CENTER = { lat: 13.07, lng: 80.26 };

export const WardBoundaryMap: React.FC<WardBoundaryMapProps> = ({
  boundary,
  wardName,
  center,
  backgroundWards,
  activeWardId,
  onSelectWard,
}) => {
  const { t } = useTranslation();
  const [hoveredWard, setHoveredWard] = useState<WardFeatureProperties | null>(null);

  const resolvedCenter = useMemo(
    () => center ?? computeBoundaryCenter(boundary) ?? DEFAULT_CENTER,
    [center, boundary]
  );

  if (!boundary?.coordinates && !backgroundWards?.features?.length) {
    return (
      <div className="flex h-56 items-center justify-center rounded-3xl border border-dashed border-border bg-surface-muted/40 p-4 text-center text-xs text-ink-muted">
        {t('map.noBoundaryLoaded', 'No GeoJSON boundary loaded for this ward.')}
      </div>
    );
  }

  return (
    <AppMap
      center={resolvedCenter}
      zoom={13}
      interactive={Boolean(backgroundWards?.features?.length)}
      heightClassName="h-56"
      ariaLabel={
        wardName
          ? t('map.wardBoundaryLabel', {
              name: wardName,
              defaultValue: 'Ward boundary: {{name}}',
            })
          : undefined
      }
      overlayBottomLeft={
        hoveredWard ? (
          <div className="rounded-full border border-border bg-[var(--shell)]/90 px-2.5 py-0.5 text-[11px] font-medium text-ink shadow-card backdrop-blur-md">
            Ward {hoveredWard.wardNumber} — {hoveredWard.name}
          </div>
        ) : undefined
      }
    >
      {backgroundWards?.features?.length ? (
        <AppMapAllWardsLayer
          featureCollection={backgroundWards}
          activeWardId={activeWardId}
          onHoverWard={setHoveredWard}
          onSelectWard={(w) => {
            if (w.id && onSelectWard) onSelectWard(w.id);
          }}
        />
      ) : null}
      {Boolean(boundary?.coordinates) && boundary && (
        <AppMapGeoJsonLayer geometry={boundary} label={wardName} />
      )}
    </AppMap>
  );
};

export default WardBoundaryMap;
