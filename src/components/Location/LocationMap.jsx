import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * Read-only Leaflet map displaying a non-draggable GPS pin and accuracy circle.
 * Uses OpenStreetMap tiles (free, no paid API key required).
 */
const LocationMap = ({
  latitude,
  longitude,
  accuracy = 25,
  heightClass = "h-56",
  label = "Captured Storage Location",
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  const hasValidCoords =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  useEffect(() => {
    if (!containerRef.current || !hasValidCoords) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 17,
        scrollWheelZoom: false,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapRef.current);
    } else {
      mapRef.current.setView([latitude, longitude], 17, { animate: true });
    }

    // Custom non-draggable divIcon avoids broken bundled marker PNG paths in Vite
    const pinIcon = L.divIcon({
      className: "sparespace-gps-pin",
      html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
        <span style="position:absolute;width:28px;height:28px;border-radius:9999px;background:rgba(43,127,255,0.22);"></span>
        <span style="width:14px;height:14px;border-radius:9999px;background:#2B7FFF;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
      </div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    } else {
      markerRef.current = L.marker([latitude, longitude], {
        icon: pinIcon,
        draggable: false,
        keyboard: false,
      })
        .addTo(mapRef.current)
        .bindPopup(label);
    }

    const radius = Math.max(Number(accuracy) || 15, 5);
    if (circleRef.current) {
      circleRef.current.setLatLng([latitude, longitude]);
      circleRef.current.setRadius(radius);
    } else {
      circleRef.current = L.circle([latitude, longitude], {
        radius,
        color: "#2B7FFF",
        weight: 1.5,
        fillColor: "#2B7FFF",
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(mapRef.current);
    }

    setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 50);
  }, [latitude, longitude, accuracy, label, hasValidCoords]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
  }, []);

  if (!hasValidCoords) {
    return null;
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} z-0`}
        aria-label={label}
      />
      <div className="absolute top-2.5 right-2.5 z-[400] px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-slate-200 text-[10px] font-bold text-slate-600 shadow-xs pointer-events-none">
        Pin locked to GPS
      </div>
    </div>
  );
};

export default LocationMap;
