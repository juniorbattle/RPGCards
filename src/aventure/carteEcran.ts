/**
 * M19 — la carte, l'écran (`docs/m19/01_CARTE_DE_ZONE.md`, `02_CARTE_DE_LA_VILLE.md`) : l'objectif en haut à gauche, les
 * médaillons posés sur les personnes, les outils, les quartiers, la fiche à droite et l'aide. Que du DOM : ce qui s'affiche
 * vient de `carte.ts`, les gestes remontent à l'application.
 */
import type { IlotId } from '../ville/ilots';
import { h } from '../presentation/dom';
import { tn, tr } from '../i18n';
import { ALLER_QUARTIER, NOM_QUARTIER, type Carte, type GenreMarque, type Marque } from './carte';

/** Une personne de la carte, avec son portrait et ce que son médaillon dit. */
export interface MarqueVue extends Marque { portrait: string; feminin: boolean }

export interface VueCarte {
  carte: Carte;
  marques: MarqueVue[];
  nouveau: boolean;
  /** Au tout premier pas de la maison : « Commencez ici ». */
  debut: boolean;
  /** La ligne du chapitre, sous l'objectif. */
  chapitre: string;
  portraits: Readonly<Record<string, string>>;
  /** Fond de vignette de chaque quartier. */
  fonds: Readonly<Record<IlotId, string>>;
}

export interface GestesCarte {
  choisir(id: string): void;
  suite(): void;
  /** Voir un autre quartier. */
  aller(ilot: IlotId): void;
  /** Une personne de l'étape désignée depuis l'objectif : son quartier, puis sa fiche. */
  cible(id: string): void;
  deck(): void;
  journal(): void;
  menu(): void;
  aide(): void;
}

const ICONE: Record<GenreMarque, string> = {
  recit: '<path fill="currentColor" d="M12 2l3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.7l-6.3 3.6 1.5-7.1L1.8 9.4l7.2-.8z"/>',
  epreuve: '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>',
  joute: '<path d="M5 19L19 5M14 5h5v5M19 19L5 5M5 10V5h5"/>',
  entrainement: '<path d="M4 6h9v13H4zM13 8l6-2 2 12-8 2"/>',
  verrou: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/>',
  battue: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  revanches: '<path d="M5 12a7 7 0 1 1 2 4.9M5 19v-5h5"/>',
  lueur: '<path d="M7 4h10v16H7zM12 9v6M9 12h6"/>',
};
const icone = (g: GenreMarque) => h('span', { class: 'carte-icone', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONE[g]}</svg>` });

export function motDe(m: { genre: GenreMarque; feminin: boolean; id: string }): string {
  if (m.genre === 'revanches') return tr('Revanches');
  if (m.genre === 'battue') return /^(epreuve|joute)-/.test(m.id) ? tr('Remportée') : m.feminin ? tr('Battue') : tr('Battu');
  return { recit: tr('Récit'), epreuve: tr('Épreuve'), joute: tr('Joute'), entrainement: tr('Entraînement'), verrou: tr('Plus tard'), lueur: tr('Carte') }[m.genre];
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nomDe = (m: MarqueVue): string => (m.genre === 'epreuve' ? tr('3 duels, 1 carte') : m.genre === 'joute' ? tr('1 duel, 1 carte')
  : m.groupe ? (m.genre === 'lueur' ? tr('{n} cartes à gagner', { n: m.groupe.length }) : tn(m.groupe.length, '{n} adversaire', '{n} adversaires'))
  : m.genre === 'lueur' && !m.apparence ? tr('À ramasser')
  // une Épreuve ou une Joute « plus tard » ou déjà gagnée : son nom court, le long est dans la fiche
  : m.id.startsWith('epreuve-') ? tr('Épreuve') : m.id.startsWith('joute-') ? tr('Joute') : capital(m.nom));

const CADRE: Readonly<Record<IlotId, string>> = { quai: '36% 40%', parvis: '50% 42%', ruelles: '63% 40%', cour: '52% 30%', port: '52% 42%', haute: '48% 50%' };

/** Les six quartiers : un clic y mène ; celui de l'objectif porte l'étoile, les autres disent combien de duels y attendent. */
function quartiers(v: VueCarte, g: GestesCarte): HTMLElement {
  return h('nav', { class: 'carte-quartiers', 'aria-label': tr('Quartiers') }, ...(Object.keys(CADRE) as IlotId[]).map((id) => {
    const q = v.carte.quartiers.find((x) => x.id === id);
    const ici = id === v.carte.zone;
    const note = !q ? tr('Fermé') : ici ? tr('Vous êtes ici') : q.objectif ? tr('★ Objectif') : q.duels ? tn(q.duels, '{n} duel', '{n} duels') : '';
    return h('button', {
      class: `carte-quartier${ici ? ' ici' : ''}${q?.objectif ? ' objectif' : ''}${q ? '' : ' clos'}`, type: 'button', 'data-key': `carte-quartier-${id}`,
      'aria-current': ici ? 'true' : null, disabled: q ? null : 'true', onclick: () => { if (q && !ici) g.aller(id); },
    },
    h('span', { class: 'carte-quartier-fond', 'aria-hidden': 'true', style: `background-image: url("${v.fonds[id]}"); background-position: ${CADRE[id]}` }),
    note ? h('span', { class: 'carte-quartier-note' }, note) : null,
    q?.lueurs ? h('span', { class: 'carte-quartier-lueur', role: 'img', 'aria-label': tr('Une carte brille ici') }, '✦') : null,
    h('span', { class: 'carte-quartier-nom' }, NOM_QUARTIER[id]));
  }));
}

/** Ce qui fait avancer quand ce n'est pas un médaillon du quartier : choisir, aller voir, ou « Suite du récit ». */
function gestes(v: VueCarte, g: GestesCarte): HTMLElement | null {
  const o = v.carte.objectif;
  if (o.cibles.length > 1) {
    return h('ul', { class: 'carte-choix', 'data-key': 'carte-choix' }, ...o.cibles.map((x) => h('li', null,
      h('button', { class: 'carte-outil', type: 'button', 'data-key': `carte-choix-${x.id}`, onclick: () => g.cible(x.id) },
        // la famille d'abord : le quartier se lit à l'étoile des vignettes, et le clic y mène
        h('img', { alt: '', src: v.portraits[x.id]! }), h('span', null, h('b', null, x.nom), h('small', null, x.titre))))));
  }
  const ici = v.marques.some((m) => m.cible);
  const gros = (key: string, texte: string, run: () => void) => h('button', { class: texte.length > 24 ? 'carte-gros long' : 'carte-gros', type: 'button', 'data-key': key, 'data-shell-primary': ici ? null : 'true', onclick: run }, `${texte}\u00a0▸`);
  if (o.action === 'suite') return gros('carte-suite', tr('Suite du récit'), () => g.suite());
  if (o.action === 'bannieres') return gros('carte-suite', tr('Aller à la Salle des Bannières'), () => g.suite());
  if (o.action === 'championnat') return gros('carte-suite', tr('Entrer en lice'), () => g.suite());
  return o.ilot && o.ilot !== v.carte.zone ? gros('carte-aller', ALLER_QUARTIER[o.ilot], () => g.aller(o.ilot!)) : null;
}

function objectif(v: VueCarte, g: GestesCarte): HTMLElement {
  const c = v.carte;
  const choix = c.objectif.cibles.length > 1;
  const chemin = c.chemin && !choix ? h('ol', { class: 'carte-chemin', 'data-key': 'carte-chemin' },
    ...c.chemin.map((x) => h('li', { class: `carte-pas ${x.etat}`, 'aria-current': x.etat === 'ici' ? 'step' : null },
      h('img', { alt: '', src: v.portraits[x.id]! }), h('span', null, x.nom))),
    h('li', { class: 'carte-pas signature' }, h('b', { 'aria-hidden': 'true' }, '★'), h('span', null, tr('Signature')))) : null;
  return h('section', { class: `carte-objectif${choix ? ' a-choisir' : ''}`, 'data-key': 'carte-objectif', 'aria-live': 'polite' },
    h('span', { class: 'carte-sur' }, v.nouveau ? tr('Nouvel objectif') : tr('À faire maintenant')),
    h('h1', { 'data-key': 'carte-titre' }, c.objectif.titre),
    h('p', { class: 'carte-detail' }, c.objectif.detail),
    h('p', { class: 'carte-chapitre' }, v.chapitre),
    chemin,
    gestes(v, g));
}

export interface EcranCarte {
  el: HTMLElement;
  /** Pose chaque médaillon au-dessus de sa personne (`ou` : position à l'écran, en px). */
  ancrer(ou: (m: MarqueVue) => { x: number; y: number } | null): void;
  choisir(id: string | null): void;
  bouton(id: string): HTMLButtonElement | null;
}

export function ecranCarte(v: VueCarte, g: GestesCarte): EcranCarte {
  // à plusieurs, le choix est dit par l'objectif : pas de bulle
  const seule = v.carte.objectif.cibles.length <= 1;
  const ancres = v.marques.map((m) => {
    const pin = h('button', {
      class: `carte-pin ${m.genre}${m.cible ? ' cible' : ''}`, type: 'button', 'data-key': `carte-${m.id}`,
      'aria-label': `${capital(m.nom)}, ${motDe(m)}`, 'data-shell-primary': m.cible ? 'true' : null, onclick: () => g.choisir(m.id),
    },
    m.cible && seule ? h('span', { class: 'carte-bulle' }, v.debut ? tr('Commencez ici') : tr('La suite est ici')) : null,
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
    v.marques.length ? null : h('p', { class: 'carte-vide', 'data-key': 'carte-vide' }, tr('Personne ne vous attend ici pour l’instant.')),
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
      // à sept, la rangée peut pousser quelqu'un hors de la fenêtre : on la ramène depuis le bord
      for (let k = poses.length - 1, bord = innerWidth - 4; k >= 0; k--) { const o = poses[k]!; o.x = Math.min(o.x, Math.floor(bord - o.w / 2)); bord = o.x - o.w / 2 - 2; }
      for (let k = 0, bord = 4; k < poses.length; k++) { const o = poses[k]!; o.x = Math.max(o.x, Math.ceil(bord + o.w / 2)); bord = o.x + o.w / 2 + 2; }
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
  /** À la place de « Ce que vous gagnez » : ce qu'une maison offre. */
  offre?: string;
  /** Une personne qu'on va seulement écouter : ni gain, ni points de vie. */
  sansGain?: boolean;
  /** Une carte à ramasser : montrée face cachée, avec ces mots. */
  lueur?: string;
  /** Une explication dite une seule fois (la première carte gardée). */
  lecon?: string;
}

export function ficheCarte(f: VueFiche, g: { lancer(): void; deck(): void; fermer(): void }): HTMLElement {
  const m = f.marque;
  const gain = f.offre ? h('div', { class: 'carte-gain', 'data-key': 'carte-gain' }, ...f.cartes, h('p', null, h('b', null, f.offre)))
    : f.lueur ? h('div', { class: 'carte-gain', 'data-key': 'carte-gain' }, ...f.cartes, h('p', null, h('b', null, f.lueur), f.pv ? h('span', null, tr('et +{n} PV', { n: f.pv })) : null))
    : f.cartes.length || f.pv || f.techniques.length ? h('div', { class: 'carte-gain', 'data-key': 'carte-gain' },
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
      : f.sansGain ? null : [
        h('h3', null, f.offre ? tr('Ce que la maison offre') : tr('Ce que vous gagnez')), gain,
        f.duel ? h('h3', null, tr('Points de vie')) : null,
        f.duel ? h('p', { class: 'carte-pv', 'data-key': 'carte-pv' }, tr('Vous'), ' ', h('b', null, String(f.duel[0])), ' ', tr('contre'), ' ', f.adversaire, ' ', h('b', null, String(f.duel[1]))) : null,
        // l'explication de la première carte gardée le dit déjà
        f.perdre && !f.lecon ? h('p', { class: 'carte-perdre' }, f.perdre) : null,
      ],
    f.lecon ? h('p', { class: 'carte-lecon', 'data-key': 'carte-lecon' }, f.lecon) : null,
    h('div', { class: 'carte-fiche-actions' },
      f.lancer ? h('button', { class: 'carte-gros', type: 'button', 'data-key': 'carte-go', onclick: () => g.lancer() }, f.lancer) : null,
      h('div', { class: 'carte-fiche-pied' },
        f.lancer ? h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-fiche-deck', onclick: () => g.deck() }, tr('Voir mon deck')) : null,
        h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-fermer', onclick: () => g.fermer() }, f.lancer ? tr('Plus tard') : tr('Fermer')))));
}

/** Les personnes d’un quartier rangées sous un médaillon, quand elles ne tiennent pas toutes sur la carte. */
export function ficheGroupe(m: MarqueVue, lignes: Array<{ id: string; nom: string; portrait: string; geste: string }>, g: { jouer(id: string): void; fermer(): void }): HTMLElement {
  const [classe, sorte, mot, titre, cle] = m.genre === 'revanches' ? ['battue', 'revanches', tr('Revanches'), tr('Déjà battus ici'), 'rejouer'] as const
    : m.genre === 'lueur' ? ['lueur', 'lueur', tr('Cartes'), tr('Des cartes brillent ici'), 'prendre'] as const
    : ['entrainement', 'entrainement', tr('Entraînement'), tr('Ils vous attendent ici'), 'defier'] as const;
  return h('aside', { class: `carte-fiche ${classe}`, role: 'dialog', 'aria-label': mot, 'data-key': 'carte-fiche', 'data-pour': m.id },
    h('header', null, h('div', null, h('span', { class: 'carte-mot' }, icone(sorte), mot), h('h2', null, titre))),
    h('ul', { class: 'carte-revanches' }, ...lignes.map((x) => h('li', null,
      h('img', { alt: '', src: x.portrait }), h('b', null, x.nom),
      h('button', { class: 'carte-outil', type: 'button', 'data-key': `carte-${cle}-${x.id}`, onclick: () => g.jouer(x.id) }, x.geste)))),
    h('div', { class: 'carte-fiche-actions' }, h('div', { class: 'carte-fiche-pied' },
      h('button', { class: 'carte-outil', type: 'button', 'data-key': 'carte-fermer', onclick: () => g.fermer() }, tr('Fermer')))));
}

// ------------------------------------------------------------------ l'aide (la leçon de la carte)

export function aideCarte(fermer: () => void): HTMLElement {
  const repere = (n: number, texte: string) => h('li', { class: `carte-repere r${n}` }, h('b', { 'aria-hidden': 'true' }, String(n)), h('p', null, texte));
  return h('div', { class: 'carte-aide', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Aide'), 'data-key': 'carte-aide-voile' },
    h('ol', null,
      repere(1, tr('En haut à gauche, toujours : ce que vous avez à faire, et où vous en êtes.')),
      repere(2, tr('Choisissez une personne : sa fiche dit ce qu’elle propose.')),
      repere(3, tr('Or : le récit avance. Violet : une carte à gagner. Bleu : s’entraîner. Turquoise : une carte gardée à disputer. Gris : plus tard.')),
      repere(4, tr('En bas, les quartiers de la ville : choisissez-en un pour vous y rendre.'))),
    h('button', { class: 'carte-gros', type: 'button', 'data-key': 'carte-compris', onclick: fermer }, tr('Compris')));
}
