import React, { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMySpaces, deleteListing } from '../../redux/features/Listing/listingSlice';
import listingApi from '../../api/listingApi';
import GpsLocationCapture from '../Location/GpsLocationCapture';
import {
  isConfirmedGpsCapture,
  isGpsVerifiedCapture,
  getLocationSource,
  LOCATION_SOURCES,
  formatCapturedTime,
} from '../../utils/gps';
import {
  Plus,
  Search,
  Building2,
  CheckCircle2,
  User,
  Star,
  TrendingUp,
  Eye,
  Pencil,
  Trash2,
  X,
  MapPin,
  Calendar,
  DollarSign,
  Clock,
  FileText,
  Check,
  Info,
  ShieldCheck,
  AlertTriangle,
  Crosshair,
  Loader2
} from "lucide-react";

// Custom utility style to hide scrollbar in scrollable sections
const scrollbarHiddenStyle = `
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
`;

// Animated Counter component matching Dashboard design


const MySpace = ({ActivePage,setActivePage}) => {
  const dispatch = useDispatch();
  const { deletingId } = useSelector((state) => state.listing);
  const [spaces, setSpaces] = useState([]);
  const [deleteTargetSpace, setDeleteTargetSpace] = useState(null);
  const [deleteModalError, setDeleteModalError] = useState(null);
  const [feedbackBanner, setFeedbackBanner] = useState(null); // { type: 'success' | 'error', message: string }
  const deleteInFlightRef = useRef(false);

  const openDeleteModal = (space) => {
    const id = space?.id || space?._id;
    if (!id || deleteInFlightRef.current) return;
    setDeleteModalError(null);
    setDeleteTargetSpace(space);
  };

  const closeDeleteModal = () => {
    if (deleteInFlightRef.current) return;
    setDeleteTargetSpace(null);
    setDeleteModalError(null);
  };

  const handleConfirmDelete = async () => {
    const targetId = deleteTargetSpace?.id || deleteTargetSpace?._id;
    if (!targetId || deleteInFlightRef.current) return;

    deleteInFlightRef.current = true;
    setDeleteModalError(null);
    setFeedbackBanner(null);

    try {
      await dispatch(deleteListing(targetId)).unwrap();
      const deletedTitle = deleteTargetSpace?.title || "Storage space";
      setSpaces((prev) => prev.filter((s) => (s.id || s._id) !== targetId));
      if (selectedSpace && (selectedSpace.id || selectedSpace._id) === targetId) {
        setSelectedSpace(null);
      }
      setDeleteTargetSpace(null);
      setFeedbackBanner({
        type: "success",
        message: `"${deletedTitle}" has been deleted. Historical booking and conversation records are preserved.`,
      });
    } catch (err) {
      const status = typeof err === "object" ? err?.status : null;
      const rawMessage =
        typeof err === "string" ? err : err?.message || "Failed to delete storage space.";
      const message =
        status === 401
          ? "Your session has expired. Please sign in again to delete this storage space."
          : rawMessage;
      setDeleteModalError(message);
    } finally {
      deleteInFlightRef.current = false;
    }
  };

  const [selectedSpace, setSelectedSpace] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [locationModalSpace, setLocationModalSpace] = useState(null);
  const [pendingGps, setPendingGps] = useState({
    latitude: null,
    longitude: null,
    accuracy: null,
    capturedAt: null,
    confirmed: false,
  });
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationSaveError, setLocationSaveError] = useState(null);

  const openUpdateLocationModal = (space) => {
    setLocationModalSpace(space);
    setPendingGps({
      latitude: null,
      longitude: null,
      accuracy: null,
      capturedAt: null,
      locationSource: null,
      confirmed: false,
    });
    setLocationSaveError(null);
  };

  const handleSaveUpdatedLocation = async () => {
    if (!locationModalSpace || !isConfirmedGpsCapture(pendingGps)) {
      setLocationSaveError("Please capture or extract and confirm a storage location first.");
      return;
    }

    setSavingLocation(true);
    setLocationSaveError(null);
    try {
      const targetId = locationModalSpace.id || locationModalSpace._id;
      const source = getLocationSource(pendingGps) || LOCATION_SOURCES.BROWSER_GPS;
      const payload = {
        latitude: pendingGps.latitude,
        longitude: pendingGps.longitude,
        locationSource: source,
        locationCapturedAt: pendingGps.capturedAt,
      };
      if (source === LOCATION_SOURCES.BROWSER_GPS && pendingGps.accuracy != null) {
        payload.gpsAccuracy = pendingGps.accuracy;
      }
      const res = await listingApi.updateListing(targetId, payload);
      const updatedListing = res?.listing;
      if (updatedListing) {
        setSpaces((prev) =>
          prev.map((s) =>
            (s.id || s._id) === (updatedListing.id || updatedListing._id)
              ? updatedListing
              : s
          )
        );
        if (selectedSpace && (selectedSpace.id || selectedSpace._id) === targetId) {
          setSelectedSpace(updatedListing);
        }
      }
      setLocationModalSpace(null);
    } catch (err) {
      setLocationSaveError(err?.message || "Failed to update listing GPS location.");
    } finally {
      setSavingLocation(false);
    }
  };

  useEffect(() => {
    async function fetchSpaces() {
      try {
        const action = await dispatch(fetchMySpaces());
        if (fetchMySpaces.fulfilled.match(action)) {
          setSpaces(action.payload.listings || []);
        }
      } catch (error) {
        console.error("Error fetching spaces:", error);
      }
    }
    fetchSpaces();
  }, [dispatch]);

  return (
    <>
      <div className="flex flex-col min-h-full w-full bg-[#FBFDFE]">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-4 sm:py-6 shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Left */}
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                My Spaces
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
                Manage your storage listings.
              </p>
            </div>

            {/* Right */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-3">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial">
                <Search
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search listings, locations..."
                  className="w-full sm:w-64 lg:w-72 rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Filter */}
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 overflow-x-auto no-scrollbar">
                <button className="flex-1 sm:flex-initial rounded-lg bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-blue-600 shadow-sm whitespace-nowrap">
                  All
                </button>
                <button className="flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-white whitespace-nowrap">
                  Available
                </button>
                <button className="flex-1 sm:flex-initial rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-white whitespace-nowrap">
                  Occupied
                </button>
              </div>

              {/* Button */}
              <button
                onClick={() => setActivePage("ListSpace")}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 sm:px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white shadow-md transition hover:bg-blue-600 whitespace-nowrap cursor-pointer"
              >
                <Plus size={18} strokeWidth={2.5} />
                Add New Space
              </button>
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Total Spaces */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  TOTAL SPACES
                </span>

                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-blue-500" />
                </div>
              </div>

              <h2 className="mt-2 text-3xl font-black text-slate-900">
                {spaces.length}
              </h2>

              <p className="mt-2 text-xs font-semibold text-slate-400">
                Listed listings capacity
              </p>
            </div>

            {/* Available */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  AVAILABLE
                </span>

                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                </div>
              </div>

              <h2 className="mt-2 text-3xl font-black text-slate-900">
                7
              </h2>

              <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-500">
                <TrendingUp className="w-3.5 h-3.5" />
                Ready to rent immediately 
              </p>
            </div>

            {/* Occupied */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  OCCUPIED
                </span>

                <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center">
                  <User className="w-5 h-5 text-violet-500" />
                </div>
              </div>

              <h2 className="mt-2 text-3xl font-black text-slate-900">
                1
              </h2>

              <p className="mt-2 text-xs font-semibold text-violet-500">
                Active subscription leases
              </p>
            </div>

            {/* Average Rating */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-2xl transition-all duration-300 hover:-translate-y-1">
              <div className="flex items-start justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  AVERAGE RATING
                </span>

                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                  <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                </div>
              </div>

              <h2 className="mt-2 text-3xl font-black text-slate-900">
                4.8
              </h2>

              <p className="mt-2 text-xs font-semibold text-amber-500">
                Based on recent host ratings
              </p>
            </div>

          </div>
        </div>
        {/* Space Cards */}
        <div className="px-4 sm:px-6 lg:px-8 py-6 flex-1">
          {feedbackBanner && (
            <div
              role="status"
              className={`mb-4 rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm font-medium ${
                feedbackBanner.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-800"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedbackBanner.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <span>{feedbackBanner.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-4">Listed Spaces</h2>
          {spaces.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No active storage spaces</p>
              <p className="text-xs text-slate-500">Click &ldquo;Add New Space&rdquo; to list your first storage space.</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
            {spaces.map((space, idx) => {
              const spaceId = space.id || space._id;
              const coverImage = space.images && space.images.length > 0
                ? space.images[0].url
                : space.image || null;
              const addressText = (space.street && space.city)
                ? `${space.street}, ${space.city}`
                : space.address;
              const areaText = (space.area && space.unit)
                ? `${space.area} ${space.unit}`
                : space.area;
              const accessHours = space.accessHours || space.access;
              const durationText = (space.minDuration && space.maxDuration)
                ? `${space.minDuration}-${space.maxDuration}`
                : space.duration;
              const isDeletingThis = deletingId === spaceId;
              return (

                <div
                  key={spaceId || `space-${idx}`}
                  className="cursor-pointer w-full overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 flex flex-col"
                >
                  {/* Image */}
                  <div className="relative h-40 bg-slate-100">
                    {coverImage ? (
                      <img
                        src={coverImage}
                        alt={space.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <Building2 className="w-10 h-10" />
                      </div>
                    )}

                    <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent" />

                    <div className="absolute bottom-4 left-4 flex gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold text-white ${space.availableImmediately == true
                          ? "bg-emerald-500"
                          : "bg-red-500"
                          }`}
                      >
                        {space.status}
                      </span>

                      <span className="rounded-full bg-white/90 backdrop-blur px-3 py-1 text-xs font-semibold text-slate-800">
                        {space.category}
                      </span>

                      {space.isRealGpsVerified ??
                      (space.locationVerified &&
                        space.locationSource === "browser_gps" &&
                        !space.isTestData) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 backdrop-blur px-2.5 py-1 text-[10px] font-bold text-white">
                          <ShieldCheck className="w-3 h-3" />
                          GPS Verified
                        </span>
                      ) : space.locationStatus === "test_fixture" ||
                        (space.locationVerified &&
                          (space.isTestData ||
                            space.locationSource === "test_seed" ||
                            space.locationSource === "test_seed_fixture")) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600/90 backdrop-blur px-2.5 py-1 text-[10px] font-bold text-white">
                          <AlertTriangle className="w-3 h-3" />
                          Dev Fixture
                        </span>
                      ) : space.locationStatus === "submitted" ||
                        (!space.locationVerified &&
                          space.locationSource === "google_maps_link") ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/90 backdrop-blur px-2.5 py-1 text-[10px] font-bold text-white">
                          <MapPin className="w-3 h-3" />
                          Location Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 backdrop-blur px-2.5 py-1 text-[10px] font-bold text-white">
                          <AlertTriangle className="w-3 h-3" />
                          Location Unverified
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-4 ">
                    <div className="flex justify-between">
                      <div>
                        <h2 className="text-lg font-bold">{space.title}</h2>

                        <p className="text-sm text-slate-500 mt-1">
                          📍 {addressText}
                        </p>
                      </div>

                      <div className="text-right">
                        <h2 className="text-lg font-bold text-blue-600">
                          ₹{space.price}
                        </h2>
                        <span className="text-xs text-slate-400">/ month</span>
                      </div>
                    </div>

                    {/* Specs */}
                    <div className="mt-5 grid grid-cols-3 gap-2">
                      <div className="rounded-2xl bg-slate-50 p-1 text-center">
                        <p className="text-[11px] uppercase text-slate-400">Area</p>
                        <p className="text-sm">{areaText}</p>
                      </div>

                      <div className="rounded-2xl bg-slate-50 p-1 text-center">
                        <p className="text-[11px] uppercase text-slate-400">Access</p>
                        <p className=" text-sm">{accessHours}</p>
                      </div>

                      <div className="rounded-2xl bg-slate-50 p-1 text-center">
                        <p className="text-[11px] uppercase text-slate-400">
                          Duration
                        </p>
                        <p className=" text-sm">{durationText}</p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-3 pt-3 border-t border-slate-200 flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedSpace(space);
                          setActiveImageIndex(0);
                        }}
                        className="flex-1 rounded-xl bg-slate-900 py-2 text-white font-semibold flex items-center justify-center gap-2 hover:bg-slate-800"
                      >
                        <Eye className="w-4 h-4" />
                        View
                      </button>

                      <button className="flex-1 rounded-xl border border-slate-200 py-2 font-semibold flex items-center justify-center gap-2 hover:bg-blue-50 hover:text-blue-600">
                        <Pencil className="w-4 h-4" />
                        Edit
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete ${space.title || "space"}`}
                        disabled={!spaceId || Boolean(deletingId)}
                        onClick={(e) => {
                          e.stopPropagation();
                          openDeleteModal(space);
                        }}
                        className="w-12 rounded-xl border border-slate-200 flex items-center justify-center hover:bg-red-50 hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        {isDeletingThis ? (
                          <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                        ) : (
                          <Trash2 className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      </div>

      {/* Styled Utility Scrollbar CSS Injection */}
      <style dangerouslySetInnerHTML={{ __html: scrollbarHiddenStyle }} />

      {/* Premium View Space Details Modal */}
      {selectedSpace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col my-8">

            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600 uppercase tracking-wide">
                  {selectedSpace.category}
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 mt-1">{selectedSpace.title}</h2>
              </div>
              <button
                onClick={() => setSelectedSpace(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto no-scrollbar flex-1 space-y-6">

              {/* Gallery / Images Section */}
              <div>
                {/* Main Large Image */}
                <div className="relative h-56 sm:h-80 md:h-96 rounded-2xl overflow-hidden bg-slate-100">
                  <img
                    src={
                      selectedSpace.images && selectedSpace.images.length > 0
                        ? selectedSpace.images[activeImageIndex]?.url
                        : selectedSpace.image
                    }
                    alt={selectedSpace.title}
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                </div>

                {/* Thumbnails */}
                {selectedSpace.images && selectedSpace.images.length > 1 && (
                  <div className="flex gap-2 mt-3 overflow-x-auto py-1">
                    {selectedSpace.images.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition ${activeImageIndex === idx ? "border-blue-500 scale-95" : "border-transparent opacity-75 hover:opacity-100"
                          }`}
                      >
                        <img src={img.url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 2-Column Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                {/* Left Column: Basic Details, Location, Rules */}
                <div className="space-y-6">

                  {/* Description */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <FileText className="w-5 h-5 text-blue-500" /> Description
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100 whitespace-pre-wrap">
                      {selectedSpace.description || "No description provided."}
                    </p>
                  </div>

                  {/* Full Location */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-500" /> Full Location
                      </h3>
                      {selectedSpace.isRealGpsVerified ??
                      (selectedSpace.locationVerified &&
                        selectedSpace.locationSource === "browser_gps" &&
                        !selectedSpace.isTestData) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          GPS Verified
                        </span>
                      ) : selectedSpace.locationStatus === "test_fixture" ||
                        (selectedSpace.locationVerified &&
                          (selectedSpace.isTestData ||
                            selectedSpace.locationSource === "test_seed" ||
                            selectedSpace.locationSource === "test_seed_fixture")) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Dev Fixture (Not Real GPS)
                        </span>
                      ) : selectedSpace.locationStatus === "submitted" ||
                        (!selectedSpace.locationVerified &&
                          selectedSpace.locationSource === "google_maps_link") ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                          <MapPin className="w-3.5 h-3.5" />
                          Location Submitted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Location Unverified
                        </span>
                      )}
                    </div>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm text-slate-600 space-y-2">
                      <p><span className="font-semibold text-slate-700">Street:</span> {selectedSpace.street || selectedSpace.address || "N/A"}</p>
                      <p><span className="font-semibold text-slate-700">City:</span> {selectedSpace.city || "N/A"}</p>
                      <p><span className="font-semibold text-slate-700">State:</span> {selectedSpace.state || "N/A"}</p>
                      <p><span className="font-semibold text-slate-700">Pincode:</span> {selectedSpace.pincode || "N/A"}</p>
                      {selectedSpace.latitude != null && selectedSpace.longitude != null && (
                        <p className="text-xs text-slate-500 font-mono pt-1 border-t border-slate-200/70">
                          GPS: {Number(selectedSpace.latitude).toFixed(6)}, {Number(selectedSpace.longitude).toFixed(6)}
                          {selectedSpace.gpsAccuracy ? ` (±${Math.round(selectedSpace.gpsAccuracy)}m)` : ""}
                          {selectedSpace.locationCapturedAt ? ` • ${formatCapturedTime(selectedSpace.locationCapturedAt)}` : ""}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => openUpdateLocationModal(selectedSpace)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-[#2B7FFF] text-[#2B7FFF] hover:text-white text-xs font-bold transition cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        {selectedSpace.locationVerified ? "Update GPS Location" : "Verify Location with GPS"}
                      </button>
                    </div>
                  </div>

                  {/* Space Rules */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <Info className="w-5 h-5 text-blue-500" /> Space Rules & Policies
                    </h3>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm text-slate-600 space-y-3">
                      <div>
                        <p className="font-semibold text-slate-700 mb-1">Cancellation Policy:</p>
                        <span className="inline-block rounded-lg bg-orange-50 text-orange-600 px-3 py-1 text-xs font-bold uppercase tracking-wider">
                          {selectedSpace.cancellationPolicy || "moderate"}
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700 mb-1">House Rules:</p>
                        <p className="whitespace-pre-wrap">{selectedSpace.rules || "No specific rules listed."}</p>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Right Column: Pricing, Space, Booking, Amenities */}
                <div className="space-y-6">

                  {/* Pricing & Duration */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <DollarSign className="w-5 h-5 text-blue-500" /> Rental & Pricing Details
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Monthly Price</p>
                        <p className="text-lg font-extrabold text-blue-600 mt-1">₹{selectedSpace.price}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Security Deposit</p>
                        <p className="text-lg font-extrabold text-slate-700 mt-1">₹{selectedSpace.securityDeposit || 0}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Late Fee Rate</p>
                        <p className="text-lg font-extrabold text-slate-700 mt-1">₹{selectedSpace.lateFee || 0}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Rental Period</p>
                        <p className="text-sm font-semibold text-slate-700 mt-1">
                          {selectedSpace.minDuration && selectedSpace.maxDuration
                            ? `${selectedSpace.minDuration} to ${selectedSpace.maxDuration}`
                            : selectedSpace.duration || "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Space Specifications */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <Clock className="w-5 h-5 text-blue-500" /> Space Specifications
                    </h3>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Area</p>
                        <p className="text-sm font-bold text-slate-700 mt-1">{selectedSpace.area}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Unit</p>
                        <p className="text-sm font-bold text-slate-700 mt-1">{selectedSpace.unit || "sq ft"}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Access Hours</p>
                        <p className="text-xs font-bold text-slate-700 mt-1">{selectedSpace.accessHours || selectedSpace.access}</p>
                      </div>
                    </div>
                  </div>

                  {/* Availability */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <Calendar className="w-5 h-5 text-blue-500" /> Availability
                    </h3>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm text-slate-600 space-y-2">
                      <p>
                        <span className="font-semibold text-slate-700">Available Immediately:</span>{" "}
                        {selectedSpace.availableImmediately === true || selectedSpace.availableImmediately === "true" ? (
                          <span className="text-emerald-600 font-bold">Yes</span>
                        ) : (
                          <span className="text-amber-600 font-bold">No</span>
                        )}
                      </p>
                      {!(selectedSpace.availableImmediately === true || selectedSpace.availableImmediately === "true") && (
                        <>
                          <p>
                            <span className="font-semibold text-slate-700">Available From:</span>{" "}
                            {selectedSpace.availableFrom ? new Date(selectedSpace.availableFrom).toLocaleDateString('en-IN') : "N/A"}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-700">Available Until:</span>{" "}
                            {selectedSpace.availableUntil ? new Date(selectedSpace.availableUntil).toLocaleDateString('en-IN') : "N/A"}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Booking Preferences */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <Check className="w-5 h-5 text-blue-500" /> Booking Preferences
                    </h3>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm text-slate-600">
                      {(() => {
                        let prefs = {};
                        if (selectedSpace.bookingPrefs) {
                          if (typeof selectedSpace.bookingPrefs === 'string') {
                            try { prefs = JSON.parse(selectedSpace.bookingPrefs); } catch (e) { }
                          } else {
                            prefs = selectedSpace.bookingPrefs;
                          }
                        }
                        const prefLabels = {
                          instantBooking: "Instant Booking Enabled",
                          manualApproval: "Requires Manual Approval",
                          weekendBookings: "Weekend Bookings Allowed",
                          longTermOnly: "Long Term Only",
                          recurringRentals: "Recurring Rentals Allowed",
                          autoRenewal: "Auto-Renewal Eligible"
                        };
                        const activePrefs = Object.entries(prefLabels).filter(([key]) => prefs && prefs[key] === true);
                        if (activePrefs.length === 0) {
                          return <p className="text-slate-400 italic">No specific preferences set</p>;
                        }
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activePrefs.map(([key, label]) => (
                              <div key={key} className="flex items-center gap-2 text-slate-700">
                                <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span>{label}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Amenities */}
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                      <Check className="w-5 h-5 text-blue-500" /> Amenities
                    </h3>
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-sm text-slate-600">
                      {(() => {
                        let amenitiesObj = {};
                        if (selectedSpace.amenities) {
                          if (typeof selectedSpace.amenities === 'string') {
                            try { amenitiesObj = JSON.parse(selectedSpace.amenities); } catch (e) { }
                          } else {
                            amenitiesObj = selectedSpace.amenities;
                          }
                        }
                        const amenityLabels = {
                          climateControlled: "Climate Controlled",
                          cctvSurveillance: "CCTV Surveillance",
                          lockAvailable: "Lock Available",
                          lighting: "Lighting",
                          electricity: "Electricity",
                          fireSafety: "Fire Safety",
                          insurance: "Insurance Covered",
                          loadingAssistance: "Loading Assistance"
                        };
                        const activeAmenities = Object.entries(amenityLabels).filter(([key]) => amenitiesObj && amenitiesObj[key] === true);
                        if (activeAmenities.length === 0) {
                          return <p className="text-slate-400 italic">No amenities specified</p>;
                        }
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeAmenities.map(([key, label]) => (
                              <div key={key} className="flex items-center gap-2 text-slate-700">
                                <Check className="w-4 h-4 text-blue-500 shrink-0" />
                                <span>{label}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                </div>

              </div>

            </div>

          </div>
        </div>
      )}

      {/* Delete Space Confirmation Modal */}
      {deleteTargetSpace && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-space-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4.5 h-4.5" />
                </div>
                <h3
                  id="delete-space-title"
                  className="text-base sm:text-lg font-extrabold text-slate-900"
                >
                  Delete Space
                </h3>
              </div>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={closeDeleteModal}
                aria-label="Close delete confirmation"
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 disabled:opacity-40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 flex items-center gap-3">
                {deleteTargetSpace.images?.[0]?.url || deleteTargetSpace.image ? (
                  <img
                    src={deleteTargetSpace.images?.[0]?.url || deleteTargetSpace.image}
                    alt={deleteTargetSpace.title}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-200"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-200 text-slate-400 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {deleteTargetSpace.title || "Untitled Space"}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {[deleteTargetSpace.category, deleteTargetSpace.city]
                      .filter(Boolean)
                      .join(" • ") || "Storage Space"}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                Are you sure you want to delete this storage space? This action
                cannot be undone.
              </p>

              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
                Historical booking and conversation records are preserved.
                Spaces with active or confirmed bookings cannot be deleted.
              </p>

              {deleteModalError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-800 font-medium"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{deleteModalError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={closeDeleteModal}
                  className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={handleConfirmDelete}
                  className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {deletingId ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Delete Space
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update GPS Location Modal for Existing Listings */}
      {locationModalSpace && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden my-auto">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Update Listing GPS Location
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {locationModalSpace.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLocationModalSpace(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <GpsLocationCapture
                gpsLocation={pendingGps}
                onCapture={(coords) => {
                  setLocationSaveError(null);
                  setPendingGps(coords);
                }}
                onConfirm={() => {
                  setLocationSaveError(null);
                  setPendingGps((prev) => ({ ...prev, confirmed: true }));
                }}
                onClear={() =>
                  setPendingGps({
                    latitude: null,
                    longitude: null,
                    accuracy: null,
                    capturedAt: null,
                    locationSource: null,
                    confirmed: false,
                  })
                }
              />

              {locationSaveError && (
                <p className="text-xs font-semibold text-red-600">
                  {locationSaveError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLocationModalSpace(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!isConfirmedGpsCapture(pendingGps) || savingLocation}
                  onClick={handleSaveUpdatedLocation}
                  className="px-5 py-2 rounded-xl bg-[#2B7FFF] hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
                >
                  {savingLocation
                    ? "Saving..."
                    : isGpsVerifiedCapture(pendingGps)
                    ? "Save Verified Location"
                    : "Save Submitted Location"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default MySpace;
