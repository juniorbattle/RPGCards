// Balayage des textes d'un écran (passe 241) : tout ce que le joueur lit (nœuds de texte visibles, infobulles `data-info`,
// `title`, `aria-label`, `placeholder`, `alt`), les débordements, et le français resté dans un écran anglais.

/** Lit l'écran : textes visibles et débordements. S'exécute dans la page. */
export function lireEcran() {
  const vis = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const decrit = (el) => {
    const k = el.closest('[data-key]')?.getAttribute('data-key');
    const s = el.closest('[data-screen]')?.getAttribute('data-screen');
    return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''}${k ? `[${k}]` : ''}${s ? `{${s}}` : ''}`;
  };
  const textes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (!t || !/\p{L}/u.test(t)) continue;
    const el = n.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName) || !vis(el)) continue;
    textes.push({ t, ou: decrit(el), genre: 'texte' });
  }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt],[data-info]')) {
    if (!vis(el)) continue;
    for (const a of ['title', 'aria-label', 'placeholder', 'alt', 'data-info']) {
      const v = el.getAttribute(a);
      if (v && /\p{L}/u.test(v)) textes.push({ t: v.replace(/\s+/g, ' ').trim(), ou: decrit(el), genre: a });
    }
  }
  const deborde = [];
  const W = innerWidth, H = innerHeight;
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 6 || !el.textContent?.trim() || !vis(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const coupeX = el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible' && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll';
    const coupeY = el.scrollHeight > el.clientHeight + 1 && cs.overflowY === 'hidden' && el.clientHeight > 0;
    const ellipse = cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1;
    const dehors = el.matches('.av-confirm, .ville-dialog, .av-modal, .av-titre, .av-prepa, .av-suite, .ville-objective, .ville-hud-bas, .sh-card, .sh-dialog, .btn, button') && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1);
    if (coupeX || coupeY || ellipse || dehors) {
      deborde.push({ ou: decrit(el), texte: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 70), genre: dehors ? 'hors fenêtre' : ellipse ? 'points de suspension' : coupeX ? 'coupé en largeur' : 'coupé en hauteur' });
    }
  }
  return { textes, deborde };
}

const ACCENTS = /[àâäçéèêëîïôöùûüÿœæ]/i;
const NOMS_PROPRES = /(?<!\p{L})(Kaï|Maëlle|Sélène|Aubépine|Mère|Cendre|Voile|Ronce|Astre|Orin|Halvard|Ysolde|Tessa|Bran|Gaspard|Lior|Ilse|Mira|Théo|Gaël|Joël|Adèle|Céleste|Émile|Félix|Léon|Inès|Salomé|Zoé|Les Quatre Voies|Français|English|Fanal)(?!\p{L})/gu;
const MOTS_FR = new Set(['le', 'la', 'les', 'des', 'du', 'est', 'pour', 'vous', 'votre', 'vos', 'avec', 'dans', 'sur', 'une', 'qui', 'que', 'pas', 'cette', 'ces', 'son', 'sa', 'ses', 'au', 'aux', 'nous', 'elle', 'ton', 'ta', 'tes', 'toi', 'tu', 'et', 'ou', 'mais', 'donc', 'sans', 'sous', 'chez', 'tour', 'carte', 'cartes', 'duel', 'jeu', 'famille', 'voie', 'aventure', 'retour', 'suite', 'fermer', 'valider', 'annuler', 'continuer', 'nouvelle', 'partie', 'choisir', 'jouer', 'rival']);

/** Ce texte a-t-il l'air français ? (accent hors noms propres, ou mot français courant) */
export function ressembleFrancais(texte) {
  const s = texte.replace(NOMS_PROPRES, ' ');
  if (ACCENTS.test(s)) return 'accent';
  const mots = s.toLowerCase().split(/[^a-zàâäçéèêëîïôöùûüÿœæ’']+/).filter(Boolean);
  const m = mots.find((x) => MOTS_FR.has(x));
  return m ? `mot « ${m} »` : null;
}

/**
 * Compare un balayage anglais à son pendant français : un texte identique dans les deux langues, de plus de trois lettres,
 * qui n'est ni un nom propre ni un signe, est peut-être resté en français.
 */
export function identiques(textesEn, textesFr) {
  const fr = new Set(textesFr.map((x) => x.t));
  return textesEn.filter((x) => fr.has(x.t) && /[a-zà-ÿ]{4,}/i.test(x.t.replace(NOMS_PROPRES, '')) && !/^[\d\s.,:;/%+×·—–-]+$/.test(x.t));
}
