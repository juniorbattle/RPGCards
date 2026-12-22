/**
 * Séquenceur de résolution (mission M02 §4) — module PUR.
 * Transforme les événements DÉJÀ RÉSOLUS par le moteur (filtrés pour le spectateur) en une suite
 * de « temps » lisibles : choix révélés → Interférences → Rang → issue / absorption → dégâts →
 * conséquences (soins, effets, Insight, destinations, Repoussement) → prolongation / fin.
 * Aucun recalcul de règle : les nombres viennent des événements et du rapport public du Clash.
 */
import { cardDef, cardTitle, EFFECTS, type EffectId } from '../game/catalog/cards';
import type { ClashReport, GameEvent, PlayerId, RevealedTactic, Stance } from '../game/model/types';
import { verdictText } from '../game/visibility/journal';
import { tr } from '../i18n';
import { nomTechnique } from '../game/catalog/techniques';

export type BeatKind = 'tactics' | 'interference' | 'rank' | 'outcome' | 'damage' | 'heal' | 'effect' | 'insight' | 'destination' | 'repel' | 'overtime' | 'victory';

export interface Beat {
  kind: BeatKind;
  title: string;
  detail: string;
  tone: 'neutral' | 'good' | 'bad' | 'warn';
  /** Éléments à mettre en avant : 'me-primary', 'opp-slot-0', 'me-hp'… */
  focus: string[];
  /** Événements portés par ce temps (FX, réactions, journal au bon moment). */
  events: GameEvent[];
}

/** Ordre pédagogique des temps (le moteur reste l’ordre de vérité ; ici on présente). */
export const BEAT_ORDER: BeatKind[] = ['tactics', 'interference', 'rank', 'outcome', 'damage', 'heal', 'effect', 'insight', 'destination', 'repel', 'overtime', 'victory'];
const ORDER = BEAT_ORDER;
/** Libellé d’un mode tactique (évalué à l’appel : la langue est celle du moment). */
const modeLabel = (mode: string): string => (mode === 'keep' ? tr('conserve') : mode === 'rank' ? tr('Rang') : mode === 'damage' ? tr('Dégâts') : tr('Interférence'));
/** Une famille masquée (« Cendre masquée »), ou « neutre masquée » : une Secondaire sans famille (avenant M10-A). */
const familleMasquee = (family: unknown): string => tr('{famille} masquée', { famille: (family ?? tr('neutre')) as string });

export interface BeatContext {
  viewer: PlayerId;
  primaries: Record<PlayerId, { defId: string; stance: Stance }> | null;
}

const otherOf = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/** Indice de début de la séquence de résolution dans un lot (événement `tacticsRevealed`), ou -1. */
export function resolutionStart(events: readonly GameEvent[]): number {
  return events.findIndex((e) => e.kind === 'tacticsRevealed' && e.vis === 'public');
}

export function buildResolutionBeats(events: readonly GameEvent[], ctx: BeatContext): Beat[] {
  const me = ctx.viewer;
  const opp = otherOf(me);
  const who = (p: unknown) => (p === me ? tr('Vous') : tr('Le rival'));
  const side = (p: unknown) => (p === me ? 'me' : 'opp');
  const beats: Beat[] = [];
  const vis = events.filter((e) => e.vis === 'public' || e.vis === me);
  const clash = vis.find((e) => e.kind === 'clash' && e.vis === 'public');
  const report = clash ? (clash.data as unknown as ClashReport) : null;
  const tactics = vis.find((e) => e.kind === 'tacticsRevealed');

  // 1. Choix tactiques révélés
  if (tactics) {
    const d = tactics.data as Record<PlayerId, Array<RevealedTactic | null>>;
    const fmt = (p: PlayerId) => {
      const list = (d[p] ?? []).filter(Boolean) as RevealedTactic[];
      const used = list.filter((x) => x.mode !== 'keep');
      if (!list.length) return tr('aucune Secondaire active');
      if (!used.length) return tr('conserve tout');
      return used.map((x) => {
        const qui = x.masked ? familleMasquee(x.family) : cardDef(x.defId!).name;
        const mode = modeLabel(x.mode);
        if (x.mode === 'interfere') return tr('{qui} → {mode} (case {n})', { qui, mode, n: (x.target ?? 0) + 1 });
        return `${qui} → ${mode}${x.value !== null ? ` ${x.mode === 'rank' ? '+' : '×'}${x.value}` : ''}`;
      }).join(', ');
    };
    beats.push({ kind: 'tactics', title: tr('Choix secrets révélés'), detail: tr('Vous : {vous}. Rival : {rival}.', { vous: fmt(me), rival: fmt(opp) }), tone: 'neutral', focus: ['me-slots', 'opp-slots'], events: [tactics] });
  }

  // 2. Interférences (une passe, simultanées)
  for (const e of vis.filter((x) => x.kind === 'interference')) {
    const d = e.data as Record<string, any>;
    const target = d.targetDefId ? cardDef(d.targetDefId).name : d.targetFamily ? tr('{targetFamily} masquée', { targetFamily: d.targetFamily }) : tr('carte masquée');
    const ok = !!d.success;
    const issue = ok ? tr('RÉUSSIE') : tr('ÉCHEC');
    beats.push({
      kind: 'interference',
      title: d.player === me ? tr('Vous Interférez sur {target} : {issue}', { target, issue }) : tr('Le rival Interfère sur {target} : {issue}', { target, issue }),
      detail: ok
        ? [tr('Le soutien visé est ANNULÉ (il ne compte pas).'), ...(d.cancelled ? [tr('Cette Interférence est elle-même annulée en retour (passe simultanée unique).')] : [])].join(' ')
        : tr('Sans effet : {reason}.', { reason: d.reason }),
      tone: ok ? (d.player === me ? 'good' : 'bad') : 'neutral',
      focus: [`${side(otherOf(d.player))}-slot-${d.target}`, `${side(d.player)}-slot-${d.slot}`],
      events: [e],
    });
  }

  if (report) {
    // 3. Rang (score de confrontation, affinité, ∞)
    const scoreParts = (p: PlayerId): string => {
      const prim = ctx.primaries?.[p];
      if (!prim) return report.publicScores[p] ?? '?';
      const def = cardDef(prim.defId);
      if (def.signature) return tr('∞ ({name}, Signature)', { name: def.name });
      const parts = [`${def.name} ${def.rank}`];
      const list = ((tactics?.data as Record<PlayerId, Array<RevealedTactic | null>> | undefined)?.[p] ?? []).filter(Boolean) as RevealedTactic[];
      let somme = def.rank ?? 0;
      for (const t of list) {
        if (t.mode !== 'rank') continue;
        const cancelled = report.cancelled?.[p]?.includes(t.slot);
        const name = t.masked ? familleMasquee(t.family) : cardDef(t.defId!).name;
        if (!cancelled) somme += typeof t.value === 'number' ? t.value : NaN;
        parts.push(cancelled ? tr('{name} (annulé)', { name }) : t.affinity ? tr('{name} +{value} (affinité +1)', { name, value: t.value ?? '?' }) : `${name} +${t.value ?? '?'}`);
      }
      // Harmonie : son bonus dépend des annulations, il n'est pas dans la valeur révélée ; le total doit tomber juste
      const reste = Number(report.publicScores[p]) - somme;
      if (reste > 0) parts.push(`${EFFECTS.harmonie.name} +${reste}`);
      return `${report.publicScores[p]} = ${parts.join(' + ')}`;
    };
    beats.push({
      kind: 'rank',
      title: tr('Rang : Vous {score} contre {scoreRival}', { score: report.publicScores[me], scoreRival: report.publicScores[opp] }),
      detail: tr('Vous : {vous}. Rival : {rival}. Le Rang décide la priorité ; la Puissance décide les blessures.', { vous: scoreParts(me), rival: scoreParts(opp) }),
      tone: 'neutral',
      focus: ['me-primary', 'opp-primary'],
      events: [],
    });

    // 4. Issue et absorption (avenant 07 : `zero` n’a plus de cas, un Assaut vainqueur blesse toujours ; gardé par prudence)
    const zero = report.zeroDamageRankWin;
    const w = report.winner;
    let title: string;
    if (report.outcome === 'tie-assault') title = tr('Égalité de priorité : impacts simultanés');
    else if (report.outcome === 'double-guard') title = tr('Deux Gardes : aucun Clash offensif');
    else if (report.guardWin) title = w === me ? tr('Votre Garde tient : Assaut bloqué') : tr('La Garde du rival tient : Assaut bloqué');
    else if (zero) title = w === me ? tr('Vous gagnez au Rang… mais 0 blessure') : tr('Le rival gagne au Rang… mais 0 blessure');
    else title = w === me ? tr('Vous dominez le Clash') : tr('Le rival domine le Clash');
    beats.push({
      kind: 'outcome',
      title,
      detail: zero
        ? tr('La Garde absorbe tout : Puissance {power} − {absorbed} = 0. Victoire au Rang, aucune blessure.', { power: report.powers[w!], absorbed: report.absorbed })
        : verdictText(report, me),
      tone: zero ? 'warn' : w === me ? 'good' : w === null ? 'neutral' : 'bad',
      focus: zero || report.guardWin ? ['me-primary', 'opp-primary'] : [w === me ? 'opp-hp' : 'me-hp'],
      events: [clash!, ...vis.filter((x) => x.kind === 'clash' && x !== clash)],
    });
  }

  // 5. Dégâts (simultanés), soins
  const dmg = vis.filter((x) => x.kind === 'damage');
  if (dmg.length) {
    const parts = dmg.map((e) => {
      const d = e.data as Record<string, any>;
      const v = { amount: d.amount, fixed: d.fixed };
      if (d.player === me) return d.fixed ? tr('Vous perdez {amount} PV (dont {fixed} fixes)', v) : tr('Vous perdez {amount} PV', v);
      return d.fixed ? tr('Le rival perd {amount} PV (dont {fixed} fixes)', v) : tr('Le rival perd {amount} PV', v);
    });
    const mult = report ? tr('Multiplicateur : vous ×{vous}, rival ×{rival}.', { vous: report.publicMultipliers[me], rival: report.publicMultipliers[opp] }) : '';
    const impacts = dmg.length > 1 ? tr('Impacts simultanés.') : '';
    beats.push({
      kind: 'damage',
      title: parts.join(' · '),
      detail: impacts ? `${impacts} ${mult}` : mult,
      tone: dmg.some((e) => e.data.player === me) && dmg.length === 1 ? 'bad' : 'good',
      focus: dmg.map((e) => `${side(e.data.player)}-hp`),
      events: dmg,
    });
  }
  for (const e of vis.filter((x) => x.kind === 'heal')) {
    const d = e.data as Record<string, any>;
    beats.push({ kind: 'heal', title: d.player === me ? tr('Vous récupérez {amount} PV', { amount: d.amount }) : tr('Le rival récupère {amount} PV', { amount: d.amount }), detail: tr('Soin appliqué après le Clash (sans dépasser le maximum).'), tone: d.player === me ? 'good' : 'bad', focus: [`${side(d.player)}-hp`], events: [e] });
  }

  // 6. Effets nommés (ARMÉ → RÉUSSI / CONDITION NON REMPLIE / ANNULÉ). L’effet d’une Secondaire
  // camouflée n’a qu’une forme générique publique (ADR 011) ; son propriétaire lit la forme privée.
  const ownSlot = (x: GameEvent) => `${x.data.player}|${x.data.slot}`;
  const owned = new Set(vis.filter((x) => x.kind === 'effect' && x.data.own).map(ownSlot));
  const effects = vis.filter((x) => x.kind === 'effect' && !(x.data.masked && owned.has(ownSlot(x))));
  const effLine = (e: GameEvent): string => {
    const d = e.data as Record<string, any>;
    const st = d.status === 'success' ? tr('RÉUSSI') : d.status === 'cancelled' ? tr('ANNULÉ') : tr('non rempli');
    if (d.masked) {
      const v = { famille: (d.family ?? tr('neutre')) as string, status: st };
      return d.player === me ? tr('Effet masqué (vous, {famille}) : {status}', v) : tr('Effet masqué (rival, {famille}) : {status}', v);
    }
    const name = d.technique ? nomTechnique(String(d.effect).replace(/^./, (c: string) => c.toUpperCase())) : EFFECTS[d.effect as EffectId]?.name ?? String(d.effect);
    if (d.own) return tr('{name} (vous, masquée) : {status}', { name, status: st });
    return d.player === me ? tr('{name} (vous) : {status}', { name, status: st }) : tr('{name} (rival) : {status}', { name, status: st });
  };
  // M12 (contrat 2) : un temps par effet réussi, annulé ou masqué (sa mise en avant au premier plan) ; les conditions
  // non remplies, regroupées en un seul temps discret.
  const effFocus = (d: Record<string, any>): string[] => (d.slot !== undefined && d.slot !== null ? [`${side(d.player)}-slot-${d.slot}`] : []);
  for (const e of effects.filter((x) => x.data.status !== 'failed')) {
    const d = e.data as Record<string, any>;
    beats.push({ kind: 'effect', title: effLine(e), detail: String(d.detail ?? ''), tone: d.status === 'cancelled' ? 'warn' : d.player === me ? 'good' : 'bad', focus: effFocus(d), events: [e] });
  }
  const failedEff = effects.filter((x) => x.data.status === 'failed');
  if (failedEff.length) {
    const lines = failedEff.map(effLine);
    beats.push({ kind: 'effect', title: lines[0]! + (lines.length > 1 ? ` (+${lines.length - 1})` : ''), detail: lines.join(' · '), tone: 'neutral', focus: [], events: failedEff });
  }
  // Insight : la forme privée complète (propriétaire d’une carte masquée) remplace la forme publique.
  const insOwn = new Set(vis.filter((x) => x.kind === 'insight' && x.data.own).map((x) => x.data.player));
  const ins = vis.filter((x) => x.kind === 'insight' && x.data.gain && (x.data.own || !insOwn.has(x.data.player)));
  if (ins.length) beats.push({ kind: 'insight', title: ins.map((e) => tr('{who} : +1 Insight', { who: who(e.data.player) })).join(' · '), detail: ins.map((e) => `${who(e.data.player)} (${(e.data.reasons as string[]).join(', ')})`).join(' · '), tone: 'neutral', focus: ins.map((e) => `${side(e.data.player)}-insight`), events: ins });
  // Avenant 09 : Insight retiré (Éclipse).
  const drains = vis.filter((x) => x.kind === 'insight' && x.data.drain);
  if (drains.length) beats.push({ kind: 'insight', title: drains.map((e) => tr('{who} : −{drain} Insight', { who: who(e.data.player), drain: String(e.data.drain) })).join(' · '), detail: drains.map((e) => `${who(e.data.player)} (${(e.data.reasons as string[]).join(', ')}) → ${e.data.insight}/2`).join(' · '), tone: drains.some((e) => e.data.player === me) ? 'bad' : 'good', focus: drains.map((e) => `${side(e.data.player)}-insight`), events: drains });

  // 7. Destinations des Secondaires engagées, Repoussement
  const dest = vis.filter((x) => x.kind === 'destination' || x.kind === 'primaryReturned');
  if (dest.length) {
    const special = dest.filter((e) => e.data.dest !== 'discard');
    beats.push({
      kind: 'destination',
      title: tr('{n} Secondaire(s) engagée(s) consommée(s)', { n: dest.filter((e) => e.kind === 'destination').length }),
      detail: special.length ? special.map((e) => {
        if (e.kind === 'primaryReturned') {
          const v = { cardTitle: cardTitle(cardDef(e.data.defId as string)) };
          return e.data.player === me ? tr('Primaire {cardTitle} (vous) → retour en main', v) : tr('Primaire {cardTitle} (le rival) → retour en main', v);
        }
        // `reason` est un identifiant brut (Lierre ou Ancrage) : le nom affiché est celui de la carte (la Technique reste telle quelle)
        const reason = e.data.reason === 'Lierre' ? EFFECTS.lierre.name : nomTechnique(String(e.data.reason ?? 'Ancrage'));
        return `${e.data.defId ? cardDef(e.data.defId as string).name : tr('carte masquée')} → ${e.data.dest === 'top' ? tr('sommet de la pioche') : e.data.dest === 'bottom' ? tr('sous la pioche') : tr('reste active ({reason})', { reason })}`;
      }).join(' · ') : tr('Toutes rejoignent leur défausse ; les Secondaires conservées restent en jeu.'),
      tone: 'neutral', focus: ['me-slots', 'opp-slots'], events: dest,
    });
  }
  for (const e of vis.filter((x) => x.kind === 'repel' || x.kind === 'repelSkipped')) {
    const d = e.data as Record<string, any>;
    beats.push({ kind: 'repel', title: e.kind === 'repelSkipped' ? tr('{who} renonce au Repoussement', { who: who(d.player) }) : tr('Repoussement : {what} renvoyée', { what: d.defId ? cardTitle(cardDef(d.defId)) : tr('une Secondaire cachée') }), detail: d.dest === 'bottom' ? tr('Sous la pioche de son propriétaire.') : tr('Dans la main de son propriétaire : elle devra être reposée et rechargée.'), tone: 'neutral', focus: [], events: [e] });
  }

  // 8. Prolongation / fin
  for (const e of vis.filter((x) => x.kind === 'overtime')) beats.push({ kind: 'overtime', title: tr('DOUBLE K.-O. — prolongation'), detail: tr('1 PV chacun ; cartes, terrain et Insight conservés.'), tone: 'warn', focus: ['me-hp', 'opp-hp'], events: [e] });
  for (const e of vis.filter((x) => x.kind === 'victory')) beats.push({ kind: 'victory', title: e.data.winner === me ? tr('Victoire !') : tr('Défaite'), detail: e.data.winner === me ? tr('Le rival tombe à 0 PV.') : tr('Vous tombez à 0 PV.'), tone: e.data.winner === me ? 'good' : 'bad', focus: [], events: [e] });

  // Ordre pédagogique stable (le moteur reste l’ordre de vérité ; ici on présente).
  return beats.map((b, i) => ({ b, i })).sort((x, y) => ORDER.indexOf(x.b.kind) - ORDER.indexOf(y.b.kind) || x.i - y.i).map((x) => x.b);
}

/** PV affichés AVANT la séquence (évite de « spoiler » les dégâts avant leur temps). */
export function hpBeforeSequence(events: readonly GameEvent[], finalHp: Record<PlayerId, number>): Record<PlayerId, number> {
  const hp = { ...finalHp };
  const pub = events.filter((e) => e.vis === 'public');
  for (const p of ['p1', 'p2'] as PlayerId[]) {
    const firstDmg = pub.find((e) => e.kind === 'damage' && e.data.player === p);
    if (firstDmg) { hp[p] = firstDmg.data.before as number; continue; }
    const heals = pub.filter((e) => e.kind === 'heal' && e.data.player === p).reduce((a, e) => a + (e.data.amount as number), 0);
    hp[p] = finalHp[p] - heals;
  }
  return hp;
}

/** PV affichés APRÈS un temps donné (dégâts, soins, prolongation appliqués dans l’ordre). */
export function hpAfterBeat(hp: Record<PlayerId, number>, beat: Beat): Record<PlayerId, number> {
  const out = { ...hp };
  for (const e of beat.events) {
    if (e.vis !== 'public') continue;
    if (e.kind === 'damage') out[e.data.player as PlayerId] = e.data.hp as number;
    if (e.kind === 'heal') out[e.data.player as PlayerId] = e.data.hp as number;
    if (e.kind === 'overtime') { out.p1 = 1; out.p2 = 1; }
  }
  return out;
}
