// Delivery ETA = dish prep time + distance-based travel time.

export const RIDER_KMPH = 20; // average city riding speed
export const HANDOVER_MINUTES = 5; // pickup + handover at the door
export const MAX_TRAVEL_MINUTES = 90;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function travelMinutes(distanceKm: number): number {
  return Math.min(MAX_TRAVEL_MINUTES, Math.ceil(HANDOVER_MINUTES + (distanceKm / RIDER_KMPH) * 60));
}

export function etaMinutes(prepMinutes: number, distanceKm: number): number {
  return prepMinutes + travelMinutes(distanceKm);
}

export const round1 = (n: number) => Math.round(n * 10) / 10;
