import { api } from '@/api/client';
import type { GeoJsonFeatureCollection } from '@/components/map/AppMap';

const cache = new Map<string, GeoJsonFeatureCollection>();
const inflight = new Map<string, Promise<GeoJsonFeatureCollection | null>>();

export interface WardBordersFilter {
  ulbId?: string;
  ulbCode?: string;
  district?: string;
}

function makeCacheKey(filter: WardBordersFilter): string {
  return `${filter.ulbId ?? ''}|${filter.ulbCode ?? ''}|${(filter.district ?? '').toLowerCase()}`;
}

export async function fetchWardBordersFeatureCollection(
  filter: WardBordersFilter = {},
  signal?: AbortSignal
): Promise<GeoJsonFeatureCollection | null> {
  const key = makeCacheKey(filter);
  const hit = cache.get(key);
  if (hit) return hit;

  const existingPromise = inflight.get(key);
  if (existingPromise) return existingPromise;

  const params: Record<string, string> = {};
  if (filter.ulbId) params.ulb_id = filter.ulbId;
  if (filter.ulbCode) params.ulb_code = filter.ulbCode;
  if (filter.district) params.district = filter.district;

  const promise = api
    .get<GeoJsonFeatureCollection>('/public/wards/boundaries', {
      params,
      signal,
    })
    .then((res) => {
      const data = res?.data;
      if (data && data.type === 'FeatureCollection' && Array.isArray(data.features)) {
        cache.set(key, data);
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
