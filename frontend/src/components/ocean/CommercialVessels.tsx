import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { VesselInfo } from '../../types/maritime';

export function sampleWaveHeight(x: number, z: number, time: number, waveHeight: number, windSpeed: number): number {
  const ampScale = Math.min(Math.max(waveHeight * 0.42, 0.2), 1.4);
  const speedScale = Math.min(Math.max(0.65 + windSpeed * 0.024, 0.65), 1.65);
  const shelter = Math.min(1.0, Math.max(0.32, (z + 58) / 30));
  const w1 = Math.sin(0.153 * (x * 0.94 + z * 0.34) - 1.2 * speedScale * time) * 0.44 * ampScale;
  const w2 = Math.sin(0.23 * (x * 0.5 + z * 0.86) - 1.7 * speedScale * time) * 0.26 * ampScale;
  return (w1 + w2) * shelter;
}

function createHullGeometry(length: number, beam: number, depth: number): THREE.ExtrudeGeometry {
  const hw = beam / 2;
  const hl = length / 2;
  const shape = new THREE.Shape();
  // Plan view of a realistic ship hull (+X is bow, -X is stern)
  shape.moveTo(-hl, -hw * 0.78);
  shape.lineTo(hl * 0.42, -hw);
  shape.quadraticCurveTo(hl * 0.82, -hw * 0.72, hl, 0);
  shape.quadraticCurveTo(hl * 0.82, hw * 0.72, hl * 0.42, hw);
  shape.lineTo(-hl, hw * 0.78);
  shape.quadraticCurveTo(-hl * 1.06, 0, -hl, -hw * 0.78);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.1,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const CONTAINER_COLORS = ['#14b8a6', '#f59e0b', '#eab308', '#f5efe2', '#0f766e', '#d97706'];

interface RealisticVesselProps {
  vessel: VesselInfo;
  index: number;
  waveHeight: number;
  windSpeed: number;
  isSelected: boolean;
  onSelect: (v: VesselInfo) => void;
  shipPositionsRef: React.MutableRefObject<THREE.Vector3[]>;
  shipDirsRef: React.MutableRefObject<THREE.Vector2[]>;
  shipSpeedsRef: React.MutableRefObject<number[]>;
}

export const RealisticVessel: React.FC<RealisticVesselProps> = ({
  vessel,
  index,
  waveHeight,
  windSpeed,
  isSelected,
  onSelect,
  shipPositionsRef,
  shipDirsRef,
  shipSpeedsRef,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const radarRef = useRef<THREE.Mesh>(null);
  const currentAngleRef = useRef<number>((vessel.heading * Math.PI) / 180);

  const vType = vessel.vessel_type.toLowerCase();
  const isChemical = vType.includes('chemical');
  const isGas = vType.includes('gas') || vType.includes('lng');
  const isPassenger = vType.includes('passenger');
  const isTanker = vType.includes('bulk') || vType.includes('tanker');
  const scaleFactor = vessel.teu_capacity > 12000 ? 1.15 : vessel.teu_capacity < 4000 ? 0.88 : 1.0;

  const hullGeo = useMemo(() => createHullGeometry(8.6, 1.85, 0.78), []);
  const bootGeo = useMemo(() => createHullGeometry(8.4, 1.78, 0.34), []);

  // Live Open Waters AIS vessels map from their actual (lat, lon) and update smoothly on new AIS ticks;
  // Simulated vessels use dedicated non-intersecting parallel shipping lanes.
  const isRightSide = index >= 9;
  const sideIdx = isRightSide ? index - 9 : index;
  const laneZ = -26 + sideIdx * 6.8;
  const directionSign = sideIdx % 2 === 0 ? 1 : -1;
  const baseSpeed = (vessel.speed_knots || 16) * 0.055;
  const smoothPosRef = useRef<THREE.Vector2>(new THREE.Vector2(0, laneZ));

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    let x: number;
    let z: number;
    let targetYaw: number;

    if (vessel.is_ais_verified) {
      // Project real AIS (lat, lon) into 3D ocean coordinates and smoothly interpolate on new AIS updates
      const targetX = Math.max(-85, Math.min(85, ((vessel.lon - 78.5) % 12) * 14 - 40 + (index % 4) * 16));
      const targetZ = Math.max(-28, Math.min(34, -22 + (index % 8) * 7.2));
      smoothPosRef.current.x += (targetX - smoothPosRef.current.x) * 0.04;
      smoothPosRef.current.y += (targetZ - smoothPosRef.current.y) * 0.04;
      x = smoothPosRef.current.x;
      z = smoothPosRef.current.y;
      targetYaw = ((90 - vessel.heading) * Math.PI) / 180;
    } else {
      const span = 64;
      const rawProgress = ((vessel.progress_pct / 100) * span + t * baseSpeed + sideIdx * 11) % span;
      const xBase = isRightSide ? 22 + rawProgress : -88 + rawProgress;
      x = directionSign === 1 ? xBase : isRightSide ? 86 - rawProgress : -24 - rawProgress;
      z = laneZ + Math.sin(t * 0.12 + index) * 0.35;
      targetYaw = directionSign === 1 ? 0 : Math.PI;
    }

    const y = sampleWaveHeight(x, z, t, waveHeight, windSpeed);
    const yFront = sampleWaveHeight(x + Math.cos(targetYaw) * 2.5, z - Math.sin(targetYaw) * 2.5, t, waveHeight, windSpeed);
    const ySide = sampleWaveHeight(x, z + 1.4, t, waveHeight, windSpeed);

    const pitch = Math.atan2(yFront - y, 2.5) * 0.52;
    const roll = Math.atan2(ySide - y, 1.4) * 0.45;

    currentAngleRef.current += (targetYaw - currentAngleRef.current) * 0.04;

    if (groupRef.current) {
      groupRef.current.position.set(x, y + 0.06, z);
      groupRef.current.rotation.set(roll, -currentAngleRef.current, pitch);
    }
    if (radarRef.current) {
      radarRef.current.rotation.y = t * 2.4;
    }

    if (shipPositionsRef.current[index]) {
      shipPositionsRef.current[index].set(x, y, z);
    }
    if (shipDirsRef.current[index]) {
      shipDirsRef.current[index].set(Math.cos(currentAngleRef.current), Math.sin(currentAngleRef.current));
    }
    shipSpeedsRef.current[index] = vessel.speed_knots || 16.0;
  });

  const hullColor = isPassenger
    ? '#f8fafc'
    : isGas
    ? '#0f3f4c'
    : isChemical
    ? '#1e3a5f'
    : vessel.is_ais_verified
    ? '#132a3a'
    : '#1b3144';
  const badgeColor = vessel.is_ais_verified ? '#32C5C7' : '#B9DDF4';

  return (
    <group
      ref={groupRef}
      scale={[scaleFactor, scaleFactor, scaleFactor]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(vessel);
      }}
    >
      {/* Lower Antifouling Red Boot-top */}
      <mesh geometry={bootGeo} position={[0, -0.24, 0]}>
        <meshStandardMaterial color="#7b2626" roughness={0.65} metalness={0.15} />
      </mesh>

      {/* Main Sculpted Steel Hull */}
      <mesh geometry={hullGeo} position={[0, 0.04, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={hullColor} roughness={0.48} metalness={0.38} />
      </mesh>

      {/* Bulbous Bow */}
      <mesh position={[4.15, -0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.24, 0.5, 6, 12]} />
        <meshStandardMaterial color="#7b2626" roughness={0.6} />
      </mesh>

      {/* Main Weather Deck */}
      <mesh position={[-0.2, 0.85, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.06, 1.56]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>

      {isPassenger ? (
        /* Passenger Ship: Multi-tier white superstructure, blue panoramic glass decks & sun pool */
        <group position={[-0.2, 0.9, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <boxGeometry args={[6.4, 0.76, 1.56]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[-0.1, 0.92, 0]} castShadow>
            <boxGeometry args={[5.4, 0.42, 1.44]} />
            <meshStandardMaterial color="#0ea5e9" roughness={0.25} metalness={0.3} />
          </mesh>
          <mesh position={[-0.3, 1.32, 0]} castShadow>
            <boxGeometry args={[4.4, 0.42, 1.32]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          {/* Sun Deck Pool */}
          <mesh position={[1.1, 1.55, 0]}>
            <boxGeometry args={[1.2, 0.06, 0.7]} />
            <meshStandardMaterial color="#32C5C7" emissive="#176B91" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ) : isGas ? (
        /* Gas Carrier (LNG): 4 Spherical Moss-type Cargo Domes */
        <group position={[0.45, 0.92, 0]}>
          {[-2.0, -0.65, 0.7, 2.05].map((gx, idx) => (
            <group key={idx} position={[gx, 0.52, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.62, 18, 14]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.4} />
              </mesh>
              <mesh position={[0, -0.35, 0]}>
                <cylinderGeometry args={[0.56, 0.62, 0.35, 16]} />
                <meshStandardMaterial color="#0ea5e9" roughness={0.5} />
              </mesh>
            </group>
          ))}
        </group>
      ) : isChemical ? (
        /* Chemical Container: Stainless / Yellow-Orange Hazard Tank Containers & Piping */
        <group position={[0.45, 0.9, 0]}>
          {[-2.1, -0.7, 0.7, 2.1].map((cx, idx) => (
            <group key={idx} position={[cx, 0.28, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.32, 0.32, 1.1, 14]} />
                <meshStandardMaterial color={idx % 2 === 0 ? '#f59e0b' : '#e2e8f0'} metalness={0.55} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.1, 0]}>
                <boxGeometry args={[1.15, 0.35, 1.2]} />
                <meshStandardMaterial color="#ea580c" roughness={0.5} wireframe />
              </mesh>
            </group>
          ))}
        </group>
      ) : isTanker ? (
        /* Bulk / Tanker Deck Piping & Cargo Hatches */
        <group position={[0.4, 0.9, 0]}>
          {[-2.0, -0.7, 0.6, 1.9].map((hx, idx) => (
            <group key={idx} position={[hx, 0.14, 0]}>
              <mesh castShadow>
                <boxGeometry args={[1.05, 0.28, 1.1]} />
                <meshStandardMaterial color="#475569" roughness={0.7} />
              </mesh>
              <mesh position={[0.55, 0.35, 0]} rotation={[0, 0, 0.4]}>
                <cylinderGeometry args={[0.04, 0.05, 0.9, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.12, 0.62]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 5.4, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} />
          </mesh>
        </group>
      ) : (
        /* Realistic Multi-Bay Container Stacks */
        <group position={[0.45, 0.9, 0]}>
          {[-2.3, -1.35, -0.4, 0.55, 1.5, 2.45].map((bx, bayIdx) => (
            <group key={bayIdx} position={[bx, 0, 0]}>
              {[-0.46, 0, 0.46].map((rz, rowIdx) => {
                const tiers = bayIdx === 5 ? 2 : 3;
                return Array.from({ length: tiers }).map((_, tierIdx) => {
                  const color = CONTAINER_COLORS[(bayIdx * 3 + rowIdx + tierIdx) % CONTAINER_COLORS.length];
                  return (
                    <mesh
                      key={`${rowIdx}-${tierIdx}`}
                      position={[0, 0.14 + tierIdx * 0.27, rz]}
                      castShadow
                      receiveShadow
                    >
                      <boxGeometry args={[0.84, 0.24, 0.40]} />
                      <meshStandardMaterial color={color} roughness={0.58} metalness={0.18} />
                    </mesh>
                  );
                });
              })}
            </group>
          ))}
        </group>
      )}

      {/* Multi-Tier Accommodation & Navigation Bridge */}
      <group position={[-3.05, 0.9, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[1.15, 0.9, 1.42]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
        </mesh>
        <mesh position={[0.05, 1.08, 0]} castShadow>
          <boxGeometry args={[0.92, 0.45, 1.32]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>
        {/* Bridge Wings */}
        <mesh position={[0.25, 1.36, 0]} castShadow>
          <boxGeometry args={[0.58, 0.26, 1.88]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        {/* Bridge Windows */}
        <mesh position={[0.55, 1.38, 0]}>
          <boxGeometry args={[0.04, 0.14, 1.72]} />
          <meshStandardMaterial color="#082B43" emissive="#5ea3cb" emissiveIntensity={0.45} />
        </mesh>
        {/* Funnel / Exhaust Stack */}
        <mesh position={[-0.45, 1.15, 0]} castShadow>
          <boxGeometry args={[0.38, 0.72, 0.46]} />
          <meshStandardMaterial color="#176B91" roughness={0.45} />
        </mesh>
        <mesh position={[-0.45, 1.55, 0]}>
          <boxGeometry args={[0.38, 0.12, 0.46]} />
          <meshStandardMaterial color="#0f172a" roughness={0.7} />
        </mesh>
        {/* Ship Captain standing on the Starboard Bridge Wing */}
        <group position={[0.3, 1.49, 0.78]}>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.14, 0.24, 0.14]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.16, 0.22, 0.16]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.07, 8, 8]} />
            <meshStandardMaterial color="#eab696" />
          </mesh>
          <mesh position={[0, 0.57, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.05, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        </group>
        {/* Radar Mast, Rotating Scanner & Navigation Lights */}
        <mesh position={[0.15, 1.82, 0]}>
          <cylinderGeometry args={[0.03, 0.05, 0.75, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
        </mesh>
        <mesh ref={radarRef} position={[0.15, 2.22, 0]}>
          <boxGeometry args={[0.08, 0.06, 0.52]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        {/* Orange Lifeboats on Bridge Flanks */}
        <mesh position={[-0.1, 0.92, -0.78]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.11, 0.36, 4, 8]} />
          <meshStandardMaterial color="#ea580c" roughness={0.4} />
        </mesh>
        <mesh position={[-0.1, 0.92, 0.78]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.11, 0.36, 4, 8]} />
          <meshStandardMaterial color="#ea580c" roughness={0.4} />
        </mesh>
        <mesh position={[0.25, 1.46, -0.94]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.0} />
        </mesh>
        <mesh position={[0.25, 1.46, 0.94]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* Selection Ring */}
      {isSelected && (
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[5.0, 5.45, 48]} />
          <meshBasicMaterial color="#32C5C7" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Crisp Floating Satellite Tag */}
      <Html position={[0, 3.2, 0]} center distanceFactor={36}>
        <div
          onClick={() => onSelect(vessel)}
          style={{
            background: isSelected ? 'rgba(50, 197, 199, 0.95)' : 'rgba(8, 43, 67, 0.86)',
            color: isSelected ? '#082B43' : '#F4F8FC',
            padding: '3px 9px',
            borderRadius: '7px',
            fontSize: '10px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            border: `1px solid ${badgeColor}`,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
          }}
        >
          {vessel.is_ais_verified ? `AIS · ${vessel.name} (${vessel.mmsi})` : vessel.name} · {vessel.speed_knots} kn · {vessel.heading}°
        </div>
      </Html>
    </group>
  );
};

/* Harbour Tugboat patrolling the harbour entrance */
export const HarbourTugboat: React.FC<{
  waveHeight: number;
  windSpeed: number;
  baseX: number;
  baseZ: number;
}> = ({ waveHeight, windSpeed, baseX, baseZ }) => {
  const ref = useRef<THREE.Group>(null);
  const hullGeo = useMemo(() => createHullGeometry(2.4, 0.85, 0.36), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const x = baseX + Math.sin(t * 0.25) * 8;
    const z = baseZ + Math.cos(t * 0.25) * 4;
    const y = sampleWaveHeight(x, z, t, waveHeight, windSpeed);
    if (ref.current) {
      ref.current.position.set(x, y + 0.05, z);
      ref.current.rotation.y = -t * 0.25;
    }
  });

  return (
    <group ref={ref}>
      <mesh geometry={hullGeo} castShadow>
        <meshStandardMaterial color="#b91c1c" roughness={0.5} />
      </mesh>
      <mesh position={[0.1, 0.55, 0]} castShadow>
        <boxGeometry args={[0.85, 0.48, 0.62]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>
      <mesh position={[0.1, 0.88, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.35, 8]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.5} />
      </mesh>
    </group>
  );
};
