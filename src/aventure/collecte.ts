/**
 * M16 — logique pure des points de collecte (contrat `docs/m16/01_CHASSE_ET_TECHNIQUES.md` §2, fiche C1 à C5) :
 * quels points sont allumés, quelle carte un point met en jeu, si son gardien est là, quelle piste une rumeur peut donner.
 * Depuis M19 (ADR 052 et 053), ils se voient sur la carte et chaque carte se gagne en duel contre son gardien ; C5 (réservés
 * à la Promenade libre) ne vaut plus que pour l'ancien parcours de la QA.
 */
import { CATALOG, FAMILIES, type Family } from '../game/catalog/cards';
import { hashString } from '../game/engine/rng';
import { chapitreDetaille, collecteDe, type AventureEtat } from './aventure';
import { POINTS_COLLECTE, pointCollecte, type ChapitreTrame, type PointCollecte } from './collecteDonnees';
import { aGain, variantesIdentite } from './registre';
import { RANGS } from './modele';

const ORDRE: Record<ReturnType<typeof chapitreDetaille>, number> = { prologue: 0, I: 1, II: 2, III: 3, IV: 4, V: 5, titre: 6 };
const ORDRE_POINT: Record<ChapitreTrame, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5 };

/** Le point est-il allumé (son chapitre est atteint) et pas encore ramassé ? */
export function pointActif(e: AventureEtat, p: PointCollecte): boolean {
  return ORDRE[chapitreDetaille(e)] >= ORDRE_POINT[p.chapitre] && !collecteDe(e).trouves.includes(p.id);
}

/**
 * Points allumés et pas encore ramassés qui ont quelque chose à offrir, dans un îlot (ou partout). Sans variante à gagner,
 * un point gardé s'éteint : il se rallume avec une famille de plus.
 */
export function pointsActifs(e: AventureEtat, ilot?: string): PointCollecte[] {
  const reste = variantesATrouver(e).length > 0;
  return POINTS_COLLECTE.filter((p) => (!ilot || p.ilot === ilot) && pointActif(e, p) && (reste || !gardienPresent(e, p)));
}

/** Le gardien d'un point se tient-il encore devant sa carte (pas encore battu) ? Faux seulement pour une aventure d'avant. */
export const gardienPresent = (e: AventureEtat, p: PointCollecte): boolean => !collecteDe(e).gardiens.includes(p.id);

/** Familles dont un point peut donner une variante (fiche C1) : rejointes ou engagées, cartes de base possédées. */
export const famillesCollecte = (e: AventureEtat): Family[] =>
  FAMILIES.filter((f) => ['affilie', 'defiee', 'chef'].includes(e.familles[f]) && aGain(e.registre, `basics:${f}`));

/** Les variantes qu'un point peut encore donner : celles qui manquent, des familles rejointes ou engagées. */
export function variantesATrouver(e: AventureEtat): string[] {
  return famillesCollecte(e).flatMap((f) => RANGS.flatMap((r) => variantesIdentite(`${f}-${r}`))).filter((v) => !aGain(e.registre, `variante:${v}`));
}

/** Une variante est-elle une récompense valable pour un point (fiche C1) ? */
export const varianteValable = (e: AventureEtat, v: string): boolean => variantesATrouver(e).includes(v);

/**
 * La carte qu'un point met en jeu : celle déjà annoncée tant qu'elle manque encore ; sinon une variante qui manque, tirée à
 * graine fixe, différente de celles annoncées ailleurs quand c'est possible. Null s'il ne reste rien dans les familles du joueur.
 */
export function recompensePoint(e: AventureEtat, pointId: string, graine: number): string | null {
  const c = collecteDe(e);
  const reste = variantesATrouver(e);
  const note = c.annonces?.[pointId];
  if (note && reste.includes(note)) return note;
  const prises = new Set(Object.entries(c.annonces ?? {}).filter(([id]) => id !== pointId && !c.trouves.includes(id)).map(([, v]) => v));
  const libres = reste.filter((v) => !prises.has(v));
  const v = libres.length ? libres : reste;
  return v.length ? v[hashString(`collecte:${graine >>> 0}:${pointId}`) % v.length]! : null;
}

/** Une piste à donner par une rumeur : un point allumé, pas ramassé, dont on n'a pas encore entendu parler (les plus
 *  proches du début d'abord). Entendue seulement à pied (QA) : la carte montre les gardiens. */
export function pisteAEntendre(e: AventureEtat): PointCollecte | null {
  const c = collecteDe(e);
  const cand = pointsActifs(e).filter((p) => !c.pistes.includes(p.id));
  cand.sort((a, b) => ORDRE_POINT[a.chapitre] - ORDRE_POINT[b.chapitre]);
  return cand[0] ?? null;
}

/** Bilan de la chasse (Journal) : trouvés sur le total, et les points allumés restant à trouver. */
export function bilanCollecte(e: AventureEtat): { trouves: number; total: number; restants: PointCollecte[] } {
  return { trouves: collecteDe(e).trouves.filter((id) => !!pointCollecte(id)).length, total: POINTS_COLLECTE.length, restants: pointsActifs(e) };
}

/** Nom lisible d'une variante trouvée (carton de la découverte). */
export const nomCarte = (defId: string): string => CATALOG[defId]?.name ?? defId;
