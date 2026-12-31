import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { fetchListingById, clearSelectedListing } from "../../../redux/features/Listing/listingSlice";
import ImageGallery from "./ImageGallery";
import BookingCard from "./BookingCard";
import ReviewSection from "./ReviewSection";
import ReportModal from "./ReportModal";
import GoogleLocationPreview from "../../Maps/GoogleLocationPreview";
import listingApi from "../../../api/listingApi";
import { formatApproximateLocation } from "../../../utils/gps";
import {
  MapPin,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Star,
  Flag,
  ChevronLeft,
  Loader2,
  Lock,
} from "lucide-react";

const SpaceDetails = () => {
  const { listingId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { selectedListing, selectedLoading, selectedError } = useSelector(
    (state) => state.listing
  );
  const isLoggedIn = useSelector((state) => state.user?.isLoggedIn);
  const currentUserId = useSelector((state) => state.loginInfo?.id);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [exactLocationState, setExactLocationState] = useState({
    listingId: null,
    data: null,
  });
  const [exactLocationLoading, setExactLocationLoading] = useState(false);
  const [exactLocationError, setExactLocationError] = useState(null);

  useEffect(() => {
    if (listingId) {
      dispatch(fetchListingById(listingId));
    }
    return () => {
      dispatch(clearSelectedListing());
    };
  }, [dispatch, listingId]);

  if (selectedLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 size={36} className="animate-spin text-[#2B7FFF]" />
        <p className="text-sm font-semibold text-gray-500">Loading space details...</p>
      </div>
    );
  }

  if (selectedError || !selectedListing) {
    return (
      <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center max-w-lg mx-auto my-12 space-y-4 shadow-xs">
        <AlertCircle size={48} className="mx-auto text-red-500" />
        <h2 className="text-xl font-bold text-gray-900">Space Not Found</h2>
        <p className="text-sm text-gray-500">
          {selectedError || "The space you are looking for does not exist or has been removed."}
        </p>
        <Link
          to="/spaces"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2B7FFF] text-white font-semibold text-xs rounded-xl hover:bg-blue-600 transition-colors"
        >
          <ChevronLeft size={16} />
          Back to Browse Spaces
        </Link>
      </div>
    );
  }

  const listing = selectedListing;
  const owner = listing.owner || {};
  const resolvedListingId = listing.id || listing._id;
  const resolvedOwnerId = typeof owner === "object" ? owner.id || owner._id : owner;
  const isOwnListing = Boolean(
    isLoggedIn && currentUserId && resolvedOwnerId && currentUserId === resolvedOwnerId
  );
  const isRealGpsVerified = Boolean(
    listing.isRealGpsVerified ??
      (listing.locationVerified &&
        listing.locationSource === "browser_gps" &&
        !listing.isTestData)
  );
  const isTestFixture = Boolean(
    listing.locationStatus === "test_fixture" ||
      (listing.locationVerified &&
        (listing.isTestData ||
          listing.locationSource === "test_seed" ||
          listing.locationSource === "test_seed_fixture"))
  );
  const isLinkSubmitted = Boolean(
    !listing.locationVerified &&
      (listing.locationStatus === "submitted" ||
        listing.locationSource === "google_maps_link")
  );
  const canViewExact = Boolean(listing.canAccessExactLocation || isOwnListing);
  const approximateLabel = formatApproximateLocation(listing);
  const approximatePincode =
    listing.approximateLocation?.pincode || listing.pincode || "";

  const exactLocation =
    exactLocationState.listingId === resolvedListingId
      ? exactLocationState.data
      : null;

  const handleLoadExactLocation = async () => {
    setExactLocationError(null);
    setExactLocationLoading(true);
    try {
      const res = await listingApi.getListingExactLocation(resolvedListingId);
      setExactLocationState({
        listingId: resolvedListingId,
        data: res?.location || null,
      });
    } catch (err) {
      setExactLocationError(
        err?.message || "You are not authorized to view the exact location."
      );
    } finally {
      setExactLocationLoading(false);
    }
  };

  const handleMessageHost = () => {
    if (!isLoggedIn) {
      navigate("/SignIn-Up");
      return;
    }
    if (isOwnListing) return;
    navigate(`/messages?listingId=${resolvedListingId}`);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Navigation Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to="/spaces"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#2B7FFF] transition-colors"
        >
          <ChevronLeft size={16} />
          Back to all spaces
        </Link>

        <button
          onClick={() => setReportModalOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors cursor-pointer"
        >
          <Flag size={14} />
          Report Listing
        </button>
      </div>

      {/* Main Grid: Info + Sticky Booking Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Details & Images */}
        <div className="lg:col-span-2 space-y-8">
          {/* Gallery */}
          <ImageGallery images={listing.images} title={listing.title} />

          {/* Basic Header Info */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#2B7FFF] bg-[#E9F2FF] px-3 py-1 rounded-full">
                {listing.category}
              </span>
              <div className="flex items-center gap-1 text-amber-500 font-bold text-sm">
                <Star size={16} className="fill-amber-400" />
                <span>4.8</span>
                <span className="text-gray-400 font-normal text-xs">(12 reviews)</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-snug">
              {listing.title}
            </h1>

            <div className="flex items-center gap-1.5 text-sm text-gray-500 flex-wrap">
              <MapPin size={16} className="text-[#2B7FFF] shrink-0" />
              <span>
                Approximate location: <strong className="text-gray-800">{approximateLabel}</strong>
                {approximatePincode ? ` (${approximatePincode})` : ""}
              </span>
            </div>

            {/* GPS Verification Status Banner */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {isRealGpsVerified ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                  <ShieldCheck size={14} />
                  GPS Verified Location
                </span>
              ) : isTestFixture ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
                  <AlertTriangle size={14} />
                  Simulated Fixture (Not Real GPS)
                </span>
              ) : isLinkSubmitted ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold">
                  <MapPin size={14} />
                  Location Submitted (Not GPS Verified)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  <AlertTriangle size={14} />
                  Location Not GPS Verified
                </span>
              )}

              {listing.isTestData && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold">
                  Test Listing
                </span>
              )}

              {(listing.locationSource === "test_seed" ||
                listing.locationSource === "test_seed_fixture") && (
                <span className="text-[11px] text-slate-500 font-medium">
                  Simulated seed coordinates (not browser GPS captured)
                </span>
              )}
            </div>

            {/* Overview Key Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-gray-100">
              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <span className="text-xs text-gray-400 block">Total Area</span>
                <span className="text-sm font-bold text-gray-900">
                  {listing.area} {listing.unit || "sq ft"}
                </span>
              </div>

              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <span className="text-xs text-gray-400 block">Access Hours</span>
                <span className="text-sm font-bold text-gray-900 truncate block">
                  {listing.accessHours || "24/7 Access"}
                </span>
              </div>

              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <span className="text-xs text-gray-400 block">Min Duration</span>
                <span className="text-sm font-bold text-gray-900">
                  {listing.minDuration || "1 Month"}
                </span>
              </div>

              <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
                <span className="text-xs text-gray-400 block">Cancellation</span>
                <span className="text-sm font-bold text-gray-900 capitalize">
                  {listing.cancellationPolicy || "Moderate"}
                </span>
              </div>
            </div>
          </div>

          {/* Location Preview & Exact Navigation Section */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-4 shadow-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <MapPin size={18} className="text-[#2B7FFF]" />
                Location
              </h2>
              {isRealGpsVerified ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <ShieldCheck size={13} />
                  Verified
                </span>
              ) : isTestFixture ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
                  <AlertTriangle size={13} />
                  Dev Fixture
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  <AlertTriangle size={13} />
                  Unverified
                </span>
              )}
            </div>

            <p className="text-sm text-gray-600">
              {exactLocation ? (
                <>Exact storage location unlocked for your authorized access.</>
              ) : (
                <>
                  Approximate area:{" "}
                  <strong className="text-gray-900">{approximateLabel}</strong>
                  {approximatePincode ? ` - ${approximatePincode}` : ""}. For host
                  privacy, exact coordinates and street address are hidden until you
                  have an authorized confirmed, paid booking.
                </>
              )}
            </p>

            {/* Google Maps Preview (Approximate publicly, Exact + Get Directions after auth) */}
            <GoogleLocationPreview
              approximateCoordinates={listing.approximateCoordinates}
              approximateLabel={approximateLabel}
              exactLocation={exactLocation}
              listingTitle={listing.title}
              heightClass="h-64"
            />

            {canViewExact ? (
              !exactLocation && (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleLoadExactLocation}
                    disabled={exactLocationLoading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E9F2FF] hover:bg-[#2B7FFF] text-[#2B7FFF] hover:text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                  >
                    {exactLocationLoading ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Verifying access...
                      </>
                    ) : (
                      <>
                        <MapPin size={15} />
                        Reveal Exact Location & Directions
                      </>
                    )}
                  </button>
                  {exactLocationError && (
                    <p className="text-xs text-red-600 font-medium">
                      {exactLocationError}
                    </p>
                  )}
                </div>
              )
            ) : (
              <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                <Lock size={15} className="text-slate-400 shrink-0" />
                <span>
                  Exact GPS coordinates and Get Directions unlock automatically after
                  your booking is confirmed and payment succeeds.
                </span>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-3 shadow-xs">
            <h2 className="text-lg font-bold text-gray-900">About this space</h2>
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {listing.description}
            </p>
          </div>

          {/* Amenities */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-4 shadow-xs">
            <h2 className="text-lg font-bold text-gray-900">Amenities & Security</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(listing.amenities || {}).map(([key, val]) => {
                if (!val) return null;
                const formatted = key
                  .replace(/([A-Z])/g, " $1")
                  .replace(/^./, (str) => str.toUpperCase());
                return (
                  <div
                    key={key}
                    className="flex items-center gap-2.5 p-3 rounded-2xl bg-blue-50/50 border border-blue-100 text-xs font-semibold text-gray-800"
                  >
                    <CheckCircle2 size={16} className="text-[#2B7FFF] shrink-0" />
                    <span>{formatted}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rules & Policies */}
          {listing.rules && (
            <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-3 shadow-xs">
              <h2 className="text-lg font-bold text-gray-900">Space Rules</h2>
              <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100">
                {listing.rules}
              </p>
            </div>
          )}

          {/* Host Info Section */}
          <div className="bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 space-y-4 shadow-xs">
            <h2 className="text-lg font-bold text-gray-900">Hosted by Neighbor</h2>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-[#2B7FFF] text-white flex items-center justify-center font-extrabold text-xl shadow-md">
                  {owner.username ? owner.username[0].toUpperCase() : "H"}
                </div>
                <div>
                  <h3 className="font-bold text-base text-gray-900">
                    {owner.username || "Verified Host"}
                  </h3>
                  <p className="text-xs text-gray-500">
                    {owner.email ? `Contact: ${owner.email}` : "SpareSpace Verified Partner"}
                  </p>
                </div>
              </div>

              {isOwnListing ? (
                <span className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-50 border border-gray-200 text-gray-500 rounded-2xl font-semibold text-xs">
                  Your Listing
                </span>
              ) : (
                <button
                  onClick={handleMessageHost}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-200 hover:border-[#2B7FFF] text-gray-800 hover:text-[#2B7FFF] rounded-2xl font-semibold text-xs transition-all cursor-pointer"
                >
                  <MessageSquare size={16} />
                  Message Host
                </button>
              )}
            </div>
          </div>

          {/* Reviews Section */}
          <ReviewSection rating={4.8} />
        </div>

        {/* Right Column: Sticky Booking Sidebar */}
        <div className="lg:col-span-1">
          <BookingCard listing={listing} />
        </div>
      </div>

      {/* Report Modal */}
      <ReportModal
        listingId={listing._id}
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
};

export default SpaceDetails;
