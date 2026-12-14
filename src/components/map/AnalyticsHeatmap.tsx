import React, { useEffect, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchWardBordersFeatureCollection } from '@/utils/wardBordersCache';
import {
  AppMap,
  AppMapAllWardsLayer,
  AppMapClusters,
  AppMapHeat,
  type GeoJsonFeatureCollection,
  type HotspotPoint,
  type WardFeatureProperties,
} from './AppMap';

export interface AnalyticsHeatmapProps {
  points: HotspotPoint[];
  heightClassName?: string;
}

const DEFAULT_CENTER = { lat: 13.07, lng: 80.26 };

export const AnalyticsHeatmap: React.FC<AnalyticsHeatmapProps> = ({
  points,
  heightClassName = 'h-72 sm:h-80',
}) => {
  const { t } = useTranslation();
  const [showWardBorders, setShowWardBorders] = useState(true);
  const [wardBorders, setWardBorders] = useState<GeoJsonFeatureCollection | null>(null);
  const [hoveredWard, setHoveredWard] = useState<WardFeatureProperties | null>(null);

  useEffect(() => {
    if (!showWardBorders || wardBorders) return undefined;
    const controller = new AbortController();
    void fetchWardBordersFeatureCollection({}, controller.signal).then((fc) => {
      if (fc) setWardBorders(fc);
    });
    return () => controller.abort();
  }, [showWardBorders, wardBorders]);

  const mapCenter = useMemo(() => {
    if (points.length === 0) return DEFAULT_CENTER;
    const sum = points.reduce(
      (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
      { lat: 0, lng: 0 }
    );
    return {
      lat: Number((sum.lat / points.length).toFixed(6)),
      lng: Number((sum.lng / points.length).toFixed(6)),
    };
  }, [points]);

  if (points.length === 0) {
    return (
      <div
        data-testid="analytics-heatmap-empty"
        className={`flex items-center justify-center rounded-3xl border border-dashed border-border bg-surface-muted/40 p-4 text-center text-xs text-ink-muted ${heightClassName}`}
      >
        {t('map.noHotspots', 'No hotspot coordinates available for the current filters.')}
      </div>
    );
  }

  return (
    <AppMap
      center={mapCenter}
      zoom={12}
      interactive
      heightClassName={heightClassName}
      ariaLabel={t('analytics.hotspotMap', 'Hotspot heatmap & repeat locations')}
      overlayTopRight={
        <button
          type="button"
          onClick={() => {
            setShowWardBorders((v) => !v);
            setHoveredWard(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-card backdrop-blur-md transition-colors ${
            showWardBorders
              ? 'border-brand/50 bg-[var(--shell)]/90 text-brand'
              : 'border-border bg-[var(--shell)]/85 text-ink-muted hover:text-ink'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {t('map.wardBorders', 'Ward borders')}
            {wardBorders?.features?.length ? ` (${wardBorders.features.length})` : ''}
          </span>
        </button>
      }
      overlayBottomLeft={
        hoveredWard ? (
          <div className="rounded-full border border-border bg-[var(--shell)]/90 px-3 py-1 text-xs font-medium text-ink shadow-card backdrop-blur-md">
            Ward {hoveredWard.wardNumber} — {hoveredWard.name}
            {hoveredWard.ulbName ? ` · ${hoveredWard.ulbName}` : ''}
            {hoveredWard.areaSqKm != null ? ` (${Number(hoveredWard.areaSqKm).toFixed(2)} sq km)` : ''}
          </div>
        ) : undefined
      }
    >
      {showWardBorders && wardBorders && (
        <AppMapAllWardsLayer
          featureCollection={wardBorders}
          onHoverWard={setHoveredWard}
        />
      )}
      <AppMapHeat points={points} />
      <AppMapClusters
        points={points}
        reportsSuffix={t('map.hotspotReportsSuffix', 'reports')}
      />
    </AppMap>
  );
};

export default AnalyticsHeatmap;
