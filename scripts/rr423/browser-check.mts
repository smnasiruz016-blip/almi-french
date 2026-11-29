// @ts-nocheck -- playwright-core is NOT a dependency of this repo (it is loaded from PLAYWRIGHT_CORE at run time), so this local-only
// tool is not type-checked; the build must not depend on it.
// RR-423 · the real browser check on a LOCAL build (never production): desktop 1280 px and mobile 430 px; for every tested exam one
// CO and one CE test (test 1 on desktop, test 2 on mobile), and Expression pages (incl. DALF C2). Per test page: the shape on the page,
// the timer, the audio (a clip arrives as audio/mpeg and plays), no key / why / script before submit, the result + review after.
//   PLAYWRIGHT_CORE=… CHROME=… BASE=http://localhost:3423 TOKEN=… npx tsx scripts/rr423/browser-check.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { EXAMS, buildTest, rawExam, testId } from "../../src/lib/rr423/content";

const pw = await import(pathToFileURL(join(process.env.PLAYWRIGHT_CORE!, "index.js")).href);
const chromium = pw.chromium ?? pw.default.chromium;
const BASE = process.env.BASE ?? "http://localhost:3423";
const OUT = "C:\\Projects\\_handoffs\\RR423_screenshots";
mkdirSync(OUT, { recursive: true });
const rows: string[] = [];
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, detail = "") => { ok ? pass++ : fail++; const l = `${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` · ${detail}` : ""}`; rows.push(l); console.log(l); };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
for (const vp of [{ name: "desktop", width: 1280, height: 900 }, { name: "mobile430", width: 430, height: 932 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await ctx.addCookies([{ name: process.env.COOKIE ?? "almi_french_session", value: process.env.TOKEN!, url: BASE }]);
  const page = await ctx.newPage();
  for (const exam of EXAMS) {
    for (const module of ["co", "ce"] as const) {
      const n = vp.name === "desktop" ? 1 : 2;
      const p = buildTest(exam, module, rawExam(exam.name)!.tests[n - 1]);
      const tag = `${vp.name}-${exam.key}-T${n}-${module}`;
      await page.goto(`${BASE}/practice/tests`);
      await page.click(`[data-testid="open-${testId(exam.key, module, n)}"]`);
      await page.waitForSelector('[data-testid="test-runner"]');
      const parts = await page.$$eval("[data-teil]", (els) => els.map((e) => e.querySelectorAll("[data-item]").length));
      check(`${tag} shape on the page`, parts.join("/") === exam.shape[module].join("/"), `${parts.join("/")} (official ${exam.shape[module].join("/")})`);
      const timer = await page.textContent('[data-testid="timer"]');
      check(`${tag} timed with the official time`, new RegExp(`^${exam.minutes[module] - 1}:5\\d$|^${exam.minutes[module]}:00$`).test((timer ?? "").trim()), `timer ${timer?.trim()} (official ${exam.minutes[module]} min)`);
      const html = await page.content();
      const leakedWhy = p.teile.flatMap((t) => t.items).filter((i) => i.why.length > 25 && (html.includes(i.why) || html.includes(esc(i.why))) && !JSON.stringify(p.teile.map((t) => [t.texts, t.ads, t.opinions, t.personen])).includes(i.why));
      const leakedScript = module === "co" && p.teile.some((t) => t.texts.some((x) => html.includes(esc(x.body.split("\n")[0].slice(0, 40))) || html.includes(x.body.split("\n")[0].slice(0, 40))));
      check(`${tag} no key before submit`, !/\\?"answer\\?"|\\?"why\\?"/.test(html) && leakedWhy.length === 0 && !leakedScript, `${leakedWhy.length} why, script ${leakedScript ? "LEAKED" : "absent"}`);
      if (module === "co") {
        const resp = page.waitForResponse((r) => r.url().includes("/audio/french/") && r.status() === 200);
        await page.click('[data-testid="play-1-0"]');
        const r = await resp;
        const type = r.headers()["content-type"] ?? "";
        const len = (await r.body()).length;
        await page.waitForFunction(() => /left/.test(document.querySelector('[data-teil="1"]')?.textContent ?? ""), null, { timeout: 15000 });
        const label = await page.$eval('[data-teil="1"]', (e) => (e.textContent ?? "").match(/(\d of \d plays? left|No plays left)/)?.[0] ?? "");
        check(`${tag} audio plays`, /audio\/mpeg/.test(type) && len > 5000 && /left/.test(label), `${type}, ${len} bytes, "${label}"`);
      }
      await page.screenshot({ path: join(OUT, `${tag}-1-before.png`), fullPage: vp.name === "desktop" });
      const items = p.teile.flatMap((t) => t.items.map((i) => ({ i, t })));
      for (const [k, { i, t }] of items.entries()) {
        const v = k === 0 ? (i.kind === "MATCH" ? t.letters.find((l) => l !== i.answer)! : i.options!.find((o) => o.id !== i.answer)!.id) : i.answer;
        const box = page.locator(`[data-item="${i.id}"]`);
        if (i.kind === "MATCH") await box.locator("select").selectOption(v);
        else await box.locator(`input[value="${v}"]`).check();
      }
      await page.click('[data-testid="submit-test"]');
      await page.waitForSelector('[data-testid="test-review"]', { timeout: 30000 });
      const score = (await page.textContent('[data-testid="test-score"]')) ?? "";
      const review = await page.locator('[data-testid="test-review"]').innerText();
      const whys = (review.match(/Pourquoi :/g) ?? []).length;
      check(`${tag} result after submit`, score.startsWith(`${items.length - 1} / ${items.length}`) && whys === items.length && review.toLowerCase().includes("almifrench practice estimate, not an official score"), `"${score.trim()}", ${whys} why shown`);
      await page.screenshot({ path: join(OUT, `${tag}-2-after.png`), fullPage: vp.name === "desktop" });
    }
  }
  const packs = vp.name === "desktop"
    ? ["/practice/packs/tcf-canada/tcf-canada-ee-test-1-tache-2-120-150-mots", "/practice/packs/delf-b1/delf-b1-eo-serie-2", "/practice/packs/dalf-c2/dalf-c2-eo-enregistrement-1-lettres-et-sciences-humaines-traduire-trahir-ou-transmettre"]
    : ["/practice/packs/tef-canada/tef-canada-eo-section-a-sujet-1", "/practice/packs/delf-a1/delf-a1-ee-formulaire-1-inscription-a-un-club-de-sport", "/practice/packs/dalf-c2/dalf-c2-ee-dossier-1-lettres-et-sciences-humaines-la-place-du-travail"];
  for (const url of packs) {
    const tag = `${vp.name}-${url.split("/").pop()!.slice(0, 40)}`;
    const res = await page.goto(`${BASE}${url}`);
    if (!res || res.status() !== 200) { check(`${tag} page opens`, false, `HTTP ${res?.status()}`); continue; }
    await page.waitForSelector('[data-testid="pack-task"]');
    check(`${tag} no model before submit`, (await page.locator('[data-testid="pack-model"]').count()) === 0 && !/modèle avancé|Performance modèle|Candidat\s*:/.test(await page.locator('[data-testid="pack-task"]').innerText()));
    if (url.includes("dalf-c2")) check(`${tag} C2 says it has no scored items`, (await page.locator('[data-testid="c2-note"]').count()) === 1);
    if (url.includes("enregistrement")) {
      const src = await page.$eval('[data-testid="c2-recording"] audio', (a) => (a as HTMLAudioElement).src).catch(() => "");
      const r = src ? await page.request.get(src) : null;
      check(`${tag} the C2 recording plays (pre-rendered)`, !!r && r.status() === 200 && /audio\/mpeg/.test(r.headers()["content-type"] ?? ""), src.split("/").pop() ?? "no audio");
    }
    await page.screenshot({ path: join(OUT, `${tag}-1-before.png`), fullPage: vp.name === "desktop" });
    await page.click('[data-testid="reveal-pack"]');
    await page.waitForSelector('[data-testid="pack-model"]', { timeout: 30000 });
    const m = await page.locator('[data-testid="pack-model"]').innerText();
    check(`${tag} model after submit, labelled`, m.includes("AlmiFrench model answer (estimate), not an official rating") && m.length > 300, `${m.length} chars`);
    await page.evaluate(() => { const e = document.querySelector('[data-testid="pack-model"]'); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 120); });
    await page.screenshot({ path: join(OUT, `${tag}-2-after.png`), fullPage: vp.name === "desktop" });
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(OUT, "browser-check.txt"), rows.join("\n") + `\nbrowser check: ${pass} pass, ${fail} fail\n`);
console.log(`browser check: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
