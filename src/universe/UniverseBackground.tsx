import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

type Quality = {
  far: number;
  mid: number;
  near: number;
  galaxy: number;
  sparkles: number;
  comets: number;
  meteors: number;
};

function qualityForDevice(): Quality {
  const mobile = window.matchMedia("(max-width: 980px)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) {
    return { far: 500, mid: 0, near: 0, galaxy: 180, sparkles: 0, comets: 0, meteors: 0 };
  }
  if (mobile) {
    return { far: 900, mid: 320, near: 90, galaxy: 280, sparkles: 18, comets: 1, meteors: 1 };
  }
  return { far: 2600, mid: 1200, near: 420, galaxy: 1100, sparkles: 48, comets: 3, meteors: 3 };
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

function CameraDrift({ enabled }: { enabled: boolean }) {
  useFrame(({ camera, clock }) => {
    if (!enabled) return;
    const t = clock.elapsedTime;
    camera.position.x = Math.sin(t * 0.06) * 1.15;
    camera.position.y = Math.cos(t * 0.045) * 0.42;
    camera.position.z = 8 + Math.sin(t * 0.03) * 0.35;
    camera.lookAt(0, 0.2, 0);
  });
  return null;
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
    const drift = reduceMotion ? 0 : delta;

    if (far.current) {
      far.current.rotation.y += drift * 0.018;
      far.current.rotation.x = y * -0.012 + Math.sin(far.current.rotation.y * 0.4) * 0.04;
      far.current.rotation.z = x * -0.008;
    }
    if (mid.current) {
      mid.current.rotation.y += drift * 0.032;
      mid.current.rotation.x = y * -0.028;
    }
    if (near.current) {
      near.current.rotation.y += drift * 0.048;
      near.current.position.x = x * 0.22;
      near.current.position.y = y * -0.16;
    }
  });

  const speed = reduceMotion ? 0 : 1.05;

  return (
    <>
      <group ref={far}>
        <Stars radius={140} depth={80} count={quality.far} factor={3.6} saturation={0} fade speed={speed * 0.65} />
      </group>
      {quality.mid > 0 ? (
        <group ref={mid}>
          <Stars radius={90} depth={50} count={quality.mid} factor={4.6} saturation={0} fade speed={speed} />
        </group>
      ) : null}
      {quality.near > 0 ? (
        <group ref={near}>
          <Stars radius={48} depth={30} count={quality.near} factor={5.6} saturation={0} fade speed={speed * 1.25} />
        </group>
      ) : null}
    </>
  );
}

function GalaxyGlow({ count, reduceMotion }: { count: number; reduceMotion: boolean }) {
  const points = useRef<THREE.Points>(null);
  const material = useRef<THREE.PointsMaterial>(null);
  const scroll = useRef(0.08);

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
      if (p < 0.5) scroll.current = 0.05 + p * 0.12;
      else scroll.current = 0.11 - (p - 0.5) * 0.08;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useFrame((_, delta) => {
    if (!points.current || !material.current) return;
    if (!reduceMotion) points.current.rotation.y += delta * 0.035;
    material.current.opacity += (scroll.current - material.current.opacity) * 0.04;
  });

  return (
    <points ref={points} geometry={geometry} rotation={[0.35, 0.2, 0.1]} position={[6, -1.5, -18]}>
      <pointsMaterial
        ref={material}
        vertexColors
        size={0.1}
        transparent
        opacity={0.08}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

function Comet({ seed, length }: { seed: number; length: number }) {
  const head = useRef<THREE.Mesh>(null);
  const points = useRef<THREE.Points>(null);
  const initialized = useRef(false);

  const geometry = useMemo(() => {
    const positions = new Float32Array(length * 3);
    const colors = new Float32Array(length * 3);
    const headColor = new THREE.Color("#e8fbff");
    const tailColor = new THREE.Color("#0a4fff");
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const c = headColor.clone().lerp(tailColor, t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [length]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * (0.16 + seed * 0.03) + seed * 9.4;
    const x = Math.cos(t) * (10.5 + seed * 1.8) + Math.sin(t * 0.35) * 1.6;
    const y = Math.sin(t * 0.82) * (4.6 - seed * 0.35) + 1.1;
    const z = -8.5 - Math.cos(t * 0.55) * 3.2;
    const pos = geometry.attributes.position as THREE.BufferAttribute;

    if (!initialized.current) {
      for (let i = 0; i < length; i++) pos.setXYZ(i, x, y, z);
      initialized.current = true;
    } else {
      for (let i = length - 1; i > 0; i--) {
        pos.setXYZ(i, pos.getX(i - 1), pos.getY(i - 1), pos.getZ(i - 1));
      }
      pos.setXYZ(0, x, y, z);
    }
    pos.needsUpdate = true;
    if (head.current) head.current.position.set(x, y, z);
  });

  return (
    <group>
      <mesh ref={head}>
        <sphereGeometry args={[0.12, 12, 12]} />
        <meshBasicMaterial color="#f2ffff" transparent opacity={0.95} />
      </mesh>
      <points ref={points} geometry={geometry}>
        <pointsMaterial
          vertexColors
          size={0.28}
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

function Meteor({ delay, enabled }: { delay: number; enabled: boolean }) {
  const head = useRef<THREE.Mesh>(null);
  const line = useRef<THREE.Line>(null);
  const life = useRef(-1);
  const next = useRef(delay);
  const origin = useRef({ x: 0, y: 0, z: -12 });

  const object = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({
      color: "#b9f6ff",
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
      next.current = 4.5 + Math.random() * 6;
      origin.current = {
        x: -20 + Math.random() * 14,
        y: 4 + Math.random() * 8,
        z: -10 - Math.random() * 6,
      };
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, origin.current.x, origin.current.y, origin.current.z);
      pos.setXYZ(1, origin.current.x, origin.current.y, origin.current.z);
      pos.needsUpdate = true;
      material.opacity = 0.9;
    }

    if (life.current >= 0) {
      life.current += delta;
      const t = Math.min(life.current / 0.72, 1);
      const x = origin.current.x + t * 16;
      const y = origin.current.y - t * 6.5;
      const z = origin.current.z;
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, x, y, z);
      pos.setXYZ(1, x - 3.8, y + 1.6, z);
      pos.needsUpdate = true;
      if (head.current) {
        head.current.position.set(x, y, z);
        head.current.visible = true;
        (head.current.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - t * 0.35);
      }
      material.opacity = Math.max(0, 0.85 * (1 - t));
      if (t >= 1) {
        life.current = -1;
        if (head.current) head.current.visible = false;
      }
    }
  });

  return (
    <group>
      <mesh ref={head} visible={false}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
      </mesh>
      <primitive object={object} ref={line} />
    </group>
  );
}

function Scene({ quality, reduceMotion }: { quality: Quality; reduceMotion: boolean }) {
  const parallax = !reduceMotion && window.matchMedia("(pointer: fine)").matches && window.innerWidth > 980;
  const mouse = useMouseParallax(parallax);

  return (
    <>
      <color attach="background" args={["#020617"]} />
      <CameraDrift enabled={!reduceMotion} />
      <StarField quality={quality} mouse={mouse} reduceMotion={reduceMotion} />
      <GalaxyGlow count={quality.galaxy} reduceMotion={reduceMotion} />
      {quality.sparkles > 0 ? (
        <Sparkles
          count={quality.sparkles}
          scale={[38, 18, 18]}
          size={2.4}
          speed={0.55}
          opacity={0.28}
          color="#9fefff"
        />
      ) : null}
      {Array.from({ length: quality.comets }, (_, index) => (
        <Comet key={`comet-${index}`} seed={index + 1} length={index === 0 ? 88 : 68} />
      ))}
      {Array.from({ length: quality.meteors }, (_, index) => (
        <Meteor key={`meteor-${index}`} delay={2 + index * 2.4} enabled={!reduceMotion} />
      ))}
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
