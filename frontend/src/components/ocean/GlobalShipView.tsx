import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { PortInfo, RouteData, VesselInfo } from '../../types/maritime';

interface GlobalShipViewProps {
  ports: PortInfo[];
  vessels: VesselInfo[];
  routes: Record<string, RouteData>;
  selectedVesselId: number | null;
  onSelectVessel: (v: VesselInfo) => void;
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

const GlobeAndShips: React.FC<GlobalShipViewProps> = ({
  ports,
  vessels,
  routes,
  selectedVesselId,
  onSelectVessel,
}) => {
  const globeGroupRef = useRef<THREE.Group>(null);
  const R = 10;

  useFrame(({ clock }) => {
    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.y = clock.getElapsedTime() * 0.045;
    }
  });

  const routeCurves = useMemo(() => {
    return Object.entries(routes).map(([code, r]) => {
      const pts = r.waypoints.map((w) => latLonToVec3(w.lat, w.lon, R + 0.14));
      return {
        code,
        color: code === 'ROUTE_A' ? '#14b8a6' : '#f97316',
        points: pts,
      };
    });
  }, [routes]);

  return (
    <group ref={globeGroupRef} rotation={[0.2, -1.6, 0]}>
      {/* Earth Ocean Sphere */}
      <mesh>
        <sphereGeometry args={[R, 48, 48]} />
        <meshStandardMaterial color="#0b3b4e" roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Latitude/Longitude Wireframe Grid */}
      <mesh>
        <sphereGeometry args={[R + 0.04, 24, 18]} />
        <meshBasicMaterial color="#14b8a6" wireframe transparent opacity={0.18} />
      </mesh>

      {/* Atmospheric Rim Halo */}
      <mesh>
        <sphereGeometry args={[R + 0.45, 32, 32]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.1} side={THREE.BackSide} />
      </mesh>

      {/* International Route Arcs */}
      {routeCurves.map((rc) => (
        <Line key={rc.code} points={rc.points} color={rc.color} lineWidth={2.5} />
      ))}

      {/* Port Beacons */}
      {ports.map((p) => {
        const pos = latLonToVec3(p.lat, p.lon, R + 0.18);
        return (
          <group key={p.code} position={pos}>
            <mesh>
              <sphereGeometry args={[0.22, 12, 12]} />
              <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.6} />
            </mesh>
            <Html distanceFactor={32} center>
              <div
                style={{
                  background: 'rgba(11, 25, 38, 0.85)',
                  color: '#f8fafc',
                  padding: '2px 6px',
                  borderRadius: 6,
                  fontSize: '9px',
                  fontWeight: 700,
                  border: '1px solid #f97316',
                  whiteSpace: 'nowrap',
                }}
              >
                {p.code}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Live Surrounding Ships Orbiting & Sailing Around the Globe */}
      {vessels.map((v, idx) => {
        const isSel = v.id === selectedVesselId;
        const pos = latLonToVec3(v.lat, v.lon, R + 0.35 + (idx % 3) * 0.12);
        const color = v.is_ais_verified ? '#14b8a6' : '#f97316';
        return (
          <group
            key={v.id}
            position={pos}
            onClick={(e) => {
              e.stopPropagation();
              onSelectVessel(v);
            }}
          >
            <mesh>
              <coneGeometry args={[0.24, 0.65, 8]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={isSel ? 1.8 : 0.8} />
            </mesh>
            <Html distanceFactor={28} center>
              <div
                onClick={() => onSelectVessel(v)}
                style={{
                  background: isSel ? color : 'rgba(11, 25, 38, 0.88)',
                  color: isSel ? '#0b1926' : '#f8fafc',
                  padding: '2px 7px',
                  borderRadius: 999,
                  fontSize: '9px',
                  fontWeight: 700,
                  border: `1px solid ${color}`,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {v.name}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
};

export const GlobalShipView: React.FC<GlobalShipViewProps> = (props) => {
  return (
    <div style={{ width: '100%', height: '100%', background: 'radial-gradient(circle at 50% 45%, #0e3444 0%, #061521 100%)' }}>
      <Canvas camera={{ position: [0, 8, 25], fov: 44 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[20, 15, 15]} intensity={1.8} color="#fff8ea" />
        <Stars radius={90} depth={40} count={1500} factor={3} fade />
        <GlobeAndShips {...props} />
        <OrbitControls enableDamping dampingFactor={0.06} minDistance={14} maxDistance={42} />
      </Canvas>
    </div>
  );
};
