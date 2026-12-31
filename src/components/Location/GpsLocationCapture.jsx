import { useEffect, useRef, useState } from "react";
import {
  Crosshair,
  Link2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  MapPin,
  Clock,
  Info,
  X,
  RefreshCw,
} from "lucide-react";
import LocationMap from "./LocationMap";
import {
  MAX_GPS_ACCURACY_METERS,
  GPS_WATCH_DURATION_MS,
  LOCATION_SOURCES,
  captureCurrentGpsPosition,
  isValidGpsCapture,
  getLocationSource,
  getLocationStatusMeta,
  formatCapturedTime,
} from "../../utils/gps";
import { extractCoordsFromGoogleMapsUrl } from "../../utils/googleMapsLink";
import { reverseGeocodeDetails } from "../../lib/googleMapsLoader";
import listingApi from "../../api/listingApi";

const LINK_INSTRUCTIONS = [
  "Open Google Maps on your phone.",
  "Find your storage space.",
  "Select the exact location or drop a pin.",
  "Tap Share.",
  "Copy the location link.",
  "Paste the link into SpareSpace.",
  "Click Extract Location.",
];

const GpsLocationCapture = ({
  gpsLocation,
  onCapture,
  onConfirm,
  onClear,
  onAddressDetected = null,
  title = "Storage Location Capture",
  subtitle = "Choose browser GPS verification while at the space, or paste a Google Maps location link.",
}) => {
  const existingSource = getLocationSource(gpsLocation);
  const [activeMethod, setActiveMethod] = useState(
    existingSource === LOCATION_SOURCES.GOOGLE_MAPS_LINK
      ? LOCATION_SOURCES.GOOGLE_MAPS_LINK
      : LOCATION_SOURCES.BROWSER_GPS
  );

  // GPS capture state
  const [detecting, setDetecting] = useState(false);
  const [gpsProgress, setGpsProgress] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [poorAccuracyAttempts, setPoorAccuracyAttempts] = useState(0);
  const [recommendationDismissed, setRecommendationDismissed] = useState(false);
  const abortControllerRef = useRef(null);

  // Google Maps link state
  const [mapsLinkInput, setMapsLinkInput] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [linkError, setLinkError] = useState(null);

  // Reverse geocoding state
  const [geocodingAddress, setGeocodingAddress] = useState(false);
  const [geocodeStatus, setGeocodeStatus] = useState(null);

  const hasValidCapture = isValidGpsCapture(gpsLocation);
  const statusMeta = getLocationStatusMeta(gpsLocation);
  const isConfirmed = hasValidCapture && Boolean(gpsLocation?.confirmed);
  const isGpsSource =
    hasValidCapture &&
    getLocationSource(gpsLocation) === LOCATION_SOURCES.BROWSER_GPS;
  const isLinkSource =
    hasValidCapture &&
    getLocationSource(gpsLocation) === LOCATION_SOURCES.GOOGLE_MAPS_LINK;

  const showRecommendation =
    activeMethod === LOCATION_SOURCES.BROWSER_GPS &&
    poorAccuracyAttempts >= 2 &&
    !recommendationDismissed &&
    !hasValidCapture;

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const runReverseGeocoding = async (latitude, longitude, source) => {
    setGeocodingAddress(true);
    setGeocodeStatus(null);
    try {
      const result = await reverseGeocodeDetails(latitude, longitude);
      if (result.ok) {
        setGeocodeStatus({
          ok: true,
          formattedAddress: result.formattedAddress,
          message: null,
        });
        onAddressDetected?.({
          ok: true,
          source,
          formattedAddress: result.formattedAddress,
          address: result.address,
        });
      } else {
        setGeocodeStatus({
          ok: false,
          formattedAddress: "",
          message:
            result.error ||
            "Could not detect address automatically. Your coordinates were kept — please enter the address manually.",
        });
        onAddressDetected?.({
          ok: false,
          source,
          formattedAddress: "",
          address: result.address,
          error: result.error,
        });
      }
    } finally {
      setGeocodingAddress(false);
    }
  };

  const cancelActiveGps = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setDetecting(false);
    setGpsProgress(null);
  };

  const handleCaptureLocation = async () => {
    cancelActiveGps();
    setGpsError(null);
    setLinkError(null);
    setGpsProgress(null);
    setDetecting(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const captured = await captureCurrentGpsPosition({
        maxAccuracy: MAX_GPS_ACCURACY_METERS,
        maxDurationMs: GPS_WATCH_DURATION_MS,
        signal: controller.signal,
        onProgress: (info) => setGpsProgress(info),
      });

      setPoorAccuracyAttempts(0);
      setRecommendationDismissed(false);

      const payload = {
        latitude: captured.latitude,
        longitude: captured.longitude,
        accuracy: captured.accuracy,
        capturedAt: captured.capturedAt,
        locationSource: LOCATION_SOURCES.BROWSER_GPS,
        confirmed: false,
      };
      onCapture?.(payload);
      await runReverseGeocoding(
        captured.latitude,
        captured.longitude,
        LOCATION_SOURCES.BROWSER_GPS
      );
    } catch (err) {
      if (err?.code === "CANCELLED") {
        return;
      }
      setGpsError(err);
      if (err?.code === "POOR_ACCURACY") {
        setPoorAccuracyAttempts((prev) => prev + 1);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setDetecting(false);
      setGpsProgress(null);
    }
  };

  const handleExtractFromLink = async (e) => {
    e?.preventDefault();
    if (extracting) return;

    cancelActiveGps();
    setLinkError(null);
    setGpsError(null);

    const parsed = extractCoordsFromGoogleMapsUrl(mapsLinkInput);

    if (!parsed.ok && !parsed.isShortened) {
      setLinkError(parsed.error);
      return;
    }

    setExtracting(true);
    try {
      let latitude;
      let longitude;
      let capturedAt = new Date().toISOString();

      if (parsed.ok) {
        latitude = parsed.latitude;
        longitude = parsed.longitude;
      } else {
        // Shortened Google Maps URL — resolve safely through the backend
        const resolved = await listingApi.resolveGoogleMapsLink(mapsLinkInput.trim());
        latitude = Number(resolved.latitude);
        longitude = Number(resolved.longitude);
        capturedAt = resolved.resolvedAt || capturedAt;
      }

      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        setLinkError(
          "Coordinates could not be extracted from this link. Please open Google Maps, select the exact location and share a coordinate-containing link."
        );
        return;
      }

      const payload = {
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        accuracy: null,
        capturedAt,
        locationSource: LOCATION_SOURCES.GOOGLE_MAPS_LINK,
        confirmed: false,
      };
      onCapture?.(payload);
      await runReverseGeocoding(
        payload.latitude,
        payload.longitude,
        LOCATION_SOURCES.GOOGLE_MAPS_LINK
      );
    } catch (err) {
      setLinkError(
        err?.message ||
          "Coordinates could not be extracted from this link. Please open Google Maps, select the exact location and share a coordinate-containing link."
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleSwitchMethod = (method) => {
    if (method === activeMethod) return;
    cancelActiveGps();
    setGpsError(null);
    setLinkError(null);
    setActiveMethod(method);
  };

  const handleChangeLocation = () => {
    cancelActiveGps();
    setGpsError(null);
    setLinkError(null);
    setGeocodeStatus(null);
    onClear?.();
  };

  const handleRetryLocation = () => {
    setGeocodeStatus(null);
    if (isLinkSource || activeMethod === LOCATION_SOURCES.GOOGLE_MAPS_LINK) {
      setLinkError(null);
      onClear?.();
      setActiveMethod(LOCATION_SOURCES.GOOGLE_MAPS_LINK);
    } else {
      handleCaptureLocation();
    }
  };

  const elapsedSec = gpsProgress ? Math.floor(gpsProgress.elapsedMs / 1000) : 0;
  const remainingSec = Math.max(
    Math.ceil(GPS_WATCH_DURATION_MS / 1000) - elapsedSec,
    0
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#2B7FFF]" />
              {title} <span className="text-red-500">*</span>
            </h3>

            {isConfirmed && isGpsSource ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" />
                GPS Verified (Confirmed)
              </span>
            ) : isConfirmed && isLinkSource ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                Location Submitted
              </span>
            ) : hasValidCapture ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                Awaiting Confirmation
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                Required
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">{subtitle}</p>
        </div>
      </div>

      {/* Dual Method Selector Tabs */}
      <div
        role="tablist"
        aria-label="Location capture methods"
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMethod === LOCATION_SOURCES.BROWSER_GPS}
          onClick={() => handleSwitchMethod(LOCATION_SOURCES.BROWSER_GPS)}
          className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition cursor-pointer min-h-[44px] ${
            activeMethod === LOCATION_SOURCES.BROWSER_GPS
              ? "border-[#2B7FFF] bg-white shadow-xs ring-2 ring-[#2B7FFF]/15"
              : "border-slate-200 bg-white/60 hover:bg-white hover:border-slate-300"
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              activeMethod === LOCATION_SOURCES.BROWSER_GPS
                ? "bg-[#2B7FFF]/10 text-[#2B7FFF]"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <Crosshair className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-900">
              Use My Current Location
            </span>
            <span className="block text-[11px] text-slate-500 mt-0.5">
              Device GPS • ±{MAX_GPS_ACCURACY_METERS}m accuracy • GPS Verified
            </span>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMethod === LOCATION_SOURCES.GOOGLE_MAPS_LINK}
          onClick={() => handleSwitchMethod(LOCATION_SOURCES.GOOGLE_MAPS_LINK)}
          className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition cursor-pointer min-h-[44px] ${
            activeMethod === LOCATION_SOURCES.GOOGLE_MAPS_LINK
              ? "border-amber-500 bg-white shadow-xs ring-2 ring-amber-500/15"
              : "border-slate-200 bg-white/60 hover:bg-white hover:border-slate-300"
          }`}
        >
          <div
            className={`p-2 rounded-lg shrink-0 ${
              activeMethod === LOCATION_SOURCES.GOOGLE_MAPS_LINK
                ? "bg-amber-100 text-amber-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <Link2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-900">
              Paste Google Maps Link
            </span>
            <span className="block text-[11px] text-slate-500 mt-0.5">
              Share link from Maps • Location Submitted
            </span>
          </div>
        </button>
      </div>

      {/* OPTION A: BROWSER GPS */}
      {activeMethod === LOCATION_SOURCES.BROWSER_GPS && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-3.5 py-3 rounded-xl bg-white border border-slate-200/80">
            <div className="flex items-start gap-2 text-[11px] text-slate-600">
              <Info className="w-4 h-4 text-[#2B7FFF] shrink-0 mt-0.5" />
              <span>
                Stand at your storage space. Collects readings for up to{" "}
                <strong className="text-slate-900">
                  {Math.round(GPS_WATCH_DURATION_MS / 1000)}s
                </strong>{" "}
                and selects the best reading with accuracy{" "}
                <strong className="text-slate-900">
                  ±{MAX_GPS_ACCURACY_METERS}m or better
                </strong>
                .
              </span>
            </div>

            <button
              type="button"
              onClick={detecting ? cancelActiveGps : handleCaptureLocation}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold shadow-sm transition cursor-pointer shrink-0 ${
                detecting
                  ? "bg-slate-200 hover:bg-slate-300 text-slate-700"
                  : "bg-[#2B7FFF] hover:bg-blue-600 text-white"
              }`}
            >
              {detecting ? (
                <>
                  <X className="w-4 h-4" />
                  Cancel Capture
                </>
              ) : isGpsSource ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  Recapture GPS
                </>
              ) : (
                <>
                  <Crosshair className="w-4 h-4" />
                  Use My Current Location
                </>
              )}
            </button>
          </div>

          {/* Live GPS multi-reading progress */}
          {detecting && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 flex items-center gap-3 text-xs text-blue-900">
              <Loader2 className="w-5 h-5 animate-spin text-[#2B7FFF] shrink-0" />
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold">
                  Capturing high-accuracy GPS readings...
                </p>
                <p className="text-[11px] text-blue-800/80">
                  {gpsProgress
                    ? `Reading #${gpsProgress.readingsCount} • Best accuracy so far: ±${Math.round(
                        gpsProgress.bestAccuracy
                      )}m (target ≤${MAX_GPS_ACCURACY_METERS}m) • ${remainingSec}s remaining`
                    : "Please allow location permission if prompted. Stay near an open entrance for the best signal."}
                </p>
              </div>
            </div>
          )}

          {/* GPS Error State */}
          {!detecting && gpsError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-red-800">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {gpsError.code === "POOR_ACCURACY"
                      ? `GPS Accuracy Too Low (±${Math.round(gpsError.accuracy)}m)`
                      : gpsError.code === "PERMISSION_DENIED"
                      ? "Location Permission Denied"
                      : gpsError.code === "TIMEOUT"
                      ? "Location Detection Timed Out"
                      : "Unable to Capture Location"}
                  </p>
                  <p className="text-[11px] leading-relaxed text-red-700">
                    {gpsError.message}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCaptureLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white border border-red-200 hover:bg-red-100 text-red-700 text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Location Capture
              </button>
            </div>
          )}

          {/* Intelligent Recommendation Banner after repeated poor accuracy */}
          {!detecting && showRecommendation && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 relative">
              <button
                type="button"
                onClick={() => setRecommendationDismissed(true)}
                aria-label="Dismiss recommendation"
                className="absolute top-3 right-3 p-1 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1.5 pr-6 text-xs text-amber-950">
                <p className="font-bold text-sm">Having trouble capturing GPS?</p>
                <p className="text-amber-900 leading-relaxed">
                  Your phone may not be providing accurate GPS coordinates. You can
                  use Google Maps to submit your storage location instead.
                </p>
                <div className="pt-1">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200/80 text-amber-900 mb-1">
                    Recommended alternative
                  </span>
                  <p className="font-bold text-amber-950">Paste Google Maps Link</p>
                  <p className="text-[11px] text-amber-900 mt-0.5">
                    Open Google Maps, select your storage location, tap Share, copy
                    the link and paste it here.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRecommendationDismissed(true);
                  handleSwitchMethod(LOCATION_SOURCES.GOOGLE_MAPS_LINK);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Link2 className="w-4 h-4" />
                Use Google Maps Link Instead
              </button>
            </div>
          )}
        </div>
      )}

      {/* OPTION B: PASTE GOOGLE MAPS LINK */}
      {activeMethod === LOCATION_SOURCES.GOOGLE_MAPS_LINK && (
        <div className="space-y-3 rounded-xl bg-white border border-slate-200/80 p-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-800">
              How to copy your Google Maps location link
            </p>
            <ol className="list-decimal pl-5 space-y-1 text-[11px] text-slate-600 leading-relaxed">
              {LINK_INSTRUCTIONS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          <form
            onSubmit={handleExtractFromLink}
            className="flex flex-col sm:flex-row gap-2 pt-1"
          >
            <input
              type="url"
              value={mapsLinkInput}
              onChange={(e) => {
                setMapsLinkInput(e.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder="Paste your Google Maps location link here"
              disabled={extracting}
              className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition"
            />
            <button
              type="submit"
              disabled={extracting || !mapsLinkInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2B7FFF] hover:bg-blue-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold transition shadow-sm cursor-pointer shrink-0"
            >
              {extracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Extracting...
                </>
              ) : (
                <>
                  <MapPin className="w-4 h-4" />
                  Extract Location
                </>
              )}
            </button>
          </form>

          {linkError && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{linkError}</span>
            </div>
          )}

          <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-lg px-3 py-2">
            <strong>Note:</strong> Locations submitted via Google Maps link are
            marked as <strong>Location Submitted</strong> (not physically{" "}
            <strong>GPS Verified</strong>). Exact coordinates remain private.
          </p>
        </div>
      )}

      {/* Reverse Geocoding Status */}
      {geocodingAddress && (
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 flex items-center gap-2 text-xs text-blue-800">
          <Loader2 className="w-4 h-4 animate-spin text-[#2B7FFF] shrink-0" />
          <span>Detecting address details from selected coordinates...</span>
        </div>
      )}

      {!geocodingAddress && geocodeStatus && !geocodeStatus.ok && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{geocodeStatus.message}</span>
        </div>
      )}

      {/* Map Preview & Confirmation State (shown for either method once coords exist) */}
      {hasValidCapture && (
        <div className="space-y-3 pt-1">
          <LocationMap
            latitude={Number(gpsLocation.latitude)}
            longitude={Number(gpsLocation.longitude)}
            accuracy={isGpsSource ? Number(gpsLocation.accuracy) : null}
            heightClass="h-56"
            label={
              isGpsSource
                ? "Captured storage space GPS location"
                : "Submitted Google Maps link location"
            }
            badgeText={
              isGpsSource
                ? "Pin locked to GPS"
                : "Pin locked to Maps link"
            }
          />

          <div
            className={`grid grid-cols-1 gap-2.5 text-xs ${
              isGpsSource ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"
            }`}
          >
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Coordinates (Read-only)
              </span>
              <span className="font-mono font-bold text-slate-800 mt-0.5 block">
                {Number(gpsLocation.latitude).toFixed(6)},{" "}
                {Number(gpsLocation.longitude).toFixed(6)}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Capture Method
              </span>
              <span
                className={`font-bold mt-0.5 block ${
                  isGpsSource ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {statusMeta.methodLabel} • {statusMeta.label}
              </span>
            </div>

            {isGpsSource && (
              <div className="bg-white rounded-xl border border-slate-200/80 p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  GPS Accuracy
                </span>
                <span className="font-bold text-emerald-600 mt-0.5 block">
                  ±{Number(gpsLocation.accuracy).toFixed(1)} metres
                </span>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                {isGpsSource ? "Captured At" : "Extracted At"}
              </span>
              <span className="font-semibold text-slate-700 mt-0.5 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">
                  {formatCapturedTime(gpsLocation.capturedAt)}
                </span>
              </span>
            </div>
          </div>

          {geocodeStatus?.ok && geocodeStatus.formattedAddress && (
            <div className="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Detected Address
              </span>
              <span className="font-medium mt-0.5 block">
                {geocodeStatus.formattedAddress}
              </span>
            </div>
          )}

          {/* Confirmation & Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2">
            {!isConfirmed && (
              <button
                type="button"
                onClick={() => onConfirm?.()}
                className="flex-1 py-2.5 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Location
              </button>
            )}

            <button
              type="button"
              onClick={handleRetryLocation}
              disabled={detecting || extracting}
              className="py-2.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Location
            </button>

            <button
              type="button"
              onClick={handleChangeLocation}
              disabled={detecting || extracting}
              className="py-2.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <MapPin className="w-3.5 h-3.5" />
              Change Location
            </button>
          </div>

          {isConfirmed && (
            <div
              className={`rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold border ${
                isGpsSource
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              {isGpsSource ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>
                {isGpsSource
                  ? "GPS location confirmed and ready for submission. Final GPS Verified status is derived on the server."
                  : "Location submitted from Google Maps link and confirmed. It will be saved as Location Submitted (not GPS Verified)."}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GpsLocationCapture;
