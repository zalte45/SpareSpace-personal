import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  captureCurrentGpsPosition,
  isValidGpsCapture,
  isConfirmedGpsCapture,
  isGpsVerifiedCapture,
  getLocationStatusMeta,
  LOCATION_SOURCES,
} from "../src/utils/gps.js";

import {
  validateGoogleMapsUrl,
  extractCoordsFromGoogleMapsUrl,
} from "../src/utils/googleMapsLink.js";

import {
  parseAddressComponents,
  reverseGeocodeDetails,
} from "../src/lib/googleMapsLoader.js";

import formReducer, {
  setGpsLocation,
  confirmGpsLocation,
  clearGpsLocation,
  loadDraft,
  resetForm,
} from "../src/redux/features/Form/formSlice.js";

describe("Dual Location Capture, Google Maps Link & Auto Address Detection", () => {
  test("1. Multi-reading watchPosition picks best accuracy and resolves when <= 50m", async () => {
    const progressEvents = [];
    let cleared = false;

    const mockGeo = {
      watchPosition(onSuccess) {
        setTimeout(() => onSuccess({ coords: { latitude: 18.51, longitude: 73.81, accuracy: 180 }, timestamp: 1700000000000 }), 5);
        setTimeout(() => onSuccess({ coords: { latitude: 18.52, longitude: 73.82, accuracy: 85 }, timestamp: 1700000001000 }), 12);
        setTimeout(() => onSuccess({ coords: { latitude: 18.5539, longitude: 73.9476, accuracy: 24.4 }, timestamp: 1700000002000 }), 20);
        return 7;
      },
      clearWatch(id) {
        assert.equal(id, 7);
        cleared = true;
      },
    };

    const result = await captureCurrentGpsPosition({
      geolocation: mockGeo,
      maxAccuracy: 50,
      maxDurationMs: 200,
      onProgress: (info) => progressEvents.push(info),
    });

    assert.equal(result.latitude, 18.5539);
    assert.equal(result.longitude, 73.9476);
    assert.equal(result.accuracy, 24.4);
    assert.equal(result.locationSource, LOCATION_SOURCES.BROWSER_GPS);
    assert.equal(cleared, true);
    assert.equal(progressEvents.length, 3);
    assert.equal(progressEvents[1].bestAccuracy, 85);
  });

  test("2. Multi-reading watchPosition rejects with best POOR_ACCURACY reading on window expiry", async () => {
    let cleared = false;
    const mockGeo = {
      watchPosition(onSuccess) {
        setTimeout(() => onSuccess({ coords: { latitude: 18.51, longitude: 73.81, accuracy: 220 }, timestamp: 1700000000000 }), 5);
        setTimeout(() => onSuccess({ coords: { latitude: 18.52, longitude: 73.82, accuracy: 78 }, timestamp: 1700000001000 }), 12);
        return 9;
      },
      clearWatch(id) {
        assert.equal(id, 9);
        cleared = true;
      },
    };

    await assert.rejects(
      () => captureCurrentGpsPosition({ geolocation: mockGeo, maxAccuracy: 50, maxDurationMs: 60 }),
      (err) => err.code === "POOR_ACCURACY" && err.accuracy === 78
    );
    assert.equal(cleared, true);
  });

  test("3. watchPosition stops immediately on PERMISSION_DENIED and supports AbortSignal", async () => {
    let clearedDenied = false;
    const deniedGeo = {
      watchPosition(_ok, onError) {
        setTimeout(() => onError({ code: 1 }), 5);
        return 11;
      },
      clearWatch() {
        clearedDenied = true;
      },
    };

    await assert.rejects(
      () => captureCurrentGpsPosition({ geolocation: deniedGeo, maxDurationMs: 500 }),
      (err) => err.code === "PERMISSION_DENIED"
    );
    assert.equal(clearedDenied, true);

    const controller = new AbortController();
    let clearedAbort = false;
    const pendingGeo = {
      watchPosition() {
        return 12;
      },
      clearWatch() {
        clearedAbort = true;
      },
    };
    const promise = captureCurrentGpsPosition({
      geolocation: pendingGeo,
      maxDurationMs: 500,
      signal: controller.signal,
    });
    controller.abort();
    await assert.rejects(() => promise, (err) => err.code === "CANCELLED");
    assert.equal(clearedAbort, true);
  });

  test("4. Frontend Google Maps URL extraction handles full, encoded, shortened, and invalid links", () => {
    assert.deepEqual(
      extractCoordsFromGoogleMapsUrl("https://www.google.com/maps?q=18.553931,73.947626"),
      { ok: true, isShortened: false, latitude: 18.553931, longitude: 73.947626, error: null }
    );
    assert.deepEqual(
      extractCoordsFromGoogleMapsUrl("https://www.google.com/maps/place/Test/@18.553931,73.947626,17z"),
      { ok: true, isShortened: false, latitude: 18.553931, longitude: 73.947626, error: null }
    );
    assert.deepEqual(
      extractCoordsFromGoogleMapsUrl("https://maps.google.com/?q=18.553931%2C73.947626"),
      { ok: true, isShortened: false, latitude: 18.553931, longitude: 73.947626, error: null }
    );
    const shortened = extractCoordsFromGoogleMapsUrl("https://maps.app.goo.gl/xyz987");
    assert.equal(shortened.ok, false);
    assert.equal(shortened.isShortened, true);

    assert.equal(validateGoogleMapsUrl("https://evil.com/maps?q=18.5,73.9").valid, false);
    assert.equal(validateGoogleMapsUrl("not-a-url").valid, false);
    assert.equal(extractCoordsFromGoogleMapsUrl("https://www.google.com/maps?q=120,73.9").ok, false);
  });

  test("5. parseAddressComponents maps Indian Geocoding API v4 components accurately", () => {
    const components = [
      { longText: "Shop No. 1", types: ["subpremise"] },
      { longText: "Near", types: ["street_number"] },
      { longText: "Eon Free Zone Road", types: ["route"] },
      { longText: "Rakshak Nagar", types: ["sublocality_level_2", "sublocality"] },
      { longText: "Kharadi", types: ["sublocality_level_1", "sublocality"] },
      { longText: "Pune", types: ["locality", "political"] },
      { longText: "Pune", types: ["administrative_area_level_3"] },
      { longText: "Pune Division", types: ["administrative_area_level_2"] },
      { longText: "Maharashtra", types: ["administrative_area_level_1"] },
      { longText: "411014", types: ["postal_code"] },
    ];

    assert.deepEqual(parseAddressComponents(components), {
      street: "Shop No. 1, Near, Eon Free Zone Road, Rakshak Nagar, Kharadi",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411014",
    });

    // Missing components stay empty (never fabricated)
    assert.deepEqual(
      parseAddressComponents([{ longText: "Maharashtra", types: ["administrative_area_level_1"] }]),
      { street: "", city: "", state: "Maharashtra", pincode: "" }
    );
  });

  test("6. reverseGeocodeDetails handles success and failure without throwing", async () => {
    const okResult = await reverseGeocodeDetails(18.5516, 73.9472, {
      apiKey: "fake-demo-key",
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            {
              formattedAddress: "Kharadi, Pune, Maharashtra 411014, India",
              addressComponents: [
                { longText: "Kharadi", types: ["sublocality_level_1"] },
                { longText: "Pune", types: ["locality"] },
                { longText: "Maharashtra", types: ["administrative_area_level_1"] },
                { longText: "411014", types: ["postal_code"] },
              ],
            },
          ],
        }),
      }),
    });
    assert.equal(okResult.ok, true);
    assert.equal(okResult.address.city, "Pune");
    assert.equal(okResult.address.pincode, "411014");

    const failResult = await reverseGeocodeDetails(18.5516, 73.9472, {
      apiKey: "fake-demo-key",
      fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({}) }),
    });
    assert.equal(failResult.ok, false);
    assert.equal(failResult.address.city, "");
    assert.match(failResult.error, /Demo Key quota/i);
  });

  test("7. Redux formSlice and helpers distinguish GPS Verified vs Location Submitted", () => {
    const nowIso = new Date().toISOString();
    let state = formReducer(undefined, { type: "@@INIT" });

    state = formReducer(
      state,
      setGpsLocation({
        latitude: 18.553931,
        longitude: 73.947626,
        accuracy: 10, // should be forced null for google_maps_link!
        capturedAt: nowIso,
        locationSource: LOCATION_SOURCES.GOOGLE_MAPS_LINK,
        confirmed: false,
      })
    );

    assert.equal(state.gpsLocation.locationSource, "google_maps_link");
    assert.equal(state.gpsLocation.accuracy, null);
    assert.equal(isValidGpsCapture(state.gpsLocation), true);
    assert.equal(isGpsVerifiedCapture(state.gpsLocation), false);
    assert.equal(isConfirmedGpsCapture(state.gpsLocation), false);
    assert.equal(getLocationStatusMeta(state.gpsLocation).label, "Location Submitted");

    state = formReducer(state, confirmGpsLocation());
    assert.equal(isConfirmedGpsCapture(state.gpsLocation), true);

    // Draft round-trip preserves locationSource and null accuracy
    const reloaded = formReducer(undefined, loadDraft({ gpsLocation: state.gpsLocation }));
    assert.equal(reloaded.gpsLocation.locationSource, "google_maps_link");
    assert.equal(reloaded.gpsLocation.accuracy, null);
    assert.equal(reloaded.gpsLocation.confirmed, true);

    // Reset clears everything cleanly
    const reset = formReducer(reloaded, resetForm());
    assert.equal(reset.gpsLocation.latitude, null);
    assert.equal(reset.gpsLocation.locationSource, null);
    assert.equal(reset.gpsLocation.confirmed, false);

    // Clear action works
    const cleared = formReducer(reloaded, clearGpsLocation());
    assert.equal(cleared.gpsLocation.locationSource, null);
  });
});
