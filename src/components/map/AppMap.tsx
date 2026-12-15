import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Circle,
  ColorScheme,
  Map as GoogleMapCanvas,
  Marker,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MarkerClusterer, SuperClusterAlgorithm } from '@googlemaps/markerclusterer';
import { AlertTriangle, Crosshair, Globe, Map as MapIcon, MapPin, Minus, Plus, RefreshCw, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/ui/Button';
import { buildHeatmapCircles, type HotspotPoint } from './heatmapUtils';
import {
  DARK_GREEN_MAP_STYLE,
  LIGHT_STONE_MAP_STYLE,
  getForcedMapFailure,
  getGoogleMapsConfig,
  isAuthFailureActive,
  isMockMapsMode,
  subscribeGmAuthFailure,
  type MapFailureReason,
} from './mapConfig';

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type { HotspotPoint };

interface AppMapInternalContextValue {
  mockMode: boolean;
  hasMapId: boolean;
}

const AppMapInternalContext = createContext<AppMapInternalContextValue>({
  mockMode: false,
  hasMapId: false,
});

function toRoundedLatLng(lat: number, lng: number): LatLngLiteral {
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

function approxMetersBetween(a: LatLngLiteral, b: LatLngLiteral): number {
  const latDiff = (a.lat - b.lat) * 111_320;
  const lngDiff = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(latDiff, lngDiff);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const MapCameraSync: React.FC<{ center: LatLngLiteral; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  const prevCenterRef = useRef<LatLngLiteral | null>(null);
  const prevZoomRef = useRef<number | null>(null);

  useEffect(() => {
    if (!map) return;

    const prev = prevCenterRef.current;
    if (!prev || approxMetersBetween(prev, center) > 2) {
      if (prefersReducedMotion()) {
        map.setCenter(center);
      } else {
        map.panTo(center);
      }
      prevCenterRef.current = center;
    }

    if (prevZoomRef.current === null) {
      prevZoomRef.current = zoom;
    } else if (prevZoomRef.current !== zoom) {
      map.setZoom(zoom);
      prevZoomRef.current = zoom;
    }
  }, [map, center, zoom]);

  return null;
};

export type AppMapType = 'roadmap' | 'hybrid';

const MapTypeSync: React.FC<{ mapType: AppMapType }> = ({ mapType }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const typedMap = map as unknown as { setMapTypeId?: (id: string) => void };
    if (typeof typedMap.setMapTypeId === 'function') {
      typedMap.setMapTypeId(mapType);
    }
  }, [map, mapType]);

  return null;
};

const MapTypeTogglePill: React.FC<{
  mapType: AppMapType;
  onChange: (next: AppMapType) => void;
}> = ({ mapType, onChange }) => {
  const { t } = useTranslation();

  return (
    <div
      role="group"
      aria-label={t('map.mapTypeGroup', 'Map view mode')}
      className="pointer-events-auto absolute left-3 top-3 z-20 inline-flex items-center rounded-full border border-border bg-surface/90 p-0.5 shadow-floating backdrop-blur-md dark:border-white/[0.1]"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-pressed={mapType === 'roadmap'}
        onClick={() => onChange('roadmap')}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
          mapType === 'roadmap'
            ? 'bg-[var(--accent-solid)] text-white shadow-xs'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t('map.roadmapView', 'Map')}</span>
      </button>
      <button
        type="button"
        aria-pressed={mapType === 'hybrid'}
        onClick={() => onChange('hybrid')}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
          mapType === 'hybrid'
            ? 'bg-[var(--accent-solid)] text-white shadow-xs'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t('map.satelliteView', 'Satellite')}</span>
      </button>
    </div>
  );
};

const ApiFailureObserver: React.FC<{ onFailure: (reason: MapFailureReason) => void }> = ({
  onFailure,
}) => {
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      onFailure('AUTH_FAILURE');
    } else if (status === APILoadingStatus.FAILED) {
      onFailure('LOAD_ERROR');
    }
  }, [status, onFailure]);

  return null;
};

export interface AppMapFallbackContext {
  addressInput?: React.ReactNode;
  nearbyList?: React.ReactNode;
  onCentreServiceArea?: () => void;
  manualNote?: string;
}

export interface AppMapProps {
  center: LatLngLiteral;
  zoom?: number;
  interactive?: boolean;
  showZoomControls?: boolean;
  showMapTypeControl?: boolean;
  defaultMapType?: AppMapType;
  heightClassName?: string;
  className?: string;
  ariaLabel?: string;
  onClick?: (lat: number, lng: number) => void;
  overlayTopRight?: React.ReactNode;
  overlayBottomLeft?: React.ReactNode;
  overlayBottomRight?: React.ReactNode;
  fallbackContext?: AppMapFallbackContext;
  forceFailure?: MapFailureReason | null;
  children?: React.ReactNode;
}

const MapFallbackPanel: React.FC<{
  reason: MapFailureReason;
  heightClassName: string;
  className?: string;
  fallbackContext?: AppMapFallbackContext;
  onRetry?: () => void;
}> = ({ reason, heightClassName, className = '', fallbackContext, onRetry }) => {
  const { t } = useTranslation();

  let title = t('map.loadErrorTitle', 'Map temporarily unavailable');
  let body = t(
    'map.loadErrorBody',
    'You can still enter the street address manually and submit or review your complaint.'
  );
  let Icon = AlertTriangle;

  if (reason === 'MISSING_KEY') {
    title = t('map.missingKeyTitle', 'Google Maps setup required');
    body = t(
      'map.missingKeyBody',
      'Set VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAPS_MAP_ID in frontend/.env.local to display interactive Google Maps. Manual address entry continues to work.'
    );
  } else if (reason === 'AUTH_FAILURE') {
    title = t('map.authFailedTitle', 'Google Maps authorization or billing error');
    body = t(
      'map.authFailedBody',
      'Check referrer restrictions, enabled Maps JavaScript API, and billing settings for this project. Manual address entry continues to work.'
    );
  } else if (reason === 'OFFLINE') {
    title = t('map.offlineTitle', 'You appear to be offline');
    body = t(
      'map.offlineBody',
      'Map tiles require an active connection. Enter a landmark or address manually to proceed.'
    );
    Icon = WifiOff;
  }

  return (
    <div
      data-testid="map-fallback-panel"
      role="region"
      aria-label={title}
      className={`flex min-h-[14rem] flex-col justify-between gap-3 rounded-[20px] border border-border bg-surface-muted/70 p-4 text-ink shadow-card dark:border-white/[0.08] ${heightClassName} ${className}`}
    >
      <div className="space-y-2">
        <div className="flex items-start gap-2.5">
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-signal" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            <p className="text-xs text-ink-muted">{body}</p>
            {fallbackContext?.manualNote && (
              <p className="text-xs font-medium text-amber-text">{fallbackContext.manualNote}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {fallbackContext?.onCentreServiceArea && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              leftIcon={<Crosshair className="h-4 w-4" aria-hidden="true" />}
              onClick={fallbackContext.onCentreServiceArea}
            >
              {t('report.resetPin', 'Centre the map on the service area')}
            </Button>
          )}
          {onRetry && (reason === 'LOAD_ERROR' || reason === 'OFFLINE') && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={onRetry}
            >
              {t('map.retryLoad', 'Retry map')}
            </Button>
          )}
        </div>
      </div>

      {fallbackContext?.addressInput}
      {fallbackContext?.nearbyList}
    </div>
  );
};

export const AppMap: React.FC<AppMapProps> = ({
  center,
  zoom = 15,
  interactive = true,
  showZoomControls = false,
  showMapTypeControl = true,
  defaultMapType = 'roadmap',
  heightClassName = 'h-72 sm:h-80',
  className = '',
  ariaLabel,
  onClick,
  overlayTopRight,
  overlayBottomLeft,
  overlayBottomRight,
  fallbackContext,
  forceFailure = null,
  children,
}) => {
  const { t, i18n } = useTranslation();
  const { resolvedTheme } = useTheme();
  const cfg = useMemo(() => getGoogleMapsConfig(), []);
  const mockMode = isMockMapsMode();

  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [authFailed, setAuthFailed] = useState(() => isAuthFailureActive());
  const [loadFailure, setLoadFailure] = useState<MapFailureReason | null>(null);
  const [providerAttempt, setProviderAttempt] = useState(0);
  const [tilesReady, setTilesReady] = useState(false);
  const [mockZoom, setMockZoom] = useState(zoom);
  const [mapType, setMapType] = useState<AppMapType>(defaultMapType);

  // Freeze initial camera props so parent state changes never re-create the Map instance
  const initialCenterRef = useRef<LatLngLiteral>(center);
  const initialZoomRef = useRef<number>(zoom);
  const initialLanguageRef = useRef<string>(i18n.language?.startsWith('ta') ? 'ta' : 'en');

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsubAuth = subscribeGmAuthFailure(() => setAuthFailed(true));
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubAuth();
    };
  }, []);

  const forced = forceFailure ?? getForcedMapFailure();
  const activeFailure: MapFailureReason | null = forced
    ? forced
    : mockMode
      ? null
      : !cfg.hasApiKey
        ? 'MISSING_KEY'
        : authFailed
          ? 'AUTH_FAILURE'
          : !online
            ? 'OFFLINE'
            : loadFailure;

  if (activeFailure) {
    return (
      <MapFallbackPanel
        reason={activeFailure}
        heightClassName={heightClassName}
        className={className}
        fallbackContext={fallbackContext}
        onRetry={() => {
          setLoadFailure(null);
          setProviderAttempt((n) => n + 1);
        }}
      />
    );
  }

  const label = ariaLabel ?? t('map.ariaLabel', 'Interactive municipal complaint map');

  if (mockMode) {
    return (
      <AppMapInternalContext.Provider value={{ mockMode: true, hasMapId: cfg.hasMapId }}>
        <div
          data-testid="app-map-canvas"
          data-map-type={mapType}
          role="application"
          aria-label={label}
          className={`relative overflow-hidden rounded-[20px] border border-border shadow-card transition-[height,background-color] duration-300 ease-out dark:border-white/[0.08] ${
            mapType === 'hybrid' ? 'bg-slate-900 text-white' : 'bg-surface-muted'
          } ${heightClassName} ${className}`}
          onClick={(e) => {
            if (!interactive || !onClick) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const dx = (e.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width, 1);
            const dy = ((rect.top + rect.height / 2) - e.clientY) / Math.max(rect.height, 1);
            const next = toRoundedLatLng(center.lat + dy * 0.01, center.lng + dx * 0.01);
            onClick(next.lat, next.lng);
          }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,77,28,0.08),transparent_70%)]" />
          {showMapTypeControl && <MapTypeTogglePill mapType={mapType} onChange={setMapType} />}
          {children}
          {overlayTopRight && (
            <div
              className="pointer-events-auto absolute right-3 top-3 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {overlayTopRight}
            </div>
          )}
          {overlayBottomLeft && (
            <div
              className="pointer-events-auto absolute bottom-3 left-3 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {overlayBottomLeft}
            </div>
          )}
          {(overlayBottomRight || (interactive && showZoomControls)) && (
            <div
              className="pointer-events-auto absolute bottom-7 right-3 z-10 flex flex-col items-end gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {overlayBottomRight}
              {interactive && showZoomControls && (
                <div className="flex flex-col overflow-hidden rounded-full border border-border bg-surface/85 shadow-floating backdrop-blur-md dark:border-white/[0.08]">
                  <button
                    type="button"
                    aria-label={t('map.zoomIn', 'Zoom in')}
                    title={t('map.zoomIn', 'Zoom in')}
                    onClick={() => setMockZoom((z) => Math.min(20, z + 1))}
                    className="flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-surface-muted active:scale-95"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="mx-2 h-px bg-border dark:bg-white/[0.08]" aria-hidden="true" />
                  <button
                    type="button"
                    aria-label={t('map.zoomOut', 'Zoom out')}
                    title={t('map.zoomOut', 'Zoom out')}
                    onClick={() => setMockZoom((z) => Math.max(4, z - 1))}
                    className="flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-surface-muted active:scale-95"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
          <span className="sr-only" data-zoom={mockZoom} />
        </div>
      </AppMapInternalContext.Provider>
    );
  }

  return (
    <AppMapInternalContext.Provider value={{ mockMode: false, hasMapId: cfg.hasMapId }}>
      <div
        data-testid="app-map-canvas"
        data-map-type={mapType}
        role="region"
        aria-label={label}
        className={`relative overflow-hidden rounded-[20px] border border-border bg-surface-muted shadow-card transition-[height] duration-300 ease-out dark:border-white/[0.08] ${heightClassName} ${className}`}
      >
        <APIProvider
          key={providerAttempt}
          apiKey={cfg.apiKey}
          libraries={['maps', 'marker']}
          language={initialLanguageRef.current}
          region="IN"
          authReferrerPolicy="origin"
          onError={() => setLoadFailure('LOAD_ERROR')}
        >
          <ApiFailureObserver onFailure={setLoadFailure} />
          <GoogleMapCanvas
            defaultCenter={initialCenterRef.current}
            defaultZoom={initialZoomRef.current}
            mapTypeId={mapType}
            mapId={cfg.hasMapId ? cfg.mapId : undefined}
            colorScheme={resolvedTheme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
            styles={
              mapType === 'roadmap' && !cfg.hasMapId
                ? resolvedTheme === 'dark'
                  ? DARK_GREEN_MAP_STYLE
                  : LIGHT_STONE_MAP_STYLE
                : undefined
            }
            gestureHandling={interactive ? 'greedy' : 'cooperative'}
            disableDefaultUI
            zoomControl={false}
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            className="h-full w-full"
            onTilesLoaded={() => setTilesReady(true)}
            onClick={(ev) => {
              if (!interactive || !onClick || !ev.detail.latLng) return;
              const next = toRoundedLatLng(ev.detail.latLng.lat, ev.detail.latLng.lng);
              onClick(next.lat, next.lng);
            }}
          >
            <MapCameraSync center={center} zoom={zoom} />
            <MapTypeSync mapType={mapType} />
            {showZoomControls && <AppMapZoomOverlay extraRight={overlayBottomRight} />}
            {children}
          </GoogleMapCanvas>
        </APIProvider>

        {showMapTypeControl && <MapTypeTogglePill mapType={mapType} onChange={setMapType} />}

        {/* Tile loading shimmer with map icon until Google tiles finish loading */}
        <div
          aria-hidden="true"
          className={`civic-skeleton pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 transition-opacity duration-300 ${
            tilesReady ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <MapPin className="h-6 w-6 text-brand" />
          <span className="text-xs font-medium text-ink-muted">
            {t('map.loadingTiles', 'Loading map…')}
          </span>
        </div>

        {overlayTopRight && (
          <div className="pointer-events-auto absolute right-3 top-3 z-20">{overlayTopRight}</div>
        )}
        {overlayBottomLeft && (
          <div className="pointer-events-auto absolute bottom-3 left-3 z-20">{overlayBottomLeft}</div>
        )}
      </div>
    </AppMapInternalContext.Provider>
  );
};

const AppMapZoomOverlay: React.FC<{ extraRight?: React.ReactNode }> = ({ extraRight }) => {
  const map = useMap();
  const { t } = useTranslation();

  const adjustZoom = (delta: number) => {
    if (!map) return;
    const current = typeof map.getZoom === 'function' ? map.getZoom() ?? 15 : 15;
    map.setZoom(Math.max(4, Math.min(20, current + delta)));
  };

  return (
    <div className="pointer-events-auto absolute bottom-7 right-3 z-20 flex flex-col items-end gap-2">
      {extraRight}
      <div className="flex flex-col overflow-hidden rounded-full border border-border bg-surface/85 shadow-floating backdrop-blur-md dark:border-white/[0.08]">
        <button
          type="button"
          aria-label={t('map.zoomIn', 'Zoom in')}
          title={t('map.zoomIn', 'Zoom in')}
          onClick={() => adjustZoom(1)}
          className="flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-surface-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="mx-2 h-px bg-border dark:bg-white/[0.08]" aria-hidden="true" />
        <button
          type="button"
          aria-label={t('map.zoomOut', 'Zoom out')}
          title={t('map.zoomOut', 'Zoom out')}
          onClick={() => adjustZoom(-1)}
          className="flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-surface-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export interface AppMapPinProps {
  position: LatLngLiteral;
  draggable?: boolean;
  title?: string;
  onDragEnd?: (lat: number, lng: number) => void;
  onClick?: () => void;
}

export const AppMapPin: React.FC<AppMapPinProps> = ({
  position,
  draggable = false,
  title,
  onDragEnd,
  onClick,
}) => {
  const { t } = useTranslation();
  const { mockMode, hasMapId } = useContext(AppMapInternalContext);
  const [dragging, setDragging] = useState(false);

  // Drop-in bounce key re-triggers the spring drop animation whenever pin coordinates settle
  const dropKey = `${position.lat.toFixed(5)}-${position.lng.toFixed(5)}`;

  if (mockMode) {
    return (
      <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
        <span
          aria-hidden="true"
          className="civic-pin-ring pointer-events-none absolute -bottom-1.5 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-brand/45 motion-reduce:hidden"
        />
        <button
          key={dropKey}
          type="button"
          data-testid="app-map-pin"
          aria-label={title ?? t('map.pinAriaLabel', 'Complaint location pin')}
          data-lat={position.lat}
          data-lng={position.lng}
          data-draggable={String(draggable)}
          onClick={(e) => {
            e.stopPropagation();
            onClick?.();
          }}
          onKeyDown={(e) => {
            if (!draggable || !onDragEnd) return;
            const step = 0.0005;
            if (e.key === 'ArrowUp') onDragEnd(Number((position.lat + step).toFixed(6)), position.lng);
            if (e.key === 'ArrowDown') onDragEnd(Number((position.lat - step).toFixed(6)), position.lng);
            if (e.key === 'ArrowRight') onDragEnd(position.lat, Number((position.lng + step).toFixed(6)));
            if (e.key === 'ArrowLeft') onDragEnd(position.lat, Number((position.lng - step).toFixed(6)));
          }}
          className="civic-pin-drop relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#131a2e] bg-[#ff4d1c] text-white shadow-accent motion-reduce:animate-none"
        >
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (hasMapId) {
    return (
      <AdvancedMarker
        position={position}
        draggable={draggable}
        title={title}
        onClick={onClick}
        onDragStart={() => {
          if (draggable) setDragging(true);
        }}
        onDragEnd={(ev) => {
          setDragging(false);
          if (!draggable || !onDragEnd || !ev.latLng) return;
          onDragEnd(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
        }}
      >
        <div
          key={dropKey}
          className={`relative flex flex-col items-center transition-transform duration-150 ${
            dragging ? '-translate-y-1.5 scale-110' : 'civic-pin-drop motion-reduce:animate-none'
          }`}
        >
          <Pin background="#ff4d1c" glyphColor="#ffffff" borderColor="#131a2e" />
          <span
            aria-hidden="true"
            className={`mt-0.5 h-1.5 rounded-full bg-[#131a2e]/45 blur-[1px] transition-all duration-150 ${
              dragging ? 'w-5 opacity-40' : 'w-3 opacity-60'
            }`}
          />
          {!dragging && (
            <span
              aria-hidden="true"
              className="civic-pin-ring pointer-events-none absolute bottom-0 h-3 w-3 rounded-full bg-[#ff4d1c]/55 motion-reduce:hidden"
            />
          )}
        </div>
      </AdvancedMarker>
    );
  }

  // Custom orange-red teardrop SVG icon used when Google Cloud Map ID is not configured
  const orangeTeardropIcon =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 34 44">' +
        '<ellipse cx="17" cy="40.5" rx="7" ry="2.5" fill="rgba(19,26,46,0.35)"/>' +
        '<path d="M17 2C9.27 2 3 8.27 3 16c0 9.6 14 24 14 24s14-14.4 14-24C31 8.27 24.73 2 17 2z" fill="#ff4d1c" stroke="#131a2e" stroke-width="2"/>' +
        '<circle cx="17" cy="16" r="5" fill="#ffffff"/>' +
        '</svg>'
    );

  return (
    <Marker
      position={position}
      draggable={draggable}
      title={title}
      icon={{ url: orangeTeardropIcon }}
      onClick={onClick}
      onDragEnd={(ev) => {
        if (!draggable || !onDragEnd || !ev.latLng) return;
        onDragEnd(Number(ev.latLng.lat().toFixed(6)), Number(ev.latLng.lng().toFixed(6)));
      }}
    />
  );
};

export interface AppMapCircleProps {
  center: LatLngLiteral;
  radiusMeters: number;
  strokeColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  strokeWeight?: number;
}

export const AppMapCircle: React.FC<AppMapCircleProps> = ({
  center,
  radiusMeters,
  strokeColor = '#ff4d1c',
  fillColor = '#ff4d1c',
  fillOpacity = 0.14,
  strokeWeight = 1.5,
}) => {
  const { mockMode } = useContext(AppMapInternalContext);

  if (!radiusMeters || radiusMeters <= 0) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-circle"
        data-radius={radiusMeters}
        className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand/60 bg-brand/15"
      />
    );
  }

  return (
    <Circle
      center={center}
      radius={radiusMeters}
      strokeColor={strokeColor}
      fillColor={fillColor}
      fillOpacity={fillOpacity}
      strokeWeight={strokeWeight}
      clickable={false}
    />
  );
};

function collectGeoJsonPositions(
  node: unknown,
  out: LatLngLiteral[]
): void {
  if (!Array.isArray(node)) return;
  if (
    node.length >= 2 &&
    typeof node[0] === 'number' &&
    typeof node[1] === 'number'
  ) {
    out.push({ lng: node[0], lat: node[1] });
    return;
  }
  for (const child of node) {
    collectGeoJsonPositions(child, out);
  }
}

export interface AppMapGeoJsonLayerProps {
  geometry?: { type?: string; coordinates?: unknown };
  label?: string;
}

const LiveAppMapGeoJsonLayer: React.FC<{
  geometry: { type?: string; coordinates?: unknown };
  label?: string;
}> = ({ geometry, label }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !geometry?.coordinates) return undefined;

    const added: google.maps.Data.Feature[] = [];
    try {
      const featureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: label ? { name: label } : {},
            geometry,
          },
        ],
      };

      map.data.setStyle({
        fillColor: '#ff4d1c',
        strokeColor: '#d93a0b',
        strokeWeight: 2,
        fillOpacity: 0.16,
      });

      const features = map.data.addGeoJson(featureCollection);
      added.push(...features);

      const coords: LatLngLiteral[] = [];
      collectGeoJsonPositions(geometry.coordinates, coords);
      if (coords.length > 0 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
        const bounds = new google.maps.LatLngBounds();
        for (const c of coords) bounds.extend(c);
        map.fitBounds(bounds, 24);
      }
    } catch {
      // Ignore malformed preview geometry; validation panel handles geometry errors cleanly
    }

    return () => {
      for (const f of added) {
        map.data.remove(f);
      }
    };
  }, [map, geometry, label]);

  return null;
};

function buildMockSvgPolygons(coordinates: unknown): string[] {
  const pts: LatLngLiteral[] = [];
  collectGeoJsonPositions(coordinates, pts);
  if (pts.length < 3) return [];

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of pts) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  const spanLng = Math.max(maxLng - minLng, 1e-6);
  const spanLat = Math.max(maxLat - minLat, 1e-6);
  const toSvg = (lng: number, lat: number) => {
    const x = 10 + ((lng - minLng) / spanLng) * 80;
    const y = 90 - ((lat - minLat) / spanLat) * 80;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const polygons = Array.isArray(coordinates) ? coordinates : [];
  const out: string[] = [];
  for (const item of polygons) {
    if (!Array.isArray(item) || item.length === 0) continue;
    // Handle both MultiPolygon [poly][ring][pt] and Polygon [ring][pt]
    const firstChild = item[0];
    const outerRing =
      Array.isArray(firstChild) && Array.isArray(firstChild[0]) && typeof firstChild[0][0] === 'number'
        ? firstChild
        : item;
    if (!Array.isArray(outerRing) || outerRing.length < 3) continue;
    const polyPts = (outerRing as unknown[])
      .filter((c): c is [number, number] => Array.isArray(c) && c.length >= 2 && typeof c[0] === 'number' && typeof c[1] === 'number')
      .map((c) => toSvg(c[0], c[1]))
      .join(' ');
    if (polyPts) out.push(polyPts);
  }
  return out;
}

export const AppMapGeoJsonLayer: React.FC<AppMapGeoJsonLayerProps> = ({
  geometry,
  label,
}) => {
  const { mockMode } = useContext(AppMapInternalContext);
  const mockPolygons = useMemo(
    () => (mockMode && geometry?.coordinates ? buildMockSvgPolygons(geometry.coordinates) : []),
    [mockMode, geometry?.coordinates]
  );

  if (!geometry?.coordinates) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-geojson"
        aria-label={label ?? 'Ward boundary polygon'}
        className="pointer-events-none absolute inset-4 flex items-center justify-center"
      >
        {mockPolygons.length > 0 ? (
          <svg viewBox="0 0 100 100" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
            {mockPolygons.map((pts, idx) => (
              <polygon
                key={idx}
                points={pts}
                fill="rgba(255, 77, 28, 0.18)"
                stroke="#d93a0b"
                strokeWidth="2"
              />
            ))}
          </svg>
        ) : (
          <div className="h-full w-full rounded border-2 border-dashed border-brand/70 bg-brand/10" />
        )}
      </div>
    );
  }

  return <LiveAppMapGeoJsonLayer geometry={geometry} label={label} />;
};

export interface WardFeatureProperties {
  id?: string;
  wardNumber?: number;
  wardCode?: string;
  name?: string;
  ulbId?: string;
  ulbCode?: string;
  ulbName?: string;
  districtName?: string;
  areaSqKm?: number;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id?: string;
    properties?: WardFeatureProperties;
    geometry?: { type?: string; coordinates?: unknown };
  }>;
}

export interface AppMapAllWardsLayerProps {
  featureCollection?: GeoJsonFeatureCollection | null;
  activeWardId?: string | null;
  onSelectWard?: (ward: WardFeatureProperties) => void;
  onHoverWard?: (ward: WardFeatureProperties | null) => void;
}

const LiveAppMapAllWardsLayer: React.FC<{
  featureCollection: GeoJsonFeatureCollection;
  activeWardId?: string | null;
  onSelectWard?: (ward: WardFeatureProperties) => void;
  onHoverWard?: (ward: WardFeatureProperties | null) => void;
}> = ({ featureCollection, activeWardId, onSelectWard, onHoverWard }) => {
  const map = useMap();
  const { resolvedTheme } = useTheme();
  const dataLayerRef = useRef<google.maps.Data | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const onSelectRef = useRef(onSelectWard);
  const onHoverRef = useRef(onHoverWard);
  onSelectRef.current = onSelectWard;
  onHoverRef.current = onHoverWard;

  useEffect(() => {
    if (!map || typeof google === 'undefined' || typeof google.maps?.Data !== 'function') {
      return undefined;
    }

    const layer = new google.maps.Data({ map });
    dataLayerRef.current = layer;

    try {
      layer.addGeoJson(featureCollection as object);
    } catch {
      // Ignore malformed GeoJSON features
    }

    const readProps = (feature: google.maps.Data.Feature): WardFeatureProperties => ({
      id: (feature.getProperty('id') as string | undefined) ?? (feature.getId() as string | undefined),
      wardNumber: feature.getProperty('wardNumber') as number | undefined,
      wardCode: feature.getProperty('wardCode') as string | undefined,
      name: feature.getProperty('name') as string | undefined,
      ulbId: feature.getProperty('ulbId') as string | undefined,
      ulbCode: feature.getProperty('ulbCode') as string | undefined,
      ulbName: feature.getProperty('ulbName') as string | undefined,
      districtName: feature.getProperty('districtName') as string | undefined,
      areaSqKm: feature.getProperty('areaSqKm') as number | undefined,
    });

    const overListener = layer.addListener('mouseover', (event: google.maps.Data.MouseEvent) => {
      const props = readProps(event.feature);
      hoveredIdRef.current = props.id ?? null;
      layer.revertStyle();
      layer.overrideStyle(event.feature, {
        strokeColor: '#ff4d1c',
        strokeOpacity: 0.95,
        strokeWeight: 2.2,
        fillColor: '#ff4d1c',
        fillOpacity: 0.14,
        zIndex: 3,
      });
      onHoverRef.current?.(props);
    });

    const outListener = layer.addListener('mouseout', () => {
      hoveredIdRef.current = null;
      layer.revertStyle();
      onHoverRef.current?.(null);
    });

    const clickListener = layer.addListener('click', (event: google.maps.Data.MouseEvent) => {
      const props = readProps(event.feature);
      onSelectRef.current?.(props);
    });

    return () => {
      google.maps.event.removeListener(overListener);
      google.maps.event.removeListener(outListener);
      google.maps.event.removeListener(clickListener);
      layer.setMap(null);
      dataLayerRef.current = null;
    };
  }, [map, featureCollection]);

  useEffect(() => {
    const layer = dataLayerRef.current;
    if (!layer) return;
    const isDark = resolvedTheme === 'dark';
    layer.setStyle((feature) => {
      const fid = (feature.getProperty('id') as string | undefined) ?? (feature.getId() as string | undefined);
      const isActive = Boolean(activeWardId && fid === activeWardId);
      if (isActive) {
        return {
          strokeColor: '#d93a0b',
          strokeOpacity: 0.95,
          strokeWeight: 2.4,
          fillColor: '#ff4d1c',
          fillOpacity: 0.16,
          zIndex: 2,
          clickable: true,
        };
      }
      return {
        strokeColor: isDark ? '#94a3b8' : '#1e3a5f',
        strokeOpacity: isDark ? 0.6 : 0.55,
        strokeWeight: 1.15,
        fillColor: isDark ? '#64748b' : '#2563eb',
        fillOpacity: isDark ? 0.05 : 0.03,
        zIndex: 1,
        clickable: true,
      };
    });
  }, [resolvedTheme, activeWardId, featureCollection]);

  return null;
};

export const AppMapAllWardsLayer: React.FC<AppMapAllWardsLayerProps> = ({
  featureCollection,
  activeWardId,
  onSelectWard,
  onHoverWard,
}) => {
  const { mockMode } = useContext(AppMapInternalContext);

  if (!featureCollection?.features?.length) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-all-wards"
        data-count={featureCollection.features.length}
        aria-label="Municipal ward boundaries overlay"
        className="pointer-events-none absolute inset-2 rounded border border-dashed border-ink-muted/40"
      />
    );
  }

  return (
    <LiveAppMapAllWardsLayer
      featureCollection={featureCollection}
      activeWardId={activeWardId}
      onSelectWard={onSelectWard}
      onHoverWard={onHoverWard}
    />
  );
};

export interface AppMapHeatProps {
  points: HotspotPoint[];
}

export const AppMapHeat: React.FC<AppMapHeatProps> = ({ points }) => {
  const { mockMode } = useContext(AppMapInternalContext);
  const heatCircles = useMemo(() => buildHeatmapCircles(points), [points]);

  if (heatCircles.length === 0) return null;

  if (mockMode) {
    return (
      <div
        data-testid="app-map-heat"
        data-count={points.length}
        className="pointer-events-none absolute inset-0"
      />
    );
  }

  return (
    <>
      {heatCircles.map((c) => (
        <Circle
          key={c.id}
          center={c.center}
          radius={c.radiusMeters}
          fillColor={c.fillColor}
          fillOpacity={c.fillOpacity}
          strokeColor={c.fillColor}
          strokeOpacity={c.strokeOpacity}
          strokeWeight={1}
          clickable={false}
        />
      ))}
    </>
  );
};

export interface AppMapClustersProps {
  points: HotspotPoint[];
  reportsSuffix?: string;
}

const LiveAppMapClusters: React.FC<AppMapClustersProps & { hasMapId: boolean }> = ({
  points,
  reportsSuffix = 'reports',
  hasMapId,
}) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');

  useEffect(() => {
    if (!map || !mapsLib || points.length === 0) return undefined;

    const infoWindow = new mapsLib.InfoWindow();
    const createdMarkers: Array<google.maps.Marker | google.maps.marker.AdvancedMarkerElement> = [];

    for (const pt of points) {
      const content = document.createElement('div');
      content.style.fontSize = '12px';
      content.style.color = '#131a2e';
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '700';
      titleEl.textContent = pt.wardName;
      const catEl = document.createElement('div');
      catEl.textContent = pt.categoryName;
      const countEl = document.createElement('div');
      countEl.style.fontWeight = '600';
      countEl.textContent = `${pt.count} ${reportsSuffix}`;
      content.append(titleEl, catEl, countEl);

      if (hasMapId && markerLib?.AdvancedMarkerElement) {
        const pin = new markerLib.PinElement({
          background: '#ff4d1c',
          borderColor: '#d93a0b',
          glyphColor: '#ffffff',
          glyphText: String(pt.count),
        });
        const adv = new markerLib.AdvancedMarkerElement({
          position: { lat: pt.lat, lng: pt.lng },
          content: pin.element,
          title: `${pt.wardName} — ${pt.count} ${reportsSuffix}`,
        });
        adv.addListener('click', () => {
          infoWindow.setContent(content);
          infoWindow.open({ anchor: adv, map });
        });
        createdMarkers.push(adv);
      } else {
        const marker = new google.maps.Marker({
          position: { lat: pt.lat, lng: pt.lng },
          title: `${pt.wardName} — ${pt.count} ${reportsSuffix}`,
          label: { text: String(pt.count), color: '#F6F7EE', fontSize: '11px', fontWeight: '700' },
        });
        marker.addListener('click', () => {
          infoWindow.setContent(content);
          infoWindow.open({ anchor: marker, map });
        });
        createdMarkers.push(marker);
      }
    }

    const clusterer = new MarkerClusterer({
      map,
      markers: createdMarkers,
      algorithm: new SuperClusterAlgorithm({ radius: 60 }),
    });

    return () => {
      clusterer.clearMarkers();
      clusterer.setMap(null);
      infoWindow.close();
      for (const m of createdMarkers) {
        if ('map' in m) {
          (m as google.maps.marker.AdvancedMarkerElement).map = null;
        }
        if ('setMap' in m && typeof (m as google.maps.Marker).setMap === 'function') {
          (m as google.maps.Marker).setMap(null);
        }
      }
    };
  }, [hasMapId, map, mapsLib, markerLib, points, reportsSuffix]);

  return null;
};

export const AppMapClusters: React.FC<AppMapClustersProps> = ({
  points,
  reportsSuffix = 'reports',
}) => {
  const { mockMode, hasMapId } = useContext(AppMapInternalContext);

  if (mockMode) {
    return (
      <div data-testid="app-map-clusters" data-count={points.length} className="sr-only">
        {points.map((pt, i) => (
          <span key={i}>
            {pt.wardName}: {pt.count} {reportsSuffix}
          </span>
        ))}
      </div>
    );
  }

  return (
    <LiveAppMapClusters
      points={points}
      reportsSuffix={reportsSuffix}
      hasMapId={hasMapId}
    />
  );
};
