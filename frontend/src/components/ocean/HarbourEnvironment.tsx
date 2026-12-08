import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function createCurvedCoastGeometry(width: number, depth: number, height: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -depth);
  shape.lineTo(hw, -depth);
  shape.lineTo(hw, 0);
  shape.bezierCurveTo(hw * 0.45, 7, -hw * 0.45, -6, -hw, 2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.4,
    bevelThickness: 0.5,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const GantryCrane: React.FC<{ position: [number, number, number]; color?: string; phase?: number }> = ({
  position,
  color = '#176B91',
  phase = 0,
}) => {
  const trolleyRef = useRef<THREE.Group>(null);
  const containerRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 0.55 + phase;
    // Smooth continuous trolley + container transfer cycle (quay -> ship -> quay)
    const zPos = 1.5 + Math.sin(t) * 4.2;
    const liftY = 6.2 + Math.cos(t * 2) * 1.4;
    if (trolleyRef.current) {
      trolleyRef.current.position.z = zPos;
    }
    if (containerRef.current) {
      containerRef.current.position.y = liftY - 8.0;
    }
  });

  return (
    <group position={position}>
      {/* 4 Portal Legs */}
      {[-1.3, 1.3].map((lx) =>
        [-1.1, 1.1].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 4.4, lz]} castShadow receiveShadow>
            <boxGeometry args={[0.38, 8.8, 0.38]} />
            <meshStandardMaterial color={color} metalness={0.45} roughness={0.4} />
          </mesh>
        ))
      )}
      {/* Cross Portal Beams */}
      <mesh position={[0, 4.2, 0]} castShadow>
        <boxGeometry args={[2.9, 0.35, 2.4]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Upper Sill & A-Frame Apex */}
      <mesh position={[0, 8.9, 0]} castShadow>
        <boxGeometry args={[3.0, 0.45, 2.6]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      <mesh position={[0, 10.4, -0.4]}>
        <boxGeometry args={[2.4, 2.6, 0.4]} />
        <meshStandardMaterial color={color} metalness={0.45} />
      </mesh>
      {/* Waterside Boom + Backreach */}
      <mesh position={[0, 8.6, 3.8]} castShadow>
        <boxGeometry args={[1.1, 0.45, 14.5]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.45} />
      </mesh>
      {/* Machinery House */}
      <mesh position={[0, 9.4, -2.1]} castShadow>
        <boxGeometry args={[1.6, 1.1, 2.0]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      {/* Animated Working Trolley & Suspended Moving Container */}
      <group ref={trolleyRef} position={[0, 8.0, 3.5]}>
        <mesh>
          <boxGeometry args={[1.0, 0.6, 1.1]} />
          <meshStandardMaterial color="#f97316" roughness={0.35} />
        </mesh>
        <group ref={containerRef} position={[0, -2.2, 0]}>
          <mesh position={[0, 1.2, 0]}>
            <boxGeometry args={[0.06, 2.4, 0.06]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[2.1, 0.18, 1.0]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <mesh position={[0, -0.25, 0]} castShadow>
            <boxGeometry args={[2.0, 0.65, 0.92]} />
            <meshStandardMaterial color="#14b8a6" roughness={0.45} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

const ContainerYard: React.FC<{ position: [number, number, number]; rows?: number }> = ({
  position,
  rows = 4,
}) => {
  const colors = ['#14b8a6', '#f59e0b', '#eab308', '#f5efe2', '#0f766e', '#d97706'];
  return (
    <group position={position}>
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: 6 }).map((__, c) => {
          const tiers = ((r + c) % 3) + 1;
          return Array.from({ length: tiers }).map((___, t) => (
            <mesh
              key={`${r}-${c}-${t}`}
              position={[c * 2.2 - 5.5, 0.35 + t * 0.62, r * 1.4 - 2.0]}
              castShadow
            >
              <boxGeometry args={[1.9, 0.56, 0.85]} />
              <meshStandardMaterial color={colors[(r + c + t) % colors.length]} roughness={0.6} />
            </mesh>
          ));
        })
      )}
    </group>
  );
};

const NavigationBuoys: React.FC = () => (
  <group>
    {[
      { pos: [-16, 0, -24] as [number, number, number], color: '#ef4444' },
      { pos: [16, 0, -24] as [number, number, number], color: '#22c55e' },
      { pos: [-20, 0, -6] as [number, number, number], color: '#ef4444' },
      { pos: [20, 0, -6] as [number, number, number], color: '#22c55e' },
    ].map((b, i) => (
      <group key={i} position={b.pos}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.35, 0.48, 0.7, 12]} />
          <meshStandardMaterial color={b.color} roughness={0.45} />
        </mesh>
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.08, 0.14, 0.7, 8]} />
          <meshStandardMaterial color={b.color} />
        </mesh>
        <mesh position={[0, 1.48, 0]}>
          <sphereGeometry args={[0.14, 8, 8]} />
          <meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={2.2} />
        </mesh>
      </group>
    ))}
  </group>
);

const CountryFlag: React.FC<{ country: 'IN' | 'SG' | 'US'; position: [number, number, number]; scale?: number }> = ({
  country,
  position,
  scale = 1.8,
}) => (
  <group position={position} scale={[scale, scale, scale]}>
    {/* Tall Red & White Flag Pillar Base + Extra-Long Flagpole */}
    <mesh position={[0, 1.5, 0]} castShadow>
      <boxGeometry args={[0.9, 3.0, 0.9]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.45} />
    </mesh>
    <mesh position={[0, 3.4, 0]}>
      <boxGeometry args={[0.95, 0.8, 0.95]} />
      <meshStandardMaterial color="#c84234" roughness={0.45} />
    </mesh>
    <mesh position={[0, 8.8, 0]}>
      <cylinderGeometry args={[0.1, 0.14, 10.4, 8]} />
      <meshStandardMaterial color="#f8fafc" metalness={0.5} />
    </mesh>
    {country === 'IN' && (
      <group position={[2.85, 12.6, 0]}>
        <mesh position={[0, 0.88, 0]}>
          <boxGeometry args={[5.5, 0.86, 0.12]} />
          <meshStandardMaterial color="#FF9933" />
        </mesh>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[5.5, 0.88, 0.12]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <cylinderGeometry args={[0.32, 0.32, 0.06, 16]} />
          <meshStandardMaterial color="#000080" />
        </mesh>
        <mesh position={[0, -0.88, 0]}>
          <boxGeometry args={[5.5, 0.86, 0.12]} />
          <meshStandardMaterial color="#138808" />
        </mesh>
      </group>
    )}
    {country === 'SG' && (
      <group position={[2.85, 12.6, 0]}>
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[5.5, 1.3, 0.12]} />
          <meshStandardMaterial color="#EF3340" />
        </mesh>
        <mesh position={[-1.4, 0.65, 0.08]}>
          <sphereGeometry args={[0.36, 10, 10]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[0, -0.65, 0]}>
          <boxGeometry args={[5.5, 1.3, 0.12]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
      </group>
    )}
    {country === 'US' && (
      <group position={[2.85, 12.6, 0]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[5.5, 2.6, 0.1]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        {[-1.04, -0.52, 0, 0.52, 1.04].map((sy, i) => (
          <mesh key={i} position={[0, sy, 0.04]}>
            <boxGeometry args={[5.5, 0.24, 0.1]} />
            <meshStandardMaterial color="#B22234" />
          </mesh>
        ))}
        <mesh position={[-1.38, 0.65, 0.07]}>
          <boxGeometry args={[2.75, 1.3, 0.11]} />
          <meshStandardMaterial color="#3C3B6E" />
        </mesh>
      </group>
    )}
  </group>
);

const DistantSkyline: React.FC<{ zPos?: number; density?: number }> = ({ zPos = -78, density = 18 }) => (
  <group position={[0, 0, zPos]}>
    {Array.from({ length: density }).map((_, idx) => {
      const x = (idx - density / 2) * 8.5 + ((idx % 3) - 1) * 1.6;
      const h = 7 + ((idx * 17) % 15);
      const w = 3.2 + (idx % 3) * 1.4;
      const segH = h / 3;
      return (
        <group key={idx} position={[x, 0, (idx % 2) * 3.5]}>
          {/* Bottom White Band */}
          <mesh position={[0, segH * 0.5, 0]}>
            <boxGeometry args={[w, segH, 3.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          {/* Middle Red Stripe */}
          <mesh position={[0, segH * 1.5, 0]}>
            <boxGeometry args={[w, segH, 3.8]} />
            <meshStandardMaterial color="#c84234" roughness={0.5} />
          </mesh>
          {/* Top White Band */}
          <mesh position={[0, segH * 2.5, 0]}>
            <boxGeometry args={[w, segH, 3.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
        </group>
      );
    })}
  </group>
);

/* Berthed ship with crane trolley holding & lowering a container load into place */
const BerthedContainerLoading: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const containerRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!containerRef.current) return;
    const t = clock.getElapsedTime();
    // Smoothly lower, hold in place, and lift
    const cycle = Math.sin(t * 0.7);
    containerRef.current.position.y = 4.2 + cycle * 1.4;
  });

  return (
    <group position={position}>
      {/* Berthed Feeder Container Ship Hull */}
      <mesh position={[0, 0.7, 6.2]} castShadow>
        <boxGeometry args={[10.5, 1.3, 2.2]} />
        <meshStandardMaterial color="#176B91" roughness={0.5} />
      </mesh>
      <mesh position={[-4.2, 1.8, 6.2]}>
        <boxGeometry args={[1.4, 1.4, 2.0]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      {/* Already loaded containers on deck */}
      {[-2.0, 0.2, 2.4].map((cx, i) => (
        <mesh key={i} position={[cx, 1.65, 6.2]}>
          <boxGeometry args={[1.8, 0.65, 1.5]} />
          <meshStandardMaterial color={i === 0 ? '#f97316' : i === 1 ? '#32C5C7' : '#0ea5e9'} />
        </mesh>
      ))}
      {/* Suspended Container Load Held by Crane Spreader */}
      <group ref={containerRef} position={[1.2, 4.2, 6.2]}>
        <mesh position={[0, 1.9, 0]}>
          <boxGeometry args={[0.06, 3.4, 0.06]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <boxGeometry args={[2.1, 0.2, 1.1]} />
          <meshStandardMaterial color="#facc15" />
        </mesh>
        <mesh position={[0, -0.1, 0]} castShadow>
          <boxGeometry args={[2.0, 0.7, 1.0]} />
          <meshStandardMaterial color="#f97316" roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
};

const HarbourLighthouse: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    {/* Bottom White */}
    <mesh position={[0, 1.8, 0]} castShadow>
      <cylinderGeometry args={[1.05, 1.25, 3.6, 16]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.4} />
    </mesh>
    {/* Middle Orange Stripe */}
    <mesh position={[0, 5.2, 0]} castShadow>
      <cylinderGeometry args={[0.9, 1.05, 3.4, 16]} />
      <meshStandardMaterial color="#f97316" roughness={0.45} />
    </mesh>
    {/* Top White */}
    <mesh position={[0, 8.5, 0]} castShadow>
      <cylinderGeometry args={[0.75, 0.9, 3.4, 16]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.4} />
    </mesh>
    <mesh position={[0, 10.8, 0]}>
      <sphereGeometry args={[0.68, 12, 12]} />
      <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.2} />
    </mesh>
  </group>
);

const CoastalPalms: React.FC<{ startX: number; endX: number; z: number; y?: number }> = ({
  startX,
  endX,
  z,
  y = 2.1,
}) => {
  const count = Math.max(4, Math.floor((endX - startX) / 9));
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const x = startX + i * 9 + (i % 2) * 2.5;
        return (
          <group key={i} position={[x, y, z + (i % 3) * 1.4]}>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.12, 0.18, 1.8, 6]} />
              <meshStandardMaterial color="#6b4f35" roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.0, 0]}>
              <dodecahedronGeometry args={[0.95, 0]} />
              <meshStandardMaterial color="#2f6b3c" roughness={0.85} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

const PersonFigure: React.FC<{
  position: [number, number, number];
  shirtColor: string;
  pantsColor?: string;
  hasHardhat?: boolean;
  walkRange?: number;
  walkSpeed?: number;
  phase?: number;
}> = ({
  position,
  shirtColor,
  pantsColor = '#1e293b',
  hasHardhat = false,
  walkRange = 3.2,
  walkSpeed = 0.75,
  phase = 0,
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * walkSpeed + phase;
    ref.current.position.x = position[0] + Math.sin(t) * walkRange;
    ref.current.position.y = position[1] + Math.abs(Math.sin(t * 4)) * 0.06;
    ref.current.rotation.y = Math.cos(t) >= 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  return (
    <group ref={ref} position={position} scale={[1.38, 1.38, 1.38]}>
      {/* Legs */}
      <mesh position={[-0.1, 0.32, 0]} castShadow>
        <boxGeometry args={[0.16, 0.64, 0.16]} />
        <meshStandardMaterial color={pantsColor} roughness={0.6} />
      </mesh>
      <mesh position={[0.1, 0.32, 0]} castShadow>
        <boxGeometry args={[0.16, 0.64, 0.16]} />
        <meshStandardMaterial color={pantsColor} roughness={0.6} />
      </mesh>
      {/* Bright Bold Torso */}
      <mesh position={[0, 0.92, 0]} castShadow>
        <boxGeometry args={[0.48, 0.58, 0.28]} />
        <meshStandardMaterial color={shirtColor} emissive={shirtColor} emissiveIntensity={0.45} roughness={0.4} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.38, 0]} castShadow>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial color="#f5cba7" roughness={0.5} />
      </mesh>
      {hasHardhat && (
        <mesh position={[0, 1.52, 0]}>
          <sphereGeometry args={[0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#faf6ed" emissive="#fef08a" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
};

const MovingCargoTruck: React.FC<{ baseX: number; y: number; z: number; color: string; phase: number }> = ({
  baseX,
  y,
  z,
  color,
  phase,
}) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * 0.45 + phase;
    ref.current.position.x = baseX + Math.sin(t) * 22;
    ref.current.rotation.y = Math.cos(t) >= 0 ? 0 : Math.PI;
  });

  return (
    <group ref={ref} position={[baseX, y, z]}>
      {/* Chassis */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[2.9, 0.35, 1.05]} />
        <meshStandardMaterial color="#334155" roughness={0.6} />
      </mesh>
      {/* Loaded Cargo Container on Flatbed */}
      <mesh position={[-0.25, 0.78, 0]} castShadow>
        <boxGeometry args={[2.2, 0.72, 0.96]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      {/* Cab */}
      <mesh position={[1.65, 0.6, 0]} castShadow>
        <boxGeometry args={[0.85, 0.95, 0.98]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} />
      </mesh>
    </group>
  );
};

/* Continuous Orange-and-White Striped Harbour Barrier running straight towards the ocean */
const StripedHarbourBarrier: React.FC<{ position: [number, number, number]; length?: number }> = ({
  position,
  length = 42,
}) => {
  const segments = Math.max(6, Math.floor(length / 3.5));
  return (
    <group position={position}>
      {Array.from({ length: segments }).map((_, i) => (
        <mesh key={i} position={[0, 1.2, i * 3.5]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 2.4, 3.45]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#f97316' : '#f8fafc'} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
};

const PortPeopleAndVehicles: React.FC<{ yQuay?: number; yBeach?: number; hasBeach?: boolean }> = ({
  yQuay = 2.7,
  yBeach = 2.35,
  hasBeach = true,
}) => {
  const dockWorkers: Array<{ pos: [number, number, number]; shirt: string }> = [
    { pos: [-38, yQuay, 5.2], shirt: '#f97316' },
    { pos: [-32, yQuay, 5.5], shirt: '#eab308' },
    { pos: [-26, yQuay, 6.0], shirt: '#f97316' },
    { pos: [-18, yQuay, 5.1], shirt: '#38bdf8' },
    { pos: [-12, yQuay, 5.8], shirt: '#f97316' },
    { pos: [-6, yQuay, 4.9], shirt: '#eab308' },
    { pos: [2, yQuay, 5.4], shirt: '#f97316' },
    { pos: [10, yQuay, 5.5], shirt: '#eab308' },
    { pos: [16, yQuay, 6.1], shirt: '#f97316' },
    { pos: [24, yQuay, 5.0], shirt: '#38bdf8' },
    { pos: [30, yQuay, 5.4], shirt: '#eab308' },
    { pos: [36, yQuay, 4.9], shirt: '#f97316' },
  ];

  const beachPeople: Array<{ pos: [number, number, number]; shirt: string }> = [
    { pos: [-82, yBeach, -4.2], shirt: '#f97316' },
    { pos: [-74, yBeach, -4], shirt: '#ec4899' },
    { pos: [-71, yBeach, -3.5], shirt: '#38bdf8' },
    { pos: [-64, yBeach, -5], shirt: '#f59e0b' },
    { pos: [-60, yBeach, -4.2], shirt: '#22c55e' },
    { pos: [-54, yBeach, -3.7], shirt: '#f8fafc' },
    { pos: [56, yBeach, -4.0], shirt: '#f97316' },
    { pos: [62, yBeach, -4.5], shirt: '#a855f7' },
    { pos: [66, yBeach, -3.8], shirt: '#ef4444' },
    { pos: [72, yBeach, -4.6], shirt: '#14b8a6' },
    { pos: [77, yBeach, -4.1], shirt: '#fb923c' },
    { pos: [84, yBeach, -3.9], shirt: '#38bdf8' },
  ];

  const umbrellaColors = ['#ef4444', '#38bdf8', '#f59e0b', '#10b981', '#ec4899'];

  return (
    <group>
      {/* Dockworkers in High-Vis Vests & Hardhats (walking in real time) */}
      {dockWorkers.map((w, i) => (
        <PersonFigure
          key={`dw-${i}`}
          position={w.pos}
          shirtColor={w.shirt}
          hasHardhat
          walkRange={4.5}
          walkSpeed={0.8}
          phase={i * 1.1}
        />
      ))}

      {/* Moving Colorful Container-Loading Vehicles */}
      {[-72, -40, -10, 20, 52, 82].map((tx, idx) => (
        <MovingCargoTruck
          key={`truck-${idx}`}
          baseX={tx}
          y={yQuay}
          z={3.8}
          color={idx % 3 === 0 ? '#14b8a6' : idx % 3 === 1 ? '#f97316' : '#0ea5e9'}
          phase={idx * 1.4}
        />
      ))}

      {/* Beachgoers Walking Along the Sandy Beach */}
      {hasBeach &&
        beachPeople.map((p, i) => (
          <PersonFigure
            key={`bp-${i}`}
            position={p.pos}
            shirtColor={p.shirt}
            pantsColor="#334155"
            walkRange={5.5}
            walkSpeed={0.6}
            phase={i * 0.9}
          />
        ))}
      {hasBeach &&
        [-72, -62, 64, 74].map((ux, idx) => (
          <group key={`umb-${idx}`} position={[ux, yBeach, -5.2]}>
            <mesh position={[0, 1.1, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 2.2, 6]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0, 2.15, 0]}>
              <coneGeometry args={[1.5, 0.65, 8]} />
              <meshStandardMaterial color={umbrellaColors[idx % umbrellaColors.length]} roughness={0.6} />
            </mesh>
          </group>
        ))}
    </group>
  );
};

function createRedTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Straight horizontal Orange & White bands
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = row % 2 === 0 ? '#f97316' : '#f8fafc';
      ctx.fillRect(0, row * 32, 128, 30);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, row * 32 + 30, 128, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 2);
  return tex;
}

/* Single Connected Amber-Orange & Warm-Ivory Harbour Control Tower */
const HarbourControlTower: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 1.8, 0]} castShadow>
      <boxGeometry args={[12, 3.6, 8]} />
      <meshStandardMaterial color="#f5efe2" roughness={0.45} />
    </mesh>
    <mesh position={[0, 6.2, 0]} castShadow>
      <boxGeometry args={[4.2, 5.2, 4.2]} />
      <meshStandardMaterial color="#f59e0b" roughness={0.45} />
    </mesh>
    <mesh position={[0, 10.6, 0]} castShadow>
      <boxGeometry args={[4.2, 3.6, 4.2]} />
      <meshStandardMaterial color="#1e293b" roughness={0.4} />
    </mesh>
    <mesh position={[0, 13.2, 0]}>
      <cylinderGeometry args={[3.4, 2.8, 1.8, 12]} />
      <meshStandardMaterial color="#14b8a6" emissive="#0d6b78" emissiveIntensity={0.45} roughness={0.2} />
    </mesh>
    <mesh position={[0, 14.5, 0]}>
      <cylinderGeometry args={[2.2, 3.5, 0.9, 12]} />
      <meshStandardMaterial color="#f59e0b" roughness={0.4} />
    </mesh>
    <mesh position={[0, 15.6, 0]}>
      <sphereGeometry args={[0.9, 12, 12]} />
      <meshStandardMaterial color="#f5efe2" roughness={0.3} />
    </mesh>
  </group>
);

export const HarbourEnvironment: React.FC<{ portCode: string }> = ({ portCode }) => {
  const curvedBeachGeo = useMemo(() => createCurvedCoastGeometry(220, 26, 2.2), []);
  const redTileTex = useMemo(() => createRedTileTexture(), []);

  if (portCode === 'INCUD') {
    // Cuddalore Port: Open Coromandel Bay, smooth curved red-tiled promenade, coastal breakwater & quay
    return (
      <group>
        <NavigationBuoys />
        <group position={[0, 0, -64]}>
          {/* Straight Horizontal Red & White Promenade stretching edge-to-edge */}
          <mesh position={[0, 1.1, -12]} receiveShadow>
            <boxGeometry args={[520, 2.2, 28]} />
            <meshStandardMaterial map={redTileTex} roughness={0.82} />
          </mesh>
          <CoastalPalms startX={-90} endX={90} z={-16} y={1.9} />
          {/* Coastal Green Belt */}
          <mesh position={[0, 2.3, -20]}>
            <boxGeometry args={[210, 1.0, 10]} />
            <meshStandardMaterial color="#3b5e3a" roughness={0.95} />
          </mesh>
          {/* Coastal Rock Breakwater */}
          <mesh position={[18, 1.2, 14]} rotation={[0, -0.25, 0]}>
            <boxGeometry args={[3.4, 2.4, 26]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* Coastal Cargo Quay & 2 Cranes */}
          <mesh position={[-22, 1.4, 6]} receiveShadow>
            <boxGeometry args={[34, 2.8, 10]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
          </mesh>
          <GantryCrane position={[-30, 2.8, 8]} color="#176B91" />
          <GantryCrane position={[-16, 2.8, 8]} color="#176B91" />
          <ContainerYard position={[-24, 2.8, -1]} rows={3} />
          <PortPeopleAndVehicles yQuay={2.8} yBeach={2.15} hasBeach />
          <CountryFlag country="IN" position={[-38, 2.8, 4]} scale={2.0} />
          <CountryFlag country="SG" position={[0, 2.8, 4]} scale={1.8} />
          <CountryFlag country="US" position={[16, 2.8, 4]} scale={1.8} />
          <HarbourLighthouse position={[22, 2.4, 26]} />
          <DistantSkyline zPos={-28} density={10} />
        </group>
      </group>
    );
  }

  if (portCode === 'SGSIN') {
    // Port of Singapore: Dense deep-water finger piers, 6 STS gantry cranes, dense container yards & skyline
    return (
      <group>
        <NavigationBuoys />
        <group position={[0, 0, -56]}>
          <mesh position={[0, 1.4, -8]} receiveShadow>
            <boxGeometry args={[160, 3.2, 22]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
          </mesh>
          {[-42, 0, 42].map((px, i) => (
            <group key={i} position={[px, 0, 10]}>
              <mesh position={[0, 1.3, 0]} receiveShadow>
                <boxGeometry args={[18, 2.8, 22]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.75} />
              </mesh>
              <GantryCrane position={[-5, 2.7, 6]} color="#176B91" />
              <GantryCrane position={[5, 2.7, 6]} color="#07566A" />
              <ContainerYard position={[0, 2.7, -4]} rows={4} />
            </group>
          ))}
          <HarbourLighthouse position={[-66, 2.8, 8]} />
          <CountryFlag country="SG" position={[-52, 2.8, 6]} scale={2.0} />
          <CountryFlag country="IN" position={[-14, 2.8, 6]} scale={1.8} />
          <CountryFlag country="US" position={[24, 2.8, 6]} scale={1.8} />
          <DistantSkyline zPos={-26} density={24} />
        </group>
      </group>
    );
  }

  if (portCode === 'USLAX') {
    // Port of Los Angeles: San Pedro Bay outer breakwater, island terminal, suspension bridge towers
    return (
      <group>
        <NavigationBuoys />
        <group position={[0, 0, -56]}>
          <mesh position={[0, 1.5, -8]} receiveShadow>
            <boxGeometry args={[160, 3.4, 22]} />
            <meshStandardMaterial color="#5c646d" roughness={0.9} />
          </mesh>
          {/* San Pedro Outer Rock Breakwater */}
          <mesh position={[16, 1.1, 32]}>
            <boxGeometry args={[92, 2.2, 3.4]} />
            <meshStandardMaterial color="#4b5563" roughness={0.95} />
          </mesh>
          {/* Vincent Thomas Style Bridge */}
          <mesh position={[-42, 7.5, -2]}>
            <boxGeometry args={[1.5, 15, 1.5]} />
            <meshStandardMaterial color="#64748b" metalness={0.4} />
          </mesh>
          <mesh position={[-22, 7.5, -2]}>
            <boxGeometry args={[1.5, 15, 1.5]} />
            <meshStandardMaterial color="#64748b" metalness={0.4} />
          </mesh>
          <mesh position={[-32, 8.2, -2]}>
            <boxGeometry args={[28, 0.75, 2.4]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          {[6, 22, 38].map((xPos, idx) => (
            <GantryCrane key={idx} position={[xPos, 3.2, 1]} color="#b85d43" />
          ))}
          <ContainerYard position={[22, 3.2, -8]} rows={4} />
          <HarbourLighthouse position={[-30, 3.2, 32]} />
          <CountryFlag country="US" position={[-12, 3.2, 4]} scale={2.0} />
          <CountryFlag country="IN" position={[48, 3.2, 4]} scale={1.8} />
          <CountryFlag country="SG" position={[-46, 3.2, 4]} scale={1.8} />
          <DistantSkyline zPos={-26} density={20} />
        </group>
      </group>
    );
  }

  // Default INMAA (Chennai Port): Marina sandy coastline, curved eastern breakwater, 5 STS cranes, container yard & skyline
  return (
    <group>
      <NavigationBuoys />
      <group position={[0, 0, -56]}>
        {/* Extended Midnight-Slate & Warm-Ivory Container Quay */}
        <mesh position={[0, 1.3, 2]} receiveShadow>
          <boxGeometry args={[260, 2.8, 18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 2.72, 10.7]}>
          <boxGeometry args={[260, 0.22, 0.65]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
        {/* Straight Horizontal Golden Sand & Warm Ivory Promenade */}
        <mesh position={[0, 1.2, -14]} receiveShadow>
          <boxGeometry args={[520, 2.4, 28]} />
          <meshStandardMaterial map={redTileTex} roughness={0.85} />
        </mesh>
        <CoastalPalms startX={-118} endX={-82} z={-14} y={2.1} />
        <CoastalPalms startX={82} endX={118} z={-14} y={2.1} />
        {/* Continuous Amber-Orange & Warm-Ivory Harbour Barriers running straight towards the ocean */}
        <StripedHarbourBarrier position={[-108, 0.2, 10]} length={44} />
        <StripedHarbourBarrier position={[-58, 0.2, 10]} length={38} />
        <StripedHarbourBarrier position={[58, 0.2, 10]} length={38} />
        <StripedHarbourBarrier position={[108, 0.2, 10]} length={44} />
        {/* 6 Working Animated Amber-Orange & Midnight-Slate Gantry Cranes */}
        {[-76, -50, -24, 10, 36, 68].map((xPos, idx) => (
          <GantryCrane key={idx} position={[xPos, 2.7, 7]} color={idx % 2 === 0 ? '#f59e0b' : '#1e293b'} phase={idx * 0.9} />
        ))}
        {/* Continuous Connected Container Yards & Terminal Buildings */}
        <ContainerYard position={[-84, 2.7, -2]} rows={4} />
        <ContainerYard position={[-54, 2.7, -2]} rows={4} />
        <ContainerYard position={[-24, 2.7, -2]} rows={4} />
        <ContainerYard position={[22, 2.7, -2]} rows={4} />
        <ContainerYard position={[54, 2.7, -2]} rows={4} />
        <ContainerYard position={[84, 2.7, -2]} rows={4} />
        <BerthedContainerLoading position={[8, 0.2, 8.5]} />
        <PortPeopleAndVehicles yQuay={2.7} yBeach={2.35} hasBeach />
        <mesh position={[-52, 4.2, -4]} castShadow>
          <boxGeometry args={[12, 3.2, 7]} />
          <meshStandardMaterial color="#0ea5e9" roughness={0.5} />
        </mesh>
        <mesh position={[48, 4.0, -4]} castShadow>
          <boxGeometry args={[10, 2.8, 6]} />
          <meshStandardMaterial color="#f97316" roughness={0.5} />
        </mesh>
        <HarbourLighthouse position={[54, 2.5, 33]} />
        <HarbourControlTower position={[0, 2.7, -4]} />
        <CountryFlag country="IN" position={[-12, 2.7, 2]} scale={1.9} />
        <CountryFlag country="SG" position={[0, 2.7, 2]} scale={1.9} />
        <CountryFlag country="US" position={[12, 2.7, 2]} scale={1.9} />
        <DistantSkyline zPos={-26} density={20} />
      </group>
    </group>
  );
};
