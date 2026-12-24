/**
 * M19 — la carte de zone, l'écran (`docs/m19/01_CARTE_DE_ZONE.md`) : l'objectif en haut à gauche, les médaillons posés sur
 * les personnes, les outils, les quartiers, la fiche à droite et l'aide. Que du DOM : ce qui s'affiche vient de `carte.ts`,
 * les gestes remontent à l'application.
 */
import type { IlotId } from '../ville/ilots';
import { h } from '../presentation/dom';
import { tr } from '../i18n';
import type { Carte, GenreMarque, Marque } from './carte';

/** Une personne de la carte, avec son portrait et ce que son médaillon dit. */
export interface MarqueVue extends Marque { portrait: string; feminin: boolean }

export interface VueCarte {
  carte: Carte;
  marques: MarqueVue[];
  nouveau: boolean;
  /** La ligne du chapitre, sous l'objectif. */
  chapitre: string;
  portraits: Readonly<Record<string, string>>;
  /** Fond de vignette de chaque quartier. */
  fonds: Readonly<Record<IlotId, string>>;
}

export interface GestesCarte {
  choisir(id: string): void;
  suite(): void;
  deck(): void;
  journal(): void;
  menu(): void;
  aide(): void;
  ailleurs(): void;
}

const ICONE: Record<GenreMarque, string> = {
  recit: '<path fill="currentColor" d="M12 2l3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4l7.2-.8z"/>',
  epreuve: '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>',
  joute: '<path d="M5 19L19 5M14 5h5v5M19 19L5 5M5 10V5h5"/>',
  entrainement: '<path d="M4 6h9v13H4zM13 8l6-2 2 12-8 2"/>',
  verrou: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/>',
  battue: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const icone = (g: GenreMarque) => h('span', { class: 'carte-icone', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONE[g]}</svg>` });

export function motDe(m: { genre: GenreMarque; feminin: boolean; id: string }): string {
  if (m.genre === 'battue') return /^(epreuve|joute)-/.test(m.id) ? tr('Remportée') : m.feminin ? tr('Battue') : tr('Battu');
  return { recit: tr('Récit'), epreuve: tr('Épreuve'), joute: tr('Joute'), entrainement: tr('Entraînement'), verrou: tr('Plus tard') }[m.genre];
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nomDe = (m: MarqueVue): string => (m.genre === 'epreuve' ? tr('3 duels, 1 carte') : m.genre === 'joute' ? tr('1 duel, 1 carte') : capital(m.nom));

function quartiers(v: VueCarte, g: GestesCarte): HTMLElement {
  const Q: Array<[IlotId, string, string]> = [
    ['quai', tr('Le Quai'), '36% 40%'], ['parvis', tr('Le Parvis'), '50% 42%'], ['ruelles', tr('Les Ruelles'), '63% 40%'],
    ['cour', tr('Grande Cour'), '52% 30%'], ['port', tr('Place du Fanal'), '52% 42%'], ['haute', tr('Ville haute'), '48% 50%'],
  ];
  return h('nav', { class: 'carte-quartiers', 'aria-label': tr('Quartiers') }, ...Q.map(([id, nom, cadre]) => {
    const ici = id === 'quai';
    return h('button', {
      class: `carte-quartier${ici ? ' ici' : ' ferme'}`, type: 'button', 'data-key': `carte-quartier-${id}`,
      'aria-current': ici ? 'true' : null, onclick: () => { if (!ici) g.ailleurs(); },
    },
    h('span', { class: 'carte-quartier-fond', 'aria-hidden': 'true', style: `background-image: url("${v.fonds[id]}"); background-position: ${cadre}` }),
    h('span', { class: 'carte-quartier-note' }, ici ? tr('★ Vous êtes ici') : tr('À venir')),
    h('span', { class: 'carte-quartier-nom' }, nom));
  }));
}

function objectif(v: VueCarte, g: GestesCarte): HTMLElement {
  const c = v.carte;
  const chemin = c.chemin ? h('ol', { class: 'carte-chemin', 'data-key': 'carte-chemin' },
    ...c.chemin.map((x) => h('li', { class: `carte-pas ${x.etat}`, 'aria-current': x.etat === 'ici' ? 'step' : null },
      h('img', { alt: '', src: v.portraits[x.id]! }), h('span', null, x.nom))),
    h('li', { class: 'carte-pas signature' }, h('b', { 'aria-hidden': 'true' }, '★'), h('span', null, tr('Signature')))) : null;
  return h('section', { class: 'carte-objectif', 'data-key': 'carte-objectif', 'aria-live': 'polite' },
    h('span', { class: 'carte-sur' }, v.nouveau ? tr('Nouvel objectif') : tr('À faire maintenant')),
    h('h1', { 'data-key': 'carte-titre' }, c.objectif.titre),
    h('p', { class: 'carte-detail' }, c.objectif.detail),
    h('p', { class: 'carte-chapitre' }, v.chapitre),
    chemin,
    c.objectif.suite ? h('button', { class: 'carte-gros', type: 'button', 'data-key': 'carte-suite', 'data-shell-primary': 'true', onclick: () => g.suite() }, tr('Suite du récit'), ' ▸') : null);
}

export interface EcranCarte {
  el: HTMLElement;
  /** Pose chaque médaillon au-dessus de sa personne (`ou` : position à l'écran, en px). */
  ancrer(ou: (m: MarqueVue) => { x: number; y: number } | null): void;
  choisir(id: string | null): void;
  bouton(id: string): HTMLButtonElement | null;
}

export function ecranCarte(v: VueCarte, g: GestesCarte): EcranCarte {
  // « Commencez ici » au tout premier pas seulement : sans chemin (chapitre II et après), le récit est déjà lancé
  const debut = !!v.carte.chemin && v.carte.chemin.every((x) => x.etat !== 'fait');
  const ancres = v.marques.map((m) => {
    const pin = h('button', {
      class: `carte-pin ${m.genre}${m.cible ? ' cible' : ''}`, type: 'button', 'data-key': `carte-${m.id}`,
      'aria-label': `${capital(m.nom)}, ${motDe(m)}`, 'data-shell-primary': m.cible ? 'true' : null, onclick: () => g.choisir(m.id),
    },
    m.cible ? h('span', { class: 'carte-bulle' }, debut ? tr('Commencez ici') : tr('La suite est ici')) : null,
    h('span', { class: 'carte-medaillon' }, h('img', { alt: '', src: m.portrait })),
    h('span', { class: 'carte-etiquette' },
      h('span', { class: 'carte-mot' }, icone(m.genre), motDe(m)),
      h('b', null, nomDe(m))),
    h('span', { class: 'carte-pointe', 'aria-hidden': 'true' }));
    return { m, el: h('div', { class: 'carte-ancre', hidden: true }, pin), pin };
  });
  const el = h('div', { class: 'carte', 'data-screen': 'carte', 'data-key': 'carte' },
    h('div', { class: 'carte-voile', 'aria-hidden': 'true' }),
    objectif(v, g),
    h('div', { class: 'carte-outils' },
      h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-deck', onclick: () => g.deck() }, tr('Mon deck')),
      h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-journal', onclick: () => g.journal() }, tr('Journal')),
      h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-menu', onclick: () => g.menu() }, tr('Menu')),
      h('button', { class: 'carte-outil rond', type: 'button', 'data-key': 'carte-aide', 'aria-label': tr('Aide'), onclick: () => g.aide() }, '?')),
    ...ancres.map((a) => a.el),
    quartiers(v, g));
  return {
    el,
    ancrer(ou) {
      const poses: Array<{ a: (typeof ancres)[number]; x: number; y: number; w: number }> = [];
      for (const a of ancres) {
        const p = ou(a.m);
        a.el.hidden = !p;
        if (p) poses.push({ a, x: Math.round(p.x), y: Math.round(p.y), w: a.pin.offsetWidth });
      }
      // deux médaillons qui se touchent s'écartent sur le côté ; celui de l'étape ne bouge pas
      poses.sort((u, v) => u.x - v.x);
      const fixe = Math.max(0, poses.findIndex((o) => o.a.m.cible));
      const ecart = (u: { w: number }, v: { w: number }) => Math.ceil((u.w + v.w) / 2) + 2;
      for (let k = fixe + 1; k < poses.length; k++) poses[k]!.x = Math.max(poses[k]!.x, poses[k - 1]!.x + ecart(poses[k - 1]!, poses[k]!));
      for (let k = fixe - 1; k >= 0; k--) poses[k]!.x = Math.min(poses[k]!.x, poses[k + 1]!.x - ecart(poses[k]!, poses[k + 1]!));
      for (const { a, x, y, w } of poses) {
        a.el.classList.toggle('dehors', x - w / 2 < 0 || x + w / 2 > innerWidth);
        if (a.el.style.left !== `${x}px`) a.el.style.left = `${x}px`;
        if (a.el.style.top !== `${y}px`) a.el.style.top = `${y}px`;
      }
    },
    choisir(id) {
      el.classList.toggle('choisi', !!id);
      for (const a of ancres) a.el.classList.toggle('choisie', a.m.id === id);
    },
    bouton: (id) => ancres.find((a) => a.m.id === id)?.pin as HTMLButtonElement | undefined ?? null,
  };
}

// ------------------------------------------------------------------ la fiche

export interface VueFiche {
  marque: MarqueVue;
  nom: string;
  titre: string;
  replique: string;
  /** Les cartes en jeu (au choix, ou une seule), déjà dessinées. */
  cartes: HTMLElement[];
  choix: boolean;
  /** Quand la carte s'obtient, si ce n'est pas à la fin de ce duel. */
  note: string | null;
  /** Techniques qui viennent avec la victoire. */
  techniques: string[];
  pv: number;
  /** Points de vie du duel : vous, puis l'adversaire. */
  duel: [number, number] | null;
  adversaire: string;
  perdre: string | null;
  lancer: string | null;
}

export function ficheCarte(f: VueFiche, g: { lancer(): void; deck(): void; fermer(): void }): HTMLElement {
  const m = f.marque;
  const gain = f.cartes.length || f.pv || f.techniques.length ? h('div', { class: 'carte-gain', 'data-key': 'carte-gain' },
    ...f.cartes,
    h('p', null,
      f.cartes.length ? h('b', null, f.choix ? tr('1 carte au choix') : tr('1 carte')) : null,
      f.note ? h('small', null, f.note) : null,
      f.pv ? h('span', null, f.note ? tr('+{n} PV dès ce duel', { n: f.pv }) : f.cartes.length ? tr('et +{n} PV', { n: f.pv }) : tr('+{n} PV', { n: f.pv })) : null,
      ...f.techniques.map((t) => h('span', null, tr('Technique : {nom}', { nom: t })))))
    : h('p', { class: 'carte-rien', 'data-key': 'carte-gain' }, tr('Rien à gagner : un duel pour le plaisir.'));
  return h('aside', { class: `carte-fiche ${m.genre}`, role: 'dialog', 'aria-label': f.nom, 'data-key': 'carte-fiche', 'data-pour': m.id },
    h('header', null,
      h('img', { alt: '', src: m.portrait }),
      h('div', null, h('span', { class: 'carte-mot' }, icone(m.genre), motDe(m)), h('h2', null, f.nom), h('span', { class: 'carte-fiche-titre' }, f.titre))),
    f.replique ? h('p', { class: 'carte-replique' }, f.replique) : null,
    m.genre === 'verrou'
      ? h('div', { class: 'carte-pasencore' }, h('h3', null, tr('Pas encore.')), h('p', { 'data-key': 'carte-raison' }, m.raison ?? ''))
      : [
        h('h3', null, tr('Ce que vous gagnez')), gain,
        f.duel ? h('h3', null, tr('Points de vie')) : null,
        f.duel ? h('p', { class: 'carte-pv', 'data-key': 'carte-pv' }, tr('Vous'), ' ', h('b', null, String(f.duel[0])), ' ', tr('contre'), ' ', f.adversaire, ' ', h('b', null, String(f.duel[1]))) : null,
        f.perdre ? h('p', { class: 'carte-perdre' }, f.perdre) : null,
      ],
    h('div', { class: 'carte-fiche-actions' },
      f.lancer ? h('button', { class: 'carte-gros', type: 'button', 'data-key': 'carte-go', onclick: () => g.lancer() }, f.lancer) : null,
      h('div', { class: 'carte-fiche-pied' },
        f.lancer ? h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-fiche-deck', onclick: () => g.deck() }, tr('Voir mon deck')) : null,
        h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-fermer', onclick: () => g.fermer() }, f.lancer ? tr('Plus tard') : tr('Fermer')))));
}

// ------------------------------------------------------------------ l'aide (la leçon de la carte)

export function aideCarte(fermer: () => void): HTMLElement {
  const repere = (n: number, texte: string) => h('li', { class: `carte-repere r${n}` }, h('b', { 'aria-hidden': 'true' }, String(n)), h('p', null, texte));
  return h('div', { class: 'carte-aide', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Aide'), 'data-key': 'carte-aide-voile' },
    h('ol', null,
      repere(1, tr('En haut à gauche, toujours : ce que vous avez à faire, et où vous en êtes.')),
      repere(2, tr('Choisissez une personne : sa fiche dit ce qu’elle propose.')),
      repere(3, tr('Or : le récit avance. Violet : une carte à gagner. Bleu : s’entraîner. Gris : plus tard.')),
      repere(4, tr('En bas, les quartiers de la ville ; pour cet essai, seul le Quai est sur la carte.'))),
    h('button', { class: 'carte-gros', type: 'button', 'data-key': 'carte-compris', onclick: fermer }, tr('Compris')));
}
