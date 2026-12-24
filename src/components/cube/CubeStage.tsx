"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CubeMark } from "@/components/cube/CubeMark";
import { arc, Orbit, place } from "@/components/cube/Orbit";
import type { CubeScene } from "@/lib/cube/scene";
import { getMotionLevel } from "@/lib/motion/level";
import { useLoop } from "@/lib/motion/useLoop";

type Piece = { name: string; note: string | null; projects: { slug: string; name: string }[] };
type Toy = ReturnType<typeof createToy>;

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
/** Quanto a peça escolhida se afasta da face, em unidades do cubo. */
const POP = 0.62;

/** Física, desenho e ponteiro do cubo. `onTap` recebe a peça tocada, -1 no miolo e -2 fora do cubo. */
function createToy(stage: HTMLElement, { cube, parts, R, fit, render, pick, dispose }: CubeScene, onTap: (hit: number) => void) {
  const pills = [...stage.querySelectorAll<HTMLElement>(".orbit-pill")], arcs = [...stage.querySelectorAll(".orbit-arc")];
  let W = 0, H = 0, U = 0, yaw = 0, pitch = 0, yawSpeed = 0, pitchSpeed = 0, spin = 0.3, idle = 9, over = -2;
  let held: { x: number; y: number; time: number; moved: number } | null = null;

  const draw = () => {
    cube.rotation.set(0, yaw, 0);
    cube.rotateOnWorldAxis(R, pitch);
    render();
    const cx = W / 2, cy = H * 0.47 + U * 0.1, rx = Math.min(W / 2 - 60, U * 3.7), ry = rx * Math.max(0.12, 0.4 + pitch * 0.5);
    pills.forEach((pill, i) => {
      const angle = spin - yaw + (i / pills.length) * Math.PI * 2, z = Math.sin(angle), near = (z + 1) / 2;
      place(pill, cx + Math.cos(angle) * rx, cy + z * ry, 0.8 + 0.22 * near, 0.55 + 0.45 * near, z > 0 ? 4 : 1);
    });
    arcs.forEach((path, i) => path.setAttribute("d", arc(rx, ry, cx, cy, 1 - i)));
  };
  const resize = () => {
    W = stage.clientWidth; H = stage.clientHeight; U = Math.min(W / 6.3, H / 6.6, 92);
    fit(W, H, W / 2, H * 0.47, U);
    draw();
  };
  const hit = (e: React.PointerEvent) => {
    const box = stage.getBoundingClientRect();
    return pick(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
  };
  const cursor = () => { stage.style.cursor = held ? "grabbing" : over >= 0 ? "pointer" : "grab"; };

  resize();
  cursor();
  return {
    resize,
    step(dt: number, now: number, selected: number) {
      if (!held) {
        idle += dt;
        yaw += yawSpeed * dt;
        pitch += pitchSpeed * dt;
        const friction = Math.exp(-2.6 * dt);
        yawSpeed *= friction;
        pitchSpeed *= friction;
        pitch *= Math.exp(-2.2 * dt);
        // solto, volta à meia-volta mais próxima: E e M se leem dos dois lados
        if (idle > 1.6) yaw += (Math.round(yaw / Math.PI) * Math.PI + Math.sin(now / 1.5) * 0.12 - yaw) * (1 - Math.exp(-3 * dt));
      }
      pitch = clamp(pitch, -0.55, 0.75);
      spin += dt * 0.28;

      for (const { index, side, mover, mesh, normal, position, velocity, spin: tilt } of parts) {
        const angle = yaw + side * Math.PI, sin = Math.sin(angle), cos = Math.cos(angle), chosen = index === selected;
        // só salta a peça do lado que está de frente
        const on = chosen && (normal.y > 0 || normal.x * (cos - sin) + normal.z * (sin + cos) > 0), goal = on ? POP : 0, d = dt / 2;
        for (let n = 0; n < 2; n++) {
          velocity.addScaledVector(position, -(chosen ? 46 : 26) * d).addScaledVector(normal, goal * 46 * d).multiplyScalar(Math.exp(-(chosen ? 5.2 : 3.4) * d));
          position.addScaledVector(velocity, d);
          const depth = position.dot(normal);
          if (depth < 0) { // bateu no miolo
            position.addScaledVector(normal, -depth);
            velocity.addScaledVector(normal, -1.35 * Math.min(0, velocity.dot(normal)));
          }
        }
        mover.position.copy(position);
        const loose = Math.max(0, position.length() - goal);
        mesh.rotation.set(loose * tilt[0] * 0.55, loose * tilt[1] * 0.55, loose * tilt[2] * 0.4);
        const glow = on ? 0.28 : index === over ? 0.14 : 0;
        mesh.material.emissiveIntensity += (glow - mesh.material.emissiveIntensity) * (1 - Math.exp(-13 * dt));
      }
      draw();
    },
    /** Volta já para a posição em que se lê E e M. */
    face() { idle = 9; },
    kick() {
      for (const { normal, velocity } of parts)
        velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9).addScaledVector(normal, (normal.y ? 7 : 10) + Math.random() * 4);
      yawSpeed += 2.4;
      idle = 0;
    },
    dispose() {
      stage.style.cursor = "";
      dispose();
    },
    pointer: {
      onPointerDown(e: React.PointerEvent) {
        if (e.button || !e.isPrimary) return;
        held = { x: e.clientX, y: e.clientY, time: e.timeStamp, moved: 0 };
        yawSpeed = pitchSpeed = idle = 0;
        stage.setPointerCapture(e.pointerId);
        cursor();
      },
      onPointerMove(e: React.PointerEvent) {
        if (!e.isPrimary) return;
        if (held) {
          const dx = e.clientX - held.x, dy = e.clientY - held.y, dt = Math.max(8, e.timeStamp - held.time) / 1000;
          yaw += dx * 0.011;
          pitch += dy * 0.006;
          yawSpeed = clamp((dx * 0.011) / dt, -9, 9);
          pitchSpeed = clamp((dy * 0.006) / dt, -3, 3);
          held = { x: e.clientX, y: e.clientY, time: e.timeStamp, moved: held.moved + Math.abs(dx) + Math.abs(dy) };
        } else if (e.pointerType === "mouse") {
          over = hit(e);
          cursor();
        }
      },
      onPointerUp(e: React.PointerEvent) {
        if (!held || !e.isPrimary) return;
        if (e.timeStamp - held.time > 90) yawSpeed = pitchSpeed = 0; // parou antes de soltar: sem inércia
        if (held.moved < 8) onTap(hit(e));
      },
      // vem depois do pointerup e também do pointercancel, quando o toque vira rolagem da página
      onLostPointerCapture() { held = null; cursor(); },
      onPointerLeave() { over = -2; cursor(); },
    },
  };
}

/** Palco do cubo e painel das peças. Sem o 3D (antes de chegar perto, em off, em lite até o clique em "Ativar 3D", ou se ele falhar), fica a marca parada. */
export function CubeStage({ title, intro, pieces, orbit }: { title: string; intro: string; pieces: Piece[]; orbit: string[] }) {
  const stageRef = useRef<HTMLDivElement>(null), rowRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(-1);
  const [wanted, setWanted] = useState(false);
  const [toy, setToy] = useState<Toy | null>(null);
  const [visible, setVisible] = useState(false);
  const [offer, setOffer] = useState(false);
  // tira o toy no mesmo render: nenhum quadro ou ponteiro alcança a cena que a limpeza descarta em seguida
  const stop = () => { setToy(null); setWanted(false); };

  useEffect(() => {
    const level = getMotionLevel();
    setOffer(level === "lite");
    if (level !== "full") return;
    const near = new IntersectionObserver((entries) => {
      if (entries.at(-1)!.isIntersecting) { setWanted(true); near.disconnect(); }
    }, { rootMargin: "300px 0px" });
    near.observe(stageRef.current!);
    return () => near.disconnect();
  }, []);

  useEffect(() => {
    if (!wanted) return;
    const stage = stageRef.current!, canvas = stage.querySelector("canvas")!;
    let scene: CubeScene | null = null, made: Toy | null = null, over = false;
    const onScreen = new IntersectionObserver((entries) => setVisible(entries.at(-1)!.isIntersecting));
    const resized = new ResizeObserver(() => made?.resize());
    const fail = () => { setOffer(false); stop(); }; // sem 3D, a marca e os botões continuam
    import("@/lib/cube/scene").then(({ createCube }) => {
      if (over) return;
      scene = createCube(canvas, true);
      if (!scene) return fail();
      made = createToy(stage, scene, (hit) => {
        if (hit === -1) made?.kick();
        setSelected((current) => (hit < 0 || hit === current ? -1 : hit));
      });
      setToy(made);
      onScreen.observe(stage);
      resized.observe(stage);
      canvas.addEventListener("webglcontextlost", fail);
    }).catch(() => { scene?.dispose(); fail(); });
    return () => {
      over = true;
      onScreen.disconnect();
      resized.disconnect();
      canvas.removeEventListener("webglcontextlost", fail);
      made?.dispose();
      setToy(null);
    };
  }, [wanted]);

  useLoop(visible && !!toy, (dt, now) => toy?.step(dt, now, selected), stop);

  useEffect(() => {
    const row = rowRef.current!, button = row.children[selected] as HTMLElement | undefined;
    // rola só a fileira; scrollIntoView moveria a página junto
    if (button) row.scrollTo({ left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2, behavior: getMotionLevel() === "off" ? "auto" : "smooth" });
  }, [selected]);

  return (
    <>
      <div
        ref={stageRef}
        {...toy?.pointer}
        className={`relative isolate -mx-8 h-[330px] md:mx-0 md:h-[min(560px,70svh)] md:min-h-[420px] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center ${toy ? "touch-pan-y select-none" : ""}`}
      >
        <div aria-hidden="true">
          <div hidden={!!toy}><CubeMark className="absolute left-1/2 top-[47%] h-[53%] -translate-1/2" /></div>
          <div hidden={!toy}><Orbit names={orbit} /></div>
          <canvas hidden={!toy} className="absolute inset-0 z-[2] size-full" />
        </div>
        <p hidden={!toy} className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] text-center text-[15px]">
          <span className="rounded-full bg-obsidian/80 px-3 py-1 text-ice-mute">Arraste para girar, toque em uma peça</span>
        </p>
      </div>

      <div className="mt-6 lg:col-start-2 lg:mt-0 lg:self-start">
        <div aria-live="polite" className="mb-5 min-h-50 border-t border-obsidian-line pt-5 xl:min-h-40">
          <div hidden={selected >= 0}>
            <h3 className="text-2xl font-semibold tracking-tight text-ice">{title}</h3>
            <p className="mt-1.5 text-ice-dim">{intro}</p>
          </div>
          {pieces.map(({ name, note, projects }, i) => (
            <div key={name} hidden={selected !== i}>
              <h3 className="text-2xl font-semibold tracking-tight text-ice">{name}</h3>
              {note && <p className="mt-1.5 text-ice-dim">{note}</p>}
              {projects.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-x-5">
                  {projects.map((p) => (
                    <li key={p.slug}>
                      <Link href={`/projetos/${p.slug}`} className="inline-flex min-h-11 items-center text-[15px] text-ice underline decoration-ice-mute underline-offset-4 hover:decoration-ice">{p.name}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
        <div
          ref={rowRef}
          role="group"
          aria-label="Tecnologias"
          className="relative -mx-8 flex gap-2 overflow-x-auto px-8 py-1.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        >
          {pieces.map(({ name }, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={selected === i}
              onClick={() => { toy?.face(); setSelected(selected === i ? -1 : i); }}
              className="press h-11 shrink-0 cursor-pointer rounded-full border border-ice/20 px-4.5 text-[15px] font-medium text-ice hover:border-ice/60 aria-pressed:border-ice aria-pressed:bg-ice aria-pressed:text-obsidian"
            >
              {name}
            </button>
          ))}
        </div>
        {/* um botão só, para o foco ficar nele ao ativar; invisível, e não hidden: guarda o lugar para nada se deslocar quando o 3D chega */}
        <button
          type="button"
          aria-busy={wanted && !toy}
          onClick={() => { if (!toy) return setWanted(true); toy.kick(); setSelected(-1); }}
          className={`press mt-3.5 h-11 cursor-pointer rounded-full border border-ice/20 bg-obsidian-soft px-4.5 text-[15px] font-medium text-ice hover:border-ice/60 aria-busy:opacity-60 in-data-[motion=off]:hidden ${toy || offer ? "" : "invisible"}`}
        >
          {offer && !toy ? "Ativar 3D" : "Soltar as peças"}
        </button>
      </div>
    </>
  );
}
