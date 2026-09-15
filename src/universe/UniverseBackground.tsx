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

function useMouseParallax(enabled: boolean) {
  const target = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!enabled) return;
    const onMove = (event: MouseEvent) => {
      target.current.x = (event.clientX / window.innerWidth - 0.5) * 2;
      target.current.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [enabled]);
  return target;
}

const starVertex = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  uniform float uPixelRatio;
  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (90.0 / -mvPosition.z), 0.6, 6.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const starFragment = /* glsl */ `
  precision mediump float;
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = dot(uv, uv);
    if (d > 1.0) discard;
    float alpha = smoothstep(1.0, 0.0, d);
    alpha *= alpha;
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
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geo;
}

function StarLayer({
  geometry,
  groupRef,
}: {
  geometry: THREE.BufferGeometry;
  groupRef: RefObject<THREE.Group | null>;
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
        uniforms: { uPixelRatio: { value: 1 } },
      }),
    [],
  );
  const { gl } = useThree();

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    material.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 1.5);
  });

  return (
    <group ref={groupRef}>
      <points geometry={geometry} material={material} />
    </group>
  );
}

function StarField({
  quality,
  mouse,
  reduceMotion,
}: {
  quality: Quality;
  mouse: RefObject<{ x: number; y: number }>;
  reduceMotion: boolean;
}) {
  const current = useRef({ x: 0, y: 0 });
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

  useFrame(({ clock }, delta) => {
    const k = 1 - Math.exp(-delta * 1.25);
    current.current.x += (mouse.current.x - current.current.x) * k;
    current.current.y += (mouse.current.y - current.current.y) * k;
    const x = current.current.x;
    const y = current.current.y;
    const t = clock.elapsedTime;

    if (far.current) {
      far.current.position.set(x * 0.035, y * -0.02, 0);
      far.current.rotation.y = reduceMotion ? 0 : t * 0.0035;
    }
    if (mid.current) {
      mid.current.position.set(x * 0.06, y * -0.04, 0);
      mid.current.rotation.y = reduceMotion ? 0 : t * 0.006;
    }
    if (near.current) {
      near.current.position.set(x * 0.1, y * -0.07, 0);
      near.current.rotation.y = reduceMotion ? 0 : t * 0.009;
    }
  });

  return (
    <>
      <StarLayer geometry={farGeo} groupRef={far} />
      {midGeo ? <StarLayer geometry={midGeo} groupRef={mid} /> : null}
      {nearGeo ? <StarLayer geometry={nearGeo} groupRef={near} /> : null}
    </>
  );
}

function CameraDrift({ enabled }: { enabled: boolean }) {
  useFrame(({ camera, clock }) => {
    if (!enabled) return;
    const t = clock.elapsedTime;
    camera.position.x = Math.sin(t * 0.022) * 0.1;
    camera.position.y = Math.cos(t * 0.018) * 0.045;
    camera.position.z = 8;
    camera.lookAt(0, 0.05, 0);
  });
  return null;
}

function ShootingStar({ enabled }: { enabled: boolean }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: "#9ecfff",
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const life = useRef(-1);
  const next = useRef(22 + Math.random() * 18);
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
      next.current = 20 + Math.random() * 25;
      origin.current = {
        x: -10 + Math.random() * 8,
        y: 3.5 + Math.random() * 3,
        z: -16 - Math.random() * 6,
      };
    }

    if (life.current >= 0) {
      life.current += delta;
      const t = Math.min(life.current / 0.42, 1);
      const x = origin.current.x + t * 7.5;
      const y = origin.current.y - t * 2.6;
      const z = origin.current.z;
      pos.setXYZ(0, x, y, z);
      pos.setXYZ(1, x - 1.15, y + 0.4, z);
      pos.needsUpdate = true;
      mat.opacity = 0.22 * (1 - t);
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
  const parallax =
    !reduceMotion && window.matchMedia("(pointer: fine)").matches && window.innerWidth > 900;
  const mouse = useMouseParallax(parallax);

  return (
    <>
      <color attach="background" args={["#020617"]} />
      <CameraDrift enabled={!reduceMotion} />
      <StarField quality={quality} mouse={mouse} reduceMotion={reduceMotion} />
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
