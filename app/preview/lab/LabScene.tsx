"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

// ── The after-hours lab, pass 2: a real room at real scale (metres).
// You sit at a big worn table under one lamp hanging from the ceiling —
// the only warm, familiar thing here. Behind the table a wall with a
// wired-glass window looks into the BSL-4 room (cold, flickering); the
// exit door is beside the window and the records room door is on the
// right wall. On the table: the slide box (left), the report on a
// clipboard (centre), the white-and-blue microscope and the typewriter
// (right).
//
// Desktop first. Hands, the game (assignment, clearance, filing reports
// at the typewriter) and the eyepiece's cell language come next. ──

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
  continuations: { from: string; to: string; why: string }[];
  poems: LabPoem[];
  card: { thread: string; collected: string; no: string };
}

export interface CatalogEntry {
  clue: string;
  finding: string;
  bsl: 1 | 2 | 3 | 4;
}

type View = "seat" | "box" | "slide" | "report" | "toScope" | "lens" | "typewriter";

const HAND = "Nothing You Could Do";
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Nothing+You+Could+Do&family=Cutive+Mono&family=Courier+Prime:wght@400;700&display=swap";
const M = "/preview-lab/models";
const TEX = "/preview-lab/tex";

// ── the room, in metres ──
const TABLE = { w: 2.2, d: 0.95, top: 0.76 };
const BACK_Z = -1.5; // wall behind the table
const WINDOW = { x0: -1.35, x1: 0.55, y0: 1.0, y1: 2.3 };
const EXIT = { x0: 0.95, x1: 2.15, h: 2.04 };
const RIGHT_X = 2.6;
const CEIL = 3;
const BOX = { x: -0.72, z: -0.08 };
const CLIP = { x: -0.02, z: 0.14 };
const SCOPE = { x: 0.36, z: -0.18, ry: -0.3 };
const TYPE = { x: 0.74, z: 0.04, ry: -0.5 };
const SLIDE = { w: 0.075, h: 0.025, t: 0.0012 };
const STAGE_Y = TABLE.top + 0.2; // the microscope's stage, measured off the model
const BSL_COLOR = { 1: "#3d7d4a", 2: "#c79a1d", 3: "#c25a17", 4: "#9b1520" } as const;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

// ── fonts: canvas textures need the handwriting face actually loaded ──
function useLabFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>("link[data-lab-fonts]");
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

// handwriting onto canvas: uneven spacing, letters allowed to crash, thin
// letters keep their room so they don't vanish
function drawHand(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, px: number): void {
  ctx.font = `${px}px "${HAND}"`;
  const chars = [...text];
  const gaps = chars.map((ch, i) => {
    const thin = /[Il1]/.test(ch) || /[Il1]/.test(chars[i - 1] ?? "");
    const p = Math.random();
    return i === 0 ? 0 : thin ? rand(0.02, 0.1) : p < 0.3 ? rand(-0.3, -0.14) : p > 0.85 ? rand(0.06, 0.2) : rand(-0.08, 0.04);
  });
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, w, i) => a + w + gaps[i] * px, 0);
  if (total > maxW) return drawHand(ctx, text, cx, cy, maxW, px * (maxW / total) * 0.98);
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

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

// one texture per slide in the box: a real smear photo, the clue in hand C
// on the frosted end, and a coloured BSL dot the way labs colour-code slides
function useSlideTextures(catalog: CatalogEntry[], threads: LabThread[], fontsReady: boolean) {
  const [tex, setTex] = useState<THREE.CanvasTexture[] | null>(null);
  useEffect(() => {
    if (!fontsReady) return;
    let alive = true;
    const made: THREE.CanvasTexture[] = [];
    (async () => {
      const photos = await Promise.all(["/preview-lab/slide-womb.jpg", "/preview-lab/slide-atone.jpg"].map(loadImage));
      const out = catalog.map((c, i) => {
        const t = threads.find((th) => th.specimen === c.clue);
        const cv = document.createElement("canvas");
        cv.width = 768;
        cv.height = 256;
        const ctx = cv.getContext("2d")!;
        // slides without examined material yet still carry a smear, from the two real photos
        const img = photos[(t?.stain === "stained" ? 1 : 0) ^ (t ? 0 : i % 2)];
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        drawHand(ctx, c.clue, cv.width * 0.125, cv.height * 0.56, cv.width * 0.2, cv.height * 0.2);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = BSL_COLOR[c.bsl];
        ctx.beginPath();
        ctx.arc(cv.width * 0.06, cv.height * 0.2, cv.height * 0.07, 0, Math.PI * 2);
        ctx.fill();
        const texture = new THREE.CanvasTexture(cv);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        made.push(texture);
        return texture;
      });
      if (alive) setTex(out);
    })();
    return () => {
      alive = false;
      made.forEach((m) => m.dispose());
    };
  }, [catalog, threads, fontsReady]);
  return tex;
}

function usePBR(name: string, repeat: [number, number], tint?: string) {
  return useMemo(() => {
    const tl = new THREE.TextureLoader();
    const set = (t: THREE.Texture, srgb: boolean) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
      t.anisotropy = 8;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };
    return new THREE.MeshStandardMaterial({
      map: set(tl.load(`${TEX}/${name}_diff.jpg`), true),
      normalMap: set(tl.load(`${TEX}/${name}_nor.jpg`), false),
      roughnessMap: set(tl.load(`${TEX}/${name}_rough.jpg`), false),
      color: tint ?? "#ffffff",
    });
  }, [name, repeat[0], repeat[1], tint]); // eslint-disable-line react-hooks/exhaustive-deps
}

// place a loaded model by its bounding box: scaled, then its bottom-centre
// (or top-centre) moved to `at`
function useFitted(url: string, opts: { scale?: number; height?: number; anchor?: "bottom" | "top"; shadows?: boolean }) {
  const gltf = useGLTF(url);
  return useMemo(() => {
    const root = gltf.scene.clone(true);
    const wrap = new THREE.Group();
    wrap.add(root);
    const box0 = new THREE.Box3().setFromObject(root);
    const size0 = box0.getSize(new THREE.Vector3());
    const s = opts.height ? opts.height / size0.y : opts.scale ?? 1;
    root.scale.setScalar(s);
    const box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, opts.anchor === "top" ? -box.max.y : -box.min.y, -c.z);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = opts.shadows !== false;
        m.receiveShadow = true;
      }
    });
    return wrap;
  }, [gltf, opts.scale, opts.height, opts.anchor, opts.shadows]);
}

// ── camera: seated framings, damped glide, breathing, head turn ──
const FRAMES: Record<Exclude<View, "slide">, { pos: [number, number, number]; look: [number, number, number]; rate: number }> = {
  seat: { pos: [0, 1.26, 1.02], look: [0, 0.86, -0.4], rate: 1.6 },
  box: { pos: [-0.66, 1.08, 0.34], look: [-0.72, 0.8, -0.08], rate: 1.9 },
  report: { pos: [-0.02, 1.2, 0.36], look: [-0.02, 0.76, 0.1], rate: 1.8 },
  toScope: { pos: [SCOPE.x + 0.03, 1.36, SCOPE.z + 0.2], look: [SCOPE.x, 1.12, SCOPE.z - 0.02], rate: 1.3 },
  lens: { pos: [SCOPE.x + 0.03, 1.33, SCOPE.z + 0.16], look: [SCOPE.x, 1.12, SCOPE.z - 0.02], rate: 1.3 },
  typewriter: { pos: [0.6, 1.08, 0.52], look: [0.74, 0.82, 0.02], rate: 1.8 },
};

function Rig({ view }: { view: View }) {
  const { camera } = useThree();
  const look = useRef(new THREE.Vector3(...FRAMES.seat.look));
  const gp = useRef(new THREE.Vector3());
  const gl = useRef(new THREE.Vector3());
  const reduced = useRef(false);
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  useFrame((state, dt) => {
    const f = view === "slide" ? { pos: [-0.62, 1.12, 0.5] as const, look: [-0.6, 0.98, 0.1] as const, rate: 1.8 } : FRAMES[view];
    gp.current.set(f.pos[0], f.pos[1], f.pos[2]);
    gl.current.set(f.look[0], f.look[1], f.look[2]);
    if (view === "seat") {
      // turn your head toward wherever you point: enough to see both doors
      gl.current.x += state.pointer.x * 1.15;
      gl.current.y += state.pointer.y * 0.45;
      gp.current.x += state.pointer.x * 0.06;
    }
    if (!reduced.current) {
      const t = state.clock.elapsedTime;
      const a = view === "seat" ? 1 : view === "lens" ? 0 : 0.35;
      gp.current.x += (Math.sin(t * 0.37) * 0.006 + Math.sin(t * 0.91) * 0.002) * a;
      gp.current.y += (Math.sin(t * 0.25) * 0.008 + Math.sin(t * 1.3) * 0.0015) * a; // breathing
      gp.current.z += Math.sin(t * 0.29) * 0.004 * a;
    }
    const k = reduced.current ? 1 : damp(f.rate, dt);
    camera.position.lerp(gp.current, k);
    look.current.lerp(gl.current, k);
    camera.lookAt(look.current);
  });
  return null;
}

// ── the room shell ──
function Room() {
  const floor = usePBR("old_linoleum_flooring_01", [4, 4]);
  const wall = usePBR("painted_concrete", [3, 1.5], "#8f9893");
  const tile = usePBR("square_tiled_wall", [7, 3.5], "#e9efee");
  const ceil = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2b2d2c", roughness: 0.95 }), []);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6d7375", metalness: 0.8, roughness: 0.38 }), []);
  const T = 0.15; // wall thickness
  const wz = BACK_Z;
  // the back wall, built around the window and the exit door openings
  const pieces: [number, number, number, number][] = [
    // x0, x1, y0, y1
    [-3, WINDOW.x0, 0, CEIL],
    [WINDOW.x0, WINDOW.x1, 0, WINDOW.y0],
    [WINDOW.x0, WINDOW.x1, WINDOW.y1, CEIL],
    [WINDOW.x1, EXIT.x0, 0, CEIL],
    [EXIT.x0, EXIT.x1, EXIT.h, CEIL],
    [EXIT.x1, 3, 0, CEIL],
  ];
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]} material={floor}>
        <planeGeometry args={[6, 5]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, 0.5]} material={ceil}>
        <planeGeometry args={[6, 5]} />
      </mesh>
      {pieces.map(([x0, x1, y0, y1], i) => (
        <mesh key={i} receiveShadow castShadow material={wall} position={[(x0 + x1) / 2, (y0 + y1) / 2, wz]}>
          <boxGeometry args={[x1 - x0, y1 - y0, T]} />
        </mesh>
      ))}
      {/* side walls */}
      <mesh receiveShadow material={wall} position={[RIGHT_X, CEIL / 2, 0.5]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[4, CEIL]} />
      </mesh>
      <mesh receiveShadow material={wall} position={[-RIGHT_X, CEIL / 2, 0.5]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[4, CEIL]} />
      </mesh>
      {/* window frame: heavy steel, the glass is held, not shown off */}
      {[
        [WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y0 + 0.05],
        [WINDOW.x0, WINDOW.x1, WINDOW.y1 - 0.05, WINDOW.y1],
        [WINDOW.x0, WINDOW.x0 + 0.05, WINDOW.y0, WINDOW.y1],
        [WINDOW.x1 - 0.05, WINDOW.x1, WINDOW.y0, WINDOW.y1],
        [(WINDOW.x0 + WINDOW.x1) / 2 - 0.025, (WINDOW.x0 + WINDOW.x1) / 2 + 0.025, WINDOW.y0, WINDOW.y1],
      ].map(([x0, x1, y0, y1], i) => (
        <mesh key={i} castShadow material={steel} position={[(x0 + x1) / 2, (y0 + y1) / 2, wz + 0.02]}>
          <boxGeometry args={[x1 - x0, y1 - y0, T + 0.04]} />
        </mesh>
      ))}
      <WiredGlass />
      <Bsl4Room tile={tile} floor={floor} />
    </group>
  );
}

// security glass with the wire mesh cast inside it
function WiredGlass() {
  const { glass, mesh } = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const ctx = cv.getContext("2d")!;
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = "rgba(48,52,54,0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 1.5);
    ctx.lineTo(64, 1.5);
    ctx.moveTo(1.5, 0);
    ctx.lineTo(1.5, 64);
    ctx.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((WINDOW.x1 - WINDOW.x0) / 0.026, (WINDOW.y1 - WINDOW.y0) / 0.026);
    t.anisotropy = 8;
    return {
      glass: new THREE.MeshStandardMaterial({ color: "#a9bdb6", transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0.1, depthWrite: false }),
      mesh: new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, metalness: 0.6, roughness: 0.45, color: "#ffffff", side: THREE.DoubleSide }),
    };
  }, []);
  const w = WINDOW.x1 - WINDOW.x0;
  const h = WINDOW.y1 - WINDOW.y0;
  const c: [number, number, number] = [(WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, BACK_Z];
  return (
    <group>
      <mesh material={mesh} position={c}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh material={glass} position={[c[0], c[1], c[2] + 0.012]}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh material={glass} position={[c[0], c[1], c[2] - 0.012]}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
}

// behind the glass: cold, tiled, flickering, and out of reach
function Bsl4Room({ tile, floor }: { tile: THREE.Material; floor: THREE.Material }) {
  const tubes = useFitted(`${M}/mounted_fluorescent_lights/mounted_fluorescent_lights_1k.gltf`, { scale: 1.6, shadows: false });
  const mask = useFitted(`${M}/old_gas_mask/old_gas_mask_1k.gltf`, { height: 0.85, anchor: "top" });
  const light = useRef<THREE.PointLight>(null);
  const light2 = useRef<THREE.PointLight>(null);
  const glow = useMemo(() => {
    const mats: THREE.MeshStandardMaterial[] = [];
    tubes.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.emissive = new THREE.Color("#dfeeff");
        mat.emissiveIntensity = 1.6;
        m.material = mat;
        mats.push(mat);
      }
    });
    return mats;
  }, [tubes]);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#9aa3a6", metalness: 0.85, roughness: 0.3 }), []);
  const caseGlass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#cfe0e4", transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }), []);
  // fluorescent flicker: mostly steady, now and then a stutter
  const state = useRef({ next: 2, until: 0 });
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = state.current;
    if (t > s.next) {
      s.until = t + rand(0.15, 0.7);
      s.next = t + rand(2.5, 8);
    }
    const on = t < s.until ? (Math.random() < 0.45 ? 0.15 : 1) : 1;
    if (light.current) light.current.intensity = 5.5 * on;
    if (light2.current) light2.current.intensity = 3 * (t < s.until ? 1 : 1);
    glow.forEach((m) => (m.emissiveIntensity = 1.6 * on));
  });
  const z0 = BACK_Z - 0.08;
  const D = 3.2;
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, z0 - D / 2]} material={floor}>
        <planeGeometry args={[6, D]} />
      </mesh>
      <mesh material={tile} position={[0, CEIL / 2, z0 - D]}>
        <planeGeometry args={[6, CEIL]} />
      </mesh>
      <mesh material={tile} position={[-2.2, CEIL / 2, z0 - D / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[D, CEIL]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL - 0.01, z0 - D / 2]}>
        <planeGeometry args={[6, D]} />
        <meshStandardMaterial color="#c9d2d2" roughness={0.9} />
      </mesh>
      <primitive object={tubes} position={[-0.4, CEIL - 0.05, z0 - 1.4]} rotation={[Math.PI, 0, 0]} />
      <pointLight ref={light} position={[-0.4, CEIL - 0.3, z0 - 1.4]} color="#d9e8ff" intensity={5.5} distance={7} decay={1.6} />
      <pointLight ref={light2} position={[0.4, 1.6, z0 - 0.6]} color="#9fb6d6" intensity={0} distance={4} decay={2} />
      {/* the second bench, and the locked case on it */}
      <group position={[-0.5, 0, z0 - 1.7]}>
        <mesh castShadow receiveShadow material={steel} position={[0, 0.88, 0]}>
          <boxGeometry args={[1.8, 0.04, 0.7]} />
        </mesh>
        {[-0.85, 0.85].map((x) =>
          [-0.3, 0.3].map((z) => (
            <mesh key={`${x}${z}`} castShadow material={steel} position={[x, 0.44, z]}>
              <boxGeometry args={[0.04, 0.88, 0.04]} />
            </mesh>
          )),
        )}
        <mesh castShadow material={steel} position={[0.25, 0.9 + 0.005, 0]}>
          <boxGeometry args={[0.7, 0.01, 0.4]} />
        </mesh>
        <mesh material={caseGlass} position={[0.25, 0.9 + 0.17, 0]}>
          <boxGeometry args={[0.68, 0.32, 0.38]} />
        </mesh>
        <mesh material={steel} position={[0.25, 0.9 + 0.33, 0]}>
          <boxGeometry args={[0.7, 0.012, 0.4]} />
        </mesh>
      </group>
      <primitive object={mask} position={[0.9, 2.05, z0 - D + 0.06]} />
    </group>
  );
}

// ── the table and what's on it ──
function Table() {
  const wood = usePBR("wood_table_worn", [1.4, 0.6]);
  const legs = usePBR("wood_table_worn", [0.2, 1]);
  const { w, d, top } = TABLE;
  return (
    <group>
      <mesh castShadow receiveShadow material={wood} position={[0, top - 0.025, 0]}>
        <boxGeometry args={[w, 0.05, d]} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} castShadow receiveShadow material={legs} position={[sx * (w / 2 - 0.08), (top - 0.05) / 2, sz * (d / 2 - 0.08)]}>
            <boxGeometry args={[0.07, top - 0.05, 0.07]} />
          </mesh>
        )),
      )}
      <mesh castShadow material={legs} position={[0, top - 0.11, -(d / 2 - 0.08)]}>
        <boxGeometry args={[w - 0.2, 0.1, 0.025]} />
      </mesh>
    </group>
  );
}

function HangingLamp({ low }: { low: boolean }) {
  const lamp = useFitted(`${M}/hanging_industrial_lamp/hanging_industrial_lamp_1k.gltf`, { height: 1.35, anchor: "top", shadows: false });
  const g = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.05, TABLE.top, 0.02);
    return o;
  }, []);
  // swaying a hair on its chain; lowering toward the report when you read
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const goal = low ? -0.42 : 0;
    g.current.position.y += (goal - g.current.position.y) * damp(1.4, dt);
    g.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.004;
    if (spot.current) spot.current.intensity = (low ? 5.2 : 7.5) * (1 + Math.sin(clock.elapsedTime * 23) * 0.004);
  });
  return (
    <group ref={g}>
      <group position={[-0.05, CEIL + 0.6, 0.02]}>
        <primitive object={lamp} />
      </group>
      <primitive object={target} />
      <spotLight
        ref={spot}
        position={[-0.05, CEIL + 0.6 - 1.28, 0.02]}
        target={target}
        angle={1.05}
        penumbra={0.85}
        intensity={7.5}
        decay={2}
        distance={6}
        color="#ffd7a0"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />
      <pointLight position={[-0.05, CEIL + 0.6 - 1.2, 0.02]} intensity={0.35} distance={3} decay={2} color="#ffcf91" />
    </group>
  );
}

function Microscope({ onPick, hot }: { onPick: () => void; hot: boolean }) {
  const scope = useFitted(`${M}/microscope/microscope.gltf`, { scale: 1 });
  return (
    <group position={[SCOPE.x, TABLE.top, SCOPE.z]} rotation={[0, SCOPE.ry, 0]}>
      <primitive object={scope} onClick={hot ? (e: ThreeEvent<MouseEvent>) => (e.stopPropagation(), onPick()) : undefined} />
    </group>
  );
}

function Typewriter({ onPick }: { onPick: () => void }) {
  const tw = useFitted(`${M}/typewriter.glb`, { scale: 0.036 });
  return (
    <group position={[TYPE.x, TABLE.top, TYPE.z]} rotation={[0, TYPE.ry, 0]}>
      <primitive object={tw} onClick={(e: ThreeEvent<MouseEvent>) => (e.stopPropagation(), onPick())} />
      {/* a sheet waiting in the platen */}
      <mesh position={[0, 0.17, -0.07]} rotation={[-0.25, 0, 0]}>
        <planeGeometry args={[0.2, 0.2]} />
        <meshStandardMaterial color="#efe9dc" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Clipboard({ onPick, paper }: { onPick: () => void; paper: THREE.Texture | null }) {
  const clip = useFitted(`${M}/clipboard/clipboard_1k.gltf`, { scale: 1 });
  return (
    <group position={[CLIP.x, TABLE.top, CLIP.z]} rotation={[0, 0.06, 0]} onClick={(e: ThreeEvent<MouseEvent>) => (e.stopPropagation(), onPick())}>
      <primitive object={clip} />
      <mesh position={[0, 0.0135, 0.012]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.2, 0.28]} />
        <meshStandardMaterial map={paper} color={paper ? "#ffffff" : "#efe9dc"} roughness={0.92} />
      </mesh>
    </group>
  );
}

function Pens() {
  const gltf = useGLTF(`${M}/stationery_supplies/stationery_supplies_1k.gltf`);
  const group = useMemo(() => {
    // the model is a display stack; keep the cup upright and lay the pens down loose
    const g = new THREE.Group();
    const src = gltf.scene.clone(true);
    const parts = [...src.children];
    let k = 0;
    for (const part of parts) {
      part.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
      });
      const box = new THREE.Box3().setFromObject(part);
      const c = box.getCenter(new THREE.Vector3());
      part.position.sub(c);
      const holder = new THREE.Group();
      holder.add(part);
      const h = box.max.y - box.min.y;
      if (/pencilcup/.test(part.name)) {
        holder.position.set(0, h / 2, 0);
      } else {
        holder.position.set(0.05 + rand(-0.03, 0.06), (box.max.z - box.min.z) / 2 + 0.0005, 0.06 + k * 0.026 + rand(-0.006, 0.006));
        holder.rotation.set(0, rand(-0.5, 0.5), 0);
        k++;
      }
      g.add(holder);
    }
    return g;
  }, [gltf]);
  return <primitive object={group} position={[-0.34, TABLE.top, -0.3]} rotation={[0, 0.5, 0]} />;
}

function Mug() {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d9d3c7", roughness: 0.5 }), []);
  return (
    <group position={[-0.38, TABLE.top, 0.26]}>
      <mesh castShadow receiveShadow material={mat} position={[0, 0.048, 0]}>
        <cylinderGeometry args={[0.042, 0.038, 0.096, 32]} />
      </mesh>
      <mesh position={[0, 0.088, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.038, 32]} />
        <meshStandardMaterial color="#1a0e07" roughness={0.1} />
      </mesh>
      <mesh castShadow material={mat} position={[0.047, 0.05, 0]}>
        <torusGeometry args={[0.02, 0.006, 12, 24]} />
      </mesh>
    </group>
  );
}

// the exit: the heavy door ahead, with the ID badge of whoever was here before
function ExitDoor({ onHover }: { onHover: (label: string | null) => void }) {
  const door = useFitted(`${M}/door.glb`, { height: EXIT.h });
  return (
    <group
      position={[(EXIT.x0 + EXIT.x1) / 2, 0, BACK_Z + 0.02]}
      onPointerOver={(e) => (e.stopPropagation(), onHover("EXIT"))}
      onPointerOut={() => onHover(null)}
    >
      <primitive object={door} />
      <ExitSign />
      {/* the badge on its hook, beside the door */}
      <group position={[-(EXIT.x1 - EXIT.x0) / 2 - 0.16, 1.45, 0.09]}>
        <mesh>
          <cylinderGeometry args={[0.004, 0.004, 0.03, 8]} />
          <meshStandardMaterial color="#888" metalness={1} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.08, 0.004]}>
          <boxGeometry args={[0.055, 0.085, 0.002]} />
          <meshStandardMaterial color="#e4dfd2" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function ExitSign() {
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 160;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#0d4a22";
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = "#d9ffe4";
    ctx.font = `700 104px "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("EXIT", 256, 86);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const flick = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (flick.current) flick.current.intensity = 0.55 + Math.sin(clock.elapsedTime * 50) * 0.01;
  });
  return (
    <group position={[0, EXIT.h + 0.2, 0.06]}>
      <mesh>
        <boxGeometry args={[0.36, 0.13, 0.05]} />
        <meshStandardMaterial color="#d8d8d2" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.026]}>
        <planeGeometry args={[0.32, 0.1]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      {/* the sign's own green spill, and a work light washing the door */}
      <pointLight ref={flick} position={[0, -0.12, 0.25]} color="#5dff8a" intensity={0.55} distance={2.4} decay={2} />
      <spotLight position={[0, 0.25, 0.9]} angle={0.5} penumbra={0.7} intensity={1.6} distance={4} decay={2} color="#cfd8e0" />
    </group>
  );
}

function RecordsDoor({ onHover, fontsReady }: { onHover: (label: string | null) => void; fontsReady: boolean }) {
  const { plaque, wood } = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 128;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#e8e2d4";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#3f3c37";
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 108);
    ctx.fillStyle = "#3f3c37";
    ctx.font = `700 58px "Courier Prime", "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = "10px";
    ctx.fillText("RECORDS", 262, 68);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return { plaque: t, wood: new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 0.7 }) };
  }, [fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group
      position={[RIGHT_X - 0.03, 0, -0.55]}
      rotation={[0, -Math.PI / 2, 0]}
      onPointerOver={(e) => (e.stopPropagation(), onHover("RECORDS"))}
      onPointerOut={() => onHover(null)}
    >
      <mesh castShadow receiveShadow material={wood} position={[0, 1.02, 0]}>
        <boxGeometry args={[0.9, 2.04, 0.05]} />
      </mesh>
      <mesh position={[0, 1.55, 0.027]}>
        <planeGeometry args={[0.32, 0.08]} />
        <meshStandardMaterial map={plaque} roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh position={[0.36, 1.0, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.05, 16]} />
        <meshStandardMaterial color="#b49a6a" metalness={1} roughness={0.35} />
      </mesh>
    </group>
  );
}

// ── the slide box: lid open, slides standing in their slots, clue up ──
function SlideBox({
  catalog, textures, threads, view, picked, onOpenBox, onPick, onHover,
}: {
  catalog: CatalogEntry[];
  textures: THREE.CanvasTexture[] | null;
  threads: LabThread[];
  view: View;
  picked: number | null;
  onOpenBox: () => void;
  onPick: (catalogIndex: number) => void;
  onHover: (label: string | null) => void;
}) {
  const wood = usePBR("wood_table_worn", [0.3, 0.12], "#8a6a52");
  const inner = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3b2a1c", roughness: 0.9 }), []);
  // solid, not transparent: 28 see-through slides re-sort every frame while the camera breathes, and flicker
  const edge = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b9c9c3", roughness: 0.12, metalness: 0.05 }), []);
  const L = 0.3, Dp = 0.09, H = 0.045;
  const n = catalog.length;
  const pitch = (L - 0.02) / n;
  return (
    <group position={[BOX.x, TABLE.top, BOX.z]} rotation={[0, 0.12, 0]}>
      <group onClick={(e: ThreeEvent<MouseEvent>) => { if (view === "seat") { e.stopPropagation(); onOpenBox(); } }}>
        <mesh castShadow receiveShadow material={wood} position={[0, 0.004, 0]}>
          <boxGeometry args={[L + 0.016, 0.008, Dp + 0.016]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`l${s}`} castShadow receiveShadow material={wood} position={[0, H / 2, s * (Dp / 2 + 0.004)]}>
            <boxGeometry args={[L + 0.016, H, 0.008]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={`e${s}`} castShadow receiveShadow material={wood} position={[s * (L / 2 + 0.004), H / 2, 0]}>
            <boxGeometry args={[0.008, H, Dp]} />
          </mesh>
        ))}
        <mesh material={inner} position={[0, 0.0085, 0]}>
          <boxGeometry args={[L, 0.001, Dp]} />
        </mesh>
        {/* lid, open and leaning back */}
        <group position={[0, H, -(Dp / 2 + 0.008)]} rotation={[-1.95, 0, 0]}>
          <mesh castShadow receiveShadow material={wood} position={[0, 0, Dp / 2 + 0.008]}>
            <boxGeometry args={[L + 0.016, 0.008, Dp + 0.016]} />
          </mesh>
        </group>
      </group>
      {catalog.map((c, i) => (
        <BoxSlide
          key={c.clue}
          index={i}
          x={-L / 2 + 0.01 + pitch * (i + 0.5)}
          texture={textures?.[i] ?? null}
          edge={edge}
          live={threads.some((t) => t.specimen === c.clue)}
          view={view}
          picked={picked === i}
          onPick={onPick}
          onHover={(on) => onHover(on ? `${c.clue} · BSL-${c.bsl}${threads.some((t) => t.specimen === c.clue) ? "" : " · not assigned"}` : null)}
        />
      ))}
    </group>
  );
}

function BoxSlide({
  index, x, texture, edge, live, view, picked, onPick, onHover,
}: {
  index: number;
  x: number;
  texture: THREE.CanvasTexture | null;
  edge: THREE.Material;
  live: boolean;
  view: View;
  picked: boolean;
  onPick: (i: number) => void;
  onHover: (on: boolean) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const face = useMemo(() => new THREE.MeshStandardMaterial({ map: texture, roughness: 0.3, color: texture ? "#ffffff" : "#d9dcd6" }), [texture]);
  const mats = useMemo(() => [edge, edge, face, edge, edge, edge], [edge, face]);
  // standing on its short end in the slot, frosted end up, leaning back a touch
  const home = useMemo(() => ({ p: new THREE.Vector3(x, 0.009 + SLIDE.w / 2, 0), r: new THREE.Euler(0, Math.PI / 2, Math.PI / 2 - 0.14), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, Math.PI / 2 - 0.14)) }), [x]);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), o: new THREE.Object3D(), fwd: new THREE.Vector3(), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2) }), []);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g || !g.parent) return;
    const held = picked && (view === "slide" || view === "report");
    const staged = picked && (view === "toScope" || view === "lens");
    if (held || staged) {
      const { p, q, pq, o, fwd, turn } = tmp;
      if (held) {
        // held up in front of your eyes, face toward you, a little below centre
        const cam = state.camera;
        cam.getWorldDirection(fwd);
        p.copy(cam.position).addScaledVector(fwd, 0.24);
        p.y -= 0.035;
        o.position.copy(p);
        o.lookAt(cam.position);
        q.copy(o.quaternion).multiply(turn);
      } else {
        // flat on the microscope's stage, under the objective
        p.set(SCOPE.x + 0.01, STAGE_Y + 0.002, SCOPE.z + 0.03);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), SCOPE.ry);
      }
      g.parent.updateWorldMatrix(true, false);
      g.parent.worldToLocal(p);
      g.parent.getWorldQuaternion(pq);
      q.premultiply(pq.invert());
      const k = damp(held ? 3.6 : 2.4, dt);
      g.position.lerp(p, k);
      g.quaternion.slerp(q, k);
      return;
    }
    const lift = hover && view === "box" ? 0.022 : 0;
    const k = damp(4, dt);
    tmp.p.copy(home.p);
    tmp.p.y += lift;
    g.position.lerp(tmp.p, k);
    g.quaternion.slerp(home.q, k);
  });
  return (
    <group ref={ref} position={home.p} rotation={home.r}>
      <mesh
        castShadow
        material={mats}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (view !== "box") return;
          e.stopPropagation();
          onPick(index);
        }}
        onPointerOver={(e) => {
          if (view !== "box") return;
          e.stopPropagation();
          setHover(true);
          onHover(true);
          document.body.style.cursor = live ? "pointer" : "not-allowed";
        }}
        onPointerOut={() => {
          setHover(false);
          onHover(false);
          document.body.style.cursor = "";
        }}
      >
        <boxGeometry args={[SLIDE.w, SLIDE.t, SLIDE.h]} />
      </mesh>
    </group>
  );
}

// the report as a texture on the clipboard: readable up close in the DOM,
// but it should look like the same paper on the table
function useReportTexture(thread: LabThread | null, catalog: CatalogEntry[], fontsReady: boolean, examined: boolean) {
  return useMemo(() => {
    if (!fontsReady || typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    cv.width = 700;
    cv.height = 980;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#efe9dc";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#3f3c37";
    ctx.font = `700 30px "Courier Prime", monospace`;
    ctx.textAlign = "center";
    ctx.fillText("EXAMINATION REPORT", 350, 80);
    ctx.font = `700 20px "Courier Prime", monospace`;
    ctx.fillText(thread ? "PRELIMINARY" : "NO SPECIMEN ASSIGNED", 350, 116);
    ctx.textAlign = "left";
    if (thread) {
      const bsl = catalog.find((c) => c.clue === thread.specimen)?.bsl ?? 1;
      const rows: [string, string][] = [
        ["SPECIMEN", thread.specimen],
        ["FINDING", examined ? thread.finding : "pending"],
        ["CLEARANCE", `BSL-${bsl}`],
        ["THREAD", thread.card.thread],
      ];
      rows.forEach(([k, v], i) => {
        const y = 200 + i * 60;
        ctx.fillStyle = "#3f3c37";
        ctx.font = `700 20px "Courier Prime", monospace`;
        ctx.fillText(k, 50, y);
        ctx.fillStyle = k === "FINDING" && examined ? "#a3161c" : "#2a2a2e";
        ctx.font = `26px "Cutive Mono", monospace`;
        ctx.fillText(v, 230, y - 6);
      });
      ctx.font = `20px "Cutive Mono", monospace`;
      ctx.fillStyle = "#2a2a2e";
      thread.poems.slice(0, 14).forEach((p, i) => ctx.fillText(`${String(i + 1).padStart(2, "0")}  ${p.date}  ${p.title}`.slice(0, 52), 50, 470 + i * 32));
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [thread, catalog, fontsReady, examined]);
}

function Dust() {
  const { geo, seeds } = useMemo(() => {
    const n = 160;
    const pos = new Float32Array(n * 3);
    const seeds = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // inside the lamp's cone only, so motes read as lit dust
      const h = rand(TABLE.top + 0.05, 2.3);
      const f = (h - TABLE.top) / 1.6;
      pos[i * 3] = -0.05 + rand(-0.9, 0.9) * (1 - f * 0.7);
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = rand(-0.6, 0.6) * (1 - f * 0.7);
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
      p.array[i * 3] += Math.sin(t * 0.2 + s) * 0.00012;
      p.array[i * 3 + 1] += (0.004 + Math.sin(s) * 0.002) * dt;
      p.array[i * 3 + 2] += Math.cos(t * 0.17 + s) * 0.0001;
      if (p.array[i * 3 + 1] > 2.3) p.array[i * 3 + 1] = TABLE.top + 0.05;
    }
    p.needsUpdate = true;
  });
  return (
    <points geometry={geo}>
      <pointsMaterial color="#ffe1ad" size={0.0025} transparent opacity={0.5} depthWrite={false} sizeAttenuation />
    </points>
  );
}

// typed onto the form: uneven ribbon ink, keys that sit high or low, the
// odd double strike (fixed per text so it doesn't shimmer on re-render)
function Struck({ text, red }: { text: string; red?: boolean }) {
  const strikes = useMemo(
    () =>
      [...text].map(() => ({
        opacity: rand(0.5, 0.92),
        transform: `translate(${rand(-0.6, 0.6).toFixed(2)}px, ${rand(-1.4, 1.4).toFixed(2)}px)`,
        textShadow: Math.random() < 0.12 ? `${rand(0.4, 0.9).toFixed(2)}px 0 0 currentColor` : undefined,
      })),
    [text],
  );
  return (
    <span className={red ? "lab-typed red" : "lab-typed"}>
      {[...text].map((ch, i) => (
        <span key={i} style={strikes[i]}>{ch === " " ? "\u00a0" : ch}</span>
      ))}
    </span>
  );
}

// ── paper: the full report, readable ──
function Report({
  thread, catalog, examined, onRead, onScope, onClose,
}: {
  thread: LabThread | null;
  catalog: CatalogEntry[];
  examined: boolean;
  onRead: (slug: string) => void;
  onScope: () => void;
  onClose: () => void;
}) {
  if (!thread) {
    return (
      <div className="lab-report-wrap">
        <div className="lab-report">
          <div className="lab-report-head">
            <h2>EXAMINATION REPORT</h2>
            <button type="button" onClick={onClose}>PUT IT DOWN</button>
          </div>
          <p className="lab-report-empty">No specimen assigned. Take a slide from the box.</p>
        </div>
      </div>
    );
  }
  const bsl = catalog.find((c) => c.clue === thread.specimen)?.bsl ?? 1;
  const first = thread.poems[0];
  const last = thread.poems[thread.poems.length - 1];
  const title = (slug: string) => thread.poems.find((p) => p.slug === slug)?.title ?? slug;
  return (
    <div className="lab-report-wrap">
      <div className="lab-report" role="dialog" aria-label={`Report on ${thread.specimen}`}>
        <div className="lab-report-head">
          <h2>PRELIMINARY REPORT</h2>
          <span className="lab-stamp" style={{ color: BSL_COLOR[bsl], borderColor: BSL_COLOR[bsl] }}>BSL-{bsl}</span>
        </div>
        <div className="lab-report-fields">
          {[
            { k: "SPECIMEN", v: thread.specimen, x: "24%", y: "12px" },
            { k: "FINDING", v: examined ? thread.finding : "", x: "21%", y: "8px", red: true },
            { k: "THREAD", v: thread.card.thread, x: "15%", y: "15px" },
            { k: "COLLECTED", v: thread.card.collected, x: "6%", y: "17px" },
            { k: "NO.", v: thread.card.no, x: "10%", y: "13px" },
          ].map((r) => (
            <div className="lab-field" key={r.k}>
              <span className="k">{r.k}</span>
              <span className="line" />
              <span className="v" style={{ ["--x" as string]: r.x, ["--y" as string]: r.y }}>
                <Struck text={r.v} red={r.red} />
              </span>
            </div>
          ))}
        </div>
        <h3>EVIDENCE</h3>
        <ol className="lab-evidence">
          {thread.poems.map((p, i) => (
            <li key={p.slug}>
              <button type="button" onClick={() => onRead(p.slug)}>
                <span className="n">{String(i + 1).padStart(2, "0")}</span>
                <span className="d">{p.date}{p.time ? ` ${p.time}` : ""}</span>
                <span className="t">{p.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <h3>OBSERVATIONS</h3>
        <ul className="lab-obs">
          <li>Earliest sample: “{first?.title}”, {first?.date}. Most recent: “{last?.title}”, {last?.date}.</li>
          {thread.continuations.map((c) => (
            <li key={c.from + c.to}>
              Continuation: “{title(c.from)}” → “{title(c.to)}”. {c.why}.
            </li>
          ))}
          {thread.continuations.length === 0 && <li>No direct continuations recorded. Examine under the microscope.</li>}
        </ul>
        <div className="lab-report-actions">
          <button type="button" onClick={onClose}>PUT IT DOWN</button>
          <button type="button" className="primary" onClick={onScope}>UNDER THE MICROSCOPE</button>
        </div>
      </div>
    </div>
  );
}

// ── the eyepiece, full screen: real micrograph, poems circled in red pen
// and joined by strands in the order they were written. (Its own cell
// language comes next pass.) ──
const FIELD = { src: "/preview-lab/field.jpg", w: 2348, h: 1368, scale: 1.3 };

function handCircle(cx: number, cy: number, r: number, seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const start = rnd() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1.08 + rnd() * 0.12);
  const pts: string[] = [];
  const wob = [rnd() * 6, rnd() * 6];
  for (let i = 0; i <= 40; i++) {
    const t = start + (sweep * i) / 40;
    const k = 1 + 0.07 * Math.sin(2 * t + wob[0]) + 0.04 * Math.sin(3 * t + wob[1]) + (i / 40) * 0.08;
    pts.push(`${(cx + Math.cos(t) * r * k * 1.08).toFixed(1)},${(cy + Math.sin(t) * r * k * 0.92).toFixed(1)}`);
  }
  return "M" + pts.join(" L");
}

function Lens({ thread, focusKey, onOpen, reading, panTo }: { thread: LabThread; focusKey: number; onOpen: (slug: string) => void; reading: string | null; panTo: string | null }) {
  const W = FIELD.w * FIELD.scale;
  const H = FIELD.h * FIELD.scale;
  const n = thread.poems.length;
  const marks = useMemo(() => {
    const seed = thread.id.length * 1.7;
    return thread.poems.map((p, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      return {
        ...p, i, t,
        x: 420 + t * (W - 1180) + Math.sin(i * 2.1 + seed) * 90,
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
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      return `M${a.x},${a.y} C${a.x + dx * 0.33 + nx * bend},${a.y + dy * 0.33 + ny * bend} ${a.x + dx * 0.66 - nx * bend * 0.7},${a.y + dy * 0.66 - ny * bend * 0.7} ${b.x},${b.y}`;
    };
    for (let i = 1; i < marks.length; i++) out.push({ d: curve(marks[i - 1], marks[i], rand(-90, 90)), t: marks[i].t, i, strong: false });
    for (const c of thread.continuations) {
      if (bySlug[c.from] && bySlug[c.to]) out.push({ d: curve(bySlug[c.from], bySlug[c.to], rand(140, 220)), t: bySlug[c.to].t, i: bySlug[c.to].i, strong: true });
    }
    return out;
  }, [marks, bySlug, thread.continuations]);

  const wrap = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const pan = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const [drawn, setDrawn] = useState(false);
  const apply = useCallback(() => {
    const w = wrap.current?.clientWidth ?? 1000, h = wrap.current?.clientHeight ?? 800;
    pan.current.x = Math.min(0, Math.max(w - W, pan.current.x));
    pan.current.y = Math.min(0, Math.max(h - H, pan.current.y));
    if (field.current) field.current.style.transform = `translate3d(${pan.current.x}px, ${pan.current.y}px, 0)`;
  }, [W, H]);
  const centerOn = useCallback((x: number, y: number, smooth: boolean) => {
    const w = wrap.current?.clientWidth ?? 1000, h = wrap.current?.clientHeight ?? 800;
    pan.current = { x: w / 2 - x, y: h / 2 - y };
    if (field.current) field.current.style.transition = smooth ? "transform 1.1s cubic-bezier(.3,.7,.2,1)" : "none";
    apply();
  }, [apply]);
  useEffect(() => {
    setDrawn(false);
    const w = wrap.current?.clientWidth ?? 1000;
    if (marks[0]) centerOn(marks[0].x + w * 0.25, marks[0].y, false);
    const t = setTimeout(() => setDrawn(true), 1500);
    return () => clearTimeout(t);
    // only a new look through the eyepiece re-centres and redraws
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, thread.id]);
  useEffect(() => {
    if (panTo && bySlug[panTo]) centerOn(bySlug[panTo].x, bySlug[panTo].y, true);
  }, [panTo, bySlug, centerOn]);

  return (
    <div
      ref={wrap}
      className="lab-lens"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, px: pan.current.x, py: pan.current.y, moved: false };
        if (field.current) field.current.style.transition = "none";
      }}
      onPointerMove={(e) => {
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
      }}
      onPointerUp={() => setTimeout(() => (drag.current = null), 0)}
      onPointerCancel={() => (drag.current = null)}
      onWheel={(e) => {
        if (field.current) field.current.style.transition = "none";
        pan.current = { x: pan.current.x - e.deltaX, y: pan.current.y - e.deltaY };
        apply();
      }}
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
                onClick={() => { if (!drag.current?.moved) onOpen(m.slug); }}
                role="button"
                tabIndex={0}
                aria-label={`Read ${m.title}`}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onOpen(m.slug); }}
              >
                <circle cx={m.x} cy={m.y} r={62} fill="transparent" />
                <path d={handCircle(m.x, m.y, 52, 1000 + m.i * 7919)} className="lab-ring" />
                <text x={m.x + 70} y={m.y - 26} className="lab-title" rotate={m.rot} dy={m.dy}>{m.title}</text>
                <text x={m.x + 72} y={m.y + 4} className="lab-date">{m.date}{m.time ? ` · ${m.time}` : ""}</text>
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="lab-lens-shade" />
    </div>
  );
}

function Reading({ thread, slug, onClose, onGo, backLabel }: { thread: LabThread; slug: string; onClose: () => void; onGo: (slug: string) => void; backLabel: string }) {
  const i = thread.poems.findIndex((p) => p.slug === slug);
  const p = thread.poems[i];
  if (!p) return null;
  const prev = thread.poems[i - 1];
  const next = thread.poems[i + 1];
  return (
    <div className="lab-reading" role="dialog" aria-label={p.title}>
      <div className="lab-sheet">
        <div className="lab-sheet-head">
          <span>{thread.specimen} · EVIDENCE {String(i + 1).padStart(2, "0")} / {String(thread.poems.length).padStart(2, "0")}</span>
          <button type="button" onClick={onClose}>{backLabel}</button>
        </div>
        <h3>{p.title}</h3>
        <div className="lab-sheet-date">{p.date}{p.time ? ` · ${p.time}` : ""}</div>
        <pre className="lab-poem">{p.body}</pre>
        <div className="lab-sheet-nav">
          {prev ? <button type="button" onClick={() => onGo(prev.slug)}>← {prev.title}</button> : <span />}
          {next ? <button type="button" onClick={() => onGo(next.slug)}>{next.title} →</button> : <span />}
        </div>
      </div>
    </div>
  );
}

export default function LabScene({ threads, catalog }: { threads: LabThread[]; catalog: CatalogEntry[] }) {
  const fontsReady = useLabFonts();
  const slideTex = useSlideTextures(catalog, threads, fontsReady);

  const [view, setView] = useState<View>("seat");
  const [picked, setPicked] = useState<number | null>(null);
  const [examined, setExamined] = useState<Record<string, boolean>>({});
  const [blackout, setBlackout] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [reading, setReading] = useState<string | null>(null);
  const [panTo, setPanTo] = useState<string | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const thread = picked !== null ? threads.find((t) => t.specimen === catalog[picked].clue) ?? null : null;
  const paper = useReportTexture(thread, catalog, fontsReady, !!(thread && examined[thread.id]));

  const say = (msg: string) => {
    setNote(msg);
    later(() => setNote(null), 2600);
  };

  const pickSlide = (i: number) => {
    const c = catalog[i];
    if (!threads.some((t) => t.specimen === c.clue)) {
      say(`${c.clue} · BSL-${c.bsl} · not assigned to you`);
      return;
    }
    setPicked(i);
    setView("slide");
  };

  const toSeat = () => {
    clearTimers();
    setReading(null);
    setView("seat");
  };

  const examine = () => {
    if (!thread) return;
    clearTimers();
    setReading(null);
    setView("toScope");
    later(() => setBlackout(true), 1900);
    later(() => {
      setView("lens");
      setFocusKey((k) => k + 1);
    }, 2350);
    later(() => setBlackout(false), 2450);
    later(() => setExamined((e) => ({ ...e, [thread.id]: true })), 4600);
  };

  const leaveLens = () => {
    clearTimers();
    setReading(null);
    setBlackout(true);
    later(() => {
      setView("report");
      setBlackout(false);
    }, 450);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (reading) setReading(null);
      else if (view === "lens") leaveLens();
      else if (view !== "seat" && view !== "toScope") toSeat();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const lensOn = view === "lens" && thread;

  return (
    <div className="lab-root">
      <style>{CSS}</style>
      <Canvas
        className="lab-canvas"
        shadows
        dpr={[1, 1.75]}
        camera={{ fov: 50, position: [0, 1.3, 1.2], near: 0.01, far: 30 }}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        onPointerMissed={() => {
          if (view === "box" || view === "typewriter") toSeat();
        }}
      >
        <color attach="background" args={["#050505"]} />
        <ambientLight intensity={0.035} color="#ffe8c8" />
        <Suspense fallback={null}>
          <Room />
          <Table />
          <HangingLamp low={view === "report"} />
          <SlideBox
            catalog={catalog}
            textures={slideTex}
            threads={threads}
            view={view}
            picked={picked}
            onOpenBox={() => setView("box")}
            onPick={pickSlide}
            onHover={setHoverLabel}
          />
          <Clipboard paper={paper} onPick={() => setView("report")} />
          <Microscope hot={!!thread && view !== "lens"} onPick={examine} />
          <Typewriter onPick={() => setView("typewriter")} />
          <Pens />
          <Mug />
          <ExitDoor onHover={setHoverLabel} />
          <RecordsDoor onHover={setHoverLabel} fontsReady={fontsReady} />
        </Suspense>
        <Dust />
        <Rig view={view} />
      </Canvas>

      {!lensOn && <div className="lab-grain" aria-hidden="true" />}

      {/* keyboard and screen-reader way into the room */}
      <nav className="lab-sr" aria-label="Lab">
        <button type="button" onClick={() => setView("box")}>Slide box</button>
        {threads.map((t) => (
          <button key={t.id} type="button" onClick={() => pickSlide(catalog.findIndex((c) => c.clue === t.specimen))}>
            Slide {t.specimen}
          </button>
        ))}
        <button type="button" onClick={() => setView("report")}>Report</button>
        <button type="button" onClick={() => setView("typewriter")}>Typewriter</button>
      </nav>

      {view === "seat" && <div className="lab-hint">{hoverLabel ?? "the slide box · the report · the microscope · the typewriter"}</div>}
      {view === "box" && <div className="lab-hint">{hoverLabel ?? "take a slide"}</div>}
      {note && <div className="lab-note">{note}</div>}

      {view === "slide" && thread && (
        <div className="lab-actions">
          <button type="button" onClick={() => setView("box")}>PUT IT BACK</button>
          <button type="button" onClick={() => setView("report")}>READ THE REPORT</button>
          <button type="button" className="primary" onClick={examine}>UNDER THE MICROSCOPE</button>
        </div>
      )}

      {view === "typewriter" && (
        <div className="lab-typewriter-note">
          <p>Your own findings get typed here, once you&rsquo;ve examined a slide.</p>
          <button type="button" onClick={toSeat}>LEAVE IT</button>
        </div>
      )}

      {view === "report" && !reading && (
        <Report
          thread={thread}
          catalog={catalog}
          examined={!!(thread && examined[thread.id])}
          onRead={setReading}
          onScope={examine}
          onClose={toSeat}
        />
      )}

      {lensOn && (
        <>
          <Lens thread={thread} focusKey={focusKey} onOpen={setReading} reading={reading} panTo={panTo} />
          <div className="lab-actions top">
            <button type="button" onClick={leaveLens}>← LIFT YOUR EYE</button>
          </div>
          {examined[thread.id] && !reading && (
            <div className="lab-finding">
              <span>{thread.specimen}</span> → <b>{thread.finding}</b>
            </div>
          )}
        </>
      )}

      {thread && reading && (
        <Reading
          thread={thread}
          slug={reading}
          backLabel={view === "lens" ? "BACK TO THE LENS" : "BACK TO THE REPORT"}
          onClose={() => setReading(null)}
          onGo={(s) => {
            setReading(s);
            setPanTo(s);
          }}
        />
      )}

      <div className={`lab-iris ${view === "toScope" ? "closing" : ""} ${blackout ? "on" : ""}`} aria-hidden="true" />
      <div className="lab-credit">
        Photos: Coinmac, Reytan, Microrao (CC BY-SA) · Models: KWojcik, tboiston, davidfischer (CC BY), Poly Haven (CC0)
      </div>
    </div>
  );
}

useGLTF.preload(`${M}/microscope/microscope.gltf`);
useGLTF.preload(`${M}/typewriter.glb`);

const CSS = `
.lab-root { position: fixed; inset: 0; background: #050505; overflow: hidden; color: #f0d6a0; font-family: "Cutive Mono", "Courier New", monospace; }
.lab-canvas { position: absolute !important; inset: 0; }
.lab-grain { position: absolute; inset: -50%; pointer-events: none; opacity: .12; mix-blend-mode: overlay; z-index: 2;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E");
  animation: lab-grain 1s steps(6) infinite; }
@keyframes lab-grain { 0%{transform:translate(0,0)} 20%{transform:translate(-3%,2%)} 40%{transform:translate(2%,-4%)} 60%{transform:translate(-4%,-1%)} 80%{transform:translate(3%,3%)} 100%{transform:translate(0,0)} }
.lab-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.lab-sr button:focus { position: fixed; left: 16px; top: 16px; width: auto; height: auto; clip: auto; }
.lab-hint { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: rgba(240,214,160,.6); pointer-events: none; white-space: nowrap; z-index: 12; }
.lab-note { position: absolute; left: 50%; top: 22px; transform: translateX(-50%); font-family: "Courier Prime", monospace; font-weight: 700; font-size: 13px; letter-spacing: .12em; background: #efe9dc; color: #2a2a2e; padding: 8px 14px; z-index: 14; box-shadow: 0 10px 20px -10px #000; }
.lab-actions { position: absolute; right: 20px; bottom: 20px; display: flex; gap: 10px; z-index: 12; flex-wrap: wrap; justify-content: flex-end; }
.lab-actions.top { top: 18px; bottom: auto; left: 18px; right: auto; }
.lab-actions button, .lab-sheet button, .lab-report button, .lab-typewriter-note button { font-family: "Courier Prime", "Courier New", monospace; font-weight: 700; font-size: 13px; letter-spacing: .08em; background: rgba(11,9,8,.6); color: #f0d6a0; border: 1px solid rgba(240,214,160,.35); padding: 10px 14px; cursor: pointer; }
.lab-actions button.primary, .lab-report button.primary { background: #f0d6a0; color: #0b0908; border-color: #f0d6a0; }
.lab-actions button:focus-visible, .lab-sheet button:focus-visible, .lab-report button:focus-visible { outline: 2px solid #f0d6a0; outline-offset: 3px; }
.lab-typewriter-note { position: absolute; right: 24px; bottom: 24px; z-index: 12; max-width: 340px; background: #efe9dc; color: #2a2a2e; padding: 16px 18px; display: grid; gap: 12px; box-shadow: 0 20px 30px -16px #000; }
.lab-typewriter-note p { margin: 0; font-size: 15px; line-height: 1.5; }
.lab-typewriter-note button { background: transparent; color: #2a2a2e; border-color: rgba(42,42,46,.4); justify-self: start; }

/* the report: a full sheet under the lamp, everything readable */
.lab-report-wrap { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; padding: 24px; pointer-events: none; }
.lab-report { pointer-events: auto; width: min(680px, 100%); max-height: calc(100vh - 48px); overflow: auto; background: #f2eee4; color: #2a2a2e; padding: 26px 36px 28px; transform: rotate(-.4deg); box-shadow: 0 40px 60px -24px rgba(0,0,0,.95), inset 0 0 60px rgba(120,100,70,.10); animation: lab-sheet-in .6s cubic-bezier(.2,.8,.2,1) both; font-family: "Cutive Mono", monospace; }
.lab-report-head { display: flex; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 2px solid #3f3c37; padding-bottom: 12px; }
.lab-report h2 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 17px; letter-spacing: .06em; margin: 0; color: #3f3c37; }
.lab-stamp { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 18px; letter-spacing: .1em; border: 2.5px solid; padding: 2px 10px; transform: rotate(-4deg); opacity: .85; }
.lab-report-fields { margin: 14px 0 6px; }
.lab-field { position: relative; display: flex; align-items: flex-end; gap: 4px; height: 40px; }
.lab-field .k { font-family: "Courier Prime", monospace; font-size: 13px; font-weight: 700; flex: none; line-height: 1; letter-spacing: .03em; color: #3f3c37; }
.lab-field .line { flex: 1; border-bottom: 1.5px dotted #8c877b; margin-bottom: 3px; min-width: 0; }
.lab-field .v { position: absolute; left: var(--x); bottom: var(--y); font-size: 20px; white-space: nowrap; max-width: calc(100% - var(--x)); overflow: hidden; }
.lab-typed { font-family: "Cutive Mono", "Courier New", monospace; color: #2a2a2e; letter-spacing: .02em; }
.lab-typed.red { color: #a3161c; }
.lab-typed span { display: inline-block; min-width: .6em; }
.lab-report h3 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 13px; letter-spacing: .14em; margin: 22px 0 8px; color: #3f3c37; }
.lab-evidence { list-style: none; margin: 0; padding: 0; display: grid; }
.lab-evidence button { all: unset; box-sizing: border-box; width: 100%; display: grid; grid-template-columns: 2.4em 10.5em 1fr; gap: 10px; padding: 5px 4px; font-size: 15px; cursor: pointer; border-bottom: 1px solid rgba(140,135,123,.25); }
.lab-evidence button:hover, .lab-evidence button:focus-visible { background: rgba(163,22,28,.07); outline: none; }
.lab-evidence .n { color: #8c877b; }
.lab-evidence .d { color: #66625a; }
.lab-evidence .t { min-width: 0; }
.lab-obs { margin: 0; padding-left: 1.2em; font-size: 15px; line-height: 1.6; }
.lab-report-actions { display: flex; justify-content: space-between; gap: 10px; margin-top: 24px; flex-wrap: wrap; }
.lab-report button:not(.primary) { background: transparent; color: #2a2a2e; border-color: rgba(42,42,46,.35); }
.lab-report-empty { font-size: 16px; margin: 18px 0 4px; }

/* the eye at the eyepiece: an iris closes in, then the field opens to the whole screen */
.lab-iris { position: absolute; inset: 0; z-index: 30; pointer-events: none; background: #000; clip-path: circle(150% at 50% 50%); opacity: 0; transition: opacity .3s ease; }
.lab-iris.closing { opacity: 1; animation: lab-iris-close 2s cubic-bezier(.6,0,.3,1) forwards; background: radial-gradient(circle at 50% 50%, transparent 0, transparent 30%, #000 31%); }
@keyframes lab-iris-close { from { background-size: 400% 400%; opacity: 0 } 40% { opacity: 1 } to { opacity: 1 } }
.lab-iris.on { opacity: 1; background: #000; animation: none; }
.lab-lens { position: absolute; inset: 0; z-index: 5; overflow: hidden; cursor: grab; touch-action: none; background: #000; animation: lab-open 1.6s cubic-bezier(.3,.7,.2,1) both; }
.lab-lens:active { cursor: grabbing; }
@keyframes lab-open { from { clip-path: circle(12% at 50% 50%); } to { clip-path: circle(150% at 50% 50%); } }
.lab-focus { position: absolute; inset: 0; animation: lab-focus 2.4s cubic-bezier(.25,.8,.25,1) both; }
@keyframes lab-focus {
  0% { filter: blur(24px) brightness(.35); transform: scale(1.14); }
  50% { filter: blur(1.5px) brightness(1); transform: scale(1.01); }
  66% { filter: blur(5px); transform: scale(1.025); }
  100% { filter: blur(0); transform: scale(1); }
}
.lab-field-plane { position: absolute; left: 0; top: 0; will-change: transform; }
.lab-micro { position: absolute; inset: 0; user-select: none; pointer-events: none; }
.lab-micro.unstained { filter: sepia(.55) saturate(1.7) hue-rotate(-22deg) brightness(1.04) contrast(.95); }
.lab-lens-shade { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 75% 80% at 50% 50%, transparent 55%, rgba(0,0,0,.45) 80%, rgba(0,0,0,.85) 100%); }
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
.lab-finding { position: absolute; right: 22px; bottom: 20px; z-index: 12; background: #f2eee4; color: #2a2a2e; padding: 10px 16px; font-size: 20px; box-shadow: 0 16px 26px -14px #000; animation: lab-sheet-in .6s cubic-bezier(.2,.8,.2,1) both; }
.lab-finding b { color: #a3161c; font-weight: 400; }

.lab-reading { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center; padding: 16px; background: rgba(0,0,0,.45); animation: lab-fade .35s ease both; }
@keyframes lab-fade { from { opacity: 0 } }
.lab-sheet { touch-action: pan-y; width: min(600px, 100%); max-height: 86vh; overflow: auto; background: #f2eee4; color: #2a2a2e; padding: 22px clamp(18px, 5vw, 40px) 26px; transform: rotate(.6deg); box-shadow: 0 30px 40px -18px rgba(0,0,0,.95); animation: lab-sheet-in .5s cubic-bezier(.2,.8,.2,1) both; }
@keyframes lab-sheet-in { from { transform: translateY(50px) rotate(2deg); opacity: 0 } }
.lab-sheet-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-family: "Courier Prime", monospace; font-weight: 700; font-size: 12px; letter-spacing: .08em; color: #55524b; flex-wrap: wrap; }
.lab-sheet button { background: transparent; color: #2a2a2e; border-color: rgba(42,42,46,.35); font-size: 12px; padding: 8px 10px; }
.lab-sheet h3 { font-family: "Courier Prime", monospace; font-weight: 700; font-size: 21px; margin: 22px 0 4px; text-transform: uppercase; letter-spacing: .03em; }
.lab-sheet-date { font-size: 14px; color: #66625a; margin-bottom: 18px; }
.lab-poem { font-family: "Cutive Mono", "Courier New", monospace; font-size: 16px; line-height: 1.7; white-space: pre-wrap; margin: 0; }
.lab-sheet-nav { display: flex; justify-content: space-between; gap: 10px; margin-top: 26px; flex-wrap: wrap; }
.lab-credit { position: absolute; right: 12px; top: 8px; font-size: 10px; color: rgba(240,214,160,.25); z-index: 4; pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  .lab-grain, .lab-focus, .lab-lens, .lab-sheet, .lab-report { animation: none; }
  .lab-marks.drawn .lab-strand, .lab-marks.drawn .lab-mark { transition: none; }
}
`;
