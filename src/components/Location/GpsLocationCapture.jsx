import { useState } from "react";
import {
  Crosshair,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  MapPin,
  Clock,
  Info,
} from "lucide-react";
import LocationMap from "./LocationMap";
import {
  MAX_GPS_ACCURACY_METERS,
  captureCurrentGpsPosition,
  isValidGpsCapture,
  formatCapturedTime,
} from "../../utils/gps";

/**
 * Reusable mandatory GPS capture & confirmation panel.
 * Does NOT permit manual coordinate entry, pasted Google Maps links,
 * or manual pin dragging.
 */
const GpsLocationCapture = ({
  gpsLocation,
  onCapture,
  onConfirm,
  onClear,
  title = "GPS Location Verification",
  subtitle = "Stand physically at your storage space and capture its exact location using your device GPS.",
}) => {
  const [detecting, setDetecting] = useState(false);
  const [errorState, setErrorState] = useState(null);

  const hasValidCapture = isValidGpsCapture(gpsLocation);
  const isConfirmed = hasValidCapture && Boolean(gpsLocation?.confirmed);

  const handleCaptureLocation = async () => {
    setErrorState(null);
    setDetecting(true);

    try {
      const captured = await captureCurrentGpsPosition({
        maxAccuracy: MAX_GPS_ACCURACY_METERS,
      });
      onCapture?.({
        latitude: captured.latitude,
        longitude: captured.longitude,
        accuracy: captured.accuracy,
        capturedAt: captured.capturedAt,
        confirmed: false,
      });
    } catch (err) {
      setErrorState(err);
      // Clear any previous stale confirmation if a retry fails with poor accuracy or error
      if (err?.code === "POOR_ACCURACY") {
        onClear?.();
      }
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#2B7FFF]" />
              {title} <span className="text-red-500">*</span>
            </h3>
            {isConfirmed ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                <ShieldCheck className="w-3 h-3" />
                Location Confirmed
              </span>
            ) : hasValidCapture ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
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

        <button
          type="button"
          onClick={handleCaptureLocation}
          disabled={detecting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2B7FFF] hover:bg-blue-600 disabled:bg-blue-300 text-white text-xs font-bold shadow-sm transition cursor-pointer shrink-0"
        >
          {detecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Detecting Location...
            </>
          ) : hasValidCapture ? (
            <>
              <RotateCcw className="w-4 h-4" />
              Recapture Location
            </>
          ) : (
            <>
              <Crosshair className="w-4 h-4" />
              Use My Current Location
            </>
          )}
        </button>
      </div>

      {/* Requirement notice */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-white border border-slate-200/80 text-[11px] text-slate-600">
        <Info className="w-4 h-4 text-[#2B7FFF] shrink-0 mt-0.5" />
        <span>
          Requires GPS accuracy of{" "}
          <strong className="text-slate-900">±{MAX_GPS_ACCURACY_METERS}m or better</strong>.
          Manual coordinates, pasted map links, and dragging the pin are disabled.
          Exact coordinates remain private and are only shared with renters after a
          booking is confirmed.
        </span>
      </div>

      {/* Loading State */}
      {detecting && (
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 flex items-center gap-3 text-xs text-blue-800">
          <Loader2 className="w-5 h-5 animate-spin text-[#2B7FFF] shrink-0" />
          <div>
            <p className="font-bold">Waiting for browser GPS fix...</p>
            <p className="text-[11px] text-blue-700/80 mt-0.5">
              Please allow location permission if prompted. High-accuracy detection may take a few seconds.
            </p>
          </div>
        </div>
      )}

      {/* Error / Poor Accuracy State */}
      {!detecting && errorState && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="w-4.5 h-4.5 text-red-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                {errorState.code === "POOR_ACCURACY"
                  ? `GPS Accuracy Too Low (±${Math.round(errorState.accuracy)}m)`
                  : errorState.code === "PERMISSION_DENIED"
                  ? "Location Permission Denied"
                  : errorState.code === "TIMEOUT"
                  ? "Location Detection Timed Out"
                  : "Unable to Capture Location"}
              </p>
              <p className="text-[11px] leading-relaxed text-red-700">
                {errorState.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCaptureLocation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-100 text-red-700 text-xs font-bold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry Location Capture
          </button>
        </div>
      )}

      {/* Captured Map & Confirmation State */}
      {hasValidCapture && (
        <div className="space-y-3">
          <LocationMap
            latitude={Number(gpsLocation.latitude)}
            longitude={Number(gpsLocation.longitude)}
            accuracy={Number(gpsLocation.accuracy)}
            heightClass="h-56"
            label="Captured storage space GPS location"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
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
                GPS Accuracy
              </span>
              <span className="font-bold text-emerald-600 mt-0.5 block">
                ±{Number(gpsLocation.accuracy).toFixed(1)} metres
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Captured At
              </span>
              <span className="font-semibold text-slate-700 mt-0.5 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">
                  {formatCapturedTime(gpsLocation.capturedAt)}
                </span>
              </span>
            </div>
          </div>

          {!isConfirmed ? (
            <button
              type="button"
              onClick={() => onConfirm?.()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm Captured Location
            </button>
          ) : (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-800 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                GPS location confirmed and ready for submission. Verification status
                is finalized on the server.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GpsLocationCapture;
