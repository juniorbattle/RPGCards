/**
 * M20 (ADR 054) — une poussière de lumière en 2D, au-dessus de la salle : l'or qui monte après une victoire, la cendre qui
 * tombe après une défaite, une gerbe au moment d'un éclat. Une seule toile, dessinée à demi-résolution (des points
 * doux : la finesse ne se verrait pas), peinte seulement tant qu'elle est dans la page. Jamais en mouvement réduit :
 * l'appelant ne la crée pas.
 */
export type GenrePoussiere = 'or' | 'cendre';

interface Grain { x: number; y: number; vx: number; vy: number; r: number; vie: number; age: number; phase: number; teinte: number; libre: boolean }

const ECHELLE = 0.5;
/** Images de grain partagées par couleur : un halo doux à cœur clair. */
const IMAGES = new Map<string, HTMLCanvasElement>();
function image(couleur: string): HTMLCanvasElement {
  let c = IMAGES.get(couleur);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, couleur);
  g.addColorStop(0.5, `${couleur}55`);
  g.addColorStop(1, `${couleur}00`);
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  IMAGES.set(couleur, c);
  return c;
}

export class Poussiere {
  readonly el: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private grains: Grain[] = [];
  private raf = 0;
  private avant = 0;
  private vue = false;
  private taille = { w: 0, h: 0 };

  /** `nombre` : grains en permanence (0 : seulement les gerbes) ; `couleurs` : six chiffres hexadécimaux. */
  constructor(private readonly genre: GenrePoussiere, private readonly couleurs: readonly string[], private nombre: number, classe = 'poussiere') {
    this.el = document.createElement('canvas');
    this.el.className = classe;
    this.el.setAttribute('aria-hidden', 'true');
    this.ctx = this.el.getContext('2d');
    if (this.ctx) this.raf = requestAnimationFrame((t) => this.image(t));
  }

  private mesurer(): void {
    const w = Math.round(this.el.clientWidth * ECHELLE);
    const h = Math.round(this.el.clientHeight * ECHELLE);
    if (w === this.taille.w && h === this.taille.h) return;
    this.taille = { w, h };
    this.el.width = Math.max(1, w);
    this.el.height = Math.max(1, h);
  }

  private naitre(partout: boolean): Grain {
    const { w, h } = this.taille;
    const or = this.genre === 'or';
    const y = partout ? Math.random() * h : or ? h + 8 : -8;
    return {
      x: Math.random() * w, y, vx: (Math.random() - 0.5) * 7, vy: (or ? -1 : 1) * (9 + Math.random() * 20) * (or ? 1 : 0.75),
      r: or ? 1.6 + Math.random() * 3.2 : 1.2 + Math.random() * 2.4, vie: 6 + Math.random() * 7, age: partout ? Math.random() * 5 : 0, phase: Math.random() * 6.3,
      teinte: Math.floor(Math.random() * this.couleurs.length), libre: true,
    };
  }

  /** Une gerbe depuis un point de l'écran (pixels de la page) ; `force` en pixels par seconde. */
  gerbe(x: number, y: number, n: number, force: number): void {
    if (!this.ctx) return;
    this.mesurer();
    const b = this.el.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = force * ECHELLE * (0.25 + Math.random() ** 1.6 * 0.95);
      this.grains.push({
        // déjà un peu écartés : une gerbe, pas une tache blanche au premier instant
        x: (x - b.left) * ECHELLE + Math.cos(a) * v * 0.09, y: (y - b.top) * ECHELLE + Math.sin(a) * v * 0.09, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85 - force * ECHELLE * 0.12,
        r: 1.4 + Math.random() * 3.4, vie: 0.7 + Math.random() * 1.1, age: 0, phase: Math.random() * 6.3, teinte: Math.floor(Math.random() * this.couleurs.length), libre: false,
      });
    }
  }

  /** Des grains qui se renouvellent, à partir de maintenant : ils entrent par le bord (l'or d'en bas, la cendre d'en haut). */
  semer(n: number): void {
    this.nombre += n;
    if (!this.vue) return;
    this.mesurer();
    for (let i = 0; i < n; i++) { const g = this.naitre(false); g.y += (this.genre === 'or' ? 1 : -1) * Math.random() * this.taille.h * 0.5; g.vy *= 1.8; this.grains.push(g); }
  }

  arreter(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.grains = [];
    this.el.remove();
  }

  private image(t: number): void {
    const x = this.ctx!;
    // retirée de la page : la boucle s'arrête d'elle-même
    if (!this.el.isConnected) { if (this.vue) { this.raf = 0; return; } this.raf = requestAnimationFrame((u) => this.image(u)); return; }
    const dt = this.avant ? Math.min(0.05, (t - this.avant) / 1000) : 0.016;
    this.avant = t;
    this.mesurer();
    if (!this.vue) { this.vue = true; for (let i = 0; i < this.nombre; i++) this.grains.push(this.naitre(true)); }
    const { w, h } = this.taille;
    x.clearRect(0, 0, w, h);
    x.globalCompositeOperation = this.genre === 'or' ? 'lighter' : 'source-over';
    const garde: Grain[] = [];
    for (const g of this.grains) {
      g.age += dt;
      if (g.libre) {
        g.x += (g.vx + Math.sin(g.age * 1.3 + g.phase) * 7) * dt;
        g.y += g.vy * dt;
        if (g.age > g.vie || (this.genre === 'or' ? g.y < -12 : g.y > h + 12)) { garde.push(this.naitre(false)); continue; }
      } else {
        const f = Math.exp(-2.6 * dt);
        g.vx *= f;
        g.vy = g.vy * f + 46 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.age > g.vie) continue;
      }
      const k = g.age / g.vie;
      const scintille = 0.72 + 0.28 * Math.sin(g.age * 5 + g.phase);
      x.globalAlpha = Math.max(0, Math.min(1, (g.libre ? Math.min(1, g.age * 1.4) : 1) * (1 - k ** 3) * scintille * (this.genre === 'or' ? 0.85 : 0.5)));
      const r = g.r * (g.libre ? 1 : 1 - k * 0.5);
      x.drawImage(image(this.couleurs[g.teinte]!), g.x - r * 2, g.y - r * 2, r * 4, r * 4);
      garde.push(g);
    }
    x.globalAlpha = 1;
    this.grains = garde;
    this.raf = requestAnimationFrame((u) => this.image(u));
  }
}
