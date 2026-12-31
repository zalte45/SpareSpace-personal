import { useEffect, useRef, useState } from "react";
import { Navigation, ShieldCheck, MapPin } from "lucide-react";
import {
  isGoogleMapsConfigured,
  getGoogleMapsMapId,
  loadGoogleMaps,
} from "../../lib/googleMapsLoader";
import GoogleMapsConfigNotice from "./GoogleMapsConfigNotice";

/**
 * Dedicated Google Maps preview for the Listing Details page.
 * - Public mode: renders approximateCoordinates ({ lat, lng }) with a 500m privacy circle.
 * - Authorized mode: renders exactLocation coordinates + street address + Get Directions button.
 */
const GoogleLocationPreview = ({
  approximateCoordinates = null,
  approximateLabel = "",
  exactLocation = null,
  listingTitle = "Storage Space",
  heightClass = "h-64",
}) => {
  const configured = isGoogleMapsConfigured();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const [loadError, setLoadError] = useState(null);

  const isExactMode = Boolean(
    exactLocation &&
      exactLocation.latitude != null &&
      exactLocation.longitude != null
  );

  const targetLat = isExactMode
    ? Number(exactLocation.latitude)
    : approximateCoordinates
    ? Number(approximateCoordinates.lat)
    : null;
  const targetLng = isExactMode
    ? Number(exactLocation.longitude)
    : approximateCoordinates
    ? Number(approximateCoordinates.lng)
    : null;

  const hasCoords =
    typeof targetLat === "number" &&
    Number.isFinite(targetLat) &&
    typeof targetLng === "number" &&
    Number.isFinite(targetLng);

  useEffect(() => {
    if (!configured || !hasCoords || !containerRef.current) return;
    let cancelled = false;

    loadGoogleMaps()
      .then(({ maps, core }) => {
        if (cancelled || !containerRef.current) return;

        const MarkerCtor = window.google?.maps?.Marker || maps.Marker;
        const CircleCtor = maps.Circle || window.google?.maps?.Circle;
        const circleSymbolPath = (
          window.google?.maps?.SymbolPath || core?.SymbolPath
        )?.CIRCLE;

        const center = { lat: targetLat, lng: targetLng };
        const mapOptions = {
          center,
          zoom: isExactMode ? 17 : 14,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: "greedy",
        };
        const mapId = getGoogleMapsMapId();
        if (mapId) mapOptions.mapId = mapId;

        if (!mapRef.current) {
          mapRef.current = new maps.Map(containerRef.current, mapOptions);
        } else {
          mapRef.current.setCenter(center);
          mapRef.current.setZoom(isExactMode ? 17 : 14);
        }

        if (markerRef.current) {
          markerRef.current.setMap(null);
          markerRef.current = null;
        }
        if (circleRef.current) {
          circleRef.current.setMap(null);
          circleRef.current = null;
        }

        if (isExactMode) {
          if (MarkerCtor) {
            markerRef.current = new MarkerCtor({
              map: mapRef.current,
              position: center,
              title: listingTitle,
            });
          }
        } else {
          const radiusMeters = Number(approximateCoordinates?.radiusMeters) || 500;
          if (CircleCtor) {
            circleRef.current = new CircleCtor({
              map: mapRef.current,
              center,
              radius: radiusMeters,
              strokeColor: "#2B7FFF",
              strokeOpacity: 0.6,
              strokeWeight: 2,
              fillColor: "#2B7FFF",
              fillOpacity: 0.14,
            });
          }
          if (MarkerCtor) {
            markerRef.current = new MarkerCtor({
              map: mapRef.current,
              position: center,
              title: "Approximate location",
              icon: circleSymbolPath != null
                ? {
                    path: circleSymbolPath,
                    scale: 9,
                    fillColor: "#2B7FFF",
                    fillOpacity: 1,
                    strokeColor: "#ffffff",
                    strokeWeight: 2.5,
                  }
                : undefined,
            });
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err?.message || "Failed to load Google Maps preview.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [configured, hasCoords, targetLat, targetLng, isExactMode, listingTitle, approximateCoordinates]);

  const directionsUrl = isExactMode
    ? exactLocation.googleDirectionsUrl ||
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${targetLat},${targetLng}`
      )}`
    : null;

  if (!configured || loadError) {
    return (
      <div className="space-y-3">
        <GoogleMapsConfigNotice
          errorMessage={loadError}
          heightClass="h-44"
          compact
        />
        {directionsUrl && (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2B7FFF] hover:bg-blue-600 text-white text-xs font-bold transition shadow-sm"
          >
            <Navigation size={15} />
            Get Directions
          </a>
        )}
      </div>
    );
  }

  if (!hasCoords) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
        <MapPin className="w-6 h-6 text-slate-400 mx-auto" />
        <p className="text-xs font-semibold text-slate-600">
          Map preview is unavailable until this listing has a verified GPS location.
        </p>
        {approximateLabel && (
          <p className="text-[11px] text-slate-500">
            Approximate area: {approximateLabel}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100`}>
        <div
          ref={containerRef}
          className="w-full h-full"
          aria-label={isExactMode ? "Exact storage location map" : "Approximate location preview"}
        />
        <div className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200 text-[10px] font-bold text-slate-700 shadow-xs flex items-center gap-1 pointer-events-none">
          {isExactMode ? (
            <>
              <ShieldCheck size={12} className="text-emerald-600" />
              Exact location unlocked
            </>
          ) : (
            <>
              <MapPin size={12} className="text-[#2B7FFF]" />
              Approximate location
            </>
          )}
        </div>
      </div>

      {isExactMode && directionsUrl && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
          <div className="text-xs text-slate-600 space-y-0.5">
            {exactLocation.street && (
              <p className="font-bold text-slate-900 text-sm">
                {exactLocation.street}
              </p>
            )}
            <p>
              {exactLocation.city}, {exactLocation.state} - {exactLocation.pincode}
            </p>
          </div>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2B7FFF] hover:bg-blue-600 text-white text-xs font-bold shrink-0 transition shadow-sm"
          >
            <Navigation size={15} />
            Get Directions
          </a>
        </div>
      )}
    </div>
  );
};

export default GoogleLocationPreview;
