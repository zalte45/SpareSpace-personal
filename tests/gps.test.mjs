import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  captureCurrentGpsPosition,
  isValidGpsCapture,
  isConfirmedGpsCapture,
  getGeolocationErrorMessage,
  formatApproximateLocation,
  GPS_ERROR_CODES,
} from "../src/utils/gps.js";

import formReducer, {
  setGpsLocation,
  confirmGpsLocation,
  clearGpsLocation,
  loadDraft,
  resetForm,
} from "../src/redux/features/Form/formSlice.js";

describe("Frontend GPS Capture & Validation", () => {
  test("1. Successful high-accuracy GPS capture returns normalized coords & timestamp", async () => {
    const mockGeo = {
      getCurrentPosition: (success) => {
        success({
          coords: {
            latitude: 18.52043,
            longitude: 73.856744,
            accuracy: 18.4,
          },
          timestamp: Date.parse("2026-12-25T05:00:00.000Z"),
        });
      },
    };

    const result = await captureCurrentGpsPosition({ geolocation: mockGeo });
    assert.equal(result.latitude, 18.52043);
    assert.equal(result.longitude, 73.856744);
    assert.equal(result.accuracy, 18.4);
    assert.equal(result.capturedAt, "2026-12-25T05:00:00.000Z");
  });

  test("2. Permission denied error maps to clear PERMISSION_DENIED error", async () => {
    const mockGeo = {
      getCurrentPosition: (_success, error) => error({ code: 1 }),
    };

    await assert.rejects(
      () => captureCurrentGpsPosition({ geolocation: mockGeo }),
      (err) => {
        assert.equal(err.code, GPS_ERROR_CODES.PERMISSION_DENIED);
        assert.match(err.message, /permission was denied/i);
        return true;
      }
    );
  });

  test("3. Poor GPS accuracy (> 50m) is rejected with POOR_ACCURACY error", async () => {
    const mockGeo = {
      getCurrentPosition: (success) => {
        success({
          coords: { latitude: 18.5204, longitude: 73.8567, accuracy: 120 },
          timestamp: Date.now(),
        });
      },
    };

    await assert.rejects(
      () => captureCurrentGpsPosition({ geolocation: mockGeo }),
      (err) => {
        assert.equal(err.code, GPS_ERROR_CODES.POOR_ACCURACY);
        assert.equal(err.accuracy, 120);
        return true;
      }
    );
  });

  test("4. Position unavailable and timeout errors map cleanly", () => {
    assert.equal(getGeolocationErrorMessage({ code: 2 }).code, GPS_ERROR_CODES.POSITION_UNAVAILABLE);
    assert.equal(getGeolocationErrorMessage({ code: 3 }).code, GPS_ERROR_CODES.TIMEOUT);
  });

  test("5. Retry succeeds after poor accuracy failure", async () => {
    let attempt = 0;
    const mockGeo = {
      getCurrentPosition: (success) => {
        attempt++;
        success({
          coords: {
            latitude: 18.5204,
            longitude: 73.8567,
            accuracy: attempt === 1 ? 85 : 14,
          },
          timestamp: Date.now(),
        });
      },
    };

    await assert.rejects(
      () => captureCurrentGpsPosition({ geolocation: mockGeo }),
      (err) => err.code === GPS_ERROR_CODES.POOR_ACCURACY
    );

    const retryResult = await captureCurrentGpsPosition({ geolocation: mockGeo });
    assert.equal(retryResult.accuracy, 14);
    assert.equal(attempt, 2);
  });

  test("6. Validation blocks missing, invalid, poor-accuracy, or unconfirmed GPS captures", () => {
    assert.equal(isValidGpsCapture(null), false);
    assert.equal(isValidGpsCapture({ latitude: 999, longitude: 73.8, accuracy: 10, capturedAt: new Date().toISOString() }), false);
    assert.equal(isValidGpsCapture({ latitude: 18.5, longitude: 73.8, accuracy: 51, capturedAt: new Date().toISOString() }), false);

    const validUnconfirmed = {
      latitude: 18.5204,
      longitude: 73.8567,
      accuracy: 20,
      capturedAt: new Date().toISOString(),
      confirmed: false,
    };
    assert.equal(isValidGpsCapture(validUnconfirmed), true);
    assert.equal(isConfirmedGpsCapture(validUnconfirmed), false);
    assert.equal(isConfirmedGpsCapture({ ...validUnconfirmed, confirmed: true }), true);
  });

  test("7. Redux formSlice persists GPS across updates, clears on reset, and handles old drafts", () => {
    let state = formReducer(undefined, { type: "@@INIT" });
    const capturedAt = new Date().toISOString();

    state = formReducer(
      state,
      setGpsLocation({ latitude: 18.5204, longitude: 73.8567, accuracy: 15, capturedAt, confirmed: false })
    );
    assert.equal(state.gpsLocation.confirmed, false);

    state = formReducer(state, confirmGpsLocation());
    assert.equal(state.gpsLocation.confirmed, true);
    assert.equal(state.gpsLocation.latitude, 18.5204);

    // Loading an old draft without gpsLocation preserves serializable defaults
    state = formReducer(state, loadDraft({ title: "Legacy Draft" }));
    assert.equal(state.title, "Legacy Draft");
    assert.equal(state.gpsLocation.latitude, null);
    assert.equal(state.gpsLocation.confirmed, false);

    state = formReducer(
      state,
      setGpsLocation({ latitude: 18.5, longitude: 73.8, accuracy: 10, capturedAt, confirmed: true })
    );
    state = formReducer(state, clearGpsLocation());
    assert.equal(state.gpsLocation.latitude, null);
    assert.equal(state.gpsLocation.confirmed, false);

    state = formReducer(state, resetForm());
    assert.equal(state.gpsLocation.latitude, null);
    assert.equal(state.gpsLocation.confirmed, false);
  });

  test("8. formatApproximateLocation never exposes street or coordinates", () => {
    const label = formatApproximateLocation({
      city: "Pune",
      state: "Maharashtra",
      street: "Secret Plot 42",
      latitude: 18.5204,
      longitude: 73.8567,
    });
    assert.equal(label, "Pune, Maharashtra");
  });
});
