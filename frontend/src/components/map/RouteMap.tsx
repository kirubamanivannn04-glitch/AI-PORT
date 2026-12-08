import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PortInfo, RouteData, VesselInfo } from '../../types/maritime';

interface RouteMapProps {
  ports: PortInfo[];
  vessels: VesselInfo[];
  routes: Record<string, RouteData>;
  selectedRoute: 'ALL' | 'ROUTE_A' | 'ROUTE_B';
  selectedVesselId: number | null;
  onSelectVessel: (vessel: VesselInfo) => void;
  isDark: boolean;
  customWaypoints?: Array<{ lat: number; lon: number }>;
}

function smoothRouteCoords(raw: number[][]): number[][] {
  if (raw.length < 2) return raw;
  const result: number[][] = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const p0 = raw[Math.max(0, i - 1)];
    const p1 = raw[i];
    const p2 = raw[i + 1];
    const p3 = raw[Math.min(raw.length - 1, i + 2)];
    const steps = 12;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const lon =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const lat =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      result.push([lon, lat]);
    }
  }
  result.push(raw[raw.length - 1]);
  return result;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  ports,
  vessels,
  routes,
  selectedRoute,
  selectedVesselId,
  onSelectVessel,
  isDark,
  customWaypoints,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: isDark
        ? 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json?key=cb1_5n71_1_be489c3cd6b17e931a09fa45'
        : 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json?key=cb1_5n71_1_be489c3cd6b17e931a09fa45',
      center: [35, 16],
      zoom: 1.55,
      renderWorldCopies: true,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(containerRef.current);

    let animFrame = 0;

    map.on('load', () => {
      map.resize();
      Object.entries(routes).forEach(([code, route]) => {
        // Offset Route B slightly south in Malacca approach so Route A and Route B never clash visually
        const rawCoords = route.waypoints.map((w, idx) => [
          w.lon,
          code === 'ROUTE_B' && idx >= 1 && idx <= 3 ? w.lat - 1.6 : w.lat,
        ]);
        const coords = smoothRouteCoords(rawCoords);
        const sourceId = `route-${code}`;
        if (!map.getSource(sourceId)) {
          map.addSource(sourceId, {
            type: 'geojson',
            data: {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: coords,
              },
            },
          });
          // Glow under-layer
          map.addLayer({
            id: `glow-${code}`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': code === 'ROUTE_A' ? '#2dd4bf' : '#2563eb',
              'line-width': 8,
              'line-opacity': 0.28,
            },
          });
          // Crisp live route line
          map.addLayer({
            id: `line-${code}`,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': code === 'ROUTE_A' ? '#14b8a6' : '#38bdf8',
              'line-width': 3.5,
              'line-dasharray': [2, 2],
            },
          });
        }
      });

      // Animate flowing directional dashes along the curved routes
      const dashSeq = [
        [0, 4, 3],
        [0.5, 4, 2.5],
        [1, 4, 2],
        [1.5, 4, 1.5],
        [2, 4, 1],
        [2.5, 4, 0.5],
        [3, 4, 0],
        [0, 0.5, 3, 3.5],
        [0, 1, 3, 3],
        [0, 1.5, 3, 2.5],
        [0, 2, 3, 2],
        [0, 2.5, 3, 1.5],
        [0, 3, 3, 1],
        [0, 3.5, 3, 0.5],
      ];
      let step = 0;
      const animateFlow = () => {
        step = (step + 1) % (dashSeq.length * 4);
        const idx = Math.floor(step / 4);
        Object.keys(routes).forEach((code) => {
          const layerId = `line-${code}`;
          if (map.getLayer(layerId)) {
            map.setPaintProperty(layerId, 'line-dasharray', dashSeq[idx]);
          }
        });
        animFrame = requestAnimationFrame(animateFlow);
      };
      animFrame = requestAnimationFrame(animateFlow);
    });

    return () => {
      cancelAnimationFrame(animFrame);
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (customWaypoints && customWaypoints.length >= 2 && map.isStyleLoaded()) {
      const coords = customWaypoints.map((w) => [w.lon, w.lat]);
      const src = map.getSource('custom-route') as maplibregl.GeoJSONSource | undefined;
      const geoData: GeoJSON.Feature = {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: coords },
      };
      if (src) {
        src.setData(geoData);
      } else {
        map.addSource('custom-route', { type: 'geojson', data: geoData });
        map.addLayer({
          id: 'custom-route-line',
          type: 'line',
          source: 'custom-route',
          paint: { 'line-color': '#facc15', 'line-width': 3.5 },
        });
      }
    }
  }, [customWaypoints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedRoute === 'ROUTE_A') {
      map.flyTo({ center: [92, 7.5], zoom: 4.1, duration: 900 });
    } else if (selectedRoute === 'ROUTE_B') {
      map.flyTo({ center: [135, 22], zoom: 2.0, duration: 900 });
    } else {
      map.flyTo({ center: [35, 16], zoom: 1.55, duration: 900 });
    }
  }, [selectedRoute]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    ports.forEach((port) => {
      const el = document.createElement('div');
      el.style.cssText =
        'width:13px;height:13px;border-radius:50%;background:#2dd4bf;border:2px solid #faf6ed;box-shadow:0 0 12px rgba(45,212,191,0.9);cursor:pointer;';
      el.title = `${port.name} (${port.code})`;
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([port.lon, port.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 14 }).setHTML(
            `<div style="color:#0b1926;font-size:12px;"><strong>${port.name} (${port.code})</strong><br/>Efficiency: ${port.efficiency_pct}% · Wait: ${port.avg_wait_hours}h</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    });

    const filteredVessels =
      selectedRoute === 'ALL' ? vessels : vessels.filter((v) => v.route_code === selectedRoute);

    filteredVessels.forEach((v, idx) => {
      const isSel = v.id === selectedVesselId;
      const color = v.is_ais_verified ? '#2dd4bf' : '#38bdf8';
      // Offset ships slightly by index so markers on the same route never clash/overlap
      const lonOffset = ((idx % 3) - 1) * 1.4;
      const latOffset = (Math.floor(idx / 3) - 1) * 1.1;
      const el = document.createElement('div');
      el.style.cssText = `padding:4px 9px;border-radius:999px;background:${
        isSel ? color : 'rgba(11,25,38,0.92)'
      };color:${isSel ? '#0b1926' : '#f8fafc'};border:2px solid ${color};font-size:10px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.45);transition:transform 0.2s ease;`;
      el.innerHTML = `<span style="display:inline-block;transform:rotate(${v.heading - 90}deg);margin-right:4px;color:${isSel ? '#0b1926' : color};">➤</span>[AI-${idx + 1}] ${v.name} (${v.heading}°)`;
      el.onclick = () => onSelectVessel(v);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([v.lon + lonOffset, v.lat + latOffset])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [ports, vessels, selectedRoute, selectedVesselId]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '360px',
        borderRadius: '14px',
        overflow: 'hidden',
      }}
    />
  );
};
