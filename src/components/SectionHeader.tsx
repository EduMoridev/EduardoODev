import { Reveal } from "./Reveal";

/** Cabeçalho numerado do portfólio antigo: "01 ── ABOUT" + título em duas cores; sem número, só o título. */
export function SectionHeader({ n, label, title, muted, id }: {
  n?: string; label?: string; title: string; muted: string; id: string;
}) {
  return (
    <>
      {n && (
        <Reveal>
          <div className="mb-10 flex items-center gap-4">
            <span className="font-mono text-sm text-ice">{n}</span>
            <div className="h-px w-12 bg-ice/60" />
            <span className="font-mono text-xs uppercase tracking-[0.3em] text-ice-mute">{label}</span>
          </div>
        </Reveal>
      )}
      <Reveal delay={100} className="reveal-mask">
        <h2 id={id} className="mb-14 text-4xl font-bold leading-tight text-ice md:text-6xl tracking-tight">
          {title} <span className="text-ice-mute">{muted}</span>
        </h2>
      </Reveal>
    </>
  );
}
