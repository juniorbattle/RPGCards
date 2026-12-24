/**
 * M19 — la carte (`docs/m19/01` et `02`) : qui se tient dans chaque quartier, l'objectif et où il se joue, le chemin, les
 * médaillons et les enjeux.
 */
import { describe, expect, it } from 'vitest';
import { appliquer, nouvelleAventure, type AventureEtat, type Evenement } from '../src/aventure/aventure';
import { carteDeLaVille, enjeuFiche, pvEnJeu, REPONSES, SCENES_CARTE } from '../src/aventure/carte';
import { etatDepart, type Depart } from '../src/aventure/departs';
import { poses } from '../src/aventure/directeur';
import { recompensePoint } from '../src/aventure/collecte';
import { POINTS_COLLECTE } from '../src/aventure/collecteDonnees';
import { joueursDeCarte, ILOTS_RECIT, suiteRecit } from '../src/aventure/guide';
import { FIGURES } from '../src/aventure/modele';
import { nouvelleSauvegarde } from '../src/aventure/sauvegarde';
import { FAMILIES, type Family } from '../src/game/catalog/cards';
import type { IlotId } from '../src/ville/ilots';

const AT = '2026-12-23T12:00:00.000Z';

function partie(f: Family, chapitre: Depart = 'I') {
  const s = nouvelleSauvegarde(new Date(AT), 'Essai', 31);
  s.etat = etatDepart(appliquer(s.etat, { type: 'scene', id: 'P1' }, AT).etat, chapitre, f, AT);
  return s;
}

function carte(s: ReturnType<typeof partie>, o: { dernier?: string; garder?: { zone: IlotId; cle: string } } = {}) {
  const suite = suiteRecit(s.etat, { ilots: ILOTS_RECIT, ici: 'quai', quaiRangs: true, dernier: o.dernier });
  return carteDeLaVille({ etat: s.etat, suite, ilots: ILOTS_RECIT, posesDe: (ilot) => poses(s.directeur, s.etat, ilot, true), rue: joueursDeCarte(s.directeur, s.etat, ILOTS_RECIT, true, o.dernier), garder: o.garder });
}

function faire(e: AventureEtat, ev: Evenement): AventureEtat {
  const r = appliquer(e, ev, AT);
  expect(r.refus).toBeUndefined();
  return r.etat;
}

describe('carte d’un quartier', () => {
  it('chapitre I, voie de la Cendre : un objectif sur le Quai, une cible, le chemin du chapitre', () => {
    const c = carte(partie('Cendre'));
    expect(c.zone).toBe('quai');
    expect(c.objectif).toMatchObject({ cle: 'cadet-Cendre', titre: 'Défiez Tessa', detail: 'Cadette de la Cendre, sur le Quai', ilot: 'quai', action: null });
    expect(c.marques.filter((m) => m.cible).map((m) => m.id)).toEqual(['cadet-Cendre']);
    expect(c.chemin!.map((x) => [x.nom, x.etat])).toEqual([['Tessa', 'ici'], ['Kaï', 'apres'], ['Bran', 'apres']]);
    const ids = c.marques.map((m) => m.id);
    // la suite de la maison est dans le chemin, pas sur la carte ; la Ronce reste visible, raison donnée
    expect(ids).not.toContain('brasDroit-Cendre');
    expect(ids).not.toContain('chef-Cendre');
    const gaspard = c.marques.find((m) => m.id === 'cadet-Ronce')!;
    expect(gaspard.genre).toBe('verrou');
    expect(gaspard.raison).toBeTruthy();
    // le docker est à l'entraînement, seul ou sous le médaillon commun
    expect(c.marques.find((m) => m.id === 'rue-docker' || m.groupe?.some((x) => x.id === 'rue-docker'))!.genre).toBe('entrainement');
  });

  it('chacun a sa place, d’ouest en est, sans recouvrement, dans tous les quartiers', () => {
    for (const f of FAMILIES) {
      for (const d of ['I', 'II', 'III', 'IV'] as const) {
        for (const zone of ILOTS_RECIT) {
          const c = carte(partie(f, d), { garder: { zone, cle: carte(partie(f, d)).objectif.cle } });
          const xs = c.marques.map((m) => m.at.x);
          expect(new Set(xs).size).toBe(xs.length);
          expect(xs).toEqual([...xs].sort((a, b) => a - b));
          expect(xs.every((x) => SCENES_CARTE[c.zone].places.includes(x))).toBe(true);
          // une carte que personne ne garde n'a pas d'apparence
          const gens = c.marques.filter((m) => m.apparence).map((m) => m.apparence);
          expect(new Set(gens).size).toBe(gens.length);
        }
      }
    }
  });

  it('les autres voies : la carte s’ouvre sur le quartier de la personne, et l’on peut aller ailleurs', () => {
    for (const [f, ilot] of [['Voile', 'ruelles'], ['Astre', 'parvis']] as const) {
      const c = carte(partie(f));
      expect(c.zone).toBe(ilot);
      expect(c.marques.find((m) => m.cible)!.id).toBe(`cadet-${f}`);
      expect(c.quartiers.filter((q) => q.objectif).map((q) => q.id)).toEqual([ilot]);
      const quai = carte(partie(f), { garder: { zone: 'quai', cle: c.objectif.cle } });
      expect(quai.zone).toBe('quai');
      expect(quai.marques.some((m) => m.cible)).toBe(false);
      // un objectif qui change ramène à son quartier
      expect(carte(partie(f), { garder: { zone: 'quai', cle: 'autre' } }).zone).toBe(ilot);
    }
  });

  it('le choix de la voie : quatre personnes, chacune avec son quartier', () => {
    const s = nouvelleSauvegarde(new Date(AT), 'Essai', 31);
    let e = appliquer(nouvelleAventure(AT), { type: 'scene', id: 'P1' }, AT).etat;
    e = faire(e, { type: 'scene', id: 'P2' });
    e = faire(e, { type: 'duelPrologue', issue: 'victoire', faits: { assautsGagnes: 2, gardesGagnees: 2, interferencesReussies: 0 } });
    e = faire(e, { type: 'scene', id: 'P6' });
    s.etat = e;
    const c = carte(s);
    expect(c.objectif.titre).toBe('Choisissez votre voie');
    expect(c.objectif.cibles.map((x) => x.id).sort()).toEqual(['emissaire-Astre', 'emissaire-Cendre', 'emissaire-Ronce', 'emissaire-Voile']);
    expect(c.chemin).toBeNull();
    expect(c.marques.filter((m) => m.cible).every((m) => m.parler === 'etape')).toBe(true);
    expect(c.quartiers.filter((q) => q.objectif).map((q) => q.id).sort()).toEqual(['parvis', 'quai', 'ruelles']);
  });

  it('après Tessa : Kaï surgit sans s’annoncer, derrière « Suite du récit »', () => {
    const s = partie('Cendre');
    s.etat = faire(s.etat, { type: 'lancerDefi', figure: 'cadet-Cendre' });
    s.etat = faire(s.etat, { type: 'duelStructurant', figure: 'cadet-Cendre', issue: 'victoire', duel: 'a1', variante: 'Cendre-3-ferveur' });
    const c = carte(s, { dernier: 'cadet-Cendre' });
    expect(c.objectif).toMatchObject({ cle: 'rival:K1', action: 'suite', ilot: 'quai' });
    expect(c.marques.some((m) => m.apparence === 'braise')).toBe(false);
    expect(c.marques.find((m) => m.id === 'cadet-Cendre')!.genre).toBe('battue');
    expect(c.chemin!.map((x) => x.etat)).toEqual(['fait', 'ici', 'apres']);
  });

  it('chapitre II : Kaï sur le Quai, puis la Salle des Bannières, sans revanche perdue', () => {
    const s = partie('Cendre', 'II');
    expect(carte(s).objectif.cle).toBe('rival:K2');
    s.etat = faire(s.etat, { type: 'rival', id: 'K2', issue: 'victoire' });
    const c = carte(s, { dernier: 'rival:K2' });
    expect(c.objectif).toMatchObject({ action: 'bannieres', ilot: 'quai' });
    // les trois duellistes battus restent jouables, à leur place ou sous « Revanches »
    const battus = c.marques.flatMap((m) => (m.genre === 'revanches' ? m.groupe!.map((x) => x.id) : [m.id]));
    for (const id of ['cadet-Cendre', 'brasDroit-Cendre', 'chef-Cendre']) expect(battus).toContain(id);
  });

  it('trop de monde sur le Quai : les battus se rangent sous « Revanches », rien n’est perdu', () => {
    const s = partie('Cendre', 'III');
    // Kaï, qui doit surgir, ne s’affiche pas d’avance : sa revanche revient ensuite
    s.etat = faire(s.etat, { type: 'rival', id: 'K3', issue: 'victoire' });
    const c = carte(s, { garder: { zone: 'quai', cle: carte(s).objectif.cle } });
    expect(c.marques.length).toBeLessThanOrEqual(SCENES_CARTE.quai.places.length);
    const battus = c.marques.flatMap((m) => (m.genre === 'revanches' ? m.groupe!.map((x) => x.id) : m.genre === 'battue' ? [m.id] : []));
    for (const id of ['cadet-Cendre', 'brasDroit-Cendre', 'chef-Cendre']) expect(battus).toContain(id);
  });

  it('après les quatre chefs : le Championnat, auprès du héraut', () => {
    const s = partie('Cendre', 'V');
    s.etat = faire(s.etat, { type: 'rival', id: 'K5', issue: 'victoire' });
    const c = carte(s, { dernier: 'rival:K5' });
    expect(c.objectif).toMatchObject({ titre: 'Le Championnat des Champions', action: 'championnat', ilot: 'cour' });
    expect(c.zone).toBe('cour');
    expect(c.marques.find((m) => m.id === 'heraut')).toMatchObject({ cible: true, parler: 'etape' });
  });

  it('chaque figure a ses deux réponses', () => {
    for (const f of FIGURES) expect(REPONSES[f.id], f.id).toHaveLength(2);
  });
});

/** Les identifiants d'un quartier, groupes dépliés. */
const tous = (c: ReturnType<typeof carte>) => c.marques.flatMap((m) => (m.groupe ? m.groupe.map((x) => x.id) : [m.id]));
const dans = (s: ReturnType<typeof partie>, zone: IlotId) => carte(s, { garder: { zone, cle: carte(s).objectif.cle } });

describe('ce qui ne se trouvait qu’à pied', () => {
  it('chaque carte allumée de la chasse est sur la carte de son quartier, gardée ou non', () => {
    for (const d of ['I', 'II', 'III', 'IV', 'V'] as const) {
      const s = partie('Cendre', d);
      const rang = ['I', 'II', 'III', 'IV', 'V'].indexOf(d);
      for (const zone of ILOTS_RECIT) {
        const attendues = POINTS_COLLECTE.filter((p) => p.ilot === zone && ['I', 'II', 'III', 'IV', 'V'].indexOf(p.chapitre) <= rang);
        const c = dans(s, zone);
        const vues = c.marques.filter((m) => m.genre === 'lueur').flatMap((m) => m.groupe ?? [m]);
        expect(vues.map((m) => m.id).sort(), `${d} ${zone}`).toEqual(attendues.map((p) => `collecte:${p.id}`).sort());
        for (const m of vues) {
          const p = attendues.find((x) => `collecte:${x.id}` === m.id)!;
          expect(m.apparence).toBe(p.gardien?.apparence ?? '');
        }
        expect(c.quartiers.find((q) => q.id === zone)!.lueurs).toBe(attendues.length);
      }
    }
  });

  it('une carte ramassée disparaît ; un gardien battu s’efface, sa carte reste', () => {
    const s = partie('Cendre', 'II');
    s.etat = faire(s.etat, { type: 'gardien', point: 'parvis-tableau', issue: 'victoire' });
    expect(dans(s, 'parvis').marques.find((m) => m.point === 'parvis-tableau')!.apparence).toBe('');
    s.etat = faire(s.etat, { type: 'collecte', point: 'parvis-tableau', variante: recompensePoint(s.etat, 'parvis-tableau', 31)! });
    expect(dans(s, 'parvis').marques.some((m) => m.point === 'parvis-tableau')).toBe(false);
  });

  it('les membres des familles et la revanche de Kaï s’entraînent sur la carte, une fois par chapitre', () => {
    const s = partie('Cendre', 'III');
    s.etat = faire(s.etat, { type: 'rival', id: 'K3', issue: 'victoire' });
    const dansLaVille = () => ILOTS_RECIT.flatMap((z) => tous(dans(s, z)));
    expect(dansLaVille()).toContain('membre-Cendre');
    expect(joueursDeCarte(s.directeur, s.etat, ILOTS_RECIT, true).map((j) => j.id)).toContain('rival-kai');
    // jamais deux duels de suite contre Kaï
    expect(joueursDeCarte(s.directeur, s.etat, ILOTS_RECIT, true, 'rival:K3').map((j) => j.id)).not.toContain('rival-kai');
    s.directeur = { ...s.directeur, vus: { 'membre-Cendre': { issue: 'victoire', battement: 0, chapitre: 'III' } } };
    expect(dansLaVille()).not.toContain('membre-Cendre');
  });

  it('trop de monde : les joueurs d’entraînement se rangent sous un seul médaillon, personne n’est perdu', () => {
    let groupes = 0;
    for (const f of FAMILIES) {
      for (const d of ['II', 'III', 'IV', 'V'] as const) {
        const s = partie(f, d);
        const attendus = joueursDeCarte(s.directeur, s.etat, ILOTS_RECIT, true);
        for (const zone of ILOTS_RECIT) {
          const c = dans(s, zone);
          expect(c.marques.length).toBeLessThanOrEqual(SCENES_CARTE[zone].places.length);
          groupes += c.marques.filter((m) => m.id === 'entrainement').length;
          const kaiAttendu = c.objectif.cle.startsWith('rival:');
          const apparences = new Set(c.marques.flatMap((m) => [m.apparence]));
          for (const j of attendus.filter((x) => x.ilot === zone)) {
            // sauf la même personne déjà là sous un autre titre, ou Kaï qu'on attend
            if (j.id === 'rival-kai' && (kaiAttendu || apparences.has('braise'))) continue;
            expect(tous(c), `${f} ${d} ${zone}`).toContain(j.id);
          }
        }
      }
    }
    // le cas se présente bien (le Quai, en fin de récit)
    expect(groupes).toBeGreaterThan(0);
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
