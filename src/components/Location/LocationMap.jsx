import { useEffect, useRef, useState } from "react";
import {
  isGoogleMapsConfigured,
  getGoogleMapsMapId,
  loadGoogleMaps,
} from "../../lib/googleMapsLoader";
import GoogleMapsConfigNotice from "../Maps/GoogleMapsConfigNotice";

/**
 * Read-only Google Map displaying a fixed, non-draggable location pin and an
 * optional accuracy circle (only shown for genuine browser GPS readings).
 * Reuses SpareSpace's existing Google Maps JS API / Demo Key integration.
 */
const LocationMap = ({
  latitude,
  longitude,
  accuracy = null,
  heightClass = "h-56",
  label = "Selected Storage Location",
  badgeText = "Pin locked",
}) => {
  const configured = isGoogleMapsConfigured();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const [loadError, setLoadError] = useState(null);

  const hasValidCoords =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  const showAccuracyCircle =
    accuracy !== null &&
    accuracy !== undefined &&
    Number.isFinite(Number(accuracy)) &&
    Number(accuracy) > 0;

  useEffect(() => {
    if (!configured || !hasValidCoords || !containerRef.current) return;
    let cancelled = false;

    loadGoogleMaps()
      .then(({ maps, core }) => {
        if (cancelled || !containerRef.current) return;

        const MarkerCtor = window.google?.maps?.Marker || maps.Marker;
        const CircleCtor = maps.Circle || window.google?.maps?.Circle;
        const circleSymbolPath = (
          window.google?.maps?.SymbolPath || core?.SymbolPath
        )?.CIRCLE;

        const center = { lat: latitude, lng: longitude };
        const mapOptions = {
          center,
          zoom: 17,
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
          mapRef.current.setZoom(17);
        }

        if (markerRef.current) {
          markerRef.current.setMap(null);
          markerRef.current = null;
        }
        if (circleRef.current) {
          circleRef.current.setMap(null);
          circleRef.current = null;
        }

        if (showAccuracyCircle && CircleCtor) {
          circleRef.current = new CircleCtor({
            map: mapRef.current,
            center,
            radius: Math.max(Number(accuracy), 5),
            strokeColor: "#2B7FFF",
            strokeOpacity: 0.6,
            strokeWeight: 1.5,
            fillColor: "#2B7FFF",
            fillOpacity: 0.14,
            clickable: false,
          });
        }

        if (MarkerCtor) {
          markerRef.current = new MarkerCtor({
            map: mapRef.current,
            position: center,
            title: label,
            draggable: false,
            clickable: false,
            icon: circleSymbolPath != null
              ? {
                  path: circleSymbolPath,
                  scale: 9,
                  fillColor: showAccuracyCircle ? "#2B7FFF" : "#F59E0B",
                  fillOpacity: 1,
                  strokeColor: "#ffffff",
                  strokeWeight: 2.5,
                }
              : undefined,
          });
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
  }, [configured, hasValidCoords, latitude, longitude, accuracy, showAccuracyCircle, label]);

  useEffect(() => {
    return () => {
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      mapRef.current = null;
    };
  }, []);

  if (!hasValidCoords) {
    return null;
  }

  if (!configured || loadError) {
    return (
      <GoogleMapsConfigNotice
        errorMessage={loadError}
        heightClass={heightClass}
        compact
      />
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div
        ref={containerRef}
        className={`w-full ${heightClass}`}
        aria-label={label}
      />
      <div className="absolute top-2.5 right-2.5 z-10 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200 text-[10px] font-bold text-slate-600 shadow-xs pointer-events-none">
        {badgeText}
      </div>
    </div>
  );
};

export default LocationMap;
