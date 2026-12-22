/**
 * Journal humain (français) construit à partir d’événements DÉJÀ filtrés par visibilité.
 * Ne consulte jamais l’état brut : impossible d’y faire fuiter un secret absent de l’événement.
 */
import { cardDef, cardTitle, EFFECTS, type EffectId } from '../catalog/cards';
import { guardHalf } from '../engine/clash';
import type { ClashReport, GameEvent, PlayerId, PublicEffect, RevealedTactic, SlotIndex, Stance, TacticMode } from '../model/types';
import { tr } from '../../i18n';
import { nomTechnique } from '../catalog/techniques';

export interface JournalLine {
  seq: number;
  turn: number;
  text: string;
  tone: 'info' | 'private' | 'clash' | 'damage' | 'effect' | 'system' | 'victory';
  private: boolean;
  /** Ligne du Clash seulement : son texte sans l’intitulé « CLASH — Scores : » (le résumé d’un tour replié du journal). */
  resume?: string;
}

/** Libellé d’un mode tactique (évalué à l’appel : la langue est celle du moment). */
function modeName(mode: TacticMode): string {
  return mode === 'keep' ? tr('CONSERVER') : mode === 'rank' ? tr('AMPLIFIER LE RANG') : mode === 'damage' ? tr('AMPLIFIER LES DÉGÂTS') : tr('INTERFÉRER');
}
const stanceName = (s: Stance): string => (s === 'assault' ? tr('ASSAUT') : tr('GARDE'));

function t(defId: string | null | undefined): string {
  return defId ? cardTitle(cardDef(defId)) : tr('carte masquée');
}

function slotName(i: unknown): string {
  return tr('case {n}', { n: (Number(i) || 0) + 1 });
}

/**
 * Nom affiché de l’origine d’un regard (`peek.source`). « Repère », « Sextant » et « Racine » sont des identifiants français
 * bruts dans l’événement (l’IA et l’interface les comparent) : on les traduit ici, à l’affichage. Les autres origines
 * (Techniques, noms d’effets déjà traduits par le moteur) passent telles quelles.
 */
export function peekSourceName(source: string): string {
  return source === 'Repère' ? EFFECTS.repere.name : source === 'Sextant' ? EFFECTS.sextant.name : source === 'Racine' ? EFFECTS.racine.name : source;
}

/** La famille d’une Secondaire masquée, ou « neutre » (avenant M10-A) : valeur de trou, jamais un morceau de phrase. */
const familleMasquee = (family: unknown): string => (family ?? tr('neutre')) as string;

export function describeEvent(ev: GameEvent, viewer: PlayerId): JournalLine | null {
  const d = ev.data as Record<string, any>;
  const me = (pid: unknown) => pid === viewer;
  const priv = ev.vis !== 'public';
  const line = (text: string, tone: JournalLine['tone'] = 'info'): JournalLine => ({ seq: ev.seq, turn: ev.turn, text, tone: priv ? 'private' : tone, private: priv });

  switch (ev.kind) {
    case 'turnStart':
      return line(tr('— TOUR {turn} —', { turn: d.turn }), 'system');
    case 'draw':
      if (priv) return null; // détail privé des pioches : visible dans la main
      return line(me(d.player) ? tr('Vous piochez {count} carte(s).', { count: d.count }) : tr('Le rival pioche {count} carte(s).', { count: d.count }));
    case 'shuffle':
      return line(me(d.player) ? tr('Vous mélangez votre défausse pour reformer la pioche ({count}).', { count: d.count }) : tr('Le rival mélange sa défausse pour reformer la pioche ({count}).', { count: d.count }));
    case 'trim': {
      const join = (d.defIds as string[]).map(t).join(', ');
      return line(me(d.player) ? tr('Vous défaussez l’excédent de main : {join}.', { join }) : tr('Le rival défausse l’excédent de main : {join}.', { join }));
    }
    case 'technique':
      return line(me(d.player) ? tr('Vous utilisez la Technique {technique} (−{cost} Insight).', { technique: nomTechnique(String(d.technique)), cost: d.cost }) : tr('Le rival utilise la Technique {technique} (−{cost} Insight).', { technique: nomTechnique(String(d.technique)), cost: d.cost }), 'effect');
    case 'peek': {
      const ids = (d.defIds as string[]) ?? [];
      const parts = [ids.length ? ids.map(t).join(', ') : tr('rien à observer')];
      if (d.hiddenSlot) parts.push(tr('Secondaire cachée la plus ancienne ({slotName}) : {carte}', { slotName: slotName(d.hiddenSlot.slot), carte: t(d.hiddenSlot.defId) }));
      // avenant 09 : Secondaires cachées vues (Ombre portée, Miroir brisé) ; sommet de la pioche adverse (Murmure)
      if (d.hiddenSlots) {
        parts.splice(0, 1);
        parts.push(...((d.hiddenSlots as Array<{ slot: SlotIndex; defId: string }>).map((h) => tr('Secondaire cachée ({slotName}) : {carte}', { slotName: slotName(h.slot), carte: t(h.defId) }))));
        if (!parts.length) parts.push(tr('aucune Secondaire cachée'));
      }
      if (d.deckTop) parts[0] = tr('sommet de la pioche adverse : {parts}', { parts: parts[0] ?? '' });
      return line(tr('[Privé] {source} : {join}.', { source: peekSourceName(d.source), join: parts.join(' · ') }));
    }
    case 'recentrage':
      return line(tr('[Privé] Recentrage : {carte} placée sous votre pioche.', { carte: t(d.defId) }));
    case 'secondaryRevealed':
      if (d.own) return line(tr('[Privé] Votre Secondaire masquée ({slotName}) : {carte}.', { slotName: slotName(d.slot), carte: t(d.defId) }));
      if (d.masked) {
        // famille absente : le trou reste vide (double espace d’origine, conservé tel quel en français)
        const famille = d.family ?? '';
        return line(me(d.player)
          ? tr('Vous révélez une Secondaire {famille} en {slotName} — identité, Rang et Puissance masqués par un effet.', { famille, slotName: slotName(d.slot) })
          : tr('Le rival révèle une Secondaire {famille} en {slotName} — identité, Rang et Puissance masqués par un effet.', { famille, slotName: slotName(d.slot) }));
      }
      return line(me(d.player)
        ? tr('Vous révélez et activez {carte} ({slotName}).', { carte: t(d.defId), slotName: slotName(d.slot) })
        : tr('Le rival révèle et active {carte} ({slotName}).', { carte: t(d.defId), slotName: slotName(d.slot) }));
    case 'masking':
      return line(me(d.player)
        ? tr('Dissimulation : la Secondaire de votre {slotName} est masquée jusqu’à la fin du tour.', { slotName: slotName(d.target) })
        : tr('Dissimulation : la Secondaire du rival en {slotName} est masquée jusqu’à la fin du tour.', { slotName: slotName(d.target) }), 'effect');
    case 'dissipation':
      return line(tr('Dissipation neutralise le camouflage : {carte} ({slotName}) redevient visible ; ce qui a déjà été observé reste acquis.', { carte: t(d.defId), slotName: slotName(d.slot) }), 'effect');
    case 'locked':
      return null;
    case 'committed': {
      const slot = slotName(d.placedSlot);
      if (d.own) {
        const own = { primaire: t(d.primaryDefId), stance: stanceName(d.stance as Stance), carte: t(d.secondaryDefId), slotName: slot };
        return line(d.secondaryDefId
          ? tr('[Privé] Engagement : {primaire} en {stance} + {carte} en Secondaire ({slotName}, CHARGEMENT).', own)
          : tr('[Privé] Engagement : {primaire} en {stance}.', own));
      }
      const placed = d.placedSlot !== null;
      const at = { slotName: slot };
      if (me(d.player)) {
        if (d.signature) return line(placed ? tr('Vous engagez votre Signature annoncée (mode secret) et préparez une Secondaire en {slotName} (chargement).', at) : tr('Vous engagez votre Signature annoncée (mode secret).'));
        return line(placed ? tr('Vous engagez une Primaire face cachée et préparez une Secondaire en {slotName} (chargement).', at) : tr('Vous engagez une Primaire face cachée.'));
      }
      if (d.signature) return line(placed ? tr('Le rival engage sa Signature annoncée (mode secret) et prépare une Secondaire en {slotName} (chargement).', at) : tr('Le rival engage sa Signature annoncée (mode secret).'));
      return line(placed ? tr('Le rival engage une Primaire face cachée et prépare une Secondaire en {slotName} (chargement).', at) : tr('Le rival engage une Primaire face cachée.'));
    }
    case 'signatureAnnounced': {
      // Avenant 08 : annonce publique dès le verrouillage ; jamais le mode.
      const c = cardDef(d.defId as string);
      return me(d.player)
        ? line(tr('Vous engagez votre Signature : {cardTitle} (∞, Puissance {power}) ; le rival la voit, pas votre mode.', { cardTitle: cardTitle(c), power: c.power }), 'effect')
        : line(tr('SIGNATURE ANNONCÉE — le rival engage {cardTitle} (∞, Puissance {power}) ; son mode reste secret.', { cardTitle: cardTitle(c), power: c.power }), 'effect');
    }
    case 'revisionOpened':
      // Avenant 08, amendement 1.
      return me(d.player)
        ? line(tr('Le rival a engagé sa Signature après vous : vous pouvez réviser votre engagement une fois.'), 'effect')
        : line(tr('Vous avez engagé votre Signature après le rival : il peut réviser son engagement une fois.'), 'effect');
    case 'revised':
      if (d.kept) return line(me(d.player) ? tr('Vous gardez votre engagement.') : tr('Le rival garde son engagement.'));
      return line(me(d.player) ? tr('Vous révisez votre engagement (son contenu reste secret).') : tr('Le rival révise son engagement (son contenu reste secret).'));
    case 'signatureWithdrawn': {
      const c = cardDef(d.defId as string);
      return line(me(d.player)
        ? tr('Vous renoncez à votre Signature : {cardTitle} retourne dans votre main.', { cardTitle: cardTitle(c) })
        : tr('Le rival renonce à sa Signature : {cardTitle} retourne dans sa main.', { cardTitle: cardTitle(c) }), 'effect');
    }
    case 'replaced':
      if (d.own) return line(tr('[Privé] Votre Secondaire masquée remplacée ({slotName}) : {carte}.', { slotName: slotName(d.slot), carte: t(d.defId) }));
      if (d.masked) return line(me(d.player)
        ? tr('Vous remplacez la Secondaire en {slotName} : une Secondaire {famille} masquée rejoint la défausse (nommée en fin de tour).', { slotName: slotName(d.slot), famille: familleMasquee(d.family) })
        : tr('Le rival remplace la Secondaire en {slotName} : une Secondaire {famille} masquée rejoint la défausse (nommée en fin de tour).', { slotName: slotName(d.slot), famille: familleMasquee(d.family) }));
      return line(me(d.player)
        ? tr('Vous remplacez la Secondaire en {slotName} : {carte} rejoint la défausse.', { slotName: slotName(d.slot), carte: t(d.defId) })
        : tr('Le rival remplace la Secondaire en {slotName} : {carte} rejoint la défausse.', { slotName: slotName(d.slot), carte: t(d.defId) }));
    case 'lecture':
      return line(tr('[Privé] Lecture : mode initial adverse {stance}.', { stance: stanceName(d.opponentInitialStance as Stance) }));
    case 'primariesRevealed': {
      const a = d[viewer] as { defId: string; stance: Stance };
      const b = d[viewer === 'p1' ? 'p2' : 'p1'] as { defId: string; stance: Stance };
      const fmt = (x: { defId: string; stance: Stance }) => {
        const c = cardDef(x.defId);
        return tr('{cardTitle} · {stance} · Rang {rank} · Puissance {power}', { cardTitle: cardTitle(c), stance: stanceName(x.stance), rank: c.rank ?? '∞', power: c.power });
      };
      return line(tr('Révélation simultanée des Primaires — Vous : {vous} / Rival : {rival}.', { vous: fmt(a), rival: fmt(b) }), 'clash');
    }
    case 'effectArmed':
      return line(me(d.player)
        ? tr('{name} (vous) : effet ARMÉ, condition en attente.', { name: EFFECTS[d.effect as EffectId].name })
        : tr('{name} (rival) : effet ARMÉ, condition en attente.', { name: EFFECTS[d.effect as EffectId].name }), 'effect');
    case 'tacticsRevealed': {
      const parts: string[] = [];
      for (const pid of [viewer, viewer === 'p1' ? 'p2' : 'p1'] as PlayerId[]) {
        const list = (d[pid] as Array<RevealedTactic | null>).filter(Boolean) as RevealedTactic[];
        if (!list.length) continue;
        const items = list.map((x) => {
          const who = x.masked ? tr('Secondaire {famille} masquée ({slotName})', { famille: familleMasquee(x.family), slotName: slotName(x.slot) }) : t(x.defId);
          const mode = modeName(x.mode);
          if (x.mode === 'rank') {
            if (x.value === null) return tr('{who} → {mode} · bonus masqué', { who, mode });
            return x.affinity ? tr('{who} → {mode} · +{value} au Rang (affinité +1)', { who, mode, value: x.value }) : tr('{who} → {mode} · +{value} au Rang', { who, mode, value: x.value });
          }
          if (x.mode === 'damage') {
            if (x.value === null) return tr('{who} → {mode} · coefficient masqué', { who, mode });
            return x.affinity ? tr('{who} → {mode} · ×{value} (même famille)', { who, mode, value: x.value }) : tr('{who} → {mode} · ×{value}', { who, mode, value: x.value });
          }
          if (x.mode === 'interfere') return tr('{who} → {mode} → {slotName} adverse', { who, mode, slotName: slotName(x.target) });
          return tr('{who} → {mode}', { who, mode });
        });
        const joined = items.join(' ; ');
        parts.push(pid === viewer ? tr('Vous : {items}', { items: joined }) : tr('Rival : {items}', { items: joined }));
      }
      return line(parts.length ? tr('Choix tactiques verrouillés et révélés — {join}.', { join: parts.join(' / ') }) : tr('Choix tactiques : aucune Secondaire engagée.'), 'clash');
    }
    case 'interference': {
      const cible = d.targetDefId ? t(d.targetDefId) : d.targetFamily ? tr('{targetFamily} masquée', { targetFamily: d.targetFamily }) : tr('carte masquée');
      const issue = d.success ? tr('RÉUSSIE — usage annulé') : tr('ÉCHEC — {reason}', { reason: d.reason });
      const v = { slotName: slotName(d.target), cible, issue };
      if (me(d.player)) return line(d.cancelled ? tr('Vous Interférez sur {slotName} ({cible}) : {issue} (cette Interférence est elle-même annulée).', v) : tr('Vous Interférez sur {slotName} ({cible}) : {issue}.', v), 'effect');
      return line(d.cancelled ? tr('Le rival Interfère sur {slotName} ({cible}) : {issue} (cette Interférence est elle-même annulée).', v) : tr('Le rival Interfère sur {slotName} ({cible}) : {issue}.', v), 'effect');
    }
    case 'clash': {
      if (d.own) return line(tr('[Privé] Votre score réel : {score} ; multiplicateur ×{multiplier}.', { score: Number.isFinite(d.score) ? d.score : '∞', multiplier: d.multiplier }));
      const sc = d.publicScores as Record<PlayerId, string>;
      const o = viewer === 'p1' ? 'p2' : 'p1';
      const resume = tr('Vous {score} / Rival {scoreRival}. {verdictText} PV perdus : Vous {pv} / Rival {pvRival}.', { score: sc[viewer], scoreRival: sc[o], verdictText: verdictText(d as unknown as ClashReport, viewer), pv: d.damage[viewer], pvRival: d.damage[o] });
      return { ...line(tr('CLASH — Scores : {resume}', { resume }), 'clash'), resume };
    }
    case 'effect': {
      const status = d.status === 'success' ? tr('RÉUSSI') : d.status === 'cancelled' ? tr('ANNULÉ') : tr('CONDITION NON REMPLIE');
      // Origine camouflée (ADR 011) : famille et case seulement, jamais de nom d’effet.
      if (d.masked) {
        const v = { famille: familleMasquee(d.family), slotName: slotName(d.slot), status, detail: d.detail };
        return line(me(d.player) ? tr('Effet de votre Secondaire {famille} masquée ({slotName}) : {status} — {detail}.', v) : tr('Effet de la Secondaire {famille} masquée du rival ({slotName}) : {status} — {detail}.', v), 'effect');
      }
      const name = d.technique ? nomTechnique(String(d.effect).replace(/^./, (c: string) => c.toUpperCase())) : EFFECTS[d.effect as EffectId]?.name ?? String(d.effect);
      if (d.own) return line(tr('[Privé] {name} (votre Secondaire masquée, {slotName}) : {status} — {detail}.', { name, slotName: slotName(d.slot), status, detail: d.detail }));
      const by = d.by ? { famille: familleMasquee(d.by.family), slotName: slotName(d.by.slot) } : null;
      const detail = by
        ? (me(d.by.player) ? tr('neutralisation par l’effet de votre Secondaire {famille} masquée ({slotName})', by) : tr('neutralisation par l’effet de la Secondaire {famille} masquée du rival ({slotName})', by))
        : d.detail;
      return line(me(d.player) ? tr('{name} (vous) : {status} — {detail}.', { name, status, detail }) : tr('{name} (rival) : {status} — {detail}.', { name, status, detail }), 'effect');
    }
    case 'damage': {
      const v = { amount: d.amount, fixed: d.fixed, hp: d.hp };
      return line(d.fixed
        ? (me(d.player) ? tr('Vous perdez {amount} PV (dont {fixed} fixes) → {hp} PV.', v) : tr('Le rival perd {amount} PV (dont {fixed} fixes) → {hp} PV.', v))
        : (me(d.player) ? tr('Vous perdez {amount} PV → {hp} PV.', v) : tr('Le rival perd {amount} PV → {hp} PV.', v)), 'damage');
    }
    case 'heal':
      if (d.own) return line(tr('[Privé] Soin de votre Secondaire masquée : {amount} PV → {hp} PV (non annoncé au rival).', { amount: d.amount, hp: d.hp }));
      return line(me(d.player) ? tr('Vous récupérez {amount} PV → {hp} PV.', { amount: d.amount, hp: d.hp }) : tr('Le rival récupère {amount} PV → {hp} PV.', { amount: d.amount, hp: d.hp }), 'effect');
    case 'insight': {
      const reasons = d.reasons ? (d.reasons as string[]).join(', ') : '';
      if (d.drain) return line(me(d.player) ? tr('Vous perdez {drain} Insight ({reasons}) → {insight}/2.', { drain: d.drain, reasons, insight: d.insight }) : tr('Le rival perd {drain} Insight ({reasons}) → {insight}/2.', { drain: d.drain, reasons, insight: d.insight }), 'effect');
      if (d.own) return line(d.gain ? tr('[Privé] Motifs réels de l’Insight : {reasons} — l’effet de votre carte masquée n’est pas nommé au rival.', { reasons }) : tr('[Privé] Motifs réels de l’Insight : {reasons} (gain plafonné) — l’effet de votre carte masquée n’est pas nommé au rival.', { reasons }));
      if (d.gain) return line(me(d.player) ? tr('Vous gagnez 1 Insight ({reasons}) → {insight}/2.', { reasons, insight: d.insight }) : tr('Le rival gagne 1 Insight ({reasons}) → {insight}/2.', { reasons, insight: d.insight }), 'effect');
      return line(me(d.player) ? tr('Vous : gain d’Insight plafonné ({reasons}).', { reasons }) : tr('Le rival : gain d’Insight plafonné ({reasons}).', { reasons }));
    }
    case 'destination': {
      if (d.dest === 'stay' && d.reason === 'Lierre') {
        // `d.reason` est un identifiant (Lierre ou Ancrage), jamais traduit ; le nom affiché est celui de la carte
        return line(me(d.player) ? tr('{name} reste active (vous, {slotName}) au lieu d’aller à la défausse.', { name: EFFECTS.lierre.name, slotName: slotName(d.slot) }) : tr('{name} reste active (rival, {slotName}) au lieu d’aller à la défausse.', { name: EFFECTS.lierre.name, slotName: slotName(d.slot) }), 'effect');
      }
      if (d.dest === 'stay') return line(me(d.player) ? tr('Ancrage préserve la Secondaire votre en {slotName} (action annulée, carte active).', { slotName: slotName(d.slot) }) : tr('Ancrage préserve la Secondaire adverse en {slotName} (action annulée, carte active).', { slotName: slotName(d.slot) }), 'effect');
      const where = d.dest === 'top' ? tr('au sommet de la pioche') : d.dest === 'bottom' ? tr('sous la pioche') : tr('en défausse');
      return line(me(d.player) ? tr('{carte} (vous) est consommée → {where}.', { carte: t(d.defId), where }) : tr('{carte} (rival) est consommée → {where}.', { carte: t(d.defId), where }));
    }
    case 'repel': {
      const kinds: Record<string, string> = { basic: tr('Repoussement'), emprise: EFFECTS.emprise.name, flamme: EFFECTS.flamme.name, rupture: nomTechnique('Rupture') };
      const v = { kind: kinds[d.kind] ?? d.kind, what: d.defId ? t(d.defId) : tr('une Secondaire cachée'), slotName: slotName(d.slot as SlotIndex), dest: d.dest === 'bottom' ? tr('sous la pioche de son propriétaire') : tr('dans la main de son propriétaire') };
      return line(me(d.player) ? tr('{kind} : Vous renvoyez {what} ({slotName}) {dest}.', v) : tr('{kind} : Le rival renvoie {what} ({slotName}) {dest}.', v), 'effect');
    }
    case 'primaryReturned':
      return line(me(d.player) ? tr('{carte} (vous) retourne dans la main de son propriétaire au lieu de la défausse.', { carte: t(d.defId) }) : tr('{carte} (rival) retourne dans la main de son propriétaire au lieu de la défausse.', { carte: t(d.defId) }), 'effect');
    case 'repelSkipped':
      return line(me(d.player) ? tr('Vous renoncez au Repoussement.') : tr('Le rival renonce au Repoussement.'));
    case 'overtime':
      return line(tr('DOUBLE K.-O. — PROLONGATION {overtime} : 1 PV chacun, cartes et ressources conservées.', { overtime: d.overtime }), 'victory');
    case 'victory':
      return line(me(d.winner) ? tr('FIN DU DUEL — Vous gagnez !') : tr('FIN DU DUEL — Le rival gagne.'), 'victory');
    case 'turnEnd':
      return line(tr('Fin du tour {turn}.', { turn: d.turn }), 'system');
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
  // `detail` est le texte déjà traduit par le moteur (publication.ts) : on le compare à sa traduction, dans la langue du moment
  const masque = effects.some((e) => e.masked && e.effect === null && e.status === 'success' && e.detail === tr('la Garde adverse absorbe moins'));
  if (!rempart && !fournaise && !percee && !masque) {
    return absorbed < guardHalf(guardPower)
      ? tr('la Garde absorbe {absorbed} (plafonnée : au moins 1 dégât passe)', { absorbed })
      : tr('la Garde absorbe {absorbed} (moitié de sa Puissance {guardPower})', { absorbed, guardPower });
  }
  const noms = [rempart && EFFECTS.rempart.name, fournaise && EFFECTS.fournaise.name, percee && tr('{name} : 2 de moins', { name: EFFECTS.percee.name }), masque && tr('effet d’une Secondaire masquée')].filter((x): x is string => !!x);
  const join = noms.join(', ');
  if (masque) return tr('la Garde absorbe {absorbed} (Puissance {guardPower} ; {join})', { absorbed, guardPower, join });
  const quarts = rempart === fournaise ? 2 : rempart ? 3 : 1;
  const nominal = Math.ceil((quarts * guardPower) / 4);
  const plafonnee = assaultPower !== null && nominal > assaultPower - 1;
  const v = { absorbed, guardPower, join };
  if (quarts === 2) return plafonnee ? tr('la Garde absorbe {absorbed} (moitié de sa Puissance {guardPower}, plafonnée : au moins 1 dégât passe ; {join})', v) : tr('la Garde absorbe {absorbed} (moitié de sa Puissance {guardPower} ; {join})', v);
  if (quarts === 3) return plafonnee ? tr('la Garde absorbe {absorbed} (trois quarts de sa Puissance {guardPower}, plafonnée : au moins 1 dégât passe ; {join})', v) : tr('la Garde absorbe {absorbed} (trois quarts de sa Puissance {guardPower} ; {join})', v);
  return plafonnee ? tr('la Garde absorbe {absorbed} (quart de sa Puissance {guardPower}, plafonnée : au moins 1 dégât passe ; {join})', v) : tr('la Garde absorbe {absorbed} (quart de sa Puissance {guardPower} ; {join})', v);
}

export function verdictText(r: ClashReport, viewer: PlayerId): string {
  const o: PlayerId = viewer === 'p1' ? 'p2' : 'p1';
  const sc = r.publicScores;
  if (r.outcome === 'double-guard') return tr('Deux Gardes : aucun vainqueur, aucune blessure.');
  if (r.outcome === 'tie-assault') return tr('Assauts à égalité de priorité ({score} = {scoreRival}) : impacts simultanés, aucun vainqueur.', { score: sc[viewer], scoreRival: sc[o] });
  const w = r.winner!;
  const l: PlayerId = w === 'p1' ? 'p2' : 'p1';
  const W = w === viewer;
  // scores publics du vainqueur (`gagnant`) et du vaincu (`perdant`)
  const v = { gagnant: sc[w], perdant: sc[l] };
  if (r.guardWin) return W ? tr('Vous gagnez en GARDE (priorité {gagnant} ≥ {perdant}) : Assaut bloqué, 0 blessure.', v) : tr('Le rival gagne en GARDE (priorité {gagnant} ≥ {perdant}) : Assaut bloqué, 0 blessure.', v);
  const m = r.publicMultipliers[w];
  if (r.stances[l] === 'guard') {
    // Avenant 07 (V3.3) : plus de victoire au Rang sans blessure ; cas gardé par prudence (invariant testé).
    if (r.zeroDamageRankWin) {
      const z = { ...v, power: r.powers[w], absorbed: r.absorbed };
      return W ? tr('Vous dominez au Rang ({gagnant} contre {perdant}), mais 0 blessure : la Garde absorbe tout (Puissance {power} − {absorbed} = 0).', z) : tr('Le rival domine au Rang ({gagnant} contre {perdant}), mais 0 blessure : la Garde absorbe tout (Puissance {power} − {absorbed} = 0).', z);
    }
    const g = { ...v, garde: guardAbsorbedText(r.absorbed, r.powers[l], r.powers[w], r.effects), power: r.powers[w], absorbed: r.absorbed, multiplier: m, damage: r.baseDamage[l] };
    return W ? tr('Vous dominez au Rang ({gagnant} contre {perdant}) ; {garde} : ({power} − {absorbed}) × {multiplier} = {damage}.', g) : tr('Le rival domine au Rang ({gagnant} contre {perdant}) ; {garde} : ({power} − {absorbed}) × {multiplier} = {damage}.', g);
  }
  const a = { ...v, power: r.powers[w], multiplier: m, damage: r.baseDamage[l] };
  // avenant 09 : Équinoxe gagne une égalité ; ce n'est pas une victoire au Rang
  if (sc[w] === sc[l]) return W ? tr('Assauts à égalité ({gagnant} contre {perdant}) : Équinoxe vous donne la victoire, {power} × {multiplier} = {damage}.', a) : tr('Assauts à égalité ({gagnant} contre {perdant}) : Équinoxe donne la victoire au rival, {power} × {multiplier} = {damage}.', a);
  return W ? tr('Vous remportez la confrontation des Assauts au Rang ({gagnant} contre {perdant}) : {power} × {multiplier} = {damage}.', a) : tr('Le rival remporte la confrontation des Assauts au Rang ({gagnant} contre {perdant}) : {power} × {multiplier} = {damage}.', a);
}
