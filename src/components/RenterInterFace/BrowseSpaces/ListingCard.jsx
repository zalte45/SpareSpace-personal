import { Link } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { toggleFavorite } from "../../../redux/features/Favorite/favoriteSlice";
import {
  Heart,
  MapPin,
  Maximize2,
  ShieldCheck,
  AlertTriangle,
  Navigation,
} from "lucide-react";
import { formatApproximateLocation } from "../../../utils/gps";
import { formatDistance } from "../../../utils/distance";

const ListingCard = ({
  listing,
  isActive = false,
  onSelect = null,
}) => {
  const dispatch = useDispatch();
  const favoriteIds = useSelector((state) => state.favorite?.favoriteIds || []);
  const isLoggedIn = useSelector((state) => state.user?.isLoggedIn);

  const listingId = listing.id || listing._id;
  const isFav = favoriteIds.includes(listingId);

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoggedIn) {
      alert("Please sign in to save spaces to your favorites.");
      return;
    }
    dispatch(toggleFavorite(listingId));
  };

  const mainImage =
    listing.images && listing.images.length > 0
      ? listing.images[0].url
      : "/garage.jpg";

  const storageType = listing.category || "Storage Space";
  const title = listing.title || "Untitled Space";
  const approxLocation = formatApproximateLocation(listing);
  const pincode = listing.approximateLocation?.pincode || listing.pincode || "";
  const price = listing.price || 0;
  const area = listing.area || "N/A";
  const unit = listing.unit || "sqft";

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

  const distanceText = formatDistance(listing.distanceMeters, listing.distanceKm);
  const availabilityStatus = listing.availabilityStatus;
  const isBooked = availabilityStatus === "booked" || Boolean(listing.isBooked);

  return (
    <div
      id={`listing-card-${listingId}`}
      onClick={() => onSelect?.(listingId)}
      className={`group bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col h-full cursor-pointer ${
        isActive
          ? "border-[#2B7FFF] ring-2 ring-[#2B7FFF]/25 shadow-lg"
          : "border-gray-100 shadow-sm hover:shadow-xl hover:border-blue-200"
      }`}
    >
      {/* Image Container */}
      <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-gray-100">
        <img
          src={mainImage}
          alt={title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

        {/* Favorite Button */}
        <button
          type="button"
          onClick={handleFavoriteClick}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/85 backdrop-blur-md hover:bg-white text-gray-700 hover:text-red-500 shadow-md transition-all cursor-pointer"
          title={isFav ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart
            size={17}
            className={isFav ? "fill-red-500 text-red-500" : "transition-colors"}
          />
        </button>

        {/* Top Left Badges: Category + GPS Verification */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap max-w-[78%]">
          <span className="bg-[#2B7FFF]/90 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full shadow-sm">
            {storageType}
          </span>
          {isRealGpsVerified ? (
            <span className="inline-flex items-center gap-1 bg-emerald-600/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
              <ShieldCheck size={11} />
              GPS Verified
            </span>
          ) : isTestFixture ? (
            <span className="inline-flex items-center gap-1 bg-indigo-600/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
              <AlertTriangle size={11} />
              Dev Fixture
            </span>
          ) : isLinkSubmitted ? (
            <span className="inline-flex items-center gap-1 bg-blue-600/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
              <MapPin size={11} />
              Submitted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 bg-slate-900/70 backdrop-blur-md text-amber-200 text-[10px] font-bold px-2 py-1 rounded-full shadow-sm">
              <AlertTriangle size={11} />
              Unverified
            </span>
          )}
        </div>

        {/* Availability Pill (Bottom Left) */}
        <div className="absolute bottom-2.5 left-3">
          {isBooked ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/95 text-white text-[10px] font-bold shadow-sm">
              Booked
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/95 text-white text-[10px] font-bold shadow-sm">
              Available
            </span>
          )}
        </div>
      </div>

      {/* Content Section */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Straight-line Distance & Size */}
          <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
            {distanceText ? (
              <span className="inline-flex items-center gap-1 text-[#2B7FFF] font-bold bg-[#E9F2FF] px-2 py-0.5 rounded-md text-[11px]">
                <Navigation size={11} />
                {distanceText}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-gray-400">
                Approximate area
              </span>
            )}
            <div className="flex items-center gap-1 text-gray-400 text-[11px] shrink-0">
              <Maximize2 size={12} />
              <span>
                {area} {unit}
              </span>
            </div>
          </div>

          {/* Title */}
          <h3 className="font-bold text-sm sm:text-base text-gray-900 line-clamp-1 group-hover:text-[#2B7FFF] transition-colors mb-1">
            {title}
          </h3>

          {/* Approximate Location */}
          <div className="flex items-center gap-1 text-xs text-gray-500 mb-2">
            <MapPin size={13} className="text-gray-400 shrink-0" />
            <span className="truncate">
              {approxLocation} {pincode ? `(${pincode})` : ""}
            </span>
          </div>
        </div>

        {/* Price & Action */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between mt-1">
          <div>
            <span className="text-[10px] text-gray-400 font-medium block">
              Monthly Rent
            </span>
            <div className="flex items-baseline gap-0.5">
              <span className="text-base sm:text-lg font-bold text-gray-900">
                ₹{Number(price).toLocaleString("en-IN")}
              </span>
              <span className="text-xs text-gray-500">/mo</span>
            </div>
          </div>

          <Link
            to={`/spaces/${listingId}`}
            onClick={(e) => e.stopPropagation()}
            className="px-3.5 py-2 bg-[#E9F2FF] hover:bg-[#2B7FFF] text-[#2B7FFF] hover:text-white font-semibold text-xs rounded-xl transition-all shadow-xs"
          >
            View Space
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ListingCard;
