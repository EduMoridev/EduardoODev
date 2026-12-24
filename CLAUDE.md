# CLAUDE.md — regras do projeto About-me

Portfólio pessoal de Eduardo Silva Morishita (Next.js 16 · React 19 · TypeScript · Tailwind v4 · Framer Motion).

## Regras inegociáveis
1. **Nunca invente informação pessoal.** Projetos, datas, números, empresas, links: se não estiver em `src/content/profile.ts` ou não tiver sido dito pelo Eduardo, PERGUNTE. Placeholders usam o formato `[PREENCHER: ...]`.
2. **Fonte única de conteúdo:** `src/content/profile.ts`. Componentes, `/cv`, `/llms.txt` e JSON-LD leem dali. Não hardcode texto de conteúdo em componente.
3. **Commits só em nome do Eduardo (EduMoridev).** Não adicione linhas `Co-Authored-By` nem atribuição a IA em commits ou PRs.
4. **Paleta fechada** Obsidian Black (fundo `obsidian` #0A0B0D) + Ice Gray (`ice` #DDE3E9): use apenas os tokens de `src/app/globals.css` (`obsidian`, `obsidian-deep`, `obsidian-soft`, `obsidian-line`, `ice`, `ice-dim`, `ice-mute`). Nada de cores soltas. A foto fica sempre sobre fundo ice (o terno preto some no obsidian).
5. **Legível por máquina:** todo conteúdo precisa existir no HTML gerado no servidor (abas usam `hidden`, não render condicional). IAs de triagem e ATS não executam JS de forma confiável.
6. **O crachá é enfeite, não conteúdo:** `HeroBadge.tsx` mostra só foto, nome e cargo, já vem no HTML do servidor e reage ao cursor; nada importante pode depender dele.

7. **Efeitos de fundo não podem custar legibilidade:** ao mexer em intensidade de `LightStripes`, meça o contraste de cada texto sobre o fundo com os efeitos ativos (≥ 4,5:1; 3:1 para texto ≥ 24 px). Texto pequeno que fica sobre a área do feixe vai num pill com fundo (`bg-obsidian/80`).
8. **Conteúdo nunca depende de animação:** `.reveal` só esconde quando `<html data-motion>` é `full`/`lite`. Não use bibliotecas de reveal que escondem por padrão.
9. **three.js só entra por `import("@/lib/cube/scene")` dinâmico**, para não ir ao JavaScript inicial. Fora de `scene.ts`, só `import type`.

## Comandos
- `npm run dev` — desenvolvimento (http://localhost:3000)
- `npm run build` — build de produção (precisa passar antes de qualquer commit)
- `npm run check` — lista placeholders `[PREENCHER]` pendentes
- `npm test` — teste de navegador contra o build (usa o Chrome ou o Edge instalado)

## Mapa
- `src/content/profile.ts` — todo o conteúdo
- `src/lib/seo.ts` — JSON-LD (schema.org Person) e currículo em Markdown
- `src/app/page.tsx` — home (Intro, Navbar, SideNav e as seções de `src/components/sections`)
- `src/app/cv/page.tsx` — currículo HTML semântico, ATS-friendly e imprimível
- `src/app/projetos/[slug]/page.tsx` — estudo de caso por projeto (SSG)
- `src/app/llms.txt/route.ts`, `robots.ts`, `sitemap.ts` — camada para buscadores/IA
- `src/lib/cube/scene.ts` — cena three.js do cubo (`createCube`; devolve `null` sem WebGL2)
- `src/components/cube` — `CubeMark` (marca em SVG), `Orbit` (anel de nomes) e `CubeStage` (cubo interativo e painel)
- `src/components/sections/CubeShowcase.tsx` — seção do cubo na home; textos das peças e do painel em `profile.cube`
- `src/components/Intro.tsx` — abertura da home; estados de `<html data-intro>` em `src/lib/motion/level.ts`
- `src/components/HeroBadge.tsx` — crachá reativo (inclinação, revelação de cor, arrasto elástico)
