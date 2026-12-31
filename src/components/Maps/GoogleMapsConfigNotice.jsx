import { MapPin, KeyRound, AlertTriangle } from "lucide-react";

/**
 * Transparent notice rendered when VITE_GOOGLE_MAPS_API_KEY is missing or fails to load.
 * Does NOT silently substitute another map provider.
 */
const GoogleMapsConfigNotice = ({
  errorMessage = null,
  heightClass = "h-full min-h-[320px]",
  compact = false,
}) => {
  return (
    <div
      className={`w-full ${heightClass} rounded-2xl border border-amber-200 bg-amber-50/70 flex flex-col items-center justify-center text-center p-6 space-y-3`}
    >
      <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
        {errorMessage ? <AlertTriangle size={22} /> : <KeyRound size={22} />}
      </div>

      <div className="space-y-1 max-w-md">
        <h3 className="text-sm font-bold text-slate-900">
          {errorMessage
            ? "Google Maps Could Not Load"
            : "Google Maps Configuration Required"}
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          {errorMessage || (
            <>
              Set{" "}
              <code className="px-1.5 py-0.5 rounded bg-white border border-amber-200 text-slate-900 font-mono text-[11px]">
                VITE_GOOGLE_MAPS_API_KEY
              </code>{" "}
              in your frontend{" "}
              <code className="font-mono text-[11px]">.env</code> file to enable
              interactive Google Maps, clustering, and locality search.
            </>
          )}
        </p>
      </div>

      {!compact && (
        <div className="bg-white/90 border border-amber-200/80 rounded-xl px-4 py-3 text-left text-[11px] text-slate-600 space-y-1 max-w-md w-full">
          <p className="font-bold text-slate-800 flex items-center gap-1.5">
            <MapPin size={12} className="text-[#2B7FFF]" />
            Supported Google Maps APIs:
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            <li>Maps JavaScript API (map, markers, clustering, InfoWindows)</li>
            <li>Geocoding API v4 (locality / pincode search &amp; reverse geocoding)</li>
          </ul>
          <p className="text-[10px] text-slate-500 pt-1">
            Supports Google&apos;s no-cost Maps Demo Key for prototyping (daily quota limits apply; no billing required). Optional: set <code className="font-mono">VITE_GOOGLE_MAPS_MAP_ID</code> for custom styled maps. Never commit API keys to source control.
          </p>
        </div>
      )}
    </div>
  );
};

export default GoogleMapsConfigNotice;
