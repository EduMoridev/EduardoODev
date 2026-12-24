/** Metade de uma elipse com centro em (x, y); `sweep` 1 = metade de trás, 0 = da frente. */
export const arc = (rx: number, ry: number, x: number, y: number, sweep: number) =>
  rx > 2 ? `M${x - rx} ${y}A${rx} ${ry} 0 0 ${sweep} ${x + rx} ${y}` : "";

export const place = ({ style }: HTMLElement, x: number, y: number, scale: number, opacity: number, z: number) => {
  style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${scale})`;
  style.opacity = `${opacity}`;
  style.zIndex = `${z}`;
};

/** Anel e nomes em volta do cubo, que fica entre as duas metades (canvas em z 2); quem anima posiciona tudo. */
export const Orbit = ({ names }: { names: string[] }) => (
  <>
    {[1, 3].map((z) => (
      <svg key={z} className="pointer-events-none absolute inset-0 size-full" style={{ zIndex: z }}>
        <path className="orbit-arc fill-none stroke-ice-mute/50 stroke-[1.2]" />
      </svg>
    ))}
    {names.map((name) => (
      <span key={name} className="orbit-pill pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full border border-obsidian-line bg-obsidian-soft px-3 py-2 text-[15px] font-medium leading-none opacity-0">{name}</span>
    ))}
  </>
);
