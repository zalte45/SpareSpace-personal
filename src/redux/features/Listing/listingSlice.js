import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import listingApi from "../../../api/listingApi.js";
import {
  loadSessionSearchCenter,
  saveSessionSearchCenter,
  clearSessionSearchCenter,
} from "../../../utils/distance.js";

// Fetch all listings with search/filter/sort/pagination (preserved for backward compatibility)
export const fetchListings = createAsyncThunk(
  "listing/fetchListings",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await listingApi.getListings(params);
    } catch (error) {
      return rejectWithValue(error.message || "Failed to fetch listings");
    }
  }
);

// Fetch GPS-verified nearby listings sorted nearest-first with 5 km -> 10 km auto-expansion
export const fetchNearbyListings = createAsyncThunk(
  "listing/fetchNearbyListings",
  async (
    { lat, lng, availability = "available", page = 1, limit = 20, category = "", search = "", append = false },
    { rejectWithValue }
  ) => {
    try {
      const response = await listingApi.getNearbyListings({
        lat,
        lng,
        availability,
        page,
        limit,
        category,
        search,
      });
      return { ...response, append };
    } catch (error) {
      return rejectWithValue(error.message || "Failed to search nearby spaces");
    }
  }
);

// Fetch single listing by ID
export const fetchListingById = createAsyncThunk(
  "listing/fetchListingById",
  async (listingId, { rejectWithValue }) => {
    try {
      return await listingApi.getListingById(listingId);
    } catch (error) {
      return rejectWithValue(error.message || "Failed to fetch listing");
    }
  }
);

// Create a new listing (FormData or JSON)
export const createListing = createAsyncThunk(
  "listing/createListing",
  async (listingData, { rejectWithValue }) => {
    try {
      return await listingApi.createListing(listingData);
    } catch (error) {
      return rejectWithValue(error.message || "Failed to create listing");
    }
  }
);

// Fetch host's own spaces
export const fetchMySpaces = createAsyncThunk(
  "listing/fetchMySpaces",
  async (_, { rejectWithValue }) => {
    try {
      return await listingApi.getMySpaces();
    } catch (error) {
      return rejectWithValue(error.message || "Failed to fetch spaces");
    }
  }
);

// Delete (archive) a host's own storage space safely
export const deleteListing = createAsyncThunk(
  "listing/deleteListing",
  async (listingId, { rejectWithValue }) => {
    try {
      const response = await listingApi.deleteListing(listingId);
      return {
        ...response,
        deletedListingId: response?.deletedListingId || listingId,
      };
    } catch (error) {
      return rejectWithValue({
        message: error?.message || "Failed to delete storage space",
        status: error?.status ?? null,
      });
    }
  }
);

function deduplicateListings(existing = [], incoming = []) {
  const seen = new Map();
  for (const item of existing) {
    const id = item?.id || item?._id;
    if (id) seen.set(id, item);
  }
  for (const item of incoming) {
    const id = item?.id || item?._id;
    if (id) seen.set(id, item);
  }
  return Array.from(seen.values());
}

const initialState = {
  // Browse listings (legacy/general)
  listings: [],
  totalListings: 0,
  totalPages: 0,
  currentPage: 1,
  loading: false,
  error: null,

  // Nearby search location state (intentionally separated!)
  // userCurrentLocation = renter's actual detected GPS (never persisted to DB or sessionStorage)
  userCurrentLocation: null,
  // searchCenter = coordinates used for nearby search (persisted ONLY in sessionStorage)
  searchCenter: loadSessionSearchCenter(),
  gpsPermissionStatus: "idle", // "idle" | "requesting" | "granted" | "denied" | "error"
  gpsError: null,

  // Nearby search results & filters
  availability: "available", // strictly "available" | "booked" (default: "available")
  radiusUsedKm: 5,
  expandedRadius: false,
  expansionMessage: null,
  nearbyListings: [],
  nearbyTotal: 0,
  nearbyPage: 1,
  nearbyTotalPages: 0,
  nearbyHasMore: false,
  nearbyLoading: false,
  nearbyLoadingMore: false,
  nearbyError: null,
  activeListingId: null,
  nearbyLastQueryKey: null,

  // Filters
  filters: {
    search: "",
    city: "",
    pincode: "",
    category: "",
    minPrice: "",
    maxPrice: "",
    minArea: "",
    maxArea: "",
    amenities: [],
    availableFrom: "",
  },

  // Sort
  sort: "newest",

  // Selected listing (detail page)
  selectedListing: null,
  selectedLoading: false,
  selectedError: null,

  // Host spaces
  mySpaces: [],
  mySpacesLoading: false,
  mySpacesError: null,

  // Create listing
  createLoading: false,
  createError: null,

  // Delete listing
  deleteLoading: false,
  deletingId: null,
  deleteError: null,
};

const listingSlice = createSlice({
  name: "listing",
  initialState,
  reducers: {
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
      state.currentPage = 1;
    },
    clearFilters: (state) => {
      state.filters = initialState.filters;
      state.sort = "newest";
      state.currentPage = 1;
    },
    setSort: (state, action) => {
      state.sort = action.payload;
      state.currentPage = 1;
    },
    setPage: (state, action) => {
      state.currentPage = action.payload;
    },
    clearSelectedListing: (state) => {
      state.selectedListing = null;
      state.selectedError = null;
    },

    // Nearby search reducers
    setUserCurrentLocation: (state, action) => {
      const payload = action.payload;
      if (!payload) {
        state.userCurrentLocation = null;
        return;
      }
      state.userCurrentLocation = {
        lat: Number(payload.lat ?? payload.latitude),
        lng: Number(payload.lng ?? payload.longitude),
        accuracy: payload.accuracy != null ? Number(payload.accuracy) : null,
        capturedAt: payload.capturedAt || new Date().toISOString(),
      };
    },
    setSearchCenter: (state, action) => {
      const payload = action.payload;
      if (!payload) {
        state.searchCenter = null;
        clearSessionSearchCenter();
        state.nearbyLastQueryKey = null;
        return;
      }
      const normalized = {
        lat: Number(payload.lat ?? payload.latitude),
        lng: Number(payload.lng ?? payload.longitude),
        label: String(payload.label || "Selected location"),
        source: String(payload.source || "manual_search"),
      };
      state.searchCenter = normalized;
      state.activeListingId = null;
      state.nearbyLastQueryKey = null;
      saveSessionSearchCenter(normalized);
    },
    clearSearchCenter: (state) => {
      state.searchCenter = null;
      state.nearbyListings = [];
      state.nearbyTotal = 0;
      state.nearbyPage = 1;
      state.nearbyHasMore = false;
      state.expandedRadius = false;
      state.expansionMessage = null;
      state.activeListingId = null;
      state.nearbyLastQueryKey = null;
      clearSessionSearchCenter();
    },
    setGpsPermissionState: (state, action) => {
      const { status, error = null } = action.payload || {};
      if (status) state.gpsPermissionStatus = status;
      state.gpsError = error;
    },
    setAvailabilityFilter: (state, action) => {
      const next = action.payload === "booked" ? "booked" : "available";
      if (state.availability !== next) {
        state.availability = next;
        state.activeListingId = null;
        state.nearbyLastQueryKey = null;
      }
    },
    setActiveListingId: (state, action) => {
      state.activeListingId = action.payload || null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch listings
      .addCase(fetchListings.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchListings.fulfilled, (state, action) => {
        state.loading = false;
        state.listings = action.payload.listings || [];
        state.totalListings = action.payload.total || 0;
        state.totalPages = action.payload.totalPages || 0;
        state.currentPage = action.payload.currentPage || 1;
      })
      .addCase(fetchListings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch listings";
      })

      // Fetch nearby listings
      .addCase(fetchNearbyListings.pending, (state, action) => {
        if (action.meta.arg?.append) {
          state.nearbyLoadingMore = true;
        } else {
          state.nearbyLoading = true;
          state.nearbyError = null;
        }
      })
      .addCase(fetchNearbyListings.fulfilled, (state, action) => {
        const {
          listings = [],
          total = 0,
          currentPage = 1,
          totalPages = 0,
          hasMore = false,
          radiusUsedKm = 5,
          expandedRadius = false,
          expansionMessage = null,
          append = false,
        } = action.payload || {};

        if (append) {
          state.nearbyLoadingMore = false;
          state.nearbyListings = deduplicateListings(state.nearbyListings, listings);
        } else {
          state.nearbyLoading = false;
          state.nearbyListings = deduplicateListings([], listings);
        }

        state.nearbyTotal = total;
        state.nearbyPage = currentPage;
        state.nearbyTotalPages = totalPages;
        state.nearbyHasMore = Boolean(hasMore);
        state.radiusUsedKm = radiusUsedKm;
        state.expandedRadius = Boolean(expandedRadius);
        state.expansionMessage = expansionMessage || null;
        const arg = action.meta.arg || {};
        state.nearbyLastQueryKey = `${Number(arg.lat).toFixed(5)},${Number(arg.lng).toFixed(5)}|${arg.availability || "available"}|${arg.category || ""}|${arg.search || ""}`;
      })
      .addCase(fetchNearbyListings.rejected, (state, action) => {
        if (action.meta.arg?.append) {
          state.nearbyLoadingMore = false;
        } else {
          state.nearbyLoading = false;
        }
        state.nearbyError = action.payload || "Failed to search nearby spaces";
      })

      // Fetch single listing
      .addCase(fetchListingById.pending, (state) => {
        state.selectedLoading = true;
        state.selectedError = null;
      })
      .addCase(fetchListingById.fulfilled, (state, action) => {
        state.selectedLoading = false;
        state.selectedListing = action.payload.listing || null;
      })
      .addCase(fetchListingById.rejected, (state, action) => {
        state.selectedLoading = false;
        state.selectedError = action.payload || "Failed to fetch listing";
      })

      // Create listing
      .addCase(createListing.pending, (state) => {
        state.createLoading = true;
        state.createError = null;
      })
      .addCase(createListing.fulfilled, (state) => {
        state.createLoading = false;
      })
      .addCase(createListing.rejected, (state, action) => {
        state.createLoading = false;
        state.createError = action.payload || "Failed to create listing";
      })

      // Fetch my spaces
      .addCase(fetchMySpaces.pending, (state) => {
        state.mySpacesLoading = true;
        state.mySpacesError = null;
      })
      .addCase(fetchMySpaces.fulfilled, (state, action) => {
        state.mySpacesLoading = false;
        state.mySpaces = action.payload.listings || [];
      })
      .addCase(fetchMySpaces.rejected, (state, action) => {
        state.mySpacesLoading = false;
        state.mySpacesError = action.payload || "Failed to fetch spaces";
      })

      // Delete (archive) listing — remove from UI/caches ONLY on confirmed success
      .addCase(deleteListing.pending, (state, action) => {
        state.deleteLoading = true;
        state.deletingId = action.meta.arg || null;
        state.deleteError = null;
      })
      .addCase(deleteListing.fulfilled, (state, action) => {
        const deletedId = action.payload?.deletedListingId || action.meta.arg;
        state.deleteLoading = false;
        state.deletingId = null;
        state.deleteError = null;

        const matchesDeleted = (item) =>
          (item?.id || item?._id) === deletedId;

        state.mySpaces = state.mySpaces.filter((item) => !matchesDeleted(item));

        const prevListingsLen = state.listings.length;
        state.listings = state.listings.filter((item) => !matchesDeleted(item));
        if (state.listings.length < prevListingsLen) {
          state.totalListings = Math.max(0, state.totalListings - (prevListingsLen - state.listings.length));
        }

        const prevNearbyLen = state.nearbyListings.length;
        state.nearbyListings = state.nearbyListings.filter((item) => !matchesDeleted(item));
        if (state.nearbyListings.length < prevNearbyLen) {
          state.nearbyTotal = Math.max(0, state.nearbyTotal - (prevNearbyLen - state.nearbyListings.length));
        }

        if (state.selectedListing && matchesDeleted(state.selectedListing)) {
          state.selectedListing = null;
        }
      })
      .addCase(deleteListing.rejected, (state, action) => {
        state.deleteLoading = false;
        state.deletingId = null;
        state.deleteError =
          typeof action.payload === "string"
            ? action.payload
            : action.payload?.message || "Failed to delete storage space";
      });
  },
});

export const {
  setFilters,
  clearFilters,
  setSort,
  setPage,
  clearSelectedListing,
  setUserCurrentLocation,
  setSearchCenter,
  clearSearchCenter,
  setGpsPermissionState,
  setAvailabilityFilter,
  setActiveListingId,
} = listingSlice.actions;

export default listingSlice.reducer;
