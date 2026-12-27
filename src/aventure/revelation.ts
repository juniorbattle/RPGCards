/**
 * M20 (ADR 054) — la fin d'un duel de l'aventure : le mot du résultat, son décor de lumière ou de cendre, et la carte gagnée
 * montrée en grand. Le rival fait glisser sa carte, face cachée ; elle se charge, se retourne dans la lumière de sa famille,
 * dit son nom et ce qu'elle fait, puis va se ranger dans la case « Entre au registre » du résultat.
 *
 * Le premier clic (Espace, Entrée, manette) finit l'animation, le suivant range la carte : rien ne s'enchaîne tout seul.
 * Une carte que le joueur vient de choisir n'est pas révélée une seconde fois. Mouvement réduit : la carte paraît de
 * face, en fondu. L'écriture au registre a déjà eu lieu (`finDuel`) : passer ne perd rien.
 */
import { cardArtGrande } from '../art/cardArt';
import { paletteOf, RARITY_FRAME } from '../art/palette';
import { CATALOG, EFFECTS } from '../game/catalog/cards';
import { EFFECT_SUMMARY } from '../game/catalog/cardText';
import { nomTechnique, TECHNIQUES, type TechniqueId } from '../game/catalog/techniques';
import { backEl, cardEl } from '../presentation/cardView';
import { h } from '../presentation/dom';
import { rayonsEl } from '../presentation/lumiere';
import { Poussiere } from '../presentation/poussiere';
import { tr } from '../i18n';
import type { Gain } from './registre';
import { sceauEnGrand } from './sceauGrand';

/** Au-delà, ce n'est plus une carte gagnée mais un paquet (cartes de base, titre) : la grille du résultat suffit. */
export const REVELEES_MAX = 3;

export interface Revelee { genre: 'carte' | 'technique'; id: string }

/** Ce qui se révèle en grand, dans l'ordre (la Signature en dernier) ; vide si le gain est un paquet. Pur. */
export function aReveler(gains: readonly Gain[]): Revelee[] {
  if (gains.some((g) => g.kind === 'neutres' || g.kind === 'basics')) return [];
  const de = (kind: Gain['kind'], genre: Revelee['genre']) => gains.filter((g) => g.kind === kind).flatMap((g) => g.items.map((id) => ({ genre, id })));
  const tout = [...de('variante', 'carte'), ...de('technique', 'technique'), ...de('signature', 'carte')];
  return tout.length <= REVELEES_MAX ? tout : [];
}

const OR = '#ffd98a';
/** La charge avant de se retourner (ms) : plus la carte est rare, plus elle se fait attendre. */
const CHARGE = { Basic: 260, Uncommon: 340, Rare: 520, Epic: 700, Legendary: 860, Signature: 980 } as const;

interface Fiche { nom: string; nature: string; texte: string; rarete: string; gemme: string; couleur: string; charge: number; face: HTMLElement }

/** La face d'une carte montrée en grand : illustration repeinte à sa taille (pas d'agrandissement flou). */
export function carteEnGrand(defId: string, artSeed: number): HTMLElement {
  const el = cardEl(defId, { artSeed, tag: 'div' });
  const c = cardArtGrande(defId, artSeed);
  c.className = 'art';
  el.querySelector('img.art')?.replaceWith(c);
  return el;
}

function ficheDe(r: Revelee, artSeed: number): Fiche {
  if (r.genre === 'technique') {
    const id = r.id as TechniqueId;
    return {
      nom: nomTechnique(id), nature: tr('Technique'), texte: TECHNIQUES[id].text, rarete: tr('Sceau'), gemme: OR, couleur: OR, charge: CHARGE.Epic,
      face: sceauEnGrand(id),
    };
  }
  const d = CATALOG[r.id]!;
  return {
    // le nom de la variante en grand (c'est lui qu'on gagne) ; la carte de base est écrite au-dessous
    nom: d.effect && !d.signature ? EFFECTS[d.effect].name : d.name, nature: d.signature && d.effect ? EFFECTS[d.effect].name : d.name, texte: d.effect ? EFFECT_SUMMARY[d.effect] : '', rarete: RARITY_FRAME[d.rarity].label, gemme: RARITY_FRAME[d.rarity].b,
    couleur: paletteOf(d.family).glow, charge: CHARGE[d.rarity], face: carteEnGrand(r.id, artSeed),
  };
}

export interface RevelationDeps {
  hote: HTMLElement;
  cartes: readonly Revelee[];
  artSeed: number;
  sansMouvement: boolean;
  /** La case du résultat où la dernière carte va se ranger. */
  cible: () => HTMLElement | null;
  /** La carte se retourne (son). */
  onRetourne: (r: Revelee) => void;
  /** La dernière carte part vers sa case : le bilan peut paraître. */
  onRange: () => void;
  /** Rangée : l'écran du résultat reprend la main. */
  onFini: () => void;
}

const DOUX = 'cubic-bezier(.16,.84,.28,1)';

export class Revelation {
  private el: HTMLElement | null = null;
  private i = 0;
  private anims: Animation[] = [];
  private minuteries: number[] = [];
  private poussiere: Poussiere | null = null;
  private etat: 'vient' | 'tenue' | 'part' = 'vient';
  private retourne: (() => void) | null = null;
  private readonly fiches: Fiche[];

  /** Les faces sont peintes ici (l'appelant le fait sous le noir) ; rien ne paraît avant `lancer`. */
  constructor(private readonly o: RevelationDeps) {
    this.fiches = o.cartes.map((r) => ficheDe(r, o.artSeed));
  }

  lancer(): void { if (!this.el) this.montrer(); }

  /** L'écran s'en va : tout s'arrête, rien n'est rappelé. */
  arreter(): void {
    this.vider();
    this.poussiere?.arreter();
    this.poussiere = null;
    this.el?.remove();
    this.el = null;
    this.etat = 'part';
  }

  private vider(): void {
    for (const m of this.minuteries) window.clearTimeout(m);
    this.minuteries = [];
    for (const a of this.anims) a.cancel();
    this.anims = [];
  }

  private anim(el: Element, kf: Keyframe[], duration: number, delay = 0, easing = DOUX): Animation {
    const a = el.animate(kf, { duration, delay, easing, fill: 'both' });
    this.anims.push(a);
    return a;
  }

  private dans(ms: number, f: () => void): void { this.minuteries.push(window.setTimeout(f, ms)); }

  private montrer(): void {
    const f = this.fiches[this.i]!;
    const r = this.o.cartes[this.i]!;
    const derniere = this.i === this.fiches.length - 1;
    this.vider();
    this.poussiere?.arreter();
    const avant = this.el;
    const lustre = h('i', { class: 'rev-lustre', 'aria-hidden': 'true' });
    f.face.append(lustre);
    const dos = h('div', { class: 'rev-face dos', 'aria-hidden': 'true' }, backEl(this.o.artSeed));
    const face = h('div', { class: 'rev-face devant' }, f.face);
    const carte = h('div', { class: 'rev-carte' }, dos, face);
    const incline = h('div', { class: 'rev-incline' }, carte);
    const scene = h('div', { class: 'rev-scene' }, incline);
    const nuit = h('div', { class: 'rev-nuit' });
    const rais = rayonsEl(f.couleur, 26, 31, 'rais rev-rais');
    const halo = h('div', { class: 'rev-halo' });
    const onde = h('div', { class: 'rev-onde' });
    const eclair = h('div', { class: 'rev-eclair' });
    const sur = h('p', { class: 'rev-sur' }, r.genre === 'technique' ? tr('Technique gagnée') : tr('Carte gagnée'));
    const nom = h('h2', { class: 'rev-nom', id: 'rev-nom' }, f.nom);
    const nature = h('p', { class: 'rev-nature' }, h('b', null, f.nature), h('span', { class: 'rev-rarete' }, h('i', { 'aria-hidden': 'true' }), f.rarete));
    const texte = h('p', { class: 'rev-effet' }, f.texte);
    const suite = h('button', { class: 'av-btn primary rev-suite', type: 'button', 'data-key': 'av-rev-suite' }, h('b', null, derniere ? tr('Ajouter au registre') : tr('Carte suivante')));
    const el = h('div', { class: 'av-revelation', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rev-nom', 'data-key': 'av-revelation', style: `--revc:${f.couleur};--gemme:${f.gemme}` },
      nuit, rais, halo, scene, onde, eclair, h('div', { class: 'rev-texte' }, nom, nature, texte), sur, suite);
    // un seul écouteur : le clic du bouton remonte ; il finit l'animation d'abord, range la carte ensuite
    el.addEventListener('click', () => this.avancer());
    el.addEventListener('pointermove', (e) => {
      if (this.etat !== 'tenue' || this.o.sansMouvement || e.pointerType === 'touch') return;
      const b = scene.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / b.width));
      const y = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / b.height));
      incline.style.transform = `rotateY(${(x * 13).toFixed(1)}deg) rotateX(${(-y * 10).toFixed(1)}deg)`;
    });
    this.el = el;
    this.etat = 'vient';
    this.o.hote.append(el);
    avant?.remove();
    suite.focus({ preventScroll: true });

    if (this.o.sansMouvement) {
      carte.style.transform = 'rotateY(180deg)';
      this.o.onRetourne(r);
      el.classList.add('tenue');
      this.etat = 'tenue';
      return;
    }

    // --- elle vient du rival, face cachée
    if (!avant) this.anim(nuit, [{ opacity: 0 }, { opacity: 1 }], 420, 0, 'ease-out');
    this.anim(scene, [{ transform: 'translateY(-46vh) scale(0.24) rotate(-16deg)', opacity: 0 }, { transform: 'translateY(-34vh) scale(0.34) rotate(-12deg)', opacity: 1, offset: 0.16 }, { transform: 'none', opacity: 1 }], 820);
    this.anim(sur, [{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 420, 520);
    // --- elle se charge : la lumière monte derrière elle, elle frémit
    const C = 760;
    const T = C + f.charge;
    this.anim(halo, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.35)' }, { opacity: 0.75, transform: 'translate(-50%,-50%) scale(0.62)', offset: 0.55 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], f.charge + 700, C - 120, 'ease-out');
    const pas = Math.max(6, Math.round(f.charge / 55));
    this.anim(incline, Array.from({ length: pas + 1 }, (_, k) => ({ transform: k === 0 || k === pas ? 'none' : `rotate(${((k % 2 ? 1 : -1) * 2.1 * (k / pas)).toFixed(2)}deg) scale(${(1 + 0.05 * (k / pas)).toFixed(3)})` })), f.charge, C, 'linear');
    // --- elle se retourne
    this.anim(carte, [{ transform: 'rotateY(0deg) scale(1.05)' }, { transform: 'rotateY(92deg) scale(1.2)', offset: 0.42, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'rotateY(192deg) scale(1.08)', offset: 0.8 }, { transform: 'rotateY(180deg) scale(1)' }], 760, T, 'cubic-bezier(.45,0,.75,.5)');
    const M = T + 300;
    this.anim(rais, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], 900, M);
    this.anim(eclair, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.4)' }, { opacity: 0.95, transform: 'translate(-50%,-50%) scale(0.8)', offset: 0.18 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], 520, M - 60, 'ease-out');
    this.anim(onde, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.3)' }, { opacity: 0.95, transform: 'translate(-50%,-50%) scale(0.45)', offset: 0.08 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(2.6)' }], 900, M, 'cubic-bezier(.12,.7,.3,1)');
    this.anim(lustre, [{ transform: 'translateX(-130%) skewX(-18deg)' }, { transform: 'translateX(230%) skewX(-18deg)' }], 900, T + 640, 'ease-in-out');
    // --- elle dit son nom
    const N = T + 520;
    this.anim(nom, [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)' }], 420, N);
    [nature, texte].forEach((x, k) => this.anim(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 380, N + 200 + k * 110));
    this.anim(suite, [{ opacity: 0, transform: 'translate(-50%, 12px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 380, N + 420);
    this.poussiere = new Poussiere('or', [f.couleur, f.gemme, '#fff2cf'], 26, 'poussiere rev-poussiere');
    el.insertBefore(this.poussiere.el, scene);
    this.retourne = () => {
      this.retourne = null;
      const b = scene.getBoundingClientRect();
      this.poussiere?.gerbe(b.left + b.width / 2, b.top + b.height / 2, 90 + Math.round(f.charge / 10), window.innerHeight * 0.95);
      this.o.onRetourne(r);
    };
    this.dans(M, () => this.retourne?.());
    this.dans(N + 820, () => this.tenir());
  }

  private tenir(): void {
    if (this.etat !== 'vient') return;
    this.etat = 'tenue';
    this.el?.classList.add('tenue');
  }

  /** Un clic : finir ce qui se joue, puis passer à la suite. */
  private avancer(): void {
    if (this.etat === 'part' || !this.el) return;
    this.el.querySelector<HTMLElement>('.rev-suite')?.focus({ preventScroll: true });
    if (this.etat === 'vient') {
      for (const m of this.minuteries) window.clearTimeout(m);
      this.minuteries = [];
      for (const a of this.anims) a.finish();
      this.retourne?.();
      this.tenir();
      return;
    }
    if (this.i < this.fiches.length - 1) { this.i++; this.montrer(); return; }
    this.ranger();
  }

  private ranger(): void {
    this.etat = 'part';
    const el = this.el!;
    const cible = this.o.cible();
    const but = cible?.getBoundingClientRect();
    const scene = el.querySelector<HTMLElement>('.rev-scene')!;
    const fin = () => { this.arreter(); this.o.onFini(); };
    this.o.onRange();
    if (this.o.sansMouvement || !but?.width) { fin(); return; }
    const b = scene.getBoundingClientRect();
    const s = but.height / b.height;
    el.classList.remove('tenue');
    el.querySelector<HTMLElement>('.rev-incline')!.style.transform = '';
    this.poussiere?.arreter();
    this.poussiere = null;
    for (const c of ['.rev-nuit', '.rev-rais', '.rev-halo', '.rev-texte', '.rev-sur', '.rev-suite']) { const x = el.querySelector(c); if (x) this.anim(x, [{ opacity: 0 }], c === '.rev-nuit' ? 520 : 200, 0, 'ease-out'); }
    const dx = but.left + but.width / 2 - (b.left + b.width / 2);
    const dy = but.top + but.height / 2 - (b.top + b.height / 2);
    this.anim(scene, [{ transform: 'none' }, { transform: `translate(${(dx * 0.42).toFixed(1)}px,${(dy * 0.3 - 14).toFixed(1)}px) scale(${(1 + (s - 1) * 0.5).toFixed(3)}) rotate(${dx < 0 ? -5 : 5}deg)`, offset: 0.45 }, { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${s.toFixed(4)})` }], 620, 0, 'cubic-bezier(.45,.05,.3,1)');
    this.dans(620, fin);
  }
}

// ---------------------------------------------------------------------------
// L'écran du résultat

/** Le mot du résultat, lettre à lettre (lu d'un seul tenant). */
export function motResultat(mot: string): HTMLElement {
  return h('h1', { class: 'av-h1 av-mot', 'aria-label': mot }, ...[...mot].map((l, k) => h('span', { 'aria-hidden': 'true', style: `--i:${k}` }, l === ' ' ? ' ' : l)));
}

/** Derrière le résultat : l'or qui monte et les rais d'une victoire, la cendre d'une défaite. */
export function decorResultat(victoire: boolean, sansMouvement: boolean): { el: HTMLElement; arreter: () => void } {
  const p = sansMouvement ? null : new Poussiere(victoire ? 'or' : 'cendre', victoire ? [OR, '#ffb65c', '#fff2cf'] : ['#9aa6bd', '#c9cfdb', '#b8685a'], victoire ? 44 : 40);
  const el = h('div', { class: `av-fin-decor ${victoire ? 'gagne' : 'perd'}`, 'aria-hidden': 'true' }, ...(victoire ? [rayonsEl(OR, 24, 5, 'rais av-fin-rais'), h('div', { class: 'av-fin-halo' })] : []), p?.el);
  return { el, arreter: () => p?.arreter() };
}

/** Un nombre qui monte jusqu'à sa valeur (écrite d'emblée pour qui lit l'écran). */
export function compter(el: HTMLElement, de: number, a: number, attente: number, duree = 900): void {
  const fin = String(a);
  el.setAttribute('aria-label', fin);
  el.textContent = String(de);
  const depart = performance.now() + attente;
  const pas = (t: number) => {
    if (!el.isConnected) return;
    const k = Math.max(0, Math.min(1, (t - depart) / duree));
    el.textContent = k >= 1 ? fin : String(Math.round(de + (a - de) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(pas); else el.classList.add('monte');
  };
  requestAnimationFrame(pas);
}
