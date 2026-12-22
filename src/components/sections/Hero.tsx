import { Fragment } from "react";
import { HeroBadge } from "@/components/HeroBadge";
import { Reveal } from "@/components/Reveal";
import { profile } from "@/content/profile";

/** Hero: texto à esquerda; à direita o crachá, na frente do nome correndo em letreiro. */
export const Hero = () => (
  <section id="inicio" aria-labelledby="hero-title" className="relative flex min-h-screen items-center overflow-x-clip px-8 pb-20 pt-28 md:px-16 lg:px-24 lg:py-24">
    <div className="grid w-full items-center gap-20 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
      <div className="relative z-10 max-w-2xl">
        <Reveal>
          <p className="mb-6 font-mono text-xs uppercase tracking-widest text-ice-dim sm:text-sm">
            {profile.role} · {profile.roleSecondary}
          </p>
        </Reveal>
        <Reveal delay={100} className="reveal-mask">
          <h1 id="hero-title" className="mb-6 text-5xl font-bold leading-[1.08] tracking-tight text-ice md:text-6xl xl:text-7xl">
            {profile.heroTitle[0]}
            <br />
            <span className="text-ice-mute">{profile.heroTitle[1]}</span>
            <br />
            {/* palavras com hífen não quebram no meio ("back-end") */}
            {profile.heroTitle[2].split(" ").map((w, i) => (
              <Fragment key={i}>{i > 0 && " "}<span className="whitespace-nowrap">{w}</span></Fragment>
            ))}
            <span className="sr-only"> — {profile.name}, {profile.roleFull}</span>
          </h1>
        </Reveal>
        <Reveal delay={200}>
          <p className="mb-10 max-w-md text-base leading-relaxed text-ice-dim">{profile.headline}</p>
        </Reveal>
        <Reveal delay={300}>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#projetos" className="press rounded-full bg-ice px-7 py-3.5 text-sm font-medium text-obsidian hover:bg-ice/90">
              Ver projetos
            </a>
            <a href={profile.cvPdf} download className="press rounded-full border border-ice/25 px-7 py-3.5 text-sm text-ice hover:border-ice/60">
              Baixar CV
            </a>
          </div>
        </Reveal>
      </div>

      <div className="relative grid place-items-center">
        <div aria-hidden className="marquee pointer-events-none absolute left-1/2 top-1/2 w-screen -translate-x-1/2 -translate-y-1/2 overflow-hidden lg:left-[-6rem] lg:right-[-6rem] lg:w-auto lg:translate-x-0">
          <div className="marquee-track flex w-max whitespace-nowrap text-[6rem] font-bold leading-none tracking-tighter text-ice/20 lg:text-[9rem]">
            {[0, 1].map((k) => <span key={k}>{profile.shortName} · {profile.shortName} ·&nbsp;</span>)}
          </div>
        </div>
        <HeroBadge />
      </div>
    </div>
  </section>
);
