// Profil du processeur de la page (passe 243) : démarre l'aventure comme `perf-duree.mjs`, marche `LQV_PERF_SEC` secondes (10)
// sous le profileur de Chrome (CDP) et classe les fonctions par temps propre. `LQV_PERF_QUERY` : `&son=1`, `&relief=0`...
// Usage : npm run build && LQV_GPU=1 CHROMIUM_PATH=<Chrome> LQV_PERF_QUERY='&son=1' node tools/perf-profil.mjs [rapport.json]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, startPreview } from './browser.mjs';

const SEC = Number(process.env.LQV_PERF_SEC ?? 10);
const OUT = process.argv[2] ?? 'artifacts/qa/perf-duree/profil.json';
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4393, process.env.LQV_DIST || 'dist');
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  await p.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31&repere=1&vue=1&cine=1&conseils=1${process.env.LQV_PERF_QUERY ?? ''}`, { timeout: 120000 });
  await p.click('[data-key="av-new"]'); await p.click('[data-key="av-suite"]'); await p.click('[data-key="av-start"]');
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  await p.waitForTimeout(6000); // laisse la musique charger ses instruments
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const fin = Date.now() + SEC * 1000;
  while (Date.now() < fin) { await p.keyboard.down('KeyD'); await p.waitForTimeout(2500); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await p.waitForTimeout(2500); await p.keyboard.up('KeyA'); }
  const { profile } = await cdp.send('Profiler.stop');
  const parId = new Map(profile.nodes.map((n) => [n.id, n]));
  const propre = new Map();
  const dts = profile.timeDeltas;
  profile.samples.forEach((id, i) => { propre.set(id, (propre.get(id) ?? 0) + (dts[i] ?? 0)); });
  const total = dts.reduce((a, b) => a + b, 0);
  const parFonction = new Map();
  for (const [id, us] of propre) {
    const n = parId.get(id); const cf = n.callFrame;
    const cle = `${cf.functionName || '(anonyme)'} ${cf.url.split('/').slice(-1)[0]}:${cf.lineNumber + 1}`;
    parFonction.set(cle, (parFonction.get(cle) ?? 0) + us);
  }
  const top = [...parFonction].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([f, us]) => ({ f, ms: Math.round(us / 1000), pct: Math.round((us / total) * 1000) / 10 }));
  for (const t of top) console.log(`${String(t.pct).padStart(5)} %  ${String(t.ms).padStart(6)} ms  ${t.f}`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify({ query: process.env.LQV_PERF_QUERY ?? '', sec: SEC, totalMs: Math.round(total / 1000), top }, null, 1));
  await ctx.close();
} finally { await browser.close(); server.stop(); }
