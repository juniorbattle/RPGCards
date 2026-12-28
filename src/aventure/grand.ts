/**
 * Passe 259 — l'écran titre et les fenêtres suivent la taille de l'écran, comme la carte (`--u`, carteStyles.ts) : dessinés pour
 * 1280 × 720, ils gardaient leur taille en pixels et flottaient, petits, au milieu du noir en 1920 × 1080. Le facteur est posé sur
 * la racine (`--ag`, classe `lqv-grand`) ; les feuilles de style s'en servent en `zoom`. À 1280 × 720 et moins : rien ne change.
 */

/** Le dessin d'origine, et le plus grand facteur (2560 × 1440). */
const BASE = { l: 1280, h: 720 } as const;
const MAX = 2;
/** Une fenêtre longue rétrécit pour tenir sans défiler, mais pas sous ce facteur : au-delà, elle défile. */
const PLANCHER = 1.15;

/** Permis par l'adresse ? `?grand=0` le coupe ; en QA (`?qa=1`), seulement avec `?grand=1`. */
export function grandPermis(search: string): boolean {
  const q = new URLSearchParams(search);
  if (q.get('grand') === '0') return false;
  return q.get('qa') !== '1' || q.get('grand') === '1';
}

const arrondi = (x: number): number => Math.floor(x * 100) / 100;

/** De combien agrandir pour un écran de `l` × `h` pixels. */
export function facteurEcran(l: number, h: number): number {
  return arrondi(Math.min(MAX, Math.max(1, Math.min(l / BASE.l, h / BASE.h))));
}

/** Facteur d'une fenêtre haute de `contenu` pixels (sans agrandissement) quand `place` pixels sont libres. */
export function facteurFenetre(ag: number, contenu: number, place: number): number {
  if (contenu <= 0) return ag;
  return Math.min(ag, Math.max(PLANCHER, arrondi(place / contenu)));
}

/** Une fenêtre qui vient de s'ouvrir : sa hauteur réelle décide de son facteur (`--fen`). Sans effet si l'agrandissement est coupé. */
export function ajusterFenetre(panneau: HTMLElement): void {
  const racine = document.documentElement;
  if (!racine.classList.contains('lqv-grand') || panneau.classList.contains('av-ecran')) return;
  const ag = Number(racine.style.getPropertyValue('--ag')) || 1;
  const contenu = panneau.scrollHeight + panneau.offsetHeight - panneau.clientHeight;
  panneau.style.setProperty('--fen', String(facteurFenetre(ag, contenu, window.innerHeight - 24)));
}

/** À poser une fois au démarrage ; suit les changements de taille de la fenêtre du navigateur. */
export function installerGrand(search: string): void {
  if (!grandPermis(search)) return;
  const racine = document.documentElement;
  const poser = (): void => {
    const ag = facteurEcran(window.innerWidth, window.innerHeight);
    racine.style.setProperty('--ag', String(ag));
    racine.classList.toggle('lqv-grand', ag > 1);
    for (const f of document.querySelectorAll<HTMLElement>('.av-confirm')) { f.style.removeProperty('--fen'); ajusterFenetre(f); }
  };
  poser();
  window.addEventListener('resize', poser);
}
