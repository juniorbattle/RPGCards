/** M20 (ADR 054) — la fin d'un duel : ce qui est permis, la carte qui se brise, ce qui se révèle en grand. */
import { describe, expect, it } from 'vitest';
import { aReveler, REVELEES_MAX } from '../src/aventure/revelation';
import type { Gain } from '../src/aventure/registre';
import { briserCarte, finalePermise, TEMPS_FINALE, volEclat } from '../src/presentation/finale';
import { hashString, makeRng } from '../src/game/engine/rng';

const gain = (kind: Gain['kind'], ...items: string[]): Gain => ({ key: `${kind}:${items[0]}`, kind, items, source: 'test', at: '' }) as Gain;

describe('la mise en scène est permise', () => {
  it('à un joueur, sauf s’il la coupe par l’adresse', () => {
    expect(finalePermise('')).toBe(true);
    expect(finalePermise('?aventure=1')).toBe(true);
    expect(finalePermise('?finale=0')).toBe(false);
  });
  it('en QA seulement sur demande, jamais en image figée', () => {
    expect(finalePermise('?qa=1')).toBe(false);
    expect(finalePermise('?qa=1&finale=1')).toBe(true);
    expect(finalePermise('?qa=1&finale=1&freeze=1')).toBe(false);
  });
});

describe('la carte vaincue se brise', () => {
  const graines = Array.from({ length: 40 }, (_, i) => i + 1);
  it('en éclats qui la recouvrent exactement, sans déborder', () => {
    for (const g of graines) for (const sens of [1, -1] as const) {
      const b = briserCarte(makeRng(hashString(`carte|${g}`)), sens);
      expect(b.eclats.reduce((s, e) => s + e.aire, 0)).toBeCloseTo(1, 4); // les miettes de moins d'un demi-pixel sont écartées
      expect(b.eclats.length).toBeGreaterThanOrEqual(12);
      for (const e of b.eclats) for (const [x, y] of e.contour) { expect(x).toBeGreaterThanOrEqual(-1e-6); expect(x).toBeLessThanOrEqual(1 + 1e-6); expect(y).toBeGreaterThanOrEqual(-1e-6); expect(y).toBeLessThanOrEqual(1 + 1e-6); }
    }
  });
  it('de la même façon pour la même graine, autrement pour une autre', () => {
    const f = (g: number) => JSON.stringify(briserCarte(makeRng(g), 1));
    expect(f(7)).toBe(f(7));
    expect(f(7)).not.toBe(f(8));
  });
  it('du côté opposé au coup : les éclats fuient, puis retombent et s’effacent', () => {
    for (const sens of [1, -1] as const) {
      const { eclats } = briserCarte(makeRng(11), sens);
      expect(sens * eclats.reduce((s, e) => s + e.fuite[0] * e.aire, 0)).toBeGreaterThan(0);
      for (const e of eclats) {
        const debut = volEclat(e, 0);
        expect(Math.abs(debut.x) + Math.abs(debut.y) + Math.abs(debut.tour)).toBe(0);
        expect(debut.opacite).toBe(1);
        const fin = volEclat(e, 1);
        expect(fin.opacite).toBe(0);
        expect(fin.y).toBeGreaterThan(volEclat(e, 0.2).y);
      }
    }
  });
});

describe('ce qui se révèle en grand', () => {
  it('une variante, une Technique, puis la Signature en dernier', () => {
    const r = aReveler([gain('signature', 'sig-Voile'), gain('variante', 'Voile-3-ombre'), gain('technique', 'Lecture')]);
    expect(r).toEqual([{ genre: 'carte', id: 'Voile-3-ombre' }, { genre: 'technique', id: 'Lecture' }, { genre: 'carte', id: 'sig-Voile' }]);
  });
  it('rien pour un paquet (cartes de base, cartes grises) ni au-delà de trois cartes', () => {
    expect(aReveler([])).toEqual([]);
    expect(aReveler([gain('basics', 'Cendre-1-basic'), gain('variante', 'Cendre-1-tison')])).toEqual([]);
    expect(aReveler([gain('variante', ...Array.from({ length: REVELEES_MAX + 1 }, (_, i) => `Cendre-${i + 1}-x`))])).toEqual([]);
  });
});

it('la fin reste courte : du coup au noir, moins de quatre secondes', () => {
  const { coup, tenue, avantNoir } = TEMPS_FINALE;
  expect(coup + tenue + avantNoir).toBeLessThan(4000);
  expect(TEMPS_FINALE.arret).toBeLessThan(TEMPS_FINALE.coup);
});
