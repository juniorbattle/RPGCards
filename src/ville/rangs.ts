/**
 * M09 V4 — **quartiers en rangs** (passe 65 ; demande du responsable : « je veux que les quartiers soient composés de
 * plusieurs ruelles superposées qui débordent vers des places marchables, donc plus on s'enfonce dans les ruelles plus on
 * découvre de nouveaux spots ; 1er rang, 2e rang, 3e rang, voire un 4e rang ; de manière cohérente et structurée, tout en
 * gardant un décor autour, sur les côtés »). Grammaire PURE (aucun Three.js), commune à tous les quartiers ; conception
 * `docs/M09_QUARTIERS_EN_RANGS.md`, ADR 028.
 *
 * Un quartier vu de face (caméra frontale, ADR 024) est une suite de rangs parallèles à la caméra, du premier plan au fond :
 *   - **rang 1** : la rue du premier plan (quai, parvis, bord du canal), la plus large, avec les portes et les sorties
 *     vers les quartiers voisins ;
 *   - entre deux rangs, une **bande bâtie** (maisons de 6 à 8 m de profondeur) dont on ne voit que la façade avant,
 *     percée de **passages** ; ceux de deux bandes successives ne sont jamais alignés : on longe la ruelle pour trouver
 *     le suivant (la découverte) ;
 *   - **rangs 2 à 4** : des **ruelles** de plus en plus courtes, fermées à leurs bouts par un mur ; chacune peut
 *     **déborder sur une place** : la bande suivante recule sur une largeur donnée, et la place porte le spot du rang
 *     (une halle, un puits, une chapelle) ; le dernier rang est le cœur du quartier ;
 *   - sur les côtés, les façades des bandes continuent au-delà des bouts des ruelles (`decor`), et des **flancs** (les
 *     maisons qui bordent les bouts d'une ruelle, de face, sur sa ligne avant) en font une rue fermée : jamais de vide.
 * Mêmes conventions que les îlots (mètres ; x de l'ouest à l'est ; z vers la caméra, le fond en z négatif).
 */
import type { Ilot, Rect, Zone } from './monde';
import { tr } from '../i18n';

/** Place d'un rang : la ruelle déborde dans la bande suivante, qui recule de `recul` m sur la largeur [x0, x1]. */
export interface PlaceRang { id: string; nom: string; x0: number; x1: number; recul: number }
/** Ruelle d'un rang 2 à 4 : étendue praticable en x (fermée par un mur à chaque bout), profondeur, place éventuelle. */
export interface RueRang { id: string; nom: string; x0: number; x1: number; profondeur: number; place?: PlaceRang }
/** Bande bâtie entre deux rangs : profondeur (m) et passages (x de début et de fin). */
export interface BandeRang { profondeur: number; passages: readonly (readonly [number, number])[] }

export interface QuartierRangs {
  /** Rang 1 : z du pied des façades (fond de la rue) et du bord avant ; étendue en x (les bornes du quartier). */
  rang1: { zFond: number; zAvant: number; x0: number; x1: number };
  /** `bandes[i]` est derrière le rang i + 1, devant la ruelle `ruelles[i]` (le rang i + 2). */
  bandes: readonly BandeRang[];
  ruelles: readonly RueRang[];
  /** Étendue des façades en x (décor des côtés, au-delà des bouts des ruelles). */
  decor: { x0: number; x1: number };
}

/** Bornes de la grammaire (contrôle) : de 2 à 4 rangs, passages et places à la mesure des personnages. */
export const RANGS = {
  maxRangs: 4,
  bande: [4, 12] as const,
  ruelle: [3, 8] as const,
  passageMin: 2.4,
  placeMin: 6,
  /** Écart minimal entre les axes des passages de deux bandes successives (m) : pas de vue traversante. */
  decalage: 5,
  /** Marge entre un passage et le bout d'une rue (m). */
  marge: 0.5,
} as const;

export interface RangPlan {
  /** 1 pour la rue du premier plan, 2 à 4 pour les ruelles. */
  n: number;
  id: string;
  nom: string;
  x0: number; x1: number; z0: number; z1: number;
  /** Place du rang : rectangle de son recul (devant, la rue elle-même). */
  place?: PlaceRang & { z0: number; z1: number };
}
export interface BandePlan { n: number; z0: number; z1: number; passages: [number, number][] }
/** Morceau de façade vu de face (le fond d'un rang) : z de son pied ; `place` pour le fond d'une place ; `flanc` pour les
 *  maisons des côtés d'une ruelle (sur sa ligne avant, au-delà de ses bouts). */
export interface FacadePlan { rang: number; x0: number; x1: number; z: number; place?: string; flanc?: true }
/** Mur vu de côté : x, longueur en z, côté peint (`est` = tourné vers +x) ; rôle dans la grammaire. */
export interface MurPlan { x: number; z0: number; z1: number; vers: 'est' | 'ouest'; role: 'passage' | 'place' | 'bout'; rang: number }
export interface PlanRangs {
  rangs: RangPlan[];
  bandes: BandePlan[];
  /** Fonds de chaque rang (façade avant de la bande qui suit, ou du fond du quartier), découpés aux passages et aux places. */
  facades: FacadePlan[];
  murs: MurPlan[];
  obstacles: Rect[];
  bounds: Rect;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Intervalle [a, b] privé des trous (intervalles), morceaux de plus de 1 cm. */
export function minus(a: number, b: number, holes: readonly (readonly [number, number])[]): [number, number][] {
  let out: [number, number][] = [[a, b]];
  for (const [h0, h1] of holes) {
    const next: [number, number][] = [];
    for (const [s0, s1] of out) {
      if (h1 <= s0 || h0 >= s1) { next.push([s0, s1]); continue; }
      if (h0 > s0) next.push([s0, h0]);
      if (h1 < s1) next.push([h1, s1]);
    }
    out = next;
  }
  return out.filter(([s0, s1]) => s1 - s0 > 0.01);
}

/** Contrôle pur d'un quartier en rangs : liste des écarts (vide si conforme). */
export function checkRangs(q: QuartierRangs): string[] {
  const out: string[] = [];
  const n = q.ruelles.length;
  if (q.bandes.length !== n) out.push(tr('{length} bandes pour {n} ruelles (une bande devant chaque ruelle)', { length: q.bandes.length, n }));
  if (n < 1 || n + 1 > RANGS.maxRangs) out.push(tr('{n} rangs (de 2 à {maxRangs})', { n: n + 1, maxRangs: RANGS.maxRangs }));
  if (q.decor.x0 > q.rang1.x0 || q.decor.x1 < q.rang1.x1) out.push(tr('décor des côtés plus étroit que le premier rang'));
  const rues = [{ id: tr('rang 1'), x0: q.rang1.x0, x1: q.rang1.x1 }, ...q.ruelles];
  q.bandes.forEach((b, i) => {
    if (b.profondeur < RANGS.bande[0] || b.profondeur > RANGS.bande[1]) out.push(tr('bande {n} : {profondeur} m de profondeur (de {v} à {v2})', { n: i + 1, profondeur: b.profondeur, v: RANGS.bande[0], v2: RANGS.bande[1] }));
    if (!b.passages.length) out.push(tr('bande {n} : aucun passage (le rang suivant serait inaccessible)', { n: i + 1 }));
    const front = rues[i]!;
    const back = rues[i + 1];
    for (const [a, c] of b.passages) {
      if (c - a < RANGS.passageMin) out.push(`bande ${i + 1} : passage [${a}, ${c}] de moins de ${RANGS.passageMin} m`);
      for (const r of [front, back]) if (r && (a < r.x0 + RANGS.marge || c > r.x1 - RANGS.marge)) out.push(`bande ${i + 1} : passage [${a}, ${c}] hors de ${r.id} [${r.x0}, ${r.x1}]`);
      const place = i > 0 ? q.ruelles[i - 1]?.place : undefined;
      if (place && a < place.x1 && c > place.x0) out.push(`bande ${i + 1} : passage [${a}, ${c}] dans le recul de ${place.id}`);
    }
    const prev = q.bandes[i - 1];
    if (prev) {
      for (const [a, c] of b.passages) for (const [d, e] of prev.passages) {
        if (Math.abs((a + c) / 2 - (d + e) / 2) < RANGS.decalage) out.push(tr('bandes {i} et {n} : passages alignés (axes à moins de {decalage} m)', { i, n: i + 1, decalage: RANGS.decalage }));
      }
    }
  });
  q.ruelles.forEach((r, i) => {
    if (r.profondeur < RANGS.ruelle[0] || r.profondeur > RANGS.ruelle[1]) out.push(tr('{id} : {profondeur} m de profondeur (de {v} à {v2})', { id: r.id, profondeur: r.profondeur, v: RANGS.ruelle[0], v2: RANGS.ruelle[1] }));
    if (r.x0 < q.rang1.x0 || r.x1 > q.rang1.x1 || r.x1 - r.x0 < RANGS.placeMin) out.push(tr('{id} : étendue [{x0}, {x1}] hors du quartier', { id: r.id, x0: r.x0, x1: r.x1 }));
    const p = r.place;
    if (!p) return;
    if (p.x0 < r.x0 || p.x1 > r.x1 || p.x1 - p.x0 < RANGS.placeMin) out.push(`${p.id} : largeur [${p.x0}, ${p.x1}] hors de ${r.id} ou de moins de ${RANGS.placeMin} m`);
    const behind = q.bandes[i + 1];
    if (behind && (p.recul <= 0 || p.recul > behind.profondeur - 1)) out.push(tr('{id} : recul de {recul} m (de 0 à {n} m, la bande qui suit garde une façade)', { id: p.id, recul: p.recul, n: behind.profondeur - 1 }));
    if (!behind && (p.recul <= 0 || p.recul > 12)) out.push(tr('{id} : recul de {recul} m (de 0 à 12 m au fond du quartier)', { id: p.id, recul: p.recul }));
  });
  return out;
}

/**
 * Plan d'un quartier en rangs (pur ; le contrôle `checkRangs` d'abord) : rues de chaque rang et leurs places, bandes et
 * passages, façades vues de face (fond de chaque rang, découpé aux passages et aux places), murs vus de côté (passages,
 * côtés des places, bouts des ruelles), obstacles et bornes du plan où l'on marche.
 */
export function planRangs(q: QuartierRangs): PlanRangs {
  const rangs: RangPlan[] = [{ n: 1, id: 'rang-1', nom: tr('rang 1'), x0: q.rang1.x0, x1: q.rang1.x1, z0: q.rang1.zFond, z1: q.rang1.zAvant }];
  const bandes: BandePlan[] = [];
  let z = q.rang1.zFond;
  q.bandes.forEach((b, i) => {
    bandes.push({ n: i + 1, z0: r3(z - b.profondeur), z1: z, passages: b.passages.map(([a, c]) => [a, c]) });
    z = r3(z - b.profondeur);
    const r = q.ruelles[i]!;
    const rz0 = r3(z - r.profondeur);
    rangs.push({ n: i + 2, id: r.id, nom: r.nom, x0: r.x0, x1: r.x1, z0: rz0, z1: z, ...(r.place ? { place: { ...r.place, z0: r3(rz0 - r.place.recul), z1: rz0 } } : {}) });
    z = rz0;
  });
  const last = rangs[rangs.length - 1]!;
  const zMin = last.place ? last.place.z0 : last.z0;
  const bounds: Rect = { x0: q.rang1.x0, z0: zMin, x1: q.rang1.x1, z1: q.rang1.zAvant };
  const facades: FacadePlan[] = [];
  const murs: MurPlan[] = [];
  const obstacles: Rect[] = [];
  const holeOf = (r: RangPlan) => (r.place ? [[r.place.x0, r.place.x1] as const] : []);
  rangs.forEach((r, i) => {
    // fond du rang : la façade avant de la bande qui suit (ou du fond du quartier), découpée aux passages et à la place
    const behind = bandes[i];
    const pass = behind ? behind.passages : [];
    for (const [a, c] of minus(q.decor.x0, q.decor.x1, [...pass, ...holeOf(r)])) facades.push({ rang: r.n, x0: a, x1: c, z: r.z0 });
    if (r.place) {
      facades.push({ rang: r.n, x0: r.place.x0, x1: r.place.x1, z: r.place.z0, place: r.place.id });
      murs.push({ x: r.place.x0, z0: r.place.z0, z1: r.place.z1, vers: 'est', role: 'place', rang: r.n });
      murs.push({ x: r.place.x1, z0: r.place.z0, z1: r.place.z1, vers: 'ouest', role: 'place', rang: r.n });
    }
    if (r.n > 1) {
      // flancs : au-delà des bouts de la ruelle, les maisons des côtés, de face sur sa ligne avant
      for (const [a, c] of minus(q.decor.x0, q.decor.x1, [[r.x0, r.x1]])) facades.push({ rang: r.n, x0: a, x1: c, z: r.z1, flanc: true });
      // bouts de la ruelle : fermés par un mur, le décor continue au-delà (obstacles jusqu'aux bornes)
      murs.push({ x: r.x0, z0: r.z0, z1: r.z1, vers: 'est', role: 'bout', rang: r.n });
      murs.push({ x: r.x1, z0: r.z0, z1: r.z1, vers: 'ouest', role: 'bout', rang: r.n });
      if (r.x0 > bounds.x0) obstacles.push({ x0: bounds.x0, z0: r.z0, x1: r.x0, z1: r.z1 });
      if (r.x1 < bounds.x1) obstacles.push({ x0: r.x1, z0: r.z0, x1: bounds.x1, z1: r.z1 });
    }
    // la bande derrière le rang : blocs entre les passages, moins le recul de la place (qui garde sa façade au fond)
    const zb0 = behind ? behind.z0 : zMin;
    for (const [a, c] of minus(bounds.x0, bounds.x1, [...pass, ...holeOf(r)])) if (r.z0 - zb0 > 0.01) obstacles.push({ x0: a, z0: zb0, x1: c, z1: r.z0 });
    if (r.place && r.place.z0 - zb0 > 0.01) obstacles.push({ x0: r.place.x0, z0: zb0, x1: r.place.x1, z1: r.place.z0 });
    if (behind) for (const [a, c] of behind.passages) {
      murs.push({ x: a, z0: behind.z0, z1: behind.z1, vers: 'est', role: 'passage', rang: r.n });
      murs.push({ x: c, z0: behind.z0, z1: behind.z1, vers: 'ouest', role: 'passage', rang: r.n });
    }
  });
  return { rangs, bandes, facades, murs, obstacles, bounds };
}

/** Rang (1 à 4) où se trouve un point du plan, ou 0 hors des rues (dans un passage, une place compte pour son rang). */
export function rangAt(plan: PlanRangs, p: { x: number; z: number }): number {
  for (const r of plan.rangs) {
    if (p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) return r.n;
    const pl = r.place;
    if (pl && p.x >= pl.x0 && p.x <= pl.x1 && p.z >= pl.z0 && p.z <= pl.z1) return r.n;
  }
  return 0;
}

/** Îlot d'un quartier en rangs : le plan de la grammaire, plus ce que l'îlot pose lui-même (accessoires, personnages). */
export function ilotRangs(plan: PlanRangs, base: Omit<Ilot, 'bounds'>): Ilot {
  return { ...base, bounds: plan.bounds, rects: [...plan.obstacles, ...base.rects] };
}

/**
 * Zones « info » des spots d'un quartier en rangs : chaque place (son recul) et le cœur (le dernier rang, dans `coeur`) ;
 * leur cible est l'identifiant de la place ou du rang.
 */
export function spotsRangs(plan: PlanRangs, coeur: Rect): Zone[] {
  return plan.rangs.flatMap((r): Zone[] => {
    if (r.place) return [{ id: r.place.id, kind: 'info', label: capital(r.place.nom), target: r.place.id, area: { x0: r.place.x0, z0: r.place.z0, x1: r.place.x1, z1: r.place.z1 } }];
    if (r.n === plan.rangs.length) return [{ id: r.id, kind: 'info', label: capital(r.nom), target: r.id, area: coeur }];
    return [];
  });
}

/**
 * Mobilier d'un quartier en rangs (même place au monde et dans le manifeste de son diorama, que l'outil d'assemblage lit
 * dans le code du jeu) : objet d'une planche (`source: 'kit'`, `objet` : son nom dans la planche, `echelle` : sa taille
 * propre), ou morceau de la bande du pied des façades du Quai (`source: 'pied'`, x de la source au monde, avant écart).
 * `x`, `z` : pied du meuble au monde ; `rect` : obstacle (null : l'îlot pose le sien, un disque par exemple).
 */
export interface MeubleRang { id: string; source: 'pied' | 'kit'; src?: readonly [number, number]; objet?: string; echelle?: number; x: number; z: number; rect: Rect | null }
export const meuble = (id: string, src: readonly [number, number], x: number, z: number, w: number, d: number): MeubleRang => ({ id, source: 'pied', src, x, z, rect: { x0: x - w / 2, z0: z - d, x1: x + w / 2, z1: z } });
export const objet = (id: string, nom: string, x: number, z: number, w: number, d: number): MeubleRang => ({ id, source: 'kit', objet: nom, x, z, rect: { x0: x - w / 2, z0: z - d, x1: x + w / 2, z1: z } });

/**
 * Balise d'un passage (passe 67, demande du responsable : « des effets visuels indicatifs pour les chemins ruelles qui
 * permettent d'aller et revenir vers chaque rang ») : une lueur au sol à chaque bouche d'un passage, des chevrons qui
 * filent vers le rang où il mène (`sens` −1 : vers le fond, +1 : vers l'avant), et le nom de ce rang (zone « info »).
 */
export interface Balise { id: string; x: number; z: number; largeur: number; sens: -1 | 1; vers: number; label: string }

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Balises de tous les passages : à l'avant (vers le rang suivant) et à l'arrière (retour au rang précédent). */
export function balisesRangs(plan: PlanRangs, nomRang1: string): Balise[] {
  const nom = (n: number) => (n === 1 ? nomRang1 : plan.rangs[n - 1]!.nom);
  return plan.bandes.flatMap((b) => b.passages.flatMap(([a, c], i): Balise[] => [
    { id: `balise-${b.n}-${i + 1}-avant`, x: r3((a + c) / 2), z: r3(b.z1 + 0.9), largeur: r3(c - a), sens: -1, vers: b.n + 1, label: `${capital(tr('vers {nom}', { nom: nom(b.n + 1) }))}` },
    { id: `balise-${b.n}-${i + 1}-retour`, x: r3((a + c) / 2), z: r3(b.z0 - 0.9), largeur: r3(c - a), sens: 1, vers: b.n, label: tr('Retour vers {nom}', { nom: nom(b.n) }) },
  ]));
}

/** Zones « info » des bouches des passages : le nom du rang où l'on va (bulle en approchant ; aucun dialogue). */
export const zonesBalises = (balises: readonly Balise[]): Zone[] => balises.map((b): Zone => ({ id: b.id, kind: 'info', label: b.label, target: `rang-${b.vers}`, area: { x0: b.x - b.largeur / 2 + 0.2, z0: b.z - 0.7, x1: b.x + b.largeur / 2 - 0.2, z1: b.z + 0.7 } }));

/**
 * Chemin lumineux (passe 68 ; le responsable : « non pas des flèches de direction, soyons plus optimistes : des chemins
 * subtilement lumineux afin de connaître notre chemin ») : segments au sol qui relient les rangs, sans sens marqué : au
 * travers de chaque passage (de 2,2 m devant sa bouche à 2,2 m derrière), puis, dans chaque ruelle, de chaque arrivée à
 * chaque départ vers le rang suivant, et du dernier passage au cœur du quartier.
 */
export interface CheminSegment { x0: number; z0: number; x1: number; z1: number }

export function cheminsRangs(plan: PlanRangs, coeur?: { x: number; z: number }): CheminSegment[] {
  const out: CheminSegment[] = [];
  const entree = (b: BandePlan) => r3(b.z1 + 2.2);
  const sortie = (b: BandePlan) => r3(b.z0 - 2.2);
  const milieu = ([a, c]: [number, number]) => r3((a + c) / 2);
  plan.bandes.forEach((b, i) => {
    for (const p of b.passages) out.push({ x0: milieu(p), z0: entree(b), x1: milieu(p), z1: sortie(b) });
    const next = plan.bandes[i + 1];
    const departs = next ? next.passages.map((p) => ({ x: milieu(p), z: entree(next) })) : coeur ? [coeur] : [];
    for (const p of b.passages) for (const q of departs) out.push({ x0: milieu(p), z0: sortie(b), x1: q.x, z1: q.z });
  });
  return out;
}

/**
 * Chemin lumineux du rang 1 (demande du responsable, 2026-10-26 : « des chemins lumineux pour les premiers rangs de
 * scènes afin qu'ils soient cohérents à nos autres rangs ») : comme dans les ruelles, de chaque arrivée à chaque départ :
 * une ligne qui relie, d'ouest en est, les points du rang 1 où l'on arrive ou d'où l'on part (devant les sorties et les
 * portes : leurs points d'apparition) et les bouches des passages de la première bande (là où commencent les chemins des
 * rangs, `cheminsRangs`). Deux points à moins de 1,5 m n'en font qu'un.
 */
export function cheminsRang1(plan: PlanRangs, ilot: Pick<Ilot, 'zones' | 'spawns' | 'rects' | 'discs'>): CheminSegment[] {
  const b = plan.bandes[0];
  if (!b) return [];
  const r1 = plan.rangs[0]!;
  const dedans = (p: { x: number; z: number }) => p.x >= r1.x0 && p.x <= r1.x1 && p.z >= r1.z0 && p.z <= r1.z1;
  const pts: { x: number; z: number }[] = [];
  const ajouter = (p: { x: number; z: number }) => { if (dedans(p) && !pts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.5)) pts.push({ x: r3(p.x), z: r3(p.z) }); };
  for (const [a, c] of b.passages) ajouter({ x: (a + c) / 2, z: b.z1 + 2.2 });
  for (const z of ilot.zones) if (z.kind === 'sortie' || z.kind === 'porte') { const s = ilot.spawns[z.id]; if (s) ajouter(s); }
  const sp = ilot.spawns.arrivee;
  if (sp) ajouter(sp);
  pts.sort((p, q) => p.x - q.x);
  const libre = (a: { x: number; z: number }, c: { x: number; z: number }) => {
    const L = Math.hypot(c.x - a.x, c.z - a.z);
    for (let t = 0; t <= L; t += 0.2) {
      const p = L ? { x: a.x + ((c.x - a.x) * t) / L, z: a.z + ((c.z - a.z) * t) / L } : a;
      if (ilot.rects.some((q) => p.x > q.x0 - 0.15 && p.x < q.x1 + 0.15 && p.z > q.z0 - 0.15 && p.z < q.z1 + 0.15)) return false;
      if (ilot.discs.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < d.r + 0.15)) return false;
    }
    return true;
  };
  const out: CheminSegment[] = [];
  // un tronçon droit ; s'il traverserait un obstacle (fontaine, étal, borne), un point de détour à hauteur de l'obstacle,
  // de préférence devant lui (côté caméra : un accessoire ne cache jamais le sol qui est devant lui)
  const troncon = (a: { x: number; z: number }, c: { x: number; z: number }) => {
    if (Math.hypot(c.x - a.x, c.z - a.z) < 0.05) return;
    if (libre(a, c)) { out.push({ x0: a.x, z0: a.z, x1: c.x, z1: c.z }); return; }
    const L = Math.hypot(c.x - a.x, c.z - a.z);
    let tm = L / 2;
    for (let t = 0; t <= L; t += 0.2) if (!libre(a, { x: a.x + ((c.x - a.x) * Math.min(L, t + 0.2)) / L, z: a.z + ((c.z - a.z) * Math.min(L, t + 0.2)) / L })) { tm = Math.min(L, t + 1); break; }
    const xm = a.x + ((c.x - a.x) * tm) / L;
    const zm = a.z + ((c.z - a.z) * tm) / L;
    const w = [1, 1.5, 2, 2.5, 3, -1, -1.5, -2, -2.5, -3].map((d) => ({ x: r3(xm), z: r3(zm + d) })).find((q) => dedans(q) && libre(a, q) && libre(q, c));
    if (w) out.push({ x0: a.x, z0: a.z, x1: w.x, z1: w.z }, { x0: w.x, z0: w.z, x1: c.x, z1: c.z });
    else out.push({ x0: a.x, z0: a.z, x1: c.x, z1: c.z });
  };
  // d'un point au suivant : tout droit s'ils sont presque alignés ; sinon un coude pris du côté de la caméra (le devant
  // de la rue, où l'on marche, puis la montée vers le passage ou la porte), jamais une diagonale derrière le décor
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const c = pts[i]!;
    if (Math.abs(c.z - a.z) < 0.8 || Math.abs(c.x - a.x) < 0.8) { troncon(a, c); continue; }
    const coude = a.z > c.z ? { x: c.x, z: a.z } : { x: a.x, z: c.z };
    troncon(a, coude);
    troncon(coude, c);
  }
  return out;
}
