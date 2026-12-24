# About-me — portfólio de Eduardo Silva Morishita

Portfólio de desenvolvedor front-end. Next.js 16 (App Router, 100% estático), React 19, TypeScript, Tailwind CSS v4, Framer Motion, three.js (cubo 3D) e um crachá que reage ao cursor.

## Rodar

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # lista o que falta preencher
npm run build
npm test         # testa o build no Chrome ou Edge instalado
```

## Editar conteúdo

Tudo fica em **`src/content/profile.ts`**. Campos `[PREENCHER: ...]` aparecem tracejados no site até serem preenchidos.

Arquivos que você precisa colocar em `public/`:
- `me.webp` — foto sem fundo, usada no crachá e na seção Sobre
- `kronos.svg` — logo da Kronos vetorizada (`fill="currentColor"`, tingível via CSS)
- `cv.pdf` — currículo em PDF
- screenshots dos projetos (ex.: `public/projetos/kronos.png`, depois preencha `image` no projeto)

## Feito para recrutador (e para a IA do recrutador)

| Recurso | Por quê |
|---|---|
| HTML estático com todo o conteúdo | Triagens por IA e ATS leem texto do servidor, não JS |
| `/cv` | Currículo em HTML semântico, uma coluna, imprime limpo em PDF |
| `/llms.txt` | Currículo em Markdown gerado do `profile.ts`, para LLMs |
| JSON-LD `Person` | Nome, cargo, skills e links como dados estruturados |
| `robots.txt` liberando GPTBot/ClaudeBot/PerplexityBot | O portfólio quer ser lido |
| Estudos de caso (problema → papel → resultado) | É o que tech lead avalia |
| Seção de Experiência | Ausente no vídeo de referência; é a primeira coisa que recrutador procura |
| Sem mural de comentários / formulário | Evita spam e conteúdo impróprio na frente do recrutador |

## Efeitos visuais

| Efeito | Arquivo | Notas |
|---|---|---|
| Abertura: peças com nomes de tecnologias formam o cubo, que se abre e revela o site | `components/Intro.tsx` | three.js; em `lite`, marca animada em CSS |
| Cubo interativo: girar, tocar numa peça, soltar as peças | `components/sections/CubeShowcase.tsx` + `components/cube/` (`CubeStage.tsx`; marca parada em `CubeMark.tsx`) | cena em `lib/cube/scene.ts`; textos das peças e do painel em `profile.cube` |
| Feixes verticais que se inclinam para o cursor | `components/background/LightStripes.tsx` | canvas 2D, 64 faixas |
| Crachá: inclina, revela a cor da foto, arrasto elástico | `components/HeroBadge.tsx` + `.spotlight` | Framer Motion; no toque arrasta só na horizontal |
| Letreiro atrás do crachá, títulos por máscara, foco nos vizinhos, projetos empilhados | `globals.css` (`.marquee`, `.reveal-mask`, `.stage`, `.stack`) | só CSS |
| Vidro com brilho que segue o mouse | `.glass` em `globals.css` + `GlassPointer.tsx` | `backdrop-filter` + `--gx/--gy` |
| Surgimento lento no scroll (1,1 s, cascata) | `Reveal.tsx` + `.reveal` em `globals.css` | sem JS = tudo visível |

**Níveis de movimento** (`src/lib/motion/level.ts`), decididos antes da 1ª pintura em `<html data-motion>`:
`full` (tudo) · `lite` (toque, ≤4 núcleos, ≤4 GB ou economia de dados: foto sempre colorida, glow em CSS; o cubo só vira 3D no botão "Ativar 3D") · `off` (reduced-motion: nada anima, sem abertura, cubo parado como marca).
Se o frame médio passar de 20 ms por 2 s, os feixes viram o glow estático, a abertura encerra e o cubo volta à marca parada.

Testar na URL: `?motion=full`, `?motion=lite`, `?motion=off`. `&degrade=0` desliga a degradação automática e registra o custo por frame em `window.__fxCost` (só para teste).

A abertura toca uma vez por sessão (`intro-seen` no `sessionStorage`), só na home e sem `#` na URL.

O three.js só entra por `import("@/lib/cube/scene")`, fora do JavaScript inicial.

Contraste medido no build de produção em 1440×900, com os feixes ativos e o cursor em várias posições: todos os textos visíveis medidos passam de 4,5:1.

## Deploy (Vercel)

Defina `NEXT_PUBLIC_SITE_URL` com a URL final (ex.: `https://seunome.dev`). JSON-LD, sitemap e llms.txt usam essa variável.


