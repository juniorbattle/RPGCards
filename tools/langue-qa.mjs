// Jouer n'importe quel parcours de QA dans une autre langue, et relever tous les textes qui s'affichent (passe 241, ADR 051).
//
// `LQV_LANG=en node tools/<parcours>.mjs` : toute navigation du parcours reçoit `?lang=en`, et chaque texte qui apparaît à l'écran
// (nœuds de texte, infobulles, `title`, `aria-label`, `placeholder`, `alt`) est noté, vu une seule fois. Les textes vus vont dans le fichier
// `LQV_LANG_TEXTES` (JSON) à la fin du parcours ; `node tools/i18n-textes.mjs <fichier>` signale ceux qui ont l'air français.
// Les contrôles du parcours qui attendent du français peuvent échouer : seuls les textes relevés comptent. Sans `LQV_LANG`, rien ne change.
import { writeFileSync } from 'node:fs';

const ATTRIBUTS = ['title', 'aria-label', 'placeholder', 'alt', 'data-info'];

/** Dans la page : note chaque texte neuf. S'exécute avant tout script de la page. */
function observateur(attributs) {
  const vus = new Set();
  const note = (t, genre) => {
    const s = String(t ?? '').replace(/\s+/g, ' ').trim();
    if (!s || !/\p{L}/u.test(s) || vus.has(genre + s)) return;
    vus.add(genre + s);
    try { window.__lqvTexte?.(`${genre}\t${s}`); } catch { /* la liaison arrive un peu après */ }
  };
  const scan = (n) => {
    if (n.nodeType === 3) { if (!['SCRIPT', 'STYLE'].includes(n.parentElement?.tagName)) note(n.textContent, 'texte'); return; }
    if (n.nodeType !== 1 || ['SCRIPT', 'STYLE'].includes(n.tagName)) return;
    for (const a of attributs) note(n.getAttribute(a), a);
    for (const c of n.childNodes) scan(c);
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(scan);
      else if (m.type === 'characterData') { if (!['SCRIPT', 'STYLE'].includes(m.target.parentElement?.tagName)) note(m.target.textContent, 'texte'); }
      else if (m.type === 'attributes') note(m.target.getAttribute(m.attributeName), m.attributeName);
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributs });
  addEventListener('DOMContentLoaded', () => scan(document.body));
}

const avecLangue = (url, l) => (/[?&]lang=/.test(url) ? url : `${url}${url.includes('?') ? '&' : '?'}lang=${l}`);

/** Habille un navigateur Playwright (la langue imposée et le relevé des textes) ; le rend tel quel sans `LQV_LANG`. */
export function forcerLangue(browser) {
  const l = process.env.LQV_LANG;
  if (l !== 'en' && l !== 'fr') return browser;
  const textes = new Set();
  const sortie = process.env.LQV_LANG_TEXTES;
  if (sortie) process.on('exit', () => { try { writeFileSync(sortie, JSON.stringify([...textes], null, 0)); } catch { /* rien à sauver */ } });
  const equiper = async (ctx) => {
    await ctx.exposeBinding('__lqvTexte', (_s, t) => { textes.add(t); });
    await ctx.addInitScript(observateur, ATTRIBUTS);
    const nouvellePage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...a) => {
      const p = await nouvellePage(...a);
      const goto = p.goto.bind(p);
      p.goto = (url, o) => goto(avecLangue(url, l), o);
      return p;
    };
    return ctx;
  };
  const nouveauContexte = browser.newContext.bind(browser);
  browser.newContext = async (o) => equiper(await nouveauContexte(o));
  browser.newPage = async (o) => (await browser.newContext(o)).newPage();
  return browser;
}
