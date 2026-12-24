"use client";

import { CubeMark } from "@/components/cube/CubeMark";
import { FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { profile } from "@/content/profile";

export const NAV = [
  { id: "sobre", label: "Sobre" },
  { id: "experiencia", label: "Experiência" },
  { id: "stack", label: "Stack" },
  { id: "projetos", label: "Projetos" },
  { id: "certificados", label: "Certificados" },
  { id: "contato", label: "Contato" },
];

/** Navbar do portfólio antigo: transparente no topo, vidro ao rolar. */
export const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${scrolled ? "border-b border-ice/5 bg-obsidian/80 backdrop-blur-md" : "bg-transparent"}`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-8">
        <a href="#inicio" className="group flex items-center gap-2">
          <CubeMark className="size-8 text-ice transition-transform duration-300 group-hover:scale-105" />
          <span className="text-sm font-bold tracking-widest text-ice">{profile.shortName.split(" ")[0].toUpperCase()}</span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {NAV.map(({ id, label }) => (
            <a key={id} href={`#${id}`} className="text-sm tracking-wider text-ice-dim transition-colors duration-200 hover:text-ice">
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <a href="/cv" className="inline-flex items-center gap-2 px-3 py-2 text-sm tracking-wider text-ice-dim transition-colors hover:text-ice">
            <FileText className="size-4" /> CV
          </a>
          <a href="#contato" className="press rounded-full border border-ice/20 px-5 py-2 text-sm tracking-wider text-ice hover:border-ice/60">
            Contato
          </a>
        </div>
      </div>
    </header>
  );
};
