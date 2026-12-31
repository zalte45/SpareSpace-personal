  import { createSlice } from "@reduxjs/toolkit";

  const initialState = {
    images:[],
    title: "",
    description: "",
    category: "",

    // Location
    street: "",
    city: "",
    state: "",
    pincode: "",
    gpsLocation: {
      latitude: null,
      longitude: null,
      accuracy: null,
      capturedAt: null,
      locationSource: null,
      confirmed: false,
    },

    // Availability
    availableImmediately: false,
    availableFrom: "",
    availableUntil: "",

    // Rental
    minDuration: 1,
    maxDuration: 12,
    price: "",
    securityDeposit: "",
    lateFee: "",

    // Policies
    cancellationPolicy: "moderate",

    bookingPrefs: {
      instantBooking: false,
      manualApproval: false,
      weekendBookings: false,
      longTermOnly: false,
      recurringRentals: false,
      autoRenewal: false,
    },

    // Space Details
    area: "",
    unit: "sqft",
    accessHours: "24 Hours",
    rules: "",

    amenities: {
      climateControlled: false,
      cctvSurveillance: false,
      lockAvailable: false,
      lighting: false,
      electricity: false,
      fireSafety: false,
      insurance: false,
      loadingAssistance: false,
    },
  };

  const formSlice = createSlice({
    name: "form",
    initialState,
    reducers: {
      updateField: (state, action) => {
        const { name, value } = action.payload;
        state[name] = value;
      },

      updateAmenity: (state, action) => {
        const { name, value } = action.payload;
        state.amenities[name] = value;
      },

      updateBookingPref: (state, action) => {
        const { name, value } = action.payload;
        state.bookingPrefs[name] = value;
      },

      setGpsLocation: (state, action) => {
        const payload = action.payload || {};
        const source =
          payload.locationSource === "google_maps_link"
            ? "google_maps_link"
            : payload.locationSource === "browser_gps"
            ? "browser_gps"
            : payload.accuracy !== undefined && payload.accuracy !== null
            ? "browser_gps"
            : null;
        state.gpsLocation = {
          latitude:
            payload.latitude !== undefined && payload.latitude !== null
              ? Number(payload.latitude)
              : null,
          longitude:
            payload.longitude !== undefined && payload.longitude !== null
              ? Number(payload.longitude)
              : null,
          accuracy:
            source === "google_maps_link"
              ? null
              : payload.accuracy !== undefined && payload.accuracy !== null
              ? Number(payload.accuracy)
              : null,
          capturedAt: payload.capturedAt ? String(payload.capturedAt) : null,
          locationSource: source,
          confirmed: Boolean(payload.confirmed),
        };
      },

      confirmGpsLocation: (state) => {
        const gps = state.gpsLocation;
        if (
          !gps ||
          gps.latitude === null ||
          gps.longitude === null ||
          gps.capturedAt === null
        ) {
          return;
        }
        const source =
          gps.locationSource === "google_maps_link"
            ? "google_maps_link"
            : "browser_gps";
        if (source === "google_maps_link") {
          state.gpsLocation.locationSource = "google_maps_link";
          state.gpsLocation.accuracy = null;
          state.gpsLocation.confirmed = true;
          return;
        }
        if (gps.accuracy !== null) {
          state.gpsLocation.locationSource = "browser_gps";
          state.gpsLocation.confirmed = true;
        }
      },

      clearGpsLocation: (state) => {
        state.gpsLocation = {
          latitude: null,
          longitude: null,
          accuracy: null,
          capturedAt: null,
          locationSource: null,
          confirmed: false,
        };
      },

      loadDraft: (state, action) => {
        const draft = action.payload || {};
        const draftGps = draft.gpsLocation;
        const draftSource =
          draftGps?.locationSource === "google_maps_link"
            ? "google_maps_link"
            : draftGps?.locationSource === "browser_gps"
            ? "browser_gps"
            : draftGps?.accuracy !== null && draftGps?.accuracy !== undefined
            ? "browser_gps"
            : null;
        return {
          ...state,
          ...draft,
          gpsLocation: draftGps && typeof draftGps === "object"
            ? {
                latitude: draftGps.latitude ?? null,
                longitude: draftGps.longitude ?? null,
                accuracy:
                  draftSource === "google_maps_link"
                    ? null
                    : draftGps.accuracy ?? null,
                capturedAt: draftGps.capturedAt ?? null,
                locationSource: draftSource,
                confirmed: Boolean(draftGps.confirmed),
              }
            : { ...initialState.gpsLocation },
          images: [],
        };
      },

      resetForm: () => ({
        ...initialState,
        gpsLocation: { ...initialState.gpsLocation },
      }),
    },
  });



  export const {
    updateField,
    updateAmenity,
    updateBookingPref,
    setGpsLocation,
    confirmGpsLocation,
    clearGpsLocation,
    loadDraft,
    resetForm,
  } = formSlice.actions;

  export default formSlice.reducer;