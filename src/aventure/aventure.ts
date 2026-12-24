/**
 * M10-B — machine d'états PURE de l'aventure : scènes du prologue, états des quatre familles (ADR 029 §4), affiliation
 * par choix libre et confirmée (option B), registre des gains (ADR 031), défis structurants. Aucune dépendance au DOM, au
 * rendu, au stockage ni au moteur de duel : l'appelant lui transmet des FAITS (scène jouée, duel terminé et ses faits
 * publics, choix du joueur). Propositions : `docs/m10/` ; rien n'est ratifié hors ADR 029 à 031.
 */
import { CATALOG, FAMILIES, type Family } from '../game/catalog/cards';
import { deF, figure, figureDe, FIGURES, isNeutre, leF, MAISONS, ORDRE_ETAT, roleDe, chefVaincu, leChef, TECHNIQUES_RUE, type EtatFamille, type Figure, type SceneId } from './modele';
import { accorder, aGain, collectionDe, gainBasics, gainNeutres, gainSignature, gainTechnique, gainVariante, prochaineVariante, varianteChoisie, variantesIdentite, type Gain } from './registre';
import { deckDepart, equiperTechnique, equiperVersion, integrerBasics, standardLegal, type DeckAv } from './deck';
import type { EtatRival, KId } from './rival';
import { finEpreuve, finFinale, finJoute, finMiroir, finPoule, manche, nouvellesCompetitions, ouvertChampionnat, statutEpreuve, statutFinale, statutJoute, statutPoule, type EtatCompetitions } from './competitions';
import type { TechniqueId } from '../game/catalog/techniques';
import { pointCollecte } from './collecteDonnees';
import { gardienPresent, pointActif, varianteValable, variantesATrouver } from './collecte';
import { tr } from '../i18n';

/** Faits PUBLICS d'un duel (journal public du joueur) : aucun secret (ADR 011, ADR 029 §5). */
export interface FaitsPublics {
  assautsGagnes: number;
  gardesGagnees: number;
  interferencesReussies: number;
  /** Familles des Primaires révélées par le joueur (publiques ; M10-E, le Miroir). */
  familles?: Partial<Record<Family, number>>;
}

export type Issue = 'victoire' | 'defaite' | 'abandon';

export interface AventureEtat {
  /** Scènes jouées, dans l'ordre. */
  scenes: SceneId[];
  familles: Record<Family, EtatFamille>;
  /** Famille d'accueil courante (seule `affilie`), null avant la confirmation. */
  affiliation: Family | null;
  /** Famille dont l'émissaire s'est avancé le premier (P5), selon un fait public du duel. */
  premier: Family | null;
  /** Issue du duel public du prologue (répliques seulement : ne bloque rien). */
  prologue: Issue | null;
  /** Figures structurantes dont un duel a été lancé (le changement d'affiliation se ferme au premier lieutenant). */
  engages: string[];
  /** Figures vaincues au moins une fois. */
  vaincues: string[];
  registre: Gain[];
  deck: DeckAv;
  /** Lieux visités et personnes rencontrées : notés à part des états (ADR 029 §4). */
  visites: string[];
  rencontres: string[];
  /** Changements d'affiliation (P-N6), pour mémoire. */
  changements: Array<{ de: Family; vers: Family; at: string }>;
  /** Compétitions facultatives et Championnat (M10-D/E en avance, `competitions.ts`). */
  competitions: EtatCompetitions;
  /**
   * Combats menés à leur terme (victoire ou défaite ; un abandon ne compte pas) : les PV du joueur en dépendent
   * (avenant M10-A, AV-08 : ils montent à chaque combat, sans plafond ; `paliers.ts`, `pvJoueur`).
   */
  combats: number;
  /** M10-E : chapitres de la trame où le défi de Kaï (l'ombre) a été mené à son terme (quête « L'ombre de Kaï »). */
  ombres?: string[];
  /** M11-A : événements fixes du rival accomplis (K1 à K6) et leur issue (`rival.ts`, contrat 2). */
  rival?: EtatRival;
  /**
   * M16 (fiche T1 à T6) : calendrier des Techniques gagnées : une seule au départ, l'autre Technique de la rue à la
   * première victoire sur un cadet, celle d'une famille à la victoire sur son chef. Absent : le calendrier d'avant (les
   * aventures déjà commencées gardent tout, T6).
   */
  calendrier?: 'm16';
  /** M16 : points de collecte de la ville (`collecte.ts`) : trouvés, gardiens vaincus, pistes entendues. */
  collecte?: EtatCollecte;
}

/** M16 : état des points de collecte (facultatif, sans migration). */
/** `annonces` (M19) : la carte montrée pour un point, qui ne change plus tant qu'elle manque. */
export interface EtatCollecte { trouves: string[]; gardiens: string[]; pistes: string[]; annonces?: Record<string, string> }
export const collecteDe = (e: AventureEtat): EtatCollecte => e.collecte ?? { trouves: [], gardiens: [], pistes: [] };

export type Evenement =
  | { type: 'scene'; id: SceneId }
  | { type: 'duelPrologue'; issue: Issue; faits: FaitsPublics }
  | { type: 'confirmer'; famille: Family }
  | { type: 'changer'; famille: Family }
  | { type: 'engager'; famille: Family }
  | { type: 'lancerDefi'; figure: string }
  /** `variante` (avenant 09) : la variante choisie à la première victoire qui en donne une (A, B ou C de l'identité). */
  | { type: 'duelStructurant'; figure: string; issue: Issue; duel: string; variante?: string }
  | { type: 'epreuve'; famille: Family; issue: Issue; duel: string; variante?: string }
  | { type: 'joute'; famille: Family; issue: Issue; duel: string; variante?: string }
  | { type: 'championnat'; manche: 'poule' | 'miroir' | 'finale'; chef?: Family; signature: Family; issue: Issue }
  | { type: 'visite'; lieu: string }
  | { type: 'rencontre'; personne: string }
  /** Un duel de l'aventure s'achève (tout duel : structurant, compétition, rue, rival, Championnat). */
  /** Fiche de clôture (B3) : `compte` : la victoire apporte-t-elle quelque chose (décidé par la fin du duel) ? Absent :
   *  toute victoire compte (outils, départs d'essai). */
  | { type: 'combat'; issue: Issue; compte?: boolean }
  /** M10-E : le défi de Kaï (l'ombre) mené à son terme, dans le chapitre en cours. */
  | { type: 'ombre'; issue: Issue }
  /** M11-A : un événement fixe du rival mené à son terme (duel gagné ou perdu, ou scène) ; un abandon le laisse dû. */
  | { type: 'rival'; id: KId; issue: Issue | 'scene' }
  /** M16 : un point de collecte ramassé ; `variante` : la carte tirée (`recompensePoint`), absente s'il n'y a plus rien à trouver. */
  | { type: 'collecte'; point: string; variante?: string }
  /** M19 : la carte qu'un point gardé met en jeu, notée quand on la montre. */
  | { type: 'annonce'; point: string; variante: string }
  /** M16 : le duel contre le gardien d'un point de collecte, mené à son terme. */
  | { type: 'gardien'; point: string; issue: Issue }
  /** M16 : une rumeur a donné la piste d'un point de collecte. */
  | { type: 'piste'; point: string };

export interface Resultat {
  etat: AventureEtat;
  /** Gains nouvellement accordés (écran de récompense). */
  gains: Gain[];
  /** Refus motivé (l'état est inchangé). */
  refus?: string;
}

/**
 * Nouvelle aventure. `technique` (M16, fiche T1) : la seule Technique du départ, Sondage ou Recentrage, au choix du joueur ;
 * elle installe le calendrier M16. Sans elle, le calendrier d'avant (les deux Techniques de la rue au départ).
 */
export function nouvelleAventure(at: string, technique?: TechniqueId): AventureEtat {
  const familles = Object.fromEntries(FAMILIES.map((f) => [f, 'inconnue'])) as Record<Family, EtatFamille>;
  const m16 = !!technique && TECHNIQUES_RUE.includes(technique);
  const deck = m16 ? { ...deckDepart(), techniques: [technique!] } : deckDepart();
  const base: AventureEtat = { scenes: ['P0'], familles, affiliation: null, premier: null, prologue: null, engages: [], vaincues: [], registre: [], deck, visites: [], rencontres: [], changements: [], competitions: nouvellesCompetitions(), combats: 0, ...(m16 ? { calendrier: 'm16' as const } : {}) };
  let reg = accorder(base.registre, gainNeutres(at)).registre;
  for (const t of m16 ? [technique!] : TECHNIQUES_RUE) reg = accorder(reg, gainTechnique(t, 'P0', at)).registre;
  return { ...base, registre: reg };
}

/** M16 : la Technique d'une famille se gagne-t-elle avec ses cartes de base (calendrier d'avant) ou face à son chef ? */
export const techniqueAuChef = (e: AventureEtat): boolean => e.calendrier === 'm16';

/**
 * M16 : les Techniques qu'une première victoire contre cette figure ferait apprendre (préparation, dialogue, écrans) :
 * l'autre Technique de la rue contre un premier cadet, celle de la famille contre son chef ; vide au calendrier d'avant.
 */
export function techniquesEnJeu(e: AventureEtat, rencontre: string): TechniqueId[] {
  if (!techniqueAuChef(e)) return [];
  const fig = FIGURES.find((x) => x.id === rencontre);
  if (!fig || e.vaincues.includes(fig.id)) return [];
  const t = fig.role === 'cadet' ? TECHNIQUES_RUE : fig.role === 'chef' ? [MAISONS[fig.famille].technique] : [];
  return t.filter((x) => !aGain(e.registre, `technique:${x}`));
}

const capitale = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const monter = (a: EtatFamille, b: EtatFamille): EtatFamille => (ORDRE_ETAT[b] > ORDRE_ETAT[a] ? b : a);
const joue = (e: AventureEtat, s: SceneId) => e.scenes.includes(s);

/** Premier émissaire selon les faits publics du duel (P5) : Assauts → Cendre, Gardes → Ronce, Interférences → Voile,
 *  sinon Astre. Un fait égal à l'autre n'en décide pas : le jeu équilibré revient à l'Astre. */
export function premierEmissaire(f: FaitsPublics): Family {
  if (f.interferencesReussies >= 2) return 'Voile';
  if (f.assautsGagnes > f.gardesGagnees) return 'Cendre';
  if (f.gardesGagnees > f.assautsGagnes) return 'Ronce';
  return 'Astre';
}

/** Une famille peut-elle être rejointe maintenant (écran de confirmation) ? Raison affichable sinon. */
export function peutConfirmer(e: AventureEtat, f: Family): { ok: true } | { ok: false; raison: string } {
  if (e.familles[f] === 'inconnue' || e.familles[f] === 'remarque') return { ok: false, raison: tr('{capitale} ne vous a pas encore adressé d’invitation.', { capitale: capitale(leF(f)) }) };
  if (e.affiliation === f) return { ok: false, raison: tr('Vous êtes déjà {deF}.', { deF: deF(f) }) };
  if (e.affiliation !== null) return { ok: false, raison: tr('Vous êtes {deF} : changez d’abord d’affiliation auprès de votre émissaire.', { deF: deF(e.affiliation) }) };
  if (e.familles[f] !== 'invite') return { ok: false, raison: tr('L’invitation {deF} n’est plus ouverte.', { deF: deF(f) }) };
  return { ok: true };
}

/** Changement d'affiliation possible (P-N6, proposé) : affilié, et aucun lieutenant de sa famille engagé. */
export function peutChanger(e: AventureEtat): boolean {
  const f = e.affiliation;
  return f !== null && !e.engages.some((id) => figure(id).famille === f);
}

/** Figures défiables maintenant (structurantes), dans l'ordre cadet → bras droit → chef de chaque famille ouverte. */
export function defisOuverts(e: AventureEtat): Figure[] {
  return FIGURES.filter((fig) => statutDefi(e, fig).ouvert);
}

/** Statut d'un défi structurant : ouvert ou verrouillé avec sa raison (jamais caché, P-N4). */
export function statutDefi(e: AventureEtat, fig: Figure): { ouvert: boolean; raison: string; deja: boolean } {
  const deja = e.vaincues.includes(fig.id);
  const fam = fig.famille;
  if (!aGain(e.registre, `basics:${fam}`) || (e.familles[fam] !== 'affilie' && e.familles[fam] !== 'defiee' && e.familles[fam] !== 'chef')) {
    const raison = e.affiliation === null ? tr('Choisissez d’abord votre voie.')
      : !aGain(e.registre, `signature:${e.affiliation}`) ? tr('Battez d’abord {leChef} {deF} ; ensuite, engagez le défi officiel {deF2} à la Salle des Bannières.', { leChef: leChef(e.affiliation), deF: deF(e.affiliation), deF2: deF(fam) })
      : tr('Engagez d’abord le défi officiel {deF} à la Salle des Bannières.', { deF: deF(fam) });
    return { ouvert: false, deja, raison };
  }
  if (fig.role === 'brasDroit' && !e.vaincues.includes(figureDe(fam, 'cadet').id)) return { ouvert: false, deja, raison: tr('Battez d’abord {nom}, {roleDe} {deF}.', { nom: figureDe(fam, 'cadet').nom, roleDe: roleDe(figureDe(fam, 'cadet')), deF: deF(fam) }) };
  if (fig.role === 'chef' && !e.vaincues.includes(figureDe(fam, 'brasDroit').id)) return { ouvert: false, deja, raison: tr('Battez d’abord {nom}, {roleDe} {deF}.', { nom: figureDe(fam, 'brasDroit').nom, roleDe: roleDe(figureDe(fam, 'brasDroit')), deF: deF(fam) }) };
  return { ouvert: true, deja, raison: deja ? tr('Revanche (sans récompense)') : tr('Défi de progression') };
}

/** Défi officiel d'une autre famille (ADR 031 §4) : après la Signature de sa famille d'accueil (A-6, proposé). */
export function peutEngager(e: AventureEtat, f: Family): { ok: true } | { ok: false; raison: string } {
  if (e.affiliation === null) return { ok: false, raison: tr('Choisissez d’abord votre voie.') };
  if (f === e.affiliation) return { ok: false, raison: tr('{capitale} est votre famille.', { capitale: capitale(leF(f)) }) };
  if (e.familles[f] === 'defiee' || e.familles[f] === 'chef') return { ok: false, raison: tr('Le défi {deF} est déjà engagé.', { deF: deF(f) }) };
  if (!aGain(e.registre, `signature:${e.affiliation}`)) return { ok: false, raison: tr('Battez d’abord {leChef} {deF} : on n’engage les autres familles qu’après avoir fait ses preuves dans la sienne.', { leChef: leChef(e.affiliation), deF: deF(e.affiliation) }) };
  return { ok: true };
}

/**
 * Bannière d'une famille à la Salle des Bannières (M10-D) : la famille d'accueil, un défi engageable, engagé (avec le
 * prochain défi), conquis (chef vaincu) ou fermé avec sa raison. Jamais caché (P-N4).
 */
export type EtatBanniere = 'accueil' | 'engageable' | 'engagee' | 'conquise' | 'fermee';
export interface Banniere { famille: Family; etat: EtatBanniere; texte: string }

export function bannieres(e: AventureEtat): Banniere[] {
  return FAMILIES.map((f): Banniere => {
    const prochain = ROLES_ORDRE.map((r) => figureDe(f, r)).find((x) => !e.vaincues.includes(x.id));
    if (f === e.affiliation) return { famille: f, etat: 'accueil', texte: e.familles[f] === 'chef' || !prochain ? tr('Votre famille : {chef}.', { chef: chefVaincu(f) }) : tr('Votre famille : défiez {nom}.', { nom: prochain.nom }) };
    if (e.familles[f] === 'chef') return { famille: f, etat: 'conquise', texte: tr('{capitale} : sa Signature est à vous.', { capitale: capitale(chefVaincu(f)) }) };
    if (e.familles[f] === 'defiee') return { famille: f, etat: 'engagee', texte: prochain ? tr('Défi engagé : défiez {nom}, {titre}.', { nom: prochain.nom, titre: prochain.titre }) : tr('Défi engagé : {chef}.', { chef: chefVaincu(f) }) };
    const ok = peutEngager(e, f);
    return ok.ok ? { famille: f, etat: 'engageable', texte: tr('Défi officiel à engager ({nom}).', { nom: MAISONS[f].nom }) } : { famille: f, etat: 'fermee', texte: ok.raison };
  });
}

/**
 * Ce que fera l'engagement du défi d'une famille (écran de confirmation, M10-D) : calculé en appliquant le fait à blanc,
 * donc toujours conforme à ce que la machine fera. Basics et Technique **déjà reçues** (changement d'affiliation) : rien
 * n'est remis une seconde fois et le deck ne change pas (AV-07 : la clé `basics:<Famille>` empêche toute double remise).
 */
export interface ApercuEngagement {
  famille: Family;
  ok: boolean;
  raison: string;
  basicsDeja: boolean;
  techniqueDeja: boolean;
  /** Cartes grises du deck avant et après l'engagement. */
  neutres: [number, number];
  /** Le deck devient-il (ou reste-t-il) le format standard de 17 cartes (A-6) ? */
  standard: boolean;
}

export function apercuEngagement(e: AventureEtat, f: Family, at = ''): ApercuEngagement {
  const ok = peutEngager(e, f);
  const r = appliquerBrut(e, { type: 'engager', famille: f }, at);
  const apres = r.refus ? e : r.etat;
  const grises = (x: AventureEtat) => x.deck.cartes.filter(isNeutre).length;
  return {
    famille: f, ok: ok.ok, raison: ok.ok ? '' : ok.raison,
    basicsDeja: aGain(e.registre, `basics:${f}`), techniqueDeja: aGain(e.registre, `technique:${MAISONS[f].technique}`),
    neutres: [grises(e), grises(apres)], standard: standardLegal(apres.deck, collectionDe(apres.registre)),
  };
}

const ROLES_ORDRE = ['cadet', 'brasDroit', 'chef'] as const;

/** Applique un fait ; un refus laisse l'état inchangé. Idempotent pour les gains (registre). */
export function appliquer(e0: AventureEtat, ev: Evenement, at: string): Resultat {
  const r = appliquerBrut(e0, ev, at);
  // « Une variante remplace une Basic de même identité dans le deck » (cadrage M10, ADR 031) : équipée à son gain, si la case
  // tient encore la Basic (avenant 09 : une variante déjà équipée reste en place quand une autre de la même identité arrive).
  if (!r.refus) {
    for (const g of r.gains) {
      if (g.kind !== 'variante') continue;
      const id = g.items[0]!;
      if (r.etat.deck.cartes.includes(`${CATALOG[id]!.identity}-basic`)) r.etat.deck = equiperVersion(r.etat.deck, id);
    }
  }
  return r;
}

function appliquerBrut(e0: AventureEtat, ev: Evenement, at: string): Resultat {
  const e: AventureEtat = structuredClone(e0);
  const gains: Gain[] = [];
  const grant = (g: Gain): string | undefined => {
    const r = accorder(e.registre, g);
    e.registre = r.registre;
    if (r.nouveau) gains.push(g);
    return r.refus;
  };
  const refuse = (raison: string): Resultat => ({ etat: structuredClone(e0), gains: [], refus: raison });

  switch (ev.type) {
    case 'scene':
      if (!joue(e, ev.id)) e.scenes.push(ev.id);
      return { etat: e, gains };

    case 'duelPrologue': {
      if (e.prologue !== null) return { etat: e, gains }; // rejouer le fait ne change rien (reprise)
      e.prologue = ev.issue;
      for (const s of ['P3', 'P4', 'P5'] as SceneId[]) if (!joue(e, s)) e.scenes.push(s);
      // P5 : les quatre familles remarquent, puis invitent (ADR 029 ; P-N3 : les quatre émissaires invitent).
      for (const f of FAMILIES) e.familles[f] = monter(e.familles[f], 'invite');
      e.premier = premierEmissaire(ev.faits);
      return { etat: e, gains };
    }

    case 'confirmer': {
      const ok = peutConfirmer(e, ev.famille);
      if (!ok.ok) return refuse(ok.raison);
      e.affiliation = ev.famille;
      e.familles[ev.famille] = 'affilie';
      if (!joue(e, 'P6')) e.scenes.push('P6');
      if (!joue(e, 'P7')) e.scenes.push('P7');
      const nouveauxBasics = !aGain(e.registre, `basics:${ev.famille}`);
      grant(gainBasics(ev.famille, `P7:${ev.famille}`, at));
      // M16 (fiche T3) : la Technique de la famille se gagne face à son chef, plus avec ses cartes de base
      if (techniqueAuChef(e)) {
        if (nouveauxBasics) e.deck = integrerBasics(e.deck, ev.famille);
        return { etat: e, gains };
      }
      grant(gainTechnique(MAISONS[ev.famille].technique, `P7:${ev.famille}`, at));
      if (nouveauxBasics) e.deck = equiperTechnique(integrerBasics(e.deck, ev.famille), MAISONS[ev.famille].technique);
      return { etat: e, gains };
    }

    case 'changer': {
      if (!peutChanger(e)) return refuse(tr('Votre voie est engagée : vous avez déjà défié un lieutenant de votre famille.'));
      const de = e.affiliation!;
      if (de === ev.famille) return refuse(tr('Vous êtes déjà {deF}.', { deF: deF(de) }));
      if (e.familles[ev.famille] !== 'invite') return refuse(tr('{capitale} ne vous a pas adressé d’invitation.', { capitale: capitale(leF(ev.famille)) }));
      // P-N6 : seule régression d'état permise, explicite ; les cartes reçues restent (gains définitifs).
      e.familles[de] = 'invite';
      e.affiliation = null;
      e.changements.push({ de, vers: ev.famille, at });
      const r = appliquerBrut(e, { type: 'confirmer', famille: ev.famille }, at);
      return r.refus ? refuse(r.refus) : { etat: r.etat, gains: r.gains };
    }

    case 'engager': {
      const ok = peutEngager(e, ev.famille);
      if (!ok.ok) return refuse(ok.raison);
      e.familles[ev.famille] = 'defiee';
      const nouveauxBasics = !aGain(e.registre, `basics:${ev.famille}`);
      grant(gainBasics(ev.famille, `engagement:${ev.famille}`, at));
      if (!techniqueAuChef(e)) grant(gainTechnique(MAISONS[ev.famille].technique, `engagement:${ev.famille}`, at));
      if (nouveauxBasics) e.deck = integrerBasics(e.deck, ev.famille);
      return { etat: e, gains };
    }

    case 'lancerDefi': {
      const fig = figure(ev.figure);
      const st = statutDefi(e, fig);
      if (!st.ouvert) return refuse(st.raison);
      if (!e.engages.includes(fig.id)) e.engages.push(fig.id);
      return { etat: e, gains };
    }

    case 'duelStructurant': {
      const fig = figure(ev.figure);
      if (!e.engages.includes(fig.id)) return refuse(tr('Ce défi n’a pas été lancé.'));
      if (ev.issue !== 'victoire') return { etat: e, gains }; // défaite, abandon : rien de perdu, le défi reste ouvert
      const premiere = !e.vaincues.includes(fig.id);
      if (premiere) e.vaincues.push(fig.id);
      // Récompense de progression : à la PREMIÈRE victoire (une revanche ne duplique rien, ADR 031) ; avenant 09 : la
      // variante choisie (A, B ou C de l'identité de l'enjeu), puis, à chaque revanche gagnée, la suivante qui manque.
      const src = `duel:${ev.duel}`;
      // le même duel rejoué (rechargement, reprise) ne donne jamais deux fois : un gain par duel
      if (fig.enjeu.kind === 'variante' && !e.registre.some((g) => g.source === src)) {
        const identite = CATALOG[fig.enjeu.defId]!.identity;
        const v = premiere ? varianteChoisie(e.registre, identite, ev.variante) ?? fig.enjeu.defId : prochaineVariante(e.registre, identite);
        if (v) {
          const refus = grant(gainVariante(v, src, at));
          if (refus) return refuse(refus);
        }
      } else if (premiere) {
        grant(gainSignature(fig.famille, src, at));
        e.familles[fig.famille] = 'chef';
        if (e.deck.signature === null) e.deck = { ...e.deck, signature: fig.famille };
      }
      // M16 : les Techniques gagnées (fiche T2 : l'autre Technique de la rue à la première victoire sur un cadet ;
      // T3 : celle de la famille à la victoire sur son chef), équipées s'il reste une place (deux au plus)
      if (premiere && techniqueAuChef(e)) {
        const apprises = fig.role === 'cadet' ? TECHNIQUES_RUE : fig.role === 'chef' ? [MAISONS[fig.famille].technique] : [];
        for (const t of apprises) {
          if (aGain(e.registre, `technique:${t}`)) continue;
          grant(gainTechnique(t, `${fig.role === 'chef' ? 'chef' : 'cadet'}:${fig.id}`, at));
          if (e.deck.techniques.length < 2) e.deck = equiperTechnique(e.deck, t);
        }
      }
      return { etat: e, gains };
    }

    case 'epreuve': {
      const st = statutEpreuve(e.competitions, e.registre, ev.famille);
      if (!st.ouvert) return refuse(st.texte);
      const r = finEpreuve(e.competitions, e.registre, ev.famille, ev.issue === 'victoire', ev.duel, at, ev.variante);
      e.competitions = r.c;
      e.registre = r.registre;
      gains.push(...r.gains);
      return { etat: e, gains };
    }

    case 'joute': {
      if (!e.vaincues.includes(`brasDroit-${ev.famille}`)) return refuse(statutJoute(e.competitions, e.vaincues, ev.famille, e.deck).texte);
      const r = finJoute(e.competitions, e.registre, ev.famille, ev.issue === 'victoire', ev.duel, at, ev.variante);
      e.competitions = r.c;
      e.registre = r.registre;
      gains.push(...r.gains);
      return { etat: e, gains };
    }

    case 'championnat': {
      if (!ouvertChampionnat(e.familles)) return refuse(tr('Le Championnat s’ouvre quand les quatre chefs sont vaincus.'));
      // M10-E : les contraintes de la manche se vérifient ici, dans la logique pure (l'écran ne fait que les montrer)
      const m = manche(e.competitions);
      if (m !== ev.manche) return refuse(m === 'titre' ? tr('Le Championnat est remporté.') : tr('Le Championnat en est à la manche « {m} ».', { m }));
      const st = ev.manche === 'poule' ? (ev.chef ? statutPoule(e.competitions, ev.chef, ev.signature) : { ouvert: false, texte: tr('Un duel de poule se joue contre un chef.') })
        : ev.manche === 'finale' ? statutFinale(e.competitions, ev.signature) : { ouvert: true, texte: '' };
      if (!st.ouvert) return refuse(st.texte);
      const v = ev.issue === 'victoire';
      const titreAvant = e.competitions.championnat.titre;
      if (ev.manche === 'poule' && ev.chef) e.competitions = finPoule(e.competitions, ev.chef, ev.signature, v);
      else if (ev.manche === 'miroir') e.competitions = finMiroir(e.competitions, v);
      else if (ev.manche === 'finale') e.competitions = finFinale(e.competitions, ev.signature, v);
      // Avenant 09 : le titre donne toutes les variantes qui manquent encore (familles dont les cartes de base sont à soi).
      if (e.competitions.championnat.titre && !titreAvant) {
        for (const f of FAMILIES) {
          if (!aGain(e.registre, `basics:${f}`)) continue;
          for (const id of [1, 2, 3, 4].map((r) => `${f}-${r}`)) {
            for (const v of variantesIdentite(id)) if (!aGain(e.registre, `variante:${v}`)) grant(gainVariante(v, 'championnat:titre', at));
          }
        }
      }
      return { etat: e, gains };
    }

    case 'visite':
      if (!e.visites.includes(ev.lieu)) e.visites.push(ev.lieu);
      return { etat: e, gains };

    case 'rencontre':
      // Parler à quelqu'un (un émissaire compris) n'engage rien (ADR 031 §4) : simple rencontre.
      if (!e.rencontres.includes(ev.personne)) e.rencontres.push(ev.personne);
      return { etat: e, gains };

    case 'combat':
      // AV-08 amendé par la fiche de clôture (B3) : +3 PV seulement pour une victoire qui apporte quelque chose (première
      // victoire de chaque rencontre, duels de la trame), toujours sans plafond ; ni défaite ni abandon ne comptent.
      if (ev.issue === 'victoire' && ev.compte !== false) e.combats += 1;
      return { etat: e, gains };

    case 'ombre': {
      // M10-E : le défi de Kaï, une fois par chapitre au plus (le directeur le garantit) ; aucune carte, aucune statistique
      const ch = chapitreDetaille(e);
      if (ev.issue !== 'abandon' && ch !== 'prologue' && !(e.ombres ?? []).includes(ch)) e.ombres = [...(e.ombres ?? []), ch];
      return { etat: e, gains };
    }

    case 'collecte': {
      // M16 (fiche C1 à C5) : un point allumé, pas encore ramassé, son gardien battu s'il en a un ; la variante doit manquer
      // et venir d'une famille rejointe ou engagée ; s'il n'y a plus rien à trouver, le point s'éteint sans carte
      const p = pointCollecte(ev.point);
      if (!p) return refuse(tr('Point de collecte inconnu.'));
      if (!pointActif(e, p)) return refuse(tr('Ce point de collecte n’est pas allumé.'));
      if (gardienPresent(e, p)) return refuse(tr('{capitale} garde cette carte : battez-le d’abord.', { capitale: capitale(p.gardien!.nom) }));
      const c = collecteDe(e);
      if (ev.variante) {
        if (!varianteValable(e, ev.variante)) return refuse(tr('Cette carte ne peut pas se trouver ici.'));
        const refus = grant(gainVariante(ev.variante, `collecte:${p.id}`, at));
        if (refus) return refuse(refus);
      } else if (variantesATrouver(e).length) return refuse(tr('Ce point a une carte à donner.'));
      e.collecte = { ...c, trouves: [...c.trouves, p.id] };
      return { etat: e, gains };
    }

    case 'gardien': {
      const p = pointCollecte(ev.point);
      if (!p) return refuse(tr('Point de collecte inconnu.'));
      const c = collecteDe(e);
      if (ev.issue === 'victoire' && !c.gardiens.includes(p.id)) e.collecte = { ...c, gardiens: [...c.gardiens, p.id] };
      return { etat: e, gains };
    }

    case 'annonce': {
      if (!pointCollecte(ev.point) || !varianteValable(e, ev.variante)) return refuse(tr('Cette carte ne peut pas se trouver ici.'));
      const c = collecteDe(e);
      e.collecte = { ...c, annonces: { ...c.annonces, [ev.point]: ev.variante } };
      return { etat: e, gains };
    }

    case 'piste': {
      const c = collecteDe(e);
      if (pointCollecte(ev.point) && !c.pistes.includes(ev.point)) e.collecte = { ...c, pistes: [...c.pistes, ev.point] };
      return { etat: e, gains };
    }

    case 'rival': {
      // M11-A et fiche M11, K3 : seule une victoire accomplit l'événement ; perdu ou abandonné, il se rejoue
      if (e.rival?.faits[ev.id]) return { etat: e, gains };
      const faits = e.rival?.faits ?? {};
      const perdus = (e.rival?.perdus ?? []).filter((id) => id !== ev.id);
      if (ev.issue === 'defaite' || ev.issue === 'abandon') e.rival = { faits, perdus: [...perdus, ev.id] };
      else e.rival = { faits: { ...faits, [ev.id]: ev.issue }, ...(perdus.length ? { perdus } : {}) };
      return { etat: e, gains };
    }
  }
}

/**
 * Chapitre de la trame (contrat narratif §5) : le prologue, I la maison, II à IV les trois autres voies (une par chef
 * d'une autre famille vaincu : II avant le premier, III après, IV après le deuxième), V le Championnat, puis le titre.
 * Le directeur des rencontres y compte l'ombre de Kaï (une par chapitre, VILLE_RENCONTRES_EVENEMENTS §7, M10-E).
 */
export function chapitreDetaille(e: AventureEtat): 'prologue' | 'I' | 'II' | 'III' | 'IV' | 'V' | 'titre' {
  const ch = chapitre(e);
  if (ch === 'prologue') return 'prologue';
  if (ch === 'maison') return 'I';
  if (ch === 'championnat') return 'V';
  if (ch === 'champion') return 'titre';
  const autres = FAMILIES.filter((f) => f !== e.affiliation && e.familles[f] === 'chef').length;
  return (['II', 'III', 'IV'] as const)[Math.min(2, autres)]!;
}

/** Chapitre courant (journal des quêtes, HUD). */
export function chapitre(e: AventureEtat): 'prologue' | 'maison' | 'voies' | 'championnat' | 'champion' {
  if (e.competitions?.championnat.titre) return 'champion';
  if (e.affiliation === null || !aGain(e.registre, `basics:${e.affiliation}`)) return 'prologue';
  if (!aGain(e.registre, `signature:${e.affiliation}`)) return 'maison';
  if (FAMILIES.every((f) => e.familles[f] === 'chef')) return 'championnat';
  return 'voies';
}

/** Vérification de cohérence (sauvegarde, tests) : la collection dérivée et le deck s'accordent avec les états. */
export function controlerEtat(e: AventureEtat): string[] {
  const out: string[] = [];
  const col = collectionDe(e.registre);
  for (const f of FAMILIES) {
    const st = e.familles[f];
    if (col.basics.includes(f) && ORDRE_ETAT[st] < 2) out.push(tr('{f} : cartes de base sans invitation', { f }));
    if (col.signatures.includes(f) && st !== 'chef') out.push(tr('{f} : Signature sans chef vaincu', { f }));
  }
  if (e.affiliation && e.familles[e.affiliation] !== 'affilie' && e.familles[e.affiliation] !== 'chef') out.push(tr('affiliation incohérente'));
  if (FAMILIES.filter((f) => e.familles[f] === 'affilie').length > 1) out.push(tr('plusieurs familles affiliées'));
  if (e.deck.signature && !col.signatures.includes(e.deck.signature)) out.push(tr('Signature équipée non possédée'));
  return out;
}
