import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { VesselInfo } from '../../types/maritime';
import { oceanFragmentShader, oceanVertexShader } from './oceanShaders';
import { HarbourTugboat, RealisticVessel } from './CommercialVessels';
import { HarbourEnvironment } from './HarbourEnvironment';

export type CameraMode =
  | 'Drone Aerial View'
  | 'AI Drone Flyover'
  | 'Satellite Ocean View'
  | 'Coastal View'
  | 'Harbour Entrance'
  | 'Port Overview'
  | 'Vessel Follow'
  | 'Vessel Orbit'
  | 'Close Vessel View';

export const CAMERA_MODES: CameraMode[] = [
  'Drone Aerial View',
  'AI Drone Flyover',
  'Satellite Ocean View',
  'Coastal View',
  'Harbour Entrance',
  'Port Overview',
  'Vessel Follow',
  'Vessel Orbit',
  'Close Vessel View',
];

interface OceanSceneProps {
  vessels: VesselInfo[];
  selectedVesselId: number | null;
  onSelectVessel: (vessel: VesselInfo) => void;
  waveHeight: number;
  windSpeed: number;
  windDirectionDeg?: number;
  portCode?: string;
  cameraMode?: CameraMode;
  isDark: boolean;
}

const CameraController: React.FC<{
  cameraMode: CameraMode;
  selectedIndex: number;
  shipPositionsRef: React.MutableRefObject<THREE.Vector3[]>;
}> = ({ cameraMode, selectedIndex, shipPositionsRef }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  // Default Drone Aerial View: elevated wide 3/4 shot over port, channel, and ocean
  const desiredPos = useRef(new THREE.Vector3(-42, 34, 46));
  const desiredTarget = useRef(new THREE.Vector3(4, 0, -18));

  useEffect(() => {
    switch (cameraMode) {
      case 'Drone Aerial View':
        desiredPos.current.set(-42, 34, 46);
        desiredTarget.current.set(4, 0, -18);
        break;
      case 'Satellite Ocean View':
        desiredPos.current.set(0, 108, 28);
        desiredTarget.current.set(0, 0, -16);
        break;
      case 'Coastal View':
        desiredPos.current.set(-68, 22, -14);
        desiredTarget.current.set(10, 2, -46);
        break;
      case 'Harbour Entrance':
        desiredPos.current.set(28, 16, 12);
        desiredTarget.current.set(0, 2, -32);
        break;
      case 'Port Overview':
        desiredPos.current.set(36, 36, -6);
        desiredTarget.current.set(-4, 2, -52);
        break;
      default:
        break;
    }
  }, [cameraMode]);

  const isAutoFlyover = cameraMode === 'AI Drone Flyover' || cameraMode === 'Vessel Orbit';

  useFrame(({ clock }) => {
    const shipPos = shipPositionsRef.current[selectedIndex] || new THREE.Vector3(0, 0, 0);
    if (cameraMode === 'AI Drone Flyover') {
      const t = clock.getElapsedTime() * 0.22;
      const dronePos = new THREE.Vector3(Math.sin(t) * 56, 26 + Math.sin(t * 1.6) * 7, 34 + Math.cos(t) * 22);
      const droneTarget = new THREE.Vector3(Math.sin(t * 0.6) * 14, 1.5, -22);
      camera.position.lerp(dronePos, 0.06);
      camera.lookAt(droneTarget);
      if (controlsRef.current) {
        controlsRef.current.target.copy(droneTarget);
      }
      return;
    } else if (cameraMode === 'Close Vessel View') {
      desiredPos.current.set(shipPos.x + 12, shipPos.y + 6.5, shipPos.z + 13);
      desiredTarget.current.copy(shipPos);
    } else if (cameraMode === 'Vessel Follow') {
      desiredPos.current.set(shipPos.x - 19, shipPos.y + 10, shipPos.z + 14);
      desiredTarget.current.set(shipPos.x + 5, shipPos.y + 1, shipPos.z);
    } else if (cameraMode === 'Vessel Orbit') {
      const a = clock.getElapsedTime() * 0.35;
      const orbitPos = new THREE.Vector3(shipPos.x + Math.cos(a) * 18, shipPos.y + 8.5, shipPos.z + Math.sin(a) * 18);
      camera.position.lerp(orbitPos, 0.08);
      camera.lookAt(shipPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(shipPos);
      }
      return;
    }

    camera.position.lerp(desiredPos.current, 0.045);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, 0.06);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enabled={!isAutoFlyover}
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={10}
      maxDistance={160}
    />
  );
};

interface OceanSurfaceProps {
  waveHeight: number;
  windSpeed: number;
  windDirectionDeg: number;
  isDark: boolean;
  shipPositionsRef: React.MutableRefObject<THREE.Vector3[]>;
  shipDirsRef: React.MutableRefObject<THREE.Vector2[]>;
  shipSpeedsRef: React.MutableRefObject<number[]>;
  shipCount: number;
}

const OceanSurface: React.FC<OceanSurfaceProps> = ({
  waveHeight,
  windSpeed,
  windDirectionDeg,
  isDark,
  shipPositionsRef,
  shipDirsRef,
  shipSpeedsRef,
  shipCount,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const windRad = (windDirectionDeg * Math.PI) / 180;

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWaveHeight: { value: waveHeight },
      uWindSpeed: { value: windSpeed },
      uWindDir: { value: new THREE.Vector2(Math.cos(windRad), Math.sin(windRad)) },
      uSunDirection: { value: new THREE.Vector3(0.58, 0.36, -0.72) },
      uDeepColor: { value: new THREE.Color(isDark ? '#061a33' : '#08294d') },
      uCoastalColor: { value: new THREE.Color(isDark ? '#0369a1' : '#0284c7') },
      uShallowColor: { value: new THREE.Color('#2dd4bf') },
      uSkyColor: { value: new THREE.Color(isDark ? '#0a365c' : '#56b4d3') },
      uHorizonColor: { value: new THREE.Color(isDark ? '#14557a' : '#d6f0ee') },
      uSunColor: { value: new THREE.Color(isDark ? '#ffd4a3' : '#fff8ea') },
      uShipPos: { value: shipPositionsRef.current },
      uShipDir: { value: shipDirsRef.current },
      uShipSpeed: { value: shipSpeedsRef.current },
      uShipCount: { value: shipCount },
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    matRef.current.uniforms.uWaveHeight.value = waveHeight;
    matRef.current.uniforms.uWindSpeed.value = windSpeed;
    matRef.current.uniforms.uWindDir.value.set(Math.cos(windRad), Math.sin(windRad));
    matRef.current.uniforms.uShipCount.value = shipCount;
    matRef.current.uniforms.uDeepColor.value.set(isDark ? '#061a33' : '#08294d');
    matRef.current.uniforms.uCoastalColor.value.set(isDark ? '#0369a1' : '#0284c7');
    matRef.current.uniforms.uSkyColor.value.set(isDark ? '#0a365c' : '#56b4d3');
    matRef.current.uniforms.uHorizonColor.value.set(isDark ? '#14557a' : '#d6f0ee');
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 45]}>
      <planeGeometry args={[720, 660, 240, 240]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={oceanVertexShader}
        fragmentShader={oceanFragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
};

/* Dynamic 3D Sun & Climate Clouds responding to live wind & weather */
const ClimateSunAndClouds: React.FC<{ windSpeed: number; waveHeight: number; isDark: boolean }> = ({
  windSpeed,
  waveHeight,
  isDark,
}) => {
  const cloudsRef = useRef<THREE.Group>(null);
  const sunY = isDark ? 24 : 56;
  const sunColor = isDark ? '#fdba74' : '#fef3c7';

  useFrame(({ clock }) => {
    if (cloudsRef.current) {
      const drift = (clock.getElapsedTime() * Math.max(0.4, windSpeed * 0.05)) % 180;
      cloudsRef.current.position.x = drift - 90;
    }
  });

  const cloudTint = waveHeight > 2.0 ? '#cbd5e1' : '#faf6ed';

  return (
    <group>
      {/* Glowing 3D Sun & Atmospheric Halo */}
      <group position={[75, sunY, -165]}>
        <mesh>
          <sphereGeometry args={[7.5, 24, 24]} />
          <meshBasicMaterial color={sunColor} />
        </mesh>
        <mesh>
          <sphereGeometry args={[12.5, 24, 24]} />
          <meshBasicMaterial color={sunColor} transparent opacity={0.22} />
        </mesh>
      </group>

      {/* Drifting Climate Cloud Clusters */}
      <group ref={cloudsRef} position={[0, 42, -110]}>
        {[-65, -25, 18, 58].map((cx, idx) => (
          <group key={idx} position={[cx, (idx % 2) * 5, (idx % 3) * -14]}>
            <mesh position={[0, 0, 0]}>
              <sphereGeometry args={[5.5, 12, 10]} />
              <meshStandardMaterial color={cloudTint} transparent opacity={0.86} roughness={0.95} />
            </mesh>
            <mesh position={[4.5, -0.8, 1]}>
              <sphereGeometry args={[4.2, 12, 10]} />
              <meshStandardMaterial color={cloudTint} transparent opacity={0.84} roughness={0.95} />
            </mesh>
            <mesh position={[-4.2, -0.6, -1]}>
              <sphereGeometry args={[4.0, 12, 10]} />
              <meshStandardMaterial color={cloudTint} transparent opacity={0.84} roughness={0.95} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

export const OceanScene: React.FC<OceanSceneProps> = ({
  vessels,
  selectedVesselId,
  onSelectVessel,
  waveHeight,
  windSpeed,
  windDirectionDeg = 70,
  portCode = 'INMAA',
  cameraMode = 'Drone Aerial View',
  isDark,
}) => {
  const shipPositionsRef = useRef<THREE.Vector3[]>(Array.from({ length: 18 }, () => new THREE.Vector3()));
  const shipDirsRef = useRef<THREE.Vector2[]>(Array.from({ length: 18 }, () => new THREE.Vector2(1, 0)));
  const shipSpeedsRef = useRef<number[]>(Array.from({ length: 18 }, () => 17));

  const extraFleet: VesselInfo[] = [
    { id: 101, imo: '9911001', mmsi: '419100001', name: 'MV EAST BAY', vessel_type: 'Container Ship', flag: 'India', route_code: 'ROUTE_A', origin_port: 'Chennai', destination_port: 'Singapore', lat: 12.1, lon: 84.2, heading: 90, speed_knots: 17.5, progress_pct: 15, eta_utc: '2026-12-12T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 9200 },
    { id: 102, imo: '9911002', mmsi: '563100002', name: 'MV MALACCA CHEM', vessel_type: 'Chemical Container', flag: 'Singapore', route_code: 'ROUTE_A', origin_port: 'Singapore', destination_port: 'Chennai', lat: 10.4, lon: 88.1, heading: 270, speed_knots: 15.8, progress_pct: 32, eta_utc: '2026-12-13T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 6400 },
    { id: 103, imo: '9911003', mmsi: '368100003', name: 'MV PACIFIC GAS', vessel_type: 'Gas Carrier', flag: 'USA', route_code: 'ROUTE_B', origin_port: 'Cuddalore', destination_port: 'Los Angeles', lat: 14.2, lon: 92.5, heading: 90, speed_knots: 18.2, progress_pct: 48, eta_utc: '2026-12-20T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 8400 },
    { id: 104, imo: '9911004', mmsi: '419100004', name: 'MV OCEAN LINER', vessel_type: 'Passenger Ship', flag: 'India', route_code: 'REGIONAL', origin_port: 'Chennai', destination_port: 'Singapore', lat: 9.8, lon: 85.4, heading: 270, speed_knots: 20.5, progress_pct: 64, eta_utc: '2026-12-11T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 3200 },
    { id: 105, imo: '9911005', mmsi: '563100005', name: 'MV STRAIT BULK', vessel_type: 'Bulk & Container', flag: 'Singapore', route_code: 'ROUTE_A', origin_port: 'Chennai', destination_port: 'Singapore', lat: 7.2, lon: 94.0, heading: 90, speed_knots: 14.6, progress_pct: 77, eta_utc: '2026-12-14T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 5100 },
    { id: 106, imo: '9911006', mmsi: '368100006', name: 'MV LIBERTY TEU', vessel_type: 'Container Ship', flag: 'USA', route_code: 'ROUTE_B', origin_port: 'Los Angeles', destination_port: 'Cuddalore', lat: 11.6, lon: 90.2, heading: 270, speed_knots: 19.0, progress_pct: 88, eta_utc: '2026-12-22T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 11200 },
    { id: 107, imo: '9911007', mmsi: '419100007', name: 'MV BENGAL CHEM', vessel_type: 'Chemical Container', flag: 'India', route_code: 'ROUTE_A', origin_port: 'Chennai', destination_port: 'Singapore', lat: 11.1, lon: 83.2, heading: 90, speed_knots: 16.4, progress_pct: 22, eta_utc: '2026-12-12T18:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 6100 },
    { id: 108, imo: '9911008', mmsi: '563100008', name: 'MV ANDAMAN LNG', vessel_type: 'Gas Carrier', flag: 'Singapore', route_code: 'ROUTE_A', origin_port: 'Singapore', destination_port: 'Chennai', lat: 8.9, lon: 89.4, heading: 270, speed_knots: 17.8, progress_pct: 55, eta_utc: '2026-12-13T18:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 7900 },
    { id: 109, imo: '9911009', mmsi: '368100009', name: 'MV SUNRISE CRUISE', vessel_type: 'Passenger Ship', flag: 'USA', route_code: 'REGIONAL', origin_port: 'Chennai', destination_port: 'Cuddalore', lat: 12.6, lon: 80.5, heading: 90, speed_knots: 21.0, progress_pct: 41, eta_utc: '2026-12-10T18:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 3500 },
    { id: 110, imo: '9911010', mmsi: '419100010', name: 'MV MARINA STAR', vessel_type: 'Container Ship', flag: 'India', route_code: 'ROUTE_A', origin_port: 'Chennai', destination_port: 'Singapore', lat: 12.9, lon: 81.1, heading: 270, speed_knots: 18.4, progress_pct: 69, eta_utc: '2026-12-15T10:00:00Z', status: 'Underway', is_ais_verified: false, source_label: 'SIMULATED DIGITAL TWIN', teu_capacity: 9800 },
  ];

  const visibleVessels = [...vessels.slice(0, 8), ...extraFleet].slice(0, 18);
  const selectedIdx = Math.max(
    0,
    visibleVessels.findIndex((v) => v.id === selectedVesselId)
  );

  return (
    <div style={{ width: '100%', height: '100%', minHeight: '420px', position: 'relative', borderRadius: '12px', overflow: 'hidden' }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [-42, 34, 46], fov: 44, near: 0.8, far: 600 }}
        shadows
      >
        <ambientLight intensity={isDark ? 0.55 : 0.9} />
        <hemisphereLight args={[isDark ? '#3a6280' : '#b9ddf4', '#082B43', 0.45]} />
        <directionalLight position={[65, 42, -75]} intensity={isDark ? 1.5 : 2.25} color="#fff8ea" castShadow />

        <Sky
          distance={550}
          sunPosition={isDark ? [60, 8, -80] : [60, 32, -80]}
          inclination={isDark ? 0.49 : 0.55}
          turbidity={isDark ? 5.5 : 1.8}
          rayleigh={isDark ? 1.4 : 0.8}
        />

        <ClimateSunAndClouds windSpeed={windSpeed} waveHeight={waveHeight} isDark={isDark} />

        <OceanSurface
          waveHeight={waveHeight}
          windSpeed={windSpeed}
          windDirectionDeg={windDirectionDeg}
          isDark={isDark}
          shipPositionsRef={shipPositionsRef}
          shipDirsRef={shipDirsRef}
          shipSpeedsRef={shipSpeedsRef}
          shipCount={visibleVessels.length}
        />

        <HarbourEnvironment portCode={portCode} />

        {visibleVessels.map((v, idx) => (
          <RealisticVessel
            key={v.id}
            vessel={v}
            index={idx}
            waveHeight={waveHeight}
            windSpeed={windSpeed}
            isSelected={selectedVesselId === v.id}
            onSelect={onSelectVessel}
            shipPositionsRef={shipPositionsRef}
            shipDirsRef={shipDirsRef}
            shipSpeedsRef={shipSpeedsRef}
          />
        ))}

        {/* Harbour Service Tugboat */}
        <HarbourTugboat waveHeight={waveHeight} windSpeed={windSpeed} baseX={-6} baseZ={-34} />

        <CameraController
          cameraMode={cameraMode}
          selectedIndex={selectedIdx}
          shipPositionsRef={shipPositionsRef}
        />
      </Canvas>
    </div>
  );
};
