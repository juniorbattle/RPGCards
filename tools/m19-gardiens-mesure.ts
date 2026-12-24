// M19 — les cartes gardées (ADR 053) : mesure IA contre IA, avant et après. Le joueur suit la trame pour chacune des
// quatre familles d'accueil, avec le deck que la machine d'états lui donne au début du chapitre ; il est joué par l'IA
// « équilibré » (un ordre de grandeur, pas une mesure du plaisir de jeu).
//   - avant : le gardien jouait comme la rue, sans la carte (trois points sur dix ; les sept autres se ramassaient) ;
//   - après : il a la carte dans son deck et la joue ; rue aux chapitres I et II, cadet à partir du III.
// Usage : npx tsx tools/m19-gardiens-mesure.ts [duels par famille et par chapitre] [sortie.md]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { execSync } from 'node:child_process';
import { CATALOG, FAMILIES, type Family } from '../src/game/catalog/cards';
import { PROFILES } from '../src/game/ai/policy';
import { autoplay } from '../src/game/match';
import type { GameConfig } from '../src/game/model/types';
import { appliquer, chapitreDetaille, nouvelleAventure, type AventureEtat, type Evenement } from '../src/aventure/aventure';
import { variantesATrouver } from '../src/aventure/collecte';
import { siegeAventure, type DeckAv } from '../src/aventure/deck';
import { figureDe, ROLES } from '../src/aventure/modele';
import { adversaire, adversaireGardien, pvJoueur, roleGardien, type Adversaire } from '../src/aventure/paliers';
import { collectionDe } from '../src/aventure/registre';
import { niveauDe, techniquesAdverses } from '../src/aventure/rencontres';

const N = Number(process.argv[2] ?? 200);
const OUT = process.argv[3] ?? 'artifacts/qa/m19/gardiens/mesure.md';
const AT = '2026-12-24T12:00:00.000Z';
const CHAPITRES = ['I', 'II', 'III', 'IV', 'V'] as const;
const apply = (e: AventureEtat, evs: Evenement[]): AventureEtat => evs.reduce((x, ev) => { const r = appliquer(x, ev, AT); if (r.refus) throw new Error(`${ev.type} : ${r.refus}`); return r.etat; }, e);
const defi = (f: Family): Evenement[] => ROLES.flatMap((r) => { const id = figureDe(f, r).id; return [{ type: 'lancerDefi', figure: id }, { type: 'duelStructurant', figure: id, issue: 'victoire', duel: id }] as Evenement[]; });

/** L'état du joueur au début de chaque chapitre, et le nombre de victoires de la trame. */
function etats(f1: Family): Array<{ e: AventureEtat; combats: number }> {
  const [, f2, f3, f4] = [f1, ...FAMILIES.filter((f) => f !== f1)];
  let e = apply(nouvelleAventure(AT, 'Sondage'), [{ type: 'scene', id: 'P1' }, { type: 'scene', id: 'P2' }, { type: 'duelPrologue', issue: 'victoire', faits: { assautsGagnes: 0, gardesGagnees: 0, interferencesReussies: 0 } }, { type: 'confirmer', famille: f1 }]);
  const out = [{ e, combats: 1 }];
  e = apply(e, [...defi(f1), { type: 'engager', famille: f2! }]); out.push({ e, combats: 4 });
  e = apply(e, [...defi(f2!), { type: 'engager', famille: f3! }]); out.push({ e, combats: 7 });
  e = apply(e, [...defi(f3!), { type: 'engager', famille: f4! }]); out.push({ e, combats: 10 });
  e = apply(e, defi(f4!)); out.push({ e, combats: 13 });
  return out;
}

interface Cellule { v: number; n: number; jouee: number; pvJ: number; pvA: number }
const vide = (): Cellule => ({ v: 0, n: 0, jouee: 0, pvJ: 0, pvA: 0 });

function duel(e: AventureEtat, combats: number, adv: Adversaire, graine: number, carte: string | null, c: Cellule): void {
  const deck: DeckAv = { ...adv.deck, techniques: adv.deck.techniques.slice(0, techniquesAdverses(e)) };
  const cfg: GameConfig = { seed: graine, players: { p1: siegeAventure(e.deck, 'p1', pvJoueur(combats)), p2: siegeAventure(deck, 'p2', adv.pv) } };
  const m = autoplay(cfg, 200, [PROFILES.equilibre!, PROFILES[adv.profil ?? 'novice']!], ['p2', 'p1']);
  c.n++;
  if (m.state.winner === 'p1') c.v++;
  c.pvJ += pvJoueur(combats); c.pvA += adv.pv;
  if (carte) {
    const p2 = m.state.players.p2;
    const inst = Object.keys(m.state.cards).find((id) => m.state.cards[id]!.defId === carte && m.state.cards[id]!.owner === 'p2');
    if (inst && !p2.deck.includes(inst) && !p2.hand.includes(inst)) c.jouee++;
  }
}

const t0 = Date.now();
const avant = CHAPITRES.map(vide);
const apres = CHAPITRES.map(vide);
for (const [k, f1] of FAMILIES.entries()) {
  const liste = etats(f1);
  CHAPITRES.forEach((ch, i) => {
    const { e, combats } = liste[i]!;
    if (chapitreDetaille(e) !== ch) throw new Error(`chapitre attendu ${ch}, obtenu ${chapitreDetaille(e)}`);
    if (collectionDe(e.registre).basics.length < 1) throw new Error('aucune famille');
    const cartes = variantesATrouver(e);
    const niveau = niveauDe(e);
    for (let s = 1; s <= N; s++) {
      const graine = 7000 + 131 * s + 17 * k + 1009 * i;
      const carte = cartes[s % cartes.length]!;
      duel(e, combats, adversaire('rue', FAMILIES[s % 4]!, niveau), graine, null, avant[i]!);
      duel(e, combats, adversaireGardien(carte, ch, niveau), graine, carte, apres[i]!);
      if (!CATALOG[carte]) throw new Error(carte);
    }
  });
}

const pc = (a: number, b: number) => `${((100 * a) / b).toFixed(1).replace('.', ',')} %`;
const moy = (a: number, b: number) => Math.round(a / b);
const head = execSync('git rev-parse --short HEAD').toString().trim();
const lignes = CHAPITRES.map((ch, i) => `| ${ch} | ${roleGardien(ch) === 'rue' ? 'rue' : 'cadet'} | ${moy(apres[i]!.pvJ, apres[i]!.n)} | ${moy(avant[i]!.pvA, avant[i]!.n)} → ${moy(apres[i]!.pvA, apres[i]!.n)} | ${pc(avant[i]!.v, avant[i]!.n)} | ${pc(apres[i]!.v, apres[i]!.n)} | ${pc(apres[i]!.jouee, apres[i]!.n)} |`);
const rapport = `# Cartes gardées (ADR 053) : mesure IA contre IA

Base : \`${head}\` avec les changements du lot. ${N} duels par famille d'accueil et par chapitre (${4 * N} par ligne), joueur « équilibré »,
gardien « novice », Techniques à armes égales, l'adversaire verrouille en premier. Ordre de grandeur, pas une mesure du plaisir de jeu.

| Chapitre | Gardien | PV du joueur | PV adverses (avant → après) | Victoires avant (rue, sans la carte) | Victoires après | La carte en jeu a été jouée |
|---|---|---|---|---|---|---|
${lignes.join('\n')}

Avant, sept des dix cartes se ramassaient sans duel. PV : les trois gardiens donnaient +3 PV chacun (jusqu'à +9) ; les dix n'en donnent plus.
`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rapport);
console.log(rapport);
console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
