// Performances dans la durée (passe 243 ; retour du responsable : « le jeu ralentit énormément durant le runtime »).
// Parcourt l'aventure plusieurs minutes avec les réglages d'un joueur (repère, rencontres en vue, cinématiques, relief), marche et
// change de quartier en boucle, et relève toutes les `LQV_PERF_PAS` secondes : intervalles entre images (médiane, p95, > 33 ms),
// tas JavaScript, nœuds du DOM, écouteurs, textures, géométries, programmes, temps processeur du rendu. Si une courbe monte
// pendant que le jeu fait la même chose, c'est une fuite ou une accumulation ; si les images ralentissent d'emblée, un coût.
// Usage : npm run build && LQV_GPU=1 CHROMIUM_PATH=<Chrome> node tools/perf-duree.mjs [rapport.json]
//   LQV_PERF_MIN (minutes, 6), LQV_PERF_PAS (secondes, 15), LQV_PERF_QUERY (paramètres d'adresse en plus), LQV_VP.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { launch, startPreview, watchConsole, webglRenderer } from './browser.mjs';

const VP = (process.env.LQV_VP ?? '1280x720').split('x').map(Number);
const MIN = Number(process.env.LQV_PERF_MIN ?? 6);
const PAS = Number(process.env.LQV_PERF_PAS ?? 15) * 1000;
const OUT = process.argv[2] ?? `artifacts/qa/perf-duree/duree-${VP[0]}.json`;
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4391, process.env.LQV_DIST || 'dist');
const browser = await launch();
const issues = [];
const report = { viewport: VP, minutes: MIN, query: process.env.LQV_PERF_QUERY ?? '', echantillons: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  watchConsole(p, issues);
  await p.addInitScript(() => {
    // compte les écouteurs ajoutés et retirés sur window et document : un écouteur qui s'accumule est une fuite
    const net = { window: 0, document: 0 };
    for (const [nom, cible] of [['window', window], ['document', document]]) {
      const ajoute = cible.addEventListener.bind(cible), retire = cible.removeEventListener.bind(cible);
      cible.addEventListener = (t, f, o) => { net[nom]++; return ajoute(t, f, o); };
      cible.removeEventListener = (t, f, o) => { net[nom]--; return retire(t, f, o); };
    }
    window.__ecouteurs = net;
  });
  await p.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31&repere=1&vue=1&cine=1&conseils=1${process.env.LQV_PERF_QUERY ?? ''}`, { timeout: 120000 });
  report.renderer = await webglRenderer(p).catch(() => null);
  await p.click('[data-key="av-new"]');
  await p.click('[data-key="av-suite"]'); await p.click('[data-key="av-start"]');
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  await p.waitForTimeout(2000);
  await p.evaluate(() => { const iv = []; window.__iv = iv; let last = performance.now(); const tick = (t) => { iv.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const ilots = ['quai', 'parvis', 'ruelles', 'cour', 'port', 'haute'];
  const debut = Date.now();
  let k = 0, voyages = 0;
  const echantillon = async () => {
    const r = await p.evaluate(() => {
      const iv = window.__iv.splice(0).slice(2);
      const s = [...iv].sort((a, b) => a - b);
      const q = (f) => s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * f))] * 10) / 10 : null;
      const t = window.__lqvAventure.town;
      const st = t.stats();
      return {
        ilot: t.ilot.id, images: iv.length, medianeMs: q(0.5), p95Ms: q(0.95), maxMs: s.length ? Math.round(s[s.length - 1]) : null, sup33: s.filter((d) => d > 33.4).length,
        tasMo: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, noeudsDOM: document.getElementsByTagName('*').length,
        ecouteurs: { ...window.__ecouteurs }, appels: st.calls, triangles: st.triangles, textures: st.textures, geometries: st.geometries, programmes: st.programs, cpuMs: st.cpuMs,
      };
    });
    r.tMin = Math.round((Date.now() - debut) / 600) / 100; r.voyages = voyages;
    report.echantillons.push(r);
    console.log(JSON.stringify(r));
  };
  while (Date.now() - debut < MIN * 60000) {
    // un tour : marcher 5 s dans chaque sens, puis changer de quartier
    const fin = Date.now() + PAS;
    while (Date.now() < fin) {
      await p.keyboard.down('KeyD'); await p.waitForTimeout(2500); await p.keyboard.up('KeyD');
      await p.keyboard.down('KeyA'); await p.waitForTimeout(2500); await p.keyboard.up('KeyA');
    }
    await echantillon();
    k = (k + 1) % ilots.length;
    await p.evaluate((x) => window.__lqvAventure.voyager(x, 'arrivee'), ilots[k]);
    voyages++;
    await p.waitForFunction((x) => { const t = window.__lqvAventure?.town; return !!t && t.ilot.id === x && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, ilots[k], { timeout: 120000 });
    await p.waitForTimeout(1500);
  }
  await ctx.close();
} finally {
  await browser.close();
  server.stop();
}
report.console = issues;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(`console : ${issues.length ? issues.slice(0, 5).join(' | ') : 'aucune erreur'} ; rendu : ${report.renderer ?? '?'}`);
