/**
 * M19 — la carte de zone (`docs/m19/01_CARTE_DE_ZONE.md`), logique PURE : qui se tient sur la carte du Quai, avec quel mot
 * et quelle couleur, ce qu'il faut faire maintenant, le chemin du chapitre et ce qu'un duel rapporte. Aucun DOM : l'écran
 * (`carteEcran.ts`) dessine, l'application mène. La carte n'est qu'un autre chemin vers les mêmes duels.
 */
import type { Family } from '../game/catalog/cards';
import { tr } from '../i18n';
import type { Facing, Vec2 } from '../ville/monde';
import { chapitre, statutDefi, type AventureEtat } from './aventure';
import { statutEpreuve, statutJoute } from './competitions';
import { rencontreDef, type Pose } from './directeur';
import { dejaBattue, enjeuVariante, figureOuNull } from './fin';
import type { JoueurRue, suiteRecit } from './guide';
import { deF, figureDe, roleDe, ROLES } from './modele';
import { pvJoueur } from './paliers';
import type { AventureSave } from './sauvegarde';

/** Or : le récit. Violet : Épreuve, Joute. Bleu : entraînement. Gris : plus tard. Vert : déjà gagné. */
export type GenreMarque = 'recit' | 'epreuve' | 'joute' | 'entrainement' | 'verrou' | 'battue';

export interface Marque {
  /** L'identifiant de la personne posée (`cadet-Cendre`, `epreuve-Cendre`, `rue-docker`). */
  id: string;
  apparence: string;
  nom: string;
  genre: GenreMarque;
  /** La personne de l'étape : halo et bulle. */
  cible: boolean;
  at: Vec2;
  facing: Facing;
  /** Pourquoi plus tard (`verrou`). */
  raison?: string;
}

export interface Objectif {
  /** Change quand l'objectif change (« Nouvel objectif »). */
  cle: string;
  titre: string;
  detail: string;
  /** Pas de personne à désigner : un bouton « Suite du récit » (Kaï surgit sans s'annoncer). */
  suite: boolean;
}

export interface EtapeChemin { id: string; nom: string; apparence: string; etat: 'fait' | 'ici' | 'apres' }

export interface Carte {
  objectif: Objectif;
  marques: Marque[];
  /** Chapitre I seulement : les trois duellistes de la maison, avant la Signature. */
  chemin: EtapeChemin[] | null;
}

/** Les places du premier plan, d'ouest en est : une vue de présentation, la Promenade libre ne bouge pas. */
export const PLACES_CARTE: readonly number[] = [-13.6, -9.8, -5.4, -1, 3.4, 7.8, 12.2];
const Z_CARTE = 0.2;
/** Qui garde sa place quand il y a plus de monde que de places. */
const PRIORITE: readonly GenreMarque[] = ['recit', 'epreuve', 'joute', 'entrainement', 'battue', 'verrou'];

/** La place habituelle d'une personne : la même d'une visite à l'autre. */
function placeVoulue(id: string, famille: Family): number {
  const fig = figureOuNull(id);
  if (fig) {
    const chezSoi = fig.famille === famille;
    return fig.role === 'cadet' ? (chezSoi ? 1 : 5) : fig.role === 'brasDroit' ? (chezSoi ? 3 : 6) : chezSoi ? 6 : 0;
  }
  if (id.startsWith('epreuve-')) return 2;
  if (id.startsWith('joute-')) return 0;
  return 4;
}

type SansPlace = Omit<Marque, 'at' | 'facing'>;

/** La cible d'abord, puis par priorité : chacun sa place habituelle, sinon la plus proche libre. */
function placer(liste: SansPlace[], famille: Family): Marque[] {
  const rang = (m: SansPlace) => (m.cible ? -1 : PRIORITE.indexOf(m.genre));
  const prises = new Set<number>();
  const out: Marque[] = [];
  for (const m of [...liste].sort((a, b) => rang(a) - rang(b))) {
    const voulue = placeVoulue(m.id, famille);
    const libre = PLACES_CARTE.map((_, i) => i).filter((i) => !prises.has(i)).sort((a, b) => Math.abs(a - voulue) - Math.abs(b - voulue) || a - b)[0];
    if (libre === undefined) break;
    prises.add(libre);
    out.push({ ...m, at: { x: PLACES_CARTE[libre]!, z: Z_CARTE }, facing: 'face' });
  }
  return out.sort((a, b) => a.at.x - b.at.x);
}

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function marqueDe(e: AventureEtat, p: Pose, cible: string | null, kaiAttendu: boolean): SansPlace | null {
  const base = { id: p.id, apparence: p.apparence, nom: p.nom, cible: p.id === cible };
  const fig = figureOuNull(p.id);
  if (fig) {
    if (kaiAttendu && fig.apparence === 'braise') return null;
    if (fig.id === cible) return { ...base, genre: 'recit' };
    const s = statutDefi(e, fig);
    if (s.deja) return { ...base, genre: 'battue' };
    // la suite de votre maison est dite par le chemin du chapitre ; les autres familles restent visibles, raison donnée
    if (fig.famille === e.affiliation) return null;
    return s.ouvert ? { ...base, genre: 'recit' } : { ...base, genre: 'verrou', raison: s.raison };
  }
  const comp = p.id.match(/^(epreuve|joute)-(\w+)$/);
  if (!comp) return null;
  const f = comp[2] as Family;
  const epreuve = comp[1] === 'epreuve';
  const st = epreuve ? statutEpreuve(e.competitions, e.registre, f) : statutJoute(e.competitions, e.vaincues, f, e.deck, e.registre);
  if (!st.ouvert) return { ...base, genre: 'verrou', raison: st.texte };
  const gagnee = !!(epreuve ? e.competitions.epreuves[f] : e.competitions.joutes[f])?.gagnee;
  if (gagnee && !enjeuVariante(e, `${comp[1]}:${f}`)) return { ...base, genre: 'battue' };
  return { ...base, genre: epreuve ? 'epreuve' : 'joute' };
}

/**
 * La carte du Quai, ou null quand elle ne s'applique pas (la Préparation reste) : sans famille, suite ailleurs que sur le
 * Quai, choix, Salle des Bannières, Championnat.
 */
export function carteDuQuai(o: {
  etat: AventureEtat;
  suite: ReturnType<typeof suiteRecit>;
  poses: readonly Pose[];
  rue: readonly JoueurRue[];
}): Carte | null {
  const e = o.etat;
  const f = e.affiliation;
  const s = o.suite;
  if (!f || !s) return null;
  let cible: string | null = null;
  let objectif: Objectif;
  const kaiAttendu = 'rival' in s;
  if ('rival' in s) {
    if (!s.rival.k.duel || s.rival.ilot !== 'quai') return null;
    const revanche = !!e.rival?.perdus?.includes(s.rival.k.id);
    objectif = { cle: `rival:${s.rival.k.id}`, titre: tr('La suite du récit'), detail: revanche ? tr('Kaï vous attend pour une revanche.') : tr('Quelque chose se prépare sur le Quai.'), suite: true };
  } else {
    if (s.etape.kind !== 'personne') return null;
    const id = s.etape.id;
    const fig = figureOuNull(id);
    if (!fig || !o.poses.some((p) => p.id === id)) return null;
    cible = id;
    objectif = { cle: id, titre: tr('Défiez {nom}', { nom: fig.nom }), detail: tr('{role} {famille}, sur le Quai', { role: majuscule(roleDe(fig)), famille: deF(fig.famille) }), suite: false };
  }
  const liste: SansPlace[] = [];
  for (const p of o.poses) {
    if (p.genre !== 'structurante' && p.genre !== 'competition') continue;
    const m = marqueDe(e, p, cible, kaiAttendu);
    if (m) liste.push(m);
  }
  for (const j of o.rue) {
    const r = j.ilot === 'quai' ? rencontreDef(j.id) : undefined;
    if (r && !liste.some((m) => m.apparence === r.apparence)) liste.push({ id: r.id, apparence: r.apparence, nom: r.nom, genre: 'entrainement', cible: false });
  }
  let chemin: EtapeChemin[] | null = null;
  if (chapitre(e) === 'maison') {
    let ici = false;
    chemin = ROLES.map((role) => {
      const fig = figureDe(f, role);
      const etat = e.vaincues.includes(fig.id) ? 'fait' as const : ici ? 'apres' as const : 'ici' as const;
      if (etat === 'ici') ici = true;
      return { id: fig.id, nom: fig.nom, apparence: fig.apparence, etat };
    });
  }
  return { objectif, marques: placer(liste, f), chemin };
}

/** Ce qu'une victoire dans cette rencontre rapporte : la carte en jeu (variante ou Signature) et les points de vie. */
export function enjeuFiche(s: AventureSave, rencontre: string, enjeu: string | null): { choix: string[] } | { carte: string } | null {
  const v = enjeuVariante(s.etat, rencontre);
  if (v) return 'choix' in v ? v : { carte: v.suivante };
  const fig = figureOuNull(rencontre);
  return enjeu?.startsWith('sig-') && !(fig && s.etat.vaincues.includes(fig.id)) ? { carte: enjeu } : null;
}

export function pvEnJeu(s: AventureSave, rencontre: string, carte: boolean): number {
  if (!carte && dejaBattue(s.etat, s.dejaVaincus, s.historique, rencontre)) return 0;
  return pvJoueur(s.etat.combats + 1) - pvJoueur(s.etat.combats);
}

/** Les deux réponses du joueur dans la scène d'avant-duel : une couleur, sans effet sur les règles. */
export const REPONSES: Readonly<Record<string, readonly [string, string]>> = {
  'cadet-Cendre': [tr('« On verra bien qui le porte. »'), tr('« Je suis là pour ça. »')],
  'brasDroit-Cendre': [tr('« Je n’ai rien oublié. »'), tr('« Alors montre-moi ta braise. »')],
  'chef-Cendre': [tr('« Je viens le chercher. »'), tr('« Moi non plus, je ne recule pas. »')],
  'cadet-Ronce': [tr('« Je tiendrai. »'), tr('« Voyons qui lâche en premier. »')],
  'brasDroit-Ronce': [tr('« Je ne céderai pas. »'), tr('« Alors je vais frapper fort à cette porte. »')],
  'chef-Ronce': [tr('« Je vais durer. »'), tr('« La Couronne changera de mains. »')],
};
