import { useEffect, useRef, useState } from "react";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import {
  isGoogleMapsConfigured,
  getGoogleMapsMapId,
  loadGoogleMaps,
} from "../../lib/googleMapsLoader";
import { formatDistance } from "../../utils/distance";
import GoogleMapsConfigNotice from "./GoogleMapsConfigNotice";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildInfoWindowHtml(listing) {
  const img =
    listing.images && listing.images.length > 0
      ? listing.images[0].url
      : "/garage.jpg";
  const distText = formatDistance(listing.distanceMeters, listing.distanceKm);
  const price = Number(listing.price || 0).toLocaleString("en-IN");

  return `
    <div style="width:min(220px,65vw);font-family:Inter,system-ui,sans-serif;overflow:hidden;">
      <img
        src="${escapeHtml(img)}"
        alt="${escapeHtml(listing.title)}"
        style="width:100%;height:110px;object-fit:cover;border-radius:10px;margin-bottom:8px;background:#f1f5f9;"
      />
      <div style="font-size:13px;font-weight:700;color:#0f172a;line-height:1.3;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${escapeHtml(listing.title)}
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
        <span style="font-weight:800;color:#2B7FFF;">₹${escapeHtml(price)}<span style="font-weight:500;color:#64748b;font-size:11px;">/mo</span></span>
        ${distText ? `<span style="font-weight:600;color:#475569;font-size:11px;">${escapeHtml(distText)}</span>` : ""}
      </div>
      <div style="margin-top:4px;font-size:10px;color:#64748b;">Approximate area shown for privacy</div>
    </div>
  `;
}

/**
 * Interactive Google Map for Nearby Space Discovery.
 * - Uses privacy-safe approximateCoordinates ({ lat, lng }) only.
 * - Marker clustering via @googlemaps/markerclusterer (clicking cluster zooms in).
 * - Synchronized highlight & InfoWindow popup with listing cards.
 * - Moving/zooming the map NEVER triggers a new search.
 * - Supports optional manual pin selection mode.
 */
const GoogleNearbyMap = ({
  searchCenter,
  radiusKm = 5,
  listings = [],
  activeListingId = null,
  onSelectListing,
  pinSelectMode = false,
  draftPin = null,
  onPickCenter,
  heightClass = "h-[62dvh] min-h-[360px] lg:h-[calc(100vh-13rem)]",
}) => {
  const configured = isGoogleMapsConfigured();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const clustererRef = useRef(null);
  const markersMapRef = useRef(new Map());
  const centerMarkerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const draftPinMarkerRef = useRef(null);
  const infoWindowRef = useRef(null);
  const lastCenterKeyRef = useRef("");
  const pinSelectModeRef = useRef(pinSelectMode);
  const onPickCenterRef = useRef(onPickCenter);

  const [loadError, setLoadError] = useState(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    pinSelectModeRef.current = pinSelectMode;
    onPickCenterRef.current = onPickCenter;
  }, [pinSelectMode, onPickCenter]);

  // Initialize Google Map once
  useEffect(() => {
    if (!configured || !containerRef.current) return;
    let cancelled = false;

    loadGoogleMaps()
      .then(({ maps }) => {
        if (cancelled || !containerRef.current) return;

        const initialCenter = searchCenter
          ? { lat: searchCenter.lat, lng: searchCenter.lng }
          : { lat: 18.5204, lng: 73.8567 };

        const mapOptions = {
          center: initialCenter,
          zoom: searchCenter ? 13 : 11,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: "greedy",
        };
        const mapId = getGoogleMapsMapId();
        if (mapId) mapOptions.mapId = mapId;

        const map = new maps.Map(containerRef.current, mapOptions);
        mapRef.current = map;
        infoWindowRef.current = new maps.InfoWindow();

        // Click map to place manual search center pin ONLY when pinSelectMode is enabled
        // Moving/zooming never triggers any search request!
        map.addListener("click", (event) => {
          if (!pinSelectModeRef.current || !event?.latLng) return;
          const lat = Number(event.latLng.lat().toFixed(6));
          const lng = Number(event.latLng.lng().toFixed(6));
          onPickCenterRef.current?.({ lat, lng });
        });

        setMapReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err?.message || "Failed to load Google Maps.");
        }
      });

    return () => {
      cancelled = true;
      if (clustererRef.current) {
        clustererRef.current.clearMarkers();
        clustererRef.current = null;
      }
      markersMapRef.current.clear();
      mapRef.current = null;
    };
  }, [configured]);

  // Update search center dot + fixed radius circle (5 km or 10 km)
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !searchCenter || !window.google?.maps) return;

    const pos = { lat: searchCenter.lat, lng: searchCenter.lng };

    if (!centerMarkerRef.current) {
      centerMarkerRef.current = new window.google.maps.Marker({
        map,
        position: pos,
        title: searchCenter.label || "Search center",
        zIndex: 999,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#1D4ED8",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
        },
      });
    } else {
      centerMarkerRef.current.setPosition(pos);
      centerMarkerRef.current.setTitle(searchCenter.label || "Search center");
    }

    const radiusMeters = (Number(radiusKm) || 5) * 1000;
    if (!radiusCircleRef.current) {
      radiusCircleRef.current = new window.google.maps.Circle({
        map,
        center: pos,
        radius: radiusMeters,
        strokeColor: "#2B7FFF",
        strokeOpacity: 0.45,
        strokeWeight: 1.5,
        fillColor: "#2B7FFF",
        fillOpacity: 0.06,
        clickable: false,
      });
    } else {
      radiusCircleRef.current.setCenter(pos);
      radiusCircleRef.current.setRadius(radiusMeters);
    }

    const centerKey = `${pos.lat.toFixed(5)},${pos.lng.toFixed(5)},${radiusKm}`;
    if (lastCenterKeyRef.current !== centerKey) {
      map.panTo(pos);
      map.setZoom(radiusKm >= 10 ? 12 : 13);
      lastCenterKeyRef.current = centerKey;
    }
  }, [mapReady, searchCenter, radiusKm]);

  // Update manual draft pin marker when user picks a pin before confirming
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !window.google?.maps) return;

    if (pinSelectMode && draftPin) {
      const pos = { lat: draftPin.lat, lng: draftPin.lng };
      if (!draftPinMarkerRef.current) {
        draftPinMarkerRef.current = new window.google.maps.Marker({
          map,
          position: pos,
          title: "Selected search location",
          zIndex: 1200,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: "#F59E0B",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 3,
          },
        });
      } else {
        draftPinMarkerRef.current.setMap(map);
        draftPinMarkerRef.current.setPosition(pos);
      }
      map.panTo(pos);
    } else if (draftPinMarkerRef.current) {
      draftPinMarkerRef.current.setMap(null);
    }
  }, [mapReady, pinSelectMode, draftPin]);

  // Render clustered approximate listing markers
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !window.google?.maps) return;

    if (clustererRef.current) {
      clustererRef.current.clearMarkers();
    }
    markersMapRef.current.forEach((m) => m.setMap(null));
    markersMapRef.current.clear();

    const markers = [];

    for (const listing of listings) {
      const coords = listing.approximateCoordinates;
      if (!coords || typeof coords.lat !== "number" || typeof coords.lng !== "number") {
        continue;
      }

      const id = listing.id || listing._id;
      const isSelected = id === activeListingId;
      const isBooked = listing.availabilityStatus === "booked";

      const marker = new window.google.maps.Marker({
        position: { lat: coords.lat, lng: coords.lng },
        title: listing.title,
        zIndex: isSelected ? 900 : 100,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: isSelected ? 11 : 8,
          fillColor: isSelected ? "#0F172A" : isBooked ? "#F59E0B" : "#2B7FFF",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: isSelected ? 3 : 2,
        },
      });

      marker.addListener("click", () => {
        onSelectListing?.(id);
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(buildInfoWindowHtml(listing));
          infoWindowRef.current.open({ map, anchor: marker });
        }
      });

      markersMapRef.current.set(id, marker);
      markers.push(marker);
    }

    clustererRef.current = new MarkerClusterer({
      map,
      markers,
      onClusterClick: (_event, cluster, targetMap) => {
        if (cluster?.bounds && targetMap) {
          targetMap.fitBounds(cluster.bounds);
        }
      },
    });
  }, [mapReady, listings, activeListingId, onSelectListing]);

  // Synchronize card click -> highlight marker + open popup
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !activeListingId) return;
    const marker = markersMapRef.current.get(activeListingId);
    const listing = listings.find((l) => (l.id || l._id) === activeListingId);
    if (marker && listing && infoWindowRef.current) {
      map.panTo(marker.getPosition());
      infoWindowRef.current.setContent(buildInfoWindowHtml(listing));
      infoWindowRef.current.open({ map, anchor: marker });
    }
  }, [mapReady, activeListingId, listings]);

  if (!configured || loadError) {
    return (
      <GoogleMapsConfigNotice
        errorMessage={loadError}
        heightClass={heightClass}
      />
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-xs`}>
      <div
        ref={containerRef}
        className={`w-full h-full ${pinSelectMode ? "cursor-crosshair" : ""}`}
        aria-label="Nearby storage spaces map"
      />

      {pinSelectMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-full bg-slate-900/90 text-white text-xs font-bold shadow-lg pointer-events-none whitespace-nowrap">
          Click anywhere on the map to place your search pin
        </div>
      )}

      <div className="absolute bottom-3 left-3 z-10 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-xs border border-slate-200 text-[10px] font-semibold text-slate-600 shadow-xs pointer-events-none">
        Markers show approximate locations • {radiusKm} km radius
      </div>
    </div>
  );
};

export default GoogleNearbyMap;
