import { useCallback, useEffect, useRef, useState } from 'react';

export type GeolocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INSECURE_CONTEXT'
  | 'UNSUPPORTED';

export interface GeolocationFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  isApproximate: boolean;
}

export interface UseGeolocationOptions {
  targetAccuracyMeters?: number;
  maxRefineMs?: number;
  approximateThresholdMeters?: number;
  onFix?: (fix: GeolocationFix) => void;
}

export function useGeolocation(options: UseGeolocationOptions = {}) {
  const {
    targetAccuracyMeters = 50,
    maxRefineMs = 15_000,
    approximateThresholdMeters = 100,
    onFix,
  } = options;

  const [locating, setLocating] = useState(false);
  const [fix, setFix] = useState<GeolocationFix | null>(null);
  const [errorCode, setErrorCode] = useState<GeolocationErrorCode | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestFixRef = useRef<GeolocationFix | null>(null);
  const onFixRef = useRef(onFix);
  onFixRef.current = onFix;

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setLocating(false);
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const requestLocation = useCallback(() => {
    setErrorCode(null);

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setErrorCode('INSECURE_CONTEXT');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorCode('UNSUPPORTED');
      return;
    }

    stopWatching();
    bestFixRef.current = null;
    setLocating(true);

    timerRef.current = setTimeout(() => {
      stopWatching();
    }, maxRefineMs);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const accuracyMeters = Math.round(pos.coords.accuracy);
        const nextFix: GeolocationFix = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters,
          isApproximate: accuracyMeters > approximateThresholdMeters,
        };

        const prev = bestFixRef.current;
        if (!prev || accuracyMeters <= prev.accuracyMeters) {
          bestFixRef.current = nextFix;
          setFix(nextFix);
          onFixRef.current?.(nextFix);
        }

        if (accuracyMeters < targetAccuracyMeters) {
          stopWatching();
        }
      },
      (err) => {
        if (err.code === 1) {
          setErrorCode('PERMISSION_DENIED');
        } else if (err.code === 2) {
          setErrorCode('POSITION_UNAVAILABLE');
        } else {
          setErrorCode('TIMEOUT');
        }
        stopWatching();
      },
      {
        enableHighAccuracy: true,
        timeout: maxRefineMs,
        maximumAge: 0,
      }
    );
  }, [approximateThresholdMeters, maxRefineMs, stopWatching, targetAccuracyMeters]);

  return {
    locating,
    fix,
    errorCode,
    requestLocation,
    stopWatching,
  };
}
