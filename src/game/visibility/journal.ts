/**
 * Journal humain (français) construit à partir d’événements DÉJÀ filtrés par visibilité.
 * Ne consulte jamais l’état brut : impossible d’y faire fuiter un secret absent de l’événement.
 */
import { cardDef, cardTitle, EFFECTS, type EffectId } from '../catalog/cards';
import { guardHalf } from '../engine/clash';
import type { ClashReport, GameEvent, PlayerId, PublicEffect, RevealedTactic, SlotIndex, Stance } from '../model/types';
import { tr } from '../../i18n';

export interface JournalLine {
  seq: number;
  turn: number;
  text: string;
  tone: 'info' | 'private' | 'clash' | 'damage' | 'effect' | 'system' | 'victory';
  private: boolean;
}

const MODE: Record<string, string> = { keep: 'CONSERVER', rank: tr('AMPLIFIER LE RANG'), damage: tr('AMPLIFIER LES DÉGÂTS'), interfere: tr('INTERFÉRER') };
const STANCE: Record<Stance, string> = { assault: 'ASSAUT', guard: 'GARDE' };

function t(defId: string | null | undefined): string {
  return defId ? cardTitle(cardDef(defId)) : tr('carte masquée');
}

function slotName(i: unknown): string {
  return `case ${(Number(i) || 0) + 1}`;
}

export function describeEvent(ev: GameEvent, viewer: PlayerId): JournalLine | null {
  const d = ev.data as Record<string, any>;
  const me = (pid: unknown) => pid === viewer;
  const subj = (pid: unknown) => (me(pid) ? tr('Vous') : tr('Le rival'));
  const verb = (pid: unknown, mine: string, theirs: string) => `${subj(pid)} ${me(pid) ? mine : theirs}`;
  const priv = ev.vis !== 'public';
  const line = (text: string, tone: JournalLine['tone'] = 'info'): JournalLine => ({ seq: ev.seq, turn: ev.turn, text, tone: priv ? 'private' : tone, private: priv });

  switch (ev.kind) {
    case 'turnStart':
      return line(tr('— TOUR {turn} —', { turn: d.turn }), 'system');
    case 'draw':
      if (priv) return null; // détail privé des pioches : visible dans la main
      return line(`${verb(d.player, `piochez ${d.count} carte(s)`, `pioche ${d.count} carte(s)`)}.`);
    case 'shuffle':
      return line(`${verb(d.player, tr('mélangez votre défausse'), tr('mélange sa défausse'))} pour reformer la pioche (${d.count}).`);
    case 'trim':
      return line(tr('{verb} l’excédent de main : {join}.', { verb: verb(d.player, tr('défaussez'), tr('défausse')), join: (d.defIds as string[]).map(t).join(', ') }));
    case 'technique':
      return line(`${verb(d.player, 'utilisez', 'utilise')} la Technique ${d.technique} (−${d.cost} Insight).`, 'effect');
    case 'peek': {
      const ids = (d.defIds as string[]) ?? [];
      const parts = [ids.length ? ids.map(t).join(', ') : tr('rien à observer')];
      if (d.hiddenSlot) parts.push(tr('Secondaire cachée la plus ancienne ({slotName}) : {t}', { slotName: slotName(d.hiddenSlot.slot), t: t(d.hiddenSlot.defId) }));
      // avenant 09 : Secondaires cachées vues (Ombre portée, Miroir brisé) ; sommet de la pioche adverse (Murmure)
      if (d.hiddenSlots) {
        parts.splice(0, 1);
        parts.push(...((d.hiddenSlots as Array<{ slot: SlotIndex; defId: string }>).map((h) => tr('Secondaire cachée ({slotName}) : {t}', { slotName: slotName(h.slot), t: t(h.defId) }))));
        if (!parts.length) parts.push(tr('aucune Secondaire cachée'));
      }
      if (d.deckTop) parts[0] = tr('sommet de la pioche adverse : {parts}', { parts: parts[0] ?? '' });
      return line(tr('[Privé] {source} : {join}.', { source: d.source, join: parts.join(' · ') }));
    }
    case 'recentrage':
      return line(tr('[Privé] Recentrage : {t} placée sous votre pioche.', { t: t(d.defId) }));
    case 'secondaryRevealed':
      if (d.own) return line(tr('[Privé] Votre Secondaire masquée ({slotName}) : {t}.', { slotName: slotName(d.slot), t: t(d.defId) }));
      return line(d.masked
        ? `${verb(d.player, tr('révélez'), tr('révèle'))} une Secondaire ${d.family ?? ''} en ${slotName(d.slot)} — identité, Rang et Puissance masqués par un effet.`
        : `${verb(d.player, tr('révélez et activez'), tr('révèle et active'))} ${t(d.defId)} (${slotName(d.slot)}).`);
    case 'masking':
      return line(`Dissimulation : la Secondaire ${me(d.player) ? tr('de votre') : tr('du rival en')} ${slotName(d.target)} est masquée jusqu’à la fin du tour.`, 'effect');
    case 'dissipation':
      return line(tr('Dissipation neutralise le camouflage : {t} ({slotName}) redevient visible ; ce qui a déjà été observé reste acquis.', { t: t(d.defId), slotName: slotName(d.slot) }), 'effect');
    case 'locked':
      return null;
    case 'committed':
      if (d.own) return line(`[Privé] Engagement : ${t(d.primaryDefId)} en ${STANCE[d.stance as Stance]}${d.secondaryDefId ? tr(' + {t} en Secondaire ({slotName}, CHARGEMENT)', { t: t(d.secondaryDefId), slotName: slotName(d.placedSlot) }) : ''}.`);
      return line(`${verb(d.player, 'engagez', 'engage')} ${d.signature ? (me(d.player) ? tr('votre Signature annoncée (mode secret)') : tr('sa Signature annoncée (mode secret)')) : tr('une Primaire face cachée')}${d.placedSlot !== null ? ` et ${me(d.player) ? tr('préparez') : tr('prépare')} une Secondaire en ${slotName(d.placedSlot)} (chargement)` : ''}.`);
    case 'signatureAnnounced': {
      // Avenant 08 : annonce publique dès le verrouillage ; jamais le mode.
      const c = cardDef(d.defId as string);
      return me(d.player)
        ? line(`Vous engagez votre Signature : ${cardTitle(c)} (∞, Puissance ${c.power}) ; le rival la voit, pas votre mode.`, 'effect')
        : line(tr('SIGNATURE ANNONCÉE — le rival engage {cardTitle} (∞, Puissance {power}) ; son mode reste secret.', { cardTitle: cardTitle(c), power: c.power }), 'effect');
    }
    case 'revisionOpened':
      // Avenant 08, amendement 1.
      return me(d.player)
        ? line(tr('Le rival a engagé sa Signature après vous : vous pouvez réviser votre engagement une fois.'), 'effect')
        : line(tr('Vous avez engagé votre Signature après le rival : il peut réviser son engagement une fois.'), 'effect');
    case 'revised':
      return line(d.kept ? `${verb(d.player, tr('gardez votre engagement'), tr('garde son engagement'))}.` : tr('{verb} (son contenu reste secret).', { verb: verb(d.player, tr('révisez votre engagement'), tr('révise son engagement')) }));
    case 'signatureWithdrawn': {
      const c = cardDef(d.defId as string);
      return line(`${verb(d.player, tr('renoncez à votre Signature'), tr('renonce à sa Signature'))} : ${cardTitle(c)} retourne dans ${me(d.player) ? 'votre' : 'sa'} main.`, 'effect');
    }
    case 'replaced':
      if (d.own) return line(tr('[Privé] Votre Secondaire masquée remplacée ({slotName}) : {t}.', { slotName: slotName(d.slot), t: t(d.defId) }));
      if (d.masked) return line(`${verb(d.player, 'remplacez', 'remplace')} la Secondaire en ${slotName(d.slot)} : une Secondaire ${d.family ?? 'neutre'} masquée rejoint la défausse (nommée en fin de tour).`);
      return line(tr('{verb} la Secondaire en {slotName} : {t} rejoint la défausse.', { verb: verb(d.player, 'remplacez', 'remplace'), slotName: slotName(d.slot), t: t(d.defId) }));
    case 'lecture':
      return line(`[Privé] Lecture : mode initial adverse ${STANCE[d.opponentInitialStance as Stance]}.`);
    case 'primariesRevealed': {
      const a = d[viewer] as { defId: string; stance: Stance };
      const b = d[viewer === 'p1' ? 'p2' : 'p1'] as { defId: string; stance: Stance };
      const fmt = (x: { defId: string; stance: Stance }) => {
        const c = cardDef(x.defId);
        return `${cardTitle(c)} · ${STANCE[x.stance]} · Rang ${c.rank ?? '∞'} · Puissance ${c.power}`;
      };
      return line(tr('Révélation simultanée des Primaires — Vous : {fmt} / Rival : {fmt2}.', { fmt: fmt(a), fmt2: fmt(b) }), 'clash');
    }
    case 'effectArmed':
      return line(`${EFFECTS[d.effect as EffectId].name} (${me(d.player) ? 'vous' : 'rival'}) : effet ARMÉ, condition en attente.`, 'effect');
    case 'tacticsRevealed': {
      const parts: string[] = [];
      for (const pid of [viewer, viewer === 'p1' ? 'p2' : 'p1'] as PlayerId[]) {
        const list = (d[pid] as Array<RevealedTactic | null>).filter(Boolean) as RevealedTactic[];
        if (!list.length) continue;
        const items = list.map((x) => {
          const who = x.masked ? `Secondaire ${x.family ?? 'neutre'} masquée (${slotName(x.slot)})` : t(x.defId);
          let extra = '';
          if (x.mode === 'rank') extra = x.value === null ? tr(' · bonus masqué') : ` · +${x.value} au Rang${x.affinity ? tr(' (affinité +1)') : ''}`;
          if (x.mode === 'damage') extra = x.value === null ? tr(' · coefficient masqué') : ` · ×${x.value}${x.affinity ? tr(' (même famille)') : ''}`;
          if (x.mode === 'interfere') extra = tr(' → {slotName} adverse', { slotName: slotName(x.target) });
          return `${who} → ${MODE[x.mode]}${extra}`;
        });
        parts.push(`${pid === viewer ? tr('Vous') : 'Rival'} : ${items.join(' ; ')}`);
      }
      return line(parts.length ? tr('Choix tactiques verrouillés et révélés — {join}.', { join: parts.join(' / ') }) : tr('Choix tactiques : aucune Secondaire engagée.'), 'clash');
    }
    case 'interference':
      return line(`${verb(d.player, tr('Interférez'), tr('Interfère'))} sur ${slotName(d.target)} (${d.targetDefId ? t(d.targetDefId) : d.targetFamily ? tr('{targetFamily} masquée', { targetFamily: d.targetFamily }) : tr('carte masquée')}) : ${d.success ? tr('RÉUSSIE — usage annulé') : tr('ÉCHEC — {reason}', { reason: d.reason })}${d.cancelled ? tr(' (cette Interférence est elle-même annulée)') : ''}.`, 'effect');
    case 'clash': {
      if (d.own) return line(`[Privé] Votre score réel : ${Number.isFinite(d.score) ? d.score : '∞'} ; multiplicateur ×${d.multiplier}.`);
      const sc = d.publicScores as Record<PlayerId, string>;
      const o = viewer === 'p1' ? 'p2' : 'p1';
      return line(tr('CLASH — Scores : Vous {sc} / Rival {sc2}. {verdictText} PV perdus : Vous {v} / Rival {v2}.', { sc: sc[viewer], sc2: sc[o], verdictText: verdictText(d as unknown as ClashReport, viewer), v: d.damage[viewer], v2: d.damage[o] }), 'clash');
    }
    case 'effect': {
      const status = d.status === 'success' ? tr('RÉUSSI') : d.status === 'cancelled' ? tr('ANNULÉ') : tr('CONDITION NON REMPLIE');
      // Origine camouflée (ADR 011) : famille et case seulement, jamais de nom d’effet.
      if (d.masked) return line(`Effet de ${me(d.player) ? 'votre' : 'la'} Secondaire ${d.family ?? 'neutre'} masquée${me(d.player) ? '' : tr(' du rival')} (${slotName(d.slot)}) : ${status} — ${d.detail}.`, 'effect');
      const name = d.technique ? String(d.effect).replace(/^./, (c: string) => c.toUpperCase()) : EFFECTS[d.effect as EffectId]?.name ?? String(d.effect);
      if (d.own) return line(tr('[Privé] {name} (votre Secondaire masquée, {slotName}) : {status} — {detail}.', { name, slotName: slotName(d.slot), status, detail: d.detail }));
      const detail = d.by ? `neutralisation par l’effet de ${me(d.by.player) ? 'votre' : 'la'} Secondaire ${d.by.family ?? 'neutre'} masquée${me(d.by.player) ? '' : tr(' du rival')} (${slotName(d.by.slot)})` : d.detail;
      return line(`${name} (${me(d.player) ? 'vous' : 'rival'}) : ${status} — ${detail}.`, 'effect');
    }
    case 'damage':
      return line(`${verb(d.player, 'perdez', 'perd')} ${d.amount} PV${d.fixed ? tr(' (dont {fixed} fixes)', { fixed: d.fixed }) : ''} → ${d.hp} PV.`, 'damage');
    case 'heal':
      if (d.own) return line(tr('[Privé] Soin de votre Secondaire masquée : {amount} PV → {hp} PV (non annoncé au rival).', { amount: d.amount, hp: d.hp }));
      return line(tr('{verb} {amount} PV → {hp} PV.', { verb: verb(d.player, tr('récupérez'), tr('récupère')), amount: d.amount, hp: d.hp }), 'effect');
    case 'insight':
      if (d.drain) return line(`${verb(d.player, 'perdez', 'perd')} ${d.drain} Insight (${(d.reasons as string[]).join(', ')}) → ${d.insight}/2.`, 'effect');
      if (d.own) return line(`[Privé] Motifs réels de l’Insight : ${(d.reasons as string[]).join(', ')}${d.gain ? '' : tr(' (gain plafonné)')} — l’effet de votre carte masquée n’est pas nommé au rival.`);
      return d.gain
        ? line(`${verb(d.player, 'gagnez', 'gagne')} 1 Insight (${(d.reasons as string[]).join(', ')}) → ${d.insight}/2.`, 'effect')
        : line(tr('{subj} : gain d’Insight plafonné ({join}).', { subj: subj(d.player), join: (d.reasons as string[]).join(', ') }));
    case 'destination': {
      if (d.dest === 'stay' && d.reason === 'Lierre') return line(`Lierre reste active (${me(d.player) ? 'vous' : 'rival'}, ${slotName(d.slot)}) au lieu d’aller à la défausse.`, 'effect');
      if (d.dest === 'stay') return line(`Ancrage préserve la Secondaire ${me(d.player) ? 'votre' : 'adverse'} en ${slotName(d.slot)} (action annulée, carte active).`, 'effect');
      const where = d.dest === 'top' ? tr('au sommet de la pioche') : d.dest === 'bottom' ? tr('sous la pioche') : tr('en défausse');
      return line(`${t(d.defId)} (${me(d.player) ? 'vous' : 'rival'}) est consommée → ${where}.`);
    }
    case 'repel': {
      const kinds: Record<string, string> = { basic: 'Repoussement', emprise: 'Emprise', flamme: tr('Flamme conquérante'), rupture: 'Rupture' };
      const what = d.defId ? t(d.defId) : tr('une Secondaire cachée');
      return line(`${kinds[d.kind] ?? d.kind} : ${verb(d.player, 'renvoyez', 'renvoie')} ${what} (${slotName(d.slot as SlotIndex)}) ${d.dest === 'bottom' ? tr('sous la pioche de son propriétaire') : tr('dans la main de son propriétaire')}.`, 'effect');
    }
    case 'primaryReturned':
      return line(`${t(d.defId)} (${me(d.player) ? 'vous' : 'rival'}) retourne dans la main de son propriétaire au lieu de la défausse.`, 'effect');
    case 'repelSkipped':
      return line(tr('{verb} au Repoussement.', { verb: verb(d.player, 'renoncez', 'renonce') }));
    case 'overtime':
      return line(tr('DOUBLE K.-O. — PROLONGATION {overtime} : 1 PV chacun, cartes et ressources conservées.', { overtime: d.overtime }), 'victory');
    case 'victory':
      return line(me(d.winner) ? tr('FIN DU DUEL — Vous gagnez !') : tr('FIN DU DUEL — Le rival gagne.'), 'victory');
    case 'turnEnd':
      return line(`Fin du tour ${d.turn}.`, 'system');
    default:
      return null;
  }
}

export function buildJournal(events: readonly GameEvent[], viewer: PlayerId): JournalLine[] {
  const out: JournalLine[] = [];
  for (const e of events) {
    if (e.vis !== 'public' && e.vis !== viewer) continue; // double garde
    const l = describeEvent(e, viewer);
    if (l) out.push(l);
  }
  return out;
}

/** Verdict grammatical selon le point de vue (D-04) ; distingue les trois cas exigés. */
/** Avenant 07 (V3.3, G-02) : « la Garde absorbe a », la moitié de sa Puissance ou, si le plancher d’un dégât la plafonne,
 *  ce qu’il en reste. `absorbed` vient du rapport du moteur (`guardAbsorption`), jamais recalculé ici. */
export function guardAbsorbedText(absorbed: number, guardPower: number, assaultPower: number | null = null, effects: readonly PublicEffect[] = []): string {
  // Avenant 09 : Rempart (trois quarts), Fournaise (quart ; les deux ensemble s'annulent), Percée (2 de moins) modifient
  // la part absorbée ; seuls les effets PUBLIÉS sont nommés (ADR 011 : une source camouflée reste générique).
  const ok = (id: EffectId) => effects.some((e) => e.effect === id && e.status === 'success');
  const rempart = ok('rempart');
  const fournaise = ok('fournaise');
  const percee = ok('percee');
  const masque = effects.some((e) => e.masked && e.effect === null && e.status === 'success' && e.detail === 'la Garde adverse absorbe moins');
  if (!rempart && !fournaise && !percee && !masque) {
    return absorbed < guardHalf(guardPower)
      ? tr('la Garde absorbe {absorbed} (plafonnée : au moins 1 dégât passe)', { absorbed })
      : tr('la Garde absorbe {absorbed} (moitié de sa Puissance {guardPower})', { absorbed, guardPower });
  }
  const noms = [rempart && 'Rempart', fournaise && 'Fournaise', percee && 'Percée : 2 de moins', masque && 'effet d’une Secondaire masquée'].filter((x): x is string => !!x);
  if (masque) return tr('la Garde absorbe {absorbed} (Puissance {guardPower} ; {join})', { absorbed, guardPower, join: noms.join(', ') });
  const [part, quarts] = rempart === fournaise ? ([tr('moitié'), 2] as const) : rempart ? ([tr('trois quarts'), 3] as const) : ([tr('quart'), 1] as const);
  const nominal = Math.ceil((quarts * guardPower) / 4);
  const plafond = assaultPower !== null && nominal > assaultPower - 1 ? tr(', plafonnée : au moins 1 dégât passe') : '';
  return tr('la Garde absorbe {absorbed} ({part} de sa Puissance {guardPower}{plafond} ; {join})', { absorbed, part, guardPower, plafond, join: noms.join(', ') });
}

export function verdictText(r: ClashReport, viewer: PlayerId): string {
  const o: PlayerId = viewer === 'p1' ? 'p2' : 'p1';
  const sc = r.publicScores;
  if (r.outcome === 'double-guard') return 'Deux Gardes : aucun vainqueur, aucune blessure.';
  if (r.outcome === 'tie-assault') return tr('Assauts à égalité de priorité ({sc} = {sc2}) : impacts simultanés, aucun vainqueur.', { sc: sc[viewer], sc2: sc[o] });
  const w = r.winner!;
  const l: PlayerId = w === 'p1' ? 'p2' : 'p1';
  const W = w === viewer;
  if (r.guardWin) return `${W ? tr('Vous gagnez') : tr('Le rival gagne')} en GARDE (priorité ${sc[w]} ≥ ${sc[l]}) : Assaut bloqué, 0 blessure.`;
  const dom = W ? tr('Vous dominez') : tr('Le rival domine');
  const m = r.publicMultipliers[w];
  if (r.stances[l] === 'guard') {
    // Avenant 07 (V3.3) : plus de victoire au Rang sans blessure ; cas gardé par prudence (invariant testé).
    if (r.zeroDamageRankWin) return `${dom} au Rang (${sc[w]} contre ${sc[l]}), mais 0 blessure : la Garde absorbe tout (Puissance ${r.powers[w]} − ${r.absorbed} = 0).`;
    return `${dom} au Rang (${sc[w]} contre ${sc[l]}) ; ${guardAbsorbedText(r.absorbed, r.powers[l], r.powers[w], r.effects)} : (${r.powers[w]} − ${r.absorbed}) × ${m} = ${r.baseDamage[l]}.`;
  }
  return `${W ? tr('Vous remportez') : tr('Le rival remporte')} la confrontation des Assauts au Rang (${sc[w]} contre ${sc[l]}) : ${r.powers[w]} × ${m} = ${r.baseDamage[l]}.`;
}
