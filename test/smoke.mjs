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
  const seen = (p) => p.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
  const states = (page) => page.evaluate(() => __states.map(([state]) => state));
  const lasted = (page) => page.evaluate(() => __states.at(-1)[1] - __states[0][1]);
  // a abertura em 3D tocou? Em máquina lenta ela perde o prazo de 1,2 s e vira "flat"
  const plays = async (page) => {
    await page.waitForFunction(() => __states.some(([s]) => s === "play" || s === "flat"), null, { timeout: 8000 });
    return !(await states(page)).includes("flat");
  };
  // abre em até 3 páginas novas até `ready`: um atraso da máquina passa, um defeito falha nas três
  const openInTime = async (ready, path, prepare, context) => {
    for (let i = 0; i < 3; i++) {
      const opened = await open(path, prepare, context);
      if (await ready(opened.page)) return opened;
      assert.deepEqual(opened.errors, []);
      await opened.page.close();
    }
    assert.fail(`o 3D perdeu o prazo da abertura 3 vezes em ${path}: abertura quebrada ou máquina lenta demais`);
  };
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

  // painel do cubo: tudo no HTML do servidor; sem 3D, os botões trocam a nota sem deslocar a página
  for (const motion of ["lite", "off"]) {
    const { page, errors } = await open(`/?motion=${motion}`, seen);
    const html = await (await fetch(URL)).text();
    assert(!html.includes("Ativar 3D"), "sem JS, o botão do 3D não funcionaria");
    const server = await page.evaluate((html) => {
      const all = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("#cubo [aria-live] > div")];
      return all.map((e) => [e.hidden, e.querySelector("h3").textContent, e.querySelector("p").textContent, [...e.querySelectorAll("a")].map((a) => a.getAttribute("href").replace("/projetos/", "")).join()]);
    }, html);
    const used = "kronos,usantoosfps,calculadora-penal";
    assert.deepEqual(server, [
      [false, "Sete peças, uma stack", "Cada peça do cubo é uma tecnologia. Escolha uma para ver onde eu uso.", ""],
      [true, "Git", "Versiono todos os meus projetos com Git e GitHub.", ""],
      [true, "Java", "Minha linguagem de back-end, estudada no curso Java com Spring Boot da Rocketseat.", ""],
      [true, "Spring Boot", "Framework que uso para APIs REST, estudado no curso Java com Spring Boot da Rocketseat.", ""],
      [true, "Rust", "Parte nativa do ZeroStackLabs, meu app desktop para Windows em Tauri 2.", ""],
      [true, "Next.js", "Kronos, UsantoosFps e Calculadora Penal Fronteira.", used],
      [true, "TypeScript", "Interfaces da Kronos e dos sites que entrego como freelancer.", used],
      [true, "Python", "Curso Linguagem de Programação Python – Básico, da Fundação Bradesco.", ""],
    ]);

    const buttons = page.locator('#cubo [role="group"] button'), row = page.locator('#cubo [role="group"]');
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await buttons.first().evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
      const measure = () => row.evaluate((e) => [scrollY, e.getBoundingClientRect().top, document.documentElement.scrollHeight]);
      const rest = await measure();
      for (const button of await buttons.all()) {
        await button.evaluate((e) => { e.focus({ preventScroll: true }); e.click(); });
        const name = await button.textContent();
        assert.deepEqual(await page.locator("#cubo h3:visible").allTextContents(), [name]);
        assert.deepEqual(await page.locator("#cubo [aria-live] p:visible").allTextContents(), [server.find(([, title]) => title === name)[2]]);
        assert.deepEqual(await page.locator('#cubo [aria-pressed="true"]').allTextContents(), [name]);
        assert.equal(await page.evaluate(() => document.activeElement.textContent), name, "a escolha tirou o foco do botão");
        assert.deepEqual(await measure(), rest, `${name} deslocou a página em ${width} px`);
        assert((await button.boundingBox()).height >= 44);
      }
      await page.waitForFunction(() => { // a fileira rola até o botão escolhido
        const b = document.querySelector('#cubo [aria-pressed="true"]').getBoundingClientRect();
        return b.left >= 0 && b.right <= innerWidth;
      });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `rolagem horizontal em ${width} px`);
      await buttons.last().click();
      assert.deepEqual(await page.locator("#cubo h3:visible").allTextContents(), ["Sete peças, uma stack"], "o segundo clique não soltou a peça");
    }
    assert(!await page.getByRole("button", { name: "Soltar as peças" }).isVisible());
    assert.equal(await page.getByRole("button", { name: "Ativar 3D" }).isVisible(), motion === "lite");
    if (motion === "off") assert.equal(await page.locator("#cubo button").last().evaluate((e) => getComputedStyle(e).display), "none", "sobrou o vão do botão");
    assert(!await page.getByText("Arraste para girar").isVisible());
    assert.deepEqual(errors, []);
  }

  // cookies bloqueados e virada de ano: a home abre sem erro
  {
    const { page, errors } = await open("/", async (p) => { await trackIntro(p); await p.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", { get() { throw new DOMException("denied", "SecurityError"); } });
      const RealDate = Date;
      window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super("2031-01-02"); } };
    }); });
    assert((await states(page))[0], "a abertura não tocou com storage bloqueado");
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
    const { page } = await open("/?motion=full", seen);
    // estado posto à mão: a abertura de verdade pode já ter acabado aqui
    const display = () => page.evaluate(() => {
      document.documentElement.dataset.intro = "wait";
      return getComputedStyle(document.querySelector(".intro")).display;
    });
    assert.equal(await display(), "block", "a abertura não aparece na tela");
    await page.emulateMedia({ media: "print" });
    assert.equal(await display(), "none", "a abertura sai na impressão");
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

    const { page, errors } = await openInTime(plays, path, prepare, context);
    const edge = () => page.evaluate(() => document.querySelector("header").getBoundingClientRect().right);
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
      const { page } = await openInTime(plays, path, prepare, context), button = page.getByRole("button", { name: "Pular" });
      assert((await button.boundingBox()).height >= 44);
      await skip(button);
      assert(!await covered(page), "pular não encerrou");
      assert.deepEqual(await page.evaluate(() => [sessionStorage.getItem("intro-seen"), location.hash]), ["1", ""]);
      await page.close();
    }

    // sair da home no meio (navegação sem recarregar) encerra, e voltar não mostra a cobertura de novo
    {
      const { page, errors } = await openInTime(plays, path, prepare, context);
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

  // o 3D que não chega ou não aguenta devolve a marca parada, e o painel segue funcionando
  const still = async (page, offered = false) => {
    await page.waitForFunction(() => document.querySelector("#cubo canvas").checkVisibility() === false);
    assert(await page.locator("#cubo svg").first().isVisible(), "a marca não voltou");
    assert(!await page.getByText("Arraste para girar").isVisible(), "a dica ficou sem o 3D");
    assert(!await page.getByRole("button", { name: "Soltar as peças" }).isVisible(), "o botão de soltar ficou sem o 3D");
    assert.equal(await page.getByRole("button", { name: "Ativar 3D" }).isVisible(), offered);
    const java = page.getByRole("button", { name: "Java", exact: true });
    if (await java.getAttribute("aria-pressed") === "false") await java.click();
    assert.deepEqual(await page.locator("#cubo h3:visible").allTextContents(), ["Java"]);
  };
  const near = (page) => page.locator("#cubo").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  const noWebGL = (p) => p.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type.startsWith("webgl") ? null : getContext.call(this, type, ...rest); };
  });
  const noThree = (p) => p.route("**/*.js", async (route) => {
    const response = await route.fetch(), body = await response.text();
    await (body.includes("WebGLRenderer") ? route.abort() : route.fulfill({ response, body }));
  });
  await Promise.all([["lite", noWebGL], ["full", noWebGL], ["lite", noThree], ["full", noThree]].map(async ([motion, broken]) => {
    let three;
    const logged = [], aborted = [];
    const { page, errors } = await open(`/?motion=${motion}`, async (p) => {
      await seen(p);
      three = watchThree(p);
      p.on("console", (m) => { if (m.type() === "error") logged.push([m.location().url, m.text()]); });
      p.on("requestfailed", (r) => { if (r.url().endsWith(".js")) aborted.push(r.url()); });
      await broken(p);
    });
    await near(page);
    if (motion === "lite") await page.getByRole("button", { name: "Ativar 3D" }).click();
    for (let i = 0; i < 40 && !(aborted.length || await three()); i++) await page.waitForTimeout(100);
    assert.equal(broken === noThree ? aborted.length : +await three(), 1, "o 3D nem foi pedido");
    if (motion === "lite") await page.getByRole("button", { name: "Ativar 3D" }).waitFor({ state: "hidden" });
    await page.waitForTimeout(500); // tempo para algo indevido aparecer
    await still(page);
    // o aviso de rede do arquivo que o teste abortou é do navegador, não nosso
    assert.deepEqual([...errors, ...logged], aborted.map((url) => [url, "Failed to load resource: net::ERR_FAILED"]));
    await page.close();
  }));

  // lentidão só na abertura não desliga os feixes do fundo; lentidão que continua depois dela desliga
  {
    const { page } = await openInTime(plays, "/?motion=full", async (p) => {
      await trackIntro(p);
      await p.addInitScript(() => {
        const native = window.requestAnimationFrame.bind(window);
        window.__slow = true;
        window.requestAnimationFrame = (frame) => (__slow ? setTimeout(() => frame(performance.now()), 40) : native(frame));
        addEventListener("intro-end", () => { window.__slow = false; });
      });
    });
    const stripes = page.locator("canvas.fixed");
    await until(page, null);
    await page.waitForTimeout(3500);
    assert.equal(await stripes.count(), 1, "a abertura desligou os feixes do fundo");
    await page.evaluate(() => { window.__slow = true; });
    await stripes.waitFor({ state: "detached", timeout: 8000 });
    await page.close();
  }

  // máquina lenta (quadros de 40 ms): o cubo sai, não volta sozinho e só o nível leve oferece de novo
  await Promise.all(["full", "lite"].map(async (motion) => {
    const { page, errors } = await open(`/?motion=${motion}`, async (p) => {
      await seen(p);
      await p.addInitScript(() => {
        window.requestAnimationFrame = (frame) => setTimeout(() => frame(performance.now()), 40);
        window.cancelAnimationFrame = clearTimeout;
      });
    });
    await near(page);
    if (motion === "lite") await page.getByRole("button", { name: "Ativar 3D" }).click();
    await page.getByRole("button", { name: "Soltar as peças" }).waitFor();
    await still(page, motion === "lite");
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(300);
    await near(page);
    await page.waitForTimeout(700);
    assert(!await page.locator("#cubo canvas").isVisible(), "o 3D voltou sozinho");
    await still(page, motion === "lite");
    if (motion === "lite") { // a cena descartada pode ser criada de novo no mesmo canvas
      await page.getByRole("button", { name: "Ativar 3D" }).click();
      await page.getByRole("button", { name: "Soltar as peças" }).waitFor();
    }
    assert.deepEqual(errors, []);
    await page.close();
  }));

  // sem 3D: nível leve, desligado, âncora, sem WebGL e three.js atrasado
  const check = async ([path, expected, downloads, prepare]) => {
    let three;
    const logged = [];
    // depois do prazo, o React nem pede o three.js
    const asked = async (page) => {
      for (let i = 0; downloads && i < 20 && !await three(); i++) await page.waitForTimeout(250);
      return !downloads || three();
    };
    const { page, errors } = await openInTime(asked, path, async (p) => {
      await trackIntro(p);
      three = watchThree(p);
      p.on("console", (m) => { if (m.type() === "error") logged.push(m.text()); });
      await prepare?.(p);
    });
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
    ["/?motion=full#sobre", [], false],
  ].map(check));
  // uma por vez: com a máquina ocupada, o React chega depois do prazo e nem pede o three.js
  for (const args of [
    ["/?motion=full", ["wait", "flat", null], true, noWebGL],
    ["/?motion=full", ["wait", "flat", null], true, (p) => p.route("**/*.js", async (route) => {
      const response = await route.fetch(), body = await response.text();
      if (body.includes("WebGLRenderer")) await new Promise((r) => setTimeout(r, 2500));
      await route.fulfill({ response, body });
    })],
  ]) await check(args);

  // cubo em 3D: só carrega perto da seção; tocar, arrastar e soltar as peças
  {
    let three;
    const { page, errors } = await open("/?motion=full&degrade=0", async (p) => {
      three = watchThree(p);
      await p.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
    });
    const canvas = page.locator("#cubo canvas"), kick = page.getByRole("button", { name: "Soltar as peças" });
    const pressed = () => page.locator('#cubo [aria-pressed="true"]').allTextContents();
    await page.waitForTimeout(1500);
    assert(!await three(), "three.js baixado longe da seção");
    await page.locator("#cubo").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await kick.waitFor();
    assert(await three(), "three.js não foi baixado perto da seção");

    // largura e altura do desenho, em unidades do cubo; lido no mesmo quadro em que foi pintado
    const box = await canvas.boundingBox(), unit = Math.min(box.width / 6.3, box.height / 6.6, 92);
    const size = () => canvas.evaluate((c, unit) => new Promise((done) => requestAnimationFrame(() => {
      const copy = Object.assign(document.createElement("canvas"), { width: c.clientWidth, height: c.clientHeight }), g = copy.getContext("2d");
      g.drawImage(c, 0, 0, copy.width, copy.height);
      const { data } = g.getImageData(0, 0, copy.width, copy.height), xs = [], ys = [];
      for (let i = 3; i < data.length; i += 4) if (data[i] > 128) { const p = (i - 3) / 4; xs.push(p % copy.width); ys.push(Math.floor(p / copy.width)); }
      const span = (a) => (a.reduce((m, v) => Math.max(m, v), 0) - a.reduce((m, v) => Math.min(m, v), Infinity)) / unit;
      done([span(xs), span(ys)]);
    })), unit);
    const until = async (test, message, times = 1) => { // `times` leituras seguidas
      let now, ok = 0;
      for (let i = 0; i < 80; i++) { now = await size(); ok = test(now) ? ok + 1 : 0; if (ok === times) return; await page.waitForTimeout(100); }
      assert.fail(`${message}: ${now}`);
    };
    const rest = ([w, h]) => w > 2.7 && w < 3.1 && h > 3.1 && h < 3.4;
    await until(rest, "o cubo não apareceu montado", 5);

    const x = box.x + box.width / 2, y = box.y + box.height * 0.47, top = y - unit * 0.9;
    await page.mouse.click(x, top);
    assert.deepEqual(await pressed(), ["Git"], "tocar na peça não a escolheu");
    await until(([, h]) => h > 3.55, "a peça escolhida não saltou");
    await page.mouse.click(x, top - unit * 0.3);
    assert.deepEqual(await pressed(), [], "tocar de novo não soltou a escolha");
    await until(rest, "a peça não voltou", 5);

    await page.mouse.move(x, top);
    await page.mouse.down();
    await page.mouse.move(x + 71, top, { steps: 6 }); // 0,78 rad: o cubo fica de quina
    await until(([w]) => w < 2.6, "arrastar não girou o cubo");
    await page.mouse.up();
    assert.deepEqual(await pressed(), [], "arrastar escolheu uma peça");
    await until(rest, "o cubo não voltou à posição de leitura", 5);

    // o botão e o miolo (no vão entre as barras do E) soltam tudo
    for (const release of [() => kick.click(), () => page.mouse.click(x - unit * 0.54, y + unit * 0.16)]) {
      await page.getByRole("button", { name: "Git" }).click();
      await release();
      assert.deepEqual(await pressed(), []);
      await until(([w, h]) => w > 4 && h > 4, "as peças não se soltaram");
      await until(rest, "as peças não voltaram", 5);
    }

    await canvas.evaluate((c) => c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await still(page);
    assert.deepEqual(errors, []);
    await page.close();
  }

  // celular no nível leve: "Ativar 3D" baixa o three.js só no clique e libera o cubo ao toque
  {
    let three;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const { page, errors } = await open("/?motion=lite&degrade=0", async (p) => { await seen(p); three = watchThree(p); }, context);
    const button = page.getByRole("button", { name: "Ativar 3D" }), canvas = page.locator("#cubo canvas");
    const pressed = () => page.locator('#cubo [aria-pressed="true"]').allTextContents();
    await near(page);
    await page.waitForTimeout(500);
    assert(!await three(), "three.js baixado sem o clique");
    assert((await button.boundingBox()).height >= 44);
    const place = () => page.locator("#cubo button").last().evaluate((e) => [scrollY, e.getBoundingClientRect().top, document.documentElement.scrollHeight]);
    await button.scrollIntoViewIfNeeded(); // o clique rolaria a página
    const before = await place();
    await button.click();
    await canvas.waitFor();
    assert(await three(), "o clique não baixou o three.js");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Soltar as peças", "o foco se perdeu ao ativar");
    assert.deepEqual(await place(), before, "ativar o 3D deslocou a página");

    await canvas.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await canvas.boundingBox(), x = box.x + box.width / 2, top = box.y + box.height * 0.47 - Math.min(box.width / 6.3, box.height / 6.6) * 0.9;
    await page.touchscreen.tap(x, top);
    assert.deepEqual(await pressed(), ["Git"], "o toque não escolheu a peça");
    await page.getByRole("button", { name: "Git", exact: true }).tap();
    assert.deepEqual(await pressed(), []);

    // deslizar na vertical sobre a mesma peça rola a página e não escolhe nada
    const cdp = await context.newCDPSession(page), start = await page.evaluate(() => scrollY), y = (await canvas.boundingBox()).y + top - box.y;
    const touch = (type, dy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: y + dy }] });
    await touch("touchStart", 0);
    for (let dy = 15; dy <= 120; dy += 15) { await touch("touchMove", -dy); await page.waitForTimeout(16); }
    await touch("touchEnd");
    await page.waitForFunction((from) => scrollY > from + 50, start, { timeout: 3000 });
    assert.deepEqual(await pressed(), [], "rolar a página escolheu uma peça");
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log("ok");
} finally {
  await browser?.close();
  server.kill();
}
