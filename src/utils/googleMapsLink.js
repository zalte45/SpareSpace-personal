/**
 * Frontend Google Maps URL validator and coordinate extractor.
 * Mirrors the backend allowlist and never accepts unsupported domains or arbitrary URLs.
 */

export const APPROVED_GOOGLE_MAPS_HOSTS = new Set([
  "google.com",
  "www.google.com",
  "maps.google.com",
  "google.co.in",
  "www.google.co.in",
  "maps.google.co.in",
  "maps.app.goo.gl",
  "goo.gl",
]);

export const SHORTENED_MAPS_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

export const UNEXTRACTABLE_LINK_MESSAGE =
  "Coordinates could not be extracted from this link. Please open Google Maps, select the exact location and share a coordinate-containing link.";

function isValidLatLng(lat, lng) {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === "number" &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

export function validateGoogleMapsUrl(rawUrl) {
  if (typeof rawUrl !== "string") {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Please paste a valid Google Maps link.",
    };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Please paste your Google Maps location link first.",
    };
  }

  if (trimmed.length > 2048) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "The provided link is too long.",
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Invalid URL format. Please paste a full link starting with https://.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Only HTTP/HTTPS Google Maps links are supported.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Links containing credentials are not allowed.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!APPROVED_GOOGLE_MAPS_HOSTS.has(host)) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error:
        "Unsupported link domain. Please share a link directly from Google Maps (google.com/maps, maps.google.com, or maps.app.goo.gl).",
    };
  }

  if (host === "goo.gl" && !parsed.pathname.toLowerCase().startsWith("/maps")) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Only Google Maps shortened links are supported.",
    };
  }

  if (
    (host === "google.com" ||
      host === "www.google.com" ||
      host === "google.co.in" ||
      host === "www.google.co.in") &&
    !parsed.pathname.toLowerCase().startsWith("/maps")
  ) {
    return {
      valid: false,
      parsed: null,
      isShortened: false,
      error: "Please paste a Google Maps location link (starting with google.com/maps).",
    };
  }

  return {
    valid: true,
    parsed,
    isShortened: SHORTENED_MAPS_HOSTS.has(host),
    error: null,
  };
}

function parseCoordinatePair(rawValue) {
  if (!rawValue) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(rawValue);
  } catch {
    decoded = rawValue;
  }

  const match = decoded.match(/(?:loc:\s*)?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatLng(lat, lng)) return null;

  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  };
}

export function extractCoordsFromGoogleMapsUrl(rawUrl) {
  const check = validateGoogleMapsUrl(rawUrl);
  if (!check.valid || !check.parsed) {
    return {
      ok: false,
      isShortened: false,
      latitude: null,
      longitude: null,
      error: check.error,
    };
  }

  const parsed = check.parsed;
  let fullUrl;
  try {
    fullUrl = decodeURIComponent(parsed.href);
  } catch {
    fullUrl = parsed.href;
  }

  // 1. Place data pin (!3dLAT!4dLNG)
  const dataPinMatch = fullUrl.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (dataPinMatch) {
    const lat = Number(dataPinMatch[1]);
    const lng = Number(dataPinMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        ok: true,
        isShortened: false,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        error: null,
      };
    }
  }

  // 2. Query params (?q=, ?ll=, ?query=, ?destination=, ?center=)
  for (const key of ["q", "query", "ll", "destination", "center"]) {
    const value = parsed.searchParams.get(key);
    if (value) {
      const coords = parseCoordinatePair(value);
      if (coords) {
        return {
          ok: true,
          isShortened: false,
          latitude: coords.latitude,
          longitude: coords.longitude,
          error: null,
        };
      }
    }
  }

  // 3. Path viewport/pin (/@lat,lng,17z)
  const atMatch = fullUrl.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        ok: true,
        isShortened: false,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        error: null,
      };
    }
  }

  // 4. Direct /maps/search/lat,lng or /maps/place/lat,lng
  const pathMatch = fullUrl.match(
    /\/maps\/(?:search|dir\/[^/]*|place)\/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i
  );
  if (pathMatch) {
    const lat = Number(pathMatch[1]);
    const lng = Number(pathMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        ok: true,
        isShortened: false,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        error: null,
      };
    }
  }

  if (check.isShortened) {
    return {
      ok: false,
      isShortened: true,
      latitude: null,
      longitude: null,
      error: null,
    };
  }

  return {
    ok: false,
    isShortened: false,
    latitude: null,
    longitude: null,
    error: UNEXTRACTABLE_LINK_MESSAGE,
  };
}
