"use client";

import { motion, useMotionValue, useSpring, useTransform, useVelocity } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/profile";
import { getMotionLevel } from "@/lib/motion/level";

const FOLLOW = { stiffness: 140, damping: 18, mass: 0.6 };
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Crachá: só foto, nome e cargo. Olha para o cursor em qualquer ponto da tela, revela a cor da foto
 * onde o mouse passa (CSS .spotlight) e, arrastado, estica como elástico e volta balançando.
 * Tudo já vem no HTML do servidor; o JS só acrescenta a reação.
 */
export function HeroBadge() {
  const area = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<boolean | "x">(false);

  // cursor: -1..1 em relação ao centro do crachá, e em px dentro dele (luz e revelação)
  const px = useMotionValue(0), py = useMotionValue(0);
  const mx = useMotionValue(-400), my = useMotionValue(-400);
  const sx = useSpring(px, FOLLOW), sy = useSpring(py, FOLLOW);
  const rotateY = useTransform(sx, [-1, 1], [-16, 16]);
  const rotateX = useTransform(sy, [-1, 1], [12, -12]);
  const photoX = useTransform(sx, [-1, 1], [-12, 12]);
  const photoY = useTransform(sy, [-1, 1], [-6, 6]);

  // a rotação vem da velocidade do arrasto, com mola frouxa: continua balançando depois de soltar
  const x = useMotionValue(0), y = useMotionValue(0);
  const rotate = useSpring(useTransform(useVelocity(x), [-1500, 1500], [-14, 14]), { stiffness: 120, damping: 8 });

  useEffect(() => {
    if (getMotionLevel() === "off") return;
    // no toque só arrasta na horizontal, senão o crachá prenderia o scroll da página
    setDrag(window.matchMedia("(pointer: fine)").matches ? true : "x");
    const onMove = (e: PointerEvent) => {
      const r = area.current?.getBoundingClientRect();
      if (!r) return;
      px.set(clamp((e.clientX - r.left - r.width / 2) / (window.innerWidth / 2)));
      py.set(clamp((e.clientY - r.top - r.height / 2) / (window.innerHeight / 2)));
      mx.set(e.clientX - r.left - x.get());
      my.set(e.clientY - r.top - y.get());
    };
    const onLeave = () => { px.set(0); py.set(0); mx.set(-400); my.set(-400); };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [px, py, mx, my, x, y]);

  const img = "pointer-events-none absolute bottom-0 left-1/2 w-full max-w-none -translate-x-[56%] translate-y-[22%] select-none";

  return (
    <div ref={area} aria-hidden className="relative aspect-[4/5] w-[min(21rem,76vw)] [perspective:1000px]">
      <motion.div
        drag={drag}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={0.35}
        dragTransition={{ bounceStiffness: 260, bounceDamping: 14 }}
        whileTap={drag ? { scale: 0.97 } : undefined}
        style={{ x, y, rotate }}
        className={`size-full [transform-style:preserve-3d] ${drag ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        <motion.div
          data-badge
          style={{ rotateX, rotateY, "--mx": mx, "--my": my } as React.ComponentProps<typeof motion.div>["style"]}
          className="relative size-full overflow-hidden rounded-[1.75rem] bg-linear-to-b from-ice to-ice-mute shadow-2xl shadow-black/60"
        >
          <div className="badge-light absolute inset-0" />
          <motion.div style={{ x: photoX, y: photoY }} className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={profile.photo} alt="" width={581} height={900} draggable={false} className={`${img} grayscale`} />
          </motion.div>
          <div className="spotlight absolute inset-0">
            <motion.div style={{ x: photoX, y: photoY }} className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={profile.photo} alt="" width={581} height={900} draggable={false} className={img} />
            </motion.div>
          </div>
          <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-obsidian via-obsidian/85 to-transparent px-6 pb-6 pt-20">
            <p className="text-2xl font-bold tracking-tight text-ice">{profile.shortName}</p>
            <p className="mt-1 text-sm text-ice-dim">{profile.role}</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
