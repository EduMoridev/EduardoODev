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
  // com barra de rolagem de verdade, para o teste da abertura ver se o layout se desloca
  const launch = (channel) => chromium.launch({ channel, ignoreDefaultArgs: ["--hide-scrollbars"] });
  browser = await launch("chrome").catch(() => launch("msedge"));
  const open = async (path, prepare, context = browser) => {
    const page = await context.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await prepare?.(page);
    await page.goto(URL + path);
    return { page, errors };
  };
  const hidden = (page) => page.evaluate(() => [...document.querySelectorAll(".reveal")].filter((e) => {
    const s = getComputedStyle(e);
    return s.opacity !== "1" || s.clipPath.includes("100%");
  }).length);

  // three.js baixado? Olha o conteúdo das respostas, porque o nome do arquivo muda a cada build
  const watchThree = (page) => {
    const found = [];
    page.on("response", (r) => { if (r.url().includes(".js")) found.push(r.text().then((t) => t.includes("WebGLRenderer"), () => false)); });
    return async () => (await Promise.all(found)).includes(true);
  };
  // anota cada estado de <html data-intro> com a hora em que mudou; null = abertura encerrada
  const trackIntro = (page) => page.addInitScript(() => {
    window.__states = [];
    new MutationObserver(() => {
      const state = document.documentElement.getAttribute("data-intro");
      if (state !== (__states.at(-1)?.[0] ?? null)) __states.push([state, performance.now()]);
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-intro"] });
  });
  const states = (page) => page.evaluate(() => __states.map(([state]) => state));
  const lasted = (page) => page.evaluate(() => __states.at(-1)[1] - __states[0][1]);
  const until = (page, state) => page.waitForFunction((s) => __states.length && __states.at(-1)[0] === s, state, { timeout: 8000 });
  const covered = (page) => page.evaluate(() => {
    const cover = document.querySelector(".intro"); // só existe na home
    return !!cover && getComputedStyle(cover).display !== "none" || getComputedStyle(document.documentElement).overflowY === "hidden";
  });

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
    assert(await page.evaluate(() => "intro" in document.documentElement.dataset), "a abertura não tocou com storage bloqueado");
    await page.waitForFunction(() => !("intro" in document.documentElement.dataset), null, { timeout: 8000 });
    assert(!await covered(page), "cobertura presa com storage bloqueado");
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
    const { page } = await open("/?motion=full");
    await page.emulateMedia({ media: "print" });
    assert.deepEqual(await page.evaluate(() => ["intro" in document.documentElement.dataset, getComputedStyle(document.querySelector(".intro")).display]),
      [true, "none"], "a abertura sai na impressão");
    await page.waitForTimeout(100);
    assert.equal(await hidden(page), 0, "texto oculto na impressão");
  }
  {
    const { page } = await open("/?motion=full", async (p) => { await trackIntro(p); await p.route("**/_next/static/**/*.js", (r) => r.abort()); });
    assert(await hidden(page) > 0);
    await until(page, null);
    assert.deepEqual(await states(page), ["wait", "flat", null]);
    assert(await lasted(page) < 2500 && !await covered(page), "cobertura presa sem JS");
    await page.waitForTimeout(6000);
    assert.equal(await hidden(page), 0, "texto oculto sem JS");
  }

  // as páginas já testadas seguem animando e roubariam tempo da abertura em 3D
  for (const context of browser.contexts()) await context.close();

  // abertura em 3D: roda até o fim, libera a página sem deslocar nada e não repete na sessão
  {
    const context = await browser.newContext(), path = "/?motion=full&degrade=0";
    let three;
    const prepare = async (p) => { await trackIntro(p); three = watchThree(p); };
    // a 1ª visita só põe o three.js no cache: aqui importa a animação, não a rede
    const warm = await open(path, prepare, context);
    await until(warm.page, null);
    await warm.page.close();

    const { page, errors } = await open(path, prepare, context);
    const edge = () => page.evaluate(() => document.querySelector("header").getBoundingClientRect().right);
    await until(page, "play");
    assert(await covered(page));
    const before = await edge();
    await until(page, null);
    assert.deepEqual(await states(page), ["wait", "play", null]);
    const ms = await lasted(page);
    assert(ms > 3000 && ms < 6200, `abertura durou ${ms} ms`);
    assert(await three(), "o detector não achou o three.js");
    assert(!await covered(page), "a abertura não liberou a página");
    assert(await page.evaluate(() => innerWidth > document.documentElement.clientWidth), "sem barra de rolagem para medir");
    assert.equal(await edge(), before, "o layout se deslocou no fim da abertura");
    assert.deepEqual(errors, []);
    await page.reload();
    await page.waitForTimeout(500);
    assert.deepEqual(await states(page), [], "a abertura tocou de novo na mesma sessão");
    await page.close();

    // "Pular" e Esc encerram na hora
    for (const skip of [(b) => b.click(), (b) => b.page().keyboard.press("Escape")]) {
      const { page } = await open(path, prepare, context), button = page.getByRole("button", { name: "Pular" });
      await until(page, "play");
      assert((await button.boundingBox()).height >= 44);
      await skip(button);
      assert(!await covered(page), "pular não encerrou");
      assert.deepEqual(await page.evaluate(() => [sessionStorage.getItem("intro-seen"), location.hash]), ["1", ""]);
      await page.close();
    }

    // sair da home no meio (navegação sem recarregar) encerra, e voltar não mostra a cobertura de novo
    {
      const { page, errors } = await open(path, prepare, context);
      await until(page, "play");
      await page.evaluate(() => document.querySelector('a[href="/projetos/kronos"]').click());
      await page.waitForURL("**/projetos/kronos");
      await page.waitForFunction(() => !document.querySelector(".intro"));
      await page.waitForTimeout(100);
      assert.deepEqual(await states(page), ["wait", "play", null], "a abertura continuou fora da home");
      assert(!await covered(page), "página travada depois de sair da home");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("intro-seen")), "1");
      await page.goBack();
      await page.waitForSelector(".intro", { state: "attached" });
      assert(!await covered(page), "a cobertura voltou com a home");
      assert.deepEqual(errors, []);
    }
    await context.close();
  }

  // sem 3D: nível leve, desligado, âncora, sem WebGL e three.js atrasado
  const check = async ([path, expected, downloads, prepare]) => {
    let three;
    const logged = [];
    const { page, errors } = await open(path, async (p) => {
      await trackIntro(p);
      three = watchThree(p);
      p.on("console", (m) => { if (m.type() === "error") logged.push(m.text()); });
      await prepare?.(p);
    });
    for (let i = 0; downloads && i < 20 && !await three(); i++) await page.waitForTimeout(250);
    if (expected.length) await until(page, null);
    await page.waitForTimeout(1500); // tempo para algo indevido aparecer
    assert.deepEqual(await states(page), expected, path);
    assert(!await covered(page), `cobertura presa em ${path}`);
    assert.equal(await three(), downloads, `three.js em ${path}`);
    if (expected[0] === "lite") assert(await lasted(page) < 1600, "a abertura leve demorou");
    assert.deepEqual([...errors, ...logged], []);
    await page.close();
  };
  await Promise.all([
    ["/?motion=lite", ["lite", null], false],
    ["/?motion=off", [], false],
    ["/?motion=full#projetos", [], false],
  ].map(check));
  // uma por vez: com a máquina ocupada, o React chega depois do prazo e nem pede o three.js
  for (const args of [
    ["/?motion=full", ["wait", "flat", null], true, (p) => p.addInitScript(() => {
      const { getContext } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type.startsWith("webgl") ? null : getContext.call(this, type, ...rest); };
    })],
    ["/?motion=full", ["wait", "flat", null], true, (p) => p.route("**/*.js", async (route) => {
      const response = await route.fetch(), body = await response.text();
      if (body.includes("WebGLRenderer")) await new Promise((r) => setTimeout(r, 2500));
      await route.fulfill({ response, body });
    })],
  ]) await check(args);
  console.log("ok");
} finally {
  await browser?.close();
  server.kill();
}
