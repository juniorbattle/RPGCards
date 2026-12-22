// Repli automatique de la qualité de la ville (passe 243) : sur un poste dont la carte graphique ralentit (charge injectée par l'outil
// seulement, `gpuStress`), la ville descend de niveau (complet, sans halo ni flou, image à 75 %) et retrouve des images plus courtes ;
// sans charge elle reste au rendu complet ; avec `?qualite=fixe` elle ne change jamais ; en QA sans `?qualite=auto`, rien ne change.
// Usage : npm run build && LQV_GPU=1 CHROMIUM_PATH=<Chrome> [LQV_VP=1920x1080] [LQV_STRESS_MS=16] node tools/qualite-ville.mjs
import { gpuStress, launch, startPreview, webglRenderer } from './browser.mjs';

const [W, H] = (process.env.LQV_VP ?? '1920x1080').split('x').map(Number);
const STRESS = Number(process.env.LQV_STRESS_MS ?? 16);
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4397, process.env.LQV_DIST || 'dist');
const browser = await launch();
let ok = true;
const verif = (nom, c, detail = '') => { console.log(`${c ? 'ok   ' : 'ÉCHEC'} ${nom}${detail ? ` — ${detail}` : ''}`); if (!c) ok = false; };

async function essai(nom, query, stress) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(120000);
  if (stress) await p.addInitScript(gpuStress, stress);
  await p.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31${query}`, { timeout: 120000 });
  await p.click('[data-key="av-new"]'); await p.click('[data-key="av-suite"]'); await p.click('[data-key="av-start"]');
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  await p.evaluate(() => { const iv = []; window.__iv = iv; let last = performance.now(); const tick = (t) => { iv.push(t - last); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const lignes = [];
  for (let i = 0; i < 9; i++) {
    await p.keyboard.down('KeyD'); await p.waitForTimeout(1500); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await p.waitForTimeout(1500); await p.keyboard.up('KeyA');
    const r = await p.evaluate(() => { const iv = window.__iv.splice(0).slice(1); const s = [...iv].sort((a, b) => a - b); const q = window.__lqvAventure.town.qualite(); const t = window.__lqvAventure.town.stats(); return { niveau: q.niveau, auto: q.auto, mediane: s.length ? Math.round(s[Math.floor(s.length / 2)] * 10) / 10 : null, sup33: s.filter((d) => d > 33.4).length, images: iv.length, w: document.querySelector('.ville-canvas').width, h: document.querySelector('.ville-canvas').height, cpu: t.cpuMs }; });
    lignes.push(r);
    console.log(`  ${nom} +${(i + 1) * 3} s  niveau ${r.niveau}  médiane ${r.mediane} ms  >33 ms ${r.sup33}/${r.images}  canevas ${r.w}×${r.h}`);
  }
  const rendu = await webglRenderer(p).catch(() => null);
  await ctx.close();
  return { lignes, rendu };
}

try {
  const lent = await essai('ralenti', '&qualite=auto', STRESS);
  const fin = lent.lignes[lent.lignes.length - 1];
  verif('GPU ralenti : la ville descend d’au moins un niveau', fin.niveau !== 'full', `niveau final ${fin.niveau}`);
  verif('GPU ralenti : l’image calculée est plus petite au dernier niveau', fin.niveau !== 'direct' || fin.w < W, `canevas ${fin.w}×${fin.h}`);
  const fixe = await essai('fixe', '&qualite=fixe', STRESS);
  verif('?qualite=fixe : jamais de repli', fixe.lignes.every((l) => l.niveau === 'full' && l.auto === false));
  // même charge, même durée, sans repli : c'est la seule comparaison juste (la charge injectée met quelques secondes à monter)
  const moy = (e) => Math.round(e.lignes.slice(-4).reduce((a, l) => a + l.images, 0) / 4);
  verif('GPU ralenti : plus d’images par seconde qu’au rendu complet sous la même charge', moy(lent) > moy(fixe), `${(moy(fixe) / 3).toFixed(0)} → ${(moy(lent) / 3).toFixed(0)} images par seconde`);
  if (process.env.LQV_SEUL === 'ralenti') { await browser.close(); server.stop(); process.exit(ok ? 0 : 1); }
  const modere = await essai('modéré', '&qualite=auto', 9);
  verif('GPU un peu chargé (55 images par seconde) : le rendu complet reste', modere.lignes.every((l) => l.niveau === 'full'), modere.lignes.map((l) => l.niveau).join(' '));
  const calme = await essai('calme', '&qualite=auto', 0);
  verif('GPU libre : la ville reste au rendu complet', calme.lignes.every((l) => l.niveau === 'full'), calme.lignes.map((l) => l.niveau).join(' '));
  const qa = await essai('qa', '', STRESS);
  verif('QA sans ?qualite=auto : jamais de repli', qa.lignes.every((l) => l.niveau === 'full' && l.auto === false));
} finally { await browser.close(); server.stop(); }
process.exit(ok ? 0 : 1);
