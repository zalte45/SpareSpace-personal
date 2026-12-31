import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  formatDistance,
  saveSessionSearchCenter,
  loadSessionSearchCenter,
  clearSessionSearchCenter,
} from "../src/utils/distance.js";

import listingReducer, {
  setUserCurrentLocation,
  setSearchCenter,
  clearSearchCenter,
  setAvailabilityFilter,
  setActiveListingId,
  fetchNearbyListings,
} from "../src/redux/features/Listing/listingSlice.js";

describe("Frontend Nearby Search, Distance Formatting & Session Persistence", () => {
  const originalSessionStorage = globalThis.sessionStorage;

  beforeEach(() => {
    const store = new Map();
    globalThis.sessionStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    };
  });

  afterEach(() => {
    globalThis.sessionStorage = originalSessionStorage;
  });

  test("1. formatDistance formats straight-line distances accurately without travel time", () => {
    assert.equal(formatDistance(350), "350 m away");
    assert.equal(formatDistance(347), "350 m away");
    assert.equal(formatDistance(1200), "1.2 km away");
    assert.equal(formatDistance(undefined, 4.8), "4.8 km away");
    assert.equal(formatDistance(null, null), "");
  });

  test("2. sessionStorage persists searchCenter within session and clears properly", () => {
    saveSessionSearchCenter({
      lat: 18.5516,
      lng: 73.9472,
      label: "Kharadi, Pune",
      source: "manual_search",
    });

    const loaded = loadSessionSearchCenter();
    assert.equal(loaded.lat, 18.5516);
    assert.equal(loaded.lng, 73.9472);
    assert.equal(loaded.label, "Kharadi, Pune");
    assert.equal(loaded.source, "manual_search");

    clearSessionSearchCenter();
    assert.equal(loadSessionSearchCenter(), null);
  });

  test("3. Redux keeps userCurrentLocation and searchCenter strictly separate", () => {
    let state = listingReducer(undefined, { type: "@@INIT" });

    // Physically in Wagholi
    state = listingReducer(
      state,
      setUserCurrentLocation({ lat: 18.5793, lng: 73.9823, accuracy: 15 })
    );
    // Searching Kharadi
    state = listingReducer(
      state,
      setSearchCenter({
        lat: 18.5516,
        lng: 73.9472,
        label: "Kharadi, Pune",
        source: "manual_search",
      })
    );

    assert.equal(state.userCurrentLocation.lat, 18.5793);
    assert.equal(state.searchCenter.lat, 18.5516);
    assert.equal(loadSessionSearchCenter().label, "Kharadi, Pune");

    state = listingReducer(state, clearSearchCenter());
    assert.equal(state.searchCenter, null);
    assert.equal(state.userCurrentLocation.lat, 18.5793);
    assert.equal(loadSessionSearchCenter(), null);
  });

  test("4. Availability filter enforces strictly available | booked (no 'all')", () => {
    let state = listingReducer(undefined, { type: "@@INIT" });
    assert.equal(state.availability, "available");

    state = listingReducer(state, setAvailabilityFilter("booked"));
    assert.equal(state.availability, "booked");

    state = listingReducer(state, setAvailabilityFilter("all"));
    assert.equal(state.availability, "available");
  });

  test("5. Load More pagination deduplicates listings and preserves existing markers & radius expansion state", () => {
    let state = listingReducer(undefined, { type: "@@INIT" });

    state = listingReducer(
      state,
      fetchNearbyListings.fulfilled(
        {
          listings: [
            { id: "l1", title: "Space 1", distanceMeters: 400 },
            { id: "l2", title: "Space 2", distanceMeters: 900 },
          ],
          total: 3,
          currentPage: 1,
          totalPages: 2,
          hasMore: true,
          radiusUsedKm: 10,
          expandedRadius: true,
          expansionMessage: "No verified spaces found within 5 km. Showing spaces within 10 km instead.",
          append: false,
        },
        "req1",
        { lat: 18.52, lng: 73.85, availability: "available", page: 1, append: false }
      )
    );

    assert.equal(state.nearbyListings.length, 2);
    assert.equal(state.radiusUsedKm, 10);
    assert.equal(state.expandedRadius, true);

    state = listingReducer(
      state,
      fetchNearbyListings.fulfilled(
        {
          listings: [
            { id: "l2", title: "Space 2", distanceMeters: 900 },
            { id: "l3", title: "Space 3", distanceMeters: 1600 },
          ],
          total: 3,
          currentPage: 2,
          totalPages: 2,
          hasMore: false,
          radiusUsedKm: 10,
          expandedRadius: false,
          expansionMessage: null,
          append: true,
        },
        "req2",
        { lat: 18.52, lng: 73.85, availability: "available", page: 2, append: true }
      )
    );

    assert.deepEqual(
      state.nearbyListings.map((l) => l.id),
      ["l1", "l2", "l3"]
    );
    assert.equal(state.nearbyHasMore, false);

    state = listingReducer(state, setActiveListingId("l3"));
    assert.equal(state.activeListingId, "l3");
  });
});
