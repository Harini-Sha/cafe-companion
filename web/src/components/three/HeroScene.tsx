/**
 * Hero: coffee beans drop from above into a cup.
 *  - Beans that land in the cup splash: a ripple spreads and droplets jump.
 *  - Beans that miss bounce on the saucer or table, settle, then fade away.
 *  - Tap / click the scene to pour a handful.
 * Lightweight hand-rolled physics (no physics engine), ~20 small meshes.
 */
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CUP_Y, FLOOR_Y, GRAVITY, INNER_R, RIM_Y, SAUCER_R, SURFACE_Y, newBean, pour, spawn, step, type Bean } from './beanPhysics';

const CREAM = '#FFF8EE';
const BEAN_COUNT = 12;

export function Cup() {
  const profile = useMemo(() => {
    const pts = [[0, 0], [0.6, 0], [0.68, 0.04], [0.8, 0.35], [0.9, 0.78], [0.96, 1.02], [0.99, 1.06], [0.95, 1.08], [0.9, 1.0], [0.82, 0.7], [0.72, 0.36], [0.56, 0.13], [0, 0.13]];
    return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72);
  }, []);
  return (
    <group position={[0, CUP_Y, 0]}>
      <mesh position={[0, -0.04, 0]} receiveShadow castShadow><cylinderGeometry args={[SAUCER_R + 0.05, 1.2, 0.09, 72]} /><meshStandardMaterial color={CREAM} roughness={0.35} /></mesh>
      <mesh position={[0, 0.005, 0]} receiveShadow><cylinderGeometry args={[0.8, 0.8, 0.01, 64]} /><meshStandardMaterial color="#EADCC8" roughness={0.6} /></mesh>
      <mesh geometry={profile} castShadow receiveShadow><meshStandardMaterial color={CREAM} roughness={0.28} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0.98, 0.58, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><torusGeometry args={[0.27, 0.075, 20, 48, Math.PI]} /><meshStandardMaterial color={CREAM} roughness={0.28} /></mesh>
    </group>
  );
}

/** Coffee surface with crema, ripples and splash droplets. */
function Coffee({ api }: { api: React.MutableRefObject<{ splash: (x: number, z: number, power: number) => void } | null> }) {
  const surface = useRef<THREE.Group>(null);
  const ripples = useRef<THREE.Mesh[]>([]);
  const drops = useRef<THREE.Mesh[]>([]);
  const ripState = useRef(Array.from({ length: 5 }, () => ({ t: 99, x: 0, z: 0 })));
  const dropState = useRef(Array.from({ length: 18 }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3() })));
  const wobble = useRef(0);

  api.current = {
    splash(x, z, power) {
      const r = ripState.current.reduce((a, b) => (b.t > a.t ? b : a));
      r.t = 0; r.x = x; r.z = z;
      wobble.current = Math.min(1, wobble.current + 0.5 * power);
      let n = 0;
      for (const d of dropState.current) {
        if (d.alive || n >= 5) continue;
        const a = Math.random() * Math.PI * 2;
        d.alive = true; d.p.set(x, SURFACE_Y + 0.02, z);
        d.v.set(Math.cos(a) * (0.35 + Math.random() * 0.4), (1.3 + Math.random() * 0.9) * power, Math.sin(a) * (0.35 + Math.random() * 0.4));
        n++;
      }
    },
  };

  useFrame((state, dt) => {
    dt = Math.min(dt, 1 / 30);
    wobble.current = Math.max(0, wobble.current - dt * 0.9);
    if (surface.current) surface.current.position.y = SURFACE_Y + Math.sin(state.clock.elapsedTime * 14) * 0.008 * wobble.current;
    ripState.current.forEach((r, i) => {
      const m = ripples.current[i]; if (!m) return;
      r.t += dt;
      const k = Math.min(1, r.t / 1.1);
      m.visible = k < 1;
      m.position.set(r.x, SURFACE_Y + 0.004, r.z);
      const s = 0.05 + k * 0.65;
      m.scale.set(s, s, s);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.55;
    });
    dropState.current.forEach((d, i) => {
      const m = drops.current[i]; if (!m) return;
      if (d.alive) {
        d.v.y += GRAVITY * 1.4 * dt;
        d.p.addScaledVector(d.v, dt);
        if (d.p.y < SURFACE_Y && d.v.y < 0) d.alive = false;
        // Keep droplets inside the cup's rim.
        const r = Math.hypot(d.p.x, d.p.z);
        if (r > INNER_R - 0.05) { d.p.x *= (INNER_R - 0.05) / r; d.p.z *= (INNER_R - 0.05) / r; }
      }
      m.visible = d.alive;
      m.position.copy(d.p);
    });
  });

  return (
    <>
      <group ref={surface} position={[0, SURFACE_Y, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.865, 64]} /><meshStandardMaterial color="#5E3A28" roughness={0.18} metalness={0.05} /></mesh>
        <mesh position={[0.05, 0.002, 0.04]} rotation={[-Math.PI / 2, 0, 0.4]} scale={[1, 1.25, 1]}><circleGeometry args={[0.32, 48]} /><meshStandardMaterial color="#E2C29C" roughness={0.4} /></mesh>
        <mesh position={[0.05, 0.004, 0.04]} rotation={[-Math.PI / 2, 0, 0.4]} scale={[1, 1.25, 1]}><ringGeometry args={[0.15, 0.19, 48]} /><meshStandardMaterial color="#8A5A3C" roughness={0.4} /></mesh>
      </group>
      {ripState.current.map((_, i) => (
        <mesh key={i} ref={(m) => { if (m) ripples.current[i] = m; }} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.92, 1, 48]} />
          <meshBasicMaterial color="#F4E3CC" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {dropState.current.map((_, i) => (
        <mesh key={i} ref={(m) => { if (m) drops.current[i] = m; }} visible={false}>
          <sphereGeometry args={[0.028, 10, 8]} />
          <meshStandardMaterial color="#6B4430" roughness={0.2} />
        </mesh>
      ))}
    </>
  );
}

export function Steam() {
  const puffs = useRef<THREE.Mesh[]>([]);
  const seeds = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ off: i / 7, x: (Math.random() - 0.5) * 0.5, z: (Math.random() - 0.5) * 0.3 })), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    seeds.forEach((s, i) => {
      const m = puffs.current[i]; if (!m) return;
      const k = (t * 0.22 + s.off) % 1;
      m.position.set(s.x + Math.sin(t * 1.3 + i) * 0.12 * k, RIM_Y + 0.1 + k * 1.5, s.z);
      const sc = 0.18 + k * 0.45;
      m.scale.set(sc, sc, sc);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.16;
    });
  });
  return (
    <>
      {seeds.map((_, i) => (
        <mesh key={i} ref={(m) => { if (m) puffs.current[i] = m; }}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export function Beans({ pourRef }: { pourRef: React.MutableRefObject<(() => void) | null> }) {
  const groups = useRef<THREE.Group[]>([]);
  const splash = useRef<{ splash: (x: number, z: number, power: number) => void } | null>(null);
  const beans = useMemo<Bean[]>(() => Array.from({ length: BEAN_COUNT }, (_, i) => {
    const b = newBean();
    spawn(b, 0.2 + i * 0.55);
    return b;
  }), []);

  pourRef.current = () => { pour(beans); };

  useFrame((_, dt) => {
    dt = Math.min(dt, 1 / 30);
    beans.forEach((b, i) => {
      const g = groups.current[i];
      if (!g) return;
      step(b, dt, (x, z, power) => splash.current?.splash(x, z, power));
      g.visible = b.state !== 'waiting';
      g.position.set(b.p.x, b.p.y, b.p.z);
      g.rotation.set(b.r.x, b.r.y, b.r.z);
      g.scale.setScalar(b.scale * b.size);
    });
  });

  return (
    <>
      <Coffee api={splash} />
      {beans.map((_, i) => (
        <group key={i} ref={(g) => { if (g) groups.current[i] = g; }} visible={false}>
          <mesh castShadow scale={[0.11, 0.08, 0.15]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color="#4A2C1F" roughness={0.38} /></mesh>
          <mesh scale={[0.014, 0.083, 0.13]}><sphereGeometry args={[1, 10, 10]} /><meshStandardMaterial color="#1E110B" roughness={0.8} /></mesh>
        </group>
      ))}
    </>
  );
}

function Rig({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, state.pointer.x * 0.3, 3, dt);
    ref.current.rotation.x = THREE.MathUtils.damp(ref.current.rotation.x, -state.pointer.y * 0.08 + 0.08, 3, dt);
  });
  return <group ref={ref}>{children}</group>;
}

export default function HeroScene() {
  const pour = useRef<(() => void) | null>(null);
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 1.6, 5.4], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      onPointerDown={() => pour.current?.()} style={{ cursor: 'pointer', touchAction: 'pan-y' }}>
      <ambientLight intensity={0.85} color="#FFF2E2" />
      <hemisphereLight args={['#FFF6EA', '#B98255', 0.45]} />
      <directionalLight position={[3, 5, 3]} intensity={1.6} color="#FFE9D2" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-3, 1, 2]} intensity={0.6} color="#D8B99A" />
      <Rig>
        <Float speed={0.8} rotationIntensity={0.05} floatIntensity={0.08}>
          <Cup />
          <Beans pourRef={pour} />
          <Steam />
        </Float>
      </Rig>
      <ContactShadows position={[0, FLOOR_Y, 0]} opacity={0.35} scale={7} blur={2.6} far={2} color="#3B241B" />
    </Canvas>
  );
}
