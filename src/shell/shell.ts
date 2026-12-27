/**
 * Enveloppe de jeu (M04) : accueil, deck, rencontres, préparation, duel, résultat, options, aide.
 *
 * - Le flux d’écrans est la machine PURE `product/flow` ; ce module ne fait qu’afficher l’écran
 *   courant et exécuter les effets (sauvegarde, arène, session de duel).
 * - Le duel est la session M03.2 inchangée (`DuelSession`, mode produit) ; l’arène unique est figée
 *   hors duel et montre le rival de la rencontre derrière les écrans.
 * - Chaque changement de profil, de deck, d’options ou de résultat est écrit tout de suite
 *   (écriture vérifiée, copie de secours) ; un échec d’écriture est signalé, jamais caché.
 */
import '../interface.css';
import './shell.css';
import type { AppParams } from '../app/params';
import { DuelSession } from '../app/duelSession';
import { predecode, warmCardArt } from '../art/artWarmup';
import { playerFigure, portraitUrl } from '../art/portrait';
import type { Controller } from '../app/controller';
import { cardTitle, cardDef } from '../game/catalog/cards';
import { viewFor } from '../game/visibility/view';
import type { ArenaHandle, Staging } from '../scene/arena';
import { holdPreparation, prepareRivals } from '../scene/rival';
import { upcomingRivals } from '../product/upcoming';
import { personalityById, type RivalPersonality } from '../presentation/personalities';
import { DEFAULT_VENUE, type VenueId } from '../presentation/venues';
import { FULL_COLLECTION, STARTER_COLLECTION } from '../product/collection';
import { validateDeck, type Collection, type DeckChoice } from '../product/deck';
import { ENCOUNTERS, encounterById, encounterConfig, personalityOf, type Encounter } from '../product/encounters';
import { INITIAL_FLOW, transition, type DuelOverlay, type FlowContext, type FlowEvent, type FlowState } from '../product/flow';
import { applyOutcome, playableEncounters, type OutcomeEffect } from '../product/progression';
import { DEFAULT_OPTIONS, HISTORY_MAX, SaveStore, duelSeed, newSave, type ActiveDuel, type DuelSummary, type LoadResult, type SaveData } from '../product/save';
import { CATALOG_VERSION, replay } from '../game/replay/replay';
import { RULES, verifyActiveCore } from '../product/resume';
import type { Command, GameConfig, GameState } from '../game/model/types';
import { summarize } from '../product/stats';
import { confirmDialog, h, shellToast } from './ui';
import { renderBoard, renderHome, renderPrep, renderResult } from './screens';
import { renderDeck } from './deckEditor';
import { renderOptions } from './options';
import { renderHelp } from './help';
import { duelTip } from './tips';
import { Seance, ouvrirSeance } from '../lecons/seance';
import { bibliotheque, demanderProfil, leconsAProposer, offrirLecons } from '../lecons/ecrans';
import { aRevoir, conseilsEteints, ecrireLecons, leconsPermises, lireLecons, marquerDemande, stockageLecons } from '../lecons/progression';
import { estLeconId, type LeconId } from '../lecons/catalogue';
import { finalePermise } from '../presentation/finale';
import { prechaufferFinale } from '../presentation/prechauffe';
import { Rideau } from '../aventure/rideau';
import { son } from '../son/moteur';
import { musiqueEcran } from '../son/musique/chef';
import { tr } from '../i18n';

export interface ShellDeps {
  shellHost: HTMLElement;
  app: HTMLElement;
  params: AppParams;
  /** Arène unique (ou `null` sans WebGL) ; `ensure` crée/échange le rival et le lieu (M08 C2). */
  ensureArena(p: RivalPersonality, venue?: VenueId): ArenaHandle | null;
  /** Recrée l’arène (changement de seed esthétique hors duel). */
  resetArena(): void;
  /** Arène courante (ou `null`). */
  arena(): ArenaHandle | null;
}

/** Duel en cours dans cette page (son état durable est `save.activeDuel`). */
interface LiveDuel {
  id: string;
  encounter: Encounter;
  seed: number;
  session: DuelSession;
}

export class Shell {
  flow: FlowState = { ...INITIAL_FLOW };
  save: SaveData | null = null;
  readonly store: SaveStore;
  load: LoadResult;
  live: LiveDuel | null = null;
  /** Dernier résultat (écran Résultat) et ses effets de progression. */
  lastResult: DuelSummary | null = null;
  lastEffect: OutcomeEffect | null = null;
  /** Brouillon du deck en cours d’édition (null = pas d’édition). */
  deckDraft: DeckChoice | null = null;
  /** Sous-état de l’accueil : menu, ou création d’un profil. */
  homeMode: 'menu' | 'new' = 'menu';
  newDraft: { name: string; deck: DeckChoice } | null = null;
  private explicit: Set<string>;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  /** Dernier échec d’écriture signalé (un message par minute au plus : jamais d’avalanche). */
  private lastPersistError = 0;
  /** Écran du dernier rendu (le focus et le défilement ne sont conservés que sur le même écran). */
  private renderedScreen = '';
  /** Adversaire dont l’affiche a été survolée ou focalisée en dernier (préparé en priorité, M08 C3). */
  private preferred: string | null = null;
  /** M17 : séance de leçons en cours (elle prend le plateau ; l'enveloppe se cache). */
  private seance: Seance | null = null;

  constructor(readonly d: ShellDeps) {
    this.store = new SaveStore(SaveStore.browser());
    this.load = this.store.load();
    if (this.load.status === 'ok') this.save = this.load.save;
    // Sauvegarde migrée : réécrite tout de suite au schéma courant (l’originale devient la copie de secours).
    if (this.load.status === 'ok' && this.load.migratedFrom !== null) this.persist();
    // Paramètres d’URL explicitement fournis (QA) : prioritaires sur les options sauvegardées.
    this.explicit = new Set([...new URLSearchParams(window.location.search).keys()]);
    this.applyOptions();
    document.addEventListener('keydown', this.keyHandler);
    // M17 : crochet QA explicite (`?qa=1`) : lancer une séance de leçons sans passer par l'accueil
    if (this.params.qa) (window as unknown as Record<string, unknown>).__lqvLecons = { lancer: (ids: LeconId[]) => this.lancerLecons(ids), active: () => !!this.seance };
    this.render();
  }

  get params(): AppParams {
    return this.d.params;
  }

  // ------------------------------------------------------------------------
  // Faits pour la machine de flux

  collection(): Collection {
    if (!this.save) return STARTER_COLLECTION;
    return this.save.options.fullCollection ? FULL_COLLECTION : this.save.collection;
  }

  deckIssues(deck: DeckChoice | null = this.save?.deck ?? null) {
    return deck ? validateDeck(deck, this.collection()) : [{ code: 'deck-shape' as const, text: tr('Aucun deck.') }];
  }

  playable(): string[] {
    return this.save ? playableEncounters(this.save.progress) : [];
  }

  flowContext(): FlowContext {
    const active = this.save?.activeDuel?.encounterId ?? this.live?.encounter.id ?? null;
    return { hasSave: !!this.save, deckLegal: this.deckIssues().length === 0, activeDuel: active, playable: this.playable() };
  }

  /** Transition du flux ; un refus est affiché (jamais un clic sans effet). */
  go(e: FlowEvent): boolean {
    const r = transition(this.flow, e, this.flowContext());
    if (!r.ok) { this.toast(r.reason, 'error'); return false; }
    const from = this.flow.screen;
    this.flow = r.state;
    if (from === 'deck' && this.flow.screen !== 'deck') this.deckDraft = null;
    // Entrée dans le duel sans session (Continuer / Reprendre) : reprise du duel sauvegardé.
    if (this.flow.screen === 'duel' && !this.live && e.type !== 'startDuel') { this.resumeActive(); return true; }
    this.render();
    return true;
  }

  toast(text: string, kind: 'error' | 'info' | 'ok' = 'info'): void {
    shellToast(document.body, text, kind);
  }

  /** Écrit la sauvegarde ; un échec est signalé (la partie continue en mémoire). */
  persist(): boolean {
    if (!this.save) return false;
    const w = this.store.write(this.save);
    if (!w.ok) {
      const now = Date.now();
      if (now - this.lastPersistError > 60_000) this.toast(tr('Sauvegarde non enregistrée : {reason} La partie continue en mémoire.', { reason: w.reason }), 'error');
      this.lastPersistError = now;
    }
    return w.ok;
  }

  // ------------------------------------------------------------------------
  // Options (présentation uniquement) : sauvegardées, appliquées aux paramètres d’exécution.

  applyOptions(): void {
    const o = this.save?.options ?? DEFAULT_OPTIONS;
    const p = this.params;
    if (!this.explicit.has('pace')) p.pace = o.pace;
    // §6 bis : réglage propre du Duel standard et des leçons « Apprendre », désactivé par défaut (une sauvegarde d'avant,
    // « comme le système », vaut désactivé)
    if (!this.explicit.has('reducedMotion')) p.reducedMotion = o.reducedMotion ?? false;
    if (!this.explicit.has('scale')) p.scale = o.scale;
    if (!this.explicit.has('artSeed')) p.artSeed = o.artSeed;
    this.applyParams();
  }

  /** Paramètres d’exécution → document et arène (taille du texte, mouvement réduit, illustrations). */
  applyParams(): void {
    const p = this.params;
    document.documentElement.style.setProperty('--ui-scale', p.scale.toFixed(2));
    document.documentElement.classList.toggle('reduced', p.reducedMotion);
    this.d.arena()?.setReducedMotion(p.reducedMotion);
    // Graine d’art éventuellement changée par les options : illustrations pré-générées hors fil principal.
    warmCardArt(p.artSeed, p.artCheck);
    // M07 L4 : portraits des affiches de rivaux générés et décodés aux temps morts, pas au premier clic.
    const seed = p.artSeed;
    // Passe 26 : aussi le portrait V2 du joueur (≈ 20 ms une fois) pour la Signature du deck sauvegardé.
    // M08 C3 : tous les adversaires du tableau, duellistes PNJ de la ville compris.
    // RC 0.8 : un portrait par temps mort, à partir de la première image peinte. Avant, les neuf étaient générés en une
    // seule tâche, que le délai de 2 s forçait pendant le démarrage : la première image de l’accueil attendait leur fin.
    const sig = this.save?.deck.signature;
    const jobs: (() => string)[] = [
      ...[...new Set(ENCOUNTERS.map((e) => e.rival))].map((id) => () => portraitUrl(personalityOf(id), seed)),
      ...(sig ? [() => portraitUrl(playerFigure(sig), seed)] : []),
    ];
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 300));
    const step = () => {
      const job = jobs.shift();
      if (!job) return;
      predecode([job()]);
      idle(step);
    };
    requestAnimationFrame(() => setTimeout(() => idle(step), 0));
  }

  /** Reporte dans les options sauvegardées un réglage changé depuis la barre d’outils du duel. */
  captureToolOptions(): void {
    if (!this.save) return;
    const o = this.save.options;
    const p = this.params;
    const next = { ...o, pace: p.pace, scale: Math.round(p.scale * 10) / 10, reducedMotion: p.reducedMotion };
    if (JSON.stringify(next) !== JSON.stringify(o)) { this.save.options = next; this.persist(); }
  }

  // ------------------------------------------------------------------------
  // Profil

  async newGame(name: string, deck: DeckChoice): Promise<void> {
    // Seed de profil aléatoire ; QA seulement (`?qa=1&profileSeed=…`) : imposée, pour des parcours reproductibles.
    const forced = this.params.qa ? Number(new URLSearchParams(window.location.search).get('profileSeed')) : NaN;
    const seed = Number.isInteger(forced) && forced > 0 ? forced >>> 0 : (crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now()) >>> 0;
    const s = newSave(new Date(), name.trim() || tr('Duelliste'), seed, deck);
    // Les options déjà réglées (accessibilité) survivent à une nouvelle partie.
    if (this.save) s.options = { ...this.save.options };
    if (this.load.status === 'corrupt') this.store.quarantine();
    this.save = s;
    this.load = { status: 'ok', save: s, migratedFrom: null };
    this.persist();
    this.flow = { ...INITIAL_FLOW, screen: 'board' };
    this.render();
  }

  async eraseSave(): Promise<void> {
    const r = await confirmDialog({ title: tr('Effacer la sauvegarde ?'), text: tr('Profil, deck, options et historique seront supprimés de ce navigateur. Cette action est définitive.'), confirm: tr('Effacer'), danger: true });
    if (r !== 'confirm') return;
    this.store.erase();
    this.save = null;
    this.load = this.store.load();
    this.flow = { ...INITIAL_FLOW };
    this.applyOptions();
    this.toast(tr('Sauvegarde effacée.'), 'ok');
    this.render();
  }

  // ------------------------------------------------------------------------
  // Duel

  startDuel(): void {
    if (!this.save || !this.flow.encounterId) return;
    const enc = encounterById(this.flow.encounterId);
    if (!enc) return;
    const issues = this.deckIssues();
    if (issues.length) { this.toast(issues[0]!.text, 'error'); return; }
    if (!this.go({ type: 'startDuel' })) return;
    const n = this.save.duelCounter;
    const seed = this.params.qa && this.explicit.has('seed') ? this.params.seed : duelSeed(this.save.profile.seed, n);
    this.save.duelCounter = n + 1;
    this.persist();
    const config = encounterConfig(enc, this.save.deck, seed);
    const id = `d${n + 1}`;
    this.save.activeDuel = { id, encounterId: enc.id, seed, startedAt: new Date().toISOString(), rules: RULES, catalog: CATALOG_VERSION, config: structuredClone(config), commands: [], hash: '', turn: 0 };
    this.launch({ id, encounter: enc, seed }, config);
  }

  /**
   * Reprise EXACTE d’un duel sauvegardé : rejeu des commandes sur le moteur pur, contrôlé par hash
   * (même état, mêmes zones, même RNG, mêmes secrets) avant tout affichage. Si le contrôle échoue
   * (version du catalogue ou des règles différente, données altérées), rien n’est inventé : le joueur
   * choisit de recommencer ce duel depuis le début ou de le retirer (non compté).
   */
  resumeActive(): void {
    const a = this.save?.activeDuel;
    const enc = a ? encounterById(a.encounterId) : null;
    if (!a || !enc) { this.flow = { ...INITIAL_FLOW, screen: 'board' }; this.render(); return; }
    const check = verifyActive(a);
    if (!check.ok) {
      this.flow = { ...INITIAL_FLOW, screen: 'board' };
      this.render();
      void this.unresumable(a, check.reason);
      return;
    }
    this.flow = { ...this.flow, screen: 'duel', encounterId: enc.id, overlay: null, back: [] };
    this.launch({ id: a.id, encounter: enc, seed: a.seed }, a.config, a.commands);
  }

  private async unresumable(a: ActiveDuel, reason: string): Promise<void> {
    const r = await confirmDialog({ title: tr('Reprise exacte impossible'), text: tr('{reason} Vous pouvez recommencer ce duel depuis le début (même rival, même seed) ou le retirer sans qu’il soit compté.', { reason }), confirm: tr('Recommencer depuis le début'), alt: { label: tr('Retirer ce duel'), key: 'drop' }, cancel: tr('Plus tard') });
    if (!this.save) return;
    if (r === 'confirm') {
      this.save.activeDuel = { ...a, commands: [], hash: '', turn: 0, rules: RULES, catalog: CATALOG_VERSION };
      this.persist();
      this.resumeActive();
    } else if (r === 'drop') {
      this.save.activeDuel = null;
      this.persist();
      this.toast(tr('Duel en cours retiré (non compté).'), 'info');
      this.render();
    }
  }

  /** Abandon d’un duel sauvegardé depuis le tableau (sans le rouvrir) : résumé calculé par rejeu. */
  async abandonActive(): Promise<void> {
    const a = this.save?.activeDuel;
    if (!a || !this.save) return;
    const check = verifyActive(a);
    if (!check.ok) { void this.unresumable(a, check.reason); return; }
    const enc = encounterById(a.encounterId)!;
    const r = await confirmDialog({ title: tr('Abandonner le duel en cours ?'), text: tr('Le duel contre {name} (tour {turn}) sera compté comme un ABANDON, distinct d’une défaite par K.-O.', { name: personalityOf(enc.rival).name, turn: a.turn }), confirm: tr('Abandonner'), danger: true });
    if (r !== 'confirm') return;
    const rep = replay({ format: 'lqv-replay/1', rules: a.rules as GameState['rules'], catalog: a.catalog, config: a.config, commands: a.commands });
    this.recordEnd({ id: a.id, encounter: enc, seed: a.seed }, viewFor(rep.state, 'p1'), rep.events, a.config.players.p1.signature!, true);
  }

  /** Quitter un duel en le gardant pour plus tard (reprise exacte). */
  saveAndQuit(): void {
    const live = this.live;
    if (!live) return;
    live.session.dispose();
    this.live = null;
    this.persist();
    this.flow = { ...INITIAL_FLOW, screen: 'board' };
    this.toast(tr('Duel sauvegardé : reprenez-le depuis le tableau ou l’accueil.'), 'ok');
    this.render();
  }

  private launch(meta: Omit<LiveDuel, 'session'>, config: GameConfig, resume: readonly Command[] = []): void {
    const personality = personalityOf(meta.encounter.rival);
    const arena = this.d.ensureArena(personality, meta.encounter.venue);
    arena?.setStaging('duel');
    arena?.setPaused(false);
    this.d.app.hidden = false;
    const session = new DuelSession({
      app: this.d.app, arena, config, params: this.params, scenario: null, personality, product: { menu: true }, resume,
      lieu: meta.encounter.venue, finale: this.finale,
      tip: (c) => this.tipFor(c),
      onTool: (t) => this.duelTool(t),
      onCommand: (c) => this.duelCommand(meta.id, c),
      onEnded: (c) => this.duelEnded(c, false),
    });
    this.live = { ...meta, session };
    // Premier point de sauvegarde (avant toute commande) : le duel existe et sera repris s’il est fermé.
    this.duelCommand(meta.id, session.controller);
    this.render();
  }

  /** Point de sauvegarde après chaque commande acceptée (joueur ou rival). */
  private duelCommand(id: string, c: Controller): void {
    const a = this.save?.activeDuel;
    if (!a || a.id !== id) return;
    a.commands = structuredClone(c.match.commands);
    a.hash = c.match.hash();
    a.turn = c.match.state.turn;
    this.persist();
  }

  private tipFor(c: Controller) {
    if (!this.save?.options.tips) return null;
    // M17 (B5) : une leçon faite éteint les conseils qu'elle couvre
    return duelTip(c, [...this.save.tipsSeen, ...conseilsEteints(lireLecons(stockageLecons()).faites)], leconsPermises(location.search));
  }

  /** Outils du duel propres à l’enveloppe ; `false` = comportement par défaut de la session. */
  private duelTool(t: string): boolean {
    if (t === 'menu') { this.setOverlay('menu'); return true; }
    if (t === 'help') { this.setOverlay('help'); return true; }
    // M17 (B3) : « Revoir en leçon » : proposée au retour à l'accueil
    if (t.startsWith('lecon:')) { const id = t.slice(6); if (estLeconId(id)) ecrireLecons(stockageLecons(), aRevoir(lireLecons(stockageLecons()), id)); return true; }
    if (t.startsWith('tip:')) {
      if (this.save) {
        const seen = new Set(this.save.tipsSeen);
        seen.add(t.slice(4));
        this.save.tipsSeen = [...seen];
        this.persist();
      }
      this.live?.session.render();
      return true;
    }
    if (['pace', 'motion', 'smaller', 'bigger'].includes(t)) queueMicrotask(() => this.captureToolOptions());
    return false;
  }

  setOverlay(o: DuelOverlay): void {
    if (this.flow.screen !== 'duel') return;
    this.flow = { ...this.flow, overlay: o };
    if (this.live) this.live.session.suspended = o !== null;
    this.render();
  }

  async abandon(): Promise<void> {
    const live = this.live;
    if (!live) return;
    const r = await confirmDialog({ title: tr('Abandonner le duel ?'), text: tr('Le duel contre {name} sera compté comme un ABANDON (distinct d’une défaite par K.-O.).', { name: personalityOf(live.encounter.rival).name }), confirm: tr('Abandonner'), danger: true });
    if (r !== 'confirm') return;
    this.duelEnded(live.session.controller, true);
  }

  /** M20 : le coup final mis en scène (`?finale=0` le coupe ; en QA, `?finale=1`). */
  private readonly finale = finalePermise(location.search);
  private readonly rideau = new Rideau(() => this.params.reducedMotion || this.params.freeze);

  /** Fin de duel (K.-O. ou abandon) : résumé public enregistré AVANT tout affichage. */
  private duelEnded(c: Controller, abandoned: boolean): void {
    const live = this.live;
    if (!live || !this.save) return;
    // M20 (ADR 054) : le dernier coup, joué ou passé, ne se coupe pas : le noir, puis le résultat
    if (!abandoned && this.finale && !this.rideau.enCours && !this.rideau.noir) {
      this.rideau.fermer(() => {
        this.duelEnded(c, false);
        requestAnimationFrame(() => requestAnimationFrame(() => this.rideau.ouvrir()));
      });
      return;
    }
    live.session.dispose();
    this.live = null;
    this.recordEnd(live, viewFor(c.match.state, 'p1'), c.match.events, c.config.players.p1.signature!, abandoned);
  }

  private recordEnd(meta: Omit<LiveDuel, 'session'>, view: ReturnType<typeof viewFor>, events: Controller['match']['events'], signature: DeckChoice['signature'], abandoned: boolean): void {
    if (!this.save) return;
    const sum = summarize({ id: meta.id, encounterId: meta.encounter.id, rival: meta.encounter.rival, seed: meta.seed, signature, view, events, abandoned, at: new Date() });
    const eff = applyOutcome(this.save.collection, this.save.progress, sum);
    // Une seule écriture : résultat, progression, collection et fin du duel en cours, ensemble.
    this.save.history = [...this.save.history, sum].slice(-HISTORY_MAX);
    this.save.collection = eff.collection;
    this.save.progress = eff.progress;
    this.save.activeDuel = null;
    this.persist();
    this.lastResult = sum;
    this.lastEffect = eff;
    this.d.app.hidden = true;
    this.flow = { ...this.flow, screen: 'result', encounterId: meta.encounter.id, overlay: null, back: [] };
    this.render();
  }

  // ------------------------------------------------------------------------
  // Rendu

  /** Rival montré dans l’arène derrière les écrans (rencontre courante, sinon dernier rival affronté). */
  private backdropRival(): RivalPersonality {
    const enc = this.flow.encounterId ? encounterById(this.flow.encounterId) : null;
    if (enc) return personalityOf(enc.rival);
    const last = this.save?.history.at(-1);
    return personalityById(last?.rival) ?? personalityOf('braise');
  }

  /** M08 C2 : décors des lieux des rencontres jouables préparés aux temps morts (peinture, GPU), pas au premier clic. */
  private prepareVenues(arena: ArenaHandle | null): void {
    if (!arena || this.params.venue) return;
    const venues = [...new Set(this.playable().map((id) => encounterById(id)?.venue).filter((v): v is VenueId => !!v))];
    const next = () => {
      // Jamais pendant un duel (même règle que la préparation des rivaux, C1) : la file s’arrête, l’écran suivant la relance.
      if (this.flow.screen === 'duel') return;
      const v = venues.shift();
      if (v) void arena.prepareVenue(v).then(next);
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(next, { timeout: 2000 }); else setTimeout(next, 300);
  }

  /** M08 C2 : lieu montré derrière les écrans, même règle que le rival (rencontre courante, sinon dernier duel). */
  private backdropVenue(): VenueId {
    const id = this.flow.encounterId ?? this.save?.history.at(-1)?.encounterId ?? null;
    return (id ? encounterById(id)?.venue : null) ?? DEFAULT_VENUE;
  }

  render(): void {
    const host = this.d.shellHost;
    const s = this.flow;
    // M17 : une séance de leçons a le plateau ; l'enveloppe reste cachée jusqu'à sa fin
    if (this.seance) { host.hidden = true; return; }
    const inDuel = s.screen === 'duel';
    const scr = s.screen === 'home' && this.homeMode === 'new' ? 'new' : s.screen;
    // M08 C1 : aucune préparation de personnage pendant un duel (jamais pendant une commande).
    holdPreparation(inDuel);
    if (!inDuel) {
      const arena = this.d.ensureArena(this.backdropRival(), this.backdropVenue());
      // M07 L4 : plan de feux de l’écran, posé avant de figer (une seule image par changement d’écran).
      arena?.setStaging(STAGING_OF[scr] ?? 'gallery');
      // L’écran Résultat garde le rival vivant (sa réaction finale) ; les menus figent la scène.
      arena?.setPaused(s.screen !== 'result');
      arena?.setView('A');
      this.d.app.hidden = true;
      this.prepareVenues(arena);
      // M08 C1 : les rivaux qu’un clic peut asseoir à la table depuis cet écran sont préparés aux temps morts
      // (couches, rig, textures envoyées au GPU) : leur apparition ne coûte plus de génération.
      if (arena) this.prepareUpcoming();
    }
    // M13 : la musique de l'écran (le duel a la sienne, posée par sa session)
    if (!inDuel) son().musique.vouloir(musiqueEcran(scr));
    const screenKey = `${scr}:${s.overlay ?? ''}`;
    const same = screenKey === this.renderedScreen;
    // Même écran (ex. bascule d’une carte du deck) : focus et défilement conservés ; sinon, action principale.
    const active = document.activeElement as HTMLElement | null;
    const focusKey = same && active && host.contains(active) ? active.dataset.key ?? null : null;
    const scroll = same ? host.scrollTop : 0;
    host.className = `shell scr-${scr}${inDuel && !s.overlay ? ' passive' : ''}`;
    host.hidden = inDuel && !s.overlay;
    const content = this.screenEl();
    // M07 L4 : nouvel écran = entrée animée (cascade CSS) sous un voile qui se lève et masque le changement
    // de lumière de la scène. Même écran (bascule d’une carte) : aucun effet. Coupé en mouvement réduit.
    if (content && !same) content.classList.add('sh-enter');
    const veil = !same && content && !inDuel ? h('div', { class: 'sh-veil', 'aria-hidden': 'true' }) : null;
    host.replaceChildren(...(veil ? [veil] : []), ...(content ? [content] : []));
    host.scrollTop = scroll;
    this.renderedScreen = screenKey;
    // M20 : les effets du coup final se préparent sur la fiche du duel, une image fixe où un arrêt ne se voit pas
    if (this.finale && s.screen === 'prep') window.setTimeout(() => { if (this.flow.screen === 'prep') void prechaufferFinale(this.params.artSeed); }, 700);
    document.title = TITLES[scr] ? tr('Les Quatre Voies — {titre}', { titre: TITLES[scr] }) : tr('Les Quatre Voies');
    const keep = focusKey ? host.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`) : null;
    const primary = keep ?? host.querySelector<HTMLElement>('[data-shell-primary]:not(:disabled)') ?? host.querySelector<HTMLElement>('.sh-title');
    if (primary && !host.hidden) primary.focus({ preventScroll: true });
    // M17 (A5) : au premier lancement, à l'accueil, la question du profil puis les leçons qu'il propose
    if (s.screen === 'home' && this.homeMode !== 'new' && leconsPermises(location.search) && !lireLecons(stockageLecons()).demande) queueMicrotask(() => void this.premiereFois());
    // M17 (B3) : une leçon demandée depuis un conseil du duel (« Revoir en leçon ») est proposée au premier écran hors duel
    else if (!inDuel && leconsPermises(location.search) && lireLecons(stockageLecons()).aRevoir.length) queueMicrotask(() => this.revoir());
  }

  /** M17 (B3) : propose les leçons à revoir ; « Essayer maintenant » lance la séance. */
  private revoir(): void {
    if (this.seance || this.flow.screen === 'duel' || document.querySelector('.lecon-offre, .lecon-profil-overlay, .sh-confirm')) return;
    const ids = lireLecons(stockageLecons()).aRevoir;
    if (ids.length) void offrirLecons(ids, tr('Tu voulais revoir ce qui s’est passé pendant le duel : une minute à ma table ?')).then((oui) => { if (oui) this.lancerLecons(ids); });
  }

  /** M17 : la question du profil, une seule fois, puis les leçons de base de ce profil. */
  private async premiereFois(): Promise<void> {
    if (this.seance || document.querySelector('.lecon-profil-overlay') || lireLecons(stockageLecons()).demande) return;
    ecrireLecons(stockageLecons(), marquerDemande(lireLecons(stockageLecons())));
    const p = await demanderProfil(tr('Bienvenue. Les duels des Quatre Voies se jouent en Clashs. Pour que le maître de table t’explique ce qu’il faut, et seulement ce qu’il faut :'));
    if (p && this.flow.screen === 'home') this.lancerLecons(leconsAProposer(p));
  }

  /** M17 (A5, B4) : « Apprendre » : la bibliothèque des leçons (la question du profil d'abord, si elle n'a jamais été posée). */
  apprendre(): void {
    if (this.seance) return;
    const e = lireLecons(stockageLecons());
    if (!e.profil) { void demanderProfil().then((p) => { if (p) { const ids = leconsAProposer(p); if (ids.length) this.lancerLecons(ids); else bibliotheque((x) => this.lancerLecons(x)); } }); return; }
    bibliotheque((ids) => this.lancerLecons(ids));
  }

  /** M17 : lance une séance sur le plateau ; l'accueil revient à sa fin, sous le noir. */
  lancerLecons(ids: LeconId[]): void {
    if (this.seance || !ids.length) return;
    holdPreparation(true);
    this.d.shellHost.hidden = true;
    this.seance = ouvrirSeance({
      app: this.d.app, params: this.params, ensureArena: (p, v) => this.d.ensureArena(p, v),
      fin: (_faites, leverNoir) => { this.seance = null; this.renderedScreen = ''; this.render(); leverNoir(); },
    }, ids);
  }

  /**
   * M08 C1 / C3 : prépare les adversaires à venir (par ordre de probabilité, au plus `MAX_PREPARED`) ; celui dont
   * l’affiche est survolée ou a le focus passe en tête (le tableau compte plus d’adversaires que de places).
   */
  private prepareUpcoming(): void {
    const ids: string[] = upcomingRivals(this.flow.screen, { activeEncounter: this.save?.activeDuel?.encounterId ?? null, playable: this.playable(), lastEffect: this.lastEffect });
    const first = this.preferred && ids.includes(this.preferred) ? [this.preferred] : [];
    prepareRivals([...first, ...ids].map(personalityOf), this.params.artSeed);
  }

  /** Adversaire survolé ou focalisé au tableau : préparé en priorité. */
  preferOpponent(id: string): void {
    if (this.preferred === id || this.flow.screen !== 'board') return;
    this.preferred = id;
    if (this.d.arena()) this.prepareUpcoming();
  }

  private screenEl(): HTMLElement | null {
    const s = this.flow;
    switch (s.screen) {
      case 'home': return renderHome(this);
      case 'board': return renderBoard(this);
      case 'prep': return renderPrep(this);
      case 'result': return renderResult(this);
      case 'deck': return renderDeck(this);
      case 'options': return renderOptions(this, false);
      case 'help': return renderHelp(this, false);
      case 'collection': return renderDeck(this, true);
      case 'duel': {
        if (s.overlay === 'menu') return this.duelMenu();
        if (s.overlay === 'options') return renderOptions(this, true);
        if (s.overlay === 'help') return renderHelp(this, true);
        return null;
      }
    }
  }

  private duelMenu(): HTMLElement {
    const live = this.live;
    const name = live ? personalityOf(live.encounter.rival).name : tr('le rival');
    return h('div', { class: 'sh-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sh-menu-t' },
      h('div', { class: 'sh-menu-box' },
        h('h2', { id: 'sh-menu-t', class: 'sh-title' }, tr('Duel en pause')),
        h('p', { class: 'sh-sub' }, tr('Contre {name}. Rien n’est décidé à votre place pendant la pause.', { name })),
        h('div', { class: 'sh-menu-list' },
          menuBtn(tr('Reprendre le duel'), () => this.setOverlay(null), 'menu-resume', true),
          menuBtn(tr('Options'), () => this.setOverlay('options'), 'menu-options'),
          menuBtn(tr('Aide et règles'), () => this.setOverlay('help'), 'menu-help'),
          menuBtn(tr('Sauvegarder et quitter'), () => this.saveAndQuit(), 'menu-quit'),
          menuBtn(tr('Abandonner le duel…'), () => void this.abandon(), 'menu-abandon', false, true)),
        h('p', { class: 'sh-note' }, tr('Le duel est sauvegardé à chaque action : en le quittant (ou en fermant la page), vous le reprendrez exactement où il en est. Seuls vos choix non verrouillés du moment sont à refaire.'))));
  }

  private onKey(e: KeyboardEvent): void {
    if (this.seance || document.querySelector('.sh-confirm')) return;
    if (e.key !== 'Escape') return;
    if (this.flow.screen === 'duel') {
      if (this.flow.overlay === 'menu') this.setOverlay(null);
      else if (this.flow.overlay) this.setOverlay('menu');
      return;
    }
    if (['deck', 'collection', 'options', 'help'].includes(this.flow.screen)) void this.leaveConsult();
  }

  /** Quitter un écran consultatif (le deck demande confirmation s’il reste des changements). */
  async leaveConsult(): Promise<void> {
    if (this.flow.screen === 'deck' && this.deckDraft && this.save && JSON.stringify(this.deckDraft) !== JSON.stringify(this.save.deck)) {
      const r = await confirmDialog({ title: tr('Modifications non enregistrées'), text: tr('Quitter l’éditeur sans enregistrer ce deck ?'), confirm: tr('Quitter sans enregistrer') });
      if (r !== 'confirm') return;
    }
    this.go({ type: 'back' });
  }

  cardName(defId: string): string {
    return cardTitle(cardDef(defId));
  }
}

export const verifyActive = verifyActiveCore;

/** M07 L4 (ADR 020) : plan de feux de la scène derrière chaque écran (galerie par défaut). */
const STAGING_OF: Record<string, Staging> = { home: 'title', board: 'board', prep: 'portrait', result: 'portrait' };

const TITLES: Record<string, string> ={ home: tr('Accueil'), new: tr('Nouveau duelliste'), deck: tr('Deck'), collection: tr('Collection'), board: tr('Rencontres'), prep: tr('Préparation'), duel: tr('Duel'), result: tr('Résultat'), options: tr('Options'), help: tr('Aide') };

function menuBtn(label: string, onclick: () => void, key: string, primary = false, danger = false): HTMLElement {
  return h('button', { class: `sh-menu-item${danger ? ' danger' : ''}`, type: 'button', 'data-key': key, 'data-shell-primary': primary ? 'true' : null, onclick }, label);
}

export type { SaveData };
