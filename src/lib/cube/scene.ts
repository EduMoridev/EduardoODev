import {
  BoxGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera,
  PointLight, Raycaster, Scene, Shape, Vector2, Vector3, WebGLRenderer,
} from "three";

export type Face = "T" | "E" | "M";
type Point = [x: number, y: number];

export interface CubePart {
  /** Posição em SHAPE; igual nos dois lados do cubo. */
  index: number;
  /** 0 = frente, 1 = verso. */
  side: number;
  /** Onde a peça flutua antes de encaixar, em frações da meia tela (x para a direita, y para cima). */
  scatter: Point;
  /** Desloca a peça, no espaço da face. */
  mover: Group;
  /** Gira e escala em torno do próprio centro; o brilho é `mesh.material.emissiveIntensity`. */
  mesh: Mesh<ExtrudeGeometry, MeshStandardMaterial>;
  /** Centro da peça montada, com o cubo sem rotação. */
  home: Vector3;
  /** Para fora da face, no mesmo espaço do `mover`. */
  normal: Vector3;
  /** Estado da mola, para quem anima. */
  position: Vector3;
  velocity: Vector3;
  /** Quanto a peça tomba em cada eixo quando está solta. */
  spin: [number, number, number];
}

export interface CubeScene {
  cube: Group;
  core: Mesh;
  /** Grupos das três faces da frente (T0, E0 e M0 do protótipo). */
  faces: Record<Face, Group>;
  parts: CubePart[];
  /** Clarão do encaixe; começa apagado. */
  flash: PointLight;
  /** Direita e cima da tela, em coordenadas do mundo. */
  R: Vector3;
  V: Vector3;
  /** Tela de w × h px, com o centro do cubo em (x, y) e `unit` px por unidade. */
  fit(w: number, h: number, x: number, y: number, unit: number): void;
  render(): void;
  /** Índice da peça no último quadro desenhado; -1 = miolo, -2 = nada. */
  pick(ndcX: number, ndcY: number): number;
  dispose(): void;
}

const hook: Point[] = [[.03, .03], [.97, .03], [.97, .2], [.2, .2], [.2, .97], [.03, .97]];
const rect = (a: number, b: number, c: number, d: number): Point[] => [[a, b], [c, b], [c, d], [a, d]];
// Ordem: topo, três peças do E, três peças do M
const SHAPE: [Face, Point[], Point][] = [
  ["T", rect(.03, .03, .97, .97), [0, .62]],
  ["E", hook, [-.64, .5]], ["E", rect(.2, .415, .97, .585), [-.68, -.1]], ["E", rect(.2, .8, .97, .97), [-.42, -.52]],
  ["M", hook, [.64, .5]], ["M", rect(.415, .2, .585, .97), [.7, -.12]], ["M", rect(.8, .2, .97, .97), [.38, -.58]],
];

/** Cubo com E e M; `bothSides` repete as letras no verso. Devolve null sem WebGL2. */
export function createCube(canvas: HTMLCanvasElement, bothSides: boolean): CubeScene | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context || context.isContextLost()) return null;

  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const ice = token("ice"), iceMute = token("ice-mute");
  const color: Record<Face, string> = { T: token("ice-dim"), E: ice, M: iceMute };

  const renderer = new WebGLRenderer({ canvas, context });
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, .1, 200), cube = new Group();
  camera.position.set(50, 50, 50);
  camera.lookAt(0, 0, 0);
  // Intensidades recalibradas para os tons ice: a luz principal não alcança o M, que depende só da hemisférica
  const key = new DirectionalLight(ice, 3.8), flash = new PointLight(ice, 0, 0, 0);
  key.position.set(-2, 5, 7);
  flash.position.set(5, 5, 5);
  scene.add(cube, new HemisphereLight(ice, iceMute, 1.35), key, flash);

  const core = new Mesh(new BoxGeometry(1.92, 1.92, 1.92), new MeshStandardMaterial({ color: token("obsidian-soft"), roughness: .7 }));
  cube.add(core);

  const parts: CubePart[] = [];
  const [faces] = (bothSides ? [0, 1] : [0]).map((side) => {
    const groups: Record<Face, Group> = { T: new Group(), E: new Group(), M: new Group() };
    for (const group of Object.values(groups)) group.rotation.y = side * Math.PI;
    cube.add(...Object.values(groups));
    SHAPE.forEach(([face, points, scatter], index) => {
      if (side && face === "T") return;
      const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length, cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
      const mesh = new Mesh(
        new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2((x - cx) * 2, (cy - y) * 2))), { depth: .1, bevelSize: .018, bevelThickness: .018 }),
        new MeshStandardMaterial({ color: color[face], roughness: .38, metalness: .08, emissive: ice, emissiveIntensity: 0 }),
      );
      const inner = new Group(), holder = new Group(), mover = new Group();
      inner.position.set(cx * 2 - 1, 1 - cy * 2, .97);
      if (face === "M") holder.rotation.y = Math.PI / 2;
      if (face === "T") holder.rotation.x = -Math.PI / 2;
      groups[face].add(mover.add(holder.add(inner.add(mesh))));
      parts.push({
        index, side, scatter, mover, mesh,
        home: inner.getWorldPosition(new Vector3()),
        normal: new Vector3(+(face === "M"), +(face === "T"), +(face === "E")),
        position: new Vector3(), velocity: new Vector3(),
        spin: [Math.sin(index * 2.1 + side), Math.cos(index * 1.7), Math.sin(index + 1)],
      });
    });
    return groups;
  });

  const raycaster = new Raycaster(), solids = [core, ...parts.map((part) => part.mesh)];
  return {
    cube, core, faces, parts, flash,
    R: new Vector3(1, 0, -1).normalize(), V: new Vector3(-1, 2, -1).normalize(),
    fit(w, h, x, y, unit) {
      renderer.setDrawingBufferSize(w, h, Math.min(devicePixelRatio, 2));
      camera.left = -x / unit; camera.right = (w - x) / unit;
      camera.top = y / unit; camera.bottom = -(h - y) / unit;
      camera.updateProjectionMatrix();
    },
    render: () => renderer.render(scene, camera),
    pick(ndcX, ndcY) {
      raycaster.setFromCamera(new Vector2(ndcX, ndcY), camera);
      const hit = raycaster.intersectObjects(solids)[0];
      return hit ? parts.find((part) => part.mesh === hit.object)?.index ?? -1 : -2;
    },
    dispose() {
      for (const { geometry, material } of solids) { geometry.dispose(); material.dispose(); }
      // O contexto sobrevive no canvas: devolve o estado padrão para o próximo createCube
      renderer.resetState();
      renderer.dispose();
      // O canvas continua na página e seguraria a memória de vídeo do último tamanho
      canvas.width = canvas.height = 1;
    },
  };
}
