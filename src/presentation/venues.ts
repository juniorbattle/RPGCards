/**
 * M08 C2 — lieux des duels (ADR 022) : identifiants et intention de chaque lieu. Données pures (aucun three.js),
 * lues par le produit (une rencontre déclare son lieu, `product/encounters.ts`) ; le décor, le plan de feux et
 * l’ambiance de chaque lieu sont montés par `src/scene/venues/`.
 *
 * Seuls les lieux construits figurent ici (la rue a servi de porte de validation, validée le 2026-10-18).
 */
import { tr } from '../i18n';
export const VENUE_IDS = ['salle', 'rue', 'bar', 'arene'] as const;
export type VenueId = (typeof VENUE_IDS)[number];

/** Lieu par défaut : la salle de jeu de cartes, décor historique du duel (M03 à M07). */
export const DEFAULT_VENUE: VenueId = 'salle';

export interface VenueInfo {
  id: VenueId;
  /** Nom du lieu dans le monde du jeu. */
  name: string;
  /** Catégorie du mandat M08 (rue, salle de jeu de cartes, bar, arène). */
  kind: string;
  /** Intention de mise en scène, en une ligne. */
  mood: string;
}

export const VENUES: Record<VenueId, VenueInfo> = {
  salle: { id: 'salle', name: tr('Le Cercle'), kind: tr('Salle de jeu de cartes'), mood: tr('Cercle de jeu cossu, à la bougie : bannières des quatre familles, arches ouvertes sur la nuit.') },
  rue: { id: 'rue', name: tr('Le Quai'), kind: tr('Rue'), mood: tr('La rue des docks, la nuit : lanternes, pavés mouillés, brume du port.') },
  bar: { id: 'bar', name: tr('Le Fanal'), kind: tr('Bar'), mood: tr('La taverne du port : comptoir et bouteilles rétroéclairées, lampes basses, fumée, habitués en silhouette.') },
  arene: { id: 'arene', name: tr('L’Arène'), kind: tr('Arène'), mood: tr('Le grand duel en public : gradins et foule, braseros, faisceaux de projecteurs, bannières des quatre familles.') },
};

export function isVenueId(x: unknown): x is VenueId {
  return typeof x === 'string' && (VENUE_IDS as readonly string[]).includes(x);
}
