import { describe, expect, it } from 'vitest';
import { ECHELLE_NIVEAU, SEUILS_VILLE, ecrireQualite, lireQualite, niveauDeDepart, qualiteAutoPermise, rendererLogiciel } from '../src/ville/qualiteVille';
import { PostFallback } from '../src/scene/postFallback';

describe('qualité graphique de la ville (passe 243)', () => {
  it('le repli automatique est actif en jeu, coupé en QA sans ?qualite=auto', () => {
    expect(qualiteAutoPermise('?aventure=1')).toBe(true);
    expect(qualiteAutoPermise('?aventure=1&qualite=fixe')).toBe(false);
    expect(qualiteAutoPermise('?aventure=1', 'fixe')).toBe(false);
    expect(qualiteAutoPermise('?aventure=1&qualite=auto', 'fixe')).toBe(true);
    expect(qualiteAutoPermise('?aventure=1&qa=1')).toBe(false);
    expect(qualiteAutoPermise('?aventure=1&qa=1&qualite=auto')).toBe(true);
  });
  it('reconnaît un rendu logiciel et démarre au minimum, sauf repli coupé', () => {
    expect(rendererLogiciel('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true);
    expect(rendererLogiciel('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)')).toBe(true);
    expect(rendererLogiciel('ANGLE (AMD, AMD Radeon 780M Graphics Direct3D11)')).toBe(false);
    expect(rendererLogiciel(null)).toBe(false);
    expect(niveauDeDepart(true, true)).toBe('direct');
    expect(niveauDeDepart(true, false)).toBe('full');
    expect(niveauDeDepart(false, true)).toBe('full');
  });
  it('trois niveaux, seul le dernier baisse la résolution', () => {
    expect(ECHELLE_NIVEAU).toEqual({ full: 1, nobloom: 1, direct: 0.75 });
  });
  it('ne baisse jamais le rendu à 82 images par seconde, même quand l’écran tourne à 164 Hz', () => {
    const f = new PostFallback('full', true, SEUILS_VILLE);
    const tranche = (ms: number) => { let r = null; for (let t = 0; t < 1000; t += ms) r = f.frame(ms) ?? r; return r; };
    for (let i = 0; i < 3; i++) tranche(6.1);
    for (let i = 0; i < 30; i++) expect(tranche(12.2)).toBeNull();
    expect(f.current).toBe('full');
  });
  it('écran à 60 Hz : 42 images par seconde (une image sur deux à 33 ms) fait baisser le rendu, 55 non', () => {
    const jouer = (une: number) => { const f = new PostFallback('full', true, SEUILS_VILLE); let t = 0; for (let i = 0; t < 20_000; i++) { const d = i % une === 0 ? 33.3 : 16.7; t += d; f.frame(d); } return f.current; };
    expect(jouer(2)).toBe('direct');
    expect(jouer(10)).toBe('full');
  });
  it('mémorise le réglage sans jamais lever', () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(lireQualite(s)).toBe('auto');
    ecrireQualite(s, 'fixe');
    expect(lireQualite(s)).toBe('fixe');
    expect(lireQualite(null)).toBe('auto');
    expect(() => ecrireQualite({ setItem: () => { throw new Error('plein'); } }, 'fixe')).not.toThrow();
  });
  it('le juge descend d’un cran après trois tranches lentes consécutives, puis de nouveau, sans jamais remonter', () => {
    const f = new PostFallback('full', true, SEUILS_VILLE);
    // deux tranches de mise en place, un nominal rapide, puis du lent : 40 ms par image
    const tranche = (ms: number) => { let r = null; for (let t = 0; t < 1000; t += ms) r = f.frame(ms) ?? r; return r; };
    tranche(6); tranche(6); tranche(6);
    const niveaux: string[] = [];
    for (let i = 0; i < 12; i++) { const r = tranche(40); if (r) niveaux.push(r); }
    expect(niveaux).toEqual(['nobloom', 'direct']);
    for (let i = 0; i < 5; i++) tranche(6);
    expect(f.current).toBe('direct');
  });
});
