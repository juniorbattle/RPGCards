/**
 * M10-B — sauvegarde du mode Aventure, À PART de celle du jeu (avenant A-9, proposé) : clé `lqv.aventure`, schéma
 * `aventure/1`, copie de secours `lqv.aventure.backup`, mise à l'écart d'une sauvegarde illisible
 * (`lqv.aventure.corrupt`), version plus récente refusée, écriture vérifiée par relecture. La sauvegarde du jeu standard
 * (`lqv.save`, `src/product/save.ts`) n'est JAMAIS lue ni écrite ici : les profils et parties de la RC 0.8 restent
 * intacts. Pur hormis l'accès au stockage passé en paramètre.
 */
import { FAMILIES, type Family } from '../game/catalog/cards';
import type { Command, GameConfig } from '../game/model/types';
import { CATALOG_VERSION, replay } from '../game/replay/replay';
import { RULES } from '../product/resume';
import type { StorageLike } from '../product/save';
import { GAME_VERSION } from '../product/version';
import { apparenceValable, estOrigine, type Apparence } from '../ville/apparence';
import { isIlotId, type IlotId } from '../ville/ilots';
import { controlerEtat, nouvelleAventure, type AventureEtat, type Issue } from './aventure';
import { nouveauDirecteur, type EtatDirecteur } from './directeur';
import { nouvellesCompetitions } from './competitions';
import { validerDeckAv } from './deck';
import { FIGURES, SCENES } from './modele';
import { isKId } from './rival';
import type { TechniqueId } from '../game/catalog/techniques';
import { collectionDe, controlerRegistre } from './registre';
import { tr } from '../i18n';

export const CLE_AVENTURE = 'lqv.aventure';
export const CLE_SECOURS = 'lqv.aventure.backup';
export const CLE_ECART = 'lqv.aventure.corrupt';
export const CLE_V1 = 'lqv.aventure.v1';
/**
 * M11-A : schéma `aventure/2` (rival en événements fixes, rencontres en vue, mémoire des dialogues : champs facultatifs).
 * Une sauvegarde `aventure/1` se lit et se migre sans perte ; à la première écriture, son texte d'origine est gardé à part
 * (`lqv.aventure.v1`), jamais effacé. Une RC `0.10.0-rc.1` qui relirait une sauvegarde `aventure/2` la refuserait comme
 * « version plus récente » sans la modifier.
 */
export const SCHEMA_AVENTURE = 'aventure/2';
export const SCHEMAS_LUS: readonly string[] = ['aventure/1', SCHEMA_AVENTURE];

/** Duel de l'aventure en cours : repris EXACTEMENT par rejeu des commandes (contrôle par hash), comme `ActiveDuel`. */
export interface DuelAventure {
  id: string;
  /** Rencontre : `prologue`, une figure (`cadet-Ronce`…) ou une facultative (`rue-docker`, `rival-kai`). */
  rencontre: string;
  seed: number;
  startedAt: string;
  rules: string;
  catalog: string;
  config: GameConfig;
  commands: Command[];
  hash: string;
  turn: number;
  /** Duel commencé avec un deck de prêt (prototype d'avant l'avenant M10-A) ; `false` depuis : le deck d'aventure. */
  pret: boolean;
}

/** Un duel joué ; `familles` : familles des Primaires révélées par le joueur (publiques ; M10-E, le Miroir). */
export interface DuelResume { id: string; rencontre: string; issue: Issue; turns: number; at: string; familles?: Partial<Record<Family, number>> }

export interface AventureSave {
  schema: typeof SCHEMA_AVENTURE;
  gameVersion: string;
  createdAt: string;
  updatedAt: string;
  /** Passe 165 : apparence du protagoniste (`ville/apparence.ts`), facultative : absente, l'apparence d'origine. */
  profil: { nom: string; graine: number; apparence?: Apparence };
  etat: AventureEtat;
  directeur: EtatDirecteur;
  ville: { ilot: IlotId; pos: { x: number; z: number } | null };
  duel: DuelAventure | null;
  historique: DuelResume[];
  compteur: number;
  /** Passe 245 (B3) : rencontres déjà vaincues, étape d'Épreuve comprise (`epreuve:Cendre:1`) ; l'historique, lui, est coupé. */
  dejaVaincus?: string[];
  /** M11-C : mémoire des dialogues (dernière réplique et nombre de répliques par locuteur : pas de répétition immédiate). */
  dialogues?: { dernier: Record<string, string>; n: Record<string, number> };
  /** M11 (cinématiques) : celles déjà vues dans cette aventure (`lieu-<îlot>` : la première arrivée dans un quartier). */
  cinematiques?: string[];
  /** M14 : le Récit guidé (`docs/m14/01_RECIT_GUIDE.md`) ; absent en Promenade libre (facultatif, sans migration). */
  recit?: 'guide';
  /** M12 : conseils du duel déjà lus (« Compris »), `src/aventure/conseils.ts`. */
  conseils?: string[];
}

/** `technique` (M16, fiche T1) : la seule Technique du départ ; sans elle, le calendrier d'avant (QA, outils, tests). */
export function nouvelleSauvegarde(now: Date, nom: string, graine: number, apparence?: Apparence, technique?: TechniqueId): AventureSave {
  const t = now.toISOString();
  return {
    schema: SCHEMA_AVENTURE, gameVersion: GAME_VERSION, createdAt: t, updatedAt: t, profil: { nom, graine: graine >>> 0, ...(apparence && !estOrigine(apparence) ? { apparence } : {}) },
    etat: nouvelleAventure(t, technique), directeur: nouveauDirecteur(graine), ville: { ilot: 'quai', pos: null }, duel: null, historique: [], compteur: 0,
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const tableauDe = (x: unknown, ok: (v: unknown) => boolean): boolean => Array.isArray(x) && x.every(ok);
const chaine = (v: unknown): v is string => typeof v === 'string';
const GAINS: readonly string[] = ['neutres', 'basics', 'variante', 'signature', 'technique'];
const FIGURE_IDS = new Set(FIGURES.map((f) => f.id));

/**
 * Lot de correction de clôture (audit, sauvegarde) : la FORME de chaque champ lu par le jeu, avant toute règle (une
 * sauvegarde JSON valide mais mal formée ne doit jamais lever d'exception plus loin : deck sans Techniques, registre avec
 * `null`, figure inconnue, rival ou collecte invalides).
 */
function formeEtat(e: Record<string, unknown>): string[] {
  const errs: string[] = [];
  const d = e.deck;
  if (!isObj(d) || !tableauDe(d.cartes, chaine) || !tableauDe(d.techniques, chaine) || !(d.signature === null || (FAMILIES as readonly unknown[]).includes(d.signature))) errs.push(tr('etat.deck invalide'));
  if (!tableauDe(e.registre, (g) => isObj(g) && chaine(g.key) && GAINS.includes(g.kind as string) && tableauDe(g.items, chaine) && (g.family === null || (FAMILIES as readonly unknown[]).includes(g.family)) && chaine(g.source) && chaine(g.at))) errs.push(tr('etat.registre invalide'));
  for (const k of ['vaincues', 'engages'] as const) if (!tableauDe(e[k], (id) => chaine(id) && FIGURE_IDS.has(id))) errs.push(tr('etat.{k} invalide', { k }));
  for (const k of ['visites', 'rencontres'] as const) if (!tableauDe(e[k], chaine)) errs.push(tr('etat.{k} invalide', { k }));
  if (!Array.isArray(e.changements)) errs.push(tr('etat.changements invalide'));
  if (e.ombres !== undefined && !tableauDe(e.ombres, chaine)) errs.push(tr('etat.ombres invalide'));
  const r = e.rival;
  if (r !== undefined && !(isObj(r) && isObj(r.faits) && Object.entries(r.faits).every(([k, v]) => isKId(k) && ['victoire', 'defaite', 'scene'].includes(v as string)) && (r.perdus === undefined || tableauDe(r.perdus, (x) => chaine(x) && isKId(x))))) errs.push(tr('etat.rival invalide'));
  const c = e.collecte;
  if (c !== undefined && !(isObj(c) && tableauDe(c.trouves, chaine) && tableauDe(c.gardiens, chaine) && tableauDe(c.pistes, chaine))) errs.push(tr('etat.collecte invalide'));
  if (e.calendrier !== undefined && e.calendrier !== 'm16') errs.push(tr('etat.calendrier invalide'));
  return errs;
}

/** Validation structurelle et de cohérence ; liste vide = sauvegarde valide. */
export function validerSauvegarde(x: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(x)) return [tr('racine : objet attendu')];
  if (x.schema !== SCHEMA_AVENTURE) errs.push(tr('schema : {schema}', { schema: String(x.schema) }));
  if (!isObj(x.profil) || typeof x.profil.nom !== 'string' || !Number.isInteger(x.profil.graine)) errs.push(tr('profil invalide'));
  else if (x.profil.apparence !== undefined && !apparenceValable(x.profil.apparence)) errs.push(tr('profil.apparence invalide'));
  const e = x.etat as AventureEtat | undefined;
  if (!isObj(e)) return [...errs, tr('etat : objet attendu')];
  if (!Array.isArray(e.scenes) || e.scenes.some((s) => !(SCENES as readonly string[]).includes(s))) errs.push(tr('etat.scenes invalide'));
  if (!isObj(e.familles) || FAMILIES.some((f) => typeof e.familles[f] !== 'string')) errs.push(tr('etat.familles invalide'));
  errs.push(...formeEtat(e as unknown as Record<string, unknown>));
  if (!isObj(e.competitions) || !isObj(e.competitions.championnat)) errs.push(tr('etat.competitions invalide'));
  if (!Number.isInteger(e.combats) || e.combats < 0) errs.push(tr('etat.combats invalide'));
  if (errs.length) return errs;
  errs.push(...controlerRegistre(e.registre), ...controlerEtat(e));
  const col = collectionDe(e.registre);
  errs.push(...validerDeckAv(e.deck, col).map((p) => tr('deck : {text}', { text: p.text })));
  if (!isObj(x.directeur) || !Number.isInteger((x.directeur as unknown as EtatDirecteur).battement)) errs.push(tr('directeur invalide'));
  if (!isObj(x.ville) || !isIlotId((x.ville as AventureSave['ville']).ilot)) errs.push(tr('ville invalide'));
  if (!Array.isArray(x.historique)) errs.push(tr('historique invalide'));
  if (x.dejaVaincus !== undefined && !tableauDe(x.dejaVaincus, chaine)) errs.push(tr('dejaVaincus invalide'));
  if (x.recit !== undefined && x.recit !== 'guide') errs.push(tr('recit invalide'));
  const duel = x.duel as DuelAventure | null | undefined;
  if (duel !== null && duel !== undefined && !(isObj(duel) && chaine(duel.id) && chaine(duel.rencontre) && Array.isArray(duel.commands) && isObj(duel.config))) errs.push(tr('duel invalide'));
  return errs;
}

/** Validation qui ne lève jamais : une exception imprévue devient une raison (sauvegarde incohérente, jamais un écran vide). */
export function validerSansException(x: unknown): string[] {
  try { return validerSauvegarde(x); } catch (err) { return [tr('contrôle impossible ({erreur})', { erreur: err instanceof Error ? err.message : String(err) })]; }
}

export type ChargeAventure =
  | { status: 'vide' }
  | { status: 'ok'; save: AventureSave }
  | { status: 'illisible'; raison: string; secours: AventureSave | null }
  | { status: 'future'; raison: string }
  | { status: 'indisponible' };

function lire(text: string): { ok: true; save: AventureSave } | { ok: false; future: boolean; raison: string } {
  let x: unknown;
  try { x = JSON.parse(text); } catch { return { ok: false, future: false, raison: tr('Sauvegarde illisible (JSON).') }; }
  if (isObj(x) && typeof x.schema === 'string' && x.schema.startsWith('aventure/') && !SCHEMAS_LUS.includes(x.schema)) {
    return { ok: false, future: true, raison: tr('Sauvegarde d’une version plus récente ({schema}) : elle n’est pas modifiée.', { schema: x.schema }) };
  }
  // M11-A : aventure/1 → aventure/2 (champs ajoutés facultatifs : rien à convertir)
  if (isObj(x) && x.schema === 'aventure/1') x.schema = SCHEMA_AVENTURE;
  // aventure/1 d'avant les compétitions (même schéma, champ ajouté) : état par défaut, sans perte.
  if (isObj(x) && isObj(x.etat) && !('competitions' in x.etat)) (x.etat as Record<string, unknown>).competitions = nouvellesCompetitions();
  // aventure/1 d'avant les PV qui montent (avenant M10-A, AV-08) : combats menés à terme retrouvés dans l'historique.
  if (isObj(x) && isObj(x.etat) && !('combats' in x.etat)) (x.etat as Record<string, unknown>).combats = Array.isArray(x.historique) ? (x.historique as DuelResume[]).filter((d) => d.issue !== 'abandon').length : 0;
  const errs = validerSansException(x);
  return errs.length ? { ok: false, future: false, raison: tr('Sauvegarde incohérente : {join}', { join: errs.slice(0, 3).join(' ; ') }) } : { ok: true, save: x as AventureSave };
}

export class MagasinAventure {
  /** `suffixe` : une aventure à part, sous ses propres clés (M19 : l'essai de la carte, `.carte`). */
  constructor(private readonly storage: StorageLike | null, private readonly now: () => Date = () => new Date(), private readonly suffixe = '') {}

  private cle(k: string): string { return k + this.suffixe; }

  private get(k: string): string | null { try { return this.storage?.getItem(k) ?? null; } catch { return null; } }

  charger(): ChargeAventure {
    if (!this.storage) return { status: 'indisponible' };
    const t = this.get(this.cle(CLE_AVENTURE));
    if (t === null) return { status: 'vide' };
    const r = lire(t);
    if (r.ok) return { status: 'ok', save: r.save };
    if (r.future) return { status: 'future', raison: r.raison };
    const b = this.get(this.cle(CLE_SECOURS));
    const s = b ? lire(b) : null;
    return { status: 'illisible', raison: r.raison, secours: s && s.ok ? s.save : null };
  }

  /** Écriture vérifiée (validation, copie de secours de la précédente valide, relecture). */
  ecrire(save: AventureSave): { ok: true } | { ok: false; raison: string } {
    if (!this.storage) return { ok: false, raison: tr('Stockage local indisponible.') };
    const next: AventureSave = { ...save, gameVersion: GAME_VERSION, updatedAt: this.now().toISOString() };
    const errs = validerSansException(next);
    if (errs.length) return { ok: false, raison: tr('Sauvegarde refusée : {join}', { join: errs.slice(0, 3).join(' ; ') }) };
    const text = JSON.stringify(next);
    try {
      const prev = this.storage.getItem(this.cle(CLE_AVENTURE));
      if (prev !== null && prev !== text && lire(prev).ok) this.storage.setItem(this.cle(CLE_SECOURS), prev);
      // M11-A : la sauvegarde d'origine d'avant la migration est gardée telle quelle, une fois
      if (prev !== null && prev.includes('"schema":"aventure/1"') && this.storage.getItem(this.cle(CLE_V1)) === null) this.storage.setItem(this.cle(CLE_V1), prev);
      this.storage.setItem(this.cle(CLE_AVENTURE), text);
      if (this.storage.getItem(this.cle(CLE_AVENTURE)) !== text) return { ok: false, raison: tr('Relecture différente de l’écriture.') };
      save.updatedAt = next.updatedAt;
      save.gameVersion = next.gameVersion;
      return { ok: true };
    } catch (err) {
      return { ok: false, raison: err instanceof Error ? tr('Écriture impossible ({erreur}).', { erreur: err.name }) : tr('Écriture impossible (erreur).') };
    }
  }

  /**
   * Lot de correction de clôture : « Restaurer la copie de secours » : l'aventure illisible est mise à l'écart (jamais
   * détruite), la copie de secours valide devient l'aventure.
   */
  restaurerSecours(secours: AventureSave): { ok: true } | { ok: false; raison: string } {
    this.ecarter();
    return this.ecrire(secours);
  }

  /** Met l'aventure illisible à l'écart (jamais détruite sans trace), pour repartir de zéro. */
  ecarter(): void {
    if (!this.storage) return;
    try {
      const t = this.storage.getItem(this.cle(CLE_AVENTURE));
      if (t !== null) this.storage.setItem(this.cle(CLE_ECART), JSON.stringify({ at: this.now().toISOString(), text: t }));
      this.storage.removeItem(this.cle(CLE_AVENTURE));
    } catch { /* stockage refusé */ }
  }
}

/** Catalogue des duels de l'aventure : le catalogue standard et les quatre neutres (avenant M10-A, AV-09). */
export const CATALOG_AVENTURE = `${CATALOG_VERSION}+4n`;

/** Contrôle de version d'un duel sauvegardé avant reprise (mêmes règles que le jeu) ; un duel du prototype commencé avec
 *  un deck de prêt (catalogue standard) se reprend encore exactement : sa configuration est gardée telle quelle. */
export const duelCompatible = (d: DuelAventure): boolean => d.rules === RULES && (d.catalog === CATALOG_AVENTURE || d.catalog === CATALOG_VERSION);

/**
 * Contrôle d'un duel de l'aventure avant sa reprise (comme `verifyActiveCore` du mode standard, qui n'accepte que le
 * catalogue standard) : versions, puis rejeu des commandes sur le moteur pur et comparaison de l'empreinte.
 */
export function verifierDuel(d: DuelAventure): { ok: true } | { ok: false; reason: string } {
  if (!duelCompatible(d)) return { ok: false, reason: tr('Version des règles ou du catalogue différente.') };
  if (!d.commands.length) return { ok: true };
  try {
    const r = replay({ format: 'lqv-replay/1', rules: RULES, catalog: d.catalog, config: d.config, commands: d.commands });
    return r.hash === d.hash ? { ok: true } : { ok: false, reason: tr('Le rejeu du duel ne retrouve pas l’état sauvegardé (données modifiées ?).') };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? tr('Le rejeu du duel a échoué ({erreur}).', { erreur: err.message }) : tr('Le rejeu du duel a échoué (erreur).') };
  }
}
