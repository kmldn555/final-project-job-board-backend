// [BE] src/utils/geo.ts
// Perhitungan jarak memakai formula haversine. Remote tidak diperlakukan
// khusus: selama lowongan punya koordinat, jaraknya tetap dihitung dan ikut
// tersaring oleh radius seperti lowongan on-site.
const EARTH_RADIUS_KM = 6371;
const KM_PER_DEGREE_LAT = 111.32;

export type Coordinates = { latitude: number; longitude: number };

export type BoundingBox = {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
};

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export const haversineKm = (from: Coordinates, to: Coordinates): number => {
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);

  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
};

/**
 * Kotak pembatas kasar untuk memangkas kandidat di database sebelum jarak
 * sebenarnya dihitung. Hasil bounding box selalu superset dari hasil radius.
 */
export const buildBoundingBox = (
  center: Coordinates,
  radiusKm: number,
): BoundingBox => {
  const latitudeDelta = radiusKm / KM_PER_DEGREE_LAT;
  const longitudeScale = Math.max(
    0.01,
    Math.cos(toRadians(center.latitude)),
  );
  const longitudeDelta = radiusKm / (KM_PER_DEGREE_LAT * longitudeScale);

  return {
    minLatitude: center.latitude - latitudeDelta,
    maxLatitude: center.latitude + latitudeDelta,
    minLongitude: center.longitude - longitudeDelta,
    maxLongitude: center.longitude + longitudeDelta,
  };
};

export const roundDistanceKm = (distanceKm: number): number =>
  Math.round(distanceKm * 10) / 10;
