import { CubeStage } from "@/components/cube/CubeStage";
import { SectionHeader } from "@/components/SectionHeader";
import { isFilled, profile, projects } from "@/content/profile";

/** Cubo interativo: cada peça é uma tecnologia. Resolve os projetos aqui para não levar os textos deles ao navegador. */
export const CubeShowcase = () => {
  const { title, intro, pieces, orbit } = profile.cube;
  return (
    <section id="cubo" aria-labelledby="cubo-title" className="scroll-mt-16 px-8 py-16 md:px-16 md:py-20 lg:px-24">
      <div className="grid w-full max-w-6xl grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-x-14">
        <div className="lg:col-start-2 lg:self-end">
          <SectionHeader id="cubo-title" title="Onde eu uso" muted="cada uma." />
        </div>
        <CubeStage
          title={title}
          intro={intro}
          orbit={orbit}
          pieces={pieces.map(({ name, note, projects: slugs }) => ({
            name,
            note: isFilled(note) ? note : null,
            projects: projects.filter(({ slug }) => slugs.includes(slug)).map(({ slug, name }) => ({ slug, name })),
          }))}
        />
      </div>
    </section>
  );
};
