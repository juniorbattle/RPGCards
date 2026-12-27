/**
 * M20 (ADR 054) — la fin d'un duel : ce qui est permis, et la géométrie du coup final. Module PUR (aucun DOM) : la carte
 * vaincue se fend depuis le point d'impact, puis se sépare en éclats qui la recouvrent exactement ; les fentes dessinées
 * pendant l'arrêt sur image sont les bords mêmes de ces éclats. Même carte et même tour : mêmes éclats (captures, QA).
 */

/** Permise par l'adresse ? `?finale=0` la coupe ; en QA (`?qa=1`), seulement avec `?finale=1` ; jamais en image figée. */
export function finalePermise(search: string): boolean {
  const q = new URLSearchParams(search);
  if (q.get('finale') === '0' || q.get('freeze') === '1') return false;
  if (q.get('qa') === '1') return q.get('finale') === '1';
  return true;
}

/** Les temps de la fin (ms, au rythme normal) : l'arrêt sur image, la séparation, puis la tenue de la carte gagnante. */
export const TEMPS_FINALE = {
  /** L'arrêt sur image : le coup, le chiffre, les fentes qui courent. */
  arret: 420,
  /** Les éclats qui s'envolent. */
  eclats: 1500,
  /** Du coup à la victoire annoncée (son, or dans la salle, rival abattu). */
  coup: 1750,
  /** La victoire tenue, avant le noir. */
  tenue: 1250,
  /** Les temps sans image entre les deux (cartes consommées, défausses) : rien à montrer, on ne s'y arrête pas. */
  muet: 40,
  /** Le coup final a déjà tenu son image : le noir suit presque tout de suite. */
  avantNoir: 60,
  /** Le mot du résultat, lu avant que la carte gagnée n'arrive. */
  avantCarte: 2500,
} as const;

export type Point = readonly [number, number];

export interface Eclat {
  /** Contour dans la carte, en fractions de sa largeur et de sa hauteur (0 à 1). */
  contour: Point[];
  /** Centre de l'éclat, mêmes fractions. */
  centre: Point;
  /** Part de la surface de la carte. */
  aire: number;
  /** Direction de fuite depuis le point d'impact (unités : largeur de carte), rotation totale (degrés) et axe. */
  fuite: Point;
  tour: number;
  axe: readonly [number, number, number];
}

export interface Bris {
  impact: Point;
  eclats: Eclat[];
  /** Les fentes, du point d'impact vers les bords (lignes brisées, mêmes fractions). */
  fentes: Point[][];
}

const aireDe = (p: readonly Point[]): number => {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i]!; const b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
};

/** Le contour ramené dans la carte (Sutherland-Hodgman, quatre bords). */
function rogner(contour: readonly Point[]): Point[] {
  let p = [...contour];
  for (const [axe, borne, sens] of [[0, 0, 1], [0, 1, -1], [1, 0, 1], [1, 1, -1]] as const) {
    const dedans = (q: Point) => (q[axe] - borne) * sens >= -1e-9;
    const out: Point[] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i]!;
      const b = p[(i + 1) % p.length]!;
      if (dedans(a)) out.push(a);
      if (dedans(a) !== dedans(b)) {
        const k = (borne - a[axe]) / (b[axe] - a[axe]);
        out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      }
    }
    p = out;
  }
  return p;
}

/**
 * La carte brisée : `rayons` fentes partent de l'impact, coupées par deux anneaux irréguliers. `hauteur` est le rapport
 * hauteur sur largeur de la carte (les distances se comptent en largeurs) ; `sens` est le côté d'où vient le coup
 * (+1 : de la gauche, les éclats partent à droite ; -1 : l'inverse).
 */
export function briserCarte(rng: () => number, sens: 1 | -1, rayons = 9, hauteur = 1.4): Bris {
  const ix = 0.5 - sens * (0.04 + rng() * 0.12);
  const iy = 0.42 + rng() * 0.16;
  const base = rng() * Math.PI * 2;
  const angles = Array.from({ length: rayons }, (_, i) => base + ((i + (rng() - 0.5) * 0.55) * Math.PI * 2) / rayons);
  const pt = (a: number, r: number): Point => [ix + Math.cos(a) * r, iy + (Math.sin(a) * r) / hauteur];
  // un rayon qui se casse un peu à chaque anneau : des bords d'éclat, pas des parts de gâteau
  const noeuds = angles.map((a) => [pt(a + (rng() - 0.5) * 0.16, 0.2 + rng() * 0.12), pt(a + (rng() - 0.5) * 0.14, 0.52 + rng() * 0.16), pt(a, 2.4)] as const);
  const impact: Point = [ix, iy];
  const eclats: Eclat[] = [];
  const poser = (brut: Point[]) => {
    const contour = rogner(brut);
    const aire = contour.length > 2 ? aireDe(contour) : 0;
    if (aire < 1e-5) return;
    const centre: Point = [contour.reduce((s, q) => s + q[0], 0) / contour.length, contour.reduce((s, q) => s + q[1], 0) / contour.length];
    const dx = centre[0] - ix;
    const dy = (centre[1] - iy) * hauteur;
    const d = Math.hypot(dx, dy) || 1;
    const elan = 0.55 + rng() * 0.75;
    eclats.push({
      contour, centre, aire,
      fuite: [(dx / d) * elan + sens * (0.35 + rng() * 0.45), (dy / d) * elan * 0.8 - 0.25 - rng() * 0.35],
      tour: (rng() < 0.5 ? -1 : 1) * (90 + rng() * 260),
      axe: [rng() * 2 - 1, rng() * 2 - 1, 0.35 + rng() * 0.65],
    });
  };
  for (let i = 0; i < rayons; i++) {
    const a = noeuds[i]!;
    const b = noeuds[(i + 1) % rayons]!;
    poser([impact, a[0], b[0]]);
    poser([a[0], a[1], b[1], b[0]]);
    poser([a[1], a[2], b[2], b[1]]);
  }
  const fentes: Point[][] = noeuds.map((n) => [impact, n[0], n[1], n[2]]);
  // les anneaux : des bouts d'arc entre deux rayons, un sur deux (une toile entière ferait un dessin, pas une cassure)
  for (let i = 0; i < rayons; i++) { const n = noeuds[i]!; const m = noeuds[(i + 1) % rayons]!; if (i % 2 === 0) fentes.push([n[0], m[0]]); else fentes.push([n[1], m[1]]); }
  return { impact, eclats, fentes };
}

/** Le vol d'un éclat à l'instant `k` (0 à 1), en largeurs de carte : la secousse d'abord, puis l'élan qui s'use et la chute. */
export function volEclat(e: Eclat, k: number): { x: number; y: number; tour: number; opacite: number } {
  const elan = 1 - (1 - k) ** 2.2;
  return { x: e.fuite[0] * elan * 1.5, y: e.fuite[1] * elan * 1.3 + 2.1 * k * k, tour: e.tour * (0.25 * elan + 0.75 * k), opacite: k < 0.62 ? 1 : Math.max(0, 1 - (k - 0.62) / 0.38) };
}
