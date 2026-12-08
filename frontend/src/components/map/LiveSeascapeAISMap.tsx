import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { VesselInfo } from '../../types/maritime';

interface LiveSeascapeAISMapProps {
  vessels: VesselInfo[];
  selectedVesselId: number | null;
  onSelectVessel: (v: VesselInfo) => void;
  center?: [number, number];
  zoom?: number;
}

export const LiveSeascapeAISMap: React.FC<LiveSeascapeAISMapProps> = ({
  vessels,
  selectedVesselId,
  onSelectVessel,
  center = [80.2899, 13.0844], // Chennai Port default
  zoom = 10,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openwaters.io/seascape/style.json',
      center,
      zoom,
    });

    map.on('error', () => {
      // Fallback to Carto Voyager if seascape tile fails to load
      if (!map.getSource('carto-fallback')) {
        map.setStyle(
          'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json?key=cb1_5n71_1_be489c3cd6b17e931a09fa45'
        );
      }
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center, zoom, duration: 900 });
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    vessels.forEach((v) => {
      const isSel = v.id === selectedVesselId;
      const color = v.is_ais_verified ? '#2dd4bf' : '#f59e0b';
      const el = document.createElement('div');
      el.style.cssText = `padding:4px 9px;border-radius:999px;background:${
        isSel ? color : 'rgba(16,28,26,0.92)'
      };color:${isSel ? '#0b1926' : '#faf6ed'};border:2px solid ${color};font-size:10.5px;font-weight:700;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.45);`;
      el.innerHTML = `<span style="display:inline-block;transform:rotate(${v.heading - 90}deg);margin-right:4px;">➤</span>${v.name} · ${v.speed_knots} kn`;
      el.onclick = () => onSelectVessel(v);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([v.lon, v.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 14 }).setHTML(
            `<div style="color:#0b1926;font-size:12px;"><strong>${v.name}</strong><br/>MMSI: ${v.mmsi} · ${v.source_label}<br/>Speed: ${v.speed_knots} kn · Hdg: ${v.heading}°</div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [vessels, selectedVesselId]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '340px',
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    />
  );
};
