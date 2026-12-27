/**
 * M20 (ADR 054) — la carte vaincue, repeinte une fois sur une toile puis découpée : chaque éclat est une petite image à lui,
 * à sa place exacte. Une découpe en CSS (`clip-path`) d'une carte entière par éclat demandait une surface de rendu chacune
 * et faisait tomber les images de moitié ; de petites images, elles, ne font que se déplacer.
 */
import { cardArtUrl } from '../art/cardArt';
import { drawEmblem } from '../art/emblems';
import { cardDef, EFFECTS, rankLabel } from '../game/catalog/cards';
import { tr } from '../i18n';
import type { Bris, Eclat } from './finale';

const BORD: Record<string, string> = { Cendre: '#ff6a2a', Voile: '#5f8dff', Ronce: '#5fd35a', Astre: '#e3b341' };

/** La carte, assez fidèle pour qu'on ne voie pas l'échange (il a lieu dans l'éclair) : illustration, cadre, Rang, emblème, plaque. */
export function peindreCarte(defId: string, artSeed: number, w: number, art: HTMLImageElement | null): HTMLCanvasElement {
  const def = cardDef(defId);
  const c = document.createElement('canvas');
  const hh = Math.round(w * 1.4);
  c.width = w;
  c.height = hh;
  const x = c.getContext('2d');
  if (!x) return c;
  const bord = def.family ? BORD[def.family]! : '#b9b7b1';
  x.beginPath();
  x.roundRect(0, 0, w, hh, w * 0.07);
  x.clip();
  x.fillStyle = '#1a1620';
  x.fillRect(0, 0, w, hh);
  let img = art;
  if (!img?.complete || !img.naturalWidth) { img = new Image(); img.src = cardArtUrl(defId, artSeed); }
  if (img.complete && img.naturalWidth) x.drawImage(img, 0, 0, w, hh);
  x.fillStyle = 'rgba(8, 6, 10, 0.82)';
  x.fillRect(w * 0.05, hh * 0.7, w * 0.9, hh * 0.265);
  x.strokeStyle = bord;
  x.lineWidth = w * 0.09;
  x.beginPath();
  x.roundRect(0, 0, w, hh, w * 0.07);
  x.stroke();
  x.textBaseline = 'top';
  x.fillStyle = '#ffffff';
  x.font = `700 ${w * 0.22}px Georgia, serif`;
  x.fillText(rankLabel(def), w * 0.07, hh * 0.035);
  if (def.family) { x.fillStyle = bord; drawEmblem(x, def.family, w * 0.84, hh * 0.115, w * 0.07); }
  x.fillStyle = '#ffffff';
  x.font = `${w * 0.118}px Georgia, serif`;
  x.fillText(def.name, w * 0.11, hh * 0.725, w * 0.8);
  x.fillStyle = '#e8e0d2';
  x.font = `${w * 0.088}px system-ui, sans-serif`;
  x.fillText(def.effect ? EFFECTS[def.effect].name : def.family ? tr('Basic') : tr('Sans famille'), w * 0.11, hh * 0.815, w * 0.8);
  x.font = `800 ${w * 0.12}px system-ui, sans-serif`;
  x.fillStyle = '#ffe7b0';
  x.fillText(`R ${def.rank ?? '∞'}`, w * 0.11, hh * 0.875);
  x.fillStyle = '#ffc2b4';
  x.textAlign = 'right';
  x.fillText(`P ${def.power}`, w * 0.89, hh * 0.875);
  return c;
}

/** Un éclat découpé dans la carte peinte : sa toile, posée à sa place en fractions de la carte, tranche claire comme du verre. */
export function decouper(carte: HTMLCanvasElement, e: Eclat, lumiere: string): HTMLCanvasElement {
  const { width: W, height: H } = carte;
  const xs = e.contour.map((q) => q[0] * W);
  const ys = e.contour.map((q) => q[1] * H);
  const m = 3;
  const x0 = Math.floor(Math.min(...xs)) - m;
  const y0 = Math.floor(Math.min(...ys)) - m;
  const c = document.createElement('canvas');
  c.width = Math.ceil(Math.max(...xs)) + m - x0;
  c.height = Math.ceil(Math.max(...ys)) + m - y0;
  c.className = 'cf-eclat';
  c.style.cssText = `left:${((x0 / W) * 100).toFixed(2)}%;top:${((y0 / H) * 100).toFixed(2)}%;width:${((c.width / W) * 100).toFixed(2)}%;height:${((c.height / H) * 100).toFixed(2)}%`;
  const x = c.getContext('2d');
  if (!x) return c;
  x.translate(-x0, -y0);
  x.beginPath();
  xs.forEach((px, i) => (i ? x.lineTo(px, ys[i]!) : x.moveTo(px, ys[i]!)));
  x.closePath();
  x.save();
  x.clip();
  x.drawImage(carte, 0, 0);
  // un voile de lumière qui descend sur l'éclat : du verre, pas du carton
  const g = x.createLinearGradient(x0, y0, x0 + c.width, y0 + c.height);
  g.addColorStop(0, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  x.fillStyle = g;
  x.fillRect(x0, y0, c.width, c.height);
  x.restore();
  x.lineJoin = 'round';
  x.strokeStyle = lumiere;
  x.lineWidth = 3;
  x.globalAlpha = 0.55;
  x.stroke();
  x.globalAlpha = 1;
  x.strokeStyle = '#ffffff';
  x.lineWidth = 1.2;
  x.stroke();
  return c;
}

export const decouperTout = (carte: HTMLCanvasElement, b: Bris, lumiere: string): HTMLCanvasElement[] => b.eclats.map((e) => decouper(carte, e, lumiere));
