// M19 — la carte de zone sur le Quai (`docs/m19/01` et `03`), parcours navigateur : aide, fiche, scène, duel (issue imposée),
// rejouer, choix de carte, retour, Kaï qui surgit, personne « plus tard », joueur de rue, cartes à ramasser, menu sans choix
// de mode, reprise, écran bas, anglais, et une aventure commencée à pied qui s'ouvre sur la carte, sans `?qa=1`.
// Usage : npm run build && node tools/m19-carte-quai.mjs [dossier]
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startPreview, watchConsole } from './browser.mjs';

const DIR = process.argv[2] ?? 'screenshots/qa/m19/carte-quai';
mkdirSync(DIR, { recursive: true });
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4301, process.env.LQV_DIST || 'dist');
const browser = await launch();
const issues = [];
const checks = [];
let n = 0;
const check = (ok, what) => { checks.push(!!ok); console.log(`${ok ? 'OK' : 'ÉCHEC'} ${what}`); };
// cinématiques comme chez un joueur (coupées en QA sans leur paramètre)
// heure de ville : une aventure au début du chapitre I, voie de la Cendre
const BASE = `${server.base}/?aventure=1&qa=1&carte=1&profileSeed=31&choix=1&cine=1&depart=I&famille=Cendre`;

async function page(vp, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, ...options });
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  watchConsole(p, issues);
  return p;
}
const shot = async (p, nom) => writeFileSync(`${DIR}/${String(++n).padStart(2, '0')}-${nom}.png`, await p.screenshot());
const calme = (p) => p.waitForFunction(() => { const a = window.__lqvAventure; return !!a && !a.rideau.enCours && !a.rideau.noir; }, null, { timeout: 60000 });
const ecran = (p) => p.evaluate(() => window.__lqvAventure.ecran);
const surCarte = async (p) => { await p.waitForSelector('[data-screen="carte"]'); await calme(p); await p.waitForSelector('.carte-pin', { state: 'visible' }); await p.waitForTimeout(1200); };
const titre = (p) => p.textContent('[data-key="carte-titre"]');
/** Les médaillons à l'écran : dans la fenêtre, sans se recouvrir, sans passer sur l'objectif ni les quartiers. */
const geometrie = (p) => p.evaluate(() => {
  const boite = (e) => e.getBoundingClientRect();
  const pins = [...document.querySelectorAll('.carte-pin')].filter((e) => !e.parentElement.hidden).map((e) => ({ id: e.dataset.key, r: boite(e) }));
  const touche = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
  const fautes = [];
  for (const x of pins) {
    if (x.r.left < 0 || x.r.right > innerWidth || x.r.top < 0 || x.r.bottom > innerHeight) fautes.push(`${x.id} hors fenêtre`);
    for (const y of pins) if (x.id < y.id && touche(x.r, y.r)) fautes.push(`${x.id} recouvre ${y.id}`);
    for (const sel of ['.carte-objectif', '.carte-outils', '.carte-quartiers']) if (touche(x.r, boite(document.querySelector(sel)))) fautes.push(`${x.id} sur ${sel}`);
  }
  // chaque médaillon est un vrai médaillon (un style d'écran appliqué à l'un d'eux le rendrait immense)
  for (const x of pins) if (x.r.width > innerWidth / 3 || x.r.height > innerHeight / 2 || x.r.width < 30) fautes.push(`${x.id} déformé ${Math.round(x.r.width)}×${Math.round(x.r.height)}`);
  return { n: pins.length, fautes };
});
const terminer = async (p, issue) => {
  await p.waitForFunction(() => window.__lqvAventure.ecran === 'duel' && !!window.__lqvAventure.live);
  await calme(p);
  await p.evaluate((i) => window.__lqvAventure.qaTerminer(i), issue);
};
const resultat = async (p) => { await p.waitForSelector('[data-screen="av-resultat"]'); await calme(p); };
const entrer = async (p, url) => {
  await p.goto(url);
  await p.click('[data-key="av-depart"]');
  await surCarte(p);
};

try {
  // ------------------------------------------------ une aventure commencée à pied, puis le jeu d'un joueur (sans ?qa=1)
  const v = await page([1280, 720]);
  await v.goto(`${server.base}/?aventure=1&qa=1&profileSeed=31&depart=I&famille=Cendre`);
  await v.click('[data-key="av-depart"]');
  await v.waitForFunction(() => window.__lqvAventure.ecran === 'ville');
  await calme(v);
  check(!(await v.$('[data-screen="carte"]')), 'en QA sans &carte=1 : l’ancien parcours à pied');
  check(await v.evaluate(() => JSON.parse(localStorage.getItem('lqv.aventure')).recit === undefined), 'une aventure à pied : pas de champ « recit »');
  await v.goto(`${server.base}/?aventure=1`);
  await v.click('[data-key="av-continue"]');
  await v.waitForSelector('[data-screen="carte"]');
  await v.waitForSelector('.carte-pin', { state: 'visible' });
  await v.waitForTimeout(1500);
  check((await titre(v)) === 'Défiez Tessa', `chez un joueur, elle s’ouvre sur la carte : ${await titre(v)}`);
  await shot(v, 'aventure-a-pied');
  await v.context().close();

  // ------------------------------------------------ le parcours
  const p = await page([1280, 720]);
  await entrer(p, BASE);
  check(await p.$('[data-key="carte-aide-voile"]'), 'première visite : l’aide s’ouvre');
  await shot(p, 'aide');
  await p.click('[data-key="carte-compris"]');
  check(!(await p.$('[data-key="carte-aide-voile"]')), '« Compris » ferme l’aide');
  check((await titre(p)) === 'Défiez Tessa', `objectif : ${await titre(p)}`);
  check((await p.textContent('.carte-bulle')) === 'Commencez ici', 'premier pas : « Commencez ici »');
  let g = await geometrie(p);
  check(g.n >= 4 && !g.fautes.length, `médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(p, 'zone');

  await p.click('[data-key="carte-cadet-Ronce"]');
  check(await p.textContent('[data-key="carte-raison"]'), `plus tard : ${await p.textContent('[data-key="carte-raison"]')}`);
  // au premier pas, on peut encore changer de voie : la personne se laisse parler, sans duel
  check((await p.textContent('[data-key="carte-go"]')).includes('Lui parler') && !(await p.$('[data-key="carte-gain"]')), 'personne « plus tard » : « Lui parler », aucun duel proposé');
  await p.waitForTimeout(400);
  await shot(p, 'fiche-plus-tard');
  await p.keyboard.press('Escape');
  check(!(await p.$('[data-key="carte-fiche"]')) && !(await p.$('.ville-dialog')), 'Échap ferme la fiche sans ouvrir le menu');

  await p.click('[data-key="carte-cadet-Cendre"]');
  await p.waitForTimeout(600);
  check((await p.textContent('[data-key="carte-fiche"] h2')) === 'Tessa', 'fiche de Tessa');
  check((await p.$$('[data-key="carte-gain"] .card')).length === 3, 'trois variantes en jeu');
  check((await p.textContent('[data-key="carte-gain"]')).includes('+3 PV'), '+3 PV annoncés');
  const libre = await p.evaluate(() => ({ pin: document.querySelector('[data-key="carte-cadet-Cendre"]').getBoundingClientRect().right, fiche: document.querySelector('[data-key="carte-fiche"]').getBoundingClientRect().left }));
  check(libre.pin < libre.fiche, 'la personne choisie reste visible à côté de la fiche');
  await shot(p, 'fiche');

  await p.click('[data-key="carte-go"]');
  await p.waitForSelector('.ville-dialog');
  await p.waitForTimeout(1600);
  check(await p.$('[data-key="dlg-reponse-1"]') && await p.$('[data-key="dlg-reponse-2"]') && await p.$('[data-key="dlg-passer"]'), 'scène : deux réponses et « Passer la scène »');
  check(await p.evaluate(() => window.__lqvAventure.cadreGarde), 'scène : la caméra se porte sur les deux personnes');
  await shot(p, 'scene');
  await p.keyboard.press('Escape');
  check(!!(await p.$('[data-key="dlg-reponse-1"]')), 'Échap ne quitte pas la scène');
  await p.click('[data-key="dlg-reponse-1"]');
  await terminer(p, 'defaite');
  await resultat(p);
  check(await p.$('[data-key="av-rejouer"]') && await p.$('[data-key="av-changer-deck"]') && await p.$('[data-key="av-retour"]'), 'défaite : Rejouer, Changer mon deck, retour');
  await p.waitForTimeout(1500);
  check(await p.isVisible('[data-screen="av-resultat"] h1'), 'défaite : le résultat est à l’écran');
  await shot(p, 'defaite');

  await p.click('[data-key="av-rejouer"]');
  await terminer(p, 'victoire');
  await p.waitForSelector('[data-screen="av-choix"]');
  await calme(p);
  check(true, 'rejouer : duel direct, puis choix de la carte');
  await p.waitForTimeout(1500);
  await shot(p, 'choix');
  await p.click('[data-screen="av-choix"] button[data-key^="av-choix-Cendre"]');
  await resultat(p);
  check((await p.textContent('[data-key="av-retour"]')).includes('Retour à la carte'), 'victoire : « Retour à la carte »');
  await p.click('[data-key="av-retour"]');
  await surCarte(p);
  check((await titre(p)) === 'La suite du récit', `après Tessa : ${await titre(p)}`);
  check((await p.textContent('.carte-sur')) === 'Nouvel objectif', '« Nouvel objectif »');
  check((await p.textContent('[data-key="carte-cadet-Cendre"] .carte-mot')).includes('Battue'), 'Tessa « Battue »');
  check(!(await p.$('[data-key="carte-brasDroit-Cendre"]')), 'Kaï ne s’annonce pas');
  await shot(p, 'suite');

  await p.click('[data-key="carte-suite"]');
  await p.waitForSelector('[data-key="dlg-duel"]');
  await p.waitForTimeout(1200);
  check(true, 'Suite du récit : Kaï surgit');
  await shot(p, 'kai-surgit');
  await p.click('[data-key="dlg-duel"]');
  await terminer(p, 'victoire');
  await resultat(p);
  await p.click('[data-key="av-retour"]');
  await surCarte(p);
  check((await titre(p)) === 'Défiez Kaï', `après la Braise : ${await titre(p)}`);
  check((await p.textContent('.carte-bulle')) === 'La suite est ici', 'ensuite : « La suite est ici »');
  g = await geometrie(p);
  check(!g.fautes.length, `médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(p, 'kai-objectif');

  // joueur de rue, seul ou sous le médaillon commun : duel direct, défaite, « Changer mon deck » ramène à la carte
  if (await p.$('[data-key="carte-rue-docker"]')) {
    await p.click('[data-key="carte-rue-docker"]');
    await p.waitForTimeout(500);
    await shot(p, 'fiche-rue');
    await p.click('[data-key="carte-go"]');
  } else {
    await p.click('[data-key="carte-entrainement"]');
    await p.waitForTimeout(500);
    await shot(p, 'fiche-entrainement');
    await p.click('[data-key="carte-defier-rue-docker"]');
  }
  await terminer(p, 'defaite');
  await resultat(p);
  await p.click('[data-key="av-changer-deck"]');
  await p.waitForSelector('.av-modal');
  check((await ecran(p)) === 'carte', '« Changer mon deck » : carte et deck ouvert');
  await p.waitForTimeout(600);
  await shot(p, 'deck');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.av-modal', { state: 'detached' });

  // Épreuve : la fiche dit la série
  if (await p.$('[data-key="carte-epreuve-Cendre"]')) {
    await p.click('[data-key="carte-epreuve-Cendre"]');
    await p.waitForTimeout(500);
    check((await p.textContent('[data-key="carte-go"]')).includes('1 sur 3'), `Épreuve : ${await p.textContent('[data-key="carte-go"]')}`);
    await shot(p, 'fiche-epreuve');
    await p.click('[data-key="carte-fermer"]');
  } else check(false, 'Épreuve absente de la carte');

  // Journal : on reste sur la carte
  await p.click('[data-key="carte-journal"]');
  await p.waitForSelector('.av-modal');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.av-modal', { state: 'detached' });
  check((await ecran(p)) === 'carte', 'Journal : ouvert puis fermé sur la carte');
  // un autre quartier : sous le noir, ses personnes ; l'objectif dit toujours où aller
  await p.click('[data-key="carte-quartier-parvis"]');
  await p.waitForSelector('[data-key="carte-quartier-parvis"].ici');
  await surCarte(p);
  check((await titre(p)) === 'Défiez Kaï' && !!(await p.$('[data-key="carte-aller"]')), 'Parvis : même objectif, et « Aller au Quai »');
  check(!!(await p.$('[data-key="carte-cadet-Astre"]')), 'Parvis : les figures de l’Astre');
  g = await geometrie(p);
  check(!g.fautes.length, `Parvis : médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(p, 'parvis');
  await p.click('[data-key="carte-aller"]');
  await p.waitForSelector('[data-key="carte-quartier-quai"].ici');
  await surCarte(p);
  check(!!(await p.$('[data-key="carte-brasDroit-Cendre"]')), '« Aller au Quai » ramène à la personne de l’étape');

  // menu : un seul mode ; Échap l'ouvre et le ferme, sur la carte
  await p.keyboard.press('Escape');
  await p.waitForSelector('[data-key="menu-help"]');
  check(!(await p.$('[data-key="menu-recit"]')) && !(await p.$('[data-key="menu-repere"]')), 'menu : ni choix du récit ni repère d’objectif');
  check((await p.$$('.ville-dialog')).length === 1, 'menu : une seule fenêtre');
  await p.click('[data-key="menu-help"]');
  await p.waitForSelector('.av-aide-duel');
  const aide = await p.textContent('.av-aide-duel');
  check(aide.includes('Choisissez une personne') && !aide.includes('Promenade'), 'aide du menu : la carte, plus la marche');
  await shot(p, 'aide-du-menu');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.av-aide-duel', { state: 'detached' });
  check((await ecran(p)) === 'carte' && !(await p.$('.ville-dialog')), 'Échap referme l’aide : la carte');

  // reprise : « Continuer » rouvre la carte
  await p.reload();
  await p.click('[data-key="av-continue"]');
  await surCarte(p);
  check((await titre(p)) === 'Défiez Kaï', 'reprise sur la carte');
  check(!(await p.$('[data-key="carte-aide-voile"]')), 'l’aide ne revient pas seule');
  await p.click('[data-key="carte-aide"]');
  check(await p.$('[data-key="carte-aide-voile"]'), '« ? » rouvre l’aide');
  await p.keyboard.press('Escape');
  check(!(await p.$('[data-key="carte-aide-voile"]')), 'Échap ferme l’aide');
  await p.context().close();

  // ------------------------------------------------ clavier seul, puis manette (simulée : disposition « standard »)
  const k = await page([1280, 720]);
  await k.context().addInitScript(() => {
    window.__pad = { connected: false, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
    navigator.getGamepads = () => [window.__pad];
  });
  const actif = () => k.evaluate(() => document.activeElement?.dataset?.key ?? document.activeElement?.tagName);
  await entrer(k, BASE);
  check((await actif()) === 'carte-compris', `clavier : le focus est sur « Compris » (${await actif()})`);
  await k.keyboard.press('Enter');
  check((await actif()) === 'carte-cadet-Cendre', `clavier : le focus part sur la personne de l'étape (${await actif()})`);
  await k.keyboard.press('Enter');
  await k.waitForSelector('[data-key="carte-fiche"]');
  check((await actif()) === 'carte-go', `clavier : la fiche met le focus sur « Défier » (${await actif()})`);
  await k.keyboard.press('Escape');
  check((await actif()) === 'carte-cadet-Cendre' && !(await k.$('[data-key="carte-fiche"]')), `clavier : Échap revient à la personne (${await actif()})`);
  await k.evaluate(() => { window.__pad.connected = true; window.dispatchEvent(new Event('gamepadconnected')); });
  const appui = async (i) => {
    await k.evaluate((n) => { window.__pad.buttons[n] = { pressed: true, value: 1 }; }, i);
    await k.waitForTimeout(120);
    await k.evaluate((n) => { window.__pad.buttons[n] = { pressed: false, value: 0 }; }, i);
    await k.waitForTimeout(250);
  };
  await appui(15); // croix à droite
  check((await actif()) === 'carte-epreuve-Cendre', `manette : la croix passe à la personne voisine (${await actif()})`);
  await shot(k, 'manette');
  await appui(0); // A
  check(await k.$('[data-key="carte-fiche"]'), 'manette : A ouvre la fiche');
  await appui(1); // B
  check(!(await k.$('[data-key="carte-fiche"]')) && !(await k.$('.ville-dialog')), 'manette : B ferme la fiche');
  await k.context().close();

  // ------------------------------------------------ écran bas (téléphone à l'horizontale), mouvement réduit
  const t = await page([844, 390], { reducedMotion: 'reduce' });
  await entrer(t, `${BASE}&reducedMotion=1`);
  await t.waitForTimeout(300);
  await shot(t, 'tel-aide');
  await t.click('[data-key="carte-compris"]');
  g = await geometrie(t);
  check(!g.fautes.length, `écran bas : médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(t, 'tel-zone');
  await t.click('[data-key="carte-cadet-Cendre"]');
  await t.waitForTimeout(500);
  const petit = await t.evaluate(() => [...document.querySelectorAll('.carte button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.height && getComputedStyle(b).visibility !== 'hidden' && (r.height < 43.5 || r.width < 43.5); }).map((b) => `${b.dataset.key} ${Math.round(b.getBoundingClientRect().width)}×${Math.round(b.getBoundingClientRect().height)}`));
  check(!petit.length, `écran bas : cibles d’au moins 44 px ${petit.join(', ')}`);
  const bouton = await t.evaluate(() => ['carte-go', 'carte-fiche-deck', 'carte-fermer'].every((k) => { const r = document.querySelector(`[data-key="${k}"]`).getBoundingClientRect(); return r.height >= 43.5 && r.bottom <= innerHeight && r.top >= 0; }));
  check(bouton, 'écran bas : les trois boutons de la fiche visibles sans défiler');
  await shot(t, 'tel-fiche');
  await t.context().close();

  const q = await page([1024, 768]);
  await entrer(q, BASE);
  await q.click('[data-key="carte-compris"]');
  await q.waitForTimeout(300);
  g = await geometrie(q);
  check(!g.fautes.length, `1024 × 768 : médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(q, 'quatre-tiers');
  await q.context().close();

  // ------------------------------------------------ grand écran et anglais
  const e = await page([1920, 1080]);
  await entrer(e, `${BASE}&lang=en`);
  await e.waitForTimeout(300);
  await shot(e, 'en-aide');
  await e.click('[data-key="carte-compris"]');
  check((await titre(e)) === 'Challenge Tessa', `anglais : ${await titre(e)}`);
  g = await geometrie(e);
  check(!g.fautes.length, `1920 × 1080 : médaillons en place (${g.n}) ${g.fautes.join(', ')}`);
  await shot(e, 'en-zone');
  await e.click('[data-key="carte-cadet-Cendre"]');
  await e.waitForTimeout(600);
  await shot(e, 'en-fiche');
  await e.context().close();
} catch (err) {
  checks.push(false);
  console.log(`ÉCHEC parcours interrompu : ${err.message.split('\n')[0]}`);
  for (const c of browser.contexts()) for (const pg of c.pages()) await shot(pg, 'arret').catch(() => {});
} finally {
  await browser.close();
  server.stop();
}
for (const i of issues) console.log(i);
const rates = checks.filter((c) => !c).length;
console.log(`${checks.length - rates}/${checks.length} contrôles ; ${issues.length} message(s) de console`);
process.exit(rates ? 1 : 0);
