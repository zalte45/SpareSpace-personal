import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  GEOCODING_V4_BASE_URL,
  GEOCODING_V4_FORWARD_FIELDS,
  GEOCODING_V4_REVERSE_FIELDS,
  buildGeocodingV4AddressUrl,
  buildGeocodingV4LocationUrl,
  buildGeocodingV4Headers,
  parseGeocodingV4ForwardResult,
  parseGeocodingV4ReverseResult,
  formatGeocodingV4Error,
  geocodeLocationQuery,
  reverseGeocodeCoords,
} from "../src/lib/googleMapsLoader.js";

describe("Google Maps Demo Key & Geocoding API v4 Loader", () => {
  test("1. Builds Geocoding API v4 URLs and headers without key in query string", () => {
    const addrUrl = buildGeocodingV4AddressUrl("Kharadi, Pune", "IN", "en");
    assert.equal(
      addrUrl,
      `${GEOCODING_V4_BASE_URL}/geocode/address/Kharadi%2C%20Pune?regionCode=IN&languageCode=en`
    );
    assert.equal(addrUrl.includes("key="), false);

    const locUrl = buildGeocodingV4LocationUrl(18.5516, 73.9472, "en");
    assert.equal(
      locUrl,
      `${GEOCODING_V4_BASE_URL}/geocode/location/18.5516%2C73.9472?languageCode=en`
    );
    assert.equal(locUrl.includes("key="), false);

    const headers = buildGeocodingV4Headers("fake-demo-key", GEOCODING_V4_FORWARD_FIELDS);
    assert.deepEqual(headers, {
      "X-Goog-Api-Key": "fake-demo-key",
      "X-Goog-FieldMask": "results.location,results.formattedAddress",
    });
  });

  test("2. geocodeLocationQuery sends v4 request and parses latitude/longitude/label", async () => {
    let capturedUrl = null;
    let capturedOptions = null;

    const mockFetch = async (url, options) => {
      capturedUrl = url;
      capturedOptions = options;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            {
              location: { latitude: 18.5539311, longitude: 73.9476257 },
              formattedAddress: "Kharadi, Pune, Maharashtra, India",
            },
          ],
        }),
      };
    };

    const result = await geocodeLocationQuery("  Kharadi, Pune  ", {
      apiKey: "fake-demo-key",
      fetchImpl: mockFetch,
    });

    assert.equal(capturedUrl.startsWith("https://geocode.googleapis.com/v4/geocode/address/"), true);
    assert.equal(capturedUrl.includes("key="), false);
    assert.equal(capturedOptions.headers["X-Goog-Api-Key"], "fake-demo-key");
    assert.equal(capturedOptions.headers["X-Goog-FieldMask"], GEOCODING_V4_FORWARD_FIELDS);
    assert.deepEqual(result, {
      lat: 18.553931,
      lng: 73.947626,
      label: "Kharadi, Pune, Maharashtra, India",
    });
  });

  test("3. geocodeLocationQuery handles empty query, no results, 429 quota, and scrubs keys", async () => {
    await assert.rejects(
      () => geocodeLocationQuery("   ", { apiKey: "fake-demo-key", fetchImpl: async () => ({}) }),
      /Please enter a locality/
    );

    await assert.rejects(
      () =>
        geocodeLocationQuery("NoSuchPlaceXYZ", {
          apiKey: "fake-demo-key",
          fetchImpl: async () => ({
            ok: true,
            status: 200,
            json: async () => ({ results: [] }),
          }),
        }),
      /No location found/
    );

    await assert.rejects(
      () =>
        geocodeLocationQuery("Pune", {
          apiKey: "fake-demo-key",
          fetchImpl: async () => ({
            ok: false,
            status: 429,
            json: async () => ({ error: { message: "Quota exceeded" } }),
          }),
        }),
      /Demo Key quota reached/
    );

    const scrubbed = formatGeocodingV4Error(
      403,
      { error: { message: "Rejected key secret-demo-token-123" } },
      "secret-demo-token-123"
    );
    assert.equal(scrubbed.includes("secret-demo-token-123"), false);
    assert.equal(scrubbed.includes("[REDACTED]"), true);
  });

  test("4. reverseGeocodeCoords uses v4 location endpoint and falls back gracefully", async () => {
    let capturedUrl = null;
    let capturedOptions = null;

    const label = await reverseGeocodeCoords(18.5516, 73.9472, {
      apiKey: "fake-demo-key",
      fetchImpl: async (url, options) => {
        capturedUrl = url;
        capturedOptions = options;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ formattedAddress: "Rakshak Nagar, Kharadi, Pune, India" }],
          }),
        };
      },
    });

    assert.equal(capturedUrl.startsWith("https://geocode.googleapis.com/v4/geocode/location/"), true);
    assert.equal(capturedOptions.headers["X-Goog-Api-Key"], "fake-demo-key");
    assert.equal(capturedOptions.headers["X-Goog-FieldMask"], GEOCODING_V4_REVERSE_FIELDS);
    assert.equal(label, "Rakshak Nagar, Kharadi, Pune, India");

    // Fallback on HTTP error (e.g. 429)
    const fallbackHttp = await reverseGeocodeCoords(18.5516, 73.9472, {
      apiKey: "fake-demo-key",
      fetchImpl: async () => ({ ok: false, status: 429 }),
    });
    assert.equal(fallbackHttp, "18.5516, 73.9472");

    // Fallback on network failure
    const fallbackNet = await reverseGeocodeCoords(18.5516, 73.9472, {
      apiKey: "fake-demo-key",
      fetchImpl: async () => {
        throw new Error("Network down");
      },
    });
    assert.equal(fallbackNet, "18.5516, 73.9472");
  });

  test("5. parse helpers handle edge cases safely", () => {
    assert.deepEqual(
      parseGeocodingV4ForwardResult(
        { results: [{ location: { latitude: 18.5, longitude: 73.8 } }] },
        "Pune"
      ),
      { lat: 18.5, lng: 73.8, label: "Pune" }
    );
    assert.equal(parseGeocodingV4ReverseResult({ results: [] }, 18.52, 73.85), "18.5200, 73.8500");
  });

  test("6. googleMapsLoader.js does not load legacy Geocoding API v3", () => {
    const src = fs.readFileSync(
      path.resolve("src/lib/googleMapsLoader.js"),
      "utf8"
    );
    assert.equal(/importLibrary\s*\(\s*["']geocoding["']\s*\)/.test(src), false);
    assert.equal(/maps\.googleapis\.com\/maps\/api\/geocode/.test(src), false);
    assert.equal(src.includes("VITE_GOOGLE_MAPS_API_KEY"), true);
    assert.equal(src.includes("https://geocode.googleapis.com/v4"), true);
  });
});
