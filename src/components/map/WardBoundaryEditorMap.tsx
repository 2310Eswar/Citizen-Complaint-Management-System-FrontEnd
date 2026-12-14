import React from 'react';
import { AppMap, AppMapGeoJsonLayer, AppMapPin, type LatLngLiteral } from './AppMap';
import type { GeoJsonMultiPolygon, WardCorner } from '@/utils/wardGeoJson';

export interface WardBoundaryEditorMapProps {
  center: LatLngLiteral;
  zoom?: number;
  markedPoint: WardCorner | null;
  previewBoundary: GeoJsonMultiPolygon | null;
  onMarkPoint: (lat: number, lng: number) => void;
}

export const WardBoundaryEditorMap: React.FC<WardBoundaryEditorMapProps> = ({
  center,
  zoom = 13,
  markedPoint,
  previewBoundary,
  onMarkPoint,
}) => {
  return (
    <AppMap
      center={center}
      zoom={zoom}
      interactive
      heightClassName="h-60"
      ariaLabel="Interactive map to mark ward address and preview ward box"
      onClick={onMarkPoint}
    >
      {previewBoundary?.coordinates && (
        <AppMapGeoJsonLayer geometry={previewBoundary} label="Ward area box" />
      )}
      {markedPoint && (
        <AppMapPin
          position={markedPoint}
          draggable
          title={`Marked area (${markedPoint.lat.toFixed(5)}, ${markedPoint.lng.toFixed(5)})`}
          onDragEnd={onMarkPoint}
        />
      )}
    </AppMap>
  );
};

export default WardBoundaryEditorMap;
