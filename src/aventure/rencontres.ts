/**
 * M10-A — duels de l'aventure : configuration moteur et personnalité de chaque adversaire. Le joueur joue **son deck
 * d'aventure tel quel** (règle R-AV, deck explicite : `siegeAventure`), avec **ses PV qui montent à chaque combat**
 * (`pvJoueur`) ; chaque adversaire est tiré de son **palier** selon son rôle et le niveau du joueur (`paliers.ts`, avenant
 * M10-A, AV-08 : pas de format miroir ni de PV égaux). Aucune règle de duel n'est touchée : la configuration est un
 * `GameConfig` ordinaire du moteur.
 */
import { CATALOG, cardTitle, FAMILIES, type Family } from '../game/catalog/cards';
import type { GameConfig } from '../game/model/types';
import { personalityById, type RivalPersonality } from '../presentation/personalities';
import type { VenueId } from '../presentation/venues';
import { nouvelleAventure, type AventureEtat, type Issue } from './aventure';
import { siegeAventure } from './deck';
import { rencontreDef } from './directeur';
import { deF, figure, FIGURES, KAI_PROLOGUE, TECHNIQUES_RUE, TENANTE } from './modele';
import { ELITE_JOUTE, famillesDominantes, MEMBRES_EPREUVE, signatureTenante, varianteDe } from './competitions';
import { evenementDef, type KId } from './rival';
import { NOM_TEMPERAMENT, profilTemperament, temperamentDe } from './temperaments';
import { adversaire, adversaireGardien, adversaireMiroir, PALIER_NOM, pvJoueur, type Adversaire, type RoleAdverse } from './paliers';
import { collectionDe, prochaineVariante } from './registre';
import { pointCollecte } from './collecteDonnees';
import { tr } from '../i18n';

export interface DuelPrevu {
  rencontre: string;
  titre: string;
  personnalite: RivalPersonality;
  venue: VenueId;
  config: GameConfig;
  /** Récompense de progression annoncée avant le duel (vide si revanche ou duel facultatif). */
  enjeu: string | null;
  /** Le deck de l'adversaire et son palier, en clair (préparation). */
  note: string;
}

/** Personnalité d'affichage : l'apparence (rival V2 ou PNJ) avec le nom, le titre, la famille et le profil d'IA du rôle. */
export function personnalite(apparence: string, o: { nom: string; titre: string; famille?: Family; techniques?: RivalPersonality['techniques']; gender?: 'f' | 'm'; profil?: RivalPersonality['aiProfile'] | null }): RivalPersonality {
  const base = personalityById(apparence);
  if (!base) throw new Error(`Apparence inconnue : ${apparence}`);
  return { ...base, name: o.nom, title: o.titre, family: o.famille ?? base.family, techniques: o.techniques ?? base.techniques, gender: o.gender ?? base.gender, aiProfile: o.profil ?? base.aiProfile };
}

/**
 * Niveau du joueur (AV-08 ; annexe de calibrage, amendement 1, décision du responsable du 2026-10-20, fiche du lot M10-D,
 * D1) : les familles **rejointes ou engagées** (états `affilié`, `défiée`, `chef`). Une affiliation quittée garde ses
 * Basics mais ne compte qu'à l'engagement de son défi : changer de voie ne durcit pas la maison.
 */
export const niveauDe = (e: AventureEtat): number => FAMILIES.filter((f) => e.familles[f] === 'affilie' || e.familles[f] === 'defiee' || e.familles[f] === 'chef').length;

/**
 * M16 (fiche T5) : à armes égales tant que le joueur n'a qu'une Technique : l'adversaire n'en équipe pas plus que le
 * joueur n'en a apprises (au moins une, deux au plus). Les aventures d'avant (deux Techniques dès le départ) ne changent pas.
 */
export const techniquesAdverses = (e: AventureEtat): number => Math.max(1, Math.min(2, collectionDe(e.registre).techniques.length));

/** Configuration d'un duel : le joueur (deck d'aventure, PV de ses combats) contre l'adversaire de son palier. */
function config(e: AventureEtat, seed: number, adv: Adversaire, nom: string): GameConfig {
  const deck = { ...adv.deck, techniques: adv.deck.techniques.slice(0, techniquesAdverses(e)) };
  return { seed, players: { p1: siegeAventure(e.deck, tr('Vous'), pvJoueur(e.combats)), p2: siegeAventure(deck, nom, adv.pv) } };
}

/**
 * M16 (fiche C3), M19 (ADR 053) : le duel contre le gardien d'une carte de la ville. `carte` (`recompensePoint`) est dans
 * son deck : la victoire la donne, sans PV ni autre récompense.
 */
export function duelGardien(pointId: string, e: AventureEtat, seed: number, carte: string): DuelPrevu {
  const p = pointCollecte(pointId);
  if (!p) throw new Error(`Point sans gardien : ${pointId}`);
  const g = p.gardien;
  const adv = adversaireGardien(carte, p.chapitre, niveauDe(e));
  const nom = g.nom.charAt(0).toUpperCase() + g.nom.slice(1);
  const pers = personnalite(g.apparence, { nom, titre: tr('garde une carte'), famille: CATALOG[carte]!.family as Family, profil: adv.profil });
  return {
    rencontre: `gardien:${p.id}`, titre: tr('Une carte en jeu — {nom}', { nom }), personnalite: pers, venue: 'rue', enjeu: carte,
    config: config(e, seed, adv, nom), note: tr('{note} En jeu : {carte}, qui est dans ce deck.', { note: note(nom, adv), carte: cardTitle(CATALOG[carte]!) }),
  };
}
const note = (nom: string, adv: Adversaire): string => tr('{nom} (palier : {palier}) joue {deck}.', { nom, palier: PALIER_NOM[adv.palier], deck: adv.texte });

/** Duel public du prologue : le deck du joueur (les seize cartes grises) contre les seize cartes grises de Kaï. */
export function duelPrologue(seed: number, e: AventureEtat = nouvelleAventure('')): DuelPrevu {
  const adv = adversaire('prologue', null, 0, [...TECHNIQUES_RUE]);
  const p = personnalite(KAI_PROLOGUE.apparence, { nom: KAI_PROLOGUE.nom, titre: KAI_PROLOGUE.titre, techniques: [...TECHNIQUES_RUE], profil: adv.profil });
  return {
    rencontre: 'prologue', titre: tr('Duel public — Kaï, le gris du Quai'), personnalite: p, venue: KAI_PROLOGUE.venue, enjeu: null,
    config: config(e, seed, adv, p.name),
    note: tr('Kaï joue, comme vous, les seize cartes grises de la populace : sans famille, sans effet, sans Signature.'),
  };
}

/** Duel contre une figure structurante (cadet, bras droit, chef) : son enjeu est dans son deck (variante, Signature). */
export function duelFigure(id: string, e: AventureEtat, seed: number, revanche: boolean): DuelPrevu {
  const fig = figure(id);
  const adv = adversaire(fig.role as RoleAdverse, fig.famille, niveauDe(e), [...fig.techniques]);
  const p = personnalite(fig.apparence, { nom: fig.nom, titre: fig.titre, famille: fig.famille, techniques: fig.techniques, gender: fig.gender, profil: adv.profil });
  const enjeu = revanche ? null : fig.enjeu.kind === 'variante' ? fig.enjeu.defId : `sig-${fig.famille}`;
  return {
    rencontre: fig.id, titre: revanche ? tr('Revanche — {nom}, {titre}', { nom: fig.nom, titre: fig.titre }) : tr('Défi — {nom}, {titre}', { nom: fig.nom, titre: fig.titre }), personnalite: p, venue: fig.venue, enjeu,
    config: config(e, seed, adv, fig.nom), note: note(fig.nom, adv),
  };
}

/**
 * Duel facultatif (rue, rival) : sans récompense ; la rue est de la populace tant que le joueur n'a qu'une famille.
 * M11-B : un PNJ récurrent joue le profil de son tempérament du chapitre (`temperaments.ts` ; chapitre I : `novice`,
 * l'annexe) ; `historique` : les duels joués (deux défaites contre le joueur le font monter d'un cran).
 */
export function duelFacultatif(id: string, e: AventureEtat, seed: number, historique: readonly { rencontre: string; issue: Issue }[] = []): DuelPrevu {
  const r = rencontreDef(id);
  if (!r) throw new Error(`Rencontre inconnue : ${id}`);
  const base = personalityById(r.apparence)!;
  const kai = id === 'rival-kai';
  const adv0 = kai ? adversaire('rival', 'Cendre', niveauDe(e), ['Sondage', 'Lecture']) : adversaire('rue', base.family, niveauDe(e));
  const adv = { ...adv0, profil: profilTemperament(id, e, historique) ?? adv0.profil };
  const p = kai ? personnalite('braise', { nom: 'Kaï', titre: tr('la Braise du quai'), profil: adv.profil }) : personnalite(r.apparence, { nom: base.name, titre: base.title, profil: adv.profil });
  return {
    rencontre: id, titre: kai ? tr('Kaï vous défie') : tr('Duel de rue — {name}', { name: base.name }), personnalite: p, venue: 'rue', enjeu: null,
    // M11-B : le tempérament du chapitre se dit dans la préparation (il règle le jeu de l'adversaire)
    config: config(e, seed, adv, p.name), note: [note(p.name, adv), ...(temperamentDe(id, e, historique) ? [tr('Tempérament : {nom}.', { nom: NOM_TEMPERAMENT[temperamentDe(id, e, historique)!] })] : [])].join(' '),
  };
}

/** M11-A : le duel d'un événement fixe du rival (contrat 2) : rôle `rival` du palier, profil de l'annexe ; sans récompense. */
export function duelRival(id: KId, e: AventureEtat, seed: number): DuelPrevu {
  const k = evenementDef(id);
  const adv = adversaire('rival', 'Cendre', niveauDe(e), ['Sondage', 'Lecture']);
  const p = personnalite('braise', { nom: 'Kaï', titre: tr('la Braise du quai'), profil: adv.profil });
  return {
    rencontre: `rival:${id}`, titre: tr('Kaï surgit — {titre}', { titre: k.titre }), personnalite: p, venue: id === 'K5' ? 'arene' : 'rue', enjeu: null,
    config: config(e, seed, adv, p.name), note: note(p.name, adv),
  };
}

/** Duel d'Épreuve du quartier (série de trois, PV pleins à chaque duel). */
export function duelEpreuve(f: Family, etape: number, e: AventureEtat, seed: number, rejouee: boolean): DuelPrevu {
  const id = MEMBRES_EPREUVE[f][Math.min(2, etape)]!;
  const adv = adversaire('epreuve', f, niveauDe(e));
  const p = personnalite(id, { nom: personalityById(id)!.name, titre: tr('membre {deF}', { deF: deF(f) }), famille: f, profil: adv.profil });
  return {
    rencontre: `epreuve:${f}`, titre: tr('Épreuve du quartier {deF} — duel {n} sur 3 — {name}', { deF: deF(f), n: etape + 1, name: p.name }), personnalite: p, venue: VENUE_DE[f], enjeu: etape < 2 ? null : rejouee ? prochaineVariante(e.registre, `${f}-1`) : varianteDe(f, 1),
    config: config(e, seed, adv, p.name), note: note(p.name, adv),
  };
}

/** Duel de la Joute de la maison (contrainte de construction vérifiée avant le duel). */
export function duelJoute(f: Family, e: AventureEtat, seed: number, rejouee: boolean): DuelPrevu {
  const id = ELITE_JOUTE[f];
  const adv = adversaire('joute', f, niveauDe(e));
  const p = personnalite(id, { nom: personalityById(id)!.name, titre: personalityById(id)!.gender === 'f' ? tr('championne de la Joute {deF}', { deF: deF(f) }) : tr('champion de la Joute {deF}', { deF: deF(f) }), famille: f, profil: adv.profil });
  return {
    rencontre: `joute:${f}`, titre: tr('Joute de la maison {deF} — {name}', { deF: deF(f), name: p.name }), personnalite: p, venue: VENUE_DE[f], enjeu: rejouee ? prochaineVariante(e.registre, `${f}-2`) : varianteDe(f, 2),
    config: config(e, seed, adv, p.name), note: note(p.name, adv),
  };
}

/**
 * Duels du Championnat : champions (seize variantes et Signature) ; la Signature du joueur suit les contraintes.
 * M10-E : le Miroir est construit sur les deux familles dominantes du joueur (ses cinq derniers duels, `historique`) ;
 * contre Kaï, ou, si le joueur est de la Cendre (la maison de Kaï), contre le bras droit de sa première famille
 * dominante d'une autre maison ; la Tenante équipe à chaque manche la Signature de son plan public (`PLAN_TENANTE`).
 */
export function duelChampionnat(m: 'poule' | 'miroir' | 'finale', e: AventureEtat, seed: number, chef?: Family, historique: readonly { familles?: Partial<Record<Family, number>> }[] = []): DuelPrevu {
  let p: RivalPersonality;
  let titre: string;
  let adv: Adversaire;
  if (m === 'poule') {
    const fig = figure(`chef-${chef!}`);
    adv = adversaire('championnat', fig.famille, niveauDe(e), [...fig.techniques]);
    p = personnalite(fig.apparence, { nom: fig.nom, titre: fig.titre, famille: fig.famille, techniques: fig.techniques, gender: fig.gender, profil: adv.profil });
    titre = tr('Championnat — les Quatre Bannières — {nom}', { nom: fig.nom });
  } else if (m === 'miroir') {
    const dom = famillesDominantes(historique, e.affiliation);
    if (e.affiliation !== 'Cendre') {
      adv = adversaireMiroir([...dom, 'Cendre'], 'Cendre', niveauDe(e), ['Sondage', 'Lecture']);
      p = personnalite('braise', { nom: 'Kaï', titre: tr('la Braise du quai, finaliste'), profil: adv.profil });
      titre = tr('Championnat — le Miroir — Kaï');
    } else {
      const fig = figure(`brasDroit-${dom.find((f) => f !== 'Cendre') ?? 'Ronce'}`);
      adv = adversaireMiroir([...dom, fig.famille], fig.famille, niveauDe(e), [...fig.techniques]);
      p = personnalite(fig.apparence, { nom: fig.nom, titre: tr('{titre}, finaliste', { titre: fig.titre }), famille: fig.famille, techniques: fig.techniques, gender: fig.gender, profil: adv.profil });
      titre = tr('Championnat — le Miroir — {nom}', { nom: fig.nom });
    }
  } else {
    adv = adversaire('finale', signatureTenante(e.competitions), niveauDe(e), ['Lecture', 'Ancrage']);
    p = personnalite(TENANTE.apparence, { nom: TENANTE.nom, titre: TENANTE.titre, famille: TENANTE.famille, techniques: ['Lecture', 'Ancrage'], profil: adv.profil });
    titre = tr('Championnat — la Finale — {nom}, {titre}', { nom: TENANTE.nom, titre: TENANTE.titre });
  }
  return {
    rencontre: m === 'poule' ? `champ:poule:${chef}` : `champ:${m}`, titre, personnalite: p, venue: 'arene', enjeu: null,
    config: config(e, seed, adv, p.name), note: tr('{note} Votre Signature suit les contraintes de la manche.', { note: note(p.name, adv) }),
  };
}

const VENUE_DE: Record<Family, VenueId> = { Cendre: 'rue', Ronce: 'bar', Voile: 'salle', Astre: 'arene' };

/** Tous les adversaires possibles (préparation des personnages aux temps morts, contrôles). */
export const APPARENCES = [...new Set([KAI_PROLOGUE.apparence, ...FIGURES.map((f) => f.apparence), 'pnj-docker-1', 'pnj-joueuse-5', 'pnj-commis-5', 'pnj-joueuse-31', 'pnj-commis-40', TENANTE.apparence, ...Object.values(MEMBRES_EPREUVE).flat(), ...Object.values(ELITE_JOUTE)])];
