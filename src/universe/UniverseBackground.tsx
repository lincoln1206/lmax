import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

type Quality = {
  far: number;
  mid: number;
  near: number;
  meteor: boolean;
};

function qualityForDevice(): Quality {
  const mobile = window.matchMedia("(max-width: 900px)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return { far: 420, mid: 0, near: 0, meteor: false };
  if (mobile) return { far: 520, mid: 110, near: 18, meteor: false };
  return { far: 1600, mid: 360, near: 48, meteor: true };
}

const starVertex = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aTwinkle;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uTwinkle;

  void main() {
    vColor = aColor;
    float pulse = 0.62 + 0.38 * sin(uTime * aTwinkle + aPhase);
    pulse *= 0.88 + 0.12 * sin(uTime * aTwinkle * 2.4 + aPhase * 1.7);
    vAlpha = mix(1.0, pulse, uTwinkle);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = aSize * uPixelRatio * (90.0 / max(-mvPosition.z, 0.15));
    size *= mix(1.0, mix(0.86, 1.12, pulse), uTwinkle);
    gl_PointSize = clamp(size, 0.55, 7.2);
  }
`;

const starFragment = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = dot(uv, uv);
    if (d > 1.0) discard;
    float core = smoothstep(1.0, 0.0, d);
    float glow = exp(-d * 3.4);
    float alpha = mix(glow, core * core, 0.58) * vAlpha;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function createStarGeometry(
  count: number,
  radius: number,
  depth: number,
  sizeMin: number,
  sizeMax: number,
  blueRatio: number,
) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const twinkles = new Float32Array(count);
  const white = new THREE.Color("#e8f1ff");
  const blue = new THREE.Color("#8ec8ff");
  const cool = new THREE.Color("#c9d7ea");

  const clusters = [
    [16, 5, -28],
    [-22, -7, -36],
    [3, 12, -44],
    [-9, -14, -24],
    [20, -10, -40],
  ];

  for (let i = 0; i < count; i++) {
    let x: number;
    let y: number;
    let z: number;

    if (Math.random() < 0.16) {
      const cluster = clusters[i % clusters.length];
      x = cluster[0] + (Math.random() - 0.5) * 9;
      y = cluster[1] + (Math.random() - 0.5) * 6;
      z = cluster[2] + (Math.random() - 0.5) * 12;
    } else {
      const theta = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.55) * radius;
      x = Math.cos(theta) * r * (0.7 + Math.random() * 0.6);
      y = (Math.random() - 0.5) * radius * 0.95;
      z = -depth * (0.18 + Math.random() * 0.82);
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const roll = Math.random();
    const color = roll < blueRatio ? blue : roll < blueRatio + 0.18 ? cool : white;
    const dim = 0.35 + Math.random() * 0.65;
    colors[i * 3] = color.r * dim;
    colors[i * 3 + 1] = color.g * dim;
    colors[i * 3 + 2] = color.b * dim;

    const t = Math.pow(Math.random(), 2.6);
    sizes[i] = sizeMin + t * (sizeMax - sizeMin);
    phases[i] = Math.random() * Math.PI * 2;
    twinkles[i] = 0.28 + Math.random() * 1.35;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geo.setAttribute("aTwinkle", new THREE.BufferAttribute(twinkles, 1));
  return geo;
}

function StarLayer({
  geometry,
  groupRef,
  twinkle,
}: {
  geometry: THREE.BufferGeometry;
  groupRef: RefObject<THREE.Group | null>;
  twinkle: boolean;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uPixelRatio: { value: 1 },
          uTime: { value: 0 },
          uTwinkle: { value: twinkle ? 1 : 0 },
        },
      }),
    [twinkle],
  );
  const { gl } = useThree();

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ clock }) => {
    material.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 1.5);
    material.uniforms.uTime.value = twinkle ? clock.elapsedTime : 0;
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry} material={material} />
    </group>
  );
}

function StarField({ quality, reduceMotion }: { quality: Quality; reduceMotion: boolean }) {
  const far = useRef<THREE.Group>(null);
  const mid = useRef<THREE.Group>(null);
  const near = useRef<THREE.Group>(null);

  const farGeo = useMemo(
    () => createStarGeometry(quality.far, 78, 70, 0.7, 1.6, 0.08),
    [quality.far],
  );
  const midGeo = useMemo(
    () => (quality.mid ? createStarGeometry(quality.mid, 52, 42, 1.1, 2.4, 0.22) : null),
    [quality.mid],
  );
  const nearGeo = useMemo(
    () => (quality.near ? createStarGeometry(quality.near, 28, 22, 1.6, 3.2, 0.12) : null),
    [quality.near],
  );

  useFrame(({ clock }) => {
    if (reduceMotion) return;
    const t = clock.elapsedTime;
    if (far.current) far.current.rotation.z = t * 0.0042;
    if (mid.current) mid.current.rotation.z = t * 0.007;
    if (near.current) near.current.rotation.z = t * 0.011;
  });

  return (
    <>
      <StarLayer geometry={farGeo} groupRef={far} twinkle={!reduceMotion} />
      {midGeo ? <StarLayer geometry={midGeo} groupRef={mid} twinkle={!reduceMotion} /> : null}
      {nearGeo ? <StarLayer geometry={nearGeo} groupRef={near} twinkle={!reduceMotion} /> : null}
    </>
  );
}

function CameraDrift({ enabled }: { enabled: boolean }) {
  useFrame(({ camera, clock }) => {
    if (!enabled) return;
    const t = clock.elapsedTime;
    camera.position.x = Math.sin(t * 0.022) * 0.1;
    camera.position.y = Math.cos(t * 0.017) * 0.045;
    camera.position.z = 8;
    camera.lookAt(0, 0.04, 0);
  });
  return null;
}

function ShootingStar({ enabled }: { enabled: boolean }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: "#b9dcff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const life = useRef(-1);
  const next = useRef(7 + Math.random() * 7);
  const origin = useRef({ x: 0, y: 0, z: -18 });

  useEffect(
    () => () => {
      geom.dispose();
      mat.dispose();
    },
    [geom, mat],
  );

  useFrame((_, delta) => {
    if (!enabled) return;
    next.current -= delta;
    const pos = geom.attributes.position as THREE.BufferAttribute;

    if (life.current < 0 && next.current <= 0) {
      life.current = 0;
      next.current = 10 + Math.random() * 14;
      origin.current = {
        x: -10 + Math.random() * 8,
        y: 3.5 + Math.random() * 3,
        z: -16 - Math.random() * 6,
      };
    }

    if (life.current >= 0) {
      life.current += delta;
      const t = Math.min(life.current / 0.48, 1);
      const x = origin.current.x + t * 8.2;
      const y = origin.current.y - t * 2.8;
      const z = origin.current.z;
      pos.setXYZ(0, x, y, z);
      pos.setXYZ(1, x - 0.55, y + 0.19, z);
      pos.setXYZ(2, x - 1.45, y + 0.5, z);
      pos.needsUpdate = true;
      mat.opacity = 0.28 * (1 - t);
      if (t >= 1) {
        life.current = -1;
        mat.opacity = 0;
      }
    }
  });

  const line = useMemo(() => new THREE.Line(geom, mat), [geom, mat]);
  return <primitive object={line} />;
}

function Scene({ quality, reduceMotion }: { quality: Quality; reduceMotion: boolean }) {
  return (
    <>
      <color attach="background" args={["#020617"]} />
      <CameraDrift enabled={!reduceMotion} />
      <StarField quality={quality} reduceMotion={reduceMotion} />
      {quality.meteor ? <ShootingStar enabled={!reduceMotion} /> : null}
    </>
  );
}

export function UniverseBackground() {
  const [paused, setPaused] = useState(false);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const quality = useMemo(() => qualityForDevice(), []);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={paused || reduceMotion ? "demand" : "always"}
      camera={{ position: [0, 0, 8], fov: 52, near: 0.1, far: 180 }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
      onCreated={(state) => state.invalidate()}
      style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }}
    >
      <Scene quality={quality} reduceMotion={reduceMotion} />
    </Canvas>
  );
}
