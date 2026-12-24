/**
 * M19 — la carte de zone (`docs/m19/01_CARTE_DE_ZONE.md`) : qui se tient sur le Quai, l'objectif, le chemin, les enjeux.
 */
import { describe, expect, it } from 'vitest';
import { appliquer, type AventureEtat, type Evenement } from '../src/aventure/aventure';
import { carteDuQuai, enjeuFiche, PLACES_CARTE, pvEnJeu, REPONSES } from '../src/aventure/carte';
import { etatDepart } from '../src/aventure/departs';
import { poses } from '../src/aventure/directeur';
import { joueursDeRue, ILOTS_RECIT, suiteRecit } from '../src/aventure/guide';
import { FIGURES } from '../src/aventure/modele';
import { nouvelleSauvegarde } from '../src/aventure/sauvegarde';
import type { Family } from '../src/game/catalog/cards';

const AT = '2026-12-23T12:00:00.000Z';

function partie(f: Family, chapitre: 'I' | 'II' = 'I') {
  const s = nouvelleSauvegarde(new Date(AT), 'Essai', 31);
  s.etat = etatDepart(appliquer(s.etat, { type: 'scene', id: 'P1' }, AT).etat, chapitre, f, AT);
  return s;
}

function carte(s: ReturnType<typeof partie>, dernier?: string) {
  const suite = suiteRecit(s.etat, { ilots: ILOTS_RECIT, ici: 'quai', quaiRangs: true, dernier });
  return carteDuQuai({ etat: s.etat, suite, poses: poses(s.directeur, s.etat, 'quai', true), rue: joueursDeRue(s.directeur, s.etat, ILOTS_RECIT, true) });
}

function faire(e: AventureEtat, ev: Evenement): AventureEtat {
  const r = appliquer(e, ev, AT);
  expect(r.refus).toBeUndefined();
  return r.etat;
}

describe('carte du Quai', () => {
  it('chapitre I, voie de la Cendre : un objectif, une cible, le chemin du chapitre', () => {
    const s = partie('Cendre');
    const c = carte(s)!;
    expect(c.objectif).toEqual({ cle: 'cadet-Cendre', titre: 'Défiez Tessa', detail: 'Cadette de la Cendre, sur le Quai', suite: false });
    expect(c.marques.filter((m) => m.cible).map((m) => m.id)).toEqual(['cadet-Cendre']);
    expect(c.chemin!.map((x) => [x.nom, x.etat])).toEqual([['Tessa', 'ici'], ['Kaï', 'apres'], ['Bran', 'apres']]);
    const ids = c.marques.map((m) => m.id);
    // la suite de la maison est dans le chemin, pas sur la carte ; la Ronce reste visible, raison donnée
    expect(ids).not.toContain('brasDroit-Cendre');
    expect(ids).not.toContain('chef-Cendre');
    const gaspard = c.marques.find((m) => m.id === 'cadet-Ronce')!;
    expect(gaspard.genre).toBe('verrou');
    expect(gaspard.raison).toBeTruthy();
    expect(c.marques.find((m) => m.id === 'rue-docker')!.genre).toBe('entrainement');
  });

  it('chacun a sa place, d’ouest en est, sans recouvrement', () => {
    for (const f of ['Cendre', 'Ronce'] as const) {
      const c = carte(partie(f))!;
      const xs = c.marques.map((m) => m.at.x);
      expect(new Set(xs).size).toBe(xs.length);
      expect(xs).toEqual([...xs].sort((a, b) => a - b));
      expect(xs.every((x) => PLACES_CARTE.includes(x))).toBe(true);
    }
  });

  it('après Tessa : Kaï surgit sans s’annoncer, derrière « Suite du récit »', () => {
    const s = partie('Cendre');
    s.etat = faire(s.etat, { type: 'lancerDefi', figure: 'cadet-Cendre' });
    s.etat = faire(s.etat, { type: 'duelStructurant', figure: 'cadet-Cendre', issue: 'victoire', duel: 'a1', variante: 'Cendre-3-ferveur' });
    const c = carte(s, 'cadet-Cendre')!;
    expect(c.objectif.suite).toBe(true);
    expect(c.objectif.cle).toBe('rival:K1');
    expect(c.marques.some((m) => m.apparence === 'braise')).toBe(false);
    expect(c.marques.find((m) => m.id === 'cadet-Cendre')!.genre).toBe('battue');
    expect(c.chemin!.map((x) => x.etat)).toEqual(['fait', 'ici', 'apres']);
  });

  it('chapitre II : Kaï sur le Quai, puis la Salle des Bannières garde la Préparation', () => {
    const s = partie('Cendre', 'II');
    expect(carte(s)!.objectif.cle).toBe('rival:K2');
    s.etat = faire(s.etat, { type: 'rival', id: 'K2', issue: 'victoire' });
    expect(carte(s, 'rival:K2')).toBeNull();
  });

  it('ne s’applique pas hors du Quai ni sans famille', () => {
    expect(carte(partie('Voile'))).toBeNull();
    const sans = nouvelleSauvegarde(new Date(AT), 'Essai', 31);
    expect(carte(sans)).toBeNull();
  });

  it('chaque figure du Quai a ses deux réponses', () => {
    for (const f of FIGURES.filter((x) => x.ilot === 'quai')) expect(REPONSES[f.id], f.id).toHaveLength(2);
  });
});

describe('ce qu’un duel rapporte', () => {
  it('première victoire contre Tessa : une carte au choix et des points de vie', () => {
    const s = partie('Cendre');
    const e = enjeuFiche(s, 'cadet-Cendre', null)!;
    expect('choix' in e && e.choix.length).toBe(3);
    expect(pvEnJeu(s, 'cadet-Cendre', true)).toBe(3);
  });

  it('un joueur de rue : des points de vie à la première victoire seulement', () => {
    const s = partie('Cendre');
    expect(enjeuFiche(s, 'rue-docker', null)).toBeNull();
    expect(pvEnJeu(s, 'rue-docker', false)).toBe(3);
    s.dejaVaincus = ['rue-docker'];
    expect(pvEnJeu(s, 'rue-docker', false)).toBe(0);
  });
});
