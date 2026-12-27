/**
 * M20 (ADR 054) — le premier coup final d'un navigateur neuf s'arrêtait trois fois près d'une demi-seconde : la carte
 * graphique compilait ses programmes au moment du coup (ils restent ensuite en cache, d'un duel à l'autre et d'un jour à
 * l'autre). On les lui fait compiler sous le noir qui précède le premier duel : la même scène, jouée une fois, vite, à une
 * opacité que l'œil ne voit pas. Une seule fois par page ; quelques images si tout est déjà en cache.
 */
import { ClashStage } from './clashStage';
import type { ClashActor, ClashScript, Side } from './clashMotion';

let faite = false;
/** Images à laisser passer (assez pour voir chaque effet), et la patience la plus longue (ms). */
const IMAGES = 16;
const MAX = 2600;

export function prechaufferFinale(artSeed: number): Promise<void> {
  if (faite) return Promise.resolve();
  faite = true;
  const acteur = (side: Side, defId: string, role: ClashActor['role']): ClashActor => ({ side, defId, stance: 'assault', signature: false, score: '4', power: 12, damageTaken: role === 'loser' ? 12 : 0, role });
  const script: ClashScript = {
    turn: 0, outcome: 'aa-win', winner: 'me', attacker: null, actors: { me: acteur('me', 'neutre-4', 'winner'), opp: acteur('opp', 'neutre-3', 'loser') },
    verdict: '', detail: '', bullets: [], tone: 'good', absorption: null, overtime: false, finalBlow: 'me', cancelled: { me: [], opp: [] },
  };
  const hote = document.createElement('div');
  hote.setAttribute('aria-hidden', 'true');
  hote.inert = true;
  // au-dessus du rideau : dessous, le navigateur ne peindrait rien
  hote.style.cssText = 'position:fixed;inset:0;z-index:2960;pointer-events:none;opacity:0.004;overflow:hidden';
  document.body.append(hote);
  const scene = new ClashStage(hote, { artSeed, rivalName: '', reduced: () => false, freeze: () => false, pace: () => 0.22, finale: () => true });
  return new Promise((fini) => {
    const t0 = performance.now();
    let n = 0;
    scene.begin(script);
    scene.step('present');
    const image = () => {
      n++;
      if (n === 4) scene.step('impact');
      if (n === 7) scene.step('damage');
      if (n < IMAGES && performance.now() - t0 < MAX) { requestAnimationFrame(image); return; }
      scene.stop();
      hote.remove();
      fini();
    };
    requestAnimationFrame(image);
  });
}
