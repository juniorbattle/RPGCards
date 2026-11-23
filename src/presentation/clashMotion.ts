/**
 * ClashMotionDirector (mission M03 §4) — module PUR.
 *
 * Transforme le résultat DÉJÀ RÉSOLU par le moteur (rapport PUBLIC du Clash + événements visibles
 * du spectateur) en une chorégraphie : présentation face à face, charge, impact, issue, blessures,
 * nettoyage. Aucune règle n’est recalculée : le vainqueur, la Garde victorieuse, l’absorption
 * (victoire au Rang sans blessure) et les blessures viennent du moteur (`ClashReport`, `damage`).
 * Ne modifie ni PV, ni RNG, ni cartes, ni le temps d’un vrai tour.
 */
import { cardDef } from '../game/catalog/cards';
import { guardAbsorption, guardHalf } from '../game/engine/clash';
import type { ClashReport, GameEvent, PlayerId, SlotIndex, Stance } from '../game/model/types';
import type { BeatKind } from './beats';
import { tn, tr } from '../i18n';

export type Side = 'me' | 'opp';

/** Les six chorégraphies du contrat M03 (§4 A–C). */
export type ClashOutcome =
  | 'aa-win' // Assaut contre Assaut, priorité différente
  | 'aa-tie' // Assaut contre Assaut, égalité : impacts simultanés, aucun vainqueur
  | 'guard-holds' // Assaut contre Garde, la Garde gagne au Rang (égalité incluse) : Assaut repoussé
  | 'guard-breaks' // Assaut contre Garde, l’Assaut gagne ET blesse : la défense cède
  | 'guard-absorbs' // Assaut contre Garde, l’Assaut gagne au Rang MAIS 0 blessure : sans cas depuis l’avenant 07 (V3.3), gardé par prudence
  | 'gg-neutral'; // Garde contre Garde : neutralité

export interface ClashActor {
  side: Side;
  defId: string;
  stance: Stance;
  signature: boolean;
  /** Score public du Rang (« ? » si masqué par Dissimulation, « ∞ » pour une Signature). */
  score: string;
  power: number;
  /** Blessures reçues (moteur), 0 si aucune. */
  damageTaken: number;
  role: 'winner' | 'loser' | 'equal';
}

export interface ClashScript {
  turn: number;
  outcome: ClashOutcome;
  winner: Side | null;
  /** Côté en ASSAUT face à une GARDE (AG), sinon null. */
  attacker: Side | null;
  actors: Record<Side, ClashActor>;
  /** Grand libellé de l’issue (et sous-titre explicatif), sans information cachée. */
  verdict: string;
  detail: string;
  /** Conséquences en liste (preview M03, panneau « Résolution ») : Rang, absorption, blessures, défausse. */
  bullets: string[];
  tone: 'good' | 'bad' | 'warn' | 'neutral';
  /** Absorption de la Garde (AG, Assaut vainqueur) : Puissance d’Assaut contre Puissance de Garde. */
  absorption: { assault: number; guard: number; absorbed: number } | null;
  /** Double K.-O. → prolongation à 1 PV chacun (pas de faux écran de victoire). */
  overtime: boolean;
  /** Fin du duel sur ce Clash (victoire d’un camp). */
  finalBlow: Side | null;
  cancelled: Record<Side, SlotIndex[]>;
}

/** Étape de mise en scène associée à un temps de résolution (M02 `beats.ts`). */
export type MotionStep = 'present' | 'impact' | 'damage' | 'cleanup' | null;

export function stepForBeat(kind: BeatKind): MotionStep {
  switch (kind) {
    case 'rank': return 'present';
    case 'outcome': return 'impact';
    case 'damage': return 'damage';
    case 'destination': case 'repel': case 'overtime': case 'victory': return 'cleanup';
    default: return null;
  }
}

const sideOf = (viewer: PlayerId, p: PlayerId): Side => (p === viewer ? 'me' : 'opp');

/**
 * Construit le script depuis les événements VISIBLES du spectateur (seuls les publics sont lus) et
 * les Primaires révélées (publiques depuis la révélation simultanée ; sinon cherchées dans le lot).
 * Renvoie null s’il n’y a pas de Clash public dans le lot.
 */
export function buildClashScript(
  events: readonly GameEvent[],
  viewer: PlayerId,
  primaries: Record<PlayerId, { defId: string; stance: Stance }> | null = null,
): ClashScript | null {
  const pub = events.filter((e) => e.vis === 'public');
  const clash = pub.find((e) => e.kind === 'clash' && !(e.data as Record<string, unknown>).own);
  if (!clash) return null;
  const r = clash.data as unknown as ClashReport;
  let prim = primaries;
  if (!prim) {
    const revealed = pub.find((e) => e.kind === 'primariesRevealed');
    if (!revealed) return null;
    prim = revealed.data as Record<PlayerId, { defId: string; stance: Stance }>;
  }
  return scriptFromReport(r, prim, viewer, pub);
}

/** Variante directe (rapport + Primaires révélées déjà connues du spectateur). */
export function scriptFromReport(
  r: ClashReport,
  primaries: Record<PlayerId, { defId: string; stance: Stance }>,
  viewer: PlayerId,
  publicEvents: readonly GameEvent[] = [],
): ClashScript {
  const opp: PlayerId = viewer === 'p1' ? 'p2' : 'p1';
  const s = (p: PlayerId) => sideOf(viewer, p);
  const st = r.stances;
  const winner = r.winner ? s(r.winner) : null;
  let outcome: ClashOutcome;
  let attacker: Side | null = null;
  if (st.p1 === 'guard' && st.p2 === 'guard') outcome = 'gg-neutral';
  else if (st.p1 === 'assault' && st.p2 === 'assault') outcome = r.outcome === 'tie-assault' ? 'aa-tie' : 'aa-win';
  else {
    attacker = s(st.p1 === 'assault' ? 'p1' : 'p2');
    outcome = r.guardWin ? 'guard-holds' : r.zeroDamageRankWin ? 'guard-absorbs' : 'guard-breaks';
  }
  const actor = (p: PlayerId): ClashActor => {
    const def = cardDef(primaries[p].defId);
    const role: ClashActor['role'] = r.winner === null ? 'equal' : r.winner === p ? 'winner' : 'loser';
    return {
      side: s(p), defId: primaries[p].defId, stance: primaries[p].stance, signature: !!def.signature,
      score: r.publicScores[p] ?? '?', power: r.powers?.[p] ?? def.power, damageTaken: r.damage[p] ?? 0, role,
    };
  };
  const actors: Record<Side, ClashActor> = { me: actor(viewer), opp: actor(opp) };
  const overtime = publicEvents.some((e) => e.kind === 'overtime');
  const victory = publicEvents.find((e) => e.kind === 'victory');
  const finalBlow = victory ? s(victory.data.winner as PlayerId) : null;
  let verdict: string;
  let detail: string;
  let tone: ClashScript['tone'];
  let absorption: ClashScript['absorption'] = null;
  switch (outcome) {
    case 'aa-win': {
      const loser: Side = winner === 'me' ? 'opp' : 'me';
      const w = actors[winner!];
      const l = actors[loser];
      verdict = winner === 'me' ? tr('VOUS DOMINEZ AU RANG') : tr('LE RIVAL DOMINE AU RANG');
      const v = { gagnant: w.score, perdant: l.score, n: l.damageTaken, retour: w.damageTaken };
      if (l.damageTaken > 0) {
        if (loser === 'me') detail = w.damageTaken > 0 ? tr('Rang {gagnant} contre {perdant} : {n} blessure(s) pour vous ; {retour} en retour (effet fixe).', v) : tr('Rang {gagnant} contre {perdant} : {n} blessure(s) pour vous.', v);
        else detail = w.damageTaken > 0 ? tr('Rang {gagnant} contre {perdant} : {n} blessure(s) pour le rival ; {retour} en retour (effet fixe).', v) : tr('Rang {gagnant} contre {perdant} : {n} blessure(s) pour le rival.', v);
      } else detail = w.damageTaken > 0 ? tr('Rang {gagnant} contre {perdant} : aucune blessure ; {retour} en retour (effet fixe).', v) : tr('Rang {gagnant} contre {perdant} : aucune blessure.', v);
      tone = winner === 'me' ? 'good' : 'bad';
      break;
    }
    case 'aa-tie':
      verdict = tr('ÉGALITÉ — IMPACTS SIMULTANÉS');
      detail = tr('Rang {score} contre {scoreRival} : aucun vainqueur, chacun blesse l’autre (vous {damage}, rival {damageRival}).', { score: actors.me.score, scoreRival: actors.opp.score, damage: actors.me.damageTaken, damageRival: actors.opp.damageTaken });
      tone = 'warn';
      break;
    case 'guard-holds': {
      verdict = tr('GARDE VICTORIEUSE');
      const v = { gagnant: actors[winner!].score, perdant: actors[attacker!].score };
      detail = winner === 'me' ? tr('Vous tenez : Rang {gagnant} contre {perdant} (égalité gagnée par la Garde). Assaut repoussé, 0 dégât.', v) : tr('Le rival tient : Rang {gagnant} contre {perdant} (égalité gagnée par la Garde). Assaut repoussé, 0 dégât.', v);
      tone = winner === 'me' ? 'good' : 'bad';
      break;
    }
    case 'guard-breaks': {
      const g = actors[attacker === 'me' ? 'opp' : 'me'];
      verdict = tr('LA GARDE CÈDE');
      const v = { score: actors[attacker!].score, scoreGarde: g.score, power: actors[attacker!].power, powerGarde: g.power };
      detail = attacker === 'me'
        ? tn(g.damageTaken, 'Vous gagnez au Rang ({score} contre {scoreGarde}) : Puissance {power} contre Garde {powerGarde} → {n} blessure.', 'Vous gagnez au Rang ({score} contre {scoreGarde}) : Puissance {power} contre Garde {powerGarde} → {n} blessures.', v)
        : tn(g.damageTaken, 'Le rival gagne au Rang ({score} contre {scoreGarde}) : Puissance {power} contre Garde {powerGarde} → {n} blessure.', 'Le rival gagne au Rang ({score} contre {scoreGarde}) : Puissance {power} contre Garde {powerGarde} → {n} blessures.', v);
      tone = attacker === 'me' ? 'good' : 'bad';
      absorption = { assault: actors[attacker!].power, guard: g.power, absorbed: r.absorbed ?? guardAbsorption(actors[attacker!].power, g.power) };
      break;
    }
    case 'guard-absorbs': {
      const g = actors[attacker === 'me' ? 'opp' : 'me'];
      verdict = tr('VICTOIRE AU RANG · 0 BLESSURE · ABSORPTION');
      const v = { score: actors[attacker!].score, scoreGarde: g.score, power: actors[attacker!].power, absorbed: r.absorbed };
      detail = attacker === 'me'
        ? tr('Vous gagnez au Rang ({score} contre {scoreGarde}), mais la Garde absorbe tout : Puissance {power} − {absorbed} = 0.', v)
        : tr('Le rival gagne au Rang ({score} contre {scoreGarde}), mais la Garde absorbe tout : Puissance {power} − {absorbed} = 0.', v);
      tone = 'warn';
      absorption = { assault: actors[attacker!].power, guard: g.power, absorbed: r.absorbed ?? actors[attacker!].power };
      break;
    }
    default:
      verdict = tr('DEUX GARDES — AUCUN CLASH');
      detail = tr('Neutralité : aucun vainqueur, aucune blessure, aucun Repoussement.');
      tone = 'neutral';
  }
  if (overtime) detail += ` ${tr('Double K.-O. : prolongation, 1 PV chacun.')}`;
  // Conséquences ESSENTIELLES (M03.2 : trois au plus, lisibles sans le journal), dans l’ordre de
  // lecture et toutes issues du rapport public du moteur ; le détail reste dans le tiroir. Le départ
  // des deux Primaires en défausse est montré sur les cartes elles-mêmes (scène, temps « nettoyage »).
  const bullets: string[] = [];
  if (outcome === 'gg-neutral') bullets.push(tr('Deux Gardes : aucun Clash offensif.'));
  else if (outcome === 'aa-tie') bullets.push(tr('Égalité de Rang ({score} contre {scoreRival}) : aucun vainqueur.', { score: actors.me.score, scoreRival: actors.opp.score }));
  else if (outcome === 'guard-holds') {
    const v = { gagnant: actors[winner!].score, perdant: actors[attacker!].score };
    const egalite = actors[winner!].score === actors[attacker!].score;
    if (winner === 'me') bullets.push(egalite ? tr('Votre Garde gagne au Rang ({gagnant} contre {perdant}, égalité pour la Garde).', v) : tr('Votre Garde gagne au Rang ({gagnant} contre {perdant}).', v));
    else bullets.push(egalite ? tr('La Garde du rival gagne au Rang ({gagnant} contre {perdant}, égalité pour la Garde).', v) : tr('La Garde du rival gagne au Rang ({gagnant} contre {perdant}).', v));
  } else {
    const v = { gagnant: actors[winner!].score, perdant: actors[winner === 'me' ? 'opp' : 'me'].score };
    bullets.push(winner === 'me' ? tr('Vous gagnez au Rang ({gagnant} contre {perdant}).', v) : tr('Le rival gagne au Rang ({gagnant} contre {perdant}).', v));
  }
  if (absorption && outcome === 'guard-absorbs') bullets.push(tr('La Garde absorbe toute la Puissance ({power}).', { power: absorption.assault }));
  if (absorption && outcome === 'guard-breaks') {
    const v = { absorbed: absorption.absorbed, assault: absorption.assault, passe: absorption.assault - absorption.absorbed };
    bullets.push(absorption.absorbed < guardHalf(absorption.guard) ? tr('La Garde absorbe {absorbed} sur {assault} : {passe} de Puissance passe (au moins 1).', v) : tr('La Garde absorbe {absorbed} sur {assault} : {passe} de Puissance passe.', v));
  }
  if (outcome === 'guard-holds') bullets.push(tr('Assaut repoussé : aucune blessure.'));
  const hurt = (side: Side) => actors[side].damageTaken;
  if (outcome !== 'guard-holds') {
    if (hurt('me') === 0 && hurt('opp') === 0) bullets.push(tr('Aucune blessure infligée.'));
    else if (hurt('opp') > 0 && hurt('me') > 0) bullets.push(tr('Blessures simultanées : vous −{hurt} PV, rival −{hurtRival} PV.', { hurt: hurt('me'), hurtRival: hurt('opp') }));
    else bullets.push(hurt('opp') > 0 ? tr('Le rival perd {hurt} PV.', { hurt: hurt('opp') }) : tr('Vous perdez {hurt} PV.', { hurt: hurt('me') }));
  }
  if (overtime) bullets.push(tr('Double K.-O. : prolongation à 1 PV chacun.'));
  return {
    turn: r.turn, outcome, winner, attacker, actors, verdict, detail, bullets, tone, absorption, overtime, finalBlow,
    cancelled: { me: r.cancelled?.[viewer] ?? [], opp: r.cancelled?.[opp] ?? [] },
  };
}
