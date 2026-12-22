// Langue et sauvegardes (passe 245, J4, J5, J8) : un duel entamé au Duel standard, puis la langue changée depuis l'aventure : le jeu
// prévient, « Annuler » ne touche à rien, « Changer » recommence ce duel, qui se reprend sans « Reprise exacte impossible ». Un
// enregistrement qui échoue : le jeu ne recharge pas sans accord. Le menu « Qualité graphique » avant que la ville existe.
// Usage : npm run build && node tools/langue-deux-modes.mjs (CHROMIUM_PATH, LQV_GPU=1, LQV_PREVIEW_PORT).
import { launch, startPreview } from './browser.mjs';
const server = await startPreview(Number(process.env.LQV_PREVIEW_PORT) || 4432, 'dist');
const browser = await launch();
let ok = true;
const verif = (nom, c, d = '') => { console.log(`${c ? 'ok   ' : 'ÉCHEC'} ${nom}${d ? ` — ${d}` : ''}`); if (!c) ok = false; };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(); p.setDefaultTimeout(30000);
const q = 'qa=1&aiDelay=0&profileSeed=31&reducedMotion=1&lang=fr';
const cle = (k) => `[data-key="${k}"]`;
const lire = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('lqv.save') ?? 'null'); return { n: s?.activeDuel?.commands.length ?? null, adv: s?.activeDuel?.encounterId ?? null, langue: document.documentElement.lang }; });
try {
  // un duel standard entamé (une carte engagée)
  await p.goto(`${server.base}/?standard=1&${q}`);
  await p.click(cle('home-new')); await p.fill(cle('new-name'), 'Lou'); await p.click(cle('new-sig-Cendre')); await p.click(cle('new-create'));
  await p.click(cle('enc-libre-braise')); await p.click(cle('prep-start'));
  await p.waitForFunction(() => window.__lqv?.controller?.view?.awaitingMe && !window.__lqv.controller.sequencing);
  if (await p.$(cle('act-start'))) await p.click(cle('act-start'));
  await p.waitForFunction(() => window.__lqv.controller.view.phase === 'COMMIT' && window.__lqv.controller.view.awaitingMe);
  await p.click('.hand [data-drag-card]'); await p.click(cle('place-assault')); await p.click(cle('act-commit'));
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('lqv.save')).activeDuel?.commands.length ?? 0) > 0);
  const avant = await lire();
  verif('un duel standard est entamé', avant.n > 0, `${avant.n} commandes`);
  // depuis l'aventure
  await p.goto(`${server.base}/?aventure=1&${q}`); await p.click(cle('av-langue-en'));
  await p.waitForSelector(cle('confirm-ok'));
  verif('l’aventure prévient du duel de l’autre mode', /aventure ou jeu standard/.test(await p.innerText('.sh-dialog')));
  await p.click(cle('confirm-cancel')); await p.waitForTimeout(400);
  verif('« Annuler » : rien ne change', JSON.stringify(await lire()) === JSON.stringify(avant));
  await p.click(cle('av-langue-en')); await p.click(cle('confirm-ok'));
  await p.waitForFunction(() => document.documentElement.lang === 'en'); await p.waitForSelector(cle('av-langue-fr'));
  const apres = await lire();
  verif('« Changer » : ce duel repart à zéro, même adversaire', apres.n === 0 && apres.adv === avant.adv);
  await p.goto(`${server.base}/?standard=1&${q.replace('lang=fr', 'lang=en')}`); await p.click(cle('home-continue'));
  await p.waitForFunction(() => !!window.__lqv?.controller?.view, null, { timeout: 15000 });
  verif('il se reprend sans « Reprise exacte impossible »', !(await p.$('.sh-confirm')));
  // enregistrement refusé (sans duel standard : la première confirmation ne paraît pas)
  await p.evaluate(() => localStorage.removeItem('lqv.save'));
  await p.goto(`${server.base}/?aventure=1&${q}&qualite=auto`); await p.click(cle('av-new')); await p.click(cle('av-suite')); await p.click(cle('av-start'));
  await p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 2; });
  await p.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'lqv.aventure') throw new DOMException('plein', 'QuotaExceededError'); return s.call(this, k, v); }; window.__temoin = 1; void window.__lqvAventure.changerLangue('en'); });
  await p.waitForSelector(cle('confirm-ok'));
  verif('enregistrement refusé : le jeu demande avant de recharger', /Partie non enregistrée/.test(await p.innerText('.sh-dialog')));
  await p.click(cle('confirm-cancel')); await p.waitForTimeout(900);
  verif('« Garder ma partie » : pas de rechargement', await p.evaluate(() => window.__temoin === 1 && document.documentElement.lang === 'fr'));
  // qualité graphique sans ville
  const sans = await p.evaluate(() => { const a = window.__lqvAventure; const t = a.town; a.town = null; const e1 = a.etatQualite(); a.town = t; return e1; });
  verif('qualité graphique sans ville : le réglage réel', sans === 'automatique', sans);
} catch (e) { verif('parcours', false, String(e.message).slice(0, 300)); }
await browser.close(); server.stop();
process.exit(ok ? 0 : 1);
