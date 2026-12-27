/**
 * M20 (ADR 054) — le coup final. Le duel s'arrête sur l'image du coup : une entaille de lumière, le chiffre, les fentes qui
 * courent sur la carte vaincue. Puis elle éclate, la salle s'assombrit, et la carte gagnante s'avance seule dans la lumière
 * de sa famille, le rival encore visible derrière elle. Une défaite garde le même geste, en plus froid : de la cendre au
 * lieu de l'or.
 *
 * Représentation seulement : tout est déjà résolu par le moteur, et seules des cartes déjà révélées y paraissent. La scène
 * vit dans celle du Clash (`ClashStage`), qui la retire avec elle. Mouvement réduit : mêmes états, en fondu, sans rien qui
 * se déplace. Les fonctions coûteuses (flous, masques, mélanges) sont évitées au-dessus de la salle en 3D.
 */
import { paletteOf } from '../art/palette';
import { emblemSvg } from '../art/emblems';
import { cardDef } from '../game/catalog/cards';
import { hashString, makeRng } from '../game/engine/rng';
import { cls, h } from './dom';
import { decouperTout, peindreCarte } from './eclats';
import { briserCarte, TEMPS_FINALE, volEclat, type Bris } from './finale';
import { rayonsEl } from './lumiere';
import { Poussiere } from './poussiere';

export interface CampFinal { slot: HTMLElement; body: HTMLElement; wrap: HTMLElement; dmg: HTMLElement; defId: string }

export interface CoupFinalDeps {
  root: HTMLElement;
  gagnant: CampFinal;
  perdant: CampFinal;
  /** Ce qui s'efface aussitôt : VS, verdict, éclairs du Clash. */
  effacer: readonly HTMLElement[];
  /** Le joueur l'emporte (or) ou s'incline (cendre). */
  victoire: boolean;
  /** Blessures reçues par le perdant sur ce Clash (0 : le coup est venu d'ailleurs, aucun chiffre). */
  degats: number;
  tour: number;
  artSeed: number;
  reduit: boolean;
  rythme: number;
  /** La salle en 3D : elle s'approche un peu, d'un seul geste. */
  salle: HTMLElement | null;
  anim: (el: Element, kf: Keyframe[], dur: number, o?: { delay?: number; easing?: string }) => Animation;
  /** L'instant où la carte se brise : la salle et le son suivent. */
  onEclat?: () => void;
}

const DOUX = 'cubic-bezier(.16,.84,.28,1)';
/** Assez d'opacité pour que le navigateur peigne l'élément d'avance, trop peu pour qu'on le voie. */
const PRET = 0.004;

export class CoupFinal {
  private minuterie = 0;
  private poussiere: Poussiere | null = null;
  private frappe = false;
  private centre = { x: 0, y: 0 };
  private readonly nuit: HTMLElement;
  private readonly fentes: HTMLElement;
  private readonly nombre: HTMLElement | null;
  private readonly halo: HTMLElement;
  private readonly rais: HTMLElement;
  private readonly embleme: HTMLElement | null;
  private readonly bris: Bris;
  private readonly eclats: HTMLElement[] = [];

  /**
   * Tout est construit et peint ici, d'avance, pendant que les deux cartes se font face (`ClashStage`) : au moment du
   * coup, il n'y a plus qu'à animer. Rien ne se voit avant `frapper`.
   */
  constructor(private readonly o: CoupFinalDeps) {
    const { root, gagnant: W, perdant: L } = o;
    const defG = cardDef(W.defId);
    const lumiere = defG.family ? paletteOf(defG.family).glow : '#ffe2a8';
    root.style.setProperty('--cfc', lumiere);
    this.nuit = h('div', { class: 'cf-nuit' });
    this.halo = h('div', { class: cls('cf-halo', !o.victoire && 'froid') });
    this.rais = rayonsEl(lumiere, 24, 11, 'rais cf-rais');
    this.embleme = defG.family ? h('div', { class: 'cf-embleme', html: emblemSvg(defG.family, 100) }) : null;
    root.prepend(...[this.nuit, this.halo, this.rais, this.embleme].filter((x): x is HTMLElement => !!x));
    const sens: 1 | -1 = L.slot.classList.contains('me') ? 1 : -1;
    this.bris = briserCarte(makeRng(hashString(`bris|${o.artSeed}|${L.defId}|${o.tour}`)), sens);
    const trait = (p: readonly (readonly [number, number])[]) => p.map((q, i) => `${i ? 'L' : 'M'}${(q[0] * 100).toFixed(1)} ${(q[1] * 140).toFixed(1)}`).join('');
    this.fentes = h('div', { class: 'cf-fentes', html: `<svg viewBox="0 0 100 140" preserveAspectRatio="none">${this.bris.fentes.map((f, i) => `<path class="${i % 3 ? 'fin' : ''}" d="${trait(f)}" pathLength="1"/>`).join('')}</svg>` });
    L.wrap.append(this.fentes);
    this.nombre = o.degats > 0 ? h('div', { class: 'cf-nombre' }, `−${o.degats}`) : null;
    if (this.nombre) root.append(this.nombre);
    if (o.reduit) return;
    const nette = Math.min(2, window.devicePixelRatio || 1);
    const toile = peindreCarte(L.defId, o.artSeed, Math.round((L.wrap.offsetWidth || 120) * nette), L.wrap.querySelector<HTMLImageElement>('img.art'));
    this.eclats = decouperTout(toile, this.bris, lumiere);
    L.body.append(h('div', { class: 'cf-eclats', 'aria-hidden': 'true' }, ...this.eclats));
    this.poussiere = new Poussiere(o.victoire ? 'or' : 'cendre', o.victoire ? [paletteOf(cardDef(L.defId).family).glow, lumiere, '#ffe9b8'] : ['#aab4c8', '#d8dde8', paletteOf(cardDef(L.defId).family).glow], 0, 'poussiere cf-poussiere');
    root.append(this.poussiere.el);
    for (const el of [this.nuit, this.halo, this.rais, this.embleme, this.nombre, ...this.eclats]) if (el) el.style.opacity = String(PRET);
  }

  get frappee(): boolean { return this.frappe; }

  /** Le coup. */
  frapper(): void {
    if (this.frappe) return;
    this.frappe = true;
    const { o, nuit, fentes, nombre, halo, rais, embleme } = this;
    const { root, gagnant: W, perdant: L } = o;
    const A = TEMPS_FINALE.arret;
    const hote = root.getBoundingClientRect();
    const rl = L.wrap.getBoundingClientRect();
    const px = rl.left + rl.width / 2 - hote.left;
    const py = rl.top + rl.height / 2 - hote.top;
    const ici = `left:${px.toFixed(1)}px;top:${py.toFixed(1)}px`;
    // la place finale de la gagnante : au centre, sous le visage du rival
    const cible = { x: hote.width / 2, y: hote.height * 0.545 };
    this.centre = { x: cible.x + hote.left, y: cible.y + hote.top };
    root.style.setProperty('--cfy', `${cible.y.toFixed(0)}px`);
    root.classList.add('cf', o.victoire ? 'cf-gagne' : 'cf-perd');
    document.body.classList.add('en-finale');
    if (nombre) { nombre.style.left = `${px.toFixed(1)}px`; nombre.style.top = `${py.toFixed(1)}px`; }

    // --- la salle s'assombrit, tout ce qui n'est pas le coup s'efface
    o.anim(nuit, [{ opacity: 0 }, { opacity: 1 }], 420);
    for (const el of o.effacer) o.anim(el, [{ opacity: 0 }], 180);
    for (const c of [W, L]) for (const el of c.body.children) if (el !== c.wrap && !el.classList.contains('cf-eclats')) o.anim(el, [{ opacity: 0 }], 200, { delay: c === L ? A : 0 });
    L.slot.style.zIndex = '2';
    if (o.reduit) { this.enFondu(fentes, nombre, halo, rais, embleme); return; }

    const eclair = h('div', { class: 'cf-eclair', style: ici });
    const taille = h('div', { class: 'cf-taille', style: ici }, h('i'));
    const ondes = [0, 1].map(() => h('div', { class: 'cf-onde', style: ici }));
    root.append(taille, eclair, ...ondes);

    // --- l'arrêt sur image : l'entaille, le chiffre, les fentes
    o.anim(L.body, [{ opacity: 1 }], 60);
    o.anim(L.wrap, [{ filter: 'brightness(2.6) saturate(0.4)' }, { filter: 'brightness(1.15)', offset: 0.55 }, { filter: 'brightness(1.5)' }], A, { easing: 'ease-out' });
    o.anim(eclair, [{ opacity: 0.95, transform: 'scale(0.35)' }, { opacity: 0, transform: 'scale(1.25)' }], 330, { easing: 'ease-out' });
    o.anim(taille.firstElementChild!, [{ opacity: 1, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(1)', offset: 0.35 }, { opacity: 0, transform: 'scaleX(1.08) scaleY(0.1)' }], 420, { easing: 'cubic-bezier(.2,.8,.3,1)' });
    fentes.querySelectorAll('path').forEach((p, i) => o.anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 230, { delay: 90 + (i % 5) * 22, easing: 'cubic-bezier(.3,.1,.3,1)' }));
    if (nombre) {
      o.anim(nombre, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(2.7)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(0.94)', offset: 0.7 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], 190, { easing: 'cubic-bezier(.5,0,.9,.6)' });
      o.anim(nombre, [{ opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 1, transform: 'translate(-50%,-92%) scale(1.12)', offset: 0.45 }, { opacity: 0, transform: 'translate(-50%,-150%) scale(1.05)' }], 980, { delay: A, easing: 'ease-out' });
    }

    // --- l'éclat : la carte cède la place à ses morceaux, exactement à leur place
    const l = L.wrap.offsetWidth || 120;
    o.anim(L.wrap, [{ opacity: 0 }, { opacity: 0 }], 1, { delay: A });
    this.bris.eclats.forEach((e, n) => {
      const kf: Keyframe[] = [];
      for (let i = 0; i <= 10; i++) {
        const v = volEclat(e, i / 10);
        kf.push({ transform: `translate(${(v.x * l).toFixed(1)}px,${(v.y * l).toFixed(1)}px) rotate3d(${e.axe.map((a) => a.toFixed(2)).join(',')},${v.tour.toFixed(1)}deg)`, opacity: v.opacite });
      }
      o.anim(this.eclats[n]!, kf, TEMPS_FINALE.eclats, { delay: A, easing: 'linear' });
    });
    ondes.forEach((el, i) => o.anim(el, [{ opacity: 0.95, transform: 'scale(0.08)' }, { opacity: 0, transform: `scale(${i ? 1.9 : 2.9})` }], i ? 980 : 760, { delay: A + i * 90, easing: 'cubic-bezier(.12,.7,.3,1)' }));
    o.anim(eclair, [{ opacity: 0.8, transform: 'scale(0.5)' }, { opacity: 0, transform: 'scale(1.7)' }], 420, { delay: A, easing: 'ease-out' });
    o.anim(root, [0, -9, 8, -6, 5, -3, 2, 0].map((x, i) => ({ transform: `translate(${x}px,${i % 2 ? -x * 0.5 : x * 0.4}px)` })), 420, { delay: A, easing: 'linear' });
    if (o.salle) o.anim(o.salle, [{ transform: 'scale(1)' }, { transform: 'scale(1.03)', offset: 0.05 }, { transform: 'scale(1.024)', offset: 0.13 }, { transform: 'scale(1.075)' }], TEMPS_FINALE.coup + TEMPS_FINALE.tenue + 700, { easing: DOUX });

    // --- la gagnante s'avance
    const rs = W.slot.getBoundingClientRect();
    const hc = W.wrap.offsetHeight || rs.height;
    const s = Math.min(hote.height * (o.victoire ? 0.4 : 0.36), 460) / hc;
    // la carte tourne autour d'un point à 62 % de sa hauteur (`.cs-body`) : son centre remonte quand elle grandit
    const dy = cible.y - (rs.top - hote.top + hc * (0.62 - 0.12 * s));
    const dx = cible.x - (rs.left - hote.left + rs.width / 2);
    o.anim(W.wrap, [{ filter: 'none' }], 260, { delay: A });
    o.anim(W.body, [{ transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${s.toFixed(3)})` }], 1050, { delay: A + 40, easing: DOUX });
    o.anim(halo, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.5)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], 900, { delay: A + 160 });
    o.anim(rais, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.55)' }, { opacity: o.victoire ? 0.95 : 0.4, transform: 'translate(-50%,-50%) scale(1)' }], 1000, { delay: A + 200 });
    if (embleme) o.anim(embleme, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(0.7)' }, { opacity: o.victoire ? 0.2 : 0.1, transform: 'translate(-50%,-50%) scale(1)' }], 1100, { delay: A + 200 });
    this.minuterie = window.setTimeout(() => {
      this.poussiere?.gerbe(px + hote.left, py + hote.top, 130, hote.height * 1.1);
      o.onEclat?.();
    }, A * o.rythme);
  }

  /** Mouvement réduit : les mêmes états, posés en fondu ; rien ne se déplace, rien n'éclate. */
  private enFondu(fentes: HTMLElement, nombre: HTMLElement | null, halo: HTMLElement, rais: HTMLElement, embleme: HTMLElement | null): void {
    const { anim, perdant, gagnant, victoire } = this.o;
    const A = TEMPS_FINALE.arret;
    const place = 'translate(-50%,-50%)';
    fentes.querySelectorAll<SVGPathElement>('path').forEach((p) => { p.style.strokeDashoffset = '0'; });
    anim(fentes, [{ opacity: 0 }, { opacity: 1 }], 300);
    if (nombre) anim(nombre, [{ opacity: 0, transform: place }, { opacity: 1, transform: place }], 260);
    anim(perdant.wrap, [{ opacity: 0.25 }], 700, { delay: A });
    anim(gagnant.wrap, [{ filter: 'none' }], 300);
    // la lumière vient derrière la carte gagnante là où elle est
    const r = gagnant.wrap.getBoundingClientRect();
    const hote = this.o.root.getBoundingClientRect();
    for (const el of [halo, rais, ...(embleme ? [embleme] : [])]) { el.style.left = `${r.left + r.width / 2 - hote.left}px`; el.style.top = `${r.top + r.height / 2 - hote.top}px`; }
    anim(halo, [{ opacity: 0, transform: place }, { opacity: 0.9, transform: place }], 700, { delay: A });
    anim(rais, [{ opacity: 0, transform: `${place} scale(0.7)` }, { opacity: victoire ? 0.6 : 0.3, transform: `${place} scale(0.7)` }], 700, { delay: A });
    this.minuterie = window.setTimeout(() => this.o.onEclat?.(), A * this.o.rythme);
  }

  /** La victoire est annoncée (son, rival abattu) : la lumière répond, ou la cendre se met à tomber. */
  triomphe(): void {
    const { anim, gagnant, victoire, reduit, root } = this.o;
    if (!victoire) {
      const froid = h('div', { class: 'cf-froid' });
      root.querySelector('.cf-nuit')?.after(froid);
      anim(froid, [{ opacity: 0 }, { opacity: 1 }], 900);
      // la lumière se retire de la carte adverse : on ne célèbre pas
      if (!reduit) for (const [el, k] of [[this.rais, 0.1], [this.halo, 0.3]] as const) anim(el, [{ opacity: k }], 1100, { easing: 'ease-out' });
      if (!reduit) this.poussiere?.semer(46);
      return;
    }
    if (reduit) return;
    const onde = h('div', { class: 'cf-onde cf-or', style: `left:50%;top:var(--cfy)` });
    root.querySelector('.cf-rais')?.after(onde);
    anim(onde, [{ opacity: 0.9, transform: 'scale(0.4)' }, { opacity: 0, transform: 'scale(2.7)' }], 1000, { easing: 'cubic-bezier(.12,.7,.3,1)' });
    anim(gagnant.wrap, [{ transform: 'none' }, { transform: 'scale(1.07)', offset: 0.28 }, { transform: 'none' }], 620, { easing: 'ease-out' });
    this.poussiere?.gerbe(this.centre.x, this.centre.y, 110, 620);
    this.poussiere?.semer(38);
  }

  arreter(): void {
    window.clearTimeout(this.minuterie);
    this.poussiere?.arreter();
    this.poussiere = null;
    document.body.classList.remove('en-finale');
  }
}
