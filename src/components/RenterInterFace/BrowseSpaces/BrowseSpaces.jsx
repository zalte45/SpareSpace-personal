import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  fetchNearbyListings,
  setUserCurrentLocation,
  setSearchCenter,
  setGpsPermissionState,
  setAvailabilityFilter,
  setActiveListingId,
} from "../../../redux/features/Listing/listingSlice";
import { fetchFavorites } from "../../../redux/features/Favorite/favoriteSlice";
import { reverseGeocodeCoords, isGoogleMapsConfigured } from "../../../lib/googleMapsLoader";
import ListingCard from "./ListingCard";
import GoogleNearbyMap from "../../Maps/GoogleNearbyMap";
import ManualLocationPanel from "../../Maps/ManualLocationPanel";
import {
  MapPin,
  Map as MapIcon,
  List,
  Loader2,
  Crosshair,
  RefreshCw,
  AlertCircle,
  Info,
  Search,
} from "lucide-react";

const PAGE_SIZE = 20;

const CATEGORY_OPTIONS = [
  "",
  "Garage",
  "Room",
  "Attic",
  "Basement",
  "Parking",
  "Storage Unit",
  "Warehouse",
  "Shed",
];

const BrowseSpaces = () => {
  const dispatch = useDispatch();
  const {
    searchCenter,
    gpsPermissionStatus,
    gpsError,
    availability,
    radiusUsedKm,
    expandedRadius,
    expansionMessage,
    nearbyListings,
    nearbyTotal,
    nearbyPage,
    nearbyHasMore,
    nearbyLoading,
    nearbyLoadingMore,
    nearbyError,
    activeListingId,
    nearbyLastQueryKey,
  } = useSelector((state) => state.listing);

  const isLoggedIn = useSelector((state) => state.user?.isLoggedIn);

  const [mobileView, setMobileView] = useState("list"); // "list" | "map"
  const [showLocationPanel, setShowLocationPanel] = useState(false);
  const [pinSelectMode, setPinSelectMode] = useState(false);
  const [draftPin, setDraftPin] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const gpsRequestedRef = useRef(false);

  // Request browser GPS location once on initial visit if no session searchCenter exists
  const requestBrowserLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      dispatch(
        setGpsPermissionState({
          status: "error",
          error:
            "Browser geolocation is not supported. Please choose a search location manually.",
        })
      );
      setShowLocationPanel(true);
      return;
    }

    dispatch(setGpsPermissionState({ status: "requesting", error: null }));

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const accuracy = Number(position.coords.accuracy.toFixed(1));
        const capturedAt = new Date(position.timestamp || Date.now()).toISOString();

        // Store actual detected GPS separately from searchCenter
        dispatch(setUserCurrentLocation({ lat, lng, accuracy, capturedAt }));
        dispatch(setGpsPermissionState({ status: "granted", error: null }));

        const label = isGoogleMapsConfigured()
          ? await reverseGeocodeCoords(lat, lng)
          : "Current GPS Location";

        dispatch(
          setSearchCenter({
            lat,
            lng,
            label,
            source: "gps",
          })
        );
        setShowLocationPanel(false);
        setPinSelectMode(false);
        setDraftPin(null);
      },
      (err) => {
        const message =
          err?.code === 1
            ? "Location permission denied. Search a locality, city, or pincode, or pick a pin on the map."
            : err?.code === 3
            ? "Location detection timed out. Please retry or choose a location manually."
            : "Could not detect your location. Please search manually or place a pin on the map.";

        dispatch(
          setGpsPermissionState({
            status: err?.code === 1 ? "denied" : "error",
            error: message,
          })
        );
        setShowLocationPanel(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }, [dispatch]);

  useEffect(() => {
    if (isLoggedIn) {
      dispatch(fetchFavorites());
    }
  }, [dispatch, isLoggedIn]);

  useEffect(() => {
    if (gpsRequestedRef.current) return;
    gpsRequestedRef.current = true;
    if (!searchCenter) {
      queueMicrotask(() => requestBrowserLocation());
    }
  }, [searchCenter, requestBrowserLocation]);

  // Execute nearby search ONLY when searchCenter, availability, or category changes
  // (Skips redundant fetch when returning from Listing Details with same query key!)
  useEffect(() => {
    if (!searchCenter) return;
    const queryKey = `${Number(searchCenter.lat).toFixed(5)},${Number(
      searchCenter.lng
    ).toFixed(5)}|${availability}|${selectedCategory}|`;
    if (nearbyLastQueryKey === queryKey && nearbyListings.length > 0) {
      return;
    }
    if (nearbyLastQueryKey === queryKey && !nearbyLoading && !nearbyError) {
      return;
    }

    dispatch(
      fetchNearbyListings({
        lat: searchCenter.lat,
        lng: searchCenter.lng,
        availability,
        category: selectedCategory,
        page: 1,
        limit: PAGE_SIZE,
        append: false,
      })
    );
  }, [
    dispatch,
    searchCenter,
    availability,
    selectedCategory,
    nearbyLastQueryKey,
    nearbyListings.length,
    nearbyLoading,
    nearbyError,
  ]);

  const handleManualConfirmCenter = (center) => {
    dispatch(setSearchCenter(center));
    setPinSelectMode(false);
    setDraftPin(null);
    setShowLocationPanel(false);
  };

  const handleRefreshSearch = () => {
    if (!searchCenter) {
      requestBrowserLocation();
      return;
    }
    dispatch(
      fetchNearbyListings({
        lat: searchCenter.lat,
        lng: searchCenter.lng,
        availability,
        category: selectedCategory,
        page: 1,
        limit: PAGE_SIZE,
        append: false,
      })
    );
  };

  const handleLoadMore = () => {
    if (!searchCenter || !nearbyHasMore || nearbyLoadingMore) return;
    dispatch(
      fetchNearbyListings({
        lat: searchCenter.lat,
        lng: searchCenter.lng,
        availability,
        category: selectedCategory,
        page: nearbyPage + 1,
        limit: PAGE_SIZE,
        append: true,
      })
    );
  };

  const handleSelectListing = useCallback(
    (listingId) => {
      dispatch(setActiveListingId(listingId));
      // Scroll selected card into view gently inside the list pane
      const cardEl = document.getElementById(`listing-card-${listingId}`);
      cardEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    [dispatch]
  );

  const handleTogglePinMode = () => {
    setPinSelectMode((prev) => {
      const next = !prev;
      if (next) {
        setDraftPin(
          searchCenter
            ? { lat: searchCenter.lat, lng: searchCenter.lng }
            : { lat: 18.5204, lng: 73.8567 }
        );
        setMobileView("map");
      } else {
        setDraftPin(null);
      }
      return next;
    });
  };

  const needsLocationSelection = !searchCenter || showLocationPanel;

  return (
    <div className="space-y-4">
      {/* Compact Header & Search Center Control Bar */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Active Search Center */}
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E9F2FF] text-[#2B7FFF] flex items-center justify-center shrink-0">
              <MapPin size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-extrabold text-gray-900">
                  Nearby Storage Spaces
                </h1>
                {searchCenter && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                    {radiusUsedKm} km radius
                  </span>
                )}
              </div>
              {gpsPermissionStatus === "requesting" && !searchCenter ? (
                <p className="text-xs text-[#2B7FFF] font-medium flex items-center gap-1.5 mt-0.5">
                  <Loader2 size={13} className="animate-spin" />
                  Detecting your current GPS location...
                </p>
              ) : searchCenter ? (
                <p className="text-xs text-gray-500 truncate mt-0.5">
                  Centered at{" "}
                  <strong className="text-gray-800">{searchCenter.label}</strong>{" "}
                  <span className="text-[11px] text-gray-400">
                    (
                    {searchCenter.source === "gps"
                      ? "GPS"
                      : searchCenter.source === "manual_pin"
                      ? "Map pin"
                      : "Manual"}
                    )
                  </span>
                </p>
              ) : (
                <p className="text-xs text-amber-700 font-medium mt-0.5">
                  Select a location to find GPS-verified spaces within 5 km.
                </p>
              )}
            </div>
          </div>

          {/* Right Controls: Availability Toggle (strictly Available | Booked) + Location Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Strictly 2 availability options (no "All") */}
            <div
              className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70"
              role="group"
              aria-label="Availability filter"
            >
              <button
                type="button"
                onClick={() => dispatch(setAvailabilityFilter("available"))}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  availability === "available"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Available
              </button>
              <button
                type="button"
                onClick={() => dispatch(setAvailabilityFilter("booked"))}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  availability === "booked"
                    ? "bg-white text-amber-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Booked
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowLocationPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#2B7FFF] hover:text-[#2B7FFF] text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <Crosshair size={14} />
              {searchCenter ? "Change Location" : "Pick Location"}
            </button>

            {searchCenter && (
              <button
                type="button"
                onClick={handleRefreshSearch}
                disabled={nearbyLoading}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer disabled:opacity-50"
                title="Refresh nearby results"
                aria-label="Refresh nearby results"
              >
                <RefreshCw
                  size={15}
                  className={nearbyLoading ? "animate-spin" : ""}
                />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Strip + Mobile Map/List Toggle */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORY_OPTIONS.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat || "all-cats"}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer border ${
                    isSelected
                      ? "bg-[#2B7FFF] text-white border-[#2B7FFF]"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {cat || "All Types"}
                </button>
              );
            })}
          </div>

          {/* Mobile List / Map Toggle */}
          <div className="inline-flex lg:hidden rounded-xl bg-slate-100 p-1 border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                mobileView === "list"
                  ? "bg-white text-[#2B7FFF] shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <List size={14} />
              List
            </button>
            <button
              type="button"
              onClick={() => setMobileView("map")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                mobileView === "map"
                  ? "bg-white text-[#2B7FFF] shadow-xs"
                  : "text-slate-600"
              }`}
            >
              <MapIcon size={14} />
              Map
            </button>
          </div>
        </div>
      </div>

      {/* Manual Location Picker (shown on GPS denial/error or when user clicks Change Location) */}
      {needsLocationSelection && (
        <ManualLocationPanel
          searchCenter={searchCenter}
          pinSelectMode={pinSelectMode}
          draftPin={draftPin}
          onTogglePinMode={handleTogglePinMode}
          onConfirmCenter={handleManualConfirmCenter}
          onRetryGps={requestBrowserLocation}
          gpsError={gpsPermissionStatus === "denied" || gpsPermissionStatus === "error" ? gpsError : null}
          gpsLoading={gpsPermissionStatus === "requesting"}
          onClose={searchCenter ? () => {
            setShowLocationPanel(false);
            setPinSelectMode(false);
            setDraftPin(null);
          } : null}
        />
      )}

      {/* Automatic 5 km -> 10 km Expansion Notice */}
      {searchCenter && expandedRadius && expansionMessage && !nearbyLoading && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs font-semibold text-blue-800">
          <Info size={16} className="text-[#2B7FFF] shrink-0 mt-0.5" />
          <span>{expansionMessage}</span>
        </div>
      )}

      {/* Split Map & Listing Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LISTINGS PANEL */}
        <div
          className={`${
            mobileView === "list" ? "block" : "hidden"
          } lg:block lg:col-span-6 xl:col-span-6 space-y-4`}
        >
          {/* Results count bar */}
          {searchCenter && !nearbyLoading && !nearbyError && (
            <div className="flex items-center justify-between text-xs text-gray-500 px-1">
              <span>
                Showing{" "}
                <strong className="text-gray-900">{nearbyListings.length}</strong>{" "}
                of <strong className="text-gray-900">{nearbyTotal}</strong>{" "}
                GPS-verified {availability} space{nearbyTotal !== 1 ? "s" : ""} within{" "}
                <strong className="text-gray-900">{radiusUsedKm} km</strong>
              </span>
              <span className="text-[11px] font-medium text-gray-400">
                Sorted nearest first
              </span>
            </div>
          )}

          {/* Loading State */}
          {(nearbyLoading || (gpsPermissionStatus === "requesting" && !searchCenter)) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-gray-100 h-72 animate-pulse p-4 flex flex-col justify-between"
                >
                  <div className="bg-gray-200 h-40 rounded-xl w-full" />
                  <div className="space-y-2 mt-3">
                    <div className="bg-gray-200 h-4 rounded w-3/4" />
                    <div className="bg-gray-200 h-3 rounded w-1/2" />
                  </div>
                  <div className="bg-gray-200 h-8 rounded-xl w-full mt-3" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!nearbyLoading && nearbyError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center space-y-3">
              <AlertCircle size={32} className="mx-auto text-red-500" />
              <p className="text-sm font-bold text-red-800">{nearbyError}</p>
              <button
                type="button"
                onClick={handleRefreshSearch}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                Retry Search
              </button>
            </div>
          )}

          {/* Waiting for location selection */}
          {!searchCenter && gpsPermissionStatus !== "requesting" && !nearbyLoading && (
            <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-3">
              <div className="w-14 h-14 bg-[#E9F2FF] text-[#2B7FFF] rounded-2xl flex items-center justify-center mx-auto">
                <MapPin size={28} />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Choose a search location to begin
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Allow browser GPS access or search for a locality, city, or pincode above
                to discover verified storage spaces within 5 km.
              </p>
            </div>
          )}

          {/* Empty State (after 5 km -> 10 km expansion) */}
          {searchCenter && !nearbyLoading && !nearbyError && nearbyListings.length === 0 && (
            <div className="bg-white border border-gray-100 rounded-3xl p-10 text-center space-y-3 shadow-xs">
              <div className="w-14 h-14 bg-[#E9F2FF] text-[#2B7FFF] rounded-2xl flex items-center justify-center mx-auto">
                <Search size={28} />
              </div>
              <h3 className="text-base font-bold text-gray-900">
                No verified {availability} spaces found within {radiusUsedKm} km
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Only listings with genuine browser GPS verification are shown in nearby
                search. Try switching between Available and Booked, clearing the type
                filter, or searching a different locality.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("")}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Clear Type Filter
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowLocationPanel(true)}
                  className="px-4 py-2 rounded-xl bg-[#2B7FFF] text-white text-xs font-bold hover:bg-blue-600 cursor-pointer"
                >
                  Search Another Location
                </button>
              </div>
            </div>
          )}

          {/* Results Grid */}
          {searchCenter && !nearbyLoading && !nearbyError && nearbyListings.length > 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {nearbyListings.map((listing) => {
                  const id = listing.id || listing._id;
                  return (
                    <ListingCard
                      key={id}
                      listing={listing}
                      isActive={activeListingId === id}
                      onSelect={handleSelectListing}
                    />
                  );
                })}
              </div>

              {/* Load More Pagination (20 per batch) */}
              {nearbyHasMore && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={nearbyLoadingMore}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#2B7FFF] hover:text-[#2B7FFF] text-xs font-bold text-slate-700 shadow-xs transition cursor-pointer disabled:opacity-60"
                  >
                    {nearbyLoadingMore ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Loading more spaces...
                      </>
                    ) : (
                      `Load More Spaces (${nearbyTotal - nearbyListings.length} remaining)`
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* GOOGLE MAPS PANEL */}
        <div
          className={`${
            mobileView === "map" ? "block" : "hidden"
          } lg:block lg:col-span-6 xl:col-span-6 lg:sticky lg:top-20`}
        >
          <GoogleNearbyMap
            searchCenter={searchCenter}
            radiusKm={radiusUsedKm}
            listings={nearbyListings}
            activeListingId={activeListingId}
            onSelectListing={handleSelectListing}
            pinSelectMode={pinSelectMode}
            draftPin={draftPin}
            onPickCenter={(pin) => setDraftPin(pin)}
          />
        </div>
      </div>
    </div>
  );
};

export default BrowseSpaces;
