import { describe, expect, it } from 'vitest';
import { facteurEcran, facteurFenetre, grandPermis } from '../src/aventure/grand';

describe('écran titre et fenêtres à la taille de l’écran (passe 259)', () => {
  it('actif pour le joueur, coupé en QA sans son paramètre', () => {
    expect(grandPermis('')).toBe(true);
    expect(grandPermis('?grand=0')).toBe(false);
    expect(grandPermis('?qa=1')).toBe(false);
    expect(grandPermis('?qa=1&grand=1')).toBe(true);
  });
  it('ne change rien à 1280 × 720 et moins, suit le plus petit côté, s’arrête à 2', () => {
    expect(facteurEcran(1280, 720)).toBe(1);
    expect(facteurEcran(844, 390)).toBe(1);
    expect(facteurEcran(1920, 1080)).toBe(1.5);
    expect(facteurEcran(1920, 950)).toBe(1.31);
    expect(facteurEcran(2560, 1440)).toBe(2);
    expect(facteurEcran(3840, 2160)).toBe(2);
  });
  it('une fenêtre longue rétrécit pour tenir, sans passer sous le plancher ni grandir au-delà de l’écran', () => {
    expect(facteurFenetre(1.5, 463, 1056)).toBe(1.5);
    expect(facteurFenetre(1.5, 904, 1056)).toBe(1.16);
    expect(facteurFenetre(1.5, 2700, 1056)).toBe(1.15);
    expect(facteurFenetre(1.1, 2700, 1056)).toBe(1.1);
    expect(facteurFenetre(1.5, 0, 1056)).toBe(1.5);
  });
});
