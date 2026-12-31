export const MAX_GPS_ACCURACY_METERS = 50;

export const GPS_ERROR_CODES = {
  UNSUPPORTED: "UNSUPPORTED",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  POSITION_UNAVAILABLE: "POSITION_UNAVAILABLE",
  TIMEOUT: "TIMEOUT",
  POOR_ACCURACY: "POOR_ACCURACY",
  INVALID_COORDS: "INVALID_COORDS",
};

/**
 * Checks whether a captured GPS location object satisfies all requirements
 * for listing submission (valid coords, accuracy <= 50m, timestamp, confirmed).
 */
export function isValidGpsCapture(gps) {
  if (!gps || typeof gps !== "object") return false;
  const lat = Number(gps.latitude);
  const lng = Number(gps.longitude);
  const acc = Number(gps.accuracy);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return false;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return false;
  if (!Number.isFinite(acc) || acc <= 0 || acc > MAX_GPS_ACCURACY_METERS) return false;
  if (!gps.capturedAt || Number.isNaN(new Date(gps.capturedAt).getTime())) return false;
  return true;
}

export function isConfirmedGpsCapture(gps) {
  return isValidGpsCapture(gps) && Boolean(gps.confirmed);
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

/**
 * Wraps navigator.geolocation.getCurrentPosition() with high-accuracy options
 * and returns a normalized serializable result or structured error.
 */
export function captureCurrentGpsPosition({
  maxAccuracy = MAX_GPS_ACCURACY_METERS,
  timeout = 15000,
  geolocation = typeof navigator !== "undefined" ? navigator.geolocation : null,
} = {}) {
  return new Promise((resolve, reject) => {
    if (!geolocation || typeof geolocation.getCurrentPosition !== "function") {
      reject({
        code: GPS_ERROR_CODES.UNSUPPORTED,
        message:
          "Your browser does not support GPS geolocation. Please use a modern browser with location services enabled.",
      });
      return;
    }

    geolocation.getCurrentPosition(
      (position) => {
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
          reject({
            code: GPS_ERROR_CODES.INVALID_COORDS,
            message: "Received invalid GPS coordinates from your device. Please retry.",
          });
          return;
        }

        if (accuracy > maxAccuracy) {
          reject({
            code: GPS_ERROR_CODES.POOR_ACCURACY,
            accuracy,
            latitude,
            longitude,
            capturedAt,
            message: `GPS accuracy is ±${Math.round(
              accuracy
            )}m, which is worse than the required ${maxAccuracy}m. Please move closer to an open entrance or enable precise location and retry.`,
          });
          return;
        }

        resolve({
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
          accuracy: Number(accuracy.toFixed(1)),
          capturedAt,
        });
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
