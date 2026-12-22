import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SectionHeader } from "@/components/SectionHeader";
import { projects } from "@/content/profile";

/** Projetos em cartões que se sobrepõem no scroll (.stack em globals.css); o título de cada um continua à vista. */
export const Projects = () => (
  <section id="projetos" aria-labelledby="proj-title" className="scroll-mt-16 px-8 py-16 md:px-16 md:py-20 lg:px-24">
    <div className="w-full max-w-5xl">
      <SectionHeader n="04" label="Projetos" id="proj-title" title="Trabalhos" muted="selecionados." />
      <ol className="stack space-y-4">
        {projects.map((p, i) => (
          <li key={p.slug} style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/projetos/${p.slug}`} className="group block rounded-2xl border border-obsidian-line bg-obsidian-soft px-6 pb-8 pt-4 shadow-[0_-12px_30px_-12px_rgb(0_0_0/0.7)] transition-colors duration-300 hover:border-ice/40 md:px-8">
              <article className="flex flex-col gap-6 md:flex-row md:items-start">
                <span className="shrink-0 font-mono text-sm text-ice-mute transition-colors duration-300 group-hover:text-ice">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="flex-1">
                  <div className="mb-5 flex items-start justify-between gap-4">
                    <h3 className="flex items-center gap-3 text-lg font-semibold text-ice">
                      {p.logo && <Logo src={p.logo} label={`Logo ${p.name}`} className="size-6 text-ice" />}
                      {p.name}
                    </h3>
                    <span className={`shrink-0 px-2 py-1 font-mono text-xs ${p.status === "Em desenvolvimento" ? "bg-ice/10 text-ice" : "bg-obsidian text-ice-dim"}`}>
                      {p.status}
                    </span>
                  </div>
                  <p className="mb-1 text-sm text-ice">{p.tagline}</p>
                  <p className="mb-4 text-sm leading-relaxed text-ice-dim">{p.problem}</p>
                  <div className="flex flex-wrap gap-2">
                    {p.stack.map((t) => <span key={t} className="border border-ice/10 bg-obsidian/80 px-2 py-1 font-mono text-xs text-ice-mute">{t}</span>)}
                  </div>
                </div>
                <span aria-hidden className="shrink-0 text-lg text-ice-mute transition-all duration-300 group-hover:translate-x-1 group-hover:text-ice">→</span>
              </article>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
