import { setOptions, importLibrary } from "@googlemaps/js-api-loader";

export const GEOCODING_V4_BASE_URL = "https://geocode.googleapis.com/v4";
export const GEOCODING_V4_FORWARD_FIELDS = "results.location,results.formattedAddress";
export const GEOCODING_V4_REVERSE_FIELDS = "results.formattedAddress,results.addressComponents";

let loadPromise = null;
let optionsConfigured = false;

export function getGoogleMapsApiKey() {
  if (typeof import.meta === "undefined") return "";
  return String(import.meta.env?.VITE_GOOGLE_MAPS_API_KEY || "").trim();
}

export function getGoogleMapsMapId() {
  if (typeof import.meta === "undefined") return "";
  return String(import.meta.env?.VITE_GOOGLE_MAPS_MAP_ID || "").trim();
}

export function isGoogleMapsConfigured() {
  return Boolean(getGoogleMapsApiKey());
}

/**
 * Loads Google Maps JavaScript API libraries once using environment config.
 * Compatible with Google's no-cost Maps Demo Key (does NOT load the legacy
 * Geocoding API v3 JS service). Never hardcodes keys and never silently falls
 * back to another provider.
 */
export async function loadGoogleMaps() {
  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    throw new Error(
      "Google Maps API key is missing. Set VITE_GOOGLE_MAPS_API_KEY in your .env file to use Google Maps (supports Google's no-cost Maps Demo Key)."
    );
  }

  if (loadPromise) {
    return loadPromise;
  }

  if (!optionsConfigured) {
    setOptions({
      key: apiKey,
      v: "weekly",
    });
    optionsConfigured = true;
  }

  loadPromise = Promise.all([
    importLibrary("maps"),
    importLibrary("core"),
  ])
    .then(([mapsLib, coreLib]) => ({
      maps: mapsLib,
      core: coreLib,
    }))
    .catch((err) => {
      loadPromise = null;
      throw err;
    });

  return loadPromise;
}

export function buildGeocodingV4Headers(apiKey, fieldMask) {
  return {
    "X-Goog-Api-Key": apiKey,
    "X-Goog-FieldMask": fieldMask,
  };
}

export function buildGeocodingV4AddressUrl(query, regionCode = "IN", languageCode = "en") {
  const encodedQuery = encodeURIComponent(String(query || "").trim());
  const params = new URLSearchParams();
  if (regionCode) params.set("regionCode", regionCode);
  if (languageCode) params.set("languageCode", languageCode);
  const qs = params.toString();
  return `${GEOCODING_V4_BASE_URL}/geocode/address/${encodedQuery}${qs ? `?${qs}` : ""}`;
}

export function buildGeocodingV4LocationUrl(lat, lng, languageCode = "en") {
  const coords = `${Number(lat)},${Number(lng)}`;
  const params = new URLSearchParams();
  if (languageCode) params.set("languageCode", languageCode);
  const qs = params.toString();
  return `${GEOCODING_V4_BASE_URL}/geocode/location/${encodeURIComponent(coords)}${qs ? `?${qs}` : ""}`;
}

export function parseGeocodingV4ForwardResult(data, fallbackQuery) {
  const first = data?.results?.[0];
  const lat = first?.location?.latitude;
  const lng = first?.location?.longitude;

  if (typeof lat !== "number" || !Number.isFinite(lat) || typeof lng !== "number" || !Number.isFinite(lng)) {
    throw new Error(
      `No location found for "${fallbackQuery}". Try a more specific locality or pincode.`
    );
  }

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    label: first.formattedAddress || fallbackQuery,
  };
}

export function parseGeocodingV4ReverseResult(data, lat, lng) {
  const fallback = `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;
  const address = data?.results?.[0]?.formattedAddress;
  return typeof address === "string" && address.trim() ? address.trim() : fallback;
}

function getComponentText(components, preferredType) {
  if (!Array.isArray(components)) return "";
  const match = components.find(
    (c) => Array.isArray(c?.types) && c.types.includes(preferredType)
  );
  const text = match?.longText || match?.long_name || match?.shortText || match?.short_name || "";
  return String(text).trim();
}

/**
 * Maps Google Geocoding API v4 addressComponents to SpareSpace's address fields.
 * Carefully handles Indian addresses (subpremise, route, sublocality, locality,
 * administrative_area_level_3 district, administrative_area_level_1 state, postal_code).
 * Missing components are left empty — never fabricated.
 */
export function parseAddressComponents(addressComponents = []) {
  if (!Array.isArray(addressComponents) || addressComponents.length === 0) {
    return { street: "", city: "", state: "", pincode: "" };
  }

  const city =
    getComponentText(addressComponents, "locality") ||
    getComponentText(addressComponents, "postal_town") ||
    getComponentText(addressComponents, "administrative_area_level_3") ||
    getComponentText(addressComponents, "administrative_area_level_2") ||
    getComponentText(addressComponents, "sublocality_level_1") ||
    "";

  const state = getComponentText(addressComponents, "administrative_area_level_1") || "";
  const rawPostal = getComponentText(addressComponents, "postal_code") || "";
  const pincode = rawPostal.replace(/\D/g, "").slice(0, 6);

  const streetCandidates = [
    getComponentText(addressComponents, "subpremise"),
    getComponentText(addressComponents, "premise"),
    getComponentText(addressComponents, "street_number"),
    getComponentText(addressComponents, "route"),
    getComponentText(addressComponents, "sublocality_level_3"),
    getComponentText(addressComponents, "sublocality_level_2"),
    getComponentText(addressComponents, "sublocality_level_1"),
  ];

  // If sublocality_level_1 was used only as the city fallback, don't duplicate it in street
  const normalizedCity = city.toLowerCase();
  const normalizedState = state.toLowerCase();
  const seen = new Set();
  const streetParts = [];

  for (const part of streetCandidates) {
    const clean = String(part || "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key) || key === normalizedCity || key === normalizedState) {
      continue;
    }
    seen.add(key);
    streetParts.push(clean);
  }

  return {
    street: streetParts.join(", "),
    city,
    state,
    pincode,
  };
}

function findBestReverseResult(results) {
  if (!Array.isArray(results) || results.length === 0) return null;
  // Prefer the first result that includes addressComponents
  return results.find((r) => Array.isArray(r?.addressComponents) && r.addressComponents.length > 0) || results[0];
}

function scrubKey(message, apiKey) {
  const text = String(message || "");
  return apiKey ? text.split(apiKey).join("[REDACTED]") : text;
}

export function formatGeocodingV4Error(status, payload, apiKey = "") {
  const rawMessage = payload?.error?.message || "";
  const safeMessage = scrubKey(rawMessage, apiKey);

  if (status === 429) {
    return "Daily Google Maps Demo Key quota reached for geocoding. Please try again tomorrow or pick a pin on the map.";
  }
  if (status === 401 || status === 403) {
    return safeMessage || "Google Geocoding API v4 rejected the request. Check VITE_GOOGLE_MAPS_API_KEY configuration and allowed domains.";
  }
  if (status === 400) {
    return safeMessage || "Invalid location search query. Try another locality, city, or pincode.";
  }
  return safeMessage || `Location lookup failed (HTTP ${status}).`;
}

/**
 * Geocodes a locality, area, city, or pincode query via Geocoding API v4.
 * Uses X-Goog-Api-Key and X-Goog-FieldMask headers (works with Maps Demo Key).
 */
export async function geocodeLocationQuery(query, options = {}) {
  const trimmed = String(query || "").trim();
  if (!trimmed) {
    throw new Error("Please enter a locality, area, city, or pincode.");
  }

  const apiKey = options.apiKey !== undefined ? String(options.apiKey).trim() : getGoogleMapsApiKey();
  if (!apiKey) {
    throw new Error(
      "Google Maps API key is missing. Set VITE_GOOGLE_MAPS_API_KEY in your .env file to search by locality or pincode."
    );
  }

  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    throw new Error("Fetch API is unavailable in this environment.");
  }

  const url = buildGeocodingV4AddressUrl(trimmed, options.regionCode || "IN", options.languageCode || "en");
  const response = await fetchImpl(url, {
    method: "GET",
    headers: buildGeocodingV4Headers(apiKey, GEOCODING_V4_FORWARD_FIELDS),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(formatGeocodingV4Error(response.status, data, apiKey));
  }

  return parseGeocodingV4ForwardResult(data, trimmed);
}

/**
 * Reverse geocodes coordinates via Geocoding API v4 and returns structured
 * address fields ({ street, city, state, pincode }) plus formattedAddress.
 * Never throws: on failure returns { ok: false, address: empty, error }.
 */
export async function reverseGeocodeDetails(lat, lng, options = {}) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  const emptyAddress = { street: "", city: "", state: "", pincode: "" };

  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    return {
      ok: false,
      formattedAddress: "",
      address: emptyAddress,
      error: "Invalid coordinates for address lookup.",
    };
  }

  const fallbackLabel = `${latNum.toFixed(4)}, ${lngNum.toFixed(4)}`;
  const apiKey = options.apiKey !== undefined ? String(options.apiKey).trim() : getGoogleMapsApiKey();
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  if (!apiKey || typeof fetchImpl !== "function") {
    return {
      ok: false,
      formattedAddress: fallbackLabel,
      address: emptyAddress,
      error: "Automatic address lookup is unavailable. Please enter the address manually.",
    };
  }

  try {
    const url = buildGeocodingV4LocationUrl(latNum, lngNum, options.languageCode || "en");
    const response = await fetchImpl(url, {
      method: "GET",
      headers: buildGeocodingV4Headers(apiKey, GEOCODING_V4_REVERSE_FIELDS),
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        formattedAddress: fallbackLabel,
        address: emptyAddress,
        error: formatGeocodingV4Error(response.status, data, apiKey),
      };
    }

    const best = findBestReverseResult(data?.results);
    if (!best) {
      return {
        ok: false,
        formattedAddress: fallbackLabel,
        address: emptyAddress,
        error: "No address details were found for these coordinates. Please enter the address manually.",
      };
    }

    const address = parseAddressComponents(best.addressComponents);
    return {
      ok: true,
      formattedAddress: best.formattedAddress || fallbackLabel,
      address,
      error: null,
    };
  } catch {
    return {
      ok: false,
      formattedAddress: fallbackLabel,
      address: emptyAddress,
      error: "Unable to detect address automatically right now. Your coordinates were kept — please enter the address manually.",
    };
  }
}

/**
 * Reverse geocodes a manually picked map pin into a readable area label
 * via Geocoding API v4. Falls back to formatted coordinates on any failure.
 */
export async function reverseGeocodeCoords(lat, lng, options = {}) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    return `${String(lat)}, ${String(lng)}`;
  }

  const fallback = `${latNum.toFixed(4)}, ${lngNum.toFixed(4)}`;
  const details = await reverseGeocodeDetails(latNum, lngNum, options);
  return details.ok && details.formattedAddress ? details.formattedAddress : fallback;
}
