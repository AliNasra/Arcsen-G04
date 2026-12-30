'use client';

import { JSX, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CampusMapCanvasProps } from './campus-map.props';

type LeafletContainerElement = HTMLDivElement & { _leaflet_id?: number };

const CARTO_LIGHT_TILES =
  'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const OSM_FALLBACK_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createPinIcon(isActive: boolean): L.DivIcon {
  const background = isActive ? 'var(--color-accent)' : 'var(--color-primary)';
  const foreground = isActive ? 'var(--color-accent-ink)' : 'var(--color-surface)';
  const borderColor = isActive ? 'var(--color-ink)' : 'var(--color-surface)';
  const size = isActive ? 32 : 28;
  const anchor = size / 2;

  return L.divIcon({
    className: 'campus-map-marker',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;background:${background};color:${foreground};border:2px solid ${borderColor};border-radius:2px;" aria-hidden="true">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">
        <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z"/>
        <circle cx="12" cy="10" r="2.5"/>
      </svg>
    </span>`,
    iconSize: [size, size],
    iconAnchor: [anchor, size],
    popupAnchor: [0, -size],
  });
}

export default function CampusMapCanvas({
  sites,
  activeSiteId,
  defaultZoom,
  onSelectSite,
}: CampusMapCanvasProps): JSX.Element {
  const containerRef = useRef<LeafletContainerElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const activeSiteIdRef = useRef<string | null>(activeSiteId);
  const hasInteractedRef = useRef(false);

  useEffect(() => {
    activeSiteIdRef.current = activeSiteId;
  }, [activeSiteId]);

  // Initialize Leaflet map and plot all site markers
  useEffect(() => {
    const container = containerRef.current;
    if (!container || sites.length === 0) return;

    // Guard against React Strict Mode double-mount leaving a stale Leaflet ID
    if (container._leaflet_id) {
      delete container._leaflet_id;
    }

    const first = sites[0];
    const map = L.map(container, {
      center: [first.lat, first.lng],
      zoom: defaultZoom,
      scrollWheelZoom: false,
    });

    // Primary clean architectural basemap matching Royal Academia palette
    const primaryTiles = L.tileLayer(CARTO_LIGHT_TILES, {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map);

    let fallbackAttached = false;
    primaryTiles.once('tileerror', () => {
      if (fallbackAttached || !mapRef.current) return;
      fallbackAttached = true;
      L.tileLayer(OSM_FALLBACK_TILES, {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
    });

    mapRef.current = map;
    const markers = markersRef.current;
    markers.clear();

    sites.forEach((site) => {
      const tagHtml = site.tagLabel
        ? `<div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--color-primary);margin-bottom:2px;">${escapeHtml(site.tagLabel)}</div>`
        : '';
      const addressHtml = site.address
        ? `<div style="font-size:12px;color:var(--color-ink-muted);margin-top:2px;">${escapeHtml(site.address)}</div>`
        : '';
      const popupContent = `<div style="font-family:var(--font-sans);color:var(--color-ink);">${tagHtml}<strong>${escapeHtml(site.name)}</strong>${addressHtml}</div>`;

      const isActive = site.id === activeSiteIdRef.current;
      const marker = L.marker([site.lat, site.lng], {
        icon: createPinIcon(isActive),
        title: site.name,
        zIndexOffset: isActive ? 500 : 0,
      })
        .addTo(map)
        .bindPopup(popupContent);

      marker.on('click', () => {
        hasInteractedRef.current = true;
        onSelectSite(site.id);
      });

      markers.set(site.id, marker);
    });

    const fitMapView = () => {
      if (!mapRef.current) return;
      map.invalidateSize({ animate: false });
      if (sites.length > 1) {
        const bounds = L.latLngBounds(sites.map((site) => [site.lat, site.lng]));
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: defaultZoom });
      } else {
        map.setView([first.lat, first.lng], defaultZoom);
      }
    };

    fitMapView();
    const rafId = window.requestAnimationFrame(fitMapView);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (mapRef.current) {
              map.invalidateSize({ animate: false });
            }
          })
        : null;
    resizeObserver?.observe(container);

    hasInteractedRef.current = false;

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markers.clear();
      if (container._leaflet_id) {
        delete container._leaflet_id;
      }
    };
  }, [sites, defaultZoom, onSelectSite]);

  // Update active marker styling and pan smoothly on user selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker, id) => {
      const isActive = id === activeSiteId;
      marker.setIcon(createPinIcon(isActive));
      marker.setZIndexOffset(isActive ? 500 : 0);

      if (isActive && hasInteractedRef.current) {
        const latLng = marker.getLatLng();
        map.panTo(latLng, { animate: true });
        marker.openPopup();
      }
    });

    hasInteractedRef.current = true;
  }, [activeSiteId]);

  return (
    <div
      ref={containerRef}
      style={{ height: '100%', minHeight: 440, width: '100%' }}
    />
  );
}
