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
            payload.accuracy !== undefined && payload.accuracy !== null
              ? Number(payload.accuracy)
              : null,
          capturedAt: payload.capturedAt ? String(payload.capturedAt) : null,
          confirmed: Boolean(payload.confirmed),
        };
      },

      confirmGpsLocation: (state) => {
        if (
          state.gpsLocation &&
          state.gpsLocation.latitude !== null &&
          state.gpsLocation.longitude !== null &&
          state.gpsLocation.accuracy !== null &&
          state.gpsLocation.capturedAt !== null
        ) {
          state.gpsLocation.confirmed = true;
        }
      },

      clearGpsLocation: (state) => {
        state.gpsLocation = {
          latitude: null,
          longitude: null,
          accuracy: null,
          capturedAt: null,
          confirmed: false,
        };
      },

      loadDraft: (state, action) => {
        const draft = action.payload || {};
        const draftGps = draft.gpsLocation;
        return {
          ...state,
          ...draft,
          gpsLocation: draftGps && typeof draftGps === "object"
            ? {
                latitude: draftGps.latitude ?? null,
                longitude: draftGps.longitude ?? null,
                accuracy: draftGps.accuracy ?? null,
                capturedAt: draftGps.capturedAt ?? null,
                confirmed: Boolean(draftGps.confirmed),
              }
            : initialState.gpsLocation,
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