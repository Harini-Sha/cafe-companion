/**
 * Hero: a continuous, realistic coffee-making scene.
 *  - Roasted beans arc in from the upper-right, tumble, bounce and settle around the cup.
 *  - A portafilter spout pours a striped espresso stream; the ceramic cup fills,
 *    crema swirls and steam rises.
 *  - Between pours the full cup is lifted away and a fresh one set down — no jump cuts.
 * Beans are one InstancedMesh; stream, crema and steam are small custom shaders.
 * `still` renders a single composed frame (mobile / reduced motion).
 */
import { Canvas, useFrame } from '@react-three/fiber';
import { Billboard, ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  BEAN_REST_H, CUP_BASE, SPOUT_Y, innerRadiusAt, newBean, spawnBean, stepBean, surfaceY, timeline, type Bean,
} from './brewPhysics';

const CUP_REST_Y = 0.05; // cup foot sits in the saucer well
const toWorldSurface = (cupY: number, level: number) => cupY + (surfaceY(level) - CUP_BASE);

// ── Procedural textures & geometry ─────────────────────────────────────────

/** Subtle glaze imperfections: speckles + soft roughness variation. */
function useCeramicMaps() {
  return useMemo(() => {
    const make = (draw: (ctx: CanvasRenderingContext2D, s: number) => void) => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d')!; draw(ctx, 256);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    };
    const rough = make((ctx, s) => {
      ctx.fillStyle = 'rgb(70,70,70)'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) { const v = 55 + Math.random() * 45; ctx.fillStyle = `rgba(${v},${v},${v},0.25)`; ctx.beginPath(); ctx.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 9, 0, 7); ctx.fill(); }
    });
    const color = make((ctx, s) => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(120,90,60,${0.05 + Math.random() * 0.12})`; ctx.beginPath(); ctx.arc(Math.random() * s, Math.random() * s, 0.4 + Math.random() * 0.9, 0, 7); ctx.fill(); }
    });
    color.colorSpace = THREE.SRGBColorSpace;
    return { rough, color };
  }, []);
}

/** A real coffee-bean shape: domed back, flat face with an S-curved centre crease. */
function useBeanGeometry() {
  return useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 32);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      // Sphere poles are on Y; we orient the bean's length along X, face on -Y.
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const bumps = 1 + 0.025 * Math.sin(x * 6 + z * 4) + 0.015 * Math.sin(z * 9 - x * 3);
      let X = x * 0.12 * bumps, Z = z * 0.085 * bumps;
      let Y = y > 0 ? y * 0.055 * bumps : y * 0.024;
      // Centre crease on the flat face, gently S-shaped, fading toward the tips.
      const face = THREE.MathUtils.smoothstep(-y, 0.15, 0.7);
      const centre = 0.013 * Math.sin(x * 3.2);
      const d = (Z - centre) / 0.0075;
      const crease = Math.exp(-d * d) * Math.pow(Math.max(0, 1 - x * x), 0.7) * face;
      Y += crease * 0.026;
      // The face edges roll over slightly — reads as a bean, not a pill.
      X *= 1 - 0.04 * face; Z *= 1 - 0.05 * face;
      pos.setXYZ(i, X, Y, Z);
      const shade = 1 - crease * 0.65 + face * 0.04;
      colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = shade;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
}

const BEAN_SHADES = ['#4A2C1F', '#3E2418', '#55331F', '#5E3A24', '#422719'].map((c) => new THREE.Color(c));

function useBeanMaterial() {
  return useMemo(() => new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color('#8A5A3C'), sheenRoughness: 0.6,
  }), []);
}

// ── Cup, saucer, spout ─────────────────────────────────────────────────────

function useCupGeometry() {
  return useMemo(() => {
    const outer: [number, number][] = [
      [0, 0], [0.42, 0], [0.46, 0.015], [0.48, 0.05], [0.53, 0.1], [0.66, 0.22], [0.8, 0.42], [0.9, 0.68], [0.96, 0.95], [0.99, 1.1], [1.0, 1.16], [0.99, 1.19], [0.96, 1.195], [0.935, 1.17],
    ];
    const inner: [number, number][] = [1, 0.85, 0.6, 0.35, 0.15, 0].map((f) => [innerRadiusAt(f), 0.14 + f * 1.0] as [number, number]);
    const pts = [...outer, ...inner, [0, 0.14] as [number, number]].map(([r, y]) => new THREE.Vector2(r, y));
    const cup = new THREE.LatheGeometry(pts, 96);
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.9, 0.98, 0), new THREE.Vector3(1.22, 1.03, 0), new THREE.Vector3(1.42, 0.86, 0), new THREE.Vector3(1.38, 0.58, 0), new THREE.Vector3(1.12, 0.42, 0), new THREE.Vector3(0.84, 0.4, 0),
    ]);
    const handle = new THREE.TubeGeometry(handleCurve, 64, 0.068, 18);
    handle.scale(1, 1, 0.78);
    const saucer = new THREE.LatheGeometry([
      [0, 0], [0.55, 0], [0.58, 0.012], [0.6, 0.03], [0.9, 0.04], [1.25, 0.06], [1.36, 0.08], [1.38, 0.09], [1.36, 0.1], [1.25, 0.085], [0.9, 0.06], [0.62, 0.05], [0.55, 0.055], [0, 0.055],
    ].map(([r, y]) => new THREE.Vector2(r, y)), 96);
    return { cup, handle, saucer };
  }, []);
}

const ESPRESSO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

/** Crema: caramel foam with tiger-flecks, swirling around the pour, darker at the wall. */
function useEspressoMaterial() {
  return useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSwirl: { value: 0 }, uCrema: { value: 0 }, uPour: { value: 0 }, uImpact: { value: new THREE.Vector2(0.02, 0.0) },
      uDark: { value: new THREE.Color('#2A140B') }, uMid: { value: new THREE.Color('#6B3A1E') }, uCaramel: { value: new THREE.Color('#B98255') }, uLight: { value: new THREE.Color('#D8A878') },
    },
    vertexShader: ESPRESSO_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSwirl, uCrema, uPour; uniform vec2 uImpact;
      uniform vec3 uDark, uMid, uCaramel, uLight;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x) + uSwirl * (1.2 - r) * 2.2;
        vec2 q = vec2(cos(a), sin(a)) * r;
        float n = fbm(q * 3.2 + vec2(uTime * 0.03, 0.0));
        float flecks = smoothstep(0.62, 0.78, fbm(q * 9.0 + 7.0));
        vec3 crema = mix(uCaramel, uLight, smoothstep(0.35, 0.75, n) * (1.0 - r * 0.6));
        crema = mix(crema, uMid, flecks * 0.55);
        // Before crema forms, the surface is dark espresso.
        vec3 col = mix(mix(uDark, uMid, n * 0.5), crema, uCrema * smoothstep(1.02, 0.55, r * (1.2 - uCrema * 0.25)));
        // Where the stream hits: darker, rippling.
        float d = length(p - uImpact);
        float ripple = sin(d * 30.0 - uTime * 11.0 + fbm(p * 6.0) * 3.0) * exp(-d * 6.5) * uPour;
        col = mix(col, uMid, smoothstep(0.32, 0.0, d) * uPour * 0.55);
        col += ripple * 0.025;
        // Meniscus: thin darker ring against the ceramic, plus a soft studio highlight.
        col = mix(col, uDark, smoothstep(0.86, 1.0, r) * 0.6);
        float hl = exp(-pow(length(p - vec2(-0.32, 0.38)) / 0.22, 2.0));
        col += vec3(1.0, 0.92, 0.82) * hl * 0.13;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), []);
}

/** Espresso stream: tiger-striped, slightly wobbling, narrowing as it falls. */
function useStreamMaterial() {
  return useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDark: { value: new THREE.Color('#3A1C0E') }, uCaramel: { value: new THREE.Color('#A8683A') }, uHi: { value: new THREE.Color('#E8B784') } },
    vertexShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec3 p = position;
        float along = -p.y; // 0 at spout → 1 at cup
        float taper = mix(1.0, 0.62, sqrt(along));
        p.xz *= taper;
        p.x += sin(along * 18.0 - uTime * 9.0) * 0.012 * along;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uDark, uCaramel, uHi; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main() {
        float stripes = fbm(vec2(vUv.x * 6.0, vUv.y * 22.0 + uTime * 10.0));
        vec3 col = mix(uDark, uCaramel, smoothstep(0.35, 0.75, stripes));
        float rim = pow(1.0 - abs(dot(vN, vV)), 2.0);
        float spec = pow(max(dot(vN, normalize(vec3(-0.5, 0.4, 1.0))), 0.0), 18.0);
        col = mix(col, uDark, rim * 0.5) + uHi * spec * 0.35;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), []);
}

function useSteamMaterial(seed: number) {
  return useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uSeed: { value: seed } },
    vertexShader: ESPRESSO_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uStrength, uSeed; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 uv = vUv;
        float t = uTime * 0.32 + uSeed;
        uv.x += sin(uv.y * 4.0 + t * 2.0) * 0.08 * uv.y;
        float n = fbm(vec2(uv.x * 2.4 + uSeed, uv.y * 2.2 - t));
        float wisps = smoothstep(0.45, 0.85, n);
        float fade = smoothstep(0.0, 0.18, uv.y) * smoothstep(1.0, 0.45, uv.y);
        float side = pow(1.0 - abs(uv.x - 0.5) * 2.0, 1.6);
        float a = wisps * fade * side * uStrength * 0.5;
        // Warm grey-white so it reads against the cream page, like steam in studio light.
        vec3 col = mix(vec3(0.80, 0.74, 0.67), vec3(1.0, 0.98, 0.95), smoothstep(0.55, 0.9, n));
        gl_FragColor = vec4(col, a);
      }
    `,
  }), [seed]);
}

function CupUnit({ groupRef, liquidRef, espresso }: { groupRef: React.RefObject<THREE.Group>; liquidRef: React.RefObject<THREE.Mesh>; espresso: THREE.ShaderMaterial }) {
  const { cup, handle } = useCupGeometry();
  const maps = useCeramicMaps();
  const ceramic = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#F8F2E9', map: maps.color, roughnessMap: maps.rough, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, sheen: 0.2, sheenColor: new THREE.Color('#FFF4E2'), side: THREE.DoubleSide,
  }), [maps]);
  return (
    <group ref={groupRef}>
      <group rotation={[0, -0.55, 0]}>
        <mesh geometry={cup} material={ceramic} castShadow receiveShadow />
        <mesh geometry={handle} material={ceramic} castShadow />
      </group>
      <mesh ref={liquidRef} rotation={[-Math.PI / 2, 0, 0]} material={espresso} visible={false}>
        <circleGeometry args={[1, 72]} />
      </mesh>
    </group>
  );
}

function Saucer() {
  const { saucer } = useCupGeometry();
  const maps = useCeramicMaps();
  return (
    <mesh geometry={saucer} receiveShadow castShadow>
      <meshPhysicalMaterial color="#F8F2E9" map={maps.color} roughnessMap={maps.rough} roughness={0.34} clearcoat={0.8} clearcoatRoughness={0.2} />
    </mesh>
  );
}

/** Chrome portafilter, cropped by the top of the frame, with a dual spout. */
function Portafilter() {
  return (
    <group position={[0, SPOUT_Y, 0]}>
      <mesh position={[0, 0.78, 0]}><cylinderGeometry args={[0.5, 0.46, 0.5, 64]} /><meshStandardMaterial color="#D8D3CB" metalness={0.65} roughness={0.32} envMapIntensity={1.4} /></mesh>
      <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.24, 0.3, 0.3, 32]} /><meshStandardMaterial color="#D6D1C9" metalness={0.7} roughness={0.28} envMapIntensity={1.4} /></mesh>
      <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.12, 0.2, 0.1, 32]} /><meshStandardMaterial color="#CEC9C1" metalness={0.75} roughness={0.26} envMapIntensity={1.4} /></mesh>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.1, 0]} rotation={[0, 0, x > 0 ? -0.18 : 0.18]}><cylinderGeometry args={[0.035, 0.05, 0.22, 20]} /><meshStandardMaterial color="#CFCBC4" metalness={1} roughness={0.22} /></mesh>
      ))}
    </group>
  );
}

// ── Scene director ─────────────────────────────────────────────────────────

const STATIC_BEANS: { p: [number, number]; yaw: number; up: boolean; s: number; shade: number }[] = [
  { p: [1.72, 0.55], yaw: 0.4, up: true, s: 1, shade: 0 }, { p: [1.98, 0.2], yaw: 2.1, up: false, s: 0.95, shade: 2 }, { p: [1.55, 1.15], yaw: 1.2, up: true, s: 1.05, shade: 1 },
  { p: [-1.62, 0.8], yaw: 2.8, up: true, s: 0.92, shade: 3 }, { p: [2.35, 0.9], yaw: 0.9, up: true, s: 0.98, shade: 4 }, { p: [-1.9, 0.25], yaw: 1.7, up: false, s: 1, shade: 0 },
  { p: [1.25, 1.62], yaw: 0.2, up: false, s: 0.96, shade: 2 },
];
const FALLING = 26;

function Director({ still }: { still: boolean }) {
  const cupA = useRef<THREE.Group>(null), cupB = useRef<THREE.Group>(null);
  const liqA = useRef<THREE.Mesh>(null), liqB = useRef<THREE.Mesh>(null);
  const stream = useRef<THREE.Mesh>(null);
  const beansMesh = useRef<THREE.InstancedMesh>(null);
  const staticMesh = useRef<THREE.InstancedMesh>(null);
  const steamGroup = useRef<THREE.Group>(null);
  const espA = useEspressoMaterial(), espB = useEspressoMaterial();
  const streamMat = useStreamMaterial();
  const steamMats = [useSteamMaterial(0.0), useSteamMaterial(3.7), useSteamMaterial(8.1)];
  const beanGeo = useBeanGeometry();
  const beanMat = useBeanMaterial();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const swirl = useRef(0);
  const beans = useMemo<Bean[]>(() => Array.from({ length: FALLING }, (_, i) => { const b = newBean(); spawnBean(b, i * 0.42); b.shade = i % BEAN_SHADES.length; return b; }), []);

  // Static scattered beans + per-instance colours (set once, after mount).
  useEffect(() => {
    {
      const sm = staticMesh.current, bm = beansMesh.current;
      if (sm) {
        STATIC_BEANS.forEach((b, i) => {
          dummy.position.set(b.p[0], b.up ? BEAN_REST_H + 0.013 : BEAN_REST_H - 0.018, b.p[1]);
          dummy.rotation.set(b.up ? Math.PI : 0, b.yaw, 0); dummy.scale.setScalar(b.s); dummy.updateMatrix();
          sm.setMatrixAt(i, dummy.matrix); sm.setColorAt(i, BEAN_SHADES[b.shade]);
        });
        sm.instanceMatrix.needsUpdate = true; if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
      }
      if (bm) { beans.forEach((b, i) => bm.setColorAt(i, BEAN_SHADES[b.shade])); if (bm.instanceColor) bm.instanceColor.needsUpdate = true; }
    }
  }, [beans, dummy]);
  const streamGeo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 18, 48, true).translate(0, -0.5, 0), []);

  useFrame((state, delta) => {
    const dt = still ? 0 : Math.min(delta, 1 / 30);
    const time = still ? 9.4 : state.clock.elapsedTime;
    const tl = timeline(time);
    const cur = tl.cycleIndex === 0 ? cupA : cupB, nxt = tl.cycleIndex === 0 ? cupB : cupA;
    const curLiq = tl.cycleIndex === 0 ? liqA : liqB, nxtLiq = tl.cycleIndex === 0 ? liqB : liqA;
    const curEsp = tl.cycleIndex === 0 ? espA : espB;
    if (!cur.current || !nxt.current || !curLiq.current || !nxtLiq.current || !stream.current) return;

    // Current cup: rests while it fills, then lifts up and away (rises first, drifts right after).
    const L = tl.lift;
    cur.current.visible = L < 0.999;
    cur.current.position.set(2.9 * L * L, CUP_REST_Y + 3.9 * L, -0.3 * L);
    cur.current.rotation.set(0, -0.15 * L, -0.22 * L);
    // Next cup: lowered in from above-right, settling softly into the saucer.
    const D = tl.lower;
    nxt.current.visible = D > 0.001;
    nxt.current.position.set(2.2 * (1 - D) ** 2, CUP_REST_Y + 4.7 * (1 - D), 0.15 * (1 - D));
    nxt.current.rotation.set(0, 0.1 * (1 - D), 0.18 * (1 - D));
    nxtLiq.current.visible = false;

    // Espresso level, crema and swirl in the current cup (surface stays level when the cup tilts).
    const lv = tl.level;
    curLiq.current.visible = lv > 0;
    if (lv > 0) {
      const r = innerRadiusAt(lv) - 0.006;
      curLiq.current.position.y = surfaceY(lv) - CUP_BASE;
      curLiq.current.scale.set(r, r, 1);
      curLiq.current.rotation.set(-Math.PI / 2, 0, 0.22 * L);
    }
    const pouring = tl.streamVisible && tl.head >= 1 && tl.tail === 0 ? 1 : 0;
    swirl.current += dt * (0.25 + pouring * 1.6);
    curEsp.uniforms.uTime.value = time;
    curEsp.uniforms.uSwirl.value = swirl.current;
    curEsp.uniforms.uCrema.value = THREE.MathUtils.smoothstep(tl.fill, 0.08, 0.6);
    curEsp.uniforms.uPour.value = THREE.MathUtils.lerp(curEsp.uniforms.uPour.value, pouring, still ? 1 : Math.min(1, dt * 4));

    // Stream: from the spout to the surface; head falls in, tail lets go at the end.
    const surf = toWorldSurface(CUP_REST_Y, Math.max(lv, 0.02));
    const top = SPOUT_Y - tl.tail * (SPOUT_Y - surf);
    const bottom = SPOUT_Y - tl.head * (SPOUT_Y - surf);
    const len = Math.max(0.0001, top - bottom);
    stream.current.visible = tl.streamVisible && len > 0.02;
    stream.current.position.set(0, top, 0);
    const w = 0.042 * tl.streamWidth;
    stream.current.scale.set(w, len, w);
    streamMat.uniforms.uTime.value = time;

    // Steam above the cup, following it.
    if (steamGroup.current) {
      steamGroup.current.position.set(cur.current.position.x, toWorldSurface(cur.current.position.y, Math.max(lv, 0.4)) + 0.05, cur.current.position.z);
      steamMats.forEach((m) => { m.uniforms.uTime.value = time; m.uniforms.uStrength.value = tl.steam; });
    }

    // Falling beans.
    const bm = beansMesh.current;
    if (bm) {
      beans.forEach((b, i) => {
        if (!still) stepBean(b, dt, tl.cupResting);
        const show = !still && b.state !== 'wait';
        dummy.position.set(b.p[0], b.p[1] + (b.state === 'rest' || b.state === 'fade' ? (b.target[0] > 1 ? 0.013 : -0.018) * b.size : 0), b.p[2]);
        dummy.rotation.set(b.r[0], b.r[1], b.r[2]);
        dummy.scale.setScalar(show ? b.scale * b.size : 0);
        dummy.updateMatrix();
        bm.setMatrixAt(i, dummy.matrix);
      });
      bm.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <Saucer />
      <CupUnit groupRef={cupA} liquidRef={liqA} espresso={espA} />
      <CupUnit groupRef={cupB} liquidRef={liqB} espresso={espB} />
      {!still && <Portafilter />}
      <mesh ref={stream} geometry={streamGeo} material={streamMat} visible={false} />
      <group ref={steamGroup}>
        {steamMats.map((m, i) => (
          <Billboard key={i} position={[(i - 1) * 0.22, 0.9 + i * 0.1, 0]}>
            <mesh material={m}><planeGeometry args={[1.1 + i * 0.25, 1.9 + i * 0.3]} /></mesh>
          </Billboard>
        ))}
      </group>
      <instancedMesh ref={beansMesh} args={[beanGeo, beanMat, FALLING]} castShadow frustumCulled={false} />
      <instancedMesh ref={staticMesh} args={[beanGeo, beanMat, STATIC_BEANS.length]} castShadow />
    </>
  );
}

export default function BrewScene({ still = false }: { still?: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.8]}
      frameloop={still ? 'demand' : 'always'}
      camera={{ position: [0.8, 5.0, 9.4], fov: 31 }}
      onCreated={({ camera }) => camera.lookAt(0.3, 1.85, 0)}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      shadows
    >
      {/* Soft studio: big warm softbox, cool-neutral rim, warm bounce from the table. */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.4} color="#FFF1DF" position={[-3, 4, 3]} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#FFFFFF" position={[4, 2, -2]} scale={[3, 5, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#E7C9A6" position={[0, -2, 2]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="circle" intensity={1.6} color="#FFE8CC" position={[2, 5, 4]} scale={2} />
      </Environment>
      <ambientLight intensity={0.25} color="#FFF3E6" />
      <directionalLight position={[-3.5, 6, 4]} intensity={1.35} color="#FFF0DE" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-2} shadow-radius={6} />
      <Director still={still} />
      <ContactShadows position={[0, 0.001, 0]} scale={9} resolution={1024} blur={2.4} far={1.4} opacity={0.5} color="#3B241B" frames={still ? 1 : Infinity} />
      {/* Invisible ground catches the key light's soft shadow. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><shadowMaterial opacity={0.12} color="#3B241B" /></mesh>
    </Canvas>
  );
}
