import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGeolocation } from '@/hooks/useGeolocation';

describe('useGeolocation', () => {
  const originalGeo = navigator.geolocation;
  const originalSecure = window.isSecureContext;

  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeo,
    });
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: originalSecure,
    });
  });

  it('does not request geolocation on mount', () => {
    const watchPosition = vi.fn();
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, getCurrentPosition, clearWatch: vi.fn() },
    });

    renderHook(() => useGeolocation());
    expect(watchPosition).not.toHaveBeenCalled();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('refines via watchPosition and stops when accuracy < 50m', () => {
    let successCb: PositionCallback | null = null;
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((ok: PositionCallback) => {
      successCb = ok;
      return 42;
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch },
    });

    const onFix = vi.fn();
    const { result } = renderHook(() => useGeolocation({ onFix }));

    act(() => {
      result.current.requestLocation();
    });
    expect(result.current.locating).toBe(true);
    expect(watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true })
    );

    act(() => {
      successCb?.({
        coords: { latitude: 11.0168, longitude: 76.9558, accuracy: 240 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    expect(result.current.fix?.isApproximate).toBe(true);
    expect(result.current.locating).toBe(true);

    act(() => {
      successCb?.({
        coords: { latitude: 11.016812, longitude: 76.955812, accuracy: 18 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    expect(result.current.fix?.isApproximate).toBe(false);
    expect(result.current.fix?.accuracyMeters).toBe(18);
    expect(result.current.locating).toBe(false);
    expect(clearWatch).toHaveBeenCalledWith(42);
    expect(onFix).toHaveBeenCalledTimes(2);
  });

  it('stops watching after 15 seconds if accuracy never drops under 50m', () => {
    let successCb: PositionCallback | null = null;
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((ok: PositionCallback) => {
      successCb = ok;
      return 7;
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch },
    });

    const { result } = renderHook(() => useGeolocation());
    act(() => {
      result.current.requestLocation();
      successCb?.({
        coords: { latitude: 11.0168, longitude: 76.9558, accuracy: 150 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    expect(result.current.locating).toBe(true);

    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(result.current.locating).toBe(false);
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it('maps PERMISSION_DENIED, POSITION_UNAVAILABLE, TIMEOUT, INSECURE_CONTEXT, UNSUPPORTED', () => {
    let errorCb: PositionErrorCallback | null = null;
    const watchPosition = vi.fn((_ok: PositionCallback, err: PositionErrorCallback) => {
      errorCb = err;
      return 9;
    });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch: vi.fn() },
    });

    const { result } = renderHook(() => useGeolocation());

    for (const [code, expected] of [
      [1, 'PERMISSION_DENIED'],
      [2, 'POSITION_UNAVAILABLE'],
      [3, 'TIMEOUT'],
    ] as const) {
      act(() => {
        result.current.requestLocation();
        errorCb?.({ code, message: 'err', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      });
      expect(result.current.errorCode).toBe(expected);
    }

    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false });
    act(() => {
      result.current.requestLocation();
    });
    expect(result.current.errorCode).toBe('INSECURE_CONTEXT');

    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined });
    act(() => {
      result.current.requestLocation();
    });
    expect(result.current.errorCode).toBe('UNSUPPORTED');
  });

  it('clears active watch on unmount', () => {
    const clearWatch = vi.fn();
    const watchPosition = vi.fn(() => 99);
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { watchPosition, clearWatch },
    });

    const { result, unmount } = renderHook(() => useGeolocation());
    act(() => {
      result.current.requestLocation();
    });
    unmount();
    expect(clearWatch).toHaveBeenCalledWith(99);
  });
});
