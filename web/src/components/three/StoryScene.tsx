/**
 * Scroll-driven 3D story for the home hero.
 *   Scene 0 "Brew"  — a giant roasted bean slowly turns while a stream of
 *                      fresh grounds pours from beneath it.
 *   Scene 1 "Pour"  — the cup: beans drop in and splash (tap to pour).
 *   Scene 2 "Stay"  — the cup at rest with a halo of orbiting beans.
 * Soft cream spheres float throughout for depth. `progress` (0→1) comes from
 * page scroll; scenes blend with eased weights — no React re-renders per frame.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float } from '@react-three/drei';
import type { MotionValue } from 'framer-motion';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Beans, Cup, Steam } from './HeroScene';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const sceneWeights = (p: number) => {
  const a = smooth(0.18, 0.4, p);
  const b = smooth(0.6, 0.82, p);
  return [1 - a, a * (1 - b), b] as const;
};

// ── Scene 0: the giant bean and its stream of grounds ──────────────────────
const GROUNDS = 320;
function GrindingBean({ weight }: { weight: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const bean = useRef<THREE.Group>(null);
  const inst = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const parts = useMemo(() => Array.from({ length: GROUNDS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 0, life: Math.random() * 2.2 })), []);

  const reset = (o: (typeof parts)[number]) => {
    const a = Math.random() * Math.PI * 2, rad = Math.random() * 0.16;
    o.p.set(Math.cos(a) * rad, -0.02 + Math.random() * 0.08, Math.sin(a) * rad * 0.6);
    o.v.set((Math.random() - 0.5) * 0.25, -0.2 - Math.random() * 0.5, (Math.random() - 0.5) * 0.2);
    o.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    o.s = 0.012 + Math.random() * 0.03 * (Math.random() < 0.1 ? 2.2 : 1);
    o.life = 0;
  };

  useFrame((state, dt) => {
    dt = Math.min(dt, 1 / 30);
    const w = weight.current;
    if (!group.current || !inst.current || !bean.current) return;
    group.current.visible = w > 0.01;
    group.current.scale.setScalar(0.6 + 0.4 * w);
    group.current.position.y = (1 - w) * 1.6;
    const t = state.clock.elapsedTime;
    bean.current.rotation.set(0.35 + Math.sin(t * 0.5) * 0.08, t * 0.35, -0.5 + Math.sin(t * 0.3) * 0.05);
    parts.forEach((o, i) => {
      o.life += dt;
      if (o.p.y < -2.6 || o.life > 3) reset(o);
      o.v.y -= 2.2 * dt;
      o.v.x += Math.sin(t * 2 + i) * 0.02 * dt;
      o.p.addScaledVector(o.v, dt);
      dummy.position.copy(o.p);
      dummy.rotation.set(o.r.x + t, o.r.y, o.r.z + t * 0.5);
      // Grounds stream emerges narrow and fans out as it falls.
      dummy.scale.setScalar(o.s * w * Math.min(1, o.life * 6));
      dummy.updateMatrix();
      inst.current!.setMatrixAt(i, dummy.matrix);
    });
    inst.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <Float speed={1.2} rotationIntensity={0.1} floatIntensity={0.25}>
        <group ref={bean} position={[0, 0.35, 0]}>
          <mesh castShadow scale={[0.62, 0.46, 0.86]}><sphereGeometry args={[1, 64, 48]} /><meshPhysicalMaterial color="#4A2C1F" roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.4} /></mesh>
          <mesh position={[0, 0.02, 0]} scale={[0.06, 0.47, 0.8]}><sphereGeometry args={[1, 24, 24]} /><meshStandardMaterial color="#1A0E09" roughness={0.9} /></mesh>
        </group>
      </Float>
      <instancedMesh ref={inst} args={[undefined, undefined, GROUNDS]} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3B241B" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

// ── Scenes 1 & 2: the cup, falling beans, and the orbiting halo ─────────────
function CupStage({ w1, w2, pourRef }: { w1: React.MutableRefObject<number>; w2: React.MutableRefObject<number>; pourRef: React.MutableRefObject<(() => void) | null> }) {
  const stage = useRef<THREE.Group>(null);
  const falling = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Group>(null);
  const haloBeans = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, y: Math.sin(i * 1.7) * 0.25, tilt: i * 0.7 })), []);
  useFrame((state) => {
    const a = w1.current, b = w2.current, vis = Math.max(a, b);
    if (!stage.current || !falling.current || !halo.current) return;
    stage.current.visible = vis > 0.01;
    stage.current.scale.setScalar((0.5 + 0.5 * vis) * 0.82);
    stage.current.position.y = 0.15 - (1 - vis) * 1.8;
    stage.current.rotation.y = b * 0.6;
    falling.current.visible = vis > 0.05; // keeps the coffee (and gentle bean drops) in both cup scenes
    halo.current.visible = b > 0.05;
    halo.current.scale.setScalar(b);
    halo.current.rotation.y = state.clock.elapsedTime * 0.35;
  });
  return (
    <group ref={stage}>
      <Cup />
      <group ref={falling}><Beans pourRef={pourRef} /></group>
      <Steam />
      <group ref={halo} position={[0, 0.25, 0]}>
        {haloBeans.map((h, i) => (
          <group key={i} position={[Math.cos(h.a) * 1.75, h.y, Math.sin(h.a) * 1.75]} rotation={[h.tilt, h.a, 0.4]}>
            <Float speed={2} floatIntensity={0.6} rotationIntensity={1.2}>
              <mesh castShadow scale={[0.11, 0.08, 0.15]}><sphereGeometry args={[1, 24, 18]} /><meshStandardMaterial color="#4A2C1F" roughness={0.38} /></mesh>
              <mesh scale={[0.014, 0.083, 0.13]}><sphereGeometry args={[1, 10, 10]} /><meshStandardMaterial color="#1E110B" /></mesh>
            </Float>
          </group>
        ))}
      </group>
    </group>
  );
}

function CreamSpheres() {
  const spheres = useMemo(() => [
    { p: [-2.6, 1.3, -1.5], r: 0.34 }, { p: [2.4, 1.7, -1.2], r: 0.26 }, { p: [2.9, -0.6, 0.4], r: 0.42 },
    { p: [-2.2, -1.1, 0.8], r: 0.22 }, { p: [1.5, 2.4, -2.5], r: 0.18 }, { p: [-3.4, 0.2, -2.6], r: 0.3 },
  ] as { p: [number, number, number]; r: number }[], []);
  return (
    <>
      {spheres.map((s, i) => (
        <Float key={i} speed={0.8 + i * 0.15} floatIntensity={0.9} rotationIntensity={0}>
          <mesh position={s.p}><sphereGeometry args={[s.r, 48, 32]} /><meshStandardMaterial color="#EBD8C2" roughness={0.55} /></mesh>
        </Float>
      ))}
    </>
  );
}

function Director({ progress, pourRef }: { progress: MotionValue<number>; pourRef: React.MutableRefObject<(() => void) | null> }) {
  const w0 = useRef(1), w1 = useRef(0), w2 = useRef(0);
  const root = useRef<THREE.Group>(null);
  const width = useThree((s) => s.size.width);
  const mobile = width < 768;
  useFrame((state, dt) => {
    const [a, b, c] = sceneWeights(progress.get());
    const k = 1 - Math.exp(-dt * 6); // ease toward target for buttery transitions
    w0.current += (a - w0.current) * k; w1.current += (b - w1.current) * k; w2.current += (c - w2.current) * k;
    if (!root.current) return;
    // Parallax toward the pointer, and keep the object right of the headline on desktop.
    root.current.rotation.y = THREE.MathUtils.damp(root.current.rotation.y, state.pointer.x * 0.25, 3, dt);
    root.current.rotation.x = THREE.MathUtils.damp(root.current.rotation.x, -state.pointer.y * 0.06 + 0.06, 3, dt);
    root.current.position.x = mobile ? 0 : 1.1;
    root.current.position.y = mobile ? 0.55 : 0;
    root.current.scale.setScalar(mobile ? 0.72 : 1);
  });
  return (
    <>
      <group ref={root}>
        <GrindingBean weight={w0} />
        <CupStage w1={w1} w2={w2} pourRef={pourRef} />
      </group>
      <CreamSpheres />
    </>
  );
}

export default function StoryScene({ progress }: { progress: MotionValue<number> }) {
  const pour = useRef<(() => void) | null>(null);
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 1.2, 6.2], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onPointerDown={() => { const [, b] = sceneWeights(progress.get()); if (b > 0.5) pour.current?.(); }} style={{ touchAction: 'pan-y' }}>
      <ambientLight intensity={0.8} color="#FFF2E2" />
      <hemisphereLight args={['#FFF6EA', '#B98255', 0.5]} />
      <spotLight position={[0, 6, 2]} angle={0.5} penumbra={0.8} intensity={60} color="#FFE2BF" castShadow />
      <directionalLight position={[3, 4, 3]} intensity={1.2} color="#FFE9D2" />
      <pointLight position={[-3, 1, 2]} intensity={0.7} color="#D8B99A" />
      <Director progress={progress} pourRef={pour} />
      <ContactShadows position={[0, -1.3, 0]} opacity={0.14} scale={8} blur={3.5} far={2.2} color="#3B241B" />
    </Canvas>
  );
}
