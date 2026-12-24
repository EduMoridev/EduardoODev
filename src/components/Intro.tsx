"use client";

import { useEffect, useRef, useState } from "react";
import { CubeMark } from "@/components/cube/CubeMark";
import { profile } from "@/content/profile";
import type { CubeScene, Face } from "@/lib/cube/scene";
import { useLoop } from "@/lib/motion/useLoop";

// Tempos da abertura, em segundos
const FLY = 0.95, SNAP = 1.55, ORBIT = 1.65, PULL = 2.75, OPEN = 3.1, END = 3.85;
/** Altura do nome abaixo do centro de cada peça, em unidades do cubo. */
const LABEL = [1.32, 1.2, 0.8, 0.8, 1.35, 1.12, 1.12];
/** Para onde cada face sai quando o cubo abre (direita, cima). */
const EXIT: [Face, number, number][] = [["T", 0, 1], ["E", -0.87, -0.5], ["M", 0.87, -0.5]];

const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const out = (x: number) => 1 - (1 - x) ** 3;
const back = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
const arc = (rx: number, ry: number, x: number, y: number, sweep: number) => (rx > 2 ? `M${x - rx} ${y}A${rx} ${ry} 0 0 ${sweep} ${x + rx} ${y}` : "");
const place = ({ style }: HTMLElement, x: number, y: number, scale: number, opacity: number, z: number) => {
  style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${scale})`;
  style.opacity = `${opacity}`;
  style.zIndex = `${z}`;
};

/** Devolve a função que desenha o próximo quadro da abertura; no fim, ela chama `__intro.end()`. */
function choreograph(root: HTMLElement, { cube, core, faces, parts, flash, R, V, fit, render }: CubeScene) {
  const all = <T extends Element>(selector: string) => [...root.querySelectorAll<T>(selector)];
  const names = all<HTMLElement>(".intro-name"), pills = all<HTMLElement>(".intro-pill"), arcs = all<SVGPathElement>(".intro-arc");
  const cover = root.querySelector<HTMLElement>(".intro-cover")!;
  let W = 0, H = 0, U = 0, cx = 0, cy = 0, t = 0, spin = 0.3;

  return (dt: number) => {
    t += dt;
    if (t >= END) return window.__intro?.end();
    spin += dt * (0.32 + 1.1 * (1 - seg(t, ORBIT, ORBIT + 1)) + 5 * seg(t, PULL - 0.2, OPEN));
    if (W !== root.clientWidth || H !== root.clientHeight) {
      W = root.clientWidth; H = root.clientHeight; cx = W / 2; cy = H * 0.47;
      U = W < 700 ? Math.min(W / 6.7, H / 12) : Math.min(86, H / 9.5);
      fit(W, H, cx, cy, U);
    }

    const pull = inOut(seg(t, PULL, OPEN)), open = seg(t, OPEN, END), wide = open * open * (3 - 2 * open);
    const land = out(seg(t, SNAP, SNAP + 0.35)), calm = seg(t, SNAP, SNAP + 0.8) * (1 - pull);
    cube.rotation.y = Math.sin(t * 0.7) * 0.1 * calm + pull * (1 - open) * Math.sin(pull * Math.PI) * 0.5;
    cube.scale.setScalar(1 + Math.sin(land * Math.PI) * 0.09 - 0.1 * Math.sin(pull * Math.PI) * (1 - open));
    core.scale.setScalar(t < SNAP - 0.05 || open > 0 ? 0.0001 : 1);
    flash.intensity = t > SNAP ? 1.3 * (1 - seg(t, SNAP, SNAP + 0.55)) : 0;

    parts.forEach(({ scatter: [fx, fy], home, mover, mesh, spin: tilt }, i) => {
      const joined = inOut(seg(t, FLY + i * 0.03, SNAP - 0.12 + i * 0.02)), loose = 1 - joined;
      const hx = home.dot(R), hy = home.dot(V);
      const x = (fx * W) / 2 / U + Math.sin(t * 1.3 + i) * 0.06, y = ((fy * cy) / U) * 0.92 + Math.cos(t * 1.1 + i * 2) * 0.06;
      mover.position.set(0, 0, 0).addScaledVector(R, (x - hx) * loose).addScaledVector(V, (y - hy) * loose);
      mesh.rotation.set(loose * tilt[0] * 0.28, loose * tilt[1] * 0.3, loose * tilt[2] * 0.22);
      mesh.scale.setScalar(Math.max(0.0001, back(seg(t, i * 0.04, 0.38 + i * 0.04))));
      place(names[i], cx + (x * loose + hx * joined) * U, cy - (y * loose + hy * joined - LABEL[i]) * U, 1,
        seg(t, 0.12 + i * 0.04, 0.36 + i * 0.04) * (1 - seg(t, FLY, FLY + 0.2)), 4);
    });
    const far = (Math.max(W, H) / U) * 0.72 * wide;
    for (const [face, x, y] of EXIT) {
      faces[face].position.set(0, 0, 0).addScaledVector(R, x * far).addScaledVector(V, y * far);
      faces[face].scale.setScalar(1 + wide * 2.6);
    }
    render();

    const rx = Math.min(W / 2 - 54, U * 4.6), ry = rx * (W < 700 ? 0.46 : 0.34);
    pills.forEach((pill, i) => {
      const angle = spin + (i / pills.length) * Math.PI * 2, z = Math.sin(angle), near = (z + 1) / 2;
      const grow = back(seg(t, ORBIT + i * 0.03, ORBIT + 0.5 + i * 0.03)) * (1 - pull);
      place(pill, cx + Math.cos(angle) * rx * grow, cy + (z * ry + U * 0.15) * grow, (0.8 + 0.25 * near) * Math.max(0.01, grow),
        t < ORBIT ? 0 : (0.55 + 0.45 * near) * Math.min(1, Math.max(0, grow * 1.6)), z > 0 ? 4 : 1);
    });
    const ring = seg(t, ORBIT, ORBIT + 0.7), grow = back(ring) * (1 - pull);
    arcs.forEach((path, i) => {
      path.setAttribute("d", arc(rx * grow, ry * grow, cx, cy + U * 0.15 * grow, 1 - i));
      path.style.opacity = `${ring * (1 - pull)}`;
    });

    if (wide) {
      // furo hexagonal no fundo opaco; o último ponto repete o primeiro para fechar o furo
      const radius = wide * Math.hypot(W, H) * 1.05;
      const hexagon = Array.from({ length: 7 }, (_, i) => {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        return `${(cx + Math.cos(angle) * radius).toFixed(1)}px ${(cy + Math.sin(angle) * radius).toFixed(1)}px`;
      });
      cover.style.clipPath = `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${hexagon})`;
    }
  };
}

const end = () => window.__intro?.end();

/**
 * Abertura: peças com nomes de tecnologias formam o cubo, que se abre e revela o site.
 * É só uma cobertura; o conteúdo já está no HTML por baixo. Quem decide se ela toca, conta o
 * prazo e encerra é o script inline (MOTION_SCRIPT); aqui ficam a cena 3D e o "pular".
 */
export function Intro() {
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<((dt: number) => void) | null>(null);

  useEffect(() => {
    const { dataset } = document.documentElement;
    if (!dataset.intro) return;
    const root = ref.current!;
    let scene: CubeScene | null = null, over = false;
    const skip = (e: KeyboardEvent) => {
      if (e.key === " ") e.preventDefault(); // sem a trava, o espaço rolaria a página
      end();
    };
    const stop = () => {
      over = true;
      removeEventListener("keydown", skip);
      removeEventListener("intro-end", stop);
      setFrame(null);
      scene?.dispose();
      scene = null;
    };
    addEventListener("keydown", skip);
    addEventListener("intro-end", stop);

    if (dataset.intro === "wait") {
      import("@/lib/cube/scene").then(({ createCube }) => {
        if (over || dataset.intro !== "wait") return;
        scene = createCube(root.querySelector("canvas")!, false);
        if (!scene) return;
        const next = choreograph(root, scene);
        next(0); // compila os shaders antes de assumir
        if (window.__intro?.claim()) setFrame(() => next);
        else { scene.dispose(); scene = null; }
      }).catch(() => {}); // sem 3D, o prazo do script inline mostra a marca e encerra
    }
    return () => {
      stop();
      if (!root.isConnected) end(); // saiu da home no meio; no StrictMode o nó continua na página
    };
  }, []);

  // o quadro já agendado quando a abertura acaba não pode desenhar na cena descartada
  useLoop(!!frame, (dt) => { if (document.documentElement.dataset.intro) frame?.(dt); }, end);

  return (
    // o clique em qualquer lugar pula; em pointerdown, o toque cairia no link que está por baixo
    <div ref={ref} className="intro fixed inset-0 z-[100] overflow-hidden" onClick={end}>
      <div aria-hidden="true">
        <div className="intro-cover absolute inset-0 bg-obsidian" />
        <CubeMark className="intro-mark absolute left-1/2 top-[47%] h-50 -translate-1/2 overflow-visible" />
        {[1, 3].map((z) => (
          <svg key={z} className="absolute inset-0 size-full" style={{ zIndex: z }}>
            <path className="intro-arc fill-none stroke-ice-mute/50 stroke-[1.2]" />
          </svg>
        ))}
        <canvas className="absolute inset-0 z-[2] size-full" />
        {profile.cube.pieces.map(({ name }) => (
          <span key={name} className="intro-name absolute left-0 top-0 whitespace-nowrap text-[15px] font-medium leading-none opacity-0">{name}</span>
        ))}
        {profile.cube.orbit.map((name) => (
          <span key={name} className="intro-pill absolute left-0 top-0 whitespace-nowrap rounded-full border border-obsidian-line bg-obsidian-soft px-3 py-2 text-[15px] font-medium leading-none opacity-0">{name}</span>
        ))}
      </div>
      <button type="button" className="press absolute right-5 top-3 z-[5] h-11 cursor-pointer rounded-full border border-ice/20 bg-obsidian px-5 text-[15px] font-medium text-ice hover:border-ice/60">
        Pular
      </button>
    </div>
  );
}
