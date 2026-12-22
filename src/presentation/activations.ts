/**
 * M12 (contrat 2, ADR 045) — temps forts des activations : module PUR. Des événements DÉJÀ résolus par le moteur et
 * filtrés pour le spectateur (publics, ou privés à lui) aux « temps forts » mis en avant au premier plan : quelle carte
 * agit, quel effet, ce qu'il fait. Rien n'est recalculé ; rien n'est déduit d'un événement que le spectateur ne voit pas.
 *
 * Secret (ADR 011) : l'effet d'une Secondaire camouflée de l'adversaire reste générique (famille, case, conséquence
 * publique) ; un regard privé (`peek`, `lecture`, `recentrage`) n'existe que chez son propriétaire ; l'identité d'une
 * carte n'est montrée que si un événement visible la porte (ou, pour ses propres cartes, l'effet qu'il nomme).
 */
import { CATALOG, cardDef, EFFECTS, type EffectId, type Family } from '../game/catalog/cards';
import { EFFECT_SUMMARY } from '../game/catalog/cardText';
import { nomTechnique, TECHNIQUES, type TechniqueId } from '../game/catalog/techniques';
import type { GameEvent, PlayerId, RevealedTactic, Stance } from '../game/model/types';
import type { TriggerIcon } from './effectIcons';
import { peekSourceName } from '../game/visibility/journal';
import { locale, tr } from '../i18n';

export type Side = 'me' | 'opp';

export type ActivationKind =
  | 'effet' | 'annule' | 'masque' | 'echec' | 'regard' | 'technique' | 'camouflage' | 'dissipation'
  | 'signature' | 'interference' | 'insight' | 'soin' | 'repousse' | 'revelation';

export interface Activation {
  kind: ActivationKind;
  side: Side;
  /** Carte montrée ; `null` : un dos (carte masquée, ou rien à montrer). */
  defId: string | null;
  /** Famille (couleur des impulsions) ; publique même sous camouflage ; `null` : neutre ou inconnue. */
  family: Family | null;
  title: string;
  /** La conséquence, en grand. */
  consequence: string;
  detail: string;
  trigger: TriggerIcon | null;
  technique: TechniqueId | null;
  tone: 'good' | 'bad' | 'neutral' | 'warn';
  /** Élément du plateau d'où part le temps fort (`data-focus-key`), ou null. */
  from: string | null;
  /** Élément visé (Interférence, camouflage, Repoussement), ou null. */
  to: string | null;
  /** Interférence : la carte visée (null : dos). */
  targetDefId?: string | null;
  /** Regard privé : les cartes vues. */
  seen?: string[];
  /** Vrai : montré au seul spectateur (regard privé, effet de sa carte masquée). */
  private: boolean;
  /** Événements portés (numéros). */
  seqs: number[];
}

export interface ActivationContext {
  viewer: PlayerId;
  /** Primaires révélées (publiques), si connues. */
  primaries?: Record<PlayerId, { defId: string; stance: Stance }> | null;
  /** Choix tactiques révélés du tour (publics), si connus hors du lot. */
  tactics?: Record<PlayerId, Array<RevealedTactic | null>> | null;
}

/**
 * Durée d'un temps fort au rythme normal (ms), contrat 2, §2 ; allongée d'environ trois quarts sur le retour du
 * responsable du 2026-10-29 (« les éléments s'affichent parfois trop vite »).
 */
export const ACTIVATION_MS: Readonly<Record<ActivationKind, number>> = {
  effet: 2200, annule: 1800, masque: 1900, echec: 1500, regard: 2600, technique: 1900, camouflage: 1700, dissipation: 1700,
  signature: 2500, interference: 1900, insight: 1300, soin: 1300, repousse: 1900, revelation: 1100,
};

/**
 * Retour du responsable du 2026-10-29 : un temps fort qui concerne le joueur reste à l'écran jusqu'à son clic. Ce que
 * ses cartes font et ce que ses Techniques lui apprennent (son camp, regards privés), et ce que le rival lui fait : effet
 * qui le frappe, Interférence réussie sur son soutien, camouflage levé, Secondaire repoussée, Signature annoncée (il
 * peut réviser son engagement). Passent seuls : l'annonce d'une Technique (le regard qui suit porte ce qu'elle apprend),
 * les petits temps forts (pastilles, bandeau d'échec) et les révélations.
 */
export function attendClic(a: Activation): boolean {
  if (a.kind === 'technique' || a.kind === 'echec' || a.kind === 'insight' || a.kind === 'soin' || a.kind === 'revelation') return false;
  if (a.side === 'me' || a.private) return true;
  if (a.kind === 'interference') return a.tone !== 'neutral';
  if (a.kind === 'dissipation' || a.kind === 'repousse' || a.kind === 'signature') return true;
  return (a.kind === 'effet' || a.kind === 'masque') && a.tone === 'bad';
}

/** La définition qui porte un effet (une seule par effet au catalogue). */
const DEF_BY_EFFECT: Readonly<Partial<Record<EffectId, string>>> = Object.fromEntries(
  Object.values(CATALOG).filter((d) => d.effect).map((d) => [d.effect!, d.defId]),
);

/** Conséquence d'un effet réussi, en grand. */
const CONSEQUENCE: Readonly<Record<EffectId | 'rupture', string>> = {
  etincelle: tr('+2 DÉGÂTS'), braise: tr('+2 DÉGÂTS'), ferveur: tr('+1 INSIGHT'), contrecoup: tr('3 DÉGÂTS EN RETOUR'),
  eclaireur: tr('REGARD SUR LA MAIN'), detour: tr('REGARD SUR LA MAIN'), dissimulation: tr('SECONDAIRE MASQUÉE'), silence: tr('EFFET ÉTEINT'),
  racine: tr('CARTE REPOUSSÉE VUE'), ecaille: tr('SOIN +2 PV'), entrave: tr('SOUS LA PIOCHE ADVERSE'), tenacite: tr('SOUS VOTRE PIOCHE'),
  repere: tr('SOMMET DE LA PIOCHE'), prisme: tr('AFFINITÉ +1'), relance: tr('AU SOMMET DE LA PIOCHE'), convergence: '×6',
  flamme: tr('REPOUSSE UNE SECONDAIRE'), clairvoyance: tr('REGARD SUR LA MAIN'), emprise: tr('REPOUSSE UNE SECONDAIRE'), cycle: tr('SOUTIEN AU SOMMET'),
  rupture: tr('RENVOYÉE EN MAIN'),
  // avenant 09
  tison: tr('2 DÉGÂTS POUR LUI'), escarbille: tr('UNE CARTE PIOCHÉE'), percee: tr('ABSORPTION −2'), bravade: tr('NI REPOUSSEMENT NI INSIGHT'),
  surenchere: tr('3 DÉGÂTS POUR LUI'), brulure: tr('+2 DÉGÂTS'), fournaise: tr('ABSORPTION AU QUART'), phenix: tr('RETOUR EN MAIN'),
  leurre: tr('INTERFÉRENCE DÉJOUÉE'), murmure: tr('SOMMET DE LA PIOCHE ADVERSE'), echo: tr('REGARD SUR LA MAIN'), filombre: tr('REGARD SUR LA MAIN'),
  ombre: tr('SECONDAIRE CACHÉE VUE'), contrejour: tr('INTERFÈRE PLUS HAUT'), eclipse: tr('−1 INSIGHT ADVERSE'), miroirbrise: tr('SECONDAIRES CACHÉES VUES'),
  epine: tr('+1 DÉGÂT'), bouture: tr('SOIN +2 PV'), seve: tr('SOIN +2 PV'), lierre: tr('RESTE EN JEU'),
  mur: tr('RANG +2'), profondes: tr('RETOUR EN MAIN'), rempart: tr('ABSORBE LES TROIS QUARTS'), herse: tr('+3 DÉGÂTS'),
  boussole: tr('AFFINITÉ +1'), comete: tr('AU SOMMET DE LA PIOCHE'), constellation: tr('COEFFICIENT +1'), sextant: tr('SOMMET DE VOTRE PIOCHE'),
  equinoxe: tr('GAGNE L’ÉGALITÉ'), harmonie: tr('RANG +2'), zenith: tr('AU SOMMET DE LA PIOCHE'), solstice: tr('+1 INSIGHT'),
};

const TECHNIQUE_CONSEQUENCE: Readonly<Record<TechniqueId, string>> = {
  Sondage: tr('OBSERVE UNE CARTE'), Recentrage: tr('RECENTRE SA MAIN'), Lecture: tr('LIT LE MODE ADVERSE'),
  Ancrage: tr('SECONDAIRE ANCRÉE'), Rupture: tr('RUPTURE ARMÉE'), Dissipation: tr('CAMOUFLAGE LEVÉ'),
};

const REPEL_TITLE: Readonly<Record<string, string>> = { basic: tr('Repoussement'), emprise: EFFECTS.emprise.name, flamme: EFFECTS.flamme.name, rupture: nomTechnique('Rupture') };
const STANCE: Readonly<Record<Stance, string>> = { assault: tr('ASSAUT'), guard: tr('GARDE') };
const MASK_PHRASE: Readonly<Record<string, string>> = { heal: tr('SOIN'), insight: tr('+1 INSIGHT'), peek: tr('REGARD'), neutralize: tr('EFFET ÉTEINT') };

const upper = (s: string): string => s.toLocaleUpperCase(locale());
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Les temps forts d'un lot d'événements, dans l'ordre du lot (la résolution les découpe par temps, `beats.ts`). */
export function buildActivations(events: readonly GameEvent[], ctx: ActivationContext): Activation[] {
  const me = ctx.viewer;
  const sideOf = (p: unknown): Side => (p === me ? 'me' : 'opp');
  const vis = events.filter((e) => e.vis === 'public' || e.vis === me);
  const tactics = (vis.find((e) => e.kind === 'tacticsRevealed')?.data as Record<PlayerId, Array<RevealedTactic | null>> | undefined) ?? ctx.tactics ?? null;
  const primaries = (vis.find((e) => e.kind === 'primariesRevealed')?.data as Record<PlayerId, { defId: string; stance: Stance }> | undefined) ?? ctx.primaries ?? null;
  const familyOf = (defId: string | null | undefined): Family | null => (defId ? cardDef(defId).family : null);
  const slotOfEffect = (p: PlayerId, effect: EffectId): number | null => {
    const t = tactics?.[p]?.find((x) => x && !x.masked && x.defId && cardDef(x.defId).effect === effect);
    return t ? t.slot : null;
  };
  const tacticDef = (p: PlayerId, slot: number): RevealedTactic | null => tactics?.[p]?.find((x) => x?.slot === slot) ?? null;
  const out: Activation[] = [];
  const base = (kind: ActivationKind, p: unknown, e: GameEvent, o: Partial<Activation>): Activation => ({
    kind, side: sideOf(p), defId: null, family: null, title: '', consequence: '', detail: '', trigger: null, technique: null,
    tone: 'neutral', from: null, to: null, private: e.vis !== 'public', seqs: [e.seq], ...o,
  });
  // L'effet d'une carte masquée : la forme privée (son propriétaire) remplace la forme publique générique.
  const ownSlots = new Set(vis.filter((e) => e.kind === 'effect' && e.data.own).map((e) => `${e.data.player}|${e.data.slot}`));
  // Une révélation volontaire suivie de l'effet de la carte révélée n'a qu'un temps fort : celui de l'effet.
  const effectsInBatch = new Set(vis.filter((e) => e.kind === 'effect' && !e.data.masked).map((e) => `${e.data.player}|${e.data.effect}`));
  const failed: GameEvent[] = [];
  // Insight : la forme privée (propriétaire d'une carte masquée) remplace la forme publique, comme dans `beats.ts`.
  const insightOwn = new Set(vis.filter((e) => e.kind === 'insight' && e.data.own).map((e) => e.data.player));

  for (const e of vis) {
    const d = e.data as Record<string, any>;
    switch (e.kind) {
      case 'secondaryRevealed': {
        if (d.own) break; // forme privée de la même révélation : la publique suffit (et la carte reste masquée chez l'adversaire)
        const def = d.defId ? cardDef(d.defId) : null;
        if (def?.effect && effectsInBatch.has(`${d.player}|${def.effect}`)) break;
        out.push(base('revelation', d.player, e, {
          defId: d.masked ? null : d.defId, family: d.family ?? familyOf(d.defId), title: tr('Secondaire révélée'),
          consequence: d.masked ? tr('MASQUÉE') : tr('ACTIVE'), detail: d.masked ? tr('Identité, Rang et Puissance masqués par un effet.') : tr('Elle est prête à servir ce tour.'),
          from: `${sideOf(d.player)}-slot-${d.slot}`, tone: 'neutral',
        }));
        break;
      }
      case 'technique': {
        const t = d.technique as TechniqueId;
        out.push(base('technique', d.player, e, {
          title: nomTechnique(t), consequence: TECHNIQUE_CONSEQUENCE[t] ?? upper(t), detail: tr('{text} (−{cost} Insight)', { text: TECHNIQUES[t]?.text ?? '', cost: d.cost }),
          technique: t, tone: d.player === me ? 'good' : 'warn',
        }));
        break;
      }
      case 'peek': {
        const hiddenSlots = (d.hiddenSlots as Array<{ defId: string }> | undefined) ?? [];
        const seen = [...((d.defIds as string[]) ?? []), ...(d.hiddenSlot?.defId ? [d.hiddenSlot.defId as string] : []), ...hiddenSlots.map((h) => h.defId)];
        // l'origine du regard : une Technique (son sceau) ou un effet (l'icône de son déclenchement) ; « Repère », « Sextant »
        // et « Racine » sont des identifiants français bruts dans l'événement (`peekSourceName` rend leur nom affiché)
        const tech = (d.source in TECHNIQUES ? d.source : null) as TechniqueId | null;
        const nomSource = peekSourceName(String(d.source));
        const eff = tech ? null : (Object.values(EFFECTS).find((x) => x.name === nomSource)?.id ?? null);
        out.push(base('regard', d.player, e, {
          defId: seen[0] ?? null, family: familyOf(seen[0]), title: nomSource, seen, technique: tech,
          trigger: eff ? (DEF_BY_EFFECT[eff] && cardDef(DEF_BY_EFFECT[eff]!).signature ? 'signature' : EFFECTS[eff].trigger) : null,
          consequence: seen.length ? (d.source === 'Repère' || d.source === 'Sextant' ? tr('SOMMET DE VOTRE PIOCHE') : d.deckTop ? tr('SOMMET DE LA PIOCHE ADVERSE') : tr('VOUS VOYEZ')) : tr('RIEN À OBSERVER'),
          detail: tr('Privé : vous seul voyez cette carte.'), private: true, tone: 'good',
        }));
        break;
      }
      case 'lecture':
        out.push(base('regard', d.player, e, { title: tr('Lecture'), consequence: tr('MODE ADVERSE : {stance}', { stance: STANCE[d.opponentInitialStance as Stance] ?? '?' }), detail: tr('Privé : vous pouvez maintenant changer le mode de votre Primaire.'), technique: 'Lecture', private: true, tone: 'good' }));
        break;
      case 'recentrage':
        out.push(base('regard', d.player, e, { defId: d.defId, family: familyOf(d.defId), seen: d.defId ? [d.defId] : [], title: tr('Recentrage'), consequence: tr('SOUS VOTRE PIOCHE'), detail: tr('Privé : cette carte passe sous votre pioche ; vous piochez une carte.'), technique: 'Recentrage', private: true, tone: 'good' }));
        break;
      case 'masking':
        out.push(base('camouflage', d.player, e, {
          title: tr('Dissimulation'), consequence: tr('MASQUÉE JUSQU’À LA FIN DU TOUR'), detail: d.player === me ? tr('Votre Secondaire en case {n} : identité, Rang et Puissance cachés.', { n: Number(d.target) + 1 }) : tr('Une Secondaire du rival en case {n} : identité, Rang et Puissance cachés.', { n: Number(d.target) + 1 }),
          family: 'Voile', from: `${sideOf(d.player)}-slot-${d.source}`, to: `${sideOf(d.player)}-slot-${d.target}`, trigger: 'secondary-reveal', tone: d.player === me ? 'good' : 'warn',
        }));
        break;
      case 'dissipation':
        out.push(base('dissipation', d.player, e, {
          defId: d.defId ?? null, family: familyOf(d.defId), title: tr('Dissipation'), consequence: tr('CAMOUFLAGE LEVÉ'), technique: 'Dissipation',
          detail: tr('La Secondaire masquée redevient visible ; ce qui a déjà été observé reste acquis.'), to: `${sideOf(d.target)}-slot-${d.slot}`, tone: d.player === me ? 'good' : 'warn',
        }));
        break;
      case 'signatureAnnounced': {
        const c = cardDef(d.defId as string);
        out.push(base('signature', d.player, e, {
          defId: c.defId, family: c.family, title: c.name, consequence: tr('∞ SIGNATURE ANNONCÉE'), trigger: 'signature',
          detail: d.player === me ? tr('Le rival la voit ; votre mode reste secret.') : tr('Son mode reste secret.'), from: `${sideOf(d.player)}-primary`, tone: d.player === me ? 'good' : 'warn',
        }));
        break;
      }
      case 'interference': {
        const src = tacticDef(d.player as PlayerId, Number(d.slot));
        const ok = !!d.success;
        out.push(base('interference', d.player, e, {
          defId: src && !src.masked ? src.defId : null, family: src?.family ?? null, targetDefId: d.targetDefId ?? null,
          title: tr('Interférence'), consequence: ok ? (d.cancelled ? tr('ANNULÉES TOUTES DEUX') : tr('SOUTIEN ANNULÉ')) : tr('ÉCHEC'),
          detail: ok ? tr('Le soutien visé (case {n}) ne compte pas.', { n: Number(d.target) + 1 }) : tr('Sans effet : {reason}.', { reason: d.reason }), trigger: 'use-interfere',
          from: `${sideOf(d.player)}-slot-${d.slot}`, to: `${sideOf(d.player === 'p1' ? 'p2' : 'p1')}-slot-${d.target}`,
          tone: ok ? (d.player === me ? 'good' : 'bad') : 'neutral',
        }));
        break;
      }
      case 'tacticsRevealed': {
        // Prisme et Convergence (et, avenant 09, Tison, Boussole, Surenchère, Mur de ronces, Zénith) agissent dès leur
        // engagement : leur effet se lit sur la valeur publique du soutien (coefficient ou apport au score).
        const stanceOf = (p: PlayerId) => primaries?.[p]?.stance ?? null;
        for (const p of ['p1', 'p2'] as PlayerId[]) {
          for (const t of (tactics?.[p] ?? []).filter(Boolean) as RevealedTactic[]) {
            if (t.masked || !t.defId) continue;
            const c = cardDef(t.defId);
            const eff = c.effect;
            if (!eff) continue;
            const primFam = primaries?.[p] ? cardDef(primaries[p]!.defId).family : undefined;
            const applies = t.mode === 'damage'
              ? eff === 'prisme' || eff === 'convergence' || (eff === 'tison' && stanceOf(p) === 'assault')
              : t.mode === 'rank' && (eff === 'surenchere' || (eff === 'mur' && stanceOf(p) === 'guard') || ((eff === 'boussole' || eff === 'zenith') && primFam !== undefined && primFam !== c.family));
            if (!applies) continue;
            const value = t.value ?? '?';
            const consequence = eff === 'convergence' ? `×${t.value ?? 6}` : eff === 'prisme' ? tr('AFFINITÉ +1 · ×{value}', { value }) : t.mode === 'damage' ? tr('COEFFICIENT +1 · ×{value}', { value }) : tr('RANG +{value}', { value });
            out.push(base('effet', p, e, {
              defId: t.defId, family: t.family, title: EFFECTS[eff].name, consequence,
              detail: EFFECT_SUMMARY[eff], trigger: t.mode === 'damage' ? 'use-damage' : 'use-rank', from: `${sideOf(p)}-slot-${t.slot}`, tone: p === me ? 'good' : 'bad', private: false,
            }));
          }
        }
        break;
      }
      case 'effect': {
        if (d.masked && ownSlots.has(`${d.player}|${d.slot}`)) break; // le propriétaire lit la forme privée
        if (d.status === 'failed') { failed.push(e); break; }
        const cancelled = d.status === 'cancelled';
        if (d.masked) {
          out.push(base('masque', d.player, e, {
            family: d.family ?? null, title: tr('Effet masqué'), consequence: cancelled ? tr('ANNULÉ') : upper(String(d.detail ?? '')),
            detail: d.player === me
              ? tr('Effet d’une Secondaire {famille} masquée (case {n}).', { famille: d.family ?? tr('neutre'), n: Number(d.slot) + 1 })
              : tr('Effet d’une Secondaire {famille} masquée du rival (case {n}).', { famille: d.family ?? tr('neutre'), n: Number(d.slot) + 1 }),
            from: `${sideOf(d.player)}-slot-${d.slot}`, tone: cancelled ? 'neutral' : d.player === me ? 'good' : 'bad',
          }));
          break;
        }
        if (d.technique) {
          out.push(base(cancelled ? 'annule' : 'effet', d.player, e, {
            title: tr('Rupture'), consequence: cancelled ? tr('ANNULÉE') : CONSEQUENCE.rupture, detail: String(d.detail ?? ''), technique: 'Rupture',
            tone: d.player === me ? 'good' : 'bad',
          }));
          break;
        }
        const eff = d.effect as EffectId;
        const def = DEF_BY_EFFECT[eff] ? cardDef(DEF_BY_EFFECT[eff]!) : null;
        const primaryEffect = !!def && (def.signature || EFFECTS[eff].trigger === 'primary-reveal');
        const slot = d.own ? (d.slot as number | null) : slotOfEffect(d.player as PlayerId, eff);
        const detailText = cap(String(d.detail ?? ''));
        // `detail` est le texte déjà traduit par le moteur : l'extinction par Silence se reconnaît à ses deux formes (féminin, masculin)
        const compense = (eff === 'fournaise' || eff === 'rempart') && String(d.detail) === tr('effets compensés : la Garde absorbe la moitié de sa Puissance');
        const parSilence = [tr('neutralisée par Silence'), tr('neutralisé par Silence')].includes(String(d.detail));
        out.push(base(cancelled ? 'annule' : 'effet', d.player, e, {
          defId: def?.defId ?? null, family: def?.family ?? null, title: EFFECTS[eff]?.name ?? String(eff),
          consequence: cancelled ? (parSilence ? tr('ÉTEINT PAR SILENCE') : tr('ANNULÉ')) : compense ? tr('ABSORPTION DE MOITIÉ') : CONSEQUENCE[eff] ?? tr('RÉUSSI'),
          detail: cancelled ? (d.by ? tr('{detail} (neutralisé par une Secondaire {famille} masquée).', { detail: detailText, famille: d.by.family ?? tr('neutre') }) : `${detailText}.`) : compense ? `${detailText}.` : EFFECT_SUMMARY[eff] ?? '',
          trigger: def ? (def.signature ? 'signature' : EFFECTS[eff].trigger) : null,
          from: primaryEffect ? `${sideOf(d.player)}-primary` : slot !== null && slot !== undefined ? `${sideOf(d.player)}-slot-${slot}` : null,
          // avenant 09 : le prix d'une défaite (Tison, Surenchère) frappe son propre camp
          tone: cancelled ? (d.player === me ? 'bad' : 'good') : (d.player === me) !== (eff === 'tison' || eff === 'surenchere') ? 'good' : 'bad',
          private: !!d.own,
        }));
        break;
      }
      case 'insight':
        if (d.drain) {
          out.push(base('insight', d.player, e, { title: tr('Insight'), consequence: tr('−{drain} INSIGHT', { drain: d.drain }), detail: (d.reasons as string[] | undefined)?.join(', ') ?? '', to: `${sideOf(d.player)}-insight`, tone: d.player === me ? 'bad' : 'good' }));
          break;
        }
        if (!d.gain || (!d.own && insightOwn.has(d.player))) break;
        out.push(base('insight', d.player, e, { title: tr('Insight'), consequence: tr('+1 INSIGHT'), detail: (d.reasons as string[] | undefined)?.join(', ') ?? '', to: `${sideOf(d.player)}-insight`, tone: d.player === me ? 'good' : 'warn' }));
        break;
      case 'heal':
        out.push(base('soin', d.player, e, { title: tr('Soin'), consequence: tr('+{amount} PV', { amount: d.amount }), detail: tr('{hp} PV', { hp: d.hp }), to: `${sideOf(d.player)}-hp`, tone: d.player === me ? 'good' : 'warn', private: !!d.own }));
        break;
      case 'repel': {
        const owner = d.player === 'p1' ? 'p2' : 'p1';
        const what = d.defId ? cardDef(d.defId).name : tr('Une Secondaire cachée');
        out.push(base('repousse', d.player, e, {
          defId: d.defId ?? null, family: familyOf(d.defId), title: REPEL_TITLE[d.kind] ?? tr('Repoussement'),
          consequence: d.dest === 'bottom' ? tr('SOUS LA PIOCHE') : tr('RENVOYÉE EN MAIN'),
          detail: owner === me
            ? (d.dest === 'bottom' ? tr('{what} retourne sous votre pioche.', { what }) : tr('{what} retourne dans votre main.', { what }))
            : (d.dest === 'bottom' ? tr('{what} retourne sous la pioche du rival.', { what }) : tr('{what} retourne dans la main du rival.', { what })),
          from: `${sideOf(owner)}-slot-${d.slot}`, tone: d.player === me ? 'good' : 'bad',
        }));
        break;
      }
      default:
        break;
    }
  }
  if (failed.length) {
    const lines = failed.map((e) => {
      const d = e.data as Record<string, any>;
      const name = d.masked ? tr('Effet masqué ({famille})', { famille: d.family ?? tr('neutre') }) : d.technique ? nomTechnique('Rupture') : EFFECTS[d.effect as EffectId]?.name ?? String(d.effect);
      return d.player === me ? tr('{name} (vous) : {detail}', { name, detail: d.detail }) : tr('{name} (rival) : {detail}', { name, detail: d.detail });
    });
    out.push({
      kind: 'echec', side: 'me', defId: null, family: null, title: failed.length > 1 ? tr('Conditions non remplies') : tr('Condition non remplie'),
      consequence: '', detail: lines.join(' · '), trigger: null, technique: null, tone: 'neutral', from: null, to: null, private: false, seqs: failed.map((e) => e.seq),
    });
  }
  return out;
}

/** Durée totale (rythme normal) d'une suite de temps forts. */
export function activationsDuration(list: readonly Activation[]): number {
  return list.reduce((s, a) => s + ACTIVATION_MS[a.kind], 0);
}
