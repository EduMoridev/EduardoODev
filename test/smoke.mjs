// Teste de navegador contra o build: `npm run build && npm test`. Usa o Chrome ou o Edge já instalado.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";

const PORT = 3111, URL = `http://localhost:${PORT}`;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", PORT], { stdio: ["ignore", "ignore", "inherit"] });
let browser;
try {
  for (let i = 0; ; i++) {
    assert.equal(server.exitCode, null, `servidor não subiu (rode o build; a porta ${PORT} precisa estar livre)`);
    try { await fetch(URL); break; } catch { assert(i < 40, "servidor não respondeu"); await new Promise((r) => setTimeout(r, 250)); }
  }
  browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch({ channel: "msedge" }));
  const open = async (path, prepare) => {
    const page = await browser.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await prepare?.(page);
    await page.goto(URL + path);
    return { page, errors };
  };
  const hidden = (page) => page.evaluate(() => [...document.querySelectorAll(".reveal")].filter((e) => {
    const s = getComputedStyle(e);
    return s.opacity !== "1" || s.clipPath.includes("100%");
  }).length);

  // cada página aponta para si mesma nos buscadores e nas prévias de link
  for (const path of ["/cv", "/projetos/kronos"]) {
    const { page } = await open(path);
    for (const [sel, attr] of [['link[rel="canonical"]', "href"], ['meta[property="og:url"]', "content"]])
      assert((await page.getAttribute(sel, attr)).endsWith(path), `${sel} errado em ${path}`);
    assert(await page.getAttribute('meta[property="og:image"]', "content"), `sem imagem de prévia em ${path}`);
    if (path !== "/cv") assert.equal(await page.getAttribute('meta[property="og:title"]', "content"), "Kronos");
  }

  // a stack do HTML do servidor não muda (os painéis novos leem do mesmo profile)
  {
    const { page } = await open("/cv");
    const stack = await page.evaluate((html) => Object.fromEntries(
      [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("#stack h3")].map((h) =>
        [h.textContent, [...h.parentElement.querySelectorAll("li > span:last-child")].map((e) => e.textContent)]),
    ), await (await fetch(URL)).text());
    assert.deepEqual(stack, {
      "Front-end": ["React", "Next.js", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "shadcn/ui", "HeroUI", "React Hook Form", "Motion", "GSAP"],
      "Back-end": ["Java", "Spring Boot", "Node.js", "APIs REST", "SQL", "Maven"],
      Linguagens: ["TypeScript", "JavaScript", "Java", "Python", "C", "C#", "C++", "PowerShell", "Rust"],
      "IDEs e IA": ["VS Code", "IntelliJ IDEA", "Cursor", "Antigravity", "Claude Code"],
      Ferramentas: ["Git", "GitHub", "Docker", "Vercel", "Apidog", "Figma", "Arduino"],
      "Gestão e métodos": ["Metodologias ágeis", "Trello", "Miro", "Notion"],
    });
  }

  // cookies bloqueados e virada de ano: a home abre sem erro
  {
    const { page, errors } = await open("/", (p) => p.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("denied", "SecurityError"); } });
      const RealDate = Date;
      window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super("2031-01-02"); } };
    }));
    await page.waitForTimeout(2000);
    assert(await page.locator("#hero-title").isVisible());
    assert.deepEqual(errors, []);
  }

  // cópia negada: abre o e-mail em vez de falhar calado
  {
    const { page, errors } = await open("/", (p) => p.addInitScript(() => {
      sessionStorage.setItem("intro-seen", "1");
      navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
    }));
    const mail = page.waitForEvent("request", { predicate: (r) => r.url().startsWith("mailto:"), timeout: 5000 });
    await page.locator("#contato button").click();
    await mail;
    assert.deepEqual(errors, []);
  }

  // impressão sem rolar e JS que não carrega: todo o texto aparece
  {
    const { page } = await open("/");
    await page.emulateMedia({ media: "print" });
    await page.waitForTimeout(100);
    assert.equal(await hidden(page), 0, "texto oculto na impressão");
  }
  {
    const { page } = await open("/", (p) => p.route("**/_next/static/**/*.js", (r) => r.abort()));
    assert(await hidden(page) > 0);
    await page.waitForTimeout(6000);
    assert.equal(await hidden(page), 0, "texto oculto sem JS");
  }
  console.log("ok");
} finally {
  await browser?.close();
  server.kill();
}
