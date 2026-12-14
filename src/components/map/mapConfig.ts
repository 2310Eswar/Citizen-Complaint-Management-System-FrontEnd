export interface GoogleMapsRuntimeConfig {
  apiKey: string;
  mapId: string;
  hasApiKey: boolean;
  hasMapId: boolean;
}

export type MapFailureReason = 'MISSING_KEY' | 'AUTH_FAILURE' | 'LOAD_ERROR' | 'OFFLINE';

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __CIVIC_MOCK_MAPS__?: boolean;
    __CIVIC_MOCK_MAP_FAILURE__?: MapFailureReason;
  }
}

export function getGoogleMapsConfig(): GoogleMapsRuntimeConfig {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const mapId = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID ?? '').trim();
  return {
    apiKey,
    mapId,
    hasApiKey: apiKey.length > 0,
    hasMapId: mapId.length > 0,
  };
}

export function isMockMapsMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.__CIVIC_MOCK_MAPS__ === true;
}

export function getForcedMapFailure(): MapFailureReason | null {
  if (typeof window === 'undefined') return null;
  return window.__CIVIC_MOCK_MAP_FAILURE__ ?? null;
}

const authFailureListeners = new Set<() => void>();
let globalAuthFailureTripped = false;
let gmAuthHookInstalled = false;
let previousGmAuthFailure: (() => void) | undefined;

export function installGmAuthFailureHook(): void {
  if (typeof window === 'undefined' || gmAuthHookInstalled) return;
  gmAuthHookInstalled = true;
  previousGmAuthFailure = window.gm_authFailure;
  window.gm_authFailure = () => {
    globalAuthFailureTripped = true;
    for (const cb of authFailureListeners) cb();
    previousGmAuthFailure?.();
  };
}

export function subscribeGmAuthFailure(listener: () => void): () => void {
  installGmAuthFailureHook();
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function isAuthFailureActive(): boolean {
  return globalAuthFailureTripped;
}

export function resetMapFailureStateForTests(): void {
  globalAuthFailureTripped = false;
}

/** Dark navy & deep teal map styling applied in dark mode when Cloud Map ID is not configured. */
export const DARK_GREEN_MAP_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0d1421' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0d1421' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9aa7bd' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#27344a' }],
  },
  {
    featureType: 'landscape.natural',
    elementType: 'geometry',
    stylers: [{ color: '#131b2a' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#162534' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#1e293b' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#2b3b55' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#ff6a42' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#14303a' }],
  },
];

/** Soft grey land, pale aqua water, white road styling applied in light mode. */
export const LIGHT_STONE_MAP_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#f2f5f9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5b6475' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#dbe2ec' }],
  },
  {
    featureType: 'landscape.natural',
    elementType: 'geometry',
    stylers: [{ color: '#e9eef4' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#e2f2ec' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#ffffff' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#e6eaf0' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#d5ecf2' }],
  },
];
