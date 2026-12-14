export interface HotspotPoint {
  lat: number;
  lng: number;
  intensity: number;
  count: number;
  wardName: string;
  categoryName: string;
}

export interface HeatCircleSpec {
  id: string;
  center: { lat: number; lng: number };
  radiusMeters: number;
  fillColor: string;
  fillOpacity: number;
  strokeOpacity: number;
}

/**
 * Pure intensity-to-rings mapper replacing WebGL/deck.gl for lightweight
 * thermal hotspot overlays over Google Maps without heavy shader bundles.
 */
export function buildHeatmapCircles(points: HotspotPoint[]): HeatCircleSpec[] {
  const circles: HeatCircleSpec[] = [];

  points.forEach((pt, idx) => {
    const clampedIntensity = Math.max(0.15, Math.min(1, pt.intensity || 0.5));
    const baseRadius = 320 + Math.min(pt.count, 30) * 28;
    const isHigh = clampedIntensity >= 0.8;
    const isMedium = clampedIntensity >= 0.65;

    const coreColor = isHigh ? '#DC2626' : isMedium ? '#EA580C' : '#D97706';
    const outerColor = isHigh ? '#F97316' : '#F59E0B';

    // Outer ambient heat halo
    circles.push({
      id: `heat-outer-${idx}`,
      center: { lat: pt.lat, lng: pt.lng },
      radiusMeters: Math.round(baseRadius * 1.65),
      fillColor: outerColor,
      fillOpacity: 0.14 * clampedIntensity,
      strokeOpacity: 0,
    });

    // Mid thermal ring
    circles.push({
      id: `heat-mid-${idx}`,
      center: { lat: pt.lat, lng: pt.lng },
      radiusMeters: Math.round(baseRadius),
      fillColor: coreColor,
      fillOpacity: 0.24 * clampedIntensity,
      strokeOpacity: 0,
    });

    // Focused core hotspot
    circles.push({
      id: `heat-core-${idx}`,
      center: { lat: pt.lat, lng: pt.lng },
      radiusMeters: Math.round(baseRadius * 0.45),
      fillColor: coreColor,
      fillOpacity: 0.36 * clampedIntensity,
      strokeOpacity: 0.35,
    });
  });

  return circles;
}
