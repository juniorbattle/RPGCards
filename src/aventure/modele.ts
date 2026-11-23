/**
 * Données du mode Aventure (contrats `docs/m10/`, fiches M10 à M16, fiche de clôture). Ratifié : ADR 029 (choix libre),
 * ADR 030 (16 neutres : 4 × I à IV, sans famille, effet ni bonus), ADR 031 (Basics à l'affiliation / à l'engagement,
 * variantes aux lieutenants, Signature au chef) ; décision D2 de la fiche M11 (un seul Observatoire, dans la Ville haute).
 *
 * Données pures, sans DOM ni rendu. Les cartes neutres sont celles du moteur (`NEUTRAL_CATALOG`, avenant M10-A, AV-01) ;
 * elles entrent en duel depuis la décision du responsable sur l'ARB-M10-02 (2026-10-20).
 */
import { FAMILIES, type Family, type OrdinaryRank } from '../game/catalog/cards';
import type { TechniqueId } from '../game/catalog/techniques';
import type { Facing } from '../ville/monde';
import type { IlotId } from '../ville/ilots';
import type { VenueId } from '../presentation/venues';
import { tr } from '../i18n';

export const RANGS: readonly OrdinaryRank[] = [1, 2, 3, 4];
export const ROMAIN: Record<OrdinaryRank, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

/** Carte neutre (ADR 030 ; avenant M10-A, AV-01 : Puissance 3 / 6 / 9 / 12, sans famille, effet ni bonus). */
export interface NeutreDef {
  defId: string;
  rank: OrdinaryRank;
  power: number;
  name: string;
}

export const NEUTRES: Record<OrdinaryRank, NeutreDef> = {
  1: { defId: 'neutre-1', rank: 1, power: 3, name: tr('Neutre I') },
  2: { defId: 'neutre-2', rank: 2, power: 6, name: tr('Neutre II') },
  3: { defId: 'neutre-3', rank: 3, power: 9, name: tr('Neutre III') },
  4: { defId: 'neutre-4', rank: 4, power: 12, name: tr('Neutre IV') },
};
export const COPIES_NEUTRES = 4;
export const isNeutre = (defId: string): boolean => /^neutre-[1-4]$/.test(defId);
export const rangNeutre = (defId: string): OrdinaryRank => Number(defId.slice(7)) as OrdinaryRank;

/** États d'une famille pour le joueur (ADR 029 §4 ; lecture proposée ARB-M10-01). Monotones, sauf changement
 *  d'affiliation explicite (P-N6). */
export type EtatFamille = 'inconnue' | 'remarque' | 'invite' | 'affilie' | 'defiee' | 'chef';
export const ORDRE_ETAT: Record<EtatFamille, number> = { inconnue: 0, remarque: 1, invite: 2, affilie: 3, defiee: 3, chef: 4 };

/** Scènes du prologue (`docs/m10/CONTRAT_NARRATIF_M10.md` §3). */
export const SCENES = ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'] as const;
export type SceneId = (typeof SCENES)[number];

export type Role = 'cadet' | 'brasDroit' | 'chef';
export const ROLES: readonly Role[] = ['cadet', 'brasDroit', 'chef'];
export const ROLE_LABEL: Record<Role, string> = { cadet: tr('cadet'), brasDroit: tr('bras droit'), chef: tr('chef') };
/** Rôle accordé au genre du personnage (« Tessa, cadette », « Mère Aubépine, cheffe ») ; « bras droit » est invariable. */
export const roleDe = (f: { role: Role; gender: 'f' | 'm' }): string => (f.gender === 'f' ? { cadet: tr('cadette'), brasDroit: tr('bras droit'), chef: tr('cheffe') }[f.role] : ROLE_LABEL[f.role]);
/** Le chef d'une famille accordé au genre de la personne (fiche de la RC, X1) : « la cheffe », « cheffe vaincue ». */
export const cheffe = (f: Family): boolean => figureDe(f, 'chef').gender === 'f';
export const leChef = (f: Family): string => (cheffe(f) ? tr('la cheffe') : tr('le chef'));
export const chefVaincu = (f: Family): string => (cheffe(f) ? tr('cheffe vaincue') : tr('chef vaincu'));

/** Personnage structurant d'une famille (noms de travail, ARB-M10-07). */
export interface Figure {
  /** Identifiant stable dans l'aventure (clés de registre et de sauvegarde). */
  id: string;
  nom: string;
  titre: string;
  famille: Family;
  role: Role;
  /** Apparence : un rival V2 (`braise`…) un gabarit PNJ (`pnj-<gabarit>-<graine>`) ou un chef V2 (`chef-<famille>`). */
  apparence: string;
  gender: 'f' | 'm';
  /** Où il se tient dans la ville (îlot, place, regard) ; au Quai, dans le Quai en quatre rangs (ARB-M10-12). */
  ilot: IlotId;
  at: { x: number; z: number };
  facing: Facing;
  /** Place dans l'ancien Quai (en bande), le secours tant que le Quai en rangs n'est pas affiché ; absente : la même. */
  bande?: { at: { x: number; z: number }; facing: Facing };
  /** Lieu du duel (ADR 022). */
  venue: VenueId;
  techniques: TechniqueId[];
  /** Récompense de sa première défaite (registre) : variante (lieutenants) ou Signature (chef). */
  enjeu: { kind: 'variante'; defId: string } | { kind: 'signature' };
}

/** Maison d'une famille (P-N1, P-N3) et Technique enseignée avec ses Basics (A-3, proposée). */
export interface Maison {
  famille: Family;
  nom: string;
  ilot: IlotId;
  devise: string;
  credo: string;
  technique: TechniqueId;
  /** Ce que dit l'émissaire en présentant la famille. */
  offre: string;
  /** Où la maison se tient quand ce n'est pas là où ses figures reçoivent les défis (`ilot`) : l'Observatoire, en Ville haute. */
  siege?: IlotId;
}

export const MAISONS: Record<Family, Maison> = {
  Cendre: {
    famille: 'Cendre', nom: tr('la Maison du Chantier'), ilot: 'quai', devise: tr('« Le feu ne recule pas. »'), technique: 'Lecture',
    credo: tr('Pression et prise de risque : on gagne en prenant l’initiative, et même un coup perdu doit coûter à l’adversaire.'),
    offre: tr('Chez nous, on frappe le premier. Rejoins la Cendre : nos quatre cartes de base sont à toi ; la Lecture, pour sentir venir les coups, attend qui fera ses preuves.'),
  },
  Ronce: {
    famille: 'Ronce', nom: tr('le Fanal'), ilot: 'quai', devise: tr('« Ce qui tient, dure. »'), technique: 'Rupture',
    credo: tr('Garde, contrôle et préservation : on gagne en tenant, en usant l’élan adverse, en ne perdant rien.'),
    offre: tr('Tu as tenu face à Kaï. La Ronce garde le feu du port : rejoins-nous : nos quatre cartes de base sont à toi, et la Rupture attend qui fera ses preuves.'),
  },
  Voile: {
    famille: 'Voile', nom: tr('la maison de la Fontaine'), ilot: 'ruelles', devise: tr('« Celui qui voit choisit. »'), technique: 'Dissipation',
    credo: tr('Information, camouflage et perturbation : on gagne avant le Clash, en sachant et en cachant.'),
    offre: tr('J’ai vu tes yeux pendant le duel : tu lisais. Le Voile t’offre ses quatre cartes de base ; la Dissipation, pour défaire les ruses, attend qui fera ses preuves.'),
  },
  Astre: {
    // fiche M11, D2 : un seul Observatoire, dans la Ville haute ; ses figures reçoivent les défis au Parvis
    famille: 'Astre', nom: tr('l’Observatoire de la Ville haute'), ilot: 'parvis', siege: 'haute', devise: tr('« Tout revient, tout s’assemble. »'), technique: 'Ancrage',
    credo: tr('Adaptation, recirculation, synergies : on gagne en combinant les voies et en faisant revenir ses meilleures cartes.'),
    offre: tr('Les étoiles ont remarqué ton jeu. L’Astre unit ce que les autres séparent : nos quatre cartes de base sont à toi, et l’Ancrage attend qui fera ses preuves.'),
  },
};

/** Techniques de la rue (prologue, avenant M10-A, AV-05). */
export const TECHNIQUES_RUE: TechniqueId[] = ['Sondage', 'Recentrage'];

const v = (fam: Family, rank: OrdinaryRank, effect: string) => ({ kind: 'variante' as const, defId: `${fam}-${rank}-${effect}` });

/**
 * Les douze figures structurantes (deux lieutenants et un chef par famille, ARB-M10-06 et 07). Cadets : gabarits PNJ
 * (ADR 023) aux graines choisies ici ; bras droits : les rivaux V2 (ADR 021) ; chefs : leurs identités V2 (M10-C,
 * `src/scene/v2/chefs.ts`, ADR 034).
 */
export const FIGURES: readonly Figure[] = [
  // Cendre — la Maison du Chantier (le Quai, ouest, façade `chantier`)
  { id: 'cadet-Cendre', nom: 'Tessa', titre: tr('cadette de la Cendre'), famille: 'Cendre', role: 'cadet', apparence: 'pnj-marchande-21', gender: 'f', ilot: 'quai', at: { x: -15.2, z: -1.4 }, facing: 'face', venue: 'rue', techniques: ['Sondage', 'Lecture'], enjeu: v('Cendre', 3, 'ferveur') },
  { id: 'brasDroit-Cendre', nom: 'Kaï', titre: tr('la Braise du quai, bras droit de la Cendre'), famille: 'Cendre', role: 'brasDroit', apparence: 'braise', gender: 'm', ilot: 'quai', at: { x: -9.5, z: -13.2 }, facing: 'face', bande: { at: { x: -17.6, z: -0.6 }, facing: 'droite' }, venue: 'rue', techniques: ['Sondage', 'Lecture'], enjeu: v('Cendre', 4, 'contrecoup') },
  { id: 'chef-Cendre', nom: 'Bran', titre: tr('le Premier Feu, chef de la Cendre'), famille: 'Cendre', role: 'chef', apparence: 'chef-cendre', gender: 'm', ilot: 'quai', at: { x: -4.0, z: -40.2 }, facing: 'face', bande: { at: { x: -13.4, z: -2.3 }, facing: 'face' }, venue: 'rue', techniques: ['Lecture', 'Sondage'], enjeu: { kind: 'signature' } },
  // Ronce — le Fanal (le Quai, façade `fanal`)
  { id: 'cadet-Ronce', nom: 'Gaspard', titre: tr('cadet de la Ronce, tavernier du Fanal'), famille: 'Ronce', role: 'cadet', apparence: 'pnj-commis-17', gender: 'm', ilot: 'quai', at: { x: 8.8, z: -1.5 }, facing: 'face', venue: 'bar', techniques: ['Ancrage', 'Rupture'], enjeu: v('Ronce', 3, 'entrave') },
  { id: 'brasDroit-Ronce', nom: 'Maëlle', titre: tr('gardienne des Ronces, bras droit de la Ronce'), famille: 'Ronce', role: 'brasDroit', apparence: 'ronce', gender: 'f', ilot: 'quai', at: { x: 5.6, z: -1.5 }, facing: 'face', venue: 'bar', techniques: ['Ancrage', 'Rupture'], enjeu: v('Ronce', 4, 'tenacite') },
  { id: 'chef-Ronce', nom: 'Mère Aubépine', titre: tr('la Gardienne du Fanal, cheffe de la Ronce'), famille: 'Ronce', role: 'chef', apparence: 'chef-ronce', gender: 'f', ilot: 'quai', at: { x: 10.5, z: -27.6 }, facing: 'face', bande: { at: { x: 10.4, z: -2.3 }, facing: 'face' }, venue: 'bar', techniques: ['Ancrage', 'Rupture'], enjeu: { kind: 'signature' } },
  // Voile — la maison de la Fontaine (les Ruelles)
  { id: 'cadet-Voile', nom: 'Lior', titre: tr('cadet du Voile, colporteur des Ruelles'), famille: 'Voile', role: 'cadet', apparence: 'pnj-commis-23', gender: 'm', ilot: 'ruelles', at: { x: -1.4, z: 1.0 }, facing: 'gauche', venue: 'salle', techniques: ['Lecture', 'Dissipation'], enjeu: v('Voile', 3, 'dissimulation') },
  { id: 'brasDroit-Voile', nom: 'Sélène', titre: tr('liseuse du Voile, bras droit du Voile'), famille: 'Voile', role: 'brasDroit', apparence: 'voile', gender: 'f', ilot: 'ruelles', at: { x: 9.6, z: -0.6 }, facing: 'gauche', venue: 'salle', techniques: ['Lecture', 'Dissipation'], enjeu: v('Voile', 4, 'silence') },
  { id: 'chef-Voile', nom: 'Ilse', titre: tr('la Dame aux Voiles, cheffe du Voile'), famille: 'Voile', role: 'chef', apparence: 'chef-voile', gender: 'f', ilot: 'ruelles', at: { x: 5.2, z: -1.6 }, facing: 'face', venue: 'salle', techniques: ['Lecture', 'Dissipation'], enjeu: { kind: 'signature' } },
  // Astre — l'Observatoire de la Ville haute (ses figures reçoivent au Parvis)
  { id: 'cadet-Astre', nom: 'Mira', titre: tr('cadette de l’Astre, joueuse du Parvis'), famille: 'Astre', role: 'cadet', apparence: 'pnj-joueuse-29', gender: 'f', ilot: 'parvis', at: { x: -6.2, z: 0.7 }, facing: 'droite', venue: 'arene', techniques: ['Recentrage', 'Ancrage'], enjeu: v('Astre', 3, 'relance') },
  { id: 'brasDroit-Astre', nom: 'Orin', titre: tr('l’arpenteur des Astres, bras droit de l’Astre'), famille: 'Astre', role: 'brasDroit', apparence: 'astre', gender: 'm', ilot: 'parvis', at: { x: 2.9, z: -3.5 }, facing: 'face', venue: 'arene', techniques: ['Recentrage', 'Ancrage'], enjeu: v('Astre', 4, 'convergence') },
  { id: 'chef-Astre', nom: 'Halvard', titre: tr('le Cartographe, chef de l’Astre'), famille: 'Astre', role: 'chef', apparence: 'chef-astre', gender: 'm', ilot: 'parvis', at: { x: 6.4, z: -2.2 }, facing: 'gauche', venue: 'arene', techniques: ['Recentrage', 'Ancrage'], enjeu: { kind: 'signature' } },
];

export function figure(id: string): Figure {
  const f = FIGURES.find((x) => x.id === id);
  if (!f) throw new Error(`Figure inconnue : ${id}`);
  return f;
}
export const figureDe = (famille: Family, role: Role): Figure => figure(`${role}-${famille}`);
/** L'émissaire du prologue est le cadet (P-N2). */
export const emissaire = (famille: Family): Figure => figureDe(famille, 'cadet');

/** Kaï au prologue : le gris du Quai (rival récurrent, P-N7), à l'est du Quai, près des braseros. */
export const KAI_PROLOGUE = { id: 'kai-prologue', apparence: 'braise', nom: 'Kaï', titre: tr('le gris du Quai'), ilot: 'quai' as IlotId, at: { x: 13.6, z: 0.9 }, facing: 'gauche' as Facing, venue: 'rue' as VenueId };

/** Réplique d'accueil de chaque figure avant son défi (tirée du credo de sa famille ; relue au test complet, C2). */
export const REPLIQUES: Record<string, string> = {
  'cadet-Cendre': tr('« Sur le Quai, tu as porté le premier coup. Ici, on verra si tu portes aussi le dernier. »'),
  'brasDroit-Cendre': tr('« Les cartes grises du tournoi… Tu te souviens ? Moi aussi. Cette fois, je porte la braise. »'),
  'chef-Cendre': tr('« Le feu ne recule pas. Si tu veux le Brasier, prends-le. »'),
  'cadet-Ronce': tr('« Au Fanal, on ne gagne pas en criant : on gagne en tenant. Tiens bon, si tu peux. »'),
  'brasDroit-Ronce': tr('« Je garde la porte de Mère Aubépine. Elle ne s’ouvre que pour qui ne cède pas. »'),
  'chef-Ronce': tr('« Ce qui tient, dure. Montre-moi que tu dures, et la Couronne est à toi. »'),
  'cadet-Voile': tr('« J’ai déjà vu ta main, tu sais. Enfin… peut-être. Joue, on verra. »'),
  'brasDroit-Voile': tr('« Je lis les duellistes avant leurs cartes. Ton jeu, je l’ai lu au Quai. »'),
  'chef-Voile': tr('« Celui qui voit choisit. Voyons si tu vois assez pour mériter le Miroir. »'),
  'cadet-Astre': tr('« Tout revient, tout s’assemble. Même tes défaites, si tu sais les ramener. »'),
  'brasDroit-Astre': tr('« Les étoiles tournent ; les duellistes passent. Toi, tu restes. Intéressant. »'),
  'chef-Astre': tr('« J’ai tracé la carte de chaque voie. Il me manque la tienne. »'),
};

/** La Tenante du titre (finale du Championnat, PROGRESSION §4) : maîtresse du mélange des voies ; apparence provisoire. */
export const TENANTE = { apparence: 'pnj-joueuse-51', nom: 'Ysolde', titre: tr('la Tenante du titre'), famille: 'Astre' as const };

export const familles = (): Family[] => [...FAMILIES];

/** Articles : la Cendre, le Voile, la Ronce, l'Astre (« de la Cendre », « du Voile », « de l'Astre »). */
const ART: Record<Family, { le: string; de: string; a: string }> = {
  Cendre: { le: tr('la Cendre'), de: tr('de la Cendre'), a: tr('à la Cendre') },
  Voile: { le: tr('le Voile'), de: tr('du Voile'), a: tr('au Voile') },
  Ronce: { le: tr('la Ronce'), de: tr('de la Ronce'), a: tr('à la Ronce') },
  Astre: { le: tr('l’Astre'), de: tr('de l’Astre'), a: tr('à l’Astre') },
};
export const leF = (f: Family): string => ART[f].le;
export const deF = (f: Family): string => ART[f].de;
export const aF = (f: Family): string => ART[f].a;
