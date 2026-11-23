/** §12 — Insight et six Techniques. */
import { tr } from '../../i18n';
export const TECHNIQUE_IDS = ['Sondage', 'Recentrage', 'Lecture', 'Ancrage', 'Rupture', 'Dissipation'] as const;
export type TechniqueId = (typeof TECHNIQUE_IDS)[number];

export type TechniqueWindow = 'start' | 'dissipation' | 'lecture' | 'tactics';

export interface TechniqueDef {
  id: TechniqueId;
  cost: 1 | 2;
  window: TechniqueWindow;
  timing: string;
  text: string;
}

export const TECHNIQUES: Record<TechniqueId, TechniqueDef> = {
  Sondage: { id: 'Sondage', cost: 1, window: 'start', timing: tr('Début de tour, avant engagement'), text: tr('Observe privément une carte aléatoire de la main adverse.') },
  Recentrage: { id: 'Recentrage', cost: 1, window: 'start', timing: tr('Début de tour, avant engagement'), text: tr('Place une carte de votre main sous votre pioche, puis piochez une carte.') },
  Lecture: { id: 'Lecture', cost: 2, window: 'lecture', timing: tr('Après engagement, avant révélation des Primaires'), text: tr('Observe le mode initial (Assaut/Garde) adverse, puis vous pouvez changer le mode de votre Primaire.') },
  Ancrage: { id: 'Ancrage', cost: 1, window: 'tactics', timing: tr('Fenêtre tactique'), text: tr('Désigne une de vos Secondaires engagées : si une Interférence l’annule, elle reste active sur son emplacement (son action reste annulée).') },
  Rupture: { id: 'Rupture', cost: 2, window: 'tactics', timing: tr('Fenêtre tactique, Primaire en Garde'), text: tr('Désigne une Secondaire adverse active : si votre Garde gagne, sans cible cachée repoussable, et que la cible reste active, elle retourne en main adverse.') },
  Dissipation: { id: 'Dissipation', cost: 1, window: 'dissipation', timing: tr('Après révélation volontaire, avant engagement'), text: tr('Neutralise jusqu’à la fin du tour un effet persistant de préparation adverse (camouflage).') },
};

export const INSIGHT_MAX = 2;
export const INSIGHT_START = 1;

/**
 * Le nom d'une Technique tel qu'il s'affiche : l'identifiant (`Sondage`…) reste le nom français partout dans le code et la
 * sauvegarde, seul l'affichage passe par ici (un littéral par nom, lu par l'outil de traduction ; passe 241).
 */
const NOM_AFFICHE: Record<TechniqueId, string> = {
  Sondage: tr('Sondage'), Recentrage: tr('Recentrage'), Lecture: tr('Lecture'), Ancrage: tr('Ancrage'), Rupture: tr('Rupture'), Dissipation: tr('Dissipation'),
};
export const nomTechnique = (id: string): string => (NOM_AFFICHE as Record<string, string>)[id] ?? id;
