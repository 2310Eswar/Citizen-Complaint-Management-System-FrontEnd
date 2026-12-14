import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { WardsPanel } from '@/pages/admin/AdminMasterPanels';
import { typedApi } from '@/api/typedApi';
import {
  buildRectangleMultiPolygon,
  computeBoundaryCenter,
  estimateBoxAreaSqKm,
  extractBoundaryCorners,
} from '@/utils/wardGeoJson';

vi.mock('@/api/typedApi', () => ({
  typedApi: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('@/components/map/WardBoundaryMap', () => ({
  default: ({ wardName }: { wardName?: string }) => (
    <div data-testid="mock-ward-preview-map">{wardName ?? 'No ward'}</div>
  ),
}));

vi.mock('@/components/map/WardBoundaryEditorMap', () => ({
  default: ({
    markedPoint,
    previewBoundary,
    onMarkPoint,
  }: {
    markedPoint: { lat: number; lng: number } | null;
    previewBoundary: { coordinates?: unknown } | null;
    onMarkPoint: (lat: number, lng: number) => void;
  }) => (
    <div
      data-testid="mock-ward-editor-map"
      data-marked={markedPoint ? `${markedPoint.lat},${markedPoint.lng}` : 'none'}
      data-has-box={previewBoundary?.coordinates ? 'yes' : 'no'}
    >
      <button type="button" onClick={() => onMarkPoint(12.9249, 80.1)}>
        Simulate map mark
      </button>
    </div>
  ),
}));

describe('wardGeoJson utilities', () => {
  it('generates valid centered box boundaries and computes center and area', () => {
    const box = buildRectangleMultiPolygon(13.0827, 80.2707, 1.0);
    expect(box.type).toBe('MultiPolygon');
    expect(box.srid).toBe(4326);
    expect(box.coordinates[0][0]).toHaveLength(5);

    const corners = extractBoundaryCorners(box);
    expect(corners).toHaveLength(4);

    const center = computeBoundaryCenter(box);
    expect(center?.lat).toBeCloseTo(13.0827, 4);
    expect(center?.lng).toBeCloseTo(80.2707, 4);
    expect(estimateBoxAreaSqKm(1.0)).toBe(4);
    expect(estimateBoxAreaSqKm(0.5)).toBe(1);

    expect(() => buildRectangleMultiPolygon(95, 80, 1)).toThrow(/Marked latitude/);
    expect(() => buildRectangleMultiPolygon(13, 80, 20)).toThrow(/Box half-width/);
  });
});

describe('WardsPanel Marked-Address Box Ward Creation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('searches an address, marks it, automatically builds a box in the marked area without showing raw GeoJSON, and saves', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');

    vi.mocked(typedApi.get).mockImplementation((path: string) => {
      if (path === '/api/admin/wards') {
        return Promise.resolve({
          content: [
            {
              id: 'w-1',
              wardNumber: 1,
              name: 'Central Ward',
              areaSqKm: 12.5,
              active: true,
              protected: false,
              version: 0,
            },
          ],
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        }) as never;
      }
      if (path === '/api/geo/search') {
        return Promise.resolve({
          results: [
            {
              displayName: 'Velachery, Chennai, Tamil Nadu, India',
              latitude: 12.975,
              longitude: 80.221,
            },
          ],
          fallback: false,
          cached: false,
        }) as never;
      }
      return Promise.resolve({ address: 'Velachery Main Road', fallback: false }) as never;
    });

    vi.mocked(typedApi.post).mockResolvedValue({
      id: 'w-new-25',
      wardNumber: 25,
      name: 'Velachery South',
      areaSqKm: 4.0,
      active: true,
      protected: false,
      version: 0,
    } as never);

    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={qc}>
          <WardsPanel />
        </QueryClientProvider>
      </I18nextProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Central Ward').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /add ward/i }));

    // GeoJSON MultiPolygon textarea must NOT exist
    expect(screen.queryByText(/GeoJSON MultiPolygon/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/ward number/i), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText(/ward name/i), { target: { value: 'Velachery South' } });

    // Search address and pick result
    fireEvent.change(screen.getByLabelText(/mark address area/i), { target: { value: 'Velachery' } });
    const searchButtons = screen.getAllByRole('button', { name: /search/i });
    fireEvent.click(searchButtons[searchButtons.length - 1]);

    const resultBtn = await screen.findByRole('button', {
      name: /Velachery, Chennai, Tamil Nadu, India/i,
    });
    fireEvent.click(resultBtn);

    const editor = screen.getByTestId('mock-ward-editor-map');
    expect(editor).toHaveAttribute('data-marked', '12.975,80.221');
    expect(editor).toHaveAttribute('data-has-box', 'yes');

    fireEvent.click(screen.getByRole('button', { name: /confirm|save/i }));

    await waitFor(() => {
      expect(typedApi.post).toHaveBeenCalledWith(
        '/api/admin/wards',
        expect.objectContaining({
          body: expect.objectContaining({
            wardNumber: 25,
            name: 'Velachery South',
            boundary: expect.objectContaining({
              type: 'MultiPolygon',
              srid: 4326,
            }),
          }),
        })
      );
    });

    const submittedBody = vi.mocked(typedApi.post).mock.calls[0]?.[1]?.body as {
      boundary: { coordinates: number[][][][] };
    };
    const ring = submittedBody.boundary.coordinates[0][0];
    // Marked center (12.975, 80.221) must sit strictly inside the generated box
    expect(ring[0][0]).toBeLessThan(80.221);
    expect(ring[1][0]).toBeGreaterThan(80.221);
    expect(ring[0][1]).toBeLessThan(12.975);
    expect(ring[2][1]).toBeGreaterThan(12.975);

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['admin-wards'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['wards-lookup'] });
  });

  it('requires marking an address or clicking the map before saving and blocks Ward 99', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    vi.mocked(typedApi.get).mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    } as never);

    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={qc}>
          <WardsPanel />
        </QueryClientProvider>
      </I18nextProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /add ward/i }));
    fireEvent.change(screen.getByLabelText(/ward number/i), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/ward name/i), { target: { value: 'Tambaram East' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm|save/i }));

    await waitFor(() => {
      expect(screen.getByText(/Search an address or click on the map to mark the ward area first/i)).toBeInTheDocument();
    });
    expect(typedApi.post).not.toHaveBeenCalled();

    // Mark on map directly -> auto-builds box; Ward 99 still blocked cleanly
    const mapBtn = await screen.findByRole('button', { name: /simulate map mark/i });
    fireEvent.click(mapBtn);
    fireEvent.change(screen.getByLabelText(/ward number/i), { target: { value: '99' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm|save/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ward 99 \(Unassigned\) is reserved and protected/i)).toBeInTheDocument();
    });
    expect(typedApi.post).not.toHaveBeenCalled();
  });

  it('defaults to Chennai ULB filter, fetches full boundary preview, and activates/renames an imported ward', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    vi.mocked(typedApi.get).mockImplementation((path: string) => {
      if (path === '/api/admin/ulbs') {
        return Promise.resolve([
          {
            id: 'ulb-chn',
            ulbCode: '803339',
            name: 'Chennai',
            districtName: 'Chennai',
            districtCode: '603',
            stateCode: '33',
          },
          {
            id: 'ulb-cbe',
            ulbCode: '803984',
            name: 'Coimbatore',
            districtName: 'Coimbatore',
            districtCode: '632',
            stateCode: '33',
          },
        ]) as never;
      }
      if (path === '/api/admin/wards') {
        return Promise.resolve({
          content: [
            {
              id: 'w-chn-170',
              wardNumber: 170,
              wardCode: '170',
              name: 'Ward 170',
              ulbId: 'ulb-chn',
              ulbCode: '803339',
              ulbName: 'Chennai',
              districtName: 'Chennai',
              areaSqKm: 2.7028,
              boundary: {
                type: 'MultiPolygon',
                srid: 4326,
                coordinates: [[[[80.24, 13.0], [80.26, 13.0], [80.26, 13.02], [80.24, 13.02], [80.24, 13.0]]]],
              },
              simplified: true,
              active: true,
              protected: false,
              version: 2,
            },
          ],
          totalElements: 200,
          totalPages: 10,
          first: true,
          last: false,
        }) as never;
      }
      if (path === '/api/admin/wards/{id}/boundary') {
        return Promise.resolve({
          id: 'w-chn-170',
          wardNumber: 170,
          name: 'Ward 170',
          areaSqKm: 2.7028,
          boundary: {
            type: 'MultiPolygon',
            srid: 4326,
            coordinates: [[[[80.24, 13.0], [80.26, 13.0], [80.26, 13.02], [80.24, 13.02], [80.24, 13.0]]]],
          },
        }) as never;
      }
      return Promise.resolve([]) as never;
    });

    vi.mocked(typedApi.post).mockResolvedValue({
      id: 'w-chn-170',
      wardNumber: 170,
      name: 'Adyar',
      ulbId: 'ulb-chn',
      ulbName: 'Chennai',
      areaSqKm: 2.7028,
      active: true,
      protected: false,
      version: 3,
    } as never);

    render(
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={qc}>
          <WardsPanel />
        </QueryClientProvider>
      </I18nextProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Ward 170').length).toBeGreaterThan(0);
    });

    // Verifies list queried with Chennai ULB & full boundary fetched for preview
    await waitFor(() => {
      expect(typedApi.get).toHaveBeenCalledWith(
        '/api/admin/wards',
        expect.objectContaining({
          query: expect.objectContaining({ ulb_id: 'ulb-chn', page: 0, limit: 5 }),
        })
      );
      expect(typedApi.get).toHaveBeenCalledWith('/api/admin/wards/{id}/boundary', {
        pathParams: { id: 'w-chn-170' },
      });
    });

    expect(screen.getByText(/Page 1 of 10/i)).toBeInTheDocument();
    expect(screen.getAllByText('2.70').length).toBeGreaterThan(0);

    // Clicking Edit on an imported ward uses metadata activation/rename instead of overwriting with box
    fireEvent.click(screen.getByRole('button', { name: /Edit ward 170/i }));
    fireEvent.change(screen.getByLabelText(/ward name/i), { target: { value: 'Adyar' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm|save/i }));

    await waitFor(() => {
      expect(typedApi.post).toHaveBeenCalledWith('/api/admin/wards/{id}/activate', {
        pathParams: { id: 'w-chn-170' },
        body: { name: 'Adyar', wardNumber: 170, version: 2 },
      });
    });

    // Opening Add ward offers both Imported TN ward & Custom approximate box fallback
    fireEvent.click(screen.getByRole('button', { name: /add ward/i }));
    const approxToggle = screen.getByRole('button', { name: /Custom ward \(approximate box\)/i });
    fireEvent.click(approxToggle);
    expect(screen.getByText(/Approximate box \(fallback/i)).toBeInTheDocument();
  });
});
