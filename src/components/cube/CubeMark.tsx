/** Cubo com E e M; as opacidades sobre obsidian dão os tons ice-dim (topo) e ice-mute (M). */
export const CubeMark = ({ className }: { className?: string }) => (
  <svg viewBox="14 6 92 106" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
    <path fillOpacity=".83" d="M18.43 34 60 10l41.57 24L60 58z" />
    <path d="M16.73 37 58.3 61v9.6L25.04 51.4V61L58.3 80.2v9.6L25.04 70.6v9.6L58.3 99.4v9.6L16.73 85z" />
    <path fillOpacity=".72" d="M61.7 61 103.27 37v48l-8.31 4.8V51.4l-8.32 4.8v38.4l-8.31 4.8V61l-8.32 4.8v38.4L61.7 109z" />
  </svg>
);
