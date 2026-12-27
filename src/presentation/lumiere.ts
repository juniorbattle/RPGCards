/**
 * M20 (ADR 054) — des rais de lumière peints UNE fois sur une toile, que la page ne fait ensuite que tourner : ni masque, ni
 * flou, ni mélange recalculé à chaque image au-dessus de la salle. Mêmes rais pour une même graine.
 */
import { makeRng } from '../game/engine/rng';

const COTE = 720;

/** `couleur` : six chiffres hexadécimaux ; `n` rais de largeurs et de longueurs inégales, bords doux, qui s'éteignent en s'éloignant. */
export function rayonsEl(couleur: string, n = 22, graine = 20, classe = 'rais'): HTMLElement {
  const c = document.createElement('canvas');
  c.width = c.height = COTE;
  const x = c.getContext('2d');
  if (x) {
    const r = makeRng(graine);
    const R = COTE / 2;
    x.translate(R, R);
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const a = ((i + (r() - 0.5) * 0.7) * Math.PI * 2) / n;
      const large = (0.35 + r() * 0.75) * (Math.PI / n);
      const loin = R * (0.55 + r() * 0.45);
      // trois passes de plus en plus étroites : le bord du rai est doux
      for (const [k, o] of [[1, 0.1], [0.62, 0.14], [0.28, 0.2]] as const) {
        const g = x.createRadialGradient(0, 0, 0, 0, 0, loin);
        const t = (v: number) => Math.round(v * o * 255).toString(16).padStart(2, '0');
        g.addColorStop(0, `${couleur}${t(1)}`);
        g.addColorStop(0.35, `${couleur}${t(0.72)}`);
        g.addColorStop(1, `${couleur}00`);
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, 0);
        x.arc(0, 0, loin, a - (large * k) / 2, a + (large * k) / 2);
        x.closePath();
        x.fill();
      }
    }
  }
  const el = document.createElement('div');
  el.className = classe;
  el.setAttribute('aria-hidden', 'true');
  el.append(c);
  return el;
}
