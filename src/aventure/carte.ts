/**
 * M19 — la carte (`docs/m19/01_CARTE_DE_ZONE.md`, `02_CARTE_DE_LA_VILLE.md`), logique PURE : qui se tient sur la carte d'un
 * quartier, avec quel mot et quelle couleur, ce qu'il faut faire maintenant et où, le chemin, et ce qu'un duel rapporte.
 * Aucun DOM : l'écran (`carteEcran.ts`) dessine, l'application mène. La carte n'est qu'un autre chemin vers les mêmes scènes
 * et les mêmes duels.
 */
import { FAMILIES, type Family } from '../game/catalog/cards';
import { tr } from '../i18n';
import type { IlotId } from '../ville/ilots';
import type { Facing, Vec2 } from '../ville/monde';
import { chapitre, peutChanger, peutConfirmer, statutDefi, type AventureEtat } from './aventure';
import { gardienPresent, pointsActifs } from './collecte';
import { manche, statutEpreuve, statutJoute } from './competitions';
import { rencontreDef, type Pose } from './directeur';
import { dejaBattue, enjeuVariante, figureOuNull } from './fin';
import type { JoueurRue, suiteRecit } from './guide';
import { deF, emissaire, figureDe, KAI_PROLOGUE, roleDe, ROLES } from './modele';
import { pvJoueur } from './paliers';
import type { AventureSave } from './sauvegarde';

/** Or : le récit. Violet : Épreuve, Joute. Bleu : entraînement. Gris : plus tard. Vert : déjà gagné. Turquoise : une carte à ramasser. */
export type GenreMarque = 'recit' | 'epreuve' | 'joute' | 'entrainement' | 'verrou' | 'battue' | 'revanches' | 'lueur';

export interface Marque {
  /** L'identifiant de la personne posée (`cadet-Cendre`, `epreuve-Cendre`, `rue-docker`, `emissaire-Voile`, `heraut`). */
  id: string;
  apparence: string;
  nom: string;
  genre: GenreMarque;
  /** Une personne de l'étape : halo et bulle. */
  cible: boolean;
  at: Vec2;
  facing: Facing;
  /** Pourquoi plus tard (`verrou`). */
  raison?: string;
  /** La fiche fait parler la personne au lieu de proposer un duel : pour l'étape, ou pour changer de voie. */
  parler?: 'etape' | 'voie';
  /** `lueur` (une carte qui brille) : le point de collecte (contrat 3) ; `apparence` est celle de son gardien, vide quand personne ne la garde. */
  point?: string;
  /** `revanches`, ou plusieurs entraînements : les personnes rangées sous ce médaillon. */
  groupe?: Array<{ id: string; apparence: string; nom: string }>;
}

export interface CibleCarte { id: string; nom: string; apparence: string; ilot: IlotId; titre: string }

export interface Objectif {
  /** Change quand l'objectif change (« Nouvel objectif »). */
  cle: string;
  titre: string;
  detail: string;
  /** Le quartier où se joue la suite ; null quand elle est partout. */
  ilot: IlotId | null;
  /** Les personnes de l'étape ; plusieurs : au joueur de choisir. */
  cibles: CibleCarte[];
  /** Un bouton, quand l'étape n'est pas un médaillon à toucher. */
  action: 'suite' | 'bannieres' | 'championnat' | null;
}

export interface EtapeChemin { id: string; nom: string; apparence: string; etat: 'fait' | 'ici' | 'apres' }

export interface Quartier { id: IlotId; objectif: boolean; duels: number; lueurs: number }

export interface Carte {
  /** Le quartier affiché. */
  zone: IlotId;
  objectif: Objectif;
  marques: Marque[];
  /** Les trois duellistes d'une famille, avant sa Signature. */
  chemin: EtapeChemin[] | null;
  quartiers: Quartier[];
}

/** Les places du premier plan de chaque quartier, d'ouest en est (une vue de présentation, la Promenade libre ne bouge pas). */
export interface SceneCarte { places: readonly number[]; z: number; centre: number }
const BANDE: SceneCarte = { places: [-10.5, -7, -3.5, 0, 3.5, 7, 10.5], z: 0.2, centre: 0 };
export const SCENES_CARTE: Readonly<Record<IlotId, SceneCarte>> = {
  quai: { places: [-13.6, -9.8, -5.4, -1, 3.4, 7.8, 12.2], z: 0.2, centre: -0.8 },
  parvis: BANDE, ruelles: BANDE, cour: BANDE, port: BANDE, haute: BANDE,
};

export const NOM_QUARTIER: Readonly<Record<IlotId, string>> = {
  quai: tr('Le Quai'), parvis: tr('Le Parvis'), ruelles: tr('Les Ruelles'), cour: tr('Grande Cour'), port: tr('Place du Fanal'), haute: tr('Ville haute'),
};
export const OU_QUARTIER: Readonly<Record<IlotId, string>> = {
  quai: tr('sur le Quai'), parvis: tr('sur le Parvis'), ruelles: tr('dans les Ruelles'), cour: tr('dans la Grande Cour'), port: tr('sur la Place du Fanal'), haute: tr('dans la Ville haute'),
};
export const ALLER_QUARTIER: Readonly<Record<IlotId, string>> = {
  quai: tr('Aller au Quai'), parvis: tr('Aller au Parvis'), ruelles: tr('Aller aux Ruelles'), cour: tr('Aller à la Grande Cour'), port: tr('Aller à la Place du Fanal'), haute: tr('Aller à la Ville haute'),
};

/** Qui passe devant quand il y a plus de monde que de places. */
const PRIORITE: readonly GenreMarque[] = ['recit', 'epreuve', 'joute', 'lueur', 'entrainement', 'revanches', 'battue', 'verrou'];

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const emissaireDe = (id: string) => (id.startsWith('emissaire-') ? emissaire(id.slice(10) as Family) : null);

/** La place habituelle d'une personne : la même d'une visite à l'autre. */
function placeVoulue(id: string, famille: Family | null, zone: IlotId): number {
  const fig = figureOuNull(id) ?? emissaireDe(id);
  if (fig) {
    if (zone !== 'quai') return fig.role === 'cadet' ? 1 : fig.role === 'brasDroit' ? 3 : 5;
    const chezSoi = famille ? fig.famille === famille : fig.famille !== 'Ronce';
    return fig.role === 'cadet' ? (chezSoi ? 1 : 5) : fig.role === 'brasDroit' ? (chezSoi ? 3 : 6) : chezSoi ? 6 : 0;
  }
  if (id.startsWith('epreuve-')) return 2;
  if (id.startsWith('joute-')) return 0;
  if (id === KAI_PROLOGUE.id) return 5;
  return id === 'heraut' ? 3 : 4;
}

type SansPlace = Omit<Marque, 'at' | 'facing'>;

/**
 * Plus de monde que de places : les adversaires déjà battus se rangent sous un seul médaillon « Revanches », puis les
 * joueurs d'entraînement sous un seul « Entraînement », puis les cartes à ramasser sous un seul « Cartes » ; enfin les
 * « plus tard » qui n'ont rien à dire s'effacent.
 */
function ranger(liste: SansPlace[], places: number): SansPlace[] {
  let out = liste;
  const grouper = (genre: 'battue' | 'entrainement' | 'lueur', id: string, nom: string, comme: 'revanches' | 'entrainement' | 'lueur') => {
    const eux = out.filter((m) => m.genre === genre && !m.cible);
    if (out.length <= places || eux.length < 2) return;
    out = out.filter((m) => !eux.includes(m));
    // le groupe de cartes n'est personne : son médaillon montre un dos de carte
    out.push({ id, apparence: genre === 'lueur' ? '' : eux[0]!.apparence, nom, genre: comme, cible: false, groupe: eux.map((m) => ({ id: m.id, apparence: m.apparence, nom: m.nom })) });
  };
  grouper('battue', 'revanches', tr('Revanches'), 'revanches');
  grouper('entrainement', 'entrainement', tr('Entraînement'), 'entrainement');
  grouper('lueur', 'cartes', tr('Cartes'), 'lueur');
  while (out.length > places) {
    const vain = [...out].reverse().find((m) => m.genre === 'verrou' && !m.parler);
    if (!vain) break;
    out = out.filter((m) => m !== vain);
  }
  return out;
}

/** La cible d'abord, puis par priorité : chacun sa place habituelle, sinon la plus proche libre. `choix` : panneau plus grand. */
function placer(liste: SansPlace[], famille: Family | null, zone: IlotId, choix: boolean): Marque[] {
  const scene = SCENES_CARTE[zone];
  const rang = (m: SansPlace) => (m.cible ? -1 : PRIORITE.indexOf(m.genre));
  const prises = new Set<number>();
  const out: Marque[] = [];
  for (const m of [...ranger(liste, scene.places.length)].sort((a, b) => rang(a) - rang(b))) {
    // la personne de l'étape ne se tient pas à gauche, sous le panneau d'objectif (plus large quand il faut choisir)
    const habituelle = placeVoulue(m.id, famille, zone);
    const voulue = m.cible && habituelle <= (choix ? 1 : 0) ? 3 : habituelle;
    const libre = scene.places.map((_, i) => i).filter((i) => !prises.has(i)).sort((a, b) => Math.abs(a - voulue) - Math.abs(b - voulue) || a - b)[0];
    if (libre === undefined) break;
    prises.add(libre);
    out.push({ ...m, at: { x: scene.places[libre]!, z: scene.z }, facing: 'face' });
  }
  return out.sort((a, b) => a.at.x - b.at.x);
}

function marqueDe(e: AventureEtat, p: Pose, cibles: ReadonlySet<string>, kaiAttendu: boolean): SansPlace | null {
  const base = { id: p.id, apparence: p.apparence, nom: p.nom, cible: cibles.has(p.id) };
  // le prologue, l'émissaire, le héraut : sur la carte quand ils sont l'étape
  if (p.id === KAI_PROLOGUE.id || p.id.startsWith('emissaire-') || p.id === 'heraut') return base.cible ? { ...base, genre: 'recit', parler: 'etape' } : null;
  const fig = figureOuNull(p.id);
  if (fig) {
    if (kaiAttendu && fig.apparence === 'braise') return null;
    if (base.cible) return { ...base, genre: 'recit' };
    const s = statutDefi(e, fig);
    if (s.deja) return { ...base, genre: 'battue' };
    // la suite de votre maison est dite par le chemin du chapitre ; les autres familles restent visibles, raison donnée
    if (fig.famille === e.affiliation) return null;
    if (s.ouvert) return { ...base, genre: 'recit' };
    const voie = fig.role === 'cadet' && e.familles[fig.famille] === 'invite' && !!e.affiliation && peutChanger(e) && peutConfirmer({ ...e, affiliation: null }, fig.famille).ok;
    return { ...base, genre: 'verrou', raison: s.raison, ...(voie ? { parler: 'voie' as const } : {}) };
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

function cibleDe(id: string, ilot: IlotId): CibleCarte {
  if (id === KAI_PROLOGUE.id) return { id, nom: KAI_PROLOGUE.nom, apparence: KAI_PROLOGUE.apparence, ilot, titre: majuscule(KAI_PROLOGUE.titre) };
  const fig = figureOuNull(id) ?? emissaireDe(id);
  if (fig) return { id, nom: fig.nom, apparence: fig.apparence, ilot, titre: majuscule(fig.titre) };
  const r = rencontreDef(id)!;
  return { id, nom: majuscule(r.nom), apparence: r.apparence, ilot, titre: majuscule(r.nom) };
}

/** Ce qu'il faut faire maintenant, et où. */
function objectifDe(e: AventureEtat, suite: ReturnType<typeof suiteRecit>, quartierDe: (id: string) => IlotId | null): Objectif {
  const rien = { ilot: null, cibles: [], action: null };
  if (!suite) return { cle: 'titre', titre: tr('Le titre est à vous'), detail: tr('Rejouez vos duels, disputez les Épreuves et les Joutes.'), ...rien };
  if ('rival' in suite) {
    const { k, ilot } = suite.rival;
    const revanche = !!e.rival?.perdus?.includes(k.id);
    return {
      cle: `rival:${k.id}`, titre: tr('La suite du récit'), detail: revanche ? tr('Kaï vous attend pour une revanche.') : tr('Quelque chose se prépare.'),
      ilot, cibles: [], action: 'suite',
    };
  }
  const etape = suite.etape;
  const cibles = (ids: readonly string[]) => ids.flatMap((id) => { const ilot = quartierDe(id); return ilot ? [cibleDe(id, ilot)] : []; });
  if (etape.kind === 'bannieres') return { cle: 'bannieres', titre: tr('Engagez un défi'), detail: tr('À la Salle des Bannières, sur le Quai.'), ilot: 'quai', cibles: [], action: 'bannieres' };
  if (etape.kind === 'championnat') {
    const m = manche(e.competitions);
    const detail = m === 'miroir' ? tr('Le Miroir vous attend.') : m === 'finale' ? tr('La Finale vous attend.')
      : tr('Les Quatre Bannières : {n} sur 3.', { n: Object.keys(e.competitions.championnat.poule).length });
    const [h] = cibles(['heraut']);
    return { cle: `championnat:${m}`, titre: tr('Le Championnat des Champions'), detail, ilot: h?.ilot ?? 'parvis', cibles: h ? [h] : [], action: 'championnat' };
  }
  if (etape.kind === 'choix') {
    const liste = cibles(etape.ids);
    const titre = e.affiliation === null ? tr('Choisissez votre voie') : etape.titre;
    return { cle: `choix:${etape.ids.join('+')}`, titre, detail: etape.texte, ilot: liste[0]?.ilot ?? null, cibles: liste, action: liste.length ? null : 'suite' };
  }
  const [c] = cibles([etape.id]);
  if (!c) return { cle: etape.id, titre: tr('La suite du récit'), detail: '', ilot: null, cibles: [], action: 'suite' };
  const fig = figureOuNull(etape.id);
  const em = emissaireDe(etape.id);
  const titre = em ? tr('Écoutez {nom}', { nom: c.nom }) : tr('Défiez {nom}', { nom: c.nom });
  const detail = fig ? tr('{role} {famille}, {lieu}', { role: majuscule(roleDe(fig)), famille: deF(fig.famille), lieu: OU_QUARTIER[c.ilot] })
    : tr('{titre}, {lieu}', { titre: c.titre, lieu: OU_QUARTIER[c.ilot] });
  return { cle: etape.id, titre, detail, ilot: c.ilot, cibles: [c], action: null };
}

export interface DonneesCarte {
  etat: AventureEtat;
  suite: ReturnType<typeof suiteRecit>;
  /** Les quartiers ouverts de la ville. */
  ilots: readonly IlotId[];
  posesDe: (ilot: IlotId) => readonly Pose[];
  rue: readonly JoueurRue[];
  /** Le quartier regardé et l'objectif qu'on y lisait : on y reste tant que l'objectif ne change pas. */
  garder?: { zone: IlotId; cle: string } | null;
}

function marquesDe(o: DonneesCarte, zone: IlotId, objectif: Objectif): SansPlace[] {
  const e = o.etat;
  const cibles = new Set(objectif.cibles.map((c) => c.id));
  const kaiAttendu = !!o.suite && 'rival' in o.suite;
  const liste: SansPlace[] = [];
  for (const p of o.posesDe(zone)) {
    if (p.genre !== 'structurante' && p.genre !== 'competition') continue;
    const m = marqueDe(e, p, cibles, kaiAttendu);
    if (m) liste.push(m);
  }
  for (const j of o.rue) {
    const r = j.ilot === zone ? rencontreDef(j.id) : undefined;
    if (!r || (kaiAttendu && r.apparence === 'braise')) continue;
    if (!liste.some((m) => m.apparence === r.apparence)) liste.push({ id: r.id, apparence: r.apparence, nom: r.nom, genre: 'entrainement', cible: false });
  }
  // les cartes qui brillent (chasse de M16) : avec leur gardien tant qu'il n'est pas battu
  for (const p of pointsActifs(e, zone)) {
    const g = gardienPresent(e, p) ? p.gardien! : null;
    liste.push({ id: `collecte:${p.id}`, point: p.id, apparence: g?.apparence ?? '', nom: g?.nom ?? p.lieu, genre: 'lueur', cible: false });
  }
  return liste;
}

export function carteDeLaVille(o: DonneesCarte): Carte {
  const e = o.etat;
  const objectif = objectifDe(e, o.suite, (id) => o.ilots.find((ilot) => o.posesDe(ilot).some((p) => p.id === id)) ?? null);
  const g = o.garder;
  const reste = !!g && (g.cle === objectif.cle || objectif.cibles.some((c) => c.ilot === g.zone));
  const voulue = reste ? g!.zone : objectif.ilot ?? g?.zone ?? 'quai';
  const zone = o.ilots.includes(voulue) ? voulue : 'quai';

  const seul = objectif.cibles.length === 1 ? figureOuNull(objectif.cibles[0]!.id) : null;
  const famille = seul?.famille ?? (chapitre(e) === 'maison' ? e.affiliation : null);
  let chemin: EtapeChemin[] | null = null;
  if (famille && FAMILIES.includes(famille)) {
    let ici = false;
    chemin = ROLES.map((role) => {
      const fig = figureDe(famille, role);
      const etat = e.vaincues.includes(fig.id) ? 'fait' as const : ici ? 'apres' as const : 'ici' as const;
      if (etat === 'ici') ici = true;
      return { id: fig.id, nom: fig.nom, apparence: fig.apparence, etat };
    });
  }

  const quartiers = o.ilots.map((id): Quartier => ({
    id,
    objectif: objectif.cibles.length ? objectif.cibles.some((c) => c.ilot === id) : objectif.ilot === id,
    duels: marquesDe(o, id, objectif).filter((m) => !m.parler && (m.genre === 'recit' || m.genre === 'epreuve' || m.genre === 'joute' || m.genre === 'entrainement')).length,
    lueurs: pointsActifs(e, id).length,
  }));
  return { zone, objectif, marques: placer(marquesDe(o, zone, objectif), e.affiliation, zone, objectif.cibles.length > 1), chemin, quartiers };
}

/** Ce qu'une victoire dans cette rencontre rapporte : la carte en jeu (variante ou Signature) et les points de vie. */
export function enjeuFiche(s: AventureSave, rencontre: string, enjeu: string | null): { choix: string[] } | { carte: string } | null {
  const v = enjeuVariante(s.etat, rencontre);
  if (v) return 'choix' in v ? v : { carte: v.suivante };
  const fig = figureOuNull(rencontre);
  return enjeu?.startsWith('sig-') && !(fig && s.etat.vaincues.includes(fig.id)) ? { carte: enjeu } : null;
}

export function pvEnJeu(s: AventureSave, rencontre: string, carte: boolean): number {
  // M19 (ADR 053) : une carte gardée ne met pas de PV en jeu
  if (rencontre.startsWith('gardien:')) return 0;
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
  'cadet-Voile': [tr('« Alors tu sais ce qui t’attend. »'), tr('« Regarde mieux, cette fois. »')],
  'brasDroit-Voile': [tr('« Lis donc ça. »'), tr('« Tu ne liras pas tout. »')],
  'chef-Voile': [tr('« J’en ai assez vu. »'), tr('« Alors regarde-moi jouer. »')],
  'cadet-Astre': [tr('« Je les ramènerai toutes. »'), tr('« Voyons ce qui revient. »')],
  'brasDroit-Astre': [tr('« Et je compte rester. »'), tr('« Les étoiles n’ont encore rien vu. »')],
  'chef-Astre': [tr('« Elle n’est pas encore tracée. »'), tr('« Trace-la, si tu peux. »')],
};
