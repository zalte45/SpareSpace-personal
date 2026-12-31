import { useState } from "react";
import {
  Search,
  MapPin,
  Crosshair,
  Loader2,
  Check,
  AlertCircle,
  X,
} from "lucide-react";
import {
  isGoogleMapsConfigured,
  geocodeLocationQuery,
  reverseGeocodeCoords,
} from "../../lib/googleMapsLoader";

/**
 * Manual location picker for renters who deny GPS permission or want to search
 * a different locality/area/city/pincode. Supports both text search and map pin placement.
 */
const ManualLocationPanel = ({
  searchCenter,
  pinSelectMode,
  draftPin,
  onTogglePinMode,
  onConfirmCenter,
  onRetryGps,
  gpsError = null,
  onClose = null,
  gpsLoading = false,
}) => {
  const [query, setQuery] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState(null);
  const mapsConfigured = isGoogleMapsConfigured();

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) {
      setError("Enter a locality, area, city, or pincode.");
      return;
    }

    setError(null);
    setGeocoding(true);
    try {
      const result = await geocodeLocationQuery(query);
      onConfirmCenter?.({
        lat: result.lat,
        lng: result.lng,
        label: result.label,
        source: "manual_search",
      });
      setQuery("");
    } catch (err) {
      setError(err?.message || "Could not locate that address.");
    } finally {
      setGeocoding(false);
    }
  };

  const handleConfirmDraftPin = async () => {
    if (!draftPin) return;
    setGeocoding(true);
    try {
      const label = mapsConfigured
        ? await reverseGeocodeCoords(draftPin.lat, draftPin.lng)
        : `${draftPin.lat.toFixed(4)}, ${draftPin.lng.toFixed(4)}`;
      onConfirmCenter?.({
        lat: draftPin.lat,
        lng: draftPin.lng,
        label,
        source: "manual_pin",
      });
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <MapPin size={16} className="text-[#2B7FFF]" />
            {searchCenter ? "Change Search Location" : "Choose Your Search Location"}
          </h3>
          <p className="text-xs text-slate-500">
            Search a locality, area, city, or pincode — or place a pin on the map.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Close location panel"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {gpsError && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
          <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-600" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Search Locality / Area / City / Pincode */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g., Kharadi, Kothrud, Pune, or 411014"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-[#2B7FFF] focus:bg-white transition"
          />
        </div>
        <button
          type="submit"
          disabled={geocoding || !mapsConfigured}
          className="px-4 py-2.5 rounded-xl bg-[#2B7FFF] hover:bg-blue-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
        >
          {geocoding ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Searching...
            </>
          ) : (
            "Search Area"
          )}
        </button>
      </form>

      {!mapsConfigured && (
        <p className="text-[11px] text-amber-700 font-medium">
          Locality search & map pin selection require <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="font-mono">.env</code>.
        </p>
      )}

      {error && (
        <p className="text-xs font-semibold text-red-600">{error}</p>
      )}

      {/* Actions: Use GPS or Place Pin on Map */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onRetryGps}
          disabled={gpsLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#2B7FFF] hover:text-[#2B7FFF] text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-60"
        >
          {gpsLoading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Crosshair size={14} />
          )}
          Use My Current Location
        </button>

        <button
          type="button"
          disabled={!mapsConfigured}
          onClick={onTogglePinMode}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            pinSelectMode
              ? "bg-amber-500 text-white shadow-xs"
              : "border border-slate-200 hover:border-amber-400 text-slate-700 hover:text-amber-700"
          }`}
        >
          <MapPin size={14} />
          {pinSelectMode ? "Cancel Pin Placement" : "Pick Pin on Map"}
        </button>

        {pinSelectMode && draftPin && (
          <button
            type="button"
            disabled={geocoding}
            onClick={handleConfirmDraftPin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
          >
            <Check size={14} />
            Search This Location
          </button>
        )}
      </div>

      {pinSelectMode && draftPin && (
        <p className="text-[11px] font-medium text-slate-500">
          Draft pin placed at{" "}
          <span className="font-mono font-bold text-slate-700">
            {draftPin.lat.toFixed(4)}, {draftPin.lng.toFixed(4)}
          </span>
          . Click <strong>Search This Location</strong> to apply.
        </p>
      )}
    </div>
  );
};

export default ManualLocationPanel;
