/**
 * Qualité graphique de la ville (passe 243 ; retour du responsable : « le jeu ralentit énormément durant le runtime ») : module PUR.
 *
 * L'arène du duel savait déjà baisser son rendu quand l'écran ne suit plus (`PostFallback`, M07) ; la ville, non : sur une carte
 * graphique plus faible que celles mesurées, elle restait au rendu complet quoi qu'il arrive. Elle réutilise le même juge (mêmes
 * seuils, un seul sens, jamais de remontée en cours de session) avec trois niveaux :
 *   `full`    : rendu complet ;
 *   `nobloom` : sans halo lumineux ni flou de profondeur ;
 *   `direct`  : en plus, image calculée à 75 % de la résolution (étirée par le navigateur), la plus grosse économie de remplissage.
 * Un rendu logiciel (navigateur sans accélération graphique) démarre directement au niveau `direct`.
 * En QA (`?qa=1`) le repli est coupé sans `?qualite=auto`, pour que les parcours et les comparaisons au pixel près restent ceux d'avant.
 */
import type { PostLevel } from '../scene/postFallback';

/** Part de la résolution de l'image calculée, par niveau. */
/**
 * Seuils du juge pour la ville : l'écran d'un portable alterne entre une et deux périodes (82 et 164 images par seconde) sans que le
 * jeu soit lent ; on ne baisse donc le rendu que sous environ 45 images par seconde (médiane > 22 ms) ou quand trois images
 * sur dix dépassent 28 ms : à 60 Hz, un rendu trop lent alterne entre 17 et 33 ms et sa médiane reste bonne (passe 245).
 */
export const SEUILS_VILLE = { medianFloorMs: 22, lateFloorMs: 28, lateShare: 0.3 } as const;

export const ECHELLE_NIVEAU: Readonly<Record<PostLevel, number>> = { full: 1, nobloom: 1, direct: 0.75 };

/** `?qualite=auto|fixe` : en jeu, automatique sauf `fixe` ; en QA, fixe sauf `auto`. */
export function qualiteAutoPermise(search: string, memorise: 'auto' | 'fixe' | null = null): boolean {
  const p = new URLSearchParams(search);
  const q = p.get('qualite');
  if (p.has('qa')) return q === 'auto';
  if (q === 'fixe') return false;
  if (q === 'auto') return true;
  return memorise !== 'fixe';
}

/** Un nom de moteur de rendu WebGL qui signale un rendu logiciel (pas de carte graphique utilisée). */
export function rendererLogiciel(nom: string | null | undefined): boolean {
  return !!nom && /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|warp/i.test(nom);
}

/** Le niveau de départ : minimal sans accélération graphique (hors QA), sinon complet. */
export function niveauDeDepart(logiciel: boolean, auto: boolean): PostLevel {
  return logiciel && auto ? 'direct' : 'full';
}

export const CLE_QUALITE = 'lqv.qualite';
export function lireQualite(stockage: { getItem(k: string): string | null } | null): 'auto' | 'fixe' {
  try {
    return stockage?.getItem(CLE_QUALITE) === 'fixe' ? 'fixe' : 'auto';
  } catch {
    return 'auto';
  }
}
export function ecrireQualite(stockage: { setItem(k: string, v: string): void } | null, v: 'auto' | 'fixe'): void {
  try {
    stockage?.setItem(CLE_QUALITE, v);
  } catch {
    /* stockage indisponible : le réglage vaut pour cette page */
  }
}
