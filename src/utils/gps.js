export const MAX_GPS_ACCURACY_METERS = 50;
export const GPS_WATCH_DURATION_MS = 35000; // 35s window (within 30–45s requirement)

export const LOCATION_SOURCES = {
  BROWSER_GPS: "browser_gps",
  GOOGLE_MAPS_LINK: "google_maps_link",
};

export const GPS_ERROR_CODES = {
  UNSUPPORTED: "UNSUPPORTED",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  POSITION_UNAVAILABLE: "POSITION_UNAVAILABLE",
  TIMEOUT: "TIMEOUT",
  POOR_ACCURACY: "POOR_ACCURACY",
  INVALID_COORDS: "INVALID_COORDS",
  CANCELLED: "CANCELLED",
};

export function getLocationSource(location) {
  if (!location || typeof location !== "object") return null;
  if (location.locationSource === LOCATION_SOURCES.GOOGLE_MAPS_LINK) {
    return LOCATION_SOURCES.GOOGLE_MAPS_LINK;
  }
  if (location.locationSource === LOCATION_SOURCES.BROWSER_GPS) {
    return LOCATION_SOURCES.BROWSER_GPS;
  }
  // Legacy drafts before locationSource existed: treat valid accuracy as browser_gps
  if (location.accuracy !== null && location.accuracy !== undefined) {
    return LOCATION_SOURCES.BROWSER_GPS;
  }
  return null;
}

/**
 * Checks whether a captured/submitted location object satisfies requirements
 * for listing submission:
 * - browser_gps: valid coords, accuracy <= 50m, valid timestamp
 * - google_maps_link: valid coords, valid timestamp (accuracy MUST be null/optional)
 */
export function isValidGpsCapture(gps) {
  if (!gps || typeof gps !== "object") return false;
  const lat = Number(gps.latitude);
  const lng = Number(gps.longitude);
  if (
    gps.latitude === null ||
    gps.latitude === undefined ||
    gps.latitude === "" ||
    gps.longitude === null ||
    gps.longitude === undefined ||
    gps.longitude === ""
  ) {
    return false;
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return false;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return false;
  if (!gps.capturedAt || Number.isNaN(new Date(gps.capturedAt).getTime())) return false;

  const source = getLocationSource(gps);
  if (source === LOCATION_SOURCES.GOOGLE_MAPS_LINK) {
    return true;
  }

  if (source === LOCATION_SOURCES.BROWSER_GPS) {
    const acc = Number(gps.accuracy);
    if (!Number.isFinite(acc) || acc <= 0 || acc > MAX_GPS_ACCURACY_METERS) return false;
    return true;
  }

  return false;
}

export function isGpsVerifiedCapture(gps) {
  return (
    isValidGpsCapture(gps) &&
    getLocationSource(gps) === LOCATION_SOURCES.BROWSER_GPS
  );
}

export function isConfirmedGpsCapture(gps) {
  return isValidGpsCapture(gps) && Boolean(gps.confirmed);
}

export function getLocationStatusMeta(gps) {
  if (!isValidGpsCapture(gps)) {
    return {
      status: "required",
      label: "Required",
      methodLabel: "Not captured",
      isGpsVerified: false,
    };
  }
  const source = getLocationSource(gps);
  if (source === LOCATION_SOURCES.GOOGLE_MAPS_LINK) {
    return {
      status: "submitted",
      label: "Location Submitted",
      methodLabel: "Google Maps Link",
      isGpsVerified: false,
    };
  }
  return {
    status: "verified",
    label: "GPS Verified",
    methodLabel: "Browser GPS",
    isGpsVerified: true,
  };
}

export function getGeolocationErrorMessage(error) {
  if (!error) {
    return {
      code: GPS_ERROR_CODES.POSITION_UNAVAILABLE,
      message: "Unable to detect your location. Please try again.",
    };
  }

  switch (error.code) {
    case 1:
      return {
        code: GPS_ERROR_CODES.PERMISSION_DENIED,
        message:
          "Location permission was denied. Please enable location access in your browser settings and retry while at the storage space.",
      };
    case 2:
      return {
        code: GPS_ERROR_CODES.POSITION_UNAVAILABLE,
        message:
          "Location information is unavailable right now. Move near an open area or check that GPS/Location Services are enabled on your device.",
      };
    case 3:
      return {
        code: GPS_ERROR_CODES.TIMEOUT,
        message:
          "Location request timed out. Please retry from a spot with better GPS signal.",
      };
    default:
      return {
        code: GPS_ERROR_CODES.POSITION_UNAVAILABLE,
        message: error.message || "Failed to capture location. Please try again.",
      };
  }
}

function normalizePosition(position) {
  const coords = position?.coords;
  const latitude = Number(coords?.latitude);
  const longitude = Number(coords?.longitude);
  const accuracy = Number(coords?.accuracy);
  const capturedAt = new Date(position?.timestamp || Date.now()).toISOString();

  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180 ||
    !Number.isFinite(accuracy) ||
    accuracy <= 0
  ) {
    return null;
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    accuracy: Number(accuracy.toFixed(1)),
    capturedAt,
    locationSource: LOCATION_SOURCES.BROWSER_GPS,
  };
}

function buildPoorAccuracyError(reading, maxAccuracy) {
  return {
    code: GPS_ERROR_CODES.POOR_ACCURACY,
    accuracy: reading.accuracy,
    latitude: reading.latitude,
    longitude: reading.longitude,
    capturedAt: reading.capturedAt,
    message: `GPS accuracy is ±${Math.round(
      reading.accuracy
    )}m, which is worse than the required ${maxAccuracy}m. Please move closer to an open entrance or enable precise location and retry.`,
  };
}

/**
 * Captures browser GPS using high-accuracy options (enableHighAccuracy: true,
 * maximumAge: 0). When watchPosition is available, collects multiple readings
 * for up to `maxDurationMs` (default 35s), tracking the most accurate reading
 * and resolving immediately once accuracy <= maxAccuracy (50m).
 * Falls back to single getCurrentPosition when a mock/browser lacks watchPosition.
 */
export function captureCurrentGpsPosition({
  maxAccuracy = MAX_GPS_ACCURACY_METERS,
  timeout = 15000,
  maxDurationMs = GPS_WATCH_DURATION_MS,
  onProgress = null,
  signal = null,
  geolocation = typeof navigator !== "undefined" ? navigator.geolocation : null,
} = {}) {
  return new Promise((resolve, reject) => {
    if (!geolocation || (typeof geolocation.watchPosition !== "function" && typeof geolocation.getCurrentPosition !== "function")) {
      reject({
        code: GPS_ERROR_CODES.UNSUPPORTED,
        message:
          "Your browser does not support GPS geolocation. Please use a modern browser or paste a Google Maps link instead.",
      });
      return;
    }

    if (signal?.aborted) {
      reject({
        code: GPS_ERROR_CODES.CANCELLED,
        message: "Location capture was cancelled.",
      });
      return;
    }

    // Fallback when watchPosition is not implemented (e.g. legacy mock tests)
    if (typeof geolocation.watchPosition !== "function") {
      geolocation.getCurrentPosition(
        (position) => {
          const reading = normalizePosition(position);
          if (!reading) {
            reject({
              code: GPS_ERROR_CODES.INVALID_COORDS,
              message: "Received invalid GPS coordinates from your device. Please retry.",
            });
            return;
          }
          if (reading.accuracy > maxAccuracy) {
            reject(buildPoorAccuracyError(reading, maxAccuracy));
            return;
          }
          resolve(reading);
        },
        (geoError) => {
          reject(getGeolocationErrorMessage(geoError));
        },
        {
          enableHighAccuracy: true,
          timeout,
          maximumAge: 0,
        }
      );
      return;
    }

    let settled = false;
    let watchId = null;
    let timerId = null;
    let bestReading = null;
    let lastError = null;
    let readingsCount = 0;
    const startedAt = Date.now();

    const cleanup = () => {
      if (watchId !== null && typeof geolocation.clearWatch === "function") {
        geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (signal && onAbort) {
        signal.removeEventListener("abort", onAbort);
      }
    };

    const finishSuccess = (reading) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(reading);
    };

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const onAbort = () => {
      finishError({
        code: GPS_ERROR_CODES.CANCELLED,
        message: "Location capture was cancelled.",
      });
    };

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }

    timerId = setTimeout(() => {
      if (bestReading) {
        if (bestReading.accuracy <= maxAccuracy) {
          finishSuccess(bestReading);
        } else {
          finishError(buildPoorAccuracyError(bestReading, maxAccuracy));
        }
      } else if (lastError) {
        finishError(lastError);
      } else {
        finishError({
          code: GPS_ERROR_CODES.TIMEOUT,
          message:
            "Location request timed out before achieving an accurate GPS fix. Please retry from a spot with better GPS signal.",
        });
      }
    }, maxDurationMs);

    watchId = geolocation.watchPosition(
      (position) => {
        if (settled) return;
        const reading = normalizePosition(position);
        if (!reading) return;

        readingsCount += 1;
        if (!bestReading || reading.accuracy < bestReading.accuracy) {
          bestReading = reading;
        }

        if (typeof onProgress === "function") {
          onProgress({
            accuracy: reading.accuracy,
            bestAccuracy: bestReading.accuracy,
            elapsedMs: Date.now() - startedAt,
            readingsCount,
          });
        }

        if (bestReading.accuracy <= maxAccuracy) {
          finishSuccess(bestReading);
        }
      },
      (geoError) => {
        if (settled) return;
        const mapped = getGeolocationErrorMessage(geoError);
        // Immediately stop on permission denied
        if (mapped.code === GPS_ERROR_CODES.PERMISSION_DENIED) {
          finishError(mapped);
          return;
        }
        // Record error and allow watch to keep trying until maxDurationMs
        lastError = mapped;
      },
      {
        enableHighAccuracy: true,
        timeout,
        maximumAge: 0,
      }
    );
  });
}

export function formatCapturedTime(isoString) {
  if (!isoString) return "N/A";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatApproximateLocation(listing) {
  if (!listing) return "Approximate location unavailable";
  if (listing.approximateLocation?.label) {
    return listing.approximateLocation.label;
  }
  const parts = [listing.city, listing.state].filter(Boolean);
  return parts.join(", ") || "Approximate location";
}
