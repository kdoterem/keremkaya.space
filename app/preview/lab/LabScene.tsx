"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// ── The after-hours lab, greybox pass. Three layers:
//   1. a three.js bench (lamp, bench paper, real slide photos, a greybox
//      microscope, a mug, a typewriter left in the dark for PLAY later);
//   2. the eyepiece view — plain DOM over a real micrograph, because the
//      lens needs crisp handwriting and text, not WebGL;
//   3. paper: the specimen card and the reading sheet.
// The camera never cuts: it glides between fixed framings with
// exponential damping plus a little handheld sway, and the only "cut" is
// the blackout when you put your eye to the eyepiece. ──

export interface LabPoem {
  slug: string;
  title: string;
  date: string;
  time: string | null;
  body: string;
}

export interface LabThread {
  id: string;
  specimen: string;
  finding: string;
  image: string;
  labelX: number;
  stain: "stained" | "unstained";
  continuations: [string, string][];
  poems: LabPoem[];
  card: { thread: string; collected: string; no: string };
}

type Mode = "bench" | "slide" | "toScope" | "lens";

const HAND = "Nothing You Could Do";
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Nothing+You+Could+Do&family=Cutive+Mono&family=Courier+Prime:wght@700&display=swap";

// ── scene layout, world units (1 unit ≈ 25 mm, so a slide is 3 × 1) ──
const SLIDE_W = 3;
const SLIDE_T = 0.04;
const SPOTS = [
  { x: -1.5, z: -1.55, ry: 0.06 },
  { x: -0.9, z: 0.05, ry: -0.05 },
  { x: -1.8, z: 1.7, ry: 0.1 },
];
const MICRO = { x: 2.5, z: -1.7 };
const STAGE_Y = 1.55;
const EYE_Y = 4.2;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

// ── fonts: canvas textures need the handwriting face actually loaded, so
// the stylesheet goes in by hand and we wait for it ──
function useLabFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>(`link[data-lab-fonts]`);
    if (!link) {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = FONTS_HREF;
      link.dataset.labFonts = "";
      document.head.appendChild(link);
    }
    const settle = () =>
      Promise.all([
        document.fonts.load(`64px "${HAND}"`),
        document.fonts.load(`16px "Cutive Mono"`),
        document.fonts.load(`700 16px "Courier Prime"`),
      ]).finally(() => setReady(true));
    if (link.sheet) settle();
    else link.addEventListener("load", settle, { once: true });
    const fallback = setTimeout(() => setReady(true), 4000);
    return () => clearTimeout(fallback);
  }, []);
  return ready;
}

// ── handwriting onto canvas: uneven spacing, letters allowed to crash,
// thin letters keep their room so they don't vanish ──
function drawHand(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, px: number) {
  ctx.font = `${px}px "${HAND}"`;
  const chars = [...text];
  const gaps = chars.map((ch, i) => {
    const thin = /[Il1]/.test(ch) || /[Il1]/.test(chars[i - 1] ?? "");
    const p = Math.random();
    return i === 0 ? 0 : thin ? rand(0.02, 0.1) : p < 0.3 ? rand(-0.3, -0.14) : p > 0.85 ? rand(0.06, 0.2) : rand(-0.08, 0.04);
  });
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, w, i) => a + w + gaps[i] * px, 0);
  if (total > maxW) {
    const k = maxW / total;
    return drawHand(ctx, text, cx, cy, maxW, px * k * 0.98);
  }
  let x = cx - total / 2;
  const lean = rand(-0.09, 0.05);
  let drift = 0;
  ctx.fillStyle = "#121318";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(18,19,24,.55)";
  ctx.shadowBlur = px * 0.025;
  chars.forEach((ch, i) => {
    x += gaps[i] * px;
    drift += rand(-0.012, 0.012) * px;
    ctx.save();
    ctx.translate(x + widths[i] / 2, cy + drift + rand(-0.025, 0.025) * px);
    ctx.rotate(lean + rand(-0.12, 0.12));
    ctx.scale(rand(0.88, 1.1), rand(0.9, 1.1));
    ctx.globalAlpha = rand(0.82, 1);
    ctx.fillText(ch, -widths[i] / 2, 0);
    ctx.restore();
    x += widths[i];
  });
}

interface SlideTex {
  texture: THREE.CanvasTexture;
  depth: number;
}

function useSlideTextures(threads: LabThread[], fontsReady: boolean) {
  const [tex, setTex] = useState<(SlideTex | null)[]>(() => threads.map(() => null));
  useEffect(() => {
    if (!fontsReady) return;
    let alive = true;
    const made: THREE.CanvasTexture[] = [];
    threads.forEach((t, i) => {
      const img = new Image();
      img.onload = () => {
        if (!alive) return;
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const onFrost = t.labelX < 0.5;
        drawHand(ctx, t.specimen, c.width * t.labelX, c.height * 0.5, c.width * (onFrost ? 0.2 : 0.24), c.height * 0.22);
        const texture = new THREE.CanvasTexture(c);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        made.push(texture);
        setTex((prev) => {
          const next = [...prev];
          next[i] = { texture, depth: (SLIDE_W * img.naturalHeight) / img.naturalWidth };
          return next;
        });
      };
      img.src = t.image;
    });
    return () => {
      alive = false;
      made.forEach((m) => m.dispose());
    };
  }, [threads, fontsReady]);
  return tex;
}

// bench paper grain, generated once
function usePaperTexture() {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#e7e1d4";
    ctx.fillRect(0, 0, 512, 512);
    const d = ctx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 14;
      d.data[i] += n;
      d.data[i + 1] += n;
      d.data[i + 2] += n * 0.9;
    }
    ctx.putImageData(d, 0, 0);
    // faint fibres
    ctx.strokeStyle = "rgba(120,105,85,.06)";
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * rand(6, 22), y + Math.sin(a) * rand(6, 22));
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2.2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

// ── camera: fixed framings, damped glide, handheld sway ──
function Rig({ mode, active }: { mode: Mode; active: number | null }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0.2, 0, 0));
  const goalPos = useRef(new THREE.Vector3());
  const goalLook = useRef(new THREE.Vector3());
  const reduced = useRef(false);
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useFrame((state, dt) => {
    const aspect = size.width / size.height;
    const portrait = aspect < 1;
    // distance at which `width` world units fill the screen horizontally
    const vfov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
    const half = Math.atan(Math.tan(vfov / 2) * aspect);
    const fit = (width: number) => width / (2 * Math.tan(half));
    let rate = 1.5;
    if (mode === "bench" || active === null) {
      // landscape: low and across; portrait: steeper, so the bench's depth folds up
      const d = Math.max(10.5, fit(portrait ? 7.4 : 9.5));
      const dir = portrait ? [0, 0.86, 0.51] : [0.06, 0.68, 0.73];
      goalLook.current.set(portrait ? 0 : 0.4, 0, portrait ? 0.1 : -0.1);
      goalPos.current.set(goalLook.current.x + dir[0] * d, dir[1] * d, goalLook.current.z + dir[2] * d);
      // the bench framing leans a little toward wherever you point
      goalPos.current.x += state.pointer.x * 0.35;
      goalPos.current.y += state.pointer.y * 0.2;
    } else if (mode === "slide") {
      const s = SPOTS[active];
      const d = Math.max(3.3, fit(3.7));
      // on a phone the card takes the lower half, so hold the slide high in frame
      goalLook.current.set(s.x, 0.4, s.z + 0.15 + (portrait ? d * 0.2 : 0));
      goalPos.current.set(s.x + 0.05 * d, 0.4 + 0.6 * d, goalLook.current.z + 0.8 * d);
      rate = 1.8;
    } else {
      // over the eyepiece, leaning in
      goalPos.current.set(MICRO.x + 0.05, EYE_Y + 1.1, MICRO.z + 0.75);
      goalLook.current.set(MICRO.x, EYE_Y - 0.2, MICRO.z + 0.3);
      rate = 1.25;
    }
    if (!reduced.current) {
      const t = state.clock.elapsedTime;
      const amp = mode === "bench" ? 1 : 0.45;
      goalPos.current.x += (Math.sin(t * 0.37) * 0.05 + Math.sin(t * 0.91) * 0.018) * amp;
      goalPos.current.y += (Math.sin(t * 0.53) * 0.035 + Math.sin(t * 1.3) * 0.01) * amp;
      goalPos.current.z += Math.sin(t * 0.29) * 0.03 * amp;
    }
    const k = reduced.current ? 1 : damp(rate, dt);
    camera.position.lerp(goalPos.current, k);
    look.current.lerp(goalLook.current, k);
    camera.lookAt(look.current);
  });
  return null;
}

// ── one glass slide ──
function Slide({
  index, data, mode, active, onPick,
}: {
  index: number;
  data: SlideTex | null;
  mode: Mode;
  active: number | null;
  onPick: (i: number) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const spot = SPOTS[index];
  const depth = data?.depth ?? 1.03;

  const materials = useMemo(() => {
    const edge = new THREE.MeshStandardMaterial({ color: "#cdd8d4", roughness: 0.08, transparent: true, opacity: 0.5 });
    const top = new THREE.MeshStandardMaterial({ map: data?.texture ?? null, color: data ? "#ffffff" : "#d9dcd6", roughness: 0.32 });
    return [edge, edge, top, edge, edge, edge];
  }, [data]);

  const goal = useRef({ p: new THREE.Vector3(), r: new THREE.Euler() });
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const mine = active === index;
    if (mine && mode === "slide") {
      goal.current.p.set(spot.x, 0.5, spot.z + 0.25);
      goal.current.r.set(0.55, 0, 0);
    } else if (mine && (mode === "toScope" || mode === "lens")) {
      goal.current.p.set(MICRO.x, STAGE_Y + 0.07, MICRO.z + 0.3);
      goal.current.r.set(0, 0, 0);
    } else {
      goal.current.p.set(spot.x, SLIDE_T / 2 + 0.002 + (hover && mode !== "lens" ? 0.09 : 0), spot.z);
      goal.current.r.set(0, spot.ry, 0);
    }
    const k = damp(mine && mode === "toScope" ? 2.2 : 3.2, dt);
    g.position.lerp(goal.current.p, k);
    g.rotation.x += (goal.current.r.x - g.rotation.x) * k;
    g.rotation.y += (goal.current.r.y - g.rotation.y) * k;
  });

  return (
    <group ref={ref} position={[spot.x, SLIDE_T / 2, spot.z]} rotation={[0, spot.ry, 0]}>
      <mesh
        castShadow
        receiveShadow
        material={materials}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onPick(index);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <boxGeometry args={[SLIDE_W, SLIDE_T, depth]} />
      </mesh>
    </group>
  );
}

function Microscope() {
  const enamel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1c1e21", metalness: 0.45, roughness: 0.38 }), []);
  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: "#a7acb1", metalness: 1, roughness: 0.22 }), []);
  return (
    <group position={[MICRO.x, 0, MICRO.z]}>
      <mesh castShadow receiveShadow material={enamel} position={[0, 0.13, -0.1]}>
        <boxGeometry args={[1.7, 0.26, 2.1]} />
      </mesh>
      <mesh castShadow material={enamel} position={[0, 1.25, -0.85]}>
        <boxGeometry args={[0.38, 2.3, 0.4]} />
      </mesh>
      <mesh castShadow material={enamel} position={[0, 2.95, -0.55]} rotation={[0.42, 0, 0]}>
        <boxGeometry args={[0.42, 1.5, 0.42]} />
      </mesh>
      <mesh castShadow receiveShadow material={enamel} position={[0, STAGE_Y, 0.2]}>
        <boxGeometry args={[1.6, 0.09, 1.4]} />
      </mesh>
      <mesh castShadow material={enamel} position={[0, 3.05, 0.3]}>
        <cylinderGeometry args={[0.19, 0.19, 1.6, 32]} />
      </mesh>
      <mesh castShadow material={chrome} position={[0, 2.08, 0.3]}>
        <cylinderGeometry args={[0.07, 0.1, 0.36, 24]} />
      </mesh>
      <mesh castShadow material={enamel} position={[0, 3.98, 0.3]}>
        <cylinderGeometry args={[0.13, 0.13, 0.42, 24]} />
      </mesh>
      <mesh material={chrome} position={[0, EYE_Y, 0.3]}>
        <cylinderGeometry args={[0.135, 0.135, 0.05, 24]} />
      </mesh>
      <mesh castShadow material={chrome} position={[0.27, 2.35, -0.8]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.14, 32]} />
      </mesh>
      <mesh castShadow material={chrome} position={[0, 0.6, 0.3]}>
        <cylinderGeometry args={[0.22, 0.26, 0.2, 24]} />
      </mesh>
    </group>
  );
}

function Lamp() {
  const enamel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2d2a25", metalness: 0.3, roughness: 0.5 }), []);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0, -0.3);
    return o;
  }, []);
  const shadePos: [number, number, number] = [-3.3, 5.2, -2.0];
  return (
    <group>
      <primitive object={target} />
      <spotLight
        position={shadePos}
        target={target}
        angle={0.74}
        penumbra={0.75}
        intensity={3.2}
        decay={0}
        color="#ffd9a3"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
      />
      <mesh castShadow material={enamel} position={[-4.5, 0.06, -3.1]}>
        <cylinderGeometry args={[0.55, 0.6, 0.12, 32]} />
      </mesh>
      <mesh castShadow material={enamel} position={[-4.5, 2.3, -3.1]}>
        <cylinderGeometry args={[0.05, 0.05, 4.5, 12]} />
      </mesh>
      <mesh castShadow material={enamel} position={[-3.9, 4.85, -2.55]} rotation={[0.6, 0, -0.75]}>
        <cylinderGeometry args={[0.045, 0.045, 1.7, 12]} />
      </mesh>
      <mesh material={enamel} position={shadePos} rotation={[-0.5, 0, 0.55]}>
        <coneGeometry args={[0.55, 0.75, 32, 1, true]} />
      </mesh>
      <mesh position={[shadePos[0] + 0.05, shadePos[1] - 0.12, shadePos[2] + 0.05]}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshBasicMaterial color="#fff1d0" />
      </mesh>
    </group>
  );
}

function Props() {
  const mug = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d9d3c7", roughness: 0.55 }), []);
  const green = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1d2823", metalness: 0.35, roughness: 0.45 }), []);
  return (
    <group>
      {/* the mug someone left */}
      <group position={[1.6, 0, 2.3]}>
        <mesh castShadow receiveShadow material={mug} position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.42, 0.38, 0.9, 32]} />
        </mesh>
        <mesh position={[0, 0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.38, 32]} />
          <meshStandardMaterial color="#1a0e07" roughness={0.12} />
        </mesh>
        <mesh castShadow material={mug} position={[0.47, 0.46, 0]}>
          <torusGeometry args={[0.18, 0.05, 12, 24]} />
        </mesh>
      </group>
      {/* typewriter at the edge of the light — PLAY, later */}
      <group position={[-6.4, 0, 0.9]} rotation={[0, 0.45, 0]}>
        <mesh castShadow receiveShadow material={green} position={[0, 0.42, 0]}>
          <boxGeometry args={[2.8, 0.84, 2.2]} />
        </mesh>
        <mesh castShadow material={green} position={[0, 0.95, -0.55]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.2, 0.2, 2.9, 24]} />
        </mesh>
        <mesh position={[0, 1.65, -0.62]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[1.9, 1.5]} />
          <meshStandardMaterial color="#ece6d8" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

function Dust() {
  const ref = useRef<THREE.Points>(null);
  const { geo, seeds } = useMemo(() => {
    const n = 140;
    const pos = new Float32Array(n * 3);
    const seeds = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // inside the lamp's cone only, so motes read as lit dust, not stars
      const h = rand(0.3, 4.6);
      const f = h / 5.2;
      pos[i * 3] = -3.3 * f + rand(-1.6, 1.6) * (1 - f * 0.7);
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = -2.0 * f + rand(-1.4, 1.4) * (1 - f * 0.7);
      seeds[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, seeds };
  }, []);
  useFrame((state, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i];
      p.array[i * 3] += Math.sin(t * 0.2 + s) * 0.0016;
      p.array[i * 3 + 1] += (0.012 + Math.sin(s) * 0.006) * dt;
      p.array[i * 3 + 2] += Math.cos(t * 0.17 + s) * 0.0013;
      if (p.array[i * 3 + 1] > 4.6) p.array[i * 3 + 1] = 0.3;
    }
    p.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#ffe1ad" size={0.028} transparent opacity={0.45} depthWrite={false} sizeAttenuation />
    </points>
  );
}

function Bench({ paper }: { paper: THREE.Texture | null }) {
  return (
    <group>
      <mesh receiveShadow position={[0, -0.26, 0]}>
        <boxGeometry args={[22, 0.5, 11]} />
        <meshStandardMaterial color="#2a211b" roughness={0.78} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0.015]} position={[-0.3, 0.002, 0.1]}>
        <planeGeometry args={[8.6, 6.4]} />
        <meshStandardMaterial map={paper} color="#ffffff" roughness={1} />
      </mesh>
    </group>
  );
}

// ── typed text: uneven ribbon ink, keys that sit high or low, the odd
// double strike ──
function useStrikes(text: string) {
  return useMemo(
    () =>
      [...text].map(() => ({
        opacity: rand(0.5, 0.92),
        transform: `translate(${rand(-0.6, 0.6).toFixed(2)}px, ${rand(-1.4, 1.4).toFixed(2)}px)`,
        textShadow: Math.random() < 0.12 ? `${rand(0.4, 0.9).toFixed(2)}px 0 0 currentColor` : undefined,
      })),
    [text],
  );
}

function Typed({ text, go, onDone, red }: { text: string; go: boolean; onDone?: () => void; red?: boolean }) {
  const strikes = useStrikes(text);
  const [n, setN] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    setN(0);
  }, [text]);
  useEffect(() => {
    if (!go) return;
    if (n >= text.length) {
      const t = setTimeout(() => done.current?.(), rand(260, 460)); // carriage return
      return () => clearTimeout(t);
    }
    const ch = text[n];
    const t = setTimeout(() => setN((v) => v + 1), ch === " " ? rand(70, 140) : rand(40, 110) + (Math.random() < 0.06 ? 240 : 0));
    return () => clearTimeout(t);
  }, [go, n, text]);
  return (
    <span className={red ? "lab-typed red" : "lab-typed"}>
      {[...text].slice(0, n).map((ch, i) => (
        <span key={i} style={strikes[i]}>
          {ch === " " ? " " : ch}
        </span>
      ))}
      {go && n < text.length && <span className="lab-caret" />}
    </span>
  );
}

function nowStamp() {
  const d = new Date();
  const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
  return `${d.getDate()} ${m} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function SpecimenCard({ thread, showFinding, lens }: { thread: LabThread; showFinding: boolean; lens: boolean }) {
  const [step, setStep] = useState(0);
  const examined = useMemo(() => nowStamp(), [thread.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setStep(0), [thread.id]);
  const next = useCallback(() => setStep((s) => s + 1), []);
  const rows: { k: string; v: string; order: number; x: string; y: string; red?: boolean }[] = [
    { k: "SPECIMEN", v: thread.specimen, order: 0, x: "24%", y: "12px" },
    { k: "FINDING", v: thread.finding, order: 5, x: "21%", y: "8px", red: true },
    { k: "THREAD", v: thread.card.thread, order: 1, x: "15%", y: "15px" },
    { k: "COLLECTED", v: thread.card.collected, order: 2, x: "6%", y: "17px" },
    { k: "EXAMINED", v: examined, order: 3, x: "27%", y: "9px" },
    { k: "NO.", v: thread.card.no, order: 4, x: "10%", y: "13px" },
  ];
  return (
    <div className={lens ? "lab-card lens" : "lab-card"} aria-live="polite">
      <h2 aria-label="Belief">
        <span className="lab-redact" style={{ ["--r" as string]: "-.7deg" }}>LABORATORY OF</span>{" "}
        <span className="lab-redact" style={{ ["--r" as string]: ".5deg" }}>BELIEVABLE</span> BELIEF
      </h2>
      {rows.map((r) => (
        <div className={`lab-field f-${r.k.replace(".", "").toLowerCase()}`} key={r.k}>
          <span className="k">{r.k}</span>
          <span className="line" />
          <span className="v" style={{ ["--x" as string]: r.x, ["--y" as string]: r.y }}>
            <Typed
              key={thread.id + r.k}
              text={r.v}
              red={r.red}
              go={r.order === 5 ? showFinding && step >= 5 : step === r.order || step > r.order}
              onDone={r.order === 5 ? undefined : step === r.order ? next : undefined}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

// ── the eyepiece: real micrograph, poems circled in red pen and joined by
// strands in the order they were written ──
const FIELD = { src: "/preview-lab/field.jpg", w: 2348, h: 1368, scale: 1.3 };

function handCircle(cx: number, cy: number, r: number, seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const start = rnd() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1.08 + rnd() * 0.12); // overshoots, like a pen
  const pts: string[] = [];
  const steps = 40;
  const wob = [rnd() * 6, rnd() * 6];
  for (let i = 0; i <= steps; i++) {
    const t = start + (sweep * i) / steps;
    const k = 1 + 0.07 * Math.sin(2 * t + wob[0]) + 0.04 * Math.sin(3 * t + wob[1]) + (i / steps) * 0.08;
    pts.push(`${(cx + Math.cos(t) * r * k * 1.08).toFixed(1)},${(cy + Math.sin(t) * r * k * 0.92).toFixed(1)}`);
  }
  return "M" + pts.join(" L");
}

function Lens({
  thread, focusKey, onOpen, reading, panTo,
}: {
  thread: LabThread;
  focusKey: number;
  onOpen: (slug: string) => void;
  reading: string | null;
  panTo: string | null;
}) {
  const W = FIELD.w * FIELD.scale;
  const H = FIELD.h * FIELD.scale;
  const n = thread.poems.length;
  const marks = useMemo(() => {
    const seed = thread.id.length * 1.7;
    return thread.poems.map((p, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      return {
        ...p,
        i,
        t,
        x: 320 + t * (W - 1080) + Math.sin(i * 2.1 + seed) * 90,
        y: H * 0.5 + Math.sin(i * 1.25 + seed) * H * 0.27 + Math.cos(i * 0.7) * H * 0.07,
        rot: [...p.title].map(() => rand(-9, 9).toFixed(1)).join(" "),
        dy: [...p.title].map(() => rand(-1.4, 1.4).toFixed(1)).join(" "),
      };
    });
  }, [thread, W, H, n]);
  const bySlug = useMemo(() => Object.fromEntries(marks.map((m) => [m.slug, m])), [marks]);

  const strands = useMemo(() => {
    const out: { d: string; t: number; i: number; strong: boolean }[] = [];
    const curve = (a: (typeof marks)[number], b: (typeof marks)[number], bend: number) => {
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      return `M${a.x},${a.y} C${a.x + dx * 0.33 + nx * bend},${a.y + dy * 0.33 + ny * bend} ${a.x + dx * 0.66 - nx * bend * 0.7},${a.y + dy * 0.66 - ny * bend * 0.7} ${b.x},${b.y}`;
    };
    for (let i = 1; i < marks.length; i++) {
      out.push({ d: curve(marks[i - 1], marks[i], rand(-90, 90)), t: marks[i].t, i, strong: false });
    }
    for (const [a, b] of thread.continuations) {
      if (bySlug[a] && bySlug[b]) out.push({ d: curve(bySlug[a], bySlug[b], rand(140, 220)), t: bySlug[b].t, i: bySlug[b].i, strong: true });
    }
    return out;
  }, [marks, bySlug, thread.continuations]);

  const wrap = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const pan = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const [diam, setDiam] = useState(600);
  const [drawn, setDrawn] = useState(false);

  const apply = useCallback(() => {
    const D = wrap.current?.clientWidth ?? diam;
    pan.current.x = Math.min(0, Math.max(D - W, pan.current.x));
    pan.current.y = Math.min(0, Math.max(D - H, pan.current.y));
    if (field.current) field.current.style.transform = `translate3d(${pan.current.x}px, ${pan.current.y}px, 0)`;
  }, [W, H, diam]);

  const centerOn = useCallback(
    (x: number, y: number, smooth: boolean) => {
      const D = wrap.current?.clientWidth ?? diam;
      pan.current = { x: D / 2 - x, y: D / 2 - y };
      if (field.current) field.current.style.transition = smooth ? "transform 1.1s cubic-bezier(.3,.7,.2,1)" : "none";
      apply();
    },
    [apply, diam],
  );

  useEffect(() => {
    const measure = () => setDiam(wrap.current?.clientWidth ?? 600);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    setDrawn(false);
    const D = wrap.current?.clientWidth ?? diam;
    if (marks[0]) centerOn(marks[0].x + D * 0.18, marks[0].y, false);
    const t = setTimeout(() => setDrawn(true), 1300);
    return () => clearTimeout(t);
    // only a new look through the eyepiece re-centres and redraws; a resize shouldn't
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, thread.id]);

  useEffect(() => {
    if (panTo && bySlug[panTo]) centerOn(bySlug[panTo].x, bySlug[panTo].y, true);
  }, [panTo, bySlug, centerOn]);

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, px: pan.current.x, py: pan.current.y, moved: false };
    if (field.current) field.current.style.transition = "none";
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 5) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      pan.current = { x: d.px + dx, y: d.py + dy };
      apply();
    }
  };
  const onUp = () => {
    setTimeout(() => (drag.current = null), 0);
  };
  const onWheel = (e: React.WheelEvent) => {
    if (field.current) field.current.style.transition = "none";
    pan.current = { x: pan.current.x - e.deltaX, y: pan.current.y - e.deltaY };
    apply();
  };

  return (
    <div className="lab-lens-wrap">
      <div
        ref={wrap}
        className="lab-lens"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
      >
        <div key={focusKey} className="lab-focus">
          <div ref={field} className="lab-field-plane" style={{ width: W, height: H }}>
            <img src={FIELD.src} alt="" draggable={false} className={`lab-micro ${thread.stain}`} style={{ width: W, height: H }} />
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={drawn ? "lab-marks drawn" : "lab-marks"}>
              <defs>
                <filter id="lab-strand" x="-5%" y="-5%" width="110%" height="110%">
                  <feGaussianBlur stdDeviation="1.1" />
                </filter>
              </defs>
              {strands.map((s, k) => {
                const dry = 1 - s.t; // older strands have dried brown
                const col = `rgb(${Math.round(196 - dry * 80)}, ${Math.round(14 + dry * 20)}, ${Math.round(28 - dry * 6)})`;
                return (
                  <g key={k} style={{ ["--d" as string]: `${0.35 * s.i}s` }}>
                    <path d={s.d} pathLength={1} className="lab-strand glow" stroke={col} strokeWidth={s.strong ? 9 : 6} filter="url(#lab-strand)" />
                    <path d={s.d} pathLength={1} className="lab-strand" stroke={col} strokeWidth={s.strong ? 3.6 : 2.4} />
                    <path d={s.d} pathLength={1} className="lab-strand fibre" stroke={col} strokeWidth={0.9} transform="translate(2,3)" />
                  </g>
                );
              })}
              {marks.map((m) => (
                <g
                  key={m.slug}
                  className={reading === m.slug ? "lab-mark open" : "lab-mark"}
                  style={{ ["--d" as string]: `${0.35 * m.i}s` }}
                  onClick={() => {
                    if (!drag.current?.moved) onOpen(m.slug);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Read ${m.title}`}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onOpen(m.slug);
                  }}
                >
                  <circle cx={m.x} cy={m.y} r={62} fill="transparent" />
                  <path d={handCircle(m.x, m.y, 52, 1000 + m.i * 7919)} className="lab-ring" />
                  <text x={m.x + 70} y={m.y - 26} className="lab-title" rotate={m.rot} dy={m.dy}>
                    {m.title}
                  </text>
                  <text x={m.x + 72} y={m.y + 4} className="lab-date">
                    {m.date}
                    {m.time ? ` · ${m.time}` : ""}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
        <div className="lab-lens-shade" />
      </div>
    </div>
  );
}

function Reading({
  thread, slug, onClose, onGo,
}: {
  thread: LabThread;
  slug: string;
  onClose: () => void;
  onGo: (slug: string) => void;
}) {
  const i = thread.poems.findIndex((p) => p.slug === slug);
  const p = thread.poems[i];
  if (!p) return null;
  const prev = thread.poems[i - 1];
  const next = thread.poems[i + 1];
  return (
    <div className="lab-reading" role="dialog" aria-label={p.title}>
      <div className="lab-sheet">
        <div className="lab-sheet-head">
          <span>
            {thread.specimen} · {i + 1} / {thread.poems.length}
          </span>
          <button type="button" onClick={onClose}>
            BACK TO THE LENS
          </button>
        </div>
        <h3>{p.title}</h3>
        <div className="lab-sheet-date">
          {p.date}
          {p.time ? ` · ${p.time}` : ""}
        </div>
        <pre className="lab-poem">{p.body}</pre>
        <div className="lab-sheet-nav">
          {prev ? (
            <button type="button" onClick={() => onGo(prev.slug)}>
              ← {prev.title}
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button type="button" onClick={() => onGo(next.slug)}>
              {next.title} →
            </button>
          ) : (
            <span />
          )}
        </div>
      </div>
    </div>
  );
}

export default function LabScene({ threads }: { threads: LabThread[] }) {
  const fontsReady = useLabFonts();
  const slideTex = useSlideTextures(threads, fontsReady);
  const paper = usePaperTexture();

  const [mode, setMode] = useState<Mode>("bench");
  const [active, setActive] = useState<number | null>(null);
  const [blackout, setBlackout] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [showFinding, setShowFinding] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [panTo, setPanTo] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const pick = useCallback(
    (i: number) => {
      if (mode === "toScope" || mode === "lens") return;
      if (active !== i) setShowFinding(false);
      setActive(i);
      setMode("slide");
    },
    [mode, active],
  );

  const toBench = () => {
    clearTimers();
    setMode("bench");
    setActive(null);
    setShowFinding(false);
  };

  const examine = () => {
    clearTimers();
    setMode("toScope");
    setReading(null);
    later(() => setBlackout(true), 1900);
    later(() => {
      setMode("lens");
      setFocusKey((k) => k + 1);
      setBlackout(false);
    }, 2450);
    later(() => setShowFinding(true), 4400);
  };

  const leaveLens = () => {
    clearTimers();
    setReading(null);
    setBlackout(true);
    later(() => {
      setMode("slide");
      setBlackout(false);
    }, 450);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (reading) setReading(null);
      else if (mode === "lens") leaveLens();
      else if (mode === "slide") toBench();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const thread = active !== null ? threads[active] : null;

  return (
    <div className="lab-root">
      <style>{CSS}</style>
      <Canvas
        className="lab-canvas"
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 35, position: [0.7, 9, 10], near: 0.1, far: 80 }}
        onPointerMissed={() => {
          if (mode === "slide") toBench();
        }}
      >
        <color attach="background" args={["#0b0908"]} />
        <fog attach="fog" args={["#0b0908", 16, 40]} />
        <ambientLight intensity={0.1} color="#ffe8c8" />
        {/* cold spill from a window somewhere off to the right */}
        <directionalLight position={[9, 6, 3]} intensity={0.16} color="#8fa6c8" />
        <Lamp />
        <Bench paper={paper} />
        <Microscope />
        <Props />
        {threads.map((t, i) => (
          <Slide key={t.id} index={i} data={slideTex[i]} mode={mode} active={active} onPick={pick} />
        ))}
        <Dust />
        <Rig mode={mode} active={active} />
      </Canvas>

      <div className="lab-grain" aria-hidden="true" />
      <div className="lab-vignette" aria-hidden="true" />

      {/* keyboard and screen-reader way onto the bench */}
      <nav className="lab-sr" aria-label="Slides">
        {threads.map((t, i) => (
          <button key={t.id} type="button" onClick={() => pick(i)}>
            Slide {t.specimen}
          </button>
        ))}
      </nav>

      {mode === "bench" && <div className="lab-hint">pick a slide</div>}

      {mode === "slide" && thread && (
        <div className="lab-actions">
          <button type="button" onClick={toBench}>
            PUT IT BACK
          </button>
          <button type="button" className="primary" onClick={examine}>
            UNDER THE MICROSCOPE
          </button>
        </div>
      )}

      {mode === "lens" && thread && (
        <>
          <Lens thread={thread} focusKey={focusKey} onOpen={setReading} reading={reading} panTo={panTo} />
          <div className="lab-actions top">
            <button type="button" onClick={leaveLens}>
              ← LIFT YOUR EYE
            </button>
          </div>
          {!reading && <div className="lab-hint lens">drag to move the slide · tap a circled cell to read</div>}
        </>
      )}

      {thread && mode !== "bench" && (
        <div hidden={!!reading}>
          <SpecimenCard thread={thread} showFinding={showFinding} lens={mode === "lens"} />
        </div>
      )}

      {thread && reading && (
        <Reading
          thread={thread}
          slug={reading}
          onClose={() => setReading(null)}
          onGo={(s) => {
            setReading(s);
            setPanTo(s);
          }}
        />
      )}

      <div className={blackout ? "lab-black on" : "lab-black"} aria-hidden="true" />
      <div className="lab-credit">
        Slide and field photos: Coinmac, Reytan, Microrao · Wikimedia Commons · CC BY-SA
      </div>
    </div>
  );
}

const CSS = `
.lab-root { position: fixed; inset: 0; background: #0b0908; overflow: hidden; color: #f0d6a0; font-family: "Cutive Mono", "Courier New", monospace; touch-action: none; }
.lab-canvas { position: absolute !important; inset: 0; }
.lab-grain { position: absolute; inset: -50%; pointer-events: none; opacity: .13; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E");
  animation: lab-grain 1s steps(6) infinite; }
@keyframes lab-grain { 0%{transform:translate(0,0)} 20%{transform:translate(-3%,2%)} 40%{transform:translate(2%,-4%)} 60%{transform:translate(-4%,-1%)} 80%{transform:translate(3%,3%)} 100%{transform:translate(0,0)} }
.lab-vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 80% 75% at 45% 45%, transparent 50%, rgba(5,4,3,.72) 100%); }
.lab-black { position: absolute; inset: 0; background: #000; opacity: 0; pointer-events: none; transition: opacity .45s ease; z-index: 30; }
.lab-black.on { opacity: 1; }
.lab-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.lab-sr button:focus { position: fixed; left: 16px; top: 16px; width: auto; height: auto; clip: auto; }
.lab-hint { position: absolute; left: 50%; bottom: max(22px, env(safe-area-inset-bottom)); transform: translateX(-50%); font-size: 13px; letter-spacing: .18em; text-transform: uppercase; color: rgba(240,214,160,.55); pointer-events: none; white-space: nowrap; z-index: 12; }
.lab-actions { position: absolute; right: max(16px, env(safe-area-inset-right)); bottom: max(20px, env(safe-area-inset-bottom)); display: flex; gap: 10px; z-index: 12; flex-wrap: wrap; justify-content: flex-end; }
.lab-actions.top { top: max(16px, env(safe-area-inset-top)); bottom: auto; left: max(16px, env(safe-area-inset-left)); right: auto; }
.lab-actions button, .lab-sheet button { font-family: "Courier Prime", "Courier New", monospace; font-weight: 700; font-size: 13px; letter-spacing: .08em; background: rgba(11,9,8,.6); color: #f0d6a0; border: 1px solid rgba(240,214,160,.35); padding: 10px 14px; cursor: pointer; }
.lab-actions button.primary { background: #f0d6a0; color: #0b0908; border-color: #f0d6a0; }
.lab-actions button:focus-visible, .lab-sheet button:focus-visible { outline: 2px solid #f0d6a0; outline-offset: 3px; }

.lab-card { position: absolute; left: max(16px, env(safe-area-inset-left)); bottom: max(18px, env(safe-area-inset-bottom)); width: min(400px, calc(100vw - 32px)); z-index: 11;
  background: #f2eee4; color: #3f3c37; padding: 16px 22px 18px; transform: rotate(-1deg);
  box-shadow: 0 24px 30px -16px rgba(0,0,0,.95), inset 0 0 40px rgba(120,100,70,.08); font-family: "Courier Prime", "Courier New", monospace; animation: lab-card-in .7s cubic-bezier(.2,.8,.2,1) both; }
@keyframes lab-card-in { from { transform: translateY(40px) rotate(-3deg); opacity: 0 } to { transform: rotate(-1deg); opacity: 1 } }
.lab-card h2 { font-weight: 700; font-size: 15px; text-align: center; margin: 0 0 10px; letter-spacing: .04em; line-height: 1.5; color: #3f3c37; }
.lab-redact { position: relative; display: inline-block; color: transparent; user-select: none; }
.lab-redact::before { content: ""; position: absolute; inset: -.08em -.14em -.04em -.1em; background: #121114; transform: rotate(var(--r, -.6deg)); border-radius: 1px 3px 2px 1px; }
.lab-field { position: relative; display: flex; align-items: flex-end; gap: 4px; height: 40px; }
.lab-field .k { font-size: 12px; font-weight: 700; flex: none; line-height: 1; letter-spacing: .03em; }
.lab-field .line { flex: 1; border-bottom: 1.5px dotted #8c877b; margin-bottom: 3px; min-width: 0; }
.lab-field .v { position: absolute; left: var(--x); bottom: var(--y); font-size: 18px; white-space: nowrap; max-width: calc(100% - var(--x)); overflow: hidden; }
.lab-typed { font-family: "Cutive Mono", "Courier New", monospace; color: #2a2a2e; letter-spacing: .02em; }
.lab-typed.red { color: #a3161c; }
.lab-typed span { display: inline-block; min-width: .6em; }
.lab-caret { display: inline-block; width: .55em; border-bottom: 2px solid currentColor; opacity: .6; animation: lab-blink .9s steps(1) infinite; }
@keyframes lab-blink { 50% { opacity: 0 } }
@media (max-width: 700px) {
  .lab-card.lens { padding: 10px 16px 12px; }
  .lab-card.lens h2, .lab-card.lens .f-thread, .lab-card.lens .f-collected, .lab-card.lens .f-examined, .lab-card.lens .f-no { display: none; }
  .lab-card { width: min(360px, calc(100vw - 32px)); }
  .lab-actions { bottom: auto; top: max(16px, env(safe-area-inset-top)); }
}

.lab-lens-wrap { position: absolute; inset: 0; display: grid; place-items: center; z-index: 5; background: radial-gradient(circle at 50% 50%, #120f0c, #000 70%); }
@media (min-width: 1000px) { .lab-lens-wrap { padding-left: 400px; } .lab-lens { width: min(86vmin, calc(100vw - 460px), 820px); } }
.lab-lens { position: relative; width: min(86vmin, 820px); aspect-ratio: 1; max-width: 100%; border-radius: 50%; overflow: hidden; cursor: grab; touch-action: none; box-shadow: 0 0 0 2px #050404, 0 0 0 14px #0d0c0b, 0 0 60px 20px rgba(0,0,0,.9); }
.lab-lens:active { cursor: grabbing; }
.lab-focus { position: absolute; inset: 0; animation: lab-focus 2.1s cubic-bezier(.25,.8,.25,1) both; }
@keyframes lab-focus {
  0% { filter: blur(22px) brightness(.4); transform: scale(1.12); }
  50% { filter: blur(1.5px) brightness(1); transform: scale(1.01); }
  66% { filter: blur(5px); transform: scale(1.025); }
  100% { filter: blur(0); transform: scale(1); }
}
.lab-field-plane { position: absolute; left: 0; top: 0; will-change: transform; }
.lab-micro { position: absolute; inset: 0; user-select: none; pointer-events: none; }
.lab-micro.unstained { filter: sepia(.55) saturate(1.7) hue-rotate(-22deg) brightness(1.04) contrast(.95); }
.lab-lens-shade { position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle at 50% 50%, transparent 58%, rgba(0,0,0,.35) 75%, rgba(0,0,0,.92) 100%); }
.lab-marks { position: absolute; inset: 0; overflow: visible; }
.lab-strand { fill: none; stroke-linecap: round; stroke-dasharray: 1; stroke-dashoffset: 1; }
.lab-strand.glow { opacity: .55; }
.lab-strand.fibre { opacity: .5; }
.lab-marks.drawn .lab-strand { stroke-dashoffset: 0; transition: stroke-dashoffset 1.4s cubic-bezier(.5,0,.3,1) var(--d); }
.lab-mark { cursor: pointer; opacity: 0; }
.lab-marks.drawn .lab-mark { opacity: 1; transition: opacity .8s ease var(--d); }
.lab-ring { fill: none; stroke: #b3101c; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; opacity: .9; }
.lab-mark:hover .lab-ring, .lab-mark:focus .lab-ring, .lab-mark.open .lab-ring { stroke-width: 4.6; opacity: 1; }
.lab-mark:focus { outline: none; }
.lab-title { font-family: "Nothing You Could Do", cursive; font-size: 34px; fill: #1a1d2e; paint-order: stroke; stroke: rgba(240,235,228,.55); stroke-width: 5px; }
.lab-date { font-family: "Cutive Mono", monospace; font-size: 19px; fill: #2a2a2e; opacity: .8; paint-order: stroke; stroke: rgba(240,235,228,.5); stroke-width: 4px; }

.lab-reading { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); background: rgba(0,0,0,.45); animation: lab-fade .35s ease both; }
@keyframes lab-fade { from { opacity: 0 } }
.lab-sheet { touch-action: pan-y; width: min(600px, 100%); max-height: 86vh; overflow: auto; background: #f2eee4; color: #2a2a2e; padding: 22px clamp(18px, 5vw, 40px) 26px; transform: rotate(.6deg); box-shadow: 0 30px 40px -18px rgba(0,0,0,.95); animation: lab-sheet-in .5s cubic-bezier(.2,.8,.2,1) both; }
@keyframes lab-sheet-in { from { transform: translateY(50px) rotate(2deg); opacity: 0 } }
.lab-sheet-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .08em; color: #55524b; flex-wrap: wrap; }
.lab-sheet button { background: transparent; color: #2a2a2e; border-color: rgba(42,42,46,.35); font-size: 12px; padding: 8px 10px; }
.lab-sheet h3 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 21px; margin: 22px 0 4px; text-transform: uppercase; letter-spacing: .03em; }
.lab-sheet-date { font-size: 14px; color: #66625a; margin-bottom: 18px; }
.lab-poem { font-family: "Cutive Mono", "Courier New", monospace; font-size: 16px; line-height: 1.7; white-space: pre-wrap; margin: 0; }
.lab-sheet-nav { display: flex; justify-content: space-between; gap: 10px; margin-top: 26px; flex-wrap: wrap; }
.lab-credit { position: absolute; right: 12px; top: 8px; font-size: 10px; color: rgba(240,214,160,.28); z-index: 4; pointer-events: none; }
@media (max-width: 700px) { .lab-hint.lens { display: none; } .lab-credit { top: auto; bottom: 4px; right: 8px; } }
@media (prefers-reduced-motion: reduce) {
  .lab-grain, .lab-focus, .lab-card, .lab-sheet { animation: none; }
  .lab-marks.drawn .lab-strand, .lab-marks.drawn .lab-mark { transition: none; }
}
`;
