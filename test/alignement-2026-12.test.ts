/**
 * Lot de correction de l'audit d'alignement (`docs/AUDIT_ALIGNEMENT_2026-12-22.md`, passe 245) : ce que le jeu affiche dit la
 * même chose que les règles. J1 (bonus du menu tactique), J4 et J5 (langue et sauvegardes), J6 (+3 PV), J10 et J11.
 */
import { describe, expect, it } from 'vitest';
import { Controller } from '../src/app/controller';
import { CATALOG, cardDef } from '../src/game/catalog/cards';
import { computeClash, type ClashUse } from '../src/game/engine/clash';
import type { Family } from '../src/game/catalog/cards';
import type { ClashReport, SlotIndex, Stance } from '../src/game/model/types';
import { verdictText } from '../src/game/visibility/journal';
import { nouvelleSauvegarde, validerSauvegarde } from '../src/aventure/sauvegarde';
import { conclureDuel, ouvrirDuel } from '../src/aventure/fin';
import { duelFacultatif, duelEpreuve } from '../src/aventure/rencontres';
import { appliquer, type Evenement } from '../src/aventure/aventure';
import { duelEntame, recommencerDuel } from '../src/i18n/changer';
import { sonDuTempsFort } from '../src/son/evenements';

const AT = '2026-12-22T10:00:00.000Z';
const basics = Object.values(CATALOG).filter((c) => c.family && !c.signature && !c.effect);
const secondaires = Object.values(CATALOG).filter((c) => c.family && !c.signature);

describe('J1 — le bonus affiché au menu tactique est celui que le Clash compte', () => {
  const label = (sec: string, prim: string, stance: Stance, mode: 'rank' | 'damage', autre: { def: string; mode: 'rank' | 'damage' } | null): number => {
    const slots = [{ slot: 0, state: 'active', card: { defId: sec } }, autre ? { slot: 1, state: 'active', card: { defId: autre.def } } : null];
    const faux = { view: { me: { slots, primary: null }, reveal: { primaries: { me: { defId: prim, stance } } } }, ui: { plans: [null, autre ? { mode: autre.mode } : null] } };
    return Number(Controller.prototype.supportLabel.call(faux as unknown as Controller, 0 as SlotIndex, mode).match(/\d+/)![0]);
  };
  const reel = (sec: string, prim: string, stance: Stance, mode: 'rank' | 'damage', autre: { def: string; mode: 'rank' | 'damage' } | null): number => {
    const u = (slot: SlotIndex, def: string, m: 'rank' | 'damage'): ClashUse => ({ slot, def: cardDef(def), mode: m });
    const voisin = autre ? [u(1, autre.def, autre.mode)] : [];
    const joue = (uses: ClashUse[]) => computeClash({ p1: { primary: cardDef(prim), stance, active: uses, uses }, p2: { primary: cardDef('Voile-1-basic'), stance: 'guard', active: [], uses: [] } });
    const [avec, sans] = [joue([u(0, sec, mode), ...voisin]), joue(voisin)];
    if (mode === 'rank') return avec.scores.p1 - sans.scores.p1;
    return avec.multipliers.p1;
  };
  it('au Rang, seule : les 64 cartes, 16 Primaires, deux postures', () => {
    for (const s of secondaires) for (const p of basics) for (const st of ['assault', 'guard'] as const) expect([s.defId, p.defId, st, label(s.defId, p.defId, st, 'rank', null)]).toEqual([s.defId, p.defId, st, reel(s.defId, p.defId, st, 'rank', null)]);
  });
  it('aux Dégâts, seule, en Assaut (Tison compris)', () => {
    for (const s of secondaires) for (const p of basics) expect([s.defId, p.defId, label(s.defId, p.defId, 'assault', 'damage', null)]).toEqual([s.defId, p.defId, reel(s.defId, p.defId, 'assault', 'damage', null)]);
  });
  it('Harmonie suit l’autre soutien choisi ; les exemples de l’audit', () => {
    const h = Object.values(CATALOG).find((c) => c.effect === 'harmonie')!.defId;
    expect(label(h, 'Voile-1-basic', 'assault', 'rank', { def: 'Cendre-1-basic', mode: 'rank' }) - label(h, 'Voile-1-basic', 'assault', 'rank', null)).toBe(2);
    expect(label(h, 'Voile-1-basic', 'assault', 'rank', { def: 'Astre-2-basic', mode: 'rank' }) - label(h, 'Voile-1-basic', 'assault', 'rank', null)).toBe(0);
    expect(label('Cendre-3-surenchere', 'Voile-1-basic', 'assault', 'rank', null)).toBe(5);
  });
});

describe('J4 — un duel de l’autre mode est vu, puis recommencé sans toucher au reste', () => {
  const st = (o: Record<string, string>) => { const m = new Map(Object.entries(o)); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };
  it('duel entamé, vierge, absent, sauvegarde illisible', () => {
    const s = st({ 'lqv.save': JSON.stringify({ deck: [1], activeDuel: { id: 'x', seed: 3, commands: [{ type: 'a' }], hash: 'h', turn: 4 } }), 'lqv.aventure': 'pas du json' });
    expect(duelEntame('standard', s)).toBe(true);
    expect(duelEntame('aventure', s)).toBe(false);
    recommencerDuel('standard', s);
    expect(JSON.parse(s.m.get('lqv.save')!)).toEqual({ deck: [1], activeDuel: { id: 'x', seed: 3, commands: [], hash: '', turn: 0 } });
    expect(duelEntame('standard', s)).toBe(false);
    recommencerDuel('aventure', s);
    expect(s.m.get('lqv.aventure')).toBe('pas du json');
    expect(duelEntame('standard', null)).toBe(false);
  });
});

describe('J6 — +3 PV une seule fois par adversaire (B3)', () => {
  const partie = () => {
    const s = nouvelleSauvegarde(new Date(AT), 'Lou', 7);
    const evs: Evenement[] = [{ type: 'scene', id: 'P1' }, { type: 'scene', id: 'P2' }, { type: 'duelPrologue', issue: 'victoire', faits: { assautsGagnes: 1, gardesGagnees: 0, interferencesReussies: 0, familles: {} } } as unknown as Evenement, { type: 'confirmer', famille: 'Cendre' }, { type: 'scene', id: 'P8' }];
    for (const e of evs) s.etat = appliquer(s.etat, e, AT).etat;
    return s;
  };
  it('duel de rue : une vieille victoire sortie de l’historique ne redonne rien', () => {
    const s = partie();
    const rue = () => ouvrirDuel(s, duelFacultatif('rue-docker', s.etat, 100 + s.compteur), AT).duel;
    conclureDuel(s, rue(), [], 'victoire', 6, AT);
    const c = s.etat.combats;
    for (let i = 0; i < 61; i++) conclureDuel(s, rue(), [], 'defaite', 6, AT);
    expect(s.historique.some((h) => h.issue === 'victoire')).toBe(false);
    conclureDuel(s, rue(), [], 'victoire', 6, AT);
    expect(s.etat.combats).toBe(c);
    expect(validerSauvegarde(s)).toEqual([]);
  });
  it('Épreuve recommencée : chacun des trois adversaires compte une fois', () => {
    const s = partie();
    const f = 'Cendre' as Family;
    const duel = () => ouvrirDuel(s, duelEpreuve(f, s.etat.competitions.epreuves[f]?.etape ?? 0, s.etat, 500 + s.compteur, false), AT).duel;
    const c = s.etat.combats;
    for (let i = 0; i < 3; i++) { conclureDuel(s, duel(), [], 'victoire', 6, AT); conclureDuel(s, duel(), [], 'defaite', 6, AT); }
    expect(s.etat.combats).toBe(c + 1);
    conclureDuel(s, duel(), [], 'victoire', 6, AT);
    conclureDuel(s, duel(), [], 'victoire', 6, AT);
    expect(s.etat.combats).toBe(c + 2);
  });
  it('une sauvegarde d’avant (sans le champ) reste valide ; un champ mal formé est refusé', () => {
    const s = nouvelleSauvegarde(new Date(AT), 'Lou', 7);
    expect(validerSauvegarde(s)).toEqual([]);
    expect(validerSauvegarde({ ...s, dejaVaincus: [3] })).toHaveLength(1);
  });
});

describe('J10, J11 — textes et sons', () => {
  it('un effet masqué annulé a le son d’une annulation', () => {
    expect(sonDuTempsFort('masque', 'ANNULÉ')).toBe('annule');
    expect(sonDuTempsFort('masque', 'RÉUSSI')).toBe('activation');
  });
  it('Fournaise contre Rempart : les deux effets annoncent la moitié, jamais le quart ni les trois quarts', () => {
    const u: ClashUse[] = [{ slot: 0, def: cardDef('Cendre-4-fournaise'), mode: 'damage' }, { slot: 1, def: cardDef('Cendre-3-basic'), mode: 'rank' }];
    const out = computeClash({ p1: { primary: cardDef('Cendre-4-basic'), stance: 'assault', active: u, uses: u }, p2: { primary: cardDef('Ronce-4-rempart'), stance: 'guard', active: [], uses: [] } });
    const d = out.effects.filter((e) => e.effect === 'fournaise' || e.effect === 'rempart').map((e) => e.detail);
    expect(d).toEqual(Array(2).fill('effets compensés : la Garde absorbe la moitié de sa Puissance'));
  });
  it('Équinoxe : le verdict dit l’égalité', () => {
    const r = { publicScores: { p1: '4', p2: '4' }, outcome: 'win', winner: 'p1', guardWin: false, publicMultipliers: { p1: 1, p2: 1 }, stances: { p1: 'assault', p2: 'assault' }, powers: { p1: 12, p2: 12 }, baseDamage: { p1: 0, p2: 12 } } as unknown as ClashReport;
    expect(verdictText(r, 'p1')).toBe('Assauts à égalité (4 contre 4) : Équinoxe vous donne la victoire, 12 × 1 = 12.');
    expect(verdictText(r, 'p2')).toContain('au rival');
  });
});
