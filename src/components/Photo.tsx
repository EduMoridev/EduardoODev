import { profile } from "@/content/profile";

/** Foto recortada (sem fundo) dentro de um arco ice: o terno e o cabelo pretos sumiriam direto no obsidian. */
export function Photo() {
  return (
    <div className="mx-auto w-64 overflow-hidden rounded-b-3xl rounded-t-[10rem] bg-linear-to-b from-ice to-ice-mute pt-14 sm:w-80">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={profile.photo} alt={`Foto de ${profile.name}`} width={581} height={900} className="mx-auto w-[88%]" loading="lazy" />
    </div>
  );
}
