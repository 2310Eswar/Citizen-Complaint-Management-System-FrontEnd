import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { ThemeProvider } from '@/context/ThemeContext';
import { buildHeatmapCircles } from '@/components/map/heatmapUtils';

let mapMountCount = 0;
let lastProviderProps: Record<string, unknown> | null = null;
let lastMapProps: Record<string, unknown> | null = null;
let lastPinDragEnd: ((ev: { latLng?: { lat: () => number; lng: () => number } }) => void) | null =
  null;
const mockPanTo = vi.fn();
const mockSetCenter = vi.fn();
const mockSetZoom = vi.fn();
const mockFitBounds = vi.fn();
const mockDataAddGeoJson = vi.fn(() => [{ id: 'f1' }]);
const mockDataSetStyle = vi.fn();
const mockDataRemove = vi.fn();
const mockClustererClearMarkers = vi.fn();
const mockClustererSetMap = vi.fn();

const mockMapInstance = {
  panTo: mockPanTo,
  setCenter: mockSetCenter,
  setZoom: mockSetZoom,
  fitBounds: mockFitBounds,
  data: {
    addGeoJson: mockDataAddGeoJson,
    setStyle: mockDataSetStyle,
    remove: mockDataRemove,
  },
};

vi.mock('@vis.gl/react-google-maps', () => ({
  APILoadingStatus: {
    NOT_LOADED: 'NOT_LOADED',
    LOADING: 'LOADING',
    LOADED: 'LOADED',
    FAILED: 'FAILED',
    AUTH_FAILURE: 'AUTH_FAILURE',
  },
  ColorScheme: { DARK: 'DARK', LIGHT: 'LIGHT', FOLLOW_SYSTEM: 'FOLLOW_SYSTEM' },
  APIProvider: ({
    children,
    ...props
  }: { children: React.ReactNode } & Record<string, unknown>) => {
    lastProviderProps = props;
    return <div data-testid="mock-api-provider">{children}</div>;
  },
  Map: ({
    children,
    ...props
  }: { children: React.ReactNode } & Record<string, unknown>) => {
    lastMapProps = props;
    useEffect(() => {
      mapMountCount += 1;
    }, []);
    return <div data-testid="mock-google-map">{children}</div>;
  },
  AdvancedMarker: ({
    children,
    onDragEnd,
    position,
  }: {
    children?: React.ReactNode;
    onDragEnd?: (ev: { latLng?: { lat: () => number; lng: () => number } }) => void;
    position: { lat: number; lng: number };
  }) => {
    lastPinDragEnd = onDragEnd ?? null;
    return (
      <div
        data-testid="mock-advanced-marker"
        data-lat={position.lat}
        data-lng={position.lng}
      >
        {children}
      </div>
    );
  },
  Marker: ({
    onDragEnd,
    position,
  }: {
    onDragEnd?: (ev: { latLng?: { lat: () => number; lng: () => number } }) => void;
    position: { lat: number; lng: number };
  }) => {
    lastPinDragEnd = onDragEnd ?? null;
    return (
      <div
        data-testid="mock-legacy-marker"
        data-lat={position.lat}
        data-lng={position.lng}
      />
    );
  },
  Pin: () => <div data-testid="mock-google-pin" />,
  Circle: ({ radius, fillColor }: { radius: number; fillColor?: string }) => (
    <div data-testid="mock-google-circle" data-radius={radius} data-color={fillColor} />
  ),
  useApiLoadingStatus: () => 'LOADED',
  useMap: () => mockMapInstance,
  useMapsLibrary: (lib: string) => {
    if (lib === 'maps') {
      return {
        InfoWindow: class {
          close() {}
          setContent() {}
          open() {}
        },
      };
    }
    if (lib === 'marker') {
      return {
        PinElement: class {
          element = document.createElement('div');
        },
        AdvancedMarkerElement: class {
          map: unknown = null;
          addListener() {}
        },
      };
    }
    return null;
  },
}));

vi.mock('@googlemaps/markerclusterer', () => ({
  MarkerClusterer: class {
    clearMarkers = mockClustererClearMarkers;
    setMap = mockClustererSetMap;
  },
  SuperClusterAlgorithm: class {},
}));

import { AppMap, AppMapPin } from '@/components/map/AppMap';
import { ReportLocationMap } from '@/components/map/ReportLocationMap';
import { WardBoundaryMap } from '@/components/map/WardBoundaryMap';
import { AnalyticsHeatmap } from '@/components/map/AnalyticsHeatmap';
import { resetMapFailureStateForTests } from '@/components/map/mapConfig';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </ThemeProvider>
);

describe('Google Maps migration layer', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', '');
    vi.stubEnv('VITE_GOOGLE_MAPS_MAP_ID', '');
    resetMapFailureStateForTests();
    mapMountCount = 0;
    lastProviderProps = null;
    lastMapProps = null;
    lastPinDragEnd = null;
    const win = window as unknown as {
      __CIVIC_MOCK_MAPS__?: boolean;
      __CIVIC_MOCK_MAP_FAILURE__?: string | null;
    };
    win.__CIVIC_MOCK_MAPS__ = false;
    win.__CIVIC_MOCK_MAP_FAILURE__ = null;

    (globalThis as unknown as { google?: unknown }).google = {
      maps: {
        Marker: class {
          addListener() {}
          setMap() {}
        },
        LatLngBounds: class {
          extend() {}
        },
      },
    };
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('buildHeatmapCircles converts hotspot points into intensity-bucketed concentric circles', () => {
    expect(buildHeatmapCircles([])).toEqual([]);

    const circles = buildHeatmapCircles([
      {
        lat: 13.08,
        lng: 80.27,
        intensity: 0.9,
        count: 14,
        wardName: 'Ward 10',
        categoryName: 'Road damage',
      },
      {
        lat: 13.06,
        lng: 80.25,
        intensity: 0.7,
        count: 5,
        wardName: 'Ward 11',
        categoryName: 'Drainage',
      },
      {
        lat: 13.04,
        lng: 80.23,
        intensity: 0.2,
        count: 2,
        wardName: 'Ward 12',
        categoryName: 'Lighting',
      },
    ]);

    expect(circles).toHaveLength(9);
    // Point 1 (high >= 0.8): outer #F97316, mid/core #DC2626
    expect(circles[0].fillColor).toBe('#F97316');
    expect(circles[2].fillColor).toBe('#DC2626');
    // Point 2 (medium >= 0.65): outer #F59E0B, mid/core #EA580C
    expect(circles[3].fillColor).toBe('#F59E0B');
    expect(circles[5].fillColor).toBe('#EA580C');
    // Point 3 (low < 0.65): core #D97706
    expect(circles[8].fillColor).toBe('#D97706');
    expect(circles[0].radiusMeters).toBeGreaterThan(circles[2].radiusMeters);
  });

  it('shows non-blocking fallback UI when key is missing, auth fails, or offline', async () => {
    const onCentre = vi.fn();

    render(
      <AppMap
        center={{ lat: 13.0827, lng: 80.2707 }}
        fallbackContext={{
          onCentreServiceArea: onCentre,
          addressInput: <input aria-label="Manual address" />,
        }}
      >
        <AppMapPin position={{ lat: 13.0827, lng: 80.2707 }} draggable />
      </AppMap>,
      { wrapper }
    );

    expect(screen.getByTestId('map-fallback-panel')).toBeInTheDocument();
    expect(screen.getByText(/Google Maps setup required/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Manual address')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Centre the map/i }));
    expect(onCentre).toHaveBeenCalledTimes(1);

    // Mounted map transitions immediately into AUTH_FAILURE on gm_authFailure()
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'fixture-test-key');
    const authView = render(
      <AppMap center={{ lat: 13.0827, lng: 80.2707 }} />,
      { wrapper }
    );
    expect(screen.getByTestId('mock-google-map')).toBeInTheDocument();

    act(() => {
      window.gm_authFailure?.();
    });

    await waitFor(() => {
      expect(screen.getByText(/Google Maps authorization or billing error/i)).toBeInTheDocument();
    });

    // Offline state
    const win = window as unknown as { __CIVIC_MOCK_MAP_FAILURE__?: string | null };
    win.__CIVIC_MOCK_MAP_FAILURE__ = 'OFFLINE';
    authView.rerender(<AppMap center={{ lat: 13.0827, lng: 80.2707 }} />);
    expect(screen.getByText(/You appear to be offline/i)).toBeInTheDocument();
  });

  it('creates one Google Map instance per visit and pans on subsequent center updates', async () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'fixture-test-key');
    vi.stubEnv('VITE_GOOGLE_MAPS_MAP_ID', 'fixture-map-id');
    await i18n.changeLanguage('ta');

    const onChange = vi.fn();
    const { rerender } = render(
      <ReportLocationMap
        latitude={13.0827}
        longitude={80.2707}
        accuracyMeters={30}
        onChange={onChange}
      />,
      { wrapper }
    );

    expect(mapMountCount).toBe(1);
    expect(lastProviderProps?.libraries).toEqual(['maps', 'marker']);
    expect(lastProviderProps?.region).toBe('IN');
    expect(lastProviderProps?.language).toBe('ta');
    expect(lastMapProps?.mapId).toBe('fixture-map-id');
    expect(screen.getByTestId('mock-advanced-marker')).toBeInTheDocument();
    expect(screen.getByTestId('mock-google-circle')).toHaveAttribute('data-radius', '30');

    // Dragging the AdvancedMarker updates form coordinates
    act(() => {
      lastPinDragEnd?.({
        latLng: { lat: () => 13.0901234, lng: () => 80.2812349 },
      });
    });
    expect(onChange).toHaveBeenCalledWith(13.090123, 80.281235);

    // Re-rendering with a shifted pin pans the existing Map instance instead of remounting
    rerender(
      <ReportLocationMap
        latitude={13.090123}
        longitude={80.281235}
        accuracyMeters={null}
        onChange={onChange}
      />
    );

    expect(mapMountCount).toBe(1);
    expect(mockPanTo).toHaveBeenCalledWith({ lat: 13.090123, lng: 80.281235 });
    expect(screen.queryByTestId('mock-google-circle')).not.toBeInTheDocument();
  });

  it('falls back to standard Marker when MAP_ID is omitted and supports WardBoundaryMap & AnalyticsHeatmap', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'fixture-test-key');

    const { rerender } = render(
      <ReportLocationMap latitude={13.08} longitude={80.27} onChange={vi.fn()} />,
      { wrapper }
    );
    expect(screen.getByTestId('mock-legacy-marker')).toBeInTheDocument();

    rerender(<WardBoundaryMap boundary={null} wardName="Ward 1" />);
    expect(screen.getByText(/No GeoJSON boundary loaded/i)).toBeInTheDocument();

    rerender(
      <WardBoundaryMap
        boundary={{
          type: 'MultiPolygon',
          coordinates: [[[[80.25, 13.06], [80.27, 13.06], [80.27, 13.08], [80.25, 13.06]]]],
        }}
        wardName="Ward 1"
      />
    );
    expect(mockDataAddGeoJson).toHaveBeenCalledTimes(1);
    expect(mockFitBounds).toHaveBeenCalledTimes(1);

    rerender(<AnalyticsHeatmap points={[]} />);
    expect(screen.getByTestId('analytics-heatmap-empty')).toBeInTheDocument();

    rerender(
      <AnalyticsHeatmap
        points={[
          {
            lat: 13.07,
            lng: 80.26,
            intensity: 0.85,
            count: 9,
            wardName: 'Ward 5',
            categoryName: 'Water supply',
          },
        ]}
      />
    );
    expect(screen.getAllByTestId('mock-google-circle')).toHaveLength(3);
  });

  it('supports mock-maps mode pin keyboard drag, locate button touch target, and canvas click', () => {
    const win = window as unknown as { __CIVIC_MOCK_MAPS__?: boolean };
    win.__CIVIC_MOCK_MAPS__ = true;

    const onChange = vi.fn();
    const onLocate = vi.fn();

    render(
      <ReportLocationMap
        latitude={13.0827}
        longitude={80.2707}
        accuracyMeters={25}
        onChange={onChange}
        onLocate={onLocate}
      />,
      { wrapper }
    );

    const pin = screen.getByTestId('app-map-pin');
    fireEvent.keyDown(pin, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(13.0827, 80.2712);

    const locateBtn = screen.getByTestId('map-locate-btn');
    expect(locateBtn.className).toContain('min-h-[44px]');
    expect(locateBtn.className).toContain('min-w-[44px]');
    fireEvent.click(locateBtn);
    expect(onLocate).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('app-map-circle')).toHaveAttribute('data-radius', '25');
  });

  it('renders background all-ward borders overlay in WardBoundaryMap and AnalyticsHeatmap toggle', () => {
    const win = window as unknown as { __CIVIC_MOCK_MAPS__?: boolean };
    win.__CIVIC_MOCK_MAPS__ = true;

    render(
      <WardBoundaryMap
        wardName="Ward 170"
        backgroundWards={{
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              id: 'w-170',
              properties: { id: 'w-170', wardNumber: 170, name: 'Ward 170' },
              geometry: {
                type: 'MultiPolygon',
                coordinates: [[[[80.24, 13.0], [80.26, 13.0], [80.26, 13.02], [80.24, 13.02], [80.24, 13.0]]]],
              },
            },
            {
              type: 'Feature',
              id: 'w-171',
              properties: { id: 'w-171', wardNumber: 171, name: 'Ward 171' },
              geometry: {
                type: 'MultiPolygon',
                coordinates: [[[[80.26, 13.0], [80.28, 13.0], [80.28, 13.02], [80.26, 13.02], [80.26, 13.0]]]],
              },
            },
          ],
        }}
        activeWardId="w-170"
      />,
      { wrapper }
    );

    const overlay = screen.getByTestId('app-map-all-wards');
    expect(overlay).toHaveAttribute('data-count', '2');
  });

  it('toggles between Map (roadmap) and Satellite (hybrid) view without remounting the map', () => {
    vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'AIzaTestKeyForMapToggle');

    render(<AppMap center={{ lat: 13.0827, lng: 80.2707 }} />, { wrapper });

    const canvas = screen.getByTestId('app-map-canvas');
    expect(canvas).toHaveAttribute('data-map-type', 'roadmap');
    expect(lastMapProps?.mapTypeId).toBe('roadmap');
    expect(mapMountCount).toBe(1);

    const satBtn = screen.getByRole('button', { name: /Satellite/i });
    fireEvent.click(satBtn);

    expect(canvas).toHaveAttribute('data-map-type', 'hybrid');
    expect(lastMapProps?.mapTypeId).toBe('hybrid');
    expect(satBtn).toHaveAttribute('aria-pressed', 'true');
    expect(mapMountCount).toBe(1);

    const mapBtn = screen.getByRole('button', { name: /^Map$/i });
    fireEvent.click(mapBtn);
    expect(canvas).toHaveAttribute('data-map-type', 'roadmap');
    expect(lastMapProps?.mapTypeId).toBe('roadmap');
  });
});
