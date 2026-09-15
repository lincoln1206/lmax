import { Canvas, useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

type Quality = {
  far: number;
  mid: number;
  near: number;
  galaxy: number;
  shooting: boolean;
};

function qualityForDevice(): Quality {
  const mobile = window.matchMedia("(max-width: 980px)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    return { far: 400, mid: 0, near: 0, galaxy: 180, shooting: false };
  }
  if (mobile) {
    return { far: 900, mid: 280, near: 80, galaxy: 320, shooting: false };
  }
  return { far: 2800, mid: 1100, near: 360, galaxy: 1400, shooting: true };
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

function StarField({ quality, mouse, reduceMotion }: { quality: Quality; mouse: RefObject<{ x: number; y: number }>; reduceMotion: boolean }) {
  const far = useRef<THREE.Group>(null);
  const mid = useRef<THREE.Group>(null);
  const near = useRef<THREE.Group>(null);
  const current = useRef({ x: 0, y: 0 });

  useFrame((_, delta) => {
    const lerp = 1 - Math.exp(-delta * 2.2);
    current.current.x += (mouse.current.x - current.current.x) * lerp;
    current.current.y += (mouse.current.y - current.current.y) * lerp;
    const x = current.current.x;
    const y = current.current.y;
    if (far.current) far.current.rotation.set(y * -0.01, x * -0.012, 0);
    if (mid.current) mid.current.rotation.set(y * -0.03, x * -0.035, 0);
    if (near.current) near.current.position.set(x * 0.18, y * -0.14, 0);
  });

  const speed = reduceMotion ? 0 : 0.22;

  return (
    <>
      <group ref={far}>
        <Stars radius={140} depth={70} count={quality.far} factor={3.4} saturation={0} fade speed={speed * 0.7} />
      </group>
      {quality.mid > 0 ? (
        <group ref={mid}>
          <Stars radius={90} depth={48} count={quality.mid} factor={4.2} saturation={0} fade speed={speed} />
        </group>
      ) : null}
      {quality.near > 0 ? (
        <group ref={near}>
          <Stars radius={46} depth={28} count={quality.near} factor={5.2} saturation={0} fade speed={speed * 1.15} />
        </group>
      ) : null}
    </>
  );
}

function GalaxyGlow({ count, reduceMotion }: { count: number; reduceMotion: boolean }) {
  const points = useRef<THREE.Points>(null);
  const material = useRef<THREE.PointsMaterial>(null);
  const scroll = useRef(0.06);

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const colorA = new THREE.Color("#071F45");
    const colorB = new THREE.Color("#00CFFF");
    const colorC = new THREE.Color("#0A4FFF");

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const arm = i % 3;
      const radius = 1.2 + t * 18;
      const angle = t * Math.PI * 5.2 + arm * 2.1 + (Math.random() - 0.5) * 0.45;
      const lift = (Math.random() - 0.5) * 1.8;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = lift + Math.sin(t * 6) * 0.6;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.62;
      const mix = arm === 0 ? colorA : arm === 1 ? colorB : colorC;
      colors[i * 3] = mix.r;
      colors[i * 3 + 1] = mix.g;
      colors[i * 3 + 2] = mix.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count]);

  useEffect(() => {
    const onScroll = () => {
      const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const p = window.scrollY / max;
      if (p < 0.5) scroll.current = 0.04 + p * 0.12;
      else scroll.current = 0.1 - (p - 0.5) * 0.08;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useFrame((_, delta) => {
    if (!points.current || !material.current) return;
    if (!reduceMotion) points.current.rotation.y += delta * 0.012;
    material.current.opacity += (scroll.current - material.current.opacity) * 0.04;
  });

  return (
    <points ref={points} geometry={geometry} rotation={[0.35, 0.2, 0.1]} position={[6, -1.5, -18]}>
      <pointsMaterial
        ref={material}
        vertexColors
        size={0.085}
        transparent
        opacity={0.06}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function ShootingStar({ enabled }: { enabled: boolean }) {
  const line = useRef<THREE.Line>(null);
  const life = useRef(-1);
  const next = useRef(8 + Math.random() * 10);

  const object = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({
      color: "#9fefff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useFrame((_, delta) => {
    if (!enabled || !line.current) return;
    const geometry = line.current.geometry;
    const material = line.current.material as THREE.LineBasicMaterial;
    next.current -= delta;
    if (life.current < 0 && next.current <= 0) {
      life.current = 0;
      next.current = 16 + Math.random() * 14;
      const startX = -18 + Math.random() * 10;
      const startY = 8 + Math.random() * 6;
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, startX, startY, -12);
      pos.setXYZ(1, startX, startY, -12);
      pos.needsUpdate = true;
      material.opacity = 0.38;
    }
    if (life.current >= 0) {
      life.current += delta;
      const t = life.current / 0.5;
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const x0 = pos.getX(0);
      const y0 = pos.getY(0);
      pos.setXYZ(1, x0 + t * 11, y0 - t * 4.5, -12);
      pos.needsUpdate = true;
      material.opacity = Math.max(0, 0.35 * (1 - t));
      if (t >= 1) life.current = -1;
    }
  });

  return <primitive object={object} ref={line} />;
}

function Scene({ quality, reduceMotion }: { quality: Quality; reduceMotion: boolean }) {
  const parallax = !reduceMotion && window.matchMedia("(pointer: fine)").matches && window.innerWidth > 980;
  const mouse = useMouseParallax(parallax);
  return (
    <>
      <color attach="background" args={["#020617"]} />
      <StarField quality={quality} mouse={mouse} reduceMotion={reduceMotion} />
      <GalaxyGlow count={quality.galaxy} reduceMotion={reduceMotion} />
      <ShootingStar enabled={quality.shooting && !reduceMotion} />
    </>
  );
}

export function UniverseBackground() {
  const [paused, setPaused] = useState(false);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const quality = useMemo(() => qualityForDevice(), []);

  useEffect(() => {
    const onVis = () => setPaused(document.visibilityState !== "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={paused || reduceMotion ? "demand" : "always"}
      camera={{ position: [0, 0, 8], fov: 60, near: 0.1, far: 200 }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
      onCreated={(state) => state.invalidate()}
      style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }}
    >
      <Scene quality={quality} reduceMotion={reduceMotion} />
    </Canvas>
  );
}
