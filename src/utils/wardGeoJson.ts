import type { Schemas } from '@/api/typedApi';

export type GeoJsonMultiPolygon = Schemas['GeoJsonMultiPolygonDto'];

export interface WardCorner {
  lat: number;
  lng: number;
}

function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

/**
 * Builds a rectangular GeoJSON MultiPolygon (SRID 4326) centered at the marked address point.
 */
export function buildRectangleMultiPolygon(
  centerLat: number,
  centerLng: number,
  halfSideKm: number
): GeoJsonMultiPolygon {
  if (
    !Number.isFinite(centerLat) ||
    !Number.isFinite(centerLng) ||
    centerLat < -89 ||
    centerLat > 89 ||
    centerLng < -179 ||
    centerLng > 179
  ) {
    throw new Error('Marked latitude (-89..89) and longitude (-179..179) must be valid coordinates.');
  }
  if (!Number.isFinite(halfSideKm) || halfSideKm < 0.05 || halfSideKm > 11) {
    throw new Error('Box half-width must be between 0.05 km and 11 km.');
  }

  const dLat = halfSideKm / 111.32;
  const cosLat = Math.max(Math.cos((centerLat * Math.PI) / 180), 0.1);
  const dLng = halfSideKm / (111.32 * cosLat);

  const minLng = roundCoord(centerLng - dLng);
  const maxLng = roundCoord(centerLng + dLng);
  const minLat = roundCoord(centerLat - dLat);
  const maxLat = roundCoord(centerLat + dLat);

  return {
    type: 'MultiPolygon',
    srid: 4326,
    coordinates: [
      [
        [
          [minLng, minLat],
          [maxLng, minLat],
          [maxLng, maxLat],
          [minLng, maxLat],
          [minLng, minLat],
        ],
      ],
    ],
  };
}

/**
 * Extracts open outer-ring corners from a GeoJSON boundary.
 */
export function extractBoundaryCorners(boundary?: { type?: string; coordinates?: unknown } | null): WardCorner[] {
  if (!boundary || !Array.isArray(boundary.coordinates)) {
    return [];
  }

  const rawRing =
    boundary.type === 'Polygon'
      ? (boundary.coordinates as unknown[])[0]
      : ((boundary.coordinates as unknown[])[0] as unknown[] | undefined)?.[0];

  if (!Array.isArray(rawRing)) {
    return [];
  }

  const corners: WardCorner[] = [];
  for (const pt of rawRing) {
    if (Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
      corners.push({ lng: pt[0], lat: pt[1] });
    }
  }

  if (corners.length > 1) {
    const first = corners[0];
    const last = corners[corners.length - 1];
    if (first.lat === last.lat && first.lng === last.lng) {
      corners.pop();
    }
  }
  return corners;
}

/**
 * Computes the bounding-box center point of an existing ward boundary.
 */
export function computeBoundaryCenter(boundary?: { type?: string; coordinates?: unknown } | null): WardCorner | null {
  const corners = extractBoundaryCorners(boundary);
  if (corners.length === 0) {
    return null;
  }
  let minLat = corners[0].lat;
  let maxLat = corners[0].lat;
  let minLng = corners[0].lng;
  let maxLng = corners[0].lng;
  for (const c of corners) {
    if (c.lat < minLat) minLat = c.lat;
    if (c.lat > maxLat) maxLat = c.lat;
    if (c.lng < minLng) minLng = c.lng;
    if (c.lng > maxLng) maxLng = c.lng;
  }
  return {
    lat: roundCoord((minLat + maxLat) / 2),
    lng: roundCoord((minLng + maxLng) / 2),
  };
}

/**
 * Estimates the square box area (sq km) for a given half-width in km.
 */
export function estimateBoxAreaSqKm(halfSideKm: number): number {
  if (!Number.isFinite(halfSideKm) || halfSideKm <= 0) {
    return 0;
  }
  return Number((4 * halfSideKm * halfSideKm).toFixed(2));
}
