export const SESSION_SEARCH_CENTER_KEY = "sparespace_search_center_v1";

/**
 * Formats straight-line distance cleanly for listing cards & map popups.
 * Examples: "350 m away", "1.2 km away", "4.8 km away"
 */
export function formatDistance(distanceMeters, distanceKm) {
  const meters =
    distanceMeters !== undefined && distanceMeters !== null
      ? Number(distanceMeters)
      : distanceKm !== undefined && distanceKm !== null
      ? Number(distanceKm) * 1000
      : NaN;

  if (!Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) {
    const roundedMeters = Math.max(10, Math.round(meters / 10) * 10);
    return `${roundedMeters} m away`;
  }
  const km = meters / 1000;
  return `${km.toFixed(1)} km away`;
}

function isValidSearchCenter(obj) {
  if (!obj || typeof obj !== "object") return false;
  const lat = Number(obj.lat ?? obj.latitude);
  const lng = Number(obj.lng ?? obj.longitude);
  return (
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Persists only the renter's selected searchCenter in sessionStorage
 * (automatically cleared when the browser tab/session ends; never stored in DB).
 */
export function saveSessionSearchCenter(searchCenter) {
  if (typeof sessionStorage === "undefined") return;
  try {
    if (!searchCenter || !isValidSearchCenter(searchCenter)) {
      sessionStorage.removeItem(SESSION_SEARCH_CENTER_KEY);
      return;
    }
    const payload = {
      lat: Number(searchCenter.lat ?? searchCenter.latitude),
      lng: Number(searchCenter.lng ?? searchCenter.longitude),
      label: String(searchCenter.label || "Selected location"),
      source: String(searchCenter.source || "manual_search"),
    };
    sessionStorage.setItem(SESSION_SEARCH_CENTER_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function loadSessionSearchCenter() {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SESSION_SEARCH_CENTER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isValidSearchCenter(parsed)) {
      sessionStorage.removeItem(SESSION_SEARCH_CENTER_KEY);
      return null;
    }
    return {
      lat: Number(parsed.lat ?? parsed.latitude),
      lng: Number(parsed.lng ?? parsed.longitude),
      label: String(parsed.label || "Selected location"),
      source: String(parsed.source || "manual_search"),
    };
  } catch {
    return null;
  }
}

export function clearSessionSearchCenter() {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(SESSION_SEARCH_CENTER_KEY);
  } catch {
    // Ignore
  }
}
