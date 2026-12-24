"use client";

import { useEffect, useRef, useState } from "react";
import { getMotionLevel } from "@/lib/motion/level";
import { useLoop } from "@/lib/motion/useLoop";

/**
 * Feixes de luz verticais que descem do topo e se inclinam na direção do cursor.
 * Canvas 2D, gradientes criados só no resize. Só em data-motion="full"; em "lite" vira um brilho em CSS.
 */
const STRIPES = 64;
const ALPHA = 0.22; // teto: calibrado para o texto pequeno manter contraste ≥ 4,5:1 (ver README)

type Stripe = { x: number; w: number; len: number; a: number; phase: number; fill: CanvasGradient };

export function LightStripes() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [level, setLevel] = useState<"full" | "lite" | "off" | null>(null);
  const state = useRef({ w: 0, h: 0, dpr: 1, mx: 0.7, tx: 0.7, scroll: 0, intro: -Infinity, stripes: [] as Stripe[] });

  useEffect(() => { setLevel(getMotionLevel()); }, []);

  useEffect(() => {
    if (level !== "full") return;
    const c = ref.current!, s = state.current;
    let t: ReturnType<typeof setTimeout>;
    const size = () => {
      s.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      s.w = window.innerWidth; s.h = window.innerHeight;
      c.width = s.w * s.dpr; c.height = s.h * s.dpr;
      const ice = getComputedStyle(document.documentElement).getPropertyValue("--color-ice").trim(); // #rrggbb
      const g = c.getContext("2d")!;
      s.stripes = Array.from({ length: STRIPES }, (_, i) => {
        const len = s.h * (0.35 + Math.random() * 0.5);
        const fill = g.createLinearGradient(0, 0, 0, len);
        fill.addColorStop(0, ice);
        fill.addColorStop(1, `${ice}00`);
        return { x: (i + Math.random()) / STRIPES, w: 1 + Math.random() ** 3 * 12, len, a: 0.25 + Math.random() * 0.75, phase: Math.random() * 6.28, fill };
      });
    };
    const onResize = () => { clearTimeout(t); t = setTimeout(size, 150); };
    const onMove = (e: PointerEvent) => { s.tx = e.clientX / s.w; };
    const onScroll = () => { s.scroll = window.scrollY; };
    size(); onScroll();
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [level]);

  useLoop(level === "full", (dt, time) => {
    const c = ref.current; if (!c) return;
    const g = c.getContext("2d")!, s = state.current, { w, h, dpr } = s;
    if (document.documentElement.dataset.intro) s.intro = time;
    s.mx += (s.tx - s.mx) * (1 - Math.exp(-dt * 3)); // persegue o mouse com atraso

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    // depois do hero a luz recua para as seções de leitura
    const calm = 1 - 0.55 * Math.min(1, s.scroll / Math.max(h, 1));
    for (const { x, w: sw, len, a, phase, fill } of s.stripes) {
      const near = Math.max(0, 1 - Math.abs(s.mx - x) * 2.5);
      const lean = (s.mx - x) * w * 0.28 + Math.sin(time * 0.4 + phase) * 6;
      const top = x * w, bottom = top + lean * (len / h);
      g.globalAlpha = ALPHA * calm * a * (0.45 + 0.55 * near);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(top, 0); g.lineTo(top + sw, 0); g.lineTo(bottom + sw, len); g.lineTo(bottom, len);
      g.fill();
    }
    // lentidão da abertura, ou contada até 3 s depois dela, não apaga os feixes da visita inteira
  }, () => performance.now() / 1000 - state.current.intro < 3 || setLevel("lite"));

  if (level === "lite") {
    return <div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(60%_50%_at_75%_0%,rgb(221_227_233/0.08),transparent_70%)]" />;
  }
  if (level !== "full") return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 size-full" />;
}
