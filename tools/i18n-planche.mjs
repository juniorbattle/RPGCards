// Planches de la traduction anglaise (passe 241, demande du responsable du 2026-11-22) : à partir des captures de
// `tools/i18n-balayage.mjs` (dossiers `balayage-fr-<largeur>` et `balayage-en-<largeur>`), une planche par taille, le français à
// gauche, l'anglais à droite, pour les écrans qui comptent. Seules les planches sont suivies (les captures sont ignorées).
// Usage : node tools/i18n-balayage.mjs --vp 1280x720 && node tools/i18n-balayage.mjs --vp 1920x1080 && node tools/i18n-planche.mjs [dossier]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { CHROMIUM } from './browser.mjs';

const DIR = process.argv[2] ?? 'screenshots/qa/retours-2026-11-22';
const VUES = [
  ['standard-accueil-neuf', 'Duel standard : l’accueil'],
  ['standard-options', 'Duel standard : Options, avec la ligne « Langue · Language »'],
  ['aventure-titre-neuf', 'Aventure : l’écran titre, avec le choix de langue'],
  ['aventure-nouvelle', 'Nouvelle aventure : nom et silhouette'],
  ['aventure-recit', 'Nouvelle aventure : la manière de vivre le récit'],
  ['ville-libre', 'Promenade libre : le HUD et l’objectif'],
  ['dialogue', 'Un dialogue de la ville'],
  ['preparation-duel', 'Avant le duel : la fenêtre du défi'],
  ['aventure-duel', 'Le duel de l’aventure, tour assisté'],
  ['duel-menu', 'Le menu du duel et le journal'],
  ['resultat', 'Le résultat du duel'],
  ['dialogue-trois-choix', 'Le choix de la voie'],
  ['confirmation-affiliation', 'La confirmation de l’affiliation'],
  ['menu', 'Le menu de l’aventure, avec « Langue · Language »'],
  ['journal', 'Le journal'],
  ['deck-aventure', 'Le deck de l’aventure'],
  ['salle-des-bannieres', 'La Salle des Bannières'],
  ['preparation-recit-guide', 'La Préparation du Récit guidé'],
];
const b64 = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
/** La capture la plus récente d'un écran (les numéros changent d'un parcours à l'autre). */
const capture = (lang, W, nom) => {
  const d = join(DIR, `balayage-${lang}-${W}`);
  if (!existsSync(d)) return null;
  const fs = readdirSync(d).filter((f) => f.replace(/^\d+-/, '') === `${nom}.png`).map((f) => join(d, f));
  fs.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return fs[0] ?? null;
};
const br = await chromium.launch({ executablePath: CHROMIUM });
const page = await br.newPage();
await page.setContent('<!doctype html><html><body></body></html>');
const compose = (spec) => page.evaluate(async (spec) => {
  const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
  const c = new OffscreenCanvas(spec.w, spec.h);
  const g = c.getContext('2d');
  g.fillStyle = '#151820'; g.fillRect(0, 0, spec.w, spec.h);
  for (const t of spec.textes) { g.fillStyle = t.c ?? '#e8dcc0'; g.font = t.f; g.fillText(t.s, t.x, t.y); }
  for (const im of spec.images) {
    const i = await load(im.src);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(i, 0, 0, i.width, i.height, im.x, im.y, im.w, im.h);
  }
  const b = await c.convertToBlob({ type: 'image/png' });
  return await new Promise((res) => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(b); });
}, spec);
try {
  for (const W of [1280, 1920]) {
    const H = Math.round((W * 9) / 16);
    const cw = 640; const ch = Math.round(H * (cw / W)); const pad = 10; const tete = 70; const rang = ch + 34;
    const vues = VUES.map(([v, titre]) => [v, titre, capture('fr', W, v), capture('en', W, v)]).filter((x) => x[2] && x[3]);
    if (!vues.length) { console.log(`aucune capture en ${W}`); continue; }
    const spec = { w: 2 * cw + 3 * pad, h: tete + vues.length * rang + pad, textes: [], images: [] };
    spec.textes.push({ s: `Traduction anglaise : le jeu en français et en anglais (${W} × ${H})`, x: pad, y: 28, f: '600 18px system-ui' });
    spec.textes.push({ s: 'Français (choix « Français »)', x: pad, y: 58, f: '600 16px system-ui', c: '#b9b2a0' });
    spec.textes.push({ s: 'English (choix « English »)', x: 2 * pad + cw, y: 58, f: '600 16px system-ui', c: '#f0c878' });
    vues.forEach(([, titre, fr, en], j) => {
      const y = tete + j * rang;
      spec.textes.push({ s: titre, x: pad, y: y + 20, f: '500 15px system-ui' });
      spec.images.push({ src: b64(fr), x: pad, y: y + 28, w: cw, h: ch });
      spec.images.push({ src: b64(en), x: 2 * pad + cw, y: y + 28, w: cw, h: ch });
    });
    const url = await compose(spec);
    const nom = `planche-langues-${W}.png`;
    writeFileSync(join(DIR, nom), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`écrit : ${join(DIR, nom)} (${vues.length} écrans)`);
  }
} finally {
  await br.close();
}
