/**
 * Rendu du plateau de duel à partir de la PlayerView (p1) et de l’état d’UI local.
 * Aucune lecture de l’état brut : les cartes adverses cachées sont des versos sans identifiant.
 *
 * Composition M03 (preview validée `reference/REFERENCE_VISUELLE_VALIDEE_M03.jpg`) :
 * scène plein cadre ; HUD rival haut-gauche, bulle du rival haut-droite ; emplacements posés sur
 * la table au centre ; main centrée en bas ; HUD joueur compact bas-gauche (portrait) ;
 * commandes + Techniques bas-droite ; journal en tiroir rétractable ; inspection flottante.
 */
import { cardDef, cardTitle, EFFECTS, FAMILY_THEME, INSTANT_PRIMARY_EFFECTS, rankLabel, type Family } from '../game/catalog/cards';
import { nomTechnique, TECHNIQUES, type TechniqueId } from '../game/catalog/techniques';
import type { SlotIndex, Stance, TacticPlan } from '../game/model/types';
import { guardHalf } from '../game/engine/clash';
import { verdictText } from '../game/visibility/journal';
import type { SideView, SlotView } from '../game/visibility/view';
import { emblemSvg } from '../art/emblems';
import { RARITY_FRAME } from '../art/palette';
import { playerFigure, portraitUrl } from '../art/portrait';
import { resumeApercu, type Controller } from '../app/controller';
import { backEl, cardEl, triggerOf } from './cardView';
import { cardArtVersion } from '../art/cardArt';
import { EFFECT_SUMMARY, keywordsIn, TRIGGER_LABEL } from '../game/catalog/cardText';
import { techniqueSeal, triggerIcon } from './effectIcons';
import { animatedIn, cls, domDifference, fresh, h, listen, patchChildren, tracked } from './dom';
import { moodLabel, rivalLine } from './rivalLines';
import { STANCE_ICON, stanceBanner } from './stance';
import { focusVisible } from '../entree/manette';
import { tn, tr } from '../i18n';

export { STANCE_ICON, stanceBanner };

const PHASES: Array<{ id: string; label: string; match: string[] }> = [
  { id: 'start', label: tr('Début'), match: ['START'] },
  { id: 'prep', label: tr('Préparation'), match: ['PREPARE', 'DISSIPATION'] },
  { id: 'commit', label: tr('Engagement'), match: ['COMMIT', 'REVISION'] },
  { id: 'lecture', label: tr('Lecture'), match: ['LECTURE', 'LECTURE_CHANGE'] },
  { id: 'tactics', label: tr('Révélation · Tactique'), match: ['TACTICS'] },
  { id: 'resolve', label: tr('Résolution'), match: ['REPEL', 'RESOLVED', 'ENDED'] },
];

const MODE_LABEL: Record<string, string> = { keep: tr('CONSERVER'), rank: tr('RANG'), damage: tr('DÉGÂTS'), interfere: tr('INTERFÈRE') };

export interface BoardHooks {
  onToggleTool(tool: string): void;
  /**
   * Mode produit (M04) : bouton « Menu » dans la barre d’outils (pause, options, abandon) et pas
   * d’écran de fin historique — l’enveloppe présente le résultat. Absent : comportement QA historique.
   */
  product?: { menu: true };
  /** Conseil contextuel non intrusif (M04), au-dessus des commandes ; « Compris » → outil `tip:<id>`. */
  tip?: () => { id: string; title: string; text: string; lecon?: string; nouveau?: true } | null;
}

/** Éléments qui glissent de leur ancienne place lors d’un passage de vue A ↔ B. */
const FLIP_TARGETS = ['.side.opp .row', '.side.me .row', '.hand'];

/**
 * Une phrase traduite dont certains trous sont des éléments du DOM : la clé reste une phrase entière (`{carte}` marque la
 * place du noeud, et la traduction peut le déplacer). On appelle `tr` avec `{ carte: '{carte}' }`, puis on remplace chaque
 * marque par son noeud.
 */
function phraseNoeuds(phrase: string, noeuds: Record<string, HTMLElement>): Array<HTMLElement | string> {
  return phrase.split(/(\{\w+\})/).filter((p) => p !== '').map((p) => noeuds[p.slice(1, -1)] && /^\{\w+\}$/.test(p) ? noeuds[p.slice(1, -1)]! : p);
}

/** Contenu complet de #app pour l’état courant (arbre neuf, hors document). */
function buildApp(c: Controller, hooks: BoardHooks): DocumentFragment {
  const f = document.createDocumentFragment();
  f.append(
    phasebar(c),
    tools(c, hooks),
    hud(c, c.view.opp, 'opp'),
    rivalBubble(c),
    board(c),
    hand(c),
    hud(c, c.view.me, 'me'),
    command(c),
    inspector(c),
    drawer(c, hooks),
  );
  // M18 (R2) : au tour assisté, le dernier Clash résumé sur une ligne jusqu'au Clash suivant
  if (c.assiste && c.bilan && !c.sequencing) f.append(bilanLine(c));
  // M18 : les décisions du tour, au même endroit, au centre de la table
  const decision = panneauDecision(c);
  if (decision) f.append(decision);
  const tip = tipBox(c, hooks);
  if (tip) f.append(tip);
  if (c.ui.toast) f.append(fresh(h('div', { class: cls('toast', c.ui.toast.kind === 'info' && 'info'), role: 'status', 'aria-live': 'polite' }, c.ui.toast.text)));
  if (c.view.phase === 'ENDED' && !c.sequencing && !hooks.product) f.append(endOverlay(c));
  return f;
}

/** QA (`?qa=1&renderCheck=1`) : chaque rendu ciblé est comparé à un rendu complet du même état. */
const renderCheck = { renders: 0, mismatches: [] as string[] };
export const renderCheckStats = () => ({ renders: renderCheck.renders, mismatches: [...renderCheck.mismatches] });

/**
 * Rendu du plateau (passe 13) : l’arbre complet est construit comme avant, puis `patchChildren` ne
 * touche dans #app que les nœuds qui diffèrent. Le DOM obtenu est nœud pour nœud celui de l’ancien
 * `replaceChildren` (vérifié par `renderCheck`), et le comportement aussi : un élément dont un
 * attribut change, qui porte une animation en cours, qui est marqué `fresh` ou qui est sous la souris
 * avec des écouteurs de survol est remplacé par sa version neuve ; l’élément focalisé reçoit `blur` puis
 * le focus comme avant ; aucune transition CSS ne démarre sur un élément gardé.
 */
export function renderApp(root: HTMLElement, c: Controller, hooks: BoardHooks): void {
  const check = c.params.qa && c.params.renderCheck;
  const animsBefore = check ? new Set(document.getAnimations()) : null;
  const moving = animatedIn(root);
  const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.key ?? null;
  const viewChanged = !!root.dataset.view && root.dataset.view !== c.viewMode;
  const animate = viewChanged && !c.params.reducedMotion && !c.params.freeze;
  const before = animate ? FLIP_TARGETS.map((sel) => root.querySelector(sel)?.getBoundingClientRect() ?? null) : null;
  const journalEl = root.querySelector('.journal');
  const stick = journalEl ? journalEl.scrollTop + journalEl.clientHeight >= journalEl.scrollHeight - 20 : true;
  const prevScroll = journalEl?.scrollTop ?? 0;

  const { tree: next, ctx } = tracked(() => buildApp(c, hooks));
  Object.assign(ctx, moving);
  const ref = check ? buildApp(c, hooks) : null;
  // `replaceChildren` retirait l’élément focalisé : Chrome lui envoie alors `blur` (encore attaché,
  // avant le retrait), et ses écouteurs agissent sur l’état et le DOM en place. Même chose ici, au même
  // moment (après la construction du nouvel arbre) ; le focus est rendu plus bas, comme avant.
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== root && root.contains(active)) active.blur();
  // Passage A ↔ B : les variables CSS de la vue changent l’inclinaison et la taille des cartes posées.
  // Cartes et cases sont gardées, mais sans transition CSS pendant ce rendu (`view-switch`, retiré plus
  // bas après le calcul du style), exactement comme lorsqu’elles étaient recréées.
  if (viewChanged) root.classList.add('view-switch');
  root.classList.toggle('view-a', c.viewMode === 'A');
  root.classList.toggle('view-b', c.viewMode === 'B');
  root.classList.toggle('sequencing', c.sequencing);
  root.classList.toggle('drawer-open', c.ui.journalOpen);
  root.dataset.boardKey = boardKey(c);
  patchChildren(root, next, ctx);
  if (ref) {
    (window as unknown as Record<string, unknown>).__lqvRenderCheck = renderCheckStats;
    renderCheck.renders++;
    const d = domDifference(root, ref);
    if (d) {
      renderCheck.mismatches.push(tr('tour {turn} {phase} : {d}', { turn: c.view.turn, phase: c.view.phase, d }));
      console.error(`renderCheck : ${d}`);
    }
  }

  const j = root.querySelector('.journal');
  if (j) j.scrollTop = stick ? j.scrollHeight : prevScroll;
  if (viewChanged) {
    void root.offsetWidth; // style calculé ici, transitions coupées
    root.classList.remove('view-switch');
  }
  if (focusKey) (root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  c.ui.flipPrimaries = false;
  root.dataset.view = c.viewMode;
  // FLIP : chaque rangée / la main part de son ancienne boîte et rejoint la nouvelle (0,45 s).
  if (before) {
    FLIP_TARGETS.forEach((sel, i) => {
      const old = before[i];
      const el = root.querySelector<HTMLElement>(sel);
      if (!old || !el) return;
      const now = el.getBoundingClientRect();
      if (now.width < 1 || now.height < 1) return;
      const k = old.height / now.height;
      el.animate([
        { transform: `translate(${old.left - now.left}px, ${old.top - now.top}px) scale(${k})`, transformOrigin: 'top left' },
        { transform: 'none', transformOrigin: 'top left' },
      ], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }
  // QA : aucune transition CSS ne doit démarrer sur un élément gardé (le re-rendu complet n’en démarrait pas).
  if (animsBefore) {
    for (const a of document.getAnimations()) {
      const target = (a.effect as KeyframeEffect | null)?.target ?? null;
      if (animsBefore.has(a) || !(a instanceof CSSTransition) || !target || !root.contains(target)) continue;
      const d = `transition CSS ${a.transitionProperty} sur ${target.localName}.${target.getAttribute('class') ?? ''}`;
      renderCheck.mismatches.push(tr('tour {turn} {phase} : {d}', { turn: c.view.turn, phase: c.view.phase, d }));
      console.error(`renderCheck : ${d}`);
    }
  }
}

// ---------------------------------------------------------------------------
// Bandeau de phase (haut-centre) et outils (haut-droite)

/** Frise compacte : numéro de tour, losanges d’étapes, nom de la phase courante (lisible, discret). */
function phasebar(c: Controller): HTMLElement {
  const phase = c.view.phase;
  const nowIdx = PHASES.findIndex((p) => p.match.includes(phase));
  return h('nav', { class: 'phasebar', 'aria-label': tr('Tour {turn} — phase {phase}', { turn: c.view.turn, phase: PHASES[nowIdx]?.label ?? phase }) },
    h('span', { class: 'turn-no' }, tr('Tour {turn}', { turn: c.view.turn })),
    PHASES.map((p, i) => h('span', { class: cls('step', i < nowIdx && 'done', i === nowIdx && 'now'), title: p.label, 'aria-current': i === nowIdx ? 'step' : null }, i === nowIdx ? p.label : '')),
  );
}

function tools(c: Controller, hooks: BoardHooks): HTMLElement {
  const pace = c.params.pace === 'normal' ? tr('normal') : c.params.pace === 'fast' ? tr('rapide') : tr('instantané');
  return h('div', { class: 'tools', role: 'toolbar', 'aria-label': tr('Outils') },
    hooks.product ? h('button', { class: 'tool tool-menu', 'data-key': 'tool-menu', title: tr('Menu du duel : reprendre, options, aide, quitter (Échap pour fermer)'), 'aria-haspopup': 'dialog', onclick: () => hooks.onToggleTool('menu') }, tr('Menu')) : null,
    h('button', { class: 'tool tool-view', 'data-key': 'tool-cam', 'aria-pressed': String(c.director.manual), title: tr('Basculer entre la vue Rival (face au rival) et la vue Plateau (table inclinée) — touche V. La vue revient face au rival à la phase suivante.'), onclick: () => hooks.onToggleTool('cam') }, c.viewMode === 'A' ? tr('Vue plateau ⤓') : tr('Voir le rival ⤒')),
    h('button', { class: 'tool', 'data-key': 'tool-journal', 'aria-pressed': String(c.ui.journalOpen), title: tr('Journal du duel (texte intégral, public + vos informations privées)'), onclick: () => hooks.onToggleTool('journal') }, tr('Journal')),
    h('button', { class: 'tool', 'data-key': 'tool-pace', title: tr('Rythme des animations (n’affecte pas les règles)'), onclick: () => hooks.onToggleTool('pace') }, tr('Rythme : {pace}', { pace })),
    h('button', { class: 'tool', 'data-key': 'tool-motion', 'aria-pressed': String(c.params.reducedMotion), title: tr('Mouvement réduit'), onclick: () => hooks.onToggleTool('motion') }, tr('Mvt réduit')),
    h('button', { class: 'tool sq', 'data-key': 'tool-smaller', title: tr('Réduire le texte'), 'aria-label': tr('Réduire le texte'), onclick: () => hooks.onToggleTool('smaller') }, 'A−'),
    h('button', { class: 'tool sq', 'data-key': 'tool-bigger', title: tr('Agrandir le texte'), 'aria-label': tr('Agrandir le texte'), onclick: () => hooks.onToggleTool('bigger') }, 'A+'),
    h('button', { class: 'tool sq', 'data-key': 'tool-help', title: tr('Aide'), 'aria-label': tr('Aide'), onclick: () => hooks.onToggleTool('help') }, '?'),
  );
}

// ---------------------------------------------------------------------------
// Rival : bulle (humeur + réplique) — faits publics uniquement

function rivalBubble(c: Controller): HTMLElement {
  const e = c.rivalExpression;
  return fresh(h('aside', { class: 'rival-bubble', 'aria-live': 'polite', 'aria-label': `${c.rival.name}, ${c.rival.title}`, title: e ? tr('Réagit à : {cause} (fait public)', { cause: e.cause }) : '' },
    h('div', { class: 'rb-name' }, h('b', null, c.rival.name), h('span', { class: 'rb-emblem', html: emblemSvg(c.rival.family, 16) }), h('span', { class: 'rb-title' }, c.rival.title)),
    h('div', { class: 'rb-mood', 'data-rival-caption': '' }, e ? moodLabel(e, c.rival) : ''),
    h('div', { class: 'rb-line', 'data-rival-line': '' }, e ? `« ${rivalLine(e, c.rival, c.config.seed)} »` : ''),
  ));
}

/** Mise à jour ciblée de la bulle (sans re-rendu global). */
export function patchRivalBubble(root: ParentNode, c: Controller): void {
  const e = c.rivalExpression;
  if (!e) return;
  const mood = root.querySelector('[data-rival-caption]');
  const line = root.querySelector('[data-rival-line]');
  if (mood) mood.textContent = moodLabel(e, c.rival);
  if (line) line.textContent = `« ${rivalLine(e, c.rival, c.config.seed)} »`;
  root.querySelector('.rival-bubble')?.setAttribute('title', tr('Réagit à : {cause} (fait public)', { cause: e.cause }));
}

// ---------------------------------------------------------------------------
// HUD compacts (même famille visuelle : rival haut-gauche, joueur bas-gauche)

/** Défausse listée au survol : celle du plateau MIS EN SCÈNE (comme les compteurs), carte camouflée non nommée. */
function discardTitle(c: Controller, who: 'me' | 'opp'): string {
  const s = who === 'me' ? c.boardView().me : c.boardView().opp;
  return s.discard.map((d) => (d ? cardTitle(cardDef(d)) : tr('carte masquée (nommée en fin de tour)'))).join(', ') || tr('vide');
}

function hud(c: Controller, s: SideView, who: 'me' | 'opp'): HTMLElement {
  const v = c.view;
  const awaiting = who === 'me' ? v.awaitingMe : v.awaitingOpponent;
  const focus = c.currentBeat()?.focus ?? [];
  const counts = c.displayCounts(who);
  // sans Signature (deck d'aventure avant le premier chef, avenant M10-A) : ni emblème ni couleur de famille
  const fam: Family | null = s.signatureFamily;
  const status = who === 'opp'
    ? fresh(h('span', { class: cls('lockchip', s.locked && 'locked', awaiting && !s.locked && c.aiThinking && 'thinking') }, s.locked ? (v.phase === 'COMMIT' && v.reveal.signatures.opp ? tr('Verrouillé · Signature annoncée') : tr('Verrouillé (secret)')) : awaiting ? (c.aiThinking ? tr('Réfléchit') : tr('En attente')) : tr('Rival')), awaiting && !s.locked && c.aiThinking)
    : null;
  const body = h('div', { class: 'hud-body' },
    h('div', { class: 'who' }, h('span', { class: 'name' }, who === 'me' ? tr('Vous') : s.name), h('span', { class: 'fam-icon', html: fam ? emblemSvg(fam, 15) : '', title: fam ? tr('Signature {fam}', { fam }) : tr('Sans Signature') })),
    hpEl(c, s, who),
    h('div', { class: 'insight', title: tr('Insight (0 à 2)'), 'aria-label': tr('Insight {insight} sur 2', { insight: s.insight }) }, h('span', { class: 'lbl' }, tr('Insight')), h('span', { class: cls('pip', s.insight >= 1 && 'on') }), h('span', { class: cls('pip', s.insight >= 2 && 'on') })),
    h('div', { class: 'counts' },
      h('span', null, tr('Main '), h('b', null, String(counts.hand))),
      h('span', { class: 'sep', 'aria-hidden': 'true' }, '|'),
      h('span', null, tr('Pioche '), h('b', null, String(counts.deck))),
      h('span', { class: 'sep', 'aria-hidden': 'true' }, '|'),
      h('span', { 'data-discard-list': who, title: discardTitle(c, who) }, tr('Déf. '), h('b', { 'data-discard': who }, String(counts.discard))),
    ),
    who === 'opp' ? h('div', { class: 'hud-chips' }, status, oppTechChips(c, s)) : null,
  );
  return fresh(h('section', {
    class: cls('hud', who, `fam-${fam ?? 'neutre'}`, focus.includes(`${who}-hp`) && 'beat-hit', focus.includes(`${who}-insight`) && 'beat-insight'),
    'aria-label': who === 'me' ? tr('Votre duelliste') : tr('Duelliste rival : {name}', { name: s.name }),
  },
  who === 'me' ? h('div', { class: 'portrait' }, h('img', { src: portraitUrl(playerFigure(c.mySignature, c.params.apparence), c.artSeed), alt: tr('Votre portrait'), draggable: 'false' })) : null,
  who === 'opp' ? h('div', { class: 'portrait mini' }, h('img', { src: portraitUrl(c.rival, c.artSeed), alt: tr('Portrait de {name}', { name: s.name }), draggable: 'false' })) : null,
  body,
  ), focus.includes(`${who}-hp`) || focus.includes(`${who}-insight`));
}

function hpEl(c: Controller, s: SideView, who: 'me' | 'opp'): HTMLElement {
  const hpShown = c.displayHp(who);
  const pct = Math.max(0, Math.min(100, (hpShown / s.maxHp) * 100));
  const floaters = c.ui.floaters.filter((f) => f.side === who).map((f) => h('span', { class: cls('floater', f.heal && 'heal'), 'data-floater': String(f.id), 'aria-hidden': 'true' }, f.text));
  return fresh(h('div', { class: 'hp' },
    h('div', { class: 'bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(s.maxHp), 'aria-valuenow': String(hpShown), 'aria-label': tr('Points de vie') }, h('div', { class: 'fill', style: `width:${pct}%` })),
    h('div', { class: 'label' }, ...phraseNoeuds(tr('{pv} / {max} PV', { pv: '{pv}', max: s.maxHp }), { pv: h('b', null, `${hpShown}`) })),
    ...floaters,
  ));
}

function oppTechChips(c: Controller, s: SideView): HTMLElement {
  return h('span', { class: 'opp-techs', title: tr('Techniques équipées du rival (profil public)') },
    s.techniques.map((t) => h('span', { class: cls('tech', 'mini', s.techniqueUsed === t && 'used') }, `${nomTechnique(t)} (${TECHNIQUES[t].cost})`)));
}

/** Techniques du joueur : périphérie basse, sous les commandes (preview validée). */
function techChips(c: Controller): HTMLElement {
  const v = c.view;
  const s = v.me;
  return h('div', { class: 'techs', 'aria-label': tr('Vos Techniques équipées') }, s.techniques.map((t) => {
    const def = TECHNIQUES[t];
    const used = s.techniqueUsed === t;
    let usable = false;
    let armed = false;
    let onclick: (() => void) | null = null;
    if (v.awaitingMe && c.canUseTech(t)) {
      if (v.phase === 'START' && (t === 'Sondage' || t === 'Recentrage')) { usable = true; armed = c.ui.startTech?.id === t || (t === 'Recentrage' && c.ui.recentrageArmed); onclick = () => c.toggleStartTech(t); }
      if (v.phase === 'TACTICS' && (t === 'Ancrage' || t === 'Rupture')) { usable = true; armed = c.ui.tacticsTech?.id === t || c.ui.techTargeting === t; onclick = () => c.toggleTacticsTech(t); }
      // T2 (retours du 2026-11-13) : au tour assisté, toute Technique passe par la question « Utiliser / Non ». La pastille
      // ne répond « Utiliser » que si elle est la question posée ; armée (carte ou cible à choisir), elle y renonce et la
      // question revient ; sinon, elle attend son tour (une question à la fois).
      if (usable && c.assiste) {
        const posee = c.questionTech() === t;
        onclick = armed ? () => c.annulerTech(t) : posee ? () => c.repondreTech(t, true) : null;
        if (!armed && !posee) usable = false;
      }
    }
    return h('button', {
      // D2 : la Technique interrogée par le panneau de décision porte la lumière (les deux réponses ont le même poids)
      class: cls('tech', usable && 'usable', armed && 'armed', used && 'used', c.assiste && usable && !armed && c.questionTech() === t && 'question'), type: 'button', 'data-key': `tech-me-${t}`,
      title: tr('{t} — coût {cost} Insight · {timing}\n{text}', { t, cost: def.cost, timing: def.timing, text: def.text }), 'aria-pressed': usable ? String(armed) : null, disabled: !usable,
      onclick,
    }, cardArtVersion() === 'v2' ? h('span', { class: 'seal', html: techniqueSeal(t, 16) }) : null, `${nomTechnique(t)} (${def.cost})`);
  }));
}

// ---------------------------------------------------------------------------
// Plateau : emplacements posés sur la table

/** État mis en scène du plateau : change quand les cartes quittent la table pendant la résolution. */
export function boardKey(c: Controller): string {
  return [c.primaryOnBoard(), c.reached('tactics'), c.cancelShown(), c.reached('destination')].join('|');
}

function board(c: Controller): HTMLElement {
  // menu tactique refermé : la prochaine ouverture reprendra le focus
  if (c.ui.menuSlot === null) menuFocalise = '';
  // M07 : nom de la phase en filigrane sur la ligne médiane de la table (repère « où en est le tour », à la
  // manière de Duel Links) ; décoratif, la frise de phase et les commandes portent l’information accessible.
  const phase = PHASES.find((p) => p.match.includes(c.view.phase))?.label ?? '';
  return h('main', { class: 'board', 'aria-label': tr('Plateau de duel') },
    h('div', { class: 'phase-mark', 'aria-hidden': 'true' }, phase),
    sideRow(c, 'opp'), sideRow(c, 'me'));
}

function sideRow(c: Controller, who: 'me' | 'opp'): HTMLElement {
  const bv = c.boardView();
  const s = who === 'me' ? bv.me : bv.opp;
  const z0 = slotZone(c, who, 0, s.slots[0] ?? null);
  const z1 = slotZone(c, who, 1, s.slots[1] ?? null);
  return h('section', { class: cls('side', who), 'aria-label': who === 'me' ? tr('Votre terrain') : tr('Terrain adverse') },
    h('div', { class: 'row' }, z0, primaryZone(c, who), z1));
}

/** Coquille d’emplacement : sol en perspective (décor) + libellé ; la carte se pose dessus. Le libellé
 *  court (« S1 », comme la preview mobile) sert au petit écran paysage ; la case porte son propre nom
 *  accessible (aria-label). */
function zoneShell(classes: Array<string | false | null | undefined>, label: string, attrs: Record<string, unknown>, short: string = label): HTMLElement {
  return h('div', { class: cls('zone', ...classes), ...attrs },
    h('span', { class: 'zone-label', 'data-short': short }, label),
    h('span', { class: 'zone-floor', 'aria-hidden': 'true' }),
  );
}

/** Avenant 08 : annonces déjà montrées (« tour:camp ») ; la lueur d’annonce ne joue qu’une fois par annonce. */
const announcedSeen = new Set<string>();

/** Avenant 08 : Signature annoncée dès son verrouillage, face visible, mode « ? » (secret jusqu’à la révélation). */
function announcedSignature(c: Controller, who: 'me' | 'opp', defId: string): HTMLElement[] {
  const key = `${c.view.seed}:${c.view.turn}:${who}`;
  const first = !announcedSeen.has(key);
  announcedSeen.add(key);
  const label = who === 'opp' ? tr('Signature adverse annoncée, mode secret') : tr('Votre Signature, annoncée au rival ; votre mode reste secret');
  return [
    cardEl(defId, { artSeed: c.artSeed, tag: 'div', banner: who === 'opp' ? tr('SIGNATURE ANNONCÉE') : tr('ANNONCÉE AU RIVAL'), classes: ['on-board', 'sig-announced', first && 'sig-announce-in'], attrs: { tabindex: '0', 'data-key': `prim-${who}-annoncee`, 'aria-label': label, ...inspectHooks(c, defId, true) } }),
    h('span', { class: 'secret-stance', title: who === 'opp' ? tr('Mode secret jusqu’à la révélation') : tr('Votre mode, encore secret pour le rival') }, who === 'opp' ? tr('Mode : ?') : tr('Mode secret')),
  ];
}

function primaryZone(c: Controller, who: 'me' | 'opp'): HTMLElement {
  return primaryZoneBase(c, who);
}

function primaryZoneBase(c: Controller, who: 'me' | 'opp'): HTMLElement {
  const v = c.view;
  const s = who === 'me' ? v.me : v.opp;
  const zone = zoneShell(['primary', c.currentBeat()?.focus.includes(`${who}-primary`) && 'beat-focus'], tr('Primaire'), { 'data-drop': who === 'me' ? 'primary' : null, 'data-focus-key': `${who}-primary` });
  const revealed = v.reveal.primaries?.[who];
  if (revealed) {
    // Après le Clash, les deux Primaires rejoignent la défausse (même la gagnante) : l’emplacement
    // se vide dès que la mise en scène les a nettoyées (ou si la séquence est terminée).
    const shown = c.primaryOnBoard();
    if (shown === 'card') {
      zone.append(fresh(cardEl(revealed.defId, { artSeed: c.artSeed, classes: [c.ui.flipPrimaries && 'flip-in', 'on-board'], tag: 'div', attrs: { tabindex: '0', 'data-key': `prim-${who}`, ...inspectHooks(c, revealed.defId, true) } }), c.ui.flipPrimaries));
      zone.append(stanceBanner(revealed.stance));
      // M12 (contrat 2, §4) : un effet de révélation en attente de sa condition (public : la Primaire est révélée)
      const def = cardDef(revealed.defId);
      if (def.effect && !INSTANT_PRIMARY_EFFECTS.has(def.effect) && EFFECTS[def.effect].trigger === 'primary-reveal') {
        zone.classList.add('armed');
        zone.append(h('span', { class: 'armed-badge', 'data-key': `armed-${who}`, title: `${EFFECTS[def.effect].name} : ${EFFECT_SUMMARY[def.effect]}` }, h('span', { class: 'ab-ico', html: triggerIcon(triggerOf(def)!, 12) }), tr('ARMÉ')));
      }
    } else if (shown === 'stage') {
      zone.classList.add('lifted');
      zone.append(h('span', { class: 'empty-hint' }, tr('En Clash…')));
    } else {
      zone.classList.add('spent');
      zone.append(h('span', { class: 'empty-hint' }, tr('Défaussée')));
    }
    return zone;
  }
  if (who === 'opp') {
    const annoncee = v.reveal.signatures.opp;
    if (annoncee) zone.append(...announcedSignature(c, 'opp', annoncee));
    else if (s.primary) zone.append(backEl(c.artSeed, { banner: tr('SECRÈTE'), label: tr('Primaire adverse engagée, face cachée'), classes: ['on-board'] }));
    else if (v.phase === 'COMMIT') zone.append(h('span', { class: 'empty-hint' }, tr('Le rival engage…')));
    else if (v.phase === 'REVISION' && v.revision?.player === 'opp') zone.append(h('span', { class: 'empty-hint' }, tr('Le rival réagit…')));
    return zone;
  }
  // Moi : brouillon (non verrouillé) ou engagement verrouillé (mon mode reste SECRET pour le rival).
  if (v.reveal.signatures.me && !v.me.primary?.card && !c.editingCommit()) {
    // Avenant 08 : verrouillée, annoncée au rival ; l’engagement ne s’applique qu’au verrouillage du rival.
    zone.append(...announcedSignature(c, 'me', v.reveal.signatures.me));
    return zone;
  }
  if (v.me.primary?.card) {
    const st = v.me.primary.stance!;
    zone.append(cardEl(v.me.primary.card.defId, { artSeed: c.artSeed, tag: 'div', banner: v.reveal.signatures.me ? tr('ANNONCÉE AU RIVAL') : tr('VERROUILLÉE'), classes: ['on-board'], attrs: { tabindex: '0', 'data-key': 'prim-me-locked' } }));
    zone.append(h('span', { class: cls('secret-stance', st), title: tr('Votre mode, encore secret pour le rival') }, h('span', { class: 'sb-icon', html: STANCE_ICON[st] }), st === 'assault' ? tr('Assaut (secret)') : tr('Garde (secret)')));
    if (v.phase === 'LECTURE_CHANGE' && v.awaitingMe && !c.assiste) zone.append(stanceChips(c, c.ui.lectureStance));
    return zone;
  }
  const dr = c.ui.draft;
  const committing = c.editingCommit();
  if (committing) {
    zone.classList.toggle('legal', !!c.ui.selected);
    zone.setAttribute('role', 'button');
    zone.setAttribute('tabindex', '0');
    zone.dataset.key = 'zone-primary';
    zone.setAttribute('aria-label', dr.primaryId ? tr('Primaire posée (cliquer pour la reprendre en main)') : tr('Emplacement Primaire : poser une carte (obligatoire)'));
    listen(zone, 'click', () => c.clickZone('primary'));
    // un bouton posé dans la case (posture ASSAUT / GARDE) garde sa touche : sans cela, Entrée sur GARDE reprenait la carte
    listen(zone, 'keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); c.clickZone('primary'); } });
  }
  if (dr.primaryId && committing) {
    const defId = c.defIdOf(dr.primaryId);
    zone.append(cardEl(defId, { artSeed: c.artSeed, state: 'draft', tag: 'div', banner: false, classes: ['on-board'], attrs: { 'data-drag-card': dr.primaryId, ...inspectHooks(c, defId, false) } }));
    // M07 : le mode se lit sur les puces ASSAUT / GARDE ; elles pulsent tant qu’il reste à choisir.
    zone.append(stanceChips(c, dr.stance, !dr.stance));
  } else if (committing) {
    // Pendant de « Facultative » sur les Secondaires ; une ligne, sous le libellé PRIMAIRE.
    zone.classList.add('next');
    zone.append(h('span', { class: 'empty-hint' }, tr('Obligatoire')));
  }
  return zone;
}

function stanceChips(c: Controller, current: Stance | null, next = false): HTMLElement {
  const chip = (st: Stance, key: string, title: string) =>
    h('button', { class: cls('chip', st), type: 'button', 'data-key': key, 'aria-pressed': String(current === st), title, onclick: (e: Event) => { e.stopPropagation(); c.setStance(st); } },
      h('span', { class: 'sb-icon', html: STANCE_ICON[st] }), st === 'assault' ? tr('ASSAUT') : tr('GARDE'));
  return h('div', { class: cls('stance', next && 'next'), role: 'group', 'aria-label': tr('Mode de la Primaire') },
    chip('assault', 'stance-assault', tr('Assaut (touche A) : inflige des dégâts si vous dominez')),
    chip('guard', 'stance-guard', tr('Garde (touche G) : gagne les égalités ; dominée, absorbe la moitié de sa Puissance')),
  );
}

/** Inspection flottante (survol souris / focus clavier / appui long tactile) : mise à jour CIBLÉE. */
function inspect(c: Controller, defId: string | null): void {
  if (c.ui.inspect === defId) return;
  c.ui.inspect = defId;
  const el = document.querySelector('.inspector');
  if (el) el.replaceWith(inspector(c));
}

/** Rafraîchit l’inspection sans re-rendu global (fermeture au toucher suivant, main.ts). */
export function patchInspector(root: ParentNode, c: Controller): void {
  root.querySelector('.inspector')?.replaceWith(inspector(c));
}

/**
 * Déclencheurs d’inspection : survol par une VRAIE souris (pas les événements souris émulés après un
 * toucher) et focus CLAVIER (`:focus-visible`). Au tactile, seul l’appui long inspecte (drag.ts) :
 * un simple toucher ne fait jamais apparaître un panneau par-dessus les cibles.
 */
function inspectHooks(c: Controller, defId: string, focusable: boolean): Record<string, unknown> {
  const hooks: Record<string, unknown> = {
    onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') inspect(c, defId); },
    onpointerleave: (e: PointerEvent) => { if (e.pointerType === 'mouse') inspect(c, null); },
  };
  if (focusable) {
    hooks.onfocus = (e: FocusEvent) => { if (focusVisible(e.target as HTMLElement)) inspect(c, defId); };
    hooks.onblur = () => inspect(c, null);
  }
  return hooks;
}

function slotZone(c: Controller, who: 'me' | 'opp', slot: SlotIndex, s: SlotView | null): HTMLElement {
  const v = c.view;
  const key = who === 'me' ? (`slot${slot}` as const) : (`opp${slot}` as const);
  const bf = c.currentBeat()?.focus ?? [];
  const zone = zoneShell([(bf.includes(`${who}-slot-${slot}`) || bf.includes(`${who}-slots`)) && 'beat-focus'], tr('Secondaire {n}', { n: slot + 1 }), { 'data-drop': who === 'me' ? key : null, 'data-focus-key': `${who}-slot-${slot}` }, tr('S{n}', { n: slot + 1 }));
  let interactive = false;

  // Brouillon de pose (moi, phase Engagement)
  const dr = c.ui.draft;
  const committing = who === 'me' && c.editingCommit();
  if (committing) {
    interactive = true;
    if (c.ui.selected) zone.classList.add(c.dropCheck(c.ui.selected, key as 'slot0') ? 'illegal' : 'legal');
  }
  const draftHere = committing && dr.secondaryId && dr.slot === slot;

  if (draftHere) {
    const defId = c.defIdOf(dr.secondaryId!);
    zone.append(cardEl(defId, { artSeed: c.artSeed, state: 'draft', tag: 'div', banner: s ? tr('REMPLACE') : tr('CACHÉE'), classes: ['on-board'], attrs: { 'data-drag-card': dr.secondaryId, ...inspectHooks(c, defId, false) } }));
  } else if (s) {
    if (who === 'me' || s.card) {
      const defId = s.card!.defId;
      const state = s.masked && who === 'opp' ? 'masked' : s.state;
      const willReveal = who === 'me' && v.phase === 'PREPARE' && c.ui.reveal.includes(slot);
      const banner = who === 'me' && s.masked ? tr('MASQUÉE') : willReveal ? tr('À RÉVÉLER') : null;
      zone.append(cardEl(defId, { artSeed: c.artSeed, state, banner, tag: 'div', classes: ['on-board', willReveal && 'will-reveal', s.maskSource && 'mask-source'], attrs: { ...inspectHooks(c, defId, false) } }));
    } else {
      zone.append(backEl(c.artSeed, { state: s.masked ? 'masked' : s.state === 'active' ? 'masked' : s.state, classes: ['on-board'] }));
    }
  } else if (committing) zone.append(h('span', { class: 'empty-hint' }, tr('Facultative')));
  // deux cases pleines (contrat 05) : la carte choisie remplacera la Secondaire que le joueur désigne
  if (committing && s && c.ui.selected && c.ui.choixCase && !draftHere) {
    zone.classList.add('question', 'remplace-cible');
    zone.append(h('span', { class: 'plan-badge remplace-hint', 'data-key': `remplace-${slot}` }, tr('REMPLACE ?')));
  }

  // Interactions selon la phase
  if (who === 'me') {
    if (v.phase === 'PREPARE' && v.awaitingMe && s && s.state !== 'active') {
      interactive = true;
      // M07 : choix possible signalé (révéler une réserve cachée), sans obligation.
      if (s.state === 'hidden' && !c.ui.reveal.includes(slot)) {
        zone.classList.add('option');
        // M12 (contrat 2, §4) : une réserve dont l'effet joue à la révélation volontaire pulse et le dit
        const def = s.card ? cardDef(s.card.defId) : null;
        if (def?.effect && EFFECTS[def.effect].trigger === 'secondary-reveal') {
          zone.classList.add('reveal-effect');
          zone.append(h('span', { class: 'plan-badge reveal-hint', 'data-key': `reveal-hint-${slot}`, title: `${EFFECTS[def.effect].name} : ${EFFECT_SUMMARY[def.effect]}` }, h('span', { class: 'ab-ico', html: triggerIcon('secondary-reveal', 11) }), tr('RÉVÉLER : {nom}', { nom: EFFECTS[def.effect].name })));
        }
      }
      // M18 (R3) : au tour assisté, la question posée sur la réserve elle-même
      // M18 : la réserve interrogée s'éclaire ; la question se pose dans le panneau de décision
      if (c.assiste && c.reservesEnAttente()[0] === slot) zone.classList.add('question');
    }
    if (v.phase === 'TACTICS' && v.awaitingMe && s) interactive = true;
    if (v.phase === 'TACTICS' && s?.state === 'active') {
      const plan = c.ui.plans[slot];
      if (v.awaitingMe && !plan && c.ui.menuSlot !== slot) zone.classList.add('option');
      if (v.awaitingMe && plan) zone.append(planBadge(plan.mode, plan.mode === 'interfere' ? tr('→ case {n}', { n: plan.target! + 1 }) : plan.mode === 'keep' ? '' : c.supportLabel(slot, plan.mode as 'rank' | 'damage'), false));
      // M12 : la pastille de déclenchement s'illumine quand le mode choisi est celui de son effet
      if (plan && s.card && triggerOf(cardDef(s.card.defId)) === MODE_TRIGGER[plan.mode]) zone.classList.add('trig-lit');
      if (c.ui.tacticsTech?.id === 'Ancrage' && c.ui.tacticsTech.slot === slot) zone.append(h('span', { class: 'plan-badge anchor' }, nomTechnique('Ancrage').toUpperCase()));
      if (c.ui.menuSlot === slot) zone.append(tacticsMenu(c, slot));
      if (c.ui.targetingFor === slot) zone.classList.add('targeted');
    }
  } else {
    if (v.phase === 'TACTICS' && v.awaitingMe && c.ui.targetingFor !== null && s?.state === 'active') {
      zone.classList.add(c.legalTargets(c.ui.targetingFor).includes(slot) ? 'targetable' : 'illegal');
      interactive = true;
    }
    if (v.phase === 'TACTICS' && v.awaitingMe && c.ui.techTargeting === 'Rupture' && s?.state === 'active') { zone.classList.add('targetable'); interactive = true; }
    const targetedBy = c.ui.plans.findIndex((p) => p?.mode === 'interfere' && p.target === slot);
    if (v.phase === 'TACTICS' && targetedBy >= 0) zone.append(h('span', { class: 'plan-badge' }, tr('CIBLE de votre case {n}', { n: targetedBy + 1 })));
    if (c.ui.tacticsTech?.id === 'Rupture' && c.ui.tacticsTech.targetSlot === slot) zone.classList.add('targeted');
    if (v.phase === 'DISSIPATION' && v.awaitingMe && s?.maskSource) { zone.classList.add(c.ui.dissipTarget === slot ? 'targeted' : 'targetable'); interactive = true; }
    if (v.phase === 'REPEL' && v.repel?.mine && s && !c.sequencing) { zone.classList.add(v.repel.choices.includes(slot) ? 'targetable' : 'illegal'); interactive = true; }
    if (v.phase === 'REPEL' && v.repel?.mine && c.sequencing && v.opp.slots[slot]) { zone.classList.add(v.repel.choices.includes(slot) ? 'targetable' : 'illegal'); interactive = true; }
  }

  // Tactiques révélées (publiques) après verrouillage commun ; ANNULÉ seulement une fois l’Interférence jouée.
  const revealed = v.reveal.tactics?.[who]?.[slot];
  if (revealed && (v.phase !== 'TACTICS' || !v.awaitingMe) && c.tacticShown(who, slot)) {
    const extra = revealed.mode === 'rank' ? (revealed.value !== null ? `+${revealed.value}` : '?') : revealed.mode === 'damage' ? (revealed.value !== null ? `×${revealed.value}` : '×?') : revealed.mode === 'interfere' ? tr('→ case {n}', { n: (revealed.target ?? 0) + 1 }) : '';
    const cancelled = c.cancelShown() && !!v.lastClash?.cancelled[who === 'me' ? v.viewer : (v.viewer === 'p1' ? 'p2' : 'p1')]?.includes(slot);
    zone.append(planBadge(revealed.mode, cancelled ? tr('{extra} · ANNULÉ', { extra }) : extra, cancelled));
    if (cancelled) zone.classList.add('cancelled');
  }

  if (interactive) {
    zone.setAttribute('role', 'button');
    zone.setAttribute('tabindex', '0');
    zone.dataset.key = `zone-${who}-${slot}`;
    zone.setAttribute('aria-label', zoneAria(c, who, slot, s));
    listen(zone, 'click', (e) => { if ((e.target as HTMLElement).closest('.menu')) return; c.clickZone(key); });
    listen(zone, 'keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('.menu, button')) { e.preventDefault(); c.clickZone(key); } });
  }
  return zone;
}

function zoneAria(c: Controller, who: 'me' | 'opp', slot: SlotIndex, s: SlotView | null): string {
  const base = who === 'me' ? tr('Votre Secondaire {n}', { n: slot + 1 }) : tr('Adverse Secondaire {n}', { n: slot + 1 });
  if (!s) return tr('{base}, vide', { base });
  const st = { charging: tr('en chargement, inutilisable'), hidden: tr('réserve cachée, inactive'), active: tr('active, prête') }[s.state];
  const id = s.card ? cardTitle(cardDef(s.card.defId)) : tr('face cachée');
  return s.masked ? tr('{base} : {id}, {st}, masquée', { base, id, st }) : tr('{base} : {id}, {st}', { base, id, st });
}

function planBadge(mode: string, extra: string, cancelled: boolean): HTMLElement {
  return h('span', { class: cls('plan-badge', mode, cancelled && 'cancelled') }, `${MODE_LABEL[mode] ?? mode}${extra ? ' ' + extra : ''}`);
}

/** M12 : le mode tactique qui déclenche l'effet d'une Secondaire. */
const MODE_TRIGGER: Readonly<Record<string, string>> = { rank: 'use-rank', damage: 'use-damage', interfere: 'use-interfere' };

/** Ouverture de menu tactique déjà focalisée (une fois par ouverture). */
let menuFocalise = '';

function tacticsMenu(c: Controller, slot: SlotIndex): HTMLElement {
  const cur = c.ui.plans[slot]?.mode ?? null;
  const card = c.view.me.slots[slot]?.card;
  const def = card ? cardDef(card.defId) : null;
  const trig = def ? triggerOf(def) : null;
  const item = (mode: 'keep' | 'rank' | 'damage' | 'interfere', label: string, hint: string) => {
    const blocked = c.modeBlocked(slot, mode);
    // M18 (G2) et D3 (fiche de clôture) : au tour assisté, chaque option dit ce qu'elle change au Clash, sur deux lignes : si
    // le rival conserve, et s'il amplifie avec ses Secondaires actives visibles
    let lignes: HTMLElement[] | null = null;
    if (c.assiste && !blocked && mode !== 'interfere') {
      const amp = c.apercuAmplifie(slot, mode);
      const conserve = c.apercuMode(slot, mode);
      hint = mode === 'keep' ? tr('ne joue pas ce tour, reste active') : tr('elle s’engage');
      lignes = amp === null ? [h('span', { class: 'ap-l' }, conserve)]
        : [h('span', { class: 'ap-l', 'data-key': `apercu-${slot}-${mode}-conserve` }, tr('si le rival conserve : {conserve}', { conserve })), h('span', { class: 'ap-l amplifie', 'data-key': `apercu-${slot}-${mode}-amplifie` }, tr('s’il amplifie : {amp}', { amp }))];
    }
    // M12 : le mode qui déclenche l'effet de la carte porte son icône et le nom de l'effet
    const fires = !!def?.effect && trig === MODE_TRIGGER[mode];
    return h('button', { type: 'button', class: fires ? 'fires' : null, 'data-key': `menu-${slot}-${mode}`, 'aria-pressed': String(cur === mode), disabled: !!blocked, title: blocked ?? (fires ? `${EFFECTS[def!.effect!].name} : ${EFFECT_SUMMARY[def!.effect!]}` : ''), onclick: (e: Event) => { e.stopPropagation(); c.choosePlan(slot, mode); } },
      h('span', null, label, fires ? h('em', { class: 'fires-tag' }, h('span', { class: 'ab-ico', html: triggerIcon(trig!, 11) }), EFFECTS[def!.effect!].name) : null), lignes && !blocked ? h('small', { class: 'apercu', title: hint }, ...lignes) : h('small', null, blocked ?? hint));
  };
  const a = c.assiste;
  const menu = fresh(h('div', { class: cls('menu', slot === 0 ? 'left' : 'right', a && 'assiste'), role: 'menu', 'aria-label': tr('Action de la Secondaire {n}', { n: slot + 1 }) },
    h('div', { class: 'menu-title' }, a ? menuTitreAssiste(c, slot) : tr('Choix secret (révélé après verrouillage commun)')),
    item('keep', tr('Conserver'), tr('reste active, non dépensée')),
    item('rank', a ? tr('Rang {supportLabel}', { supportLabel: c.supportLabel(slot, 'rank') }) : tr('Amplifier le Rang'), tr('{label} au score', { label: c.supportLabel(slot, 'rank') })),
    item('damage', a ? tr('Dégâts {supportLabel}', { supportLabel: c.supportLabel(slot, 'damage') }) : tr('Amplifier les dégâts'), tr('{label} au multiplicateur', { label: c.supportLabel(slot, 'damage') })),
    item('interfere', tr('Interférer'), a ? tr('annule un soutien adverse ; cible ensuite') : tr('puis choisir la cible adverse')),
  ));
  // le focus se pose une fois, à l'ouverture du menu : un re-rendu (le rival qui verrouille) ne ramène plus le joueur
  // sur la première option pendant qu'il descend dans la liste (clavier, manette)
  const ouverture = `${c.view.seed}:${c.view.turn}:${slot}:${c.ui.menuSlot}`;
  if (menuFocalise !== ouverture) {
    menuFocalise = ouverture;
    queueMicrotask(() => { if (!menu.contains(document.activeElement)) (menu.querySelector('button:not(:disabled)') as HTMLElement | null)?.focus(); });
  }
  return menu;
}

// ---------------------------------------------------------------------------
// Commandes du tour (bas-droite) : phase, consigne, actions, Techniques

function command(c: Controller): HTMLElement {
  const v = c.view;
  const msg = fresh(h('div', { class: 'msg', role: 'status', 'aria-live': 'polite' }));
  const actions = h('div', { class: 'btn-row' });
  const title = (t: string) => h('span', { class: 'title' }, t);
  const sub = (t: string) => h('span', { class: 'sub' }, t);
  // M07 : `next` = l’action attendue maintenant (pulsation douce, coupée en mouvement réduit).
  const btn = (label: string, onclick: () => void, opts: { disabled?: boolean; ghost?: boolean; next?: boolean; key: string } = { key: '' }) =>
    h('button', { class: cls('btn', opts.ghost && 'ghost', opts.next && !opts.disabled && 'next'), type: 'button', 'data-key': opts.key, 'data-primary-action': opts.ghost ? null : 'true', disabled: !!opts.disabled, onclick }, label);
  let steps: HTMLElement | null = null;
  const nowIdx = PHASES.findIndex((p) => p.match.includes(v.phase));
  const head = (who: string) => h('div', { class: 'cmd-phase' }, h('span', { class: 'ph' }, PHASES[nowIdx]?.label ?? v.phase), h('span', { class: 'who' }, who));
  const waitOpp = () => { msg.append(title(c.aiThinking ? tr('Le rival réfléchit…') : tr('En attente du rival')), sub(tr('Ses choix restent secrets jusqu’à la révélation simultanée.'))); };

  const beat = c.currentBeat();
  if (beat && c.seq) {
    actions.append(btn(tr('Passer ⏭'), () => c.skipSequence(), { key: 'act-skip', ghost: true }));
    if (v.phase === 'RESOLVED' && !c.assiste) actions.append(btn(tr('Tour suivant'), () => c.nextTurn(), { key: 'act-next' }));
    if (v.phase === 'REPEL' && v.repel?.mine && !c.assiste) actions.append(btn(tr('Renoncer au Repoussement'), () => c.skipRepel(), { key: 'act-repel-skip', ghost: true }));
    return h('section', { class: cls('command', 'seq', c.assiste && 'assiste'), 'aria-label': tr('Résolution du Clash') }, h('div', { class: 'cmd-phase' }, h('span', { class: 'ph' }, tr('Résolution')), h('span', { class: 'who', 'data-beat-step': '' }, `${c.seq.index + 1} / ${c.seq.beats.length}`)), beatMsg(c), actions, techChips(c));
  }
  // M18 (G3) : au tour assisté, le panneau ne garde que l'étape, l'Insight et les Techniques ; la consigne est sur place
  if (c.assiste) return commandAssiste(c, head);
  let who = v.awaitingMe ? tr('◆ À vous de jouer') : '';
  switch (v.phase) {
    case 'START':
      if (v.awaitingMe) {
        const excess = Math.max(0, v.me.handCount - 4);
        msg.append(title(tr('Début du tour')), sub(excess ? tr('Main de {count} cartes : cliquez {excess} carte(s) à défausser pour revenir à 4.', { count: v.me.handCount, excess }) : tr('Techniques précoces (Sondage / Recentrage) facultatives, ci-dessous.')));
        if (c.ui.startTech) msg.append(sub(tr(' · Technique armée : {id}', { id: nomTechnique(c.ui.startTech.id) })));
        actions.append(btn(tr('Valider'), () => c.lockStart(), { key: 'act-start', disabled: c.ui.trim.length !== excess, next: true }));
      } else waitOpp();
      break;
    case 'PREPARE':
      if (v.awaitingMe) {
        msg.append(title(tr('Préparation')), sub(tr('Cliquez vos réserves cachées à révéler (elles deviennent ACTIVES), ou gardez-les cachées.')));
        actions.append(btn(c.ui.reveal.length ? tr('Révéler ({length}) et valider', { length: c.ui.reveal.length }) : tr('Garder cachées et valider'), () => c.lockPrepare(), { key: 'act-prepare', next: true }));
      } else waitOpp();
      break;
    case 'DISSIPATION':
      if (v.awaitingMe) {
        msg.append(title(tr('Dissipation (1 Insight)')), sub(tr('Cliquez la Dissimulation adverse pour neutraliser son camouflage, ou passez.')));
        actions.append(btn(tr('Dissiper'), () => c.lockDissipation(true), { key: 'act-dissip', disabled: c.ui.dissipTarget === null, next: true }), btn(tr('Passer'), () => c.lockDissipation(false), { key: 'act-dissip-pass', ghost: true }));
      } else waitOpp();
      break;
    case 'COMMIT':
      if (v.awaitingMe) {
        const dr = c.ui.draft;
        const prim = dr.primaryId ? cardDef(c.defIdOf(dr.primaryId)) : null;
        msg.append(title(tr('Engagement secret')));
        // M07 : une consigne, celle de l’étape en cours ; les étapes du tour sont listées dessous.
        if (!prim) msg.append(sub(tr('Glissez une carte de votre main sur la case PRIMAIRE (ou cliquez la carte, puis la case).')));
        else if (!dr.stance) msg.append(sub(tr('{cardTitle} · choisissez ASSAUT (dégâts si vous dominez) ou GARDE (gagne les égalités ; dominée, réduit les dégâts).', { cardTitle: cardTitle(prim) })));
        else msg.append(sub(dr.stance === 'assault'
          ? tr('{cardTitle} en ASSAUT : {power} dégâts de base si vous dominez. Secondaire facultative, puis verrouillez.', { cardTitle: cardTitle(prim), power: prim.power })
          : tr('{cardTitle} en GARDE : gagne les égalités ; dominée, absorbe jusqu’à {guardHalf} (au moins 1 dégât passe). Secondaire facultative, puis verrouillez.', { cardTitle: cardTitle(prim), guardHalf: guardHalf(prim.power) })));
        steps = stepList([
          { label: tr('Primaire'), icon: STEP_ICON.primary, done: !!prim },
          { label: tr('Mode'), icon: STEP_ICON.mode, done: !!dr.stance },
          { label: tr('Secondaire'), icon: STEP_ICON.secondary, done: !!dr.secondaryId, optional: true },
          { label: tr('Verrouiller'), icon: STEP_ICON.lock, done: false },
        ]);
        actions.append(btn(tr('Verrouiller l’engagement'), () => c.lockCommit(), { key: 'act-commit', disabled: !dr.primaryId || !dr.stance, next: true }));
      } else waitOpp();
      break;
    case 'REVISION':
      // Avenant 08, amendement 1 : une seule révision, définitive, après la Signature annoncée de l’adversaire.
      if (v.awaitingMe) {
        msg.append(title(tr('Le rival a engagé sa Signature')), sub(tr('Vous pouvez réviser votre engagement une fois : gardez-le, ou modifiez-le puis verrouillez. Ce choix est définitif.')));
        actions.append(
          btn(tr('Garder mon engagement'), () => c.keepRevision(), { key: 'act-revision-keep', next: true }),
          btn(tr('Verrouiller la révision'), () => c.lockCommit(), { key: 'act-revision', disabled: !c.ui.draft.primaryId || !c.ui.draft.stance, ghost: true }),
        );
      } else msg.append(title(tr('Le rival réagit à votre Signature…')), sub(tr('Il peut garder ou réviser son engagement, une seule fois ; son choix reste secret jusqu’à la révélation.')));
      break;
    case 'LECTURE':
      if (v.awaitingMe) {
        msg.append(title(tr('Lecture (2 Insight)')), sub(tr('Observer le mode initial adverse, puis éventuellement changer le vôtre.')));
        actions.append(btn(tr('Utiliser Lecture'), () => c.lecture(true), { key: 'act-lecture' }), btn(tr('Passer'), () => c.lecture(false), { key: 'act-lecture-pass', ghost: true }));
      } else waitOpp();
      break;
    case 'LECTURE_CHANGE':
      if (v.awaitingMe) {
        msg.append(title(v.lectureSeen === 'assault' ? tr('Lecture : le rival a engagé en ASSAUT') : tr('Lecture : le rival a engagé en GARDE')), sub(tr('Mode initial (information autorisée). Changez éventuellement le vôtre, puis validez.')));
        actions.append(btn(tr('Valider le mode'), () => c.lockLectureStance(), { key: 'act-lecture-stance', next: true }));
      } else waitOpp();
      break;
    case 'TACTICS':
      if (v.awaitingMe) {
        const p = c.preview();
        msg.append(title(tr('Choix tactiques secrets')));
        if (!p) msg.append(sub(tr('Cliquez une Secondaire active pour choisir son action (Rang, Dégâts, Interférer). Sans choix : Conserver.')));
        if (p) msg.append(h('span', { class: 'result' }, p.dealt || p.taken
          ? tr('Provisoire : {score} contre {scoreRival} · ×{mult} · {outcome} · {dealt} / {taken}', { score: p.myScore, scoreRival: p.oppScore, mult: p.myMult, outcome: p.outcome, dealt: p.dealt, taken: p.taken })
          : tr('Provisoire : {score} contre {scoreRival} · ×{mult} · {outcome}', { score: p.myScore, scoreRival: p.oppScore, mult: p.myMult, outcome: p.outcome })), sub(tr(' (hypothèse : le rival conserve).')));
        if (c.ui.targetingFor !== null) msg.append(sub(tr(' · Ciblage d’Interférence (Échap pour annuler).')));
        actions.append(btn(tr('Verrouiller les choix'), () => c.lockTactics(), { key: 'act-tactics', disabled: c.ui.techTargeting !== null, next: c.ui.targetingFor === null && c.ui.menuSlot === null }));
      } else waitOpp();
      break;
    case 'REPEL':
      if (v.repel?.mine) {
        msg.append(title(tr('Repoussement ({kind})', { kind: v.repel.kind === 'emprise' ? EFFECTS.emprise.name : v.repel.kind === 'flamme' ? EFFECTS.flamme.name : v.repel.kind === 'rupture' ? nomTechnique('Rupture') : tr('Garde victorieuse') })), sub(tr('Cliquez une Secondaire adverse surlignée pour la renvoyer.')));
        actions.append(btn(tr('Renoncer'), () => c.skipRepel(), { key: 'act-repel-skip', ghost: true }));
      } else { msg.append(title(tr('Le rival choisit un Repoussement')), sub(tr('Aucune réaction possible.'))); who = ''; }
      break;
    case 'RESOLVED':
    case 'ENDED': {
      const r = v.lastClash;
      who = '';
      if (r) {
        msg.append(title(tr('Clash du tour {turn}', { turn: r.turn })), h('span', { class: cls('result', r.zeroDamageRankWin && 'zero') }, verdictText(r, 'p1')),
          sub(tr(' PV perdus : vous {p1}, rival {p2}. Primaires défaussées.', { p1: r.damage.p1, p2: r.damage.p2 })));
      } else msg.append(title(tr('Tour résolu')));
      if (v.overtime && v.phase === 'RESOLVED' && v.me.hp === 1 && v.opp.hp === 1) msg.append(sub(tr(' · PROLONGATION {overtime} : 1 PV chacun.', { overtime: v.overtime })));
      if (v.phase === 'RESOLVED') actions.append(btn(tr('Tour suivant'), () => c.nextTurn(), { key: 'act-next', next: true }));
      break;
    }
  }
  return h('section', { class: cls('command', steps && 'has-steps'), 'aria-label': tr('Commandes du tour') }, head(who), msg, steps, actions, techChips(c));
}

/**
 * M07 — étapes du tour en pastilles : faite (✓), en cours (dorée), facultative (atténuée). L’étape en cours
 * est la première étape obligatoire non faite ; une fois les obligatoires faites, c’est la dernière (valider).
 */
function stepList(steps: Array<{ label: string; icon: string; done: boolean; optional?: boolean }>): HTMLElement {
  const required = steps.filter((s) => !s.optional);
  const current = required.find((s) => !s.done) ?? required[required.length - 1];
  return h('ol', { class: 'steps', 'aria-label': tr('Étapes de l’engagement') }, steps.map((s) =>
    h('li', { class: cls('step', s.done && 'done', s === current && 'current', s.optional && 'optional'), 'aria-current': s === current ? 'step' : null, title: s.optional ? tr('{label} (facultatif)', { label: s.label }) : s.label },
      h('span', { class: 'step-icon', 'aria-hidden': 'true', html: s.done ? STEP_ICON.done : s.icon }), h('span', { class: 'step-label' }, s.label))));
}

/** Pictogrammes des étapes (SVG par code, `currentColor`). */
const STEP_ICON = {
  primary: '<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7l3 5-3 5-3-5z" fill="currentColor"/></svg>',
  mode: '<svg viewBox="0 0 24 24"><path d="M3 4.5l7.5 7.5-2 2L1 6.5zM10.5 12l2 2" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M15.5 9l6 2.2v4.2c0 3.6-2.5 6.3-6 7.6-3.5-1.3-6-4-6-7.6v-4.2z" fill="currentColor"/></svg>',
  secondary: '<svg viewBox="0 0 24 24"><rect x="5" y="2.5" width="14" height="19" rx="2.2" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10.5" width="15" height="11" rx="2" fill="currentColor"/><path d="M8 10.5V7.5a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  done: '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

function beatMsg(c: Controller): HTMLElement {
  const beat = c.currentBeat()!;
  return fresh(h('div', { class: cls('msg', 'beat', `tone-${beat.tone}`), role: 'status', 'aria-live': 'polite' },
    h('span', { class: 'beat-title' }, beat.title),
    h('span', { class: 'beat-detail' }, beat.detail),
  ));
}

/**
 * Mise à jour CIBLÉE d’un temps de résolution : message, PV, compteurs, surbrillances, journal.
 * Les boutons (Passer, Tour suivant, cibles) ne sont PAS recréés : aucun clic ne peut être perdu.
 */
export function patchBeat(root: HTMLElement, c: Controller): void {
  const beat = c.currentBeat();
  const msg = root.querySelector('.command .msg');
  if (!beat || !msg || !msg.classList.contains('beat')) { return; }
  msg.replaceWith(beatMsg(c));
  const step = root.querySelector('[data-beat-step]');
  if (step && c.seq) step.textContent = `${c.seq.index + 1} / ${c.seq.beats.length}`;
  for (const who of ['me', 'opp'] as const) {
    const side = who === 'me' ? c.view.me : c.view.opp;
    root.querySelector(`.hud.${who} .hp`)?.replaceWith(hpEl(c, side, who));
    const d = root.querySelector(`[data-discard="${who}"]`);
    if (d) d.textContent = String(c.displayCounts(who).discard);
    root.querySelector(`[data-discard-list="${who}"]`)?.setAttribute('title', discardTitle(c, who));
    const hudEl = root.querySelector(`.hud.${who}`);
    hudEl?.classList.toggle('beat-hit', beat.focus.includes(`${who}-hp`));
    hudEl?.classList.toggle('beat-insight', beat.focus.includes(`${who}-insight`));
  }
  // Plateau re-rendu seulement quand son état mis en scène change (Primaires → scène → défausse,
  // Secondaires engagées → destinations) ; jamais sous un pointeur enfoncé (différé par main.ts).
  const key = boardKey(c);
  if (root.dataset.boardKey !== key) {
    root.querySelector('.board')?.replaceWith(board(c));
    root.dataset.boardKey = key;
  }
  root.querySelectorAll<HTMLElement>('[data-focus-key]').forEach((z) => {
    const k = z.dataset.focusKey!;
    const group = k.replace(/-slot-\d$/, '-slots');
    z.classList.toggle('beat-focus', beat.focus.includes(k) || (group !== k && beat.focus.includes(group)));
  });
  const j = root.querySelector('.journal');
  if (j) {
    const next = journal(c);
    j.replaceWith(next);
    next.scrollTop = next.scrollHeight;
  }
}

// ---------------------------------------------------------------------------
// Main (bas-centre)

function hand(c: Controller): HTMLElement {
  const v = c.view;
  const dr = c.ui.draft;
  // Engagement verrouillé en attente du rival (avenant 08 : la Signature annoncée est déjà sur le plateau) : les cartes engagées
  // ne reviennent pas dans la main.
  const cards = (v.me.hand ?? []).filter((x) => !((v.phase === 'COMMIT' || v.phase === 'REVISION') && (v.awaitingMe || v.me.locked || v.revision?.player === 'opp') && (x.cardId === dr.primaryId || x.cardId === dr.secondaryId)));
  const wrap = h('section', { class: 'hand', 'aria-label': tr('Votre main'), 'data-drop': 'hand', style: `--n:${Math.max(4, cards.length)}` });
  if (!cards.length) wrap.append(h('span', { class: 'hand-empty' }, (v.me.hand ?? []).length ? tr('Cartes posées (non verrouillées)') : tr('Main vide')));
  cards.forEach((x, i) => {
    const el = cardEl(x.defId, {
      artSeed: c.artSeed,
      classes: ['hand-card', c.ui.selected === x.cardId && 'selected', c.ui.trim.includes(x.cardId) && 'trim-mark'],
      attrs: { 'data-drag-card': x.cardId, 'data-key': `hand-${x.cardId}`, 'aria-pressed': String(c.ui.selected === x.cardId), 'aria-keyshortcuts': String(i + 1), ...inspectHooks(c, x.defId, true) },
    });
    if (c.ui.startTech?.id === 'Recentrage' && c.ui.startTech.cardId === x.cardId) el.append(h('span', { class: 'state-banner' }, nomTechnique('Recentrage').toUpperCase()));
    wrap.append(el);
  });
  if (c.editingCommit() && c.ui.selected && cards.some((x) => x.cardId === c.ui.selected)) wrap.append(placeBar(c, c.ui.selected));
  // M18 (R3, G3) : au tour assisté, la consigne du moment ou la question de la Technique, au-dessus de la main
  if (c.assiste) { const q = consigneMain(c); if (q) wrap.append(q); }
  return wrap;
}

/**
 * M07 — actions de la carte choisie, posées SUR elle (comme « Invoquer / Poser » de Duel Links). Une colonne sur le haut
 * de la carte, qui laisse voir son Rang et sa Puissance et ne recouvre jamais les cases du plateau ; un pictogramme et
 * un mot par bouton, le détail dans l’infobulle et le nom accessible. T3 (décision du responsable du 2026-11-13, aux deux
 * tours) : deux groupes titrés, « Primaire » (ASSAUT, GARDE), puis, séparé, « Secondaire » (Poser cachée) ; même ordre de
 * focus qu'avant (clavier, manette), mêmes clés.
 */
function placeBar(c: Controller, cardId: string): HTMLElement {
  const sig = cardDef(c.defIdOf(cardId)).signature;
  const b = (key: string, cl: string, icon: string, label: string, title: string, onclick: () => void, disabled = false) =>
    h('button', { class: cls('place', cl), type: 'button', 'data-key': key, title, 'aria-label': title, disabled, onclick: (e: Event) => { e.stopPropagation(); onclick(); } },
      h('span', { class: 'place-icon', 'aria-hidden': 'true', html: icon }), h('span', { class: 'place-label', 'aria-hidden': 'true' }, label));
  const groupe = (cle: string, titre: string, ...boutons: HTMLElement[]) =>
    h('div', { class: cls('place-groupe', cle), role: 'group', 'aria-label': titre, 'data-key': `place-groupe-${cle}` }, h('span', { class: 'place-titre', 'aria-hidden': 'true' }, titre), ...boutons);
  return h('div', { class: 'place-bar', role: 'group', 'aria-label': tr('Poser la carte choisie') },
    groupe('primaire', tr('Primaire'),
      b('place-assault', 'assault', STANCE_ICON.assault, tr('ASSAUT'), tr('Primaire en ASSAUT : inflige sa Puissance si vous dominez au Rang'), () => c.placeSelected('assault')),
      b('place-guard', 'guard', STANCE_ICON.guard, tr('GARDE'), tr('Primaire en GARDE : gagne les égalités ; dominée, absorbe la moitié de sa Puissance'), () => c.placeSelected('guard'))),
    groupe('secondaire', tr('Secondaire'),
      b('place-secondary', 'hidden', STEP_ICON.secondary, tr('POSER CACHÉE'), sig ? tr('Une Signature ne peut être que Primaire') : tr('Secondaire, posée face cachée (en chargement ce tour)'), () => c.placeSelected('secondary'), sig)),
  );
}

// ---------------------------------------------------------------------------
// Inspection flottante et tiroir du journal

function inspector(c: Controller): HTMLElement {
  const id = c.ui.inspect;
  if (!id) return h('section', { class: 'inspector', 'aria-hidden': 'true' });
  const def = cardDef(id);
  const fr = RARITY_FRAME[def.rarity];
  // M18 : au tour assisté, le menu tactique de la Secondaire de gauche s'ouvre de lui-même à gauche : la fiche passe à droite
  const droite = c.assiste && c.ui.menuSlot === 0;
  return h('section', { class: cls('inspector', 'show', droite && 'droite'), style: `--fb:${fr.b}`, 'aria-label': tr('Inspection : {cardTitle}', { cardTitle: cardTitle(def) }) },
    cardEl(id, { artSeed: c.artSeed, tag: 'div' }),
    h('div', { class: 'insp-text' },
      h('h3', null, cardTitle(def)),
      h('div', { class: 'meta' }, def.family ? `${def.family} ${emblemText(def.family)} · ${fr.label} · ${FAMILY_THEME[def.family]}` : tr('Neutre · sans famille, sans effet, jamais d’affinité (carte grise de la populace)')),
      h('div', { class: 'stats-line' }, ...phraseNoeuds(tr('Rang {rang} · Puissance {puissance}', { rang: '{rang}', puissance: '{puissance}' }), { rang: h('b', null, def.signature ? tr('∞ (priorité absolue)') : `${rankLabel(def)} (${def.rank})`), puissance: h('b', null, String(def.power)) })),
      // M12 (contrat 1) : quand l'effet joue (icône), son résumé, puis le texte canonique et les mots-clés expliqués
      def.effect && cardArtVersion() === 'v2' ? h('div', { class: 'insp-trig' }, h('span', { class: 'trig-ico', html: triggerIcon(triggerOf(def)!, 16) }), TRIGGER_LABEL[EFFECTS[def.effect].trigger]) : null,
      def.effect && cardArtVersion() === 'v2' ? h('div', { class: 'insp-sum' }, EFFECT_SUMMARY[def.effect]) : null,
      def.effect ? h('div', { class: 'eff' }, h('em', null, EFFECTS[def.effect].name), ` — ${EFFECTS[def.effect].role}. ${EFFECTS[def.effect].text}`) : h('div', { class: 'eff' }, tr('Basic : aucun effet individuel. Primaire Assaut/Garde ; Secondaire Rang, Dégâts, Interférer, Conserver.')),
      def.effect && cardArtVersion() === 'v2' ? h('dl', { class: 'insp-kw' }, ...keywordsIn(EFFECTS[def.effect].text).flatMap((k) => [h('dt', null, k.mot), h('dd', null, k.texte)])) : null,
      def.signature ? h('div', { class: 'eff' }, tr('Signature : uniquement Primaire. ∞ domine tout score ordinaire ; Puissance finie, réduite par une Garde dominée.')) : null,
    ),
  );
}

function emblemText(f: string): string {
  return { Cendre: '◆', Voile: '◈', Ronce: '✿', Astre: '✦' }[f] ?? '';
}

function drawer(c: Controller, hooks: BoardHooks): HTMLElement {
  return h('aside', { class: cls('drawer', c.ui.journalOpen && 'open'), 'aria-label': tr('Journal du duel'), 'aria-hidden': c.ui.journalOpen ? null : 'true', inert: c.ui.journalOpen ? null : 'true' },
    h('div', { class: 'drawer-head' }, h('b', null, tr('Journal')), h('span', { class: 'sub' }, tr('public + vos informations privées')),
      h('button', { class: 'tool sq', type: 'button', 'data-key': 'drawer-close', 'aria-label': tr('Fermer le journal'), onclick: () => hooks.onToggleTool('journal') }, '✕')),
    journal(c));
}

function journal(c: Controller): HTMLElement {
  // Regroupement par tour : tour courant ouvert, tours précédents repliés (résumé = verdict du Clash).
  const byTurn = new Map<number, typeof c.journal>();
  for (const l of c.journal) {
    if (!byTurn.has(l.turn)) byTurn.set(l.turn, []);
    byTurn.get(l.turn)!.push(l);
  }
  const turns = [...byTurn.keys()].sort((a, b) => a - b);
  const last = turns[turns.length - 1];
  return h('section', { class: 'journal', 'aria-label': tr('Journal du duel'), 'aria-live': 'off', tabindex: '0' },
    turns.map((t) => {
      // la ligne « — TOUR n — » se reconnaît à sa traduction exacte (le journal la bâtit avec `tr`), jamais à un motif français
      const lines = byTurn.get(t)!.filter((l) => !(l.tone === 'system' && l.text === tr('— TOUR {turn} —', { turn: l.turn })));
      const clash = lines.find((l) => l.tone === 'clash' && l.resume !== undefined);
      const summary = clash ? clash.resume!.slice(0, 90) : tr('{length} évènement(s)', { length: lines.length });
      return h('details', { class: 'turn', open: t === last ? true : null },
        h('summary', null, h('b', null, tr('Tour {t}', { t })), h('span', { class: 'turn-sum' }, ` — ${summary}`)),
        lines.map((l) => h('div', { class: cls('line', l.tone) }, l.text)));
    }));
}

function tipBox(c: Controller, hooks: BoardHooks): HTMLElement | null {
  const t = c.sequencing ? null : hooks.tip?.();
  if (!t) return null;
  return h('aside', { class: 'tip', role: 'note', 'aria-label': tr('Conseil : {title}', { title: t.title }), 'data-tip': t.id },
    h('b', { class: 'tip-title' }, t.title),
    h('span', { class: 'tip-text' }, t.text),
    h('div', { class: 'tip-actions' },
      // M17 (B3) : la leçon qui explique ce qui vient de se passer, proposée au prochain moment calme
      // fiche de clôture (D4) : un élément nouveau propose sa leçon, une fois, refusable
      t.lecon ? h('button', { class: 'tool tip-lecon', type: 'button', 'data-key': 'tip-lecon', onclick: () => { hooks.onToggleTool(`lecon:${t.lecon}`); hooks.onToggleTool(`tip:${t.id}`); } }, t.nouveau ? tr('Voir la leçon') : tr('Revoir en leçon')) : null,
      h('button', { class: 'tool tip-ok', type: 'button', 'data-key': 'tip-ok', onclick: () => hooks.onToggleTool(`tip:${t.id}`) }, t.nouveau ? tr('Non merci') : tr('Compris'))));
}

function endOverlay(c: Controller): HTMLElement {
  const win = c.view.winner === 'me';
  return h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Fin du duel') },
    h('div', { class: 'dialog', style: 'max-width:30rem;text-align:center' },
      h('h1', { class: 'end-title' }, win ? tr('Victoire') : tr('Défaite')),
      h('p', null, [win ? tr('Le rival tombe à 0 PV.') : tr('Vous tombez à 0 PV.'), c.view.overtime ? tr('Duel terminé au tour {turn} après {overtime} prolongation(s).', { turn: c.view.turn, overtime: c.view.overtime }) : tr('Duel terminé au tour {turn}.', { turn: c.view.turn })].join(' ')),
      c.view.lastClash ? h('p', null, verdictText(c.view.lastClash, 'p1')) : null,
      h('div', { class: 'btn-row', style: 'justify-content:center' },
        h('button', { class: 'btn', type: 'button', 'data-key': 'end-new', 'data-primary-action': 'true', onclick: () => { const u = new URL(window.location.href); u.searchParams.set('seed', String((c.view.seed + 1) >>> 0)); u.searchParams.delete('scenario'); window.location.href = u.toString(); } }, tr('Nouveau duel (seed suivante)')),
        h('button', { class: 'btn ghost', type: 'button', 'data-key': 'end-close', onclick: () => document.querySelector('.overlay')?.remove() }, tr('Voir le plateau')),
      ),
    ));
}

// ---------------------------------------------------------------------------
// M18 — le tour assisté (`docs/m18/01_TOUR_FLUIDE.md`) : une seule consigne, à l'endroit de l'action ; les choix
// facultatifs posés sur la carte ou la Technique ; le geste qui conclut au-dessus de la case Primaire. Les réponses
// passent par les mêmes méthodes du contrôleur (et la même garde des leçons) que le tour classique.

/** La question de chaque Technique, en une phrase (le texte complet reste dans l'infobulle). */
const QUESTION_TECH: Record<TechniqueId, string> = {
  Sondage: tr('Regarder une carte au hasard de la main du rival ?'),
  Recentrage: tr('Glisser une carte sous ta pioche et en piocher une ?'),
  Lecture: tr('Voir le mode du rival (Assaut ou Garde), puis changer le tien ?'),
  Dissipation: tr('Lever le camouflage du rival jusqu’à la fin du tour ?'),
  Rupture: tr('Viser une Secondaire du rival : si ta Garde gagne, elle retourne dans sa main ?'),
  Ancrage: tr('Protéger une Secondaire engagée : annulée, elle resterait active ?'),
};

/** Un bouton du tour assisté ; ne propage jamais le clic à la case qui le porte (une case cliquée reprend sa carte). */
/** `pair` (fiche de clôture, D2) : l'une des deux réponses d'une question facultative, au même poids que l'autre (ni plus grande,
 *  ni pulsante) ; la lumière va sur la carte ou la Technique interrogée, le focus sur la réponse `primary`. */
/** `focus` (T2) : la réponse qui prend le focus sans être l'action principale (N, Y de la manette) : « Utiliser » d'une Technique
 *  ne se donne jamais par la touche de l'action principale, seulement par le bouton nommé. */
function askBtn(label: string | Array<HTMLElement | string>, key: string, onclick: () => void, opts: { ghost?: boolean; primary?: boolean; next?: boolean; disabled?: boolean; title?: string; pair?: boolean; focus?: boolean } = {}): HTMLElement {
  return h('button', {
    class: cls('btn', opts.ghost && 'ghost', opts.pair && 'paire', opts.next && !opts.disabled && 'next'), type: 'button', 'data-key': key, title: opts.title ?? null,
    'data-primary-action': opts.primary ? 'true' : null, 'data-focus': opts.focus ? 'true' : null, disabled: opts.disabled ? true : null,
    onclick: (e: Event) => { e.stopPropagation(); onclick(); },
    onpointerdown: (e: Event) => e.stopPropagation(),
  }, label);
}

/** R2 : « Tour 2 : vous −0, Kaï −12 », jusqu'au Clash suivant (le journal garde le détail). */
function bilanLine(c: Controller): HTMLElement {
  const b = c.bilan!;
  return h('div', { class: 'bilan-line', role: 'status', 'data-key': 'bilan', title: tr('Résultat du dernier Clash (le détail est dans le journal)') },
    ...phraseNoeuds(tr('{tour} : vous {moi}, {rival} {lui}', { tour: '{tour}', moi: '{moi}', rival: c.rival.name, lui: '{lui}' }), {
      tour: h('span', { class: 'bl-tour' }, tr('Tour {turn}', { turn: b.turn })),
      moi: h('b', { class: cls(b.me > 0 && 'perte') }, `−${b.me}`),
      lui: h('b', { class: cls(b.opp > 0 && 'perte') }, `−${b.opp}`),
    }),
    b.prolongation ? h('span', { class: 'bl-prol' }, ` · ${tr('prolongation : 1 PV chacun')}`) : null);
}

/** G3 : le panneau réduit à l'étape, l'Insight et les Techniques. */
function commandAssiste(c: Controller, head: (who: string) => HTMLElement): HTMLElement {
  const v = c.view;
  const mine = v.awaitingMe || (v.phase === 'REPEL' && !!v.repel?.mine);
  return h('section', { class: 'command assiste', 'aria-label': tr('Étape du tour') },
    head(mine ? tr('◆ À toi') : v.phase === 'RESOLVED' || v.phase === 'ENDED' ? '' : c.aiThinking ? tr('Le rival réfléchit…') : tr('Le rival joue')),
    h('div', { class: 'cmd-insight', title: tr('Insight (0 à 2) : il paie tes Techniques'), 'aria-label': tr('Insight {insight} sur 2', { insight: v.me.insight }) },
      h('span', { class: 'lbl' }, tr('Insight')), h('span', { class: cls('pip', v.me.insight >= 1 && 'on') }), h('span', { class: cls('pip', v.me.insight >= 2 && 'on') })),
    techChips(c));
}

/** La consigne du moment, en une ligne au-dessus de la main (le geste attendu) ; les décisions ont leur panneau. */
function consigneMain(c: Controller): HTMLElement | null {
  const v = c.view;
  // un Repoussement se choisit pendant que le Clash se présente encore
  if (c.sequencing && !(v.phase === 'REPEL' && v.repel?.mine)) return null;
  if (panneauDecisionPresent(c)) return null;
  const ligne = consigneTexte(c);
  if (!ligne) return null;
  // le Repoussement se joue sur la rangée du rival : pas de panneau par-dessus, « Renoncer » dans la consigne
  if (v.phase === 'REPEL' && v.repel?.mine) {
    return h('div', { class: 'ask ask-ligne avec-btn', role: 'group', 'aria-label': tr('Repoussement'), 'data-key': 'consigne' }, h('span', null, ligne), askBtn(tr('Renoncer'), 'act-repel-skip', () => c.skipRepel(), { ghost: true }));
  }
  // T2 : après « Utiliser » Recentrage, la carte se choisit dans la main ; « Annuler » ramène la question (rien n'est dépensé)
  if (v.phase === 'START' && c.ui.recentrageArmed) {
    return h('div', { class: 'ask ask-ligne avec-btn', role: 'group', 'aria-label': tr('Recentrage'), 'data-key': 'consigne' }, h('span', null, ligne), askBtn(tr('Annuler'), 'act-recentrage-annuler', () => c.annulerTech('Recentrage'), { ghost: true }));
  }
  return h('div', { class: 'ask ask-ligne', role: 'status', 'aria-live': 'polite', 'data-key': 'consigne' }, ligne);
}

function consigneTexte(c: Controller): string {
  const v = c.view;
  const ui = c.ui;
  if (v.phase === 'REPEL' && v.repel?.mine) return tr('Clique une Secondaire adverse surlignée pour la renvoyer.');
  if (!v.awaitingMe) return v.phase === 'RESOLVED' || v.phase === 'ENDED' ? '' : c.aiThinking ? tr('Le rival réfléchit…') : '';
  switch (v.phase) {
    case 'START': {
      const reste = Math.max(0, v.me.handCount - 4) - ui.trim.length;
      // (« clique-las » au pluriel : la graphie d'origine, conservée telle quelle)
      if (reste > 0) return reste > 1 ? tr('Défausse {reste} cartes : clique-las dans ta main.', { reste }) : tr('Défausse {reste} carte : clique-la dans ta main.', { reste });
      if (ui.recentrageArmed) return tr('Recentrage : clique la carte à glisser sous ta pioche.');
      return '';
    }
    case 'COMMIT':
    case 'REVISION': {
      const dr = ui.draft;
      if (!c.editingCommit()) return '';
      if (ui.selected && ui.choixCase) return tr('Deux cases pleines : clique la Secondaire à remplacer (elle part à la défausse).');
      // T3 : les deux groupes de la barre de pose ; T1 : rien n'engage avant « Engager »
      if (ui.selected) return dr.primaryId && dr.stance ? tr('Secondaire : « Poser cachée ». Ou Primaire : ASSAUT ou GARDE (elle remplace la tienne).') : tr('Primaire : ASSAUT ou GARDE. Secondaire : « Poser cachée ».');
      if (!dr.primaryId) return dr.secondaryId ? tr('Choisis ta Primaire : clique une carte de ta main.') : tr('Choisis ta Primaire : clique une carte de ta main, ou glisse-la sur PRIMAIRE.');
      if (!dr.stance) return tr('Choisis ASSAUT ou GARDE pour ta Primaire.');
      return '';
    }
    case 'TACTICS':
      if (ui.targetingFor !== null) return tr('Interférer : clique une Secondaire adverse surlignée (Échap : conserver).');
      if (ui.techTargeting === 'Rupture') return tr('Rupture : clique une Secondaire adverse active.');
      if (ui.techTargeting === 'Ancrage') return tr('Ancrage : clique ta Secondaire engagée à protéger.');
      return '';
    default: return '';
  }
}

/** Le panneau de décision est-il à l'écran (une Technique, l'engagement, la révision, le mode, le Repoussement) ? */
export function panneauDecisionPresent(c: Controller): boolean {
  const v = c.view;
  if (!c.assiste) return false;
  // le Repoussement se joue en cliquant une carte du rival : jamais de panneau dessus (consigne et « Renoncer » au-dessus de la main)
  if (!v.awaitingMe || c.sequencing || v.phase === 'REPEL') return false;
  // une carte choisie dans la main : la barre de pose posée sur elle est la question du moment
  if (c.ui.selected && c.editingCommit()) return false;
  // un temps fort au centre (la Signature annoncée, une Technique) : le panneau attend qu'il soit passé, jamais dessous
  if (c.centreOccupe()) { c.panneauRetenu = true; return false; }
  // T1 : aussi « Défausser » (début du tour) et « Valider » (choix tactiques), les étapes à plusieurs choix
  return v.phase === 'REVISION' || v.phase === 'LECTURE_CHANGE' || c.reservesEnAttente().length > 0 || !!c.questionTech() || (v.phase === 'COMMIT' && c.engagementPret())
    || c.defausseEnCours() || c.tactiquesPretes();
}

/**
 * Focus d'office, une fois par décision (clavier, manette : Entrée ou A répondent tout de suite). T1 : remis à zéro quand le
 * panneau s'efface (une carte choisie, un menu rouvert), pour que le focus revienne sur le bouton quand il reparaît.
 */
let decisionFocalisee = '';

/**
 * Retour du responsable (2026-11-11) : « le bouton Engager n'est pas assez mis en avant… cela force le joueur à chercher
 * où valider son action ». Toutes les décisions du tour se posent au même endroit, au centre de la table, au-dessus des
 * rangées (jamais sur une carte) : un panneau éclairé, la question en clair, ce qu'elle engage, et la réponse attendue
 * en grand. Le bandeau d'étape s'efface devant lui (`DuelSession.assister`).
 */
function panneauDecision(c: Controller): HTMLElement | null {
  if (!panneauDecisionPresent(c)) { decisionFocalisee = ''; return null; }
  const v = c.view;
  const surtitre = (etape: string) => h('span', { class: 'decision-sur' }, tr('Tour {turn} · {etape}', { turn: v.turn, etape }));
  const titre = (t: string | Array<HTMLElement | string>) => h('b', { class: 'decision-titre' }, t);
  const aide = (t: string) => h('p', { class: 'decision-aide' }, t);
  const boutons = (...b: Array<HTMLElement | null>) => h('div', { class: 'decision-btns' }, ...b);
  /** `etat` : ce qui, en changeant, ramène le focus sur la réponse (le brouillon de l'engagement, les choix tactiques). */
  const panneau = (cle: string, label: string, kids: Array<HTMLElement | null>, etat = '') => {
    const el = h('section', { class: cls('decision', cle.startsWith('ask-tech') && 'ask-tech'), role: 'group', 'aria-label': label, 'data-key': cle }, ...kids);
    const id = `${v.seed}:${v.turn}:${v.phase}:${cle}:${etat}`;
    if (id !== decisionFocalisee) {
      decisionFocalisee = id;
      // par ordre de priorité (pas dans l'ordre du document : les pastilles de mode d'une révision précèdent ses boutons)
      queueMicrotask(() => {
        const p = document.querySelector<HTMLElement>(`[data-key="${cle}"]`);
        (p?.querySelector<HTMLElement>('[data-primary-action]:not(:disabled)') ?? p?.querySelector<HTMLElement>('[data-focus]:not(:disabled)') ?? p?.querySelector<HTMLElement>('.btn.next') ?? p?.querySelector<HTMLElement>('.chip'))?.focus({ preventScroll: true });
      });
    }
    return el;
  };
  if (v.phase === 'REVISION') {
    // fiche de clôture (audit) : nommer la Signature annoncée, dire comment modifier ; dès que le brouillon change,
    // « Engager la révision » devient l'action principale
    const sig = v.reveal.signatures.opp;
    const modif = c.revisionModifiee();
    const pret = c.engagementPret();
    const dr = c.ui.draft;
    const garder = askBtn(modif ? tr('Garder l’ancien') : tr('Garder'), 'act-revision-keep', () => c.keepRevision(), modif ? { ghost: true } : { primary: true, next: true });
    const reviser = askBtn(tr('Engager la révision'), 'act-revision', () => c.lockCommit(), modif && pret ? { primary: true, next: true } : { ghost: true, disabled: !modif || !pret });
    // une clé neuve quand la révision est prête : le focus passe d'office sur « Engager la révision »
    return panneau(modif && pret ? 'ask-revision-prete' : 'ask-revision', tr('Révision de l’engagement'), [surtitre(tr('Révision · une seule fois')),
      titre(phraseNoeuds(tr('Le rival a annoncé {carte}', { carte: '{carte}' }), { carte: h('span', { class: 'decision-carte' }, sig ? cardTitle(cardDef(sig)) : tr('sa Signature')) })),
      aide(modif
        ? (pret ? tr('Ton nouvel engagement est prêt : engage la révision (définitif), ou garde l’ancien.') : tr('Choisis ta Primaire dans ta main, puis son mode.'))
        : tr('Garde ton engagement, ou change-le une seule fois : une autre carte de ta main en Primaire, ou l’autre mode ci-dessous.')),
      dr.primaryId ? stanceChips(c, dr.stance) : null,
      boutons(...(modif ? [reviser, garder] : [garder, reviser]))]);
  }
  if (v.phase === 'LECTURE_CHANGE') {
    const st = c.ui.lectureStance ?? v.me.primary?.stance ?? null;
    const seen = v.lectureSeen === 'assault';
    return panneau('decision-lecture', tr('Ton mode après la Lecture'), [surtitre(tr('Lecture')),
      titre(phraseNoeuds(tr('Le rival a engagé en {mode}', { mode: '{mode}' }), { mode: h('span', { class: cls('decision-mode', seen ? 'assault' : 'guard') }, seen ? tr('ASSAUT') : tr('GARDE')) })),
      aide(tr('Choisis ton mode : ton choix l’engage.')), stanceChips(c, st)]);
  }
  // T1 : la défausse du début du tour (plusieurs cartes à choisir) se conclut par « Défausser », au centre
  if (c.defausseEnCours()) {
    const n = v.me.handCount - 4;
    const choisies = c.ui.trim.map((id) => cardTitle(cardDef(c.defIdOf(id))));
    const pret = choisies.length === n;
    return panneau('decision-defausse', tr('Défausse du début du tour'), [surtitre(tr('Début du tour')),
      // (« Clique-las » au pluriel : la graphie d'origine, conservée telle quelle)
      titre([tn(n, 'Défausse {n} carte', 'Défausse {n} cartes'), h('span', { class: 'decision-carte ligne', 'data-key': 'defausse-choisies' }, choisies.length ? choisies.join(' · ') : n > 1 ? tr('Clique-las dans ta main') : tr('Clique-la dans ta main'))]),
      aide(pret ? tr('Modifiable jusqu’à « Défausser » : clique une carte choisie pour la garder.') : tr('Main de {count} cartes : on joue avec quatre.', { count: v.me.handCount })),
      boutons(askBtn(tr('Défausser'), 'act-start', () => c.validerDefausse(), { primary: true, next: true, disabled: !pret }))], pret ? c.ui.trim.join(',') : '');
  }
  const reserve = c.reservesEnAttente()[0];
  if (reserve !== undefined) {
    const card = v.me.slots[reserve]?.card;
    const def = card ? cardDef(card.defId) : null;
    const effet = def?.effect && EFFECTS[def.effect].trigger === 'secondary-reveal' ? def.effect : null;
    const reste = c.reservesEnAttente().length;
    return panneau(`decision-reserve-${reserve}`, tr('Secondaire {n} prête : la révéler ?', { n: reserve + 1 }), [surtitre(reste > 1 ? tr('Préparation · {reste} réserves', { reste }) : tr('Préparation')),
      titre([tr('Révéler ta Secondaire {n} ?', { n: reserve + 1 }), def ? h('span', { class: 'decision-carte ligne' }, cardTitle(def)) : '']),
      aide(effet ? tr('RÉVÉLER : {name}, {resume}', { name: EFFECTS[effet].name, resume: EFFECT_SUMMARY[effet] }) : tr('Révélée, elle devient ACTIVE et soutient ta Primaire ce tour ; cachée, elle reste un mystère pour le rival.')),
      boutons(askBtn(tr('Révéler'), `reveal-oui-${reserve}`, () => c.repondreReserve(reserve, true), { primary: true, pair: true }),
        askBtn(tr('Garder cachée'), `reveal-non-${reserve}`, () => c.repondreReserve(reserve, false), { pair: true }))]);
  }
  const t = c.questionTech();
  if (t) {
    const def = TECHNIQUES[t];
    // T2 (retours du 2026-11-13) : toute Technique pose la même question ; la carte (Recentrage) ou la cible ne se choisit
    // qu'après « Utiliser ». « Utiliser » prend le focus mais n'est pas l'action principale (N, Y) : jamais d'Insight dépensé
    // sans une réponse nommée.
    return panneau(`ask-tech-${t}`, `${nomTechnique(t)} : ${QUESTION_TECH[t]}`, [surtitre(tr('Technique · {cost} Insight', { cost: def.cost })),
      titre([cardArtVersion() === 'v2' ? h('span', { class: 'seal', html: techniqueSeal(t, 20) }) : '', nomTechnique(t)]),
      h('p', { class: 'decision-aide', title: def.text }, QUESTION_TECH[t]),
      boutons(
        askBtn(tr('Utiliser'), `tech-oui-${t}`, () => c.repondreTech(t, true), { focus: true, pair: true, title: t === 'Recentrage' ? tr('{text} Puis choisis la carte dans ta main.', { text: def.text }) : def.text }),
        askBtn(tr('Non'), `tech-non-${t}`, () => c.repondreTech(t, false), { pair: true }))]);
  }
  // T1 : les choix tactiques (une Secondaire active ou plus) se concluent par « Valider », au centre ; modifiables jusque-là
  if (c.tactiquesPretes()) {
    const plans = c.ui.plans;
    const tq = c.ui.tacticsTech;
    const lignes = ([0, 1] as const).filter((i) => v.me.slots[i]?.state === 'active').map((i) => {
      const p = plans[i];
      const mode = p?.mode ?? 'keep';
      const commun = { n: i + 1, mode: MODE_NOM[mode] };
      const texte = mode === 'rank' || mode === 'damage' ? tr('Secondaire {n} : {mode} {support}', { ...commun, support: c.supportLabel(i, mode) })
        : mode === 'interfere' ? tr('Secondaire {n} : {mode} → sa case {cible}', { ...commun, cible: (p!.target ?? 0) + 1 })
          : tr('Secondaire {n} : {mode}', commun);
      return h('span', { class: 'decision-carte ligne', 'data-key': `valider-s${i}` }, texte);
    });
    const tech = tq ? h('span', { class: 'decision-carte ligne' }, tq.id === 'Ancrage' ? tr('Ancrage : ta Secondaire {n}', { n: tq.slot + 1 }) : tr('Rupture : sa Secondaire {n}', { n: tq.targetSlot + 1 })) : null;
    const ap = c.preview();
    return panneau('decision-valider', tr('Valider les choix tactiques'), [surtitre(tr('Choix tactiques')),
      titre([tr('Tes choix'), ...lignes, ...(tech ? [tech] : [])]),
      ap ? aide(tr('Si le rival conserve : {resume}.', { resume: resumeApercu(ap) })) : null,
      aide(tr('Choix secrets, modifiables jusqu’à « Valider » : clique une Secondaire pour changer le sien.')),
      boutons(askBtn(tr('Valider'), 'act-tactics', () => c.validerTactiques(), { primary: true, next: true, title: tr('Valider les choix tactiques (définitif)') }))],
      JSON.stringify([plans, tq]));
  }
  // T1 : l'engagement prêt (la Primaire et sa posture posées, la Secondaire facultative) attend « Engager » ; le brouillon
  // reste modifiable jusque-là, quel que soit l'ordre des gestes
  const dr = c.ui.draft;
  const prim = dr.primaryId ? cardDef(c.defIdOf(dr.primaryId)) : null;
  const sec = dr.secondaryId ? cardDef(c.defIdOf(dr.secondaryId)) : null;
  const assaut = dr.stance === 'assault';
  const remplace = !!sec && dr.slot !== null && !!v.me.slots[dr.slot];
  return panneau('decision-engager', tr('Engager le tour'), [surtitre(tr('Engagement')),
    titre([...phraseNoeuds(tr('Ta Primaire : {carte} en {mode}', { carte: '{carte}', mode: '{mode}' }), { carte: h('span', { class: 'decision-carte' }, prim ? cardTitle(prim) : ''), mode: h('span', { class: cls('decision-mode', assaut ? 'assault' : 'guard') }, assaut ? tr('ASSAUT') : tr('GARDE')) }),
      sec ? h('span', { class: 'decision-carte ligne', 'data-key': 'engager-secondaire' }, remplace ? tr('Secondaire {n} : {carte}, remplace ta réserve', { n: (dr.slot ?? 0) + 1, carte: cardTitle(sec) }) : tr('Secondaire {n} : {carte}, cachée', { n: (dr.slot ?? 0) + 1, carte: cardTitle(sec) })) : '']),
    boutons(askBtn(tr('Engager'), 'act-commit', () => c.lockCommit(), { primary: true, next: true, title: tr('Engager le tour (définitif)') })),
    aide([...(!sec && c.peutAjouterSecondaire() ? [tr('Secondaire facultative : une carte de ta main, puis « Poser cachée ».')] : []), tr('Modifiable jusqu’à « Engager » : clique une carte posée pour la reprendre, ou change son mode.')].join(' '))],
    [dr.primaryId, dr.stance, dr.secondaryId, dr.slot].join('|'));
}

/** T1 : le nom d'un choix tactique dans le panneau « Valider ». */
const MODE_NOM: Record<TacticPlan['mode'], string> = { keep: tr('Conserver'), rank: tr('Rang'), damage: tr('Dégâts'), interfere: tr('Interférer') };

/**
 * G2 : le titre du menu tactique ouvert d'office : quelle Secondaire (« 1 sur 2 »), que le choix est secret, ce qui suit
 * (l'autre Secondaire, ou « Valider » au centre : T1), et l'hypothèse des aperçus (le rival conserve).
 */
function menuTitreAssiste(c: Controller, slot: SlotIndex): HTMLElement {
  const actives = ([0, 1] as const).filter((i) => c.view.me.slots[i]?.state === 'active');
  const rang = actives.indexOf(slot) + 1;
  const dernier = c.menusEnAttente().filter((i) => i !== slot).length === 0;
  return h('span', { class: 'menu-titre-a' },
    h('b', null, actives.length > 1 ? tr('Secondaire {n} · {rang} sur {length}', { n: slot + 1, rang, length: actives.length }) : tr('Secondaire {n}', { n: slot + 1 })),
    h('span', null, dernier ? tr('Choix secret ; puis « Valider ».') : tr('Choix secret ; puis l’autre Secondaire.')),
    h('small', null, tr('Effet de chaque choix sur le Clash :')));
}

export type { TechniqueId };
