/**
 * M12 (contrat 1, ADR 044) — textes de lecture des cartes, données pures : le **résumé d'une ligne** de chaque effet
 * (pour comprendre d'un coup d'œil : inspecteur, grandes cartes, mises en avant), le libellé de chaque moment de
 * déclenchement et les mots-clés du duel. Ce sont des RÉSUMÉS : le texte canonique reste `EFFECTS[...].text`
 * (catalogue, inchangé), seul à faire foi.
 */
import type { EffectId, EffectTrigger } from './cards';
import { tr } from '../../i18n';

/** Résumé d'une ligne de chaque effet (fidèle au texte canonique, sans le remplacer). */
export const EFFECT_SUMMARY: Readonly<Record<EffectId, string>> = {
  etincelle: tr('Victoire d’un seul point qui blesse : +2 dégâts'),
  braise: tr('Bat un Assaut (sans soutien Dégâts) : +2 dégâts'),
  ferveur: tr('Victoire Cendre qui blesse : +1 Insight'),
  contrecoup: tr('Perd contre un Assaut : inflige quand même 3 dégâts'),
  eclaireur: tr('Révélée : voyez une carte de la main adverse'),
  detour: tr('Interférence réussie : voyez une carte adverse'),
  dissimulation: tr('Révélée : masque votre autre Secondaire'),
  silence: tr('Interfère un Rang IV : éteint l’effet de la Primaire adverse'),
  racine: tr('Garde qui Repousse une carte cachée : vous voyez laquelle'),
  ecaille: tr('Garde victorieuse contre un Assaut : soin 2 PV'),
  entrave: tr('Garde qui Repousse une carte cachée : sous la pioche adverse'),
  tenacite: tr('Garde vaincue : revient sous votre pioche'),
  repere: tr('Révélée : voyez le sommet de votre pioche'),
  prisme: tr('Affinité +1 avec une Primaire de toute famille'),
  relance: tr('Interfère un Rang III : revient au sommet de votre pioche'),
  convergence: tr('Primaire d’une autre famille : ×6 au lieu de ×4'),
  flamme: tr('Assaut soutenu qui blesse : Repousse une Secondaire cachée'),
  clairvoyance: tr('Révélée : voyez une carte adverse et sa plus ancienne Secondaire cachée'),
  emprise: tr('Garde victorieuse : Repousse une Secondaire adverse'),
  cycle: tr('Victoire avec un seul soutien valide : il revient au sommet de la pioche'),
  // avenant 09 (appliqué à titre provisoire)
  tison: tr('Assaut : coefficient +1 ; Primaire battue : 2 dégâts pour vous'),
  escarbille: tr('Révélée : 1 dégât pour vous, piochez une carte'),
  percee: tr('Contre une Garde : elle absorbe 2 de moins'),
  bravade: tr('Battue par une Garde : ni Repoussement ni Insight pour elle'),
  surenchere: tr('Rang +2 ; Primaire battue : 3 dégâts pour vous'),
  brulure: tr('Interférence réussie : 2 dégâts fixes à l’adversaire'),
  fournaise: tr('Contre une Garde : absorption au quart'),
  phenix: tr('Battue : revient dans votre main'),
  leurre: tr('Engagée en Rang : les Interférences contre elle échouent'),
  murmure: tr('Interférence réussie : voyez le sommet de la pioche adverse'),
  echo: tr('Battue : voyez une carte de la main adverse'),
  filombre: tr('Victoire : voyez une carte de la main adverse'),
  ombre: tr('Révélée : voyez la plus ancienne Secondaire adverse cachée'),
  contrejour: tr('Interfère aussi un Rang de plus que le sien'),
  eclipse: tr('Victoire qui blesse : l’adversaire perd 1 Insight'),
  miroirbrise: tr('Révélée : voyez les Secondaires adverses cachées'),
  epine: tr('Garde victorieuse : 1 dégât fixe à l’adversaire'),
  bouture: tr('Interférence réussie : soin 2 PV'),
  seve: tr('Révélée, si vous êtes derrière : soin 2 PV'),
  lierre: tr('Interférence réussie : reste en jeu'),
  mur: tr('En Garde : Rang +2'),
  profondes: tr('Garde victorieuse : revient dans votre main'),
  rempart: tr('Garde dominée : absorbe les trois quarts'),
  herse: tr('Garde victorieuse : 3 dégâts fixes à l’adversaire'),
  boussole: tr('Rang : affinité +1 avec toute famille'),
  comete: tr('Victoire : revient au sommet de votre pioche'),
  constellation: tr('Avec un soutien d’une autre famille : coefficient +1'),
  sextant: tr('Révélée : voyez les deux cartes du sommet de votre pioche'),
  equinoxe: tr('Égalité entre deux Assauts : elle l’emporte'),
  harmonie: tr('Avec un soutien d’une autre famille : Rang +2'),
  zenith: tr('Rang +1 hors famille ; victoire : revient au sommet'),
  solstice: tr('Victoire : +1 Insight'),
};

/** Le moment où l'effet joue (icône de déclenchement, contrat 1, §3). */
export const TRIGGER_LABEL: Readonly<Record<EffectTrigger | 'signature', string>> = {
  'primary-reveal': tr('À la révélation de la Primaire'),
  'secondary-reveal': tr('Révélation volontaire de la Secondaire'),
  'use-rank': tr('Engagée en Amplifier le Rang'),
  'use-damage': tr('Engagée en Amplifier les dégâts'),
  'use-interfere': tr('Engagée en Interférer'),
  signature: tr('Signature : Primaire seulement, priorité ∞'),
};

/** Libellé court du déclenchement (pastille, mises en avant). */
export const TRIGGER_SHORT: Readonly<Record<EffectTrigger | 'signature', string>> = {
  'primary-reveal': tr('Révélation'),
  'secondary-reveal': tr('Révélation volontaire'),
  'use-rank': tr('Rang'),
  'use-damage': tr('Dégâts'),
  'use-interfere': tr('Interférence'),
  signature: tr('Signature'),
};

/**
 * Mots-clés du duel, expliqués dans l'inspecteur quand le texte d'une carte les emploie. Les motifs lisent le texte de la
 * carte dans la langue du jeu : chacun porte les deux langues (le français et l'anglais, passe 241).
 */
export const KEYWORDS: ReadonlyArray<{ mot: string; motif: RegExp; texte: string }> = [
  { mot: tr('Repousser'), motif: /repouss|repel|repuls/i, texte: tr('renvoyer une Secondaire adverse (en main, ou sous la pioche) : elle devra être reposée et rechargée.') },
  { mot: tr('Interférer'), motif: /interf/i, texte: tr('une Secondaire engagée vise une Secondaire adverse : si elle réussit, le soutien visé ne compte pas.') },
  { mot: tr('Insight'), motif: /insight/i, texte: tr('la ressource des Techniques, de 0 à 2 (au plus +1 par tour).') },
  { mot: tr('Affinité'), motif: /affinit|même famille|autre famille|same family|other family|another family/i, texte: tr('un soutien de la famille de la Primaire gagne +1 (au Rang comme au coefficient de dégâts).') },
  { mot: tr('Dégâts fixes'), motif: /dégâts fixes|dégâts\b|fixed damage|\bdamage\b/i, texte: tr('des dégâts ajoutés après la multiplication et l’absorption de la Garde.') },
  { mot: tr('Garde'), motif: /garde|guard/i, texte: tr('posture défensive : gagne l’égalité de Rang ; dominée, elle absorbe encore la moitié de sa Puissance.') },
  { mot: tr('Révélation volontaire'), motif: /révél|reveal/i, texte: tr('au début du tour, retourner une Secondaire de sa réserve cachée pour l’activer (et déclencher son effet).') },
];

/** Les mots-clés qu'un texte emploie (au plus quatre), dans l'ordre de la liste. */
export function keywordsIn(text: string): Array<{ mot: string; texte: string }> {
  return KEYWORDS.filter((k) => k.motif.test(text)).slice(0, 4).map(({ mot, texte }) => ({ mot, texte }));
}
