// Passe 259 — l'écran titre et toutes les fenêtres de l'aventure, à plusieurs tailles d'écran (`grand=1`) : rien ne sort de
// l'écran, et chaque fenêtre garde sa place (part de la largeur mesurée). Vérifie aussi que « ? » ouvre les règles pendant un duel.
// Usage : [LQV_DIST=dist] [LQV_PREVIEW_PORT=4371] node tools/tailles-fenetres.mjs [dossier] [1280x720,1920x1080,…]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startPreview, watchConsole } from './browser.mjs';

const DIR = process.argv[2] ?? 'screenshots/qa/tailles';
const TAILLES = (process.argv[3] ?? process.env.LQV_VP ?? '1280x720,1920x1080').split(',');
mkdirSync(DIR, { recursive: true });
const s = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4371, process.env.LQV_DIST || 'dist');
const b = await launch();
const issues = [];
let rate = 0, bons = 0;
const check = (ok, texte) => { if (ok) bons++; else rate++; console.log(`${ok ? 'OK' : 'ÉCHEC'} ${texte}`); };
const page = async (t) => { const [width, height] = t.split('x').map(Number); const p = await (await b.newContext({ viewport: { width, height } })).newPage(); watchConsole(p, issues); p.setDefaultTimeout(30000); return p; };

async function voir(p, t, nom, sel) {
  await p.waitForTimeout(700);
  writeFileSync(`${DIR}/${t}-${nom}.jpg`, await p.screenshot({ type: 'jpeg', quality: 84 }));
  const m = await p.evaluate((sel) => {
    const e = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length).at(-1);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    const dehors = [e, ...e.querySelectorAll('button')].some((x) => { const q = x.getBoundingClientRect(); return q.width > 0 && (q.left < -1 || q.right > innerWidth + 1); }) || r.top < -1 || r.bottom > innerHeight + 1;
    return { l: Math.round(100 * r.width / innerWidth), h: Math.round(100 * r.height / innerHeight), dehors, large: e.scrollWidth > e.clientWidth + 2, defile: Math.max(0, e.scrollHeight - e.clientHeight) };
  }, sel);
  check(!!m && !m.dehors && !m.large, `${t} ${nom} : ${m ? `${m.l} % × ${m.h} % de l’écran${m.dehors ? ', SORT DE L’ÉCRAN' : ''}${m.large ? ', trop large pour son cadre' : ''}${m.defile > 2 ? `, défile (${m.defile} px)` : ''}` : 'absente'}`);
}

/** L'écran titre, sans puis avec une sauvegarde, et la création du personnage (aucun paramètre : le jeu d'un joueur). */
async function debut(t) {
  const p = await page(t);
  await p.goto(`${s.base}/`); await p.waitForSelector('[data-key="av-new"]'); await p.waitForTimeout(900);
  await voir(p, t, 'titre', '.av-titre');
  await p.click('[data-key="av-new"]'); await p.waitForSelector('[data-key="av-suite"]'); await voir(p, t, 'personnage', '.av-nouveau');
  await p.click('[data-key="av-suite"]'); await voir(p, t, 'technique', '.av-nouveau');
  await p.click('[data-key="av-start"]');
  await p.waitForFunction(() => Object.keys(localStorage).some((k) => /aventure/i.test(k) && (localStorage.getItem(k) ?? '').length > 200), null, { timeout: 30000 });
  await p.goto(`${s.base}/`); await p.waitForSelector('[data-key="av-new"]');
  await p.waitForFunction(() => ![...document.querySelectorAll('.ville-fade')].some((e) => Number(getComputedStyle(e).opacity) > 0.02), null, { timeout: 20000 });
  await voir(p, t, 'titre-sauvegarde', '.av-titre');
  await p.click('[data-key="av-new"]'); await voir(p, t, 'confirmation', '.sh-dialog');
  await p.context().close();
}

/** Les fenêtres ouvertes depuis la carte, puis la pause et les règles pendant un duel. */
async function fenetres(t) {
  const p = await page(t);
  await p.goto(`${s.base}/?aventure=1&qa=1&carte=1&profileSeed=31&depart=III&famille=Cendre&choix=1&lecons=1&finale=1&conseils=1&tour=assiste&grand=1`);
  await p.click('[data-key="av-depart"]');
  await p.waitForFunction(() => window.__lqvAventure?.ecran === 'carte' && !window.__lqvAventure.rideau.noir && !window.__lqvAventure.rideau.enCours, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  if (await p.$('[data-key="carte-compris"]')) await p.click('[data-key="carte-compris"]');
  await p.evaluate(() => { window.__a = window.__lqvAventure; });
  const ouvrir = async (nom, sel, code) => { await p.evaluate(`(() => { const a = window.__a; ${code} })()`); await voir(p, t, nom, sel); await p.evaluate(() => { if (window.__a.modal) window.__a.fermerModal(); else window.__a.fermerDialogue(); }); await p.waitForTimeout(350); };
  await ouvrir('menu', '.av-panneau', 'a.menu();');
  for (const [nom, code] of [['affiliation', "a.confirmation('Cendre');"], ['engagement', "a.confirmationEngagement('Ronce');"], ['bannieres', 'a.salleDesBannieres();'], ['journal', 'a.journal();'],
    ['deck', "a.collection('deck');"], ['collection', "a.collection('collection');"], ['registre', "a.collection('registre');"],
    ['recompense', "a.recompense('Bienvenue', [{ key: 'x:s', kind: 'signature', family: 'Cendre', items: ['sig-Cendre'], source: 'qa', at: '' }], () => {});"]]) await ouvrir(nom, '.av-confirm', code);
  await p.click('[data-key="carte-menu"]'); await p.click('[data-key="menu-help"]');
  for (const o of ['ville', 'progres', 'essentiel', 'clash', 'secondaires', 'techniques', 'touches']) { await p.click(`[data-key="aide-${o}"]`); await voir(p, t, `aide-${o}`, '.av-aide-duel'); }
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  check(!(await p.$('.av-aide-duel')) && !(await p.$('.ville-dialog')), `${t} aide de la ville : Échap ramène à la carte`);
  await p.click('[data-key="carte-menu"]'); await p.click('[data-key="menu-lecons"]'); await voir(p, t, 'lecons', '.lecon-dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  check(!(await p.$('.lecon-dialog')) && !(await p.$('.ville-dialog')), `${t} leçons : Échap ramène à la carte`);
  await p.evaluate(() => { const a = window.__a; a.preparer(a.prevuDeCarte('chef-Cendre', 'recit')); });
  await p.waitForFunction(() => !!window.__lqv?.controller && window.__a.ecran === 'duel' && !window.__a.rideau.noir && !window.__a.rideau.enCours, null, { timeout: 60000 }); await p.waitForTimeout(1200);
  await p.click('[data-key="tool-menu"]'); await voir(p, t, 'pause', '.sh-dialog'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('[data-key="tool-help"]'); await voir(p, t, 'regles', '.av-aide-duel');
  const suspendu = () => p.evaluate(() => window.__a.live.session.suspended);
  const pendant = await suspendu(); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check(pendant === true && await suspendu() === false && !(await p.$('.av-aide-duel')), `${t} « ? » : le duel attend, Échap y ramène`);
  await p.context().close();
}

try {
  for (const t of TAILLES) await Promise.all([debut, fenetres].map((f) => f(t).catch((e) => check(false, `${t} ${f.name} : ${e.message.split('\n')[0]}`))));
  check(issues.length === 0, `console : ${issues.slice(0, 3).join(' | ') || 'vide'}`);
  console.log(`${bons}/${bons + rate} contrôles`);
} finally { await b.close(); s.stop(); if (rate) process.exitCode = 1; }
