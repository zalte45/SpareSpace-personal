import { describe, test } from "node:test";
import assert from "node:assert/strict";

import listingReducer, { deleteListing } from "../src/redux/features/Listing/listingSlice.js";

describe("Frontend deleteListing Redux State Transitions", () => {
  const sampleListings = [
    { id: "l-1", title: "Garage A" },
    { id: "l-2", title: "Spare Room B" },
  ];

  function seededState() {
    const base = listingReducer(undefined, { type: "@@INIT" });
    return {
      ...base,
      mySpaces: [...sampleListings],
      listings: [...sampleListings],
      totalListings: 2,
      nearbyListings: [...sampleListings],
      nearbyTotal: 2,
      selectedListing: sampleListings[0],
    };
  }

  test("1. Pending sets deleteLoading and deletingId for duplicate-click prevention", () => {
    const next = listingReducer(
      seededState(),
      deleteListing.pending("req-1", "l-1")
    );
    assert.equal(next.deleteLoading, true);
    assert.equal(next.deletingId, "l-1");
    assert.equal(next.deleteError, null);
  });

  test("2. Fulfilled removes listing from mySpaces, listings, nearbyListings, and selectedListing", () => {
    const pending = listingReducer(
      seededState(),
      deleteListing.pending("req-1", "l-1")
    );
    const next = listingReducer(
      pending,
      deleteListing.fulfilled(
        { success: true, deletedListingId: "l-1", status: "archived" },
        "req-1",
        "l-1"
      )
    );

    assert.equal(next.deleteLoading, false);
    assert.equal(next.deletingId, null);
    assert.deepEqual(next.mySpaces.map((l) => l.id), ["l-2"]);
    assert.deepEqual(next.listings.map((l) => l.id), ["l-2"]);
    assert.equal(next.totalListings, 1);
    assert.deepEqual(next.nearbyListings.map((l) => l.id), ["l-2"]);
    assert.equal(next.nearbyTotal, 1);
    assert.equal(next.selectedListing, null);
  });

  test("3. Rejected preserves UI listings and stores error message", () => {
    const pending = listingReducer(
      seededState(),
      deleteListing.pending("req-2", "l-1")
    );
    const next = listingReducer(
      pending,
      deleteListing.rejected(
        null,
        "req-2",
        "l-1",
        { message: "Cannot delete this storage space while it has active or confirmed bookings.", status: 409 }
      )
    );

    assert.equal(next.deleteLoading, false);
    assert.equal(next.deletingId, null);
    assert.match(next.deleteError, /active or confirmed bookings/i);
    assert.deepEqual(next.mySpaces.map((l) => l.id), ["l-1", "l-2"]);
    assert.deepEqual(next.listings.map((l) => l.id), ["l-1", "l-2"]);
    assert.equal(next.totalListings, 2);
    assert.equal(next.selectedListing.id, "l-1");
  });
});
