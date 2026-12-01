// Temps processeur par processus Chrome (passe 243) : l'aventure en marche `LQV_PERF_SEC` secondes (12), CPU consommé par type de
// processus (page, GPU, audio, utilitaires) pendant ce temps, avec et sans le son. `LQV_PERF_QUERY` : `&son=1`...
import { launch, startPreview } from './browser.mjs';
const SEC = Number(process.env.LQV_PERF_SEC ?? 12);
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4394, process.env.LQV_DIST || 'dist');
const browser = await launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  await p.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31&repere=1&vue=1&cine=1&conseils=1${process.env.LQV_PERF_QUERY ?? ''}`, { timeout: 120000 });
  await p.click('[data-key="av-new"]'); await p.click('[data-key="av-suite"]'); await p.click('[data-key="av-start"]');
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  await p.waitForTimeout(8000);
  const br = await browser.newBrowserCDPSession();
  const lire = async () => (await br.send('SystemInfo.getProcessInfo')).processInfo;
  await p.evaluate(() => { const iv = []; window.__iv = iv; let last = performance.now(); const tick = (t) => { iv.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const a = await lire();
  const fin = Date.now() + SEC * 1000;
  while (Date.now() < fin) { await p.keyboard.down('KeyD'); await p.waitForTimeout(2000); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await p.waitForTimeout(2000); await p.keyboard.up('KeyA'); }
  const b = await lire();
  const iv = await p.evaluate(() => window.__iv.slice(2));
  const s = [...iv].sort((x, y) => x - y);
  console.log(`requête « ${process.env.LQV_PERF_QUERY ?? ''} » : images ${iv.length}, médiane ${s[Math.floor(s.length / 2)].toFixed(1)} ms, > 33 ms : ${s.filter((d) => d > 33.4).length}`);
  const avant = new Map(a.map((x) => [x.id, x]));
  for (const x of b) { const y = avant.get(x.id); const d = y ? x.cpuTime - y.cpuTime : x.cpuTime; if (d > 0.05) console.log(`  ${x.type.padEnd(10)} id ${String(x.id).padEnd(6)} ${(d / SEC * 100).toFixed(0)} % d'un cœur`); }
  await ctx.close();
} finally { await browser.close(); server.stop(); }
