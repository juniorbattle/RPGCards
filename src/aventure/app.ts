/**
 * Le mode Aventure (M10 à M18 ; le jeu s'ouvre sur lui, passe 193) — né du prototype M10-B : écran « Nouvelle aventure », la
 * ville (le Quai, le Parvis, les Ruelles : îlots M09 réutilisés tels quels), Kaï et le duel public, la foule, les quatre
 * émissaires, le choix libre (Accepter, Différer, Chercher une autre voie), la confirmation, les quatre Basics, le premier
 * défi de lieutenant (et la suite des défis structurants, M10-C en avance). Chargé à la demande : rien dans le jeu par
 * défaut, qui reste identique au pixel près. La logique est dans les modules purs de `src/aventure/` ; ce module affiche
 * et relie : ville (`createTown`), duel (`DuelSession`, inchangée), cartes (`cardEl`), arène (`ensureArena`).
 *
 * Depuis l'avenant M10-A (ARB-M10-02, ADR 033), chaque duel se joue avec le deck d'aventure du joueur tel qu'il est
 * (règle R-AV : cartes grises, Basics, variantes, Signature éventuelle).
 */
import '../interface.css';
import '../shell/shell.css';
import { ecrireTour, tourDeLAdresse, type AppParams } from '../app/params';
import { DuelSession } from '../app/duelSession';
import type { Controller } from '../app/controller';
import { portraitUrl } from '../art/portrait';
import { emblemSvg } from '../art/emblems';
import { CATALOG, cardTitle, EFFECTS, FAMILIES, type Family } from '../game/catalog/cards';
import { EFFECT_SUMMARY } from '../game/catalog/cardText';
import { nomTechnique, TECHNIQUES, type TechniqueId } from '../game/catalog/techniques';
import { viewFor } from '../game/visibility/view';
import { cardBackUrl } from '../art/cardArt';
import { backEl, cardEl } from '../presentation/cardView';
import type { RivalPersonality } from '../presentation/personalities';
import type { VenueId } from '../presentation/venues';
import { duelSeed, SaveStore } from '../product/save';
import { webglAvailable, type ArenaHandle } from '../scene/arena';
import { confirmDialog, h } from '../shell/ui';
import { Seance, ouvrirSeance } from '../lecons/seance';
import { bibliotheque, demanderProfil, leconsAProposer, offrirLecons } from '../lecons/ecrans';
import { aProposer, aRevoir as leconARevoir, conseilsEteints, ecrireLecons, leconsDebloquees, leconsPermises, lireLecons, marquerDemande, marquerProposee, stockageLecons } from '../lecons/progression';
import { estLeconId, LECONS_BASE, PARTENAIRE, type LeconId } from '../lecons/catalogue';
import { APPARENCE_DEFAUT, estOrigine, idJoueur, type Apparence } from '../ville/apparence';
import { apparencesDisponibles, editeurApparence } from './apparence';
import { parseRig } from '../ville/cameras';
import { decorPolicy, preloadDecors } from '../ville/decors';
import { MANIFESTE_RANGS, QUARTIERS_AJOUTES, type IlotId } from '../ville/ilots';
import { blocked, type Facing, type Vec2, type Zone } from '../ville/monde';
import { spritePolicy } from '../ville/spritesExternes';
import { installVilleStyles, promptBubble } from '../ville/ui';
import { repereEcran, type RepereEcran } from '../ville/repereEcran';
import { createTown, type Cadrage, type Town } from '../ville/ville';
import { decideVille } from '../ville/villeRangs';
import { apercuEngagement, appliquer, bannieres, chapitre, chapitreDetaille, peutChanger, peutConfirmer, statutDefi, techniqueAuChef, techniquesEnJeu, type AventureEtat, type EtatBanniere, type Evenement, type FaitsPublics, type Issue } from './aventure';
import { basculerTechnique, choixPourCase, equiperSignature, rangDe, remplacerCase, standardLegal, validerDeckAv, type DeckAv } from './deck';
import { origineGain, vueCollection, type EntreeCollection } from './collection';
import { conclure, convoquer, decider, poses, rencontreDef, type Pose } from './directeur';
import { estDepart, estFamille, etatDepart, type Depart } from './departs';
import { cleSuite, enchainement, etapeRecit, ILOTS_RECIT, joueursDeCarte, joueursDeRue, NOM_RECIT, ACCROCHE_RECIT, quartierDe, suiteRecit, TEXTE_RECIT, type EtapeRecit, type JoueurRue, type ModeRecit } from './guide';
import { ilotAventure, ilotBase, nomIlot } from './ilots';
import { aF, deF, emissaire, figure, figureDe, leF, REPLIQUES, TENANTE, isNeutre, KAI_PROLOGUE, MAISONS, NEUTRES, RANGS, rangNeutre, roleDe, cheffe, chefVaincu, leChef, ROLES, ROMAIN, TECHNIQUES_RUE, type EtatFamille } from './modele';
import { pvJoueur, PV_PAR_COMBAT } from './paliers';
import { objectif, quetes } from './quetes';
import { aGain, collectionDe, prochaineVariante, variantesIdentite, type Gain } from './registre';
import { duelChampionnat, duelEpreuve, duelFacultatif, duelFigure, duelGardien, duelJoute, duelPrologue, duelRival, personnalite, type DuelPrevu } from './rencontres';
import { bilanCollecte, gardienPresent, pisteAEntendre, pointActif, pointsActifs, recompensePoint, variantesATrouver } from './collecte';
import { pointCollecte } from './collecteDonnees';
import { detecter, guetteursActifs, pointApproche, pointSurgissement, regardDe, regardVers, TOURNENT_LA_TETE } from './vue';
import { evenementDef, evenementRival, isKId, type EvenementRival, type KId } from './rival';
import { choisir, memoireVide, type Contexte, type Moment } from './repliques';
import { NOM_TEMPERAMENT, temperamentDe, temperamentParole } from './temperaments';
import { son } from '../son/moteur';
import { ambianceIlot } from '../son/evenements';
import { consigneVille, numeroChapitre, proximiteFanal, REPOS_VILLE_S, roleDuelAventure } from '../son/musique/chef';
import { CONTRAINTE_JOUTE, famillesDominantes, manche, ouvertChampionnat, statutEpreuve, statutFinale, statutJoute, statutPoule, varianteDe } from './competitions';
import { CATALOG_AVENTURE, MagasinAventure, nouvelleSauvegarde, verifierDuel, type AventureSave, type DuelAventure } from './sauvegarde';
import { installAventureStyles } from './styles';
import { finalePermise, TEMPS_FINALE } from '../presentation/finale';
import { ajusterFenetre } from './grand';
import { prechaufferFinale } from '../presentation/prechauffe';
import { techniqueSeal } from '../presentation/effectIcons';
import { aReveler, carteEnGrand, compter, decorResultat, motResultat, Revelation } from './revelation';
import { installerInfobulles, info, pastille } from './infobulle';
import { aJouer, arriveeAJouer, cadreDialogue, cadreGroupe, CARTONS_CHAPITRE, cinePermise, DUREES, ecrireCine, ecrireMouvementReduit, lireMouvementReduit, estChapitreCarton, LIGNES_LIEU, lireCine, plansAffiliation, plansArrivee, plansArriveeRecit, plansChapitre, plansChef, plansEmissaire, plansGuetteur, plansKaiPrologue, plansRival, plansTitre, type CadreDialogue, type CinematiqueId } from './cinematiques';
import { Bandes, Cinema, type FonduCinema } from './cinema';
import { effacer, fantomeEcran, FONDUS, Rideau } from './rideau';
import { choixVariante, conclureDuel, enjeuVariante, figureOuNull, ouvrirDuel, REGLES_DUEL } from './fin';
import { conseilLu, conseilsPermis, ecrireConseils, lireConseils } from './conseils';
import { ecrireRepere, guidage, lireRepere, reperePermis, type Guidage } from './repereObjectif';
import { duelTip } from '../shell/tips';
import { contenuAide, type OptionsAide } from '../shell/help';
import { carteDeLaVille, enjeuFiche, pvEnJeu, REPONSES, SCENES_CARTE, type Carte } from './carte';
import { aideCarte, ecranCarte, ficheCarte, ficheGroupe, type EcranCarte, type MarqueVue, type VueFiche } from './carteEcran';
import { installerStylesCarte } from './carteStyles';
import { personalityById } from '../presentation/personalities';
import { enumerer, LANGUES, langue, locale, type Langue, tn, tr } from '../i18n';
import { ecrireQualite, lireQualite, qualiteAutoPermise } from '../ville/qualiteVille';
import { adresseDuJeu, appliquerLangue, confirmerAvecDuel, duelEntame, NOM_LANGUE, recommencerDuel, selecteurVisible, TITRE_REGLAGE } from '../i18n/changer';

export interface DepsAventure {
  app: HTMLElement;
  shellHost: HTMLElement;
  params: AppParams;
  ensureArena(p: RivalPersonality, venue?: VenueId): ArenaHandle | null;
  arena(): ArenaHandle | null;
}

/** `refus` : remettre à plus tard, ce qui n'a de sens qu'en Promenade libre ; le Récit guidé ne le propose pas. */
interface Choix { label: string; key: string; primary?: boolean; refus?: boolean; info?: string; run: () => void }

/** M14 : le travelling avant qui ouvre une scène du Récit guidé : d'un peu plus loin, en glissant. */
const SERRE_OUVERTURE = 0.8;
const TAU_OUVERTURE = 1.1;

/** Kaï après le duel du prologue, jusqu'au choix de la voie ; et la place où l'émissaire s'arrête devant le joueur. */
const KAI_VAINCU = 'kai-vaincu';
const EMISSAIRE_ARRIVEE = { x: 14.2, z: 1.8 };
/** Le pas de côté de Kaï quand l'émissaire arrive : vers le fond, entre le joueur et l'émissaire, sans les cacher. */
const KAI_ECART = { x: 13.0, z: -0.5 };
const FOULE = [
  { id: 'foule-1', apparence: 'pnj-docker-12', nom: tr('un docker'), at: { x: 10.6, z: 1.8 }, facing: 'droite' as const, ligne: tr('Tu as vu ça ? Avec des cartes grises ! Les familles ne vont pas te lâcher.') },
  { id: 'foule-2', apparence: 'pnj-marchande-14', nom: tr('une marchande'), at: { x: 16.4, z: 1.6 }, facing: 'gauche' as const, ligne: tr('Les gens de la Cendre aiment ceux qui frappent fort ; ceux de la Ronce, ceux qui tiennent. Le Voile regarde les yeux, l’Astre regarde tout.') },
  { id: 'foule-3', apparence: 'pnj-commis-8', nom: tr('un commis'), at: { x: 12.2, z: -1.4 }, facing: 'face' as const, ligne: tr('Ne choisis pas trop vite. Une famille, c’est pour longtemps… même si on dit que l’Astre aime ceux qui touchent à tout.') },
  { id: 'foule-4', apparence: 'pnj-joueuse-16', nom: tr('une joueuse'), at: { x: 15.2, z: -1.2 }, facing: 'face' as const, ligne: tr('Au tournoi de la salle, ils n’ont pas joué la moitié de ce qu’on vient de voir ici.') },
];

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * M19, contrat 3 : la carte est l'écran de l'aventure. En QA (`?qa=1`), l'ancien parcours à pied reste le défaut, pour les
 * outils d'avant M19 ; `&carte=1` donne le jeu du joueur.
 */
const carteDemandee = (search: string): boolean => { const q = new URLSearchParams(search); return q.get('qa') !== '1' || q.get('carte') === '1'; };
const CLE_AIDE_CARTE = 'lqv.carte.aide';
const CLE_CARTES_GARDEES = 'lqv.carte.gardees';
/** Stockage du navigateur pour les réglages (un accès refusé ne casse rien). */
const stockageLocal = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const de = deF;
const la = leF;

export function startAventure(d: DepsAventure): AventureApp {
  // le mouvement réduit de l'aventure : son propre réglage (menu), plus celui du système ; l'adresse l'emporte
  if (!new URLSearchParams(location.search).has('reducedMotion')) d.params.reducedMotion = lireMouvementReduit(stockageLocal());
  const a = new AventureApp(d);
  a.appliquerMouvement();
  if (d.params.qa) (window as unknown as Record<string, unknown>).__lqvAventure = a;
  return a;
}

export class AventureApp {
  /** M19 : l'aventure se mène par la carte (toujours, hors QA). */
  private readonly parCarte = carteDemandee(location.search);
  readonly store = new MagasinAventure(SaveStore.browser());
  charge = this.store.charger();
  save: AventureSave | null = this.charge.status === 'ok' ? this.charge.save : null;
  town: Town | null = null;
  private host: HTMLElement | null = null;
  private bubble: ReturnType<typeof promptBubble> | null = null;
  private raf = 0;
  private dialog: HTMLElement | null = null;
  private modal: HTMLElement | null = null;
  private hud: HTMLElement | null = null;
  private look = '';
  private live: { session: DuelSession; duel: DuelAventure; prevu: DuelPrevu } | null = null;
  /** Écran courant (QA, aide au rendu). */
  ecran: 'titre' | 'nouveau' | 'ville' | 'preparation' | 'carte' | 'duel' | 'choix' | 'resultat' | 'lecon' = 'titre';
  /** M19 : la carte à l'écran (ses données, son écran), la fiche et l'aide ouvertes. */
  private carte: { donnees: Carte; vue: EcranCarte; marques: MarqueVue[] } | null = null;
  private fiche: HTMLElement | null = null;
  private aideEl: HTMLElement | null = null;
  private objectifVu: string | null = null;
  /** M19 : le quartier qu'on regardait sur la carte, et l'objectif qu'on y lisait. */
  private zoneVue: { zone: IlotId; cle: string } | null = null;
  /** M19 : pendant une scène, seule la personne à qui l'on parle reste sur le plateau. */
  private sujetCarte: string | null = null;
  /** M19 : le duel lancé depuis la carte (pour « Rejouer » et le retour). */
  private deLaCarte: { rencontre: string; id: string } | null = null;
  private deckAuRetour = false;
  private readonly surTaille = () => { if (this.carte) this.town?.cadrer(this.cadreDeCarte(), true); };
  /** M17 : séance de leçons en cours (elle a le plateau ; la ville est cachée). */
  private seance: Seance | null = null;
  private posesAffichees = '';
  /**
   * ARB-M10-12 : le Quai de l'aventure est le Quai en quatre rangs ; depuis la reprise de M09, toute la ville est en rangs
   * (le Parvis et les Ruelles en rangs, la Grande Cour), si elle peut s'afficher (tous ses dioramas admis : en QA, ou hors
   * QA une fois les images approuvées, A2 puis A1) ; sinon la ville d'aujourd'hui, dessinée par code, en secours.
   */
  quaiRangs = false;
  private quaiDecide = false;
  private decisionQuai: Promise<boolean>;
  /** Les quartiers ajoutés ouverts (deuxième reprise de M09, ADR 028). */
  private ouverts: ReadonlySet<IlotId> = new Set();
  /** `choisie` : la victoire donnait une variante au choix (première victoire, avenant 09). */
  private dernierResultat: { prevu: DuelPrevu; issue: Issue; gains: Gain[]; turns: number; faits: FaitsPublics; pv: [number, number]; choisie?: boolean } | null = null;
  /** M11-A : rencontres en vue (front montant : guetteurs qui voyaient déjà le joueur ; armée après une image calme). */
  private vue = { armee: false, dedans: new Set<string>() as ReadonlySet<string> };
  /** M11-A : une rencontre forcée en cours (guetteur qui vient, Kaï qui surgit) : ni menu, ni Échap, ni autre déclenchement. */
  force: { kind: 'vue' | 'rival'; id: string; apparence: string } | null = null;
  /** M11-A : point de décision en attente (le rival se décide quand aucune fenêtre n'est ouverte). */
  private pointDecision: { retourKai: boolean } | null = null;
  private retourKai = false;
  /** M14 : la scène à ouvrir une fois la transition du Récit guidé finie (fondu, cinématique de lieu). */
  private apresTransition: (() => void) | null = null;
  private enVoyage = false;
  /** Passe 200 : le seul noir du jeu (`rideau.ts`) ; `plonge` : une cinématique le tient, le temps d'une coupe ; la ville prête à être montrée. */
  private readonly rideau = new Rideau(() => this.sansMouvement);
  private plonge = false;
  private villePrete: Town | null = null;
  private attenteVille = false;
  /** M14, révision 3 : les images calmes qui disent qu'une scène est finie, et depuis quand. */
  private calme = 0;
  private calmeDepuis = 0;
  /** La dernière suite enchaînée seule (une scène refusée ramène à la Préparation). */
  private enchaine: string | null = null;
  /** Récit guidé : les personnages de la scène en cours (apparences) ; les autres quittent le plateau. */
  private sujets: string[] = [];
  /** Récit guidé : la personne devant qui le voyage en cours pose le joueur. */
  private sujetVoyage: string | null = null;
  /** Le dialogue ouvert ne se quitte pas à Échap (une rencontre forcée, une scène du Récit guidé). */
  private dialogueTenu = false;
  /** M11 : cinématique en cours (le monde attend, le menu la passe) ; `cadreGarde` : un dialogue s'est ouvert sur son dernier cadre. */
  private cine: Cinema | null = null;
  /** M13 : une scène du récit se joue (la musique du récit), et l'instant où elle a été vue active pour la dernière fois. */
  private recit = false;
  private recitVu = 0;
  /** M13 : le dialogue ouvert ne baisse pas la musique (réglage du son). */
  private sansFocus = false;
  /** M13 : le dernier instant où le joueur a bougé (ou lu, ou regardé une scène) ; au-delà de 30 s, la ville respire. */
  private bouge = 0;
  private cadreGarde = false;
  /** Bandes partagées des cinématiques et des dialogues cadrés ; `sceneBandes` : le dialogue cadré ouvert les tient. */
  private bandesCine: Bandes | null = null;
  private sceneBandes = false;
  /** Passe 200 : le Récit guidé tient les bandes de la sortie du noir au retour au noir, sans repli entre deux scènes. */
  private bandesGuide = false;
  /** Scène à jouer à la prochaine entrée en ville (chef vaincu, titre), avant le carton de chapitre. */
  private sceneEntree: (() => Promise<void>) | null = null;
  /** M11-A : Kaï posé dans l'îlot pendant un événement fixe (il surgit, vient, défie). */
  private rivalScene: { id: KId; at: Vec2; facing: Facing } | null = null;
  /** M11-A : bulle « ! » d'alerte (identifiant de personnalité). */
  private alerte: string | null = null;
  /** Passe 240 : le repère d'objectif de la Promenade libre (calque à l'écran ; guidage recalculé quand l'aventure change). */
  private reperes: RepereEcran | null = null;
  private guidageVu: { etat: AventureEtat; directeur: AventureSave['directeur']; ilot: IlotId; g: Guidage | null } | null = null;
  private repereAffiche = reperePermis(location.search) && lireRepere(stockageLocal());

  constructor(readonly d: DepsAventure) {
    installVilleStyles();
    installAventureStyles();
    installerInfobulles();
    document.title = tr('Les Quatre Voies — Aventure');
    window.addEventListener('pagehide', () => this.memoriser());
    // M14 : la Préparation n'a pas de ville pour entendre Échap ; fenêtres et dialogues ont le leur
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.ecran === 'preparation' && !this.dialog && !this.modal && !this.rideau.enCours) this.menu(); });
    const politique = decorPolicy(d.params.qa, new URLSearchParams(location.search).get('decors'));
    this.decisionQuai = decideVille(politique).then(({ rangs: oui, ouverts }) => {
      this.quaiRangs = oui;
      this.ouverts = ouverts;
      this.quaiDecide = true;
      // l'ancien Quai en secours : ses plans éventuels (approuvés) préparés comme avant
      if (!oui) void preloadDecors(['quai'], politique);
      return oui;
    });
    this.titre();
    // le titre sort du noir une fois le lancement passé (son chargement ferait hoqueter le fondu)
    if (!this.sansMouvement) {
      this.rideau.poser();
      void this.decisionQuai.then(() => requestAnimationFrame(() => requestAnimationFrame(() => this.rideau.ouvrir())));
    }
  }

  get params(): AppParams { return this.d.params; }
  /** Pas de fondu : mouvement réduit, ou temps figé des captures. */
  private get sansMouvement(): boolean { return this.params.reducedMotion || this.params.freeze; }
  /** Les fondus et entrées en CSS (dialogues, cartons, Préparation) suivent le réglage de l'aventure, plus celui du système. */
  appliquerMouvement(): void {
    document.documentElement.classList.toggle('lqv-fondus', !this.sansMouvement);
    // `.reduced *` (styles.css) coupe toute transition : posée au lancement d'après le système (main.ts), elle suit ici l'aventure
    document.documentElement.classList.toggle('reduced', this.params.reducedMotion);
  }
  /** M20 (ADR 054) : la fin d'un duel mise en scène (coup final, mot du résultat, carte gagnée en grand). */
  private readonly finale = finalePermise(location.search);
  /** M20 : ce que l'écran de fin laisse tourner (poussière, révélation), arrêté dès qu'un autre écran le remplace. */
  private quitterFin: (() => void) | null = null;
  get etat() { return this.save!.etat; }

  // ------------------------------------------------------------------ sauvegarde

  persist(): boolean {
    if (!this.save) return true;
    const w = this.store.ecrire(this.save);
    if (!w.ok) this.toast(tr('Aventure non sauvegardée : {raison}', { raison: w.raison }));
    return w.ok;
  }

  /** Applique un fait de l'aventure ; un refus est affiché (jamais un clic sans effet). */
  private faire(ev: Evenement): Gain[] | null {
    const r = appliquer(this.etat, ev, new Date().toISOString());
    if (r.refus) { this.toast(r.refus); return null; }
    this.save!.etat = r.etat;
    this.persist();
    return r.gains;
  }

  private memoriser(): void {
    if (!this.save || !this.town || this.ecran !== 'ville') return;
    this.save.ville = { ilot: this.town.ilotId(), pos: { ...this.town.walker().pos } };
    this.persist();
  }

  // ------------------------------------------------------------------ écrans de l'enveloppe

  private backdrop(): void {
    const kai = personnalite(KAI_PROLOGUE.apparence, { nom: KAI_PROLOGUE.nom, titre: KAI_PROLOGUE.titre });
    const arena = this.d.ensureArena(kai, 'rue');
    arena?.setStaging('title');
    arena?.setView('A');
    arena?.setPaused(true);
    this.d.app.hidden = true;
  }

  /** Monte un écran de l'enveloppe, en fondu enchaîné sur le précédent ; sous le noir, directement. */
  private ecranShell(cls: string, ...content: HTMLElement[]): void {
    const host = this.d.shellHost;
    this.quitterFin?.();
    this.quitterFin = null;
    const enchaine = !host.hidden && host.childElementCount > 0 && !host.classList.contains('scr-ville') && !this.rideau.noir && !this.sansMouvement;
    if (enchaine) fantomeEcran(host);
    host.hidden = false;
    host.className = `shell ${cls}${enchaine ? ' av-entree' : ''}`;
    host.replaceChildren(...content);
    host.querySelector<HTMLElement>('[data-shell-primary]')?.focus({ preventScroll: true });
  }

  titre(): void {
    this.cacherVille();
    son().ambiance(null);
    // M13 : l'écran titre de l'aventure joue le titre
    son().musique.vouloir({ version: 'I-1' });
    this.ecran = 'titre';
    this.backdrop();
    const s = this.save;
    const items: HTMLElement[] = [];
    if (s) {
      const col = collectionDe(s.etat.registre);
      const sous = s.duel ? tr('Reprendre le duel en cours') : objectif(s.etat, this.parCarte || s.recit === 'guide');
      // passe 209 : l'objectif au survol ; un duel en cours reste dit sous le bouton
      items.push(s.duel ? bouton(tr('Continuer l’aventure'), () => this.continuer(), 'av-continue', true, sous) : info(bouton(tr('Continuer l’aventure'), () => this.continuer(), 'av-continue', true), sous));
      // la sauvegarde en trois temps : qui, où en est le récit, ce que contient la collection (accords au singulier comme au pluriel)
      items.push(info(h('p', { class: 'av-profil' }, h('b', null, s.profil.nom), h('span', null, `${CHAPITRE[chapitreDetaille(s.etat)]} · ${s.etat.affiliation ? tr('voie {de}', { de: de(s.etat.affiliation) }) : tr('sans famille')}`)), tr('Collection : {cartes} · {variantes} · {signatures}', { cartes: tn(col.basics.length * 4, '{n} carte familiale', '{n} cartes familiales'), variantes: tn(col.variantes.length, '{n} variante', '{n} variantes'), signatures: tn(col.signatures.length, '{n} Signature', '{n} Signatures') })));
    }
    items.push(info(bouton(tr('Nouvelle aventure'), () => void this.nouveau(), 'av-new', !s), tr('Seize cartes grises, aucune famille : tout commence sur le Quai.')));
    // heure de ville (finalisation de la ville, passe 137) : `?aventure=1&depart=III[&famille=Ronce]`, une aventure d'essai
    // au début d'un chapitre (faits appliqués par la machine) ; sans ce paramètre, rien ne change
    const q = new URLSearchParams(location.search);
    // fiche de clôture (E3) : crochet de test, seulement avec `?qa=1`
    const dep = this.params.qa ? q.get('depart') : null;
    if (estDepart(dep)) {
      const fam = estFamille(q.get('famille')) ? q.get('famille') as Family : 'Cendre';
      items.push(bouton(tr('Commencer au chapitre {dep} (heure de ville)', { dep }), () => void this.commencerDepart(dep, fam), 'av-depart', false, dep === 'I' ? tr('Aventure d’essai : voie {de}, famille rejointe ; elle remplace l’aventure en cours', { de: de(fam) }) : tr('Aventure d’essai : voie {de}, chefs vaincus jusqu’à ce chapitre ; elle remplace l’aventure en cours', { de: de(fam) })));
    }
    if (this.charge.status === 'illisible') {
      const sec = this.charge.secours;
      const raison = this.charge.raison;
      items.push(h('p', { class: 'warn' }, sec
        ? tr('{raison} Vous pouvez restaurer la copie de secours, ou commencer une nouvelle aventure : l’aventure illisible sera mise à l’écart (sans l’effacer).', { raison })
        : tr('{raison} « Nouvelle aventure » l’aventure illisible sera mise à l’écart (sans l’effacer).', { raison })));
      // lot de correction de clôture : la copie de secours, valide, est proposée au joueur
      if (sec) items.unshift(info(bouton(tr('Restaurer la copie de secours'), () => this.restaurerSecours(sec), 'av-restaurer', true), tr('{nom} · {chapitre} · copie du {date}', { nom: sec.profil.nom, chapitre: CHAPITRE[chapitreDetaille(sec.etat)], date: new Date(sec.updatedAt).toLocaleString(locale()) })));
    }
    if (this.charge.status === 'future') items.push(h('p', { class: 'warn' }, tr('{raison} « Nouvelle aventure » demandera confirmation et la mettra à l’écart (sans l’effacer).', { raison: this.charge.raison })));
    if (this.charge.status === 'indisponible') items.push(h('p', { class: 'warn' }, tr('Stockage local indisponible : l’aventure ne pourra pas être conservée.')));
    if (selecteurVisible()) items.push(h('div', { class: 'av-langues', role: 'group', 'aria-label': TITRE_REGLAGE }, ...LANGUES.map((l) => h('button', { class: `av-langue${langue() === l ? ' on' : ''}`, type: 'button', 'aria-pressed': String(langue() === l), 'data-key': `av-langue-${l}`, onclick: () => void this.changerLangue(l) }, NOM_LANGUE[l]))));
    this.ecranShell('scr-home av-scr',
      h('section', { class: 'av-titre av-accroche', 'data-screen': 'av-titre', 'aria-labelledby': 'av-t' },
        h('div', { class: 'av-emblems', 'aria-hidden': 'true', html: FAMILIES.map((f) => `<span class="fam-${f}">${emblemSvg(f, 30)}</span>`).join('') }),
        h('h1', { id: 'av-t', class: 'av-h1' }, tr('Les Quatre Voies')),
        h('p', { class: 'av-trait' }, tr('Aventure')),
        h('div', { class: 'av-items' }, ...items)));
    this.rideau.ouvrir();
  }

  /** Lot de correction de clôture : l'aventure illisible mise à l'écart, la copie de secours reprise. */
  private restaurerSecours(sec: AventureSave): void {
    const r = this.store.restaurerSecours(sec);
    if (!r.ok) { void confirmDialog({ title: tr('Restauration impossible'), text: r.raison, confirm: tr('Compris'), cancel: tr('Fermer') }); return; }
    this.save = sec;
    this.charge = { status: 'ok', save: sec };
    this.titre();
  }

  private async nouveau(): Promise<void> {
    if (this.save) {
      const r = await confirmDialog({ title: tr('Nouvelle aventure ?'), text: tr('L’aventure en cours sera remplacée.'), confirm: tr('Recommencer'), danger: true });
      if (r !== 'confirm') return;
    } else if (this.charge.status === 'future') {
      // lot de correction de clôture (audit) : une aventure d'une version plus récente du jeu n'est jamais écrasée sans accord
      const r = await confirmDialog({ title: tr('Remplacer une aventure plus récente ?'), text: tr('Une aventure enregistrée par une version plus récente du jeu est sur ce navigateur. Elle sera mise à l’écart, sans être effacée.'), confirm: tr('Remplacer'), danger: true });
      if (r !== 'confirm') return;
    }
    this.ecran = 'nouveau';
    const input = h('input', { class: 'av-input', type: 'text', maxlength: '24', value: tr('Duelliste'), 'data-key': 'av-name', 'aria-label': tr('Votre nom') }) as HTMLInputElement;
    let apparence: Apparence = { ...APPARENCE_DEFAUT.a };
    // M14 : Promenade libre présélectionnée ; en QA, `?recit=guide`
    let mode: ModeRecit = this.parCarte || (this.params.qa && new URLSearchParams(location.search).get('recit') === 'guide') ? 'guide' : 'libre';
    const nom = () => input.value.trim() || tr('Duelliste');
    // M16 (fiche T1) : une seule Technique au départ, au choix ; Sondage présélectionnée ; en QA, `?technique=Recentrage`
    const qTech = this.params.qa ? new URLSearchParams(location.search).get('technique') : null;
    let technique: TechniqueId = TECHNIQUES_RUE.includes(qTech as TechniqueId) ? qTech as TechniqueId : 'Sondage';
    const go = () => this.commencer(nom(), undefined, apparence, mode, technique);
    const marquerTech = () => boutonsTech.forEach((b, i) => { const oui = TECHNIQUES_RUE[i] === technique; b.setAttribute('aria-pressed', String(oui)); b.classList.toggle('choisi', oui); });
    const boutonsTech = TECHNIQUES_RUE.map((tq) => info(h('button', { class: 'av-nv-tech', type: 'button', 'data-key': `av-tech-${tq}`, onclick: () => { technique = tq; marquerTech(); } }, h('b', null, nomTechnique(tq)), h('span', null, ACCROCHE_TECH[tq] ?? '')), tr('{text} {timing} ; coût : {cost} Insight.', { text: TECHNIQUES[tq].text, timing: TECHNIQUES[tq].timing, cost: TECHNIQUES[tq].cost })));
    marquerTech();
    // retours du test du responsable (2026-11-03 : « fouilli et pas assez epuree », puis « peut etre que le choix du recit doit
    // etre dans un autre panel ») : deux étapes dans le même cadre, le personnage toujours à gauche ; 1. son nom et son
    // apparence, 2. le récit, en deux grandes cartes ; les deux pages occupent la même case, le cadre ne change pas de taille
    const marquerMode = () => boutonsMode.forEach((b, i) => { const oui = (i === 0 ? 'libre' : 'guide') === mode; b.setAttribute('aria-pressed', String(oui)); b.classList.toggle('choisi', oui); });
    const boutonsMode = (['libre', 'guide'] as const).map((m) => info(h('button', { class: 'av-nv-mode', type: 'button', 'data-key': `av-recit-${m}`, onclick: () => { mode = m; marquerMode(); } }, h('b', null, NOM_RECIT[m]), h('span', null, ACCROCHE_RECIT[m])), TEXTE_RECIT[m]));
    marquerMode();
    const apercu = h('div', { class: 'av-nv-apercu', 'aria-hidden': 'true' });
    const zone = h('div', { class: 'av-nv-apparence' });
    void apparencesDisponibles(this.params.qa, new URLSearchParams(location.search).get('sprites')).then((dispo) => {
      zone.replaceChildren(editeurApparence({ valeur: apparence, tenue: 'gris', dispo, apercu, change: (a) => { apparence = a; } }));
    });
    const champNom = h('label', { class: 'av-nv-nom' }, h('span', { class: 'av-label' }, tr('Nom')), input);
    const nomFixe = h('p', { class: 'av-nv-nom-fixe' });
    const etapes = [h('span', null, tr('1 · Personnage')), h('span', null, this.parCarte ? tr('2 · Technique') : tr('2 · Récit'))];
    const page1 = h('div', { class: 'av-nv-page', 'data-etape': '1' },
      h('p', { class: 'av-label' }, tr('Apparence')),
      zone,
      h('div', { class: 'av-actions' }, bouton(tr('Retour'), () => this.titre(), 'av-back'), bouton(tr('Suivant'), () => montrer(2), 'av-suite', true)));
    const page2 = h('div', { class: 'av-nv-page', 'data-etape': '2' },
      ...(this.parCarte ? [] : [
        h('p', { class: 'av-nv-question' }, tr('Comment voulez-vous vivre le récit ?'), pastille(tr('Vous pourrez en changer à tout moment, dans le menu de l’aventure.'))),
        h('div', { class: 'av-nv-modes', 'data-key': 'av-recit-texte' }, ...boutonsMode),
      ]),
      h('p', { class: 'av-nv-question' }, tr('Votre première Technique ?'), pastille(tr('Une seule au départ. L’autre Technique de la rue se gagne contre un premier cadet ; celle de chaque famille, contre son chef.'))),
      h('div', { class: 'av-nv-techs' }, ...boutonsTech),
      h('div', { class: 'av-actions' }, bouton(tr('Retour'), () => montrer(1), 'av-nv-retour'), bouton(tr('Commencer'), go, 'av-start', true)));
    const montrer = (n: 1 | 2) => {
      page1.classList.toggle('cachee', n !== 1);
      page2.classList.toggle('cachee', n !== 2);
      page1.inert = n !== 1;
      page2.inert = n !== 2;
      etapes.forEach((e, i) => e.classList.toggle('actif', i === n - 1));
      champNom.hidden = n !== 1;
      nomFixe.hidden = n !== 2;
      nomFixe.textContent = nom();
      if (n === 1) input.focus();
      else if (this.parCarte) boutonsTech[TECHNIQUES_RUE.indexOf(technique)]?.focus();
      else boutonsMode[mode === 'libre' ? 0 : 1]?.focus();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') montrer(2); });
    this.ecranShell('scr-home av-scr',
      h('section', { class: 'av-titre av-nouveau', 'data-screen': 'av-nouveau' },
        h('p', { class: 'av-nv-sur' }, tr('Nouvelle aventure')),
        info(h('h1', { class: 'av-h1' }, tr('De la populace')), tr('Ni famille ni Signature : seize cartes grises. Le soir du tournoi, le Quai est plein.')),
        h('div', { class: 'av-nv' },
          h('div', { class: 'av-nv-perso' }, apercu, champNom, nomFixe),
          h('div', { class: 'av-nv-reglages' },
            h('p', { class: 'av-nv-etapes', 'aria-hidden': 'true' }, ...etapes),
            h('div', { class: 'av-nv-pages' }, page1, page2)))));
    montrer(1);
    input.select();
  }

  /** Heure de ville : une aventure d'essai au début du chapitre `dep` ; elle remplace l'aventure en cours, après confirmation. */
  private async commencerDepart(dep: Depart, fam: Family): Promise<void> {
    if (this.save) {
      const r = await confirmDialog({ title: tr('Commencer au chapitre {dep} ?', { dep }), text: tr('L’aventure en cours sera remplacée par une aventure d’essai (le jeu standard n’est pas touché).'), confirm: tr('Remplacer'), danger: true });
      if (r !== 'confirm') return;
    }
    this.commencer('Duelliste', (e) => etatDepart(e, dep, fam, new Date().toISOString()));
  }

  private commencer(nom: string, depart?: (e: AventureEtat) => AventureEtat, apparence?: Apparence, mode: ModeRecit = 'libre', technique?: TechniqueId): void {
    if (this.rideau.enCours) return;
    const forced = this.params.qa ? Number(new URLSearchParams(location.search).get('profileSeed')) : NaN;
    const graine = Number.isInteger(forced) && forced > 0 ? forced >>> 0 : (crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now()) >>> 0;
    if (this.charge.status === 'illisible' || this.charge.status === 'future') this.store.ecarter();
    this.save = nouvelleSauvegarde(new Date(), nom, graine, apparence, technique);
    this.charge = { status: 'ok', save: this.save };
    this.save.etat = appliquer(this.save.etat, { type: 'scene', id: 'P1' }, new Date().toISOString()).etat;
    if (depart) this.save.etat = depart(this.save.etat);
    if (mode === 'guide') this.save.recit = 'guide';
    this.zoneVue = null;
    this.objectifVu = null;
    this.persist();
    this.fondre(() => {
      this.detruireVille();
      // M19 : la carte, sauf quand le récit s'ouvre sur une scène (le prologue)
      void this.decisionQuai.then(() => {
        const suite = this.carteCourante() ? this.prochaineSuite() : null;
        if (suite && enchainement(suite) === 'preparation') this.preparation(); else this.entrerVille(true);
      });
    });
  }

  private continuer(): void {
    const s = this.save;
    if (!s) return;
    if (s.duel) { this.reprendreDuel(s.duel); return; }
    // reprise : la ville se relit telle qu'elle était, sans point de décision (un rechargement ne fait pas re-tirer) ;
    // M14 : le Récit guidé reprend à la Préparation, sans construire la ville
    this.fondre(() => { void this.decisionQuai.then(() => { if (this.verrouRecit || this.carteCourante()) this.preparation(); else this.entrerVille(false, undefined, true); }); });
  }

  // ------------------------------------------------------------------ la ville

  private lookJoueur(): string {
    return idJoueur(this.etat.affiliation ?? 'gris', this.save?.profil.apparence);
  }

  private posesDe(id: IlotId): Pose[] {
    // M19 : sur la carte, chacun à sa place de présentation
    if (this.carte && id === this.carte.donnees.zone) return this.carte.donnees.marques.filter((m) => m.apparence).map((m) => ({ id: m.id, apparence: m.apparence, nom: m.nom, at: { ...m.at }, facing: m.facing, repere: null, genre: 'structurante' as const }));
    return this.posesReelles(id);
  }

  /** Les personnes d'un quartier, là où elles se tiennent à pied. */
  private posesReelles(id: IlotId): Pose[] {
    let out = poses(this.save!.directeur, this.etat, id, this.quaiRangs);
    // P5 : le premier émissaire « fend la foule » sur le Quai ; il rejoint sa maison après la scène du choix (P6).
    const e = this.etat;
    if (e.premier && e.affiliation === null && !e.scenes.includes('P6')) {
      const em = emissaire(e.premier);
      if (id === 'quai') {
        // retour du test (2026-11-03) : l'émissaire ne prend plus la place de Kaï ; il s'arrête devant le joueur, côté quai
        out = out.filter((p) => p.apparence !== em.apparence);
        out.push({ id: `emissaire-${e.premier}`, apparence: em.apparence, nom: em.nom, at: { ...EMISSAIRE_ARRIVEE }, facing: 'gauche', repere: '!', genre: 'structurante' });
      } else if (id === em.ilot) out = out.filter((p) => p.apparence !== em.apparence);
    }
    // Kaï, vaincu ou non, reste où il a joué jusqu'au choix de la voie (P6) : la foule lui parle, l'émissaire arrive
    // devant lui (retour du test du 2026-11-03 : il disparaissait, et l'émissaire se tenait déjà à sa place)
    if (id === 'quai' && e.prologue !== null && e.affiliation === null && !e.scenes.includes('P6')) {
      out = out.filter((p) => p.apparence !== KAI_PROLOGUE.apparence);
      out.push({ id: KAI_VAINCU, apparence: KAI_PROLOGUE.apparence, nom: KAI_PROLOGUE.nom, at: KAI_PROLOGUE.at, facing: KAI_PROLOGUE.facing, repere: null, genre: 'ambiance' });
    }
    // M11-A : Kaï surgit (événement fixe) : il quitte sa place de bras droit le temps de la scène
    if (this.rivalScene && this.town?.ilotId() === id) {
      out = out.filter((p) => p.apparence !== 'braise');
      out.push({ id: `rival:${this.rivalScene.id}`, apparence: 'braise', nom: 'Kaï', at: this.rivalScene.at, facing: this.rivalScene.facing, repere: null, genre: 'rival' });
    }
    // La foule du prologue (P4, P5) : passants arrêtés autour du lieu du duel, jusqu'au choix de la voie.
    if (id === 'quai' && this.etat.prologue !== null && this.etat.affiliation === null) {
      for (const f of FOULE) if (!out.some((p) => p.apparence === f.apparence)) out.push({ id: f.id, apparence: f.apparence, nom: f.nom, at: f.at, facing: f.facing, repere: null, genre: 'ambiance' });
    }
    // M16 (fiche C3) : le gardien d'un point de collecte se tient près de sa carte (« ! » tant qu'il n'est pas battu) ;
    // il repart quand la carte est ramassée ; Promenade libre seulement (C5)
    if (!this.guide) for (const p of pointsActifs(e, id)) if (p.gardien && !out.some((x) => x.apparence === p.gardien!.apparence)) out.push({ id: `gardien:${p.id}`, apparence: p.gardien.apparence, nom: p.gardien.nom, at: p.gardien.at, facing: p.gardien.facing, repere: gardienPresent(e, p) ? '!' : null, genre: 'facultative' });
    return out;
  }

  /** M16 : les points de collecte allumés d'un îlot (zones à ramasser) ; aucun en Récit guidé (fiche C5). */
  private tresorsDe(id: IlotId): Array<{ id: string; at: { x: number; z: number }; label: string }> {
    if (this.guide || !this.save) return [];
    return pointsActifs(this.etat, id).map((p) => ({ id: p.id, at: p.at, label: gardienPresent(this.etat, p) ? tr('Approcher de la lueur') : tr('Ramasser la carte') }));
  }

  /** M16 : les cartes qui scintillent, pour toute la ville (la ville montre celles de l'îlot courant). */
  private majTresors(): void {
    // M19 : sur la carte, la lueur est au pied du médaillon (à côté du gardien, quand il y en a un)
    const c = this.carte?.donnees;
    if (c) { this.town?.setTresors(c.marques.filter((m) => m.genre === 'lueur').map((m) => ({ id: m.point ?? m.id, ilot: c.zone, at: { x: m.at.x + (m.apparence ? 1.3 : 0), z: m.at.z } }))); return; }
    this.town?.setTresors(this.guide || !this.save ? [] : pointsActifs(this.etat).map((p) => ({ id: p.id, ilot: p.ilot, at: p.at })));
  }

  /** Point de décision du directeur des rencontres (entrée dans un îlot, retour d'un duel). */
  private decider(id: IlotId): void {
    const r = decider(this.save!.directeur, this.etat, id, this.quaiRangs, { rivalFixe: true });
    this.save!.directeur = r.directeur;
    this.persist();
  }

  private creerVille(reprise = false): void {
    const q = new URLSearchParams(location.search);
    this.host = document.createElement('div');
    this.host.className = 'ville-host demo';
    document.body.insertBefore(this.host, this.d.shellHost);
    this.look = this.lookJoueur();
    // la Grande Cour n'existe que dans la ville en rangs : dans la ville d'aujourd'hui, on repart du Quai ; de même d'un
    // quartier ajouté qui n'est pas (ou plus) ouvert (ADR 028, « Deuxième reprise »)
    const ici = this.save!.ville.ilot;
    if ((!this.quaiRangs && ici === 'cour') || (QUARTIERS_AJOUTES.includes(ici) && !this.ouverts.has(ici))) this.save!.ville = { ilot: 'quai', pos: null };
    const at = this.save!.ville.ilot;
    if (!reprise) this.decider(at);
    if (!webglAvailable()) {
      this.host.remove();
      this.host = null;
      throw new Error('WebGL indisponible');
    }
    this.town = createTown({
      host: this.host, artSeed: this.params.artSeed, camera: 'frontale', player: this.look, ilot: at, spawn: 'arrivee',
      freeze: this.params.freeze, reducedMotion: this.params.reducedMotion,
      sprites: spritePolicy(this.params.qa, q.get('sprites')), decors: decorPolicy(this.params.qa, q.get('decors')), rig: parseRig(q.get('rig')),
      ilotDefOf: (id) => ilotAventure(id, this.posesDe(id), this.quaiRangs, this.ouverts, this.tresorsDe(id)),
      ...(this.quaiRangs ? { decorsManifest: MANIFESTE_RANGS } : {}),
      onInteract: (z) => this.interagir(z),
      onMenu: () => this.menu(),
    });
    this.posesAffichees = this.cle(at);
    const pos = this.save!.ville.pos;
    if (pos && !blocked(this.town.ilot, pos)) this.town.place(pos);
    this.bubble = promptBubble(this.town, () => { const z = this.town?.zone(); if (z) this.interagir(z); }, (z) => z.label);
    this.reperes = repereEcran(this.town, () => this.margesRepere());
    this.guidageVu = null;
    this.majTresors();
  }

  private detruireVille(): void {
    // M11-A : une rencontre forcée ne survit pas à sa ville (jamais de menu bloqué)
    this.force = null;
    this.rivalScene = null;
    this.alerte = null;
    this.cine?.passer();
    this.cine = null;
    this.cadreGarde = false;
    this.sceneBandes = false;
    this.bandesGuide = false;
    this.bandesCine?.replier(true);
    cancelAnimationFrame(this.raf);
    this.town?.dispose();
    this.host?.remove();
    this.bubble?.el.remove();
    this.reperes?.detruire();
    this.town = null;
    this.host = null;
    this.bubble = null;
    this.reperes = null;
    this.guidageVu = null;
  }

  private cacherVille(): void {
    // M11 : pas de cinématique ni de cadre gardé derrière un autre écran (la caméra revient au joueur, sans mouvement)
    const garde = this.cadreGarde || !!this.cine;
    this.cadreGarde = false;
    this.cine?.passer();
    this.fermerDialogue();
    this.fermerModal();
    this.sceneBandes = false;
    this.bandesGuide = false;
    this.bandesCine?.replier(true);
    this.quitterCarte();
    if (garde || this.guide) this.town?.cadrer(null, true);
    // M13 : hors de la ville, le combo du Fanal se tait et la musique sort du focus
    son().musique.source('fanal', null, 0);
    son().musique.focus(false);
    this.recit = false;
    this.bouge = 0;
    this.reperes?.montrer(null);
    if (!this.town || this.host?.hidden) return;
    this.memoriser();
    cancelAnimationFrame(this.raf);
    this.town.setPaused(true);
    this.host!.hidden = true;
    if (this.bubble) this.bubble.el.hidden = true;
  }

  /**
   * Entrée (ou retour) dans la ville ; `spawn` : point d'apparition (devant un personnage) au retour d'un duel ;
   * `reprise` : « Continuer » (la ville se relit sans point de décision, M10-E).
   */
  entrerVille(arrivee: boolean, spawn?: string, reprise = false): void {
    // le Quai (en rangs ou en secours) se décide avant de construire la ville : quelques instants au lancement
    if (!this.quaiDecide) { void this.decisionQuai.then(() => this.entrerVille(arrivee, spawn, reprise)); return; }
    this.quitterCarte();
    this.ecran = 'ville';
    this.d.app.hidden = true;
    this.d.arena()?.setPaused(true);
    // M14 : aucun quartier au repos, le noir reste posé jusqu'à la scène
    this.calme = 0;
    this.villePrete = null;
    if (this.verrouRecit) this.rideau.poser();
    if (this.town && this.look !== this.lookJoueur()) this.detruireVille();
    if (!this.town) {
      try { this.creerVille(reprise); } catch (err) {
        // Sans WebGL (navigateur ou poste qui le refuse), pas de ville : le prototype le dit au lieu de rester bloqué.
        console.warn('Ville indisponible', err);
        this.titre();
        this.toast(tr('Le mode Aventure demande WebGL (la ville ne peut pas s’afficher sur ce poste).'));
        return;
      }
    }
    else {
      if (!reprise) this.decider(this.town.ilotId());
      this.town.setPaused(false);
      this.host!.hidden = false;
      this.rafraichir(spawn);
    }
    if (spawn && this.town) { const sp = this.town.ilot.spawns[spawn]; if (sp) this.town.place(sp, sp.face); }
    if (this.verrouRecit && this.sujets[0]) this.enPlace(this.sujets[0]);
    if (this.verrouRecit && this.cineActives && !this.bandesGuide) { this.bandesGuide = true; this.bandesEcran().prendre(); }
    // M11-A : point de décision du rival (pas à la reprise) ; la vue se réarme sur une image calme
    this.vue.armee = false;
    if (!reprise) this.pointDecision = { retourKai: this.retourKai };
    this.retourKai = false;
    this.hud = this.renderHud();
    this.ecranShell('scr-ville av-ville', this.hud);
    this.bubble!.el.hidden = false;
    cancelAnimationFrame(this.raf);
    son().ambiance(ambianceIlot(this.town?.ilotId() ?? 'quai'));
    let phase = 0;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      // M11-E : un pas à chaque demi-foulée du joueur qui marche
      const w = this.town?.walker();
      if (w?.moving && Math.floor(w.phase * 2) !== Math.floor(phase * 2)) son().jouer('pas');
      phase = w?.phase ?? 0;
      if (!this.dialog && !this.modal && !this.sansMarche) this.bubble?.update(); else this.bubble!.el.hidden = true;
      this.majHud();
      this.tickMonde();
      this.majMusique();
      this.majRepere();
    };
    loop();
    if (this.guide) this.town?.setInputLocked(this.sansMarche);
    if (arrivee && !this.arrivee(this.town?.ilotId() ?? 'quai') && !this.guide) this.carton(tr('Le Quai'), tr('soir de tournoi'));
    // M11 : scènes d'entrée (chef vaincu, titre, carton de chapitre), jamais à la reprise
    if (!reprise && !arrivee) void this.scenesEntree();
    else this.sceneEntree = null;
  }

  private cle(id: IlotId): string {
    return JSON.stringify([...this.posesDe(id).map((p) => [p.id, p.at.x, p.at.z, p.repere]), ...this.tresorsDe(id).map((x) => [x.id, x.label])]);
  }

  /** Les personnages de l'îlot ont changé (progression) : l'îlot est remonté, le joueur reste où il est. */
  private rafraichir(spawn?: string): void {
    const t = this.town;
    if (!t) return;
    const id = t.ilotId();
    const k = this.cle(id);
    if (k !== this.posesAffichees) {
      const pos = { ...t.walker().pos };
      t.goTo(id, 'arrivee');
      if (!spawn && !blocked(t.ilot, pos)) t.place(pos);
      this.posesAffichees = k;
    }
    this.marquer();
  }

  private marquer(): void {
    if (!this.town) return;
    const m: Record<string, '!' | '?' | 'vu' | null> = {};
    // M14 : aucun repère de promenade dans une scène
    if (!this.verrouRecit) for (const p of this.posesDe(this.town.ilotId())) m[p.apparence] = p.repere;
    if (this.alerte) m[this.alerte] = 'vu';
    this.town.setMarkers(m);
    this.majTresors();
  }

  private renderHud(): HTMLElement {
    const t = this.town!;
    const b = (label: string, key: string, run: () => void) => h('button', { class: 'ville-btn', type: 'button', 'data-key': key, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); run(); } }, label);
    return h('div', { class: 'ville-hud av-hud' },
      h('div', { class: 'av-cartouche' },
        h('div', { class: 'ville-place' }, h('b', { 'data-key': 'ville-place' }, capital(t.ilot.name))),
        h('div', { class: 'av-hud-ligne' }, h('span', { class: 'av-chapitre', 'data-key': 'av-chapitre' }), h('span', { class: 'av-statut', 'data-key': 'av-statut' })),
        h('div', { class: 'ville-objective', 'data-key': 'ville-objective' }, objectif(this.etat, this.guide)),
        h('div', { class: 'av-lueurs', 'data-key': 'av-lueurs', hidden: true })),
      h('div', { class: 'ville-tools' }, b(tr('Journal'), 'av-journal', () => this.journal()), b(tr('Deck'), 'av-deck', () => this.collection()), h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-menu', onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); this.menu(); } }, tr('Menu'), h('kbd', null, tr('Échap')))),
      h('div', { class: 'av-qa-decor', 'data-key': 'av-qa-decor', hidden: true }));
  }

  private majHud(): void {
    // M16 : les cartes qui scintillent dans ce quartier (Promenade libre)
    const lu = this.hud?.querySelector<HTMLElement>('[data-key="av-lueurs"]');
    if (lu && this.town) {
      const n = this.guide ? 0 : pointsActifs(this.etat, this.town.ilotId()).length;
      const txt = n ? `✦ ${n === 1 ? tr('Une carte scintille dans ce quartier') : tr('{n} cartes scintillent dans ce quartier', { n })}` : '';
      if (lu.textContent !== txt) { lu.textContent = txt; lu.hidden = !n; }
    }
    const o = this.hud?.querySelector<HTMLElement>('[data-key="ville-objective"]');
    const txt = objectif(this.etat, this.guide);
    if (o && o.textContent !== txt) o.textContent = txt;
    const pl = this.hud?.querySelector<HTMLElement>('[data-key="ville-place"]');
    const n = capital(this.town?.ilot.name ?? '');
    if (pl && pl.textContent !== n) pl.textContent = n;
    // QA (`?qa=1`) : un décor ou des personnages en images non approuvées sont signalés à l'image (ADR 027, 028).
    const qa = this.hud?.querySelector<HTMLElement>('[data-key="av-qa-decor"]');
    if (qa && this.town && this.params.qa) {
      const dr = this.town.decorReport();
      const sr = this.town.externalReport();
      const txt = dr.world === 'diorama' && dr.unapproved.length ? tr('QA : décor en images NON APPROUVÉES ({length} plans) — hors QA, décor par code', { length: dr.unapproved.length }) : '';
      const txt2 = sr.unapproved?.length ? tr(' · personnages : feuilles non approuvées ({length})', { length: sr.unapproved.length }) : '';
      const all = txt ? txt + txt2 : txt2 ? `QA : ${txt2.slice(3)}` : '';
      if (qa.textContent !== all) { qa.textContent = all; qa.hidden = !all; }
    }
    const st = this.hud?.querySelector<HTMLElement>('[data-key="av-statut"]');
    const e = this.etat;
    const s = e.affiliation ? tr('Voie {de}', { de: de(e.affiliation) }) : tr('Sans famille');
    if (st && st.textContent !== s) {
      st.innerHTML = `${e.affiliation ? emblemSvg(e.affiliation, 15) : ''}<span>${s}</span>`;
      st.className = `av-statut${e.affiliation ? ` fam-${e.affiliation}` : ''}`;
    }
    const chap = this.hud?.querySelector<HTMLElement>('[data-key="av-chapitre"]');
    const chapTxt = CHAPITRE[chapitreDetaille(e)];
    if (chap && chap.textContent !== chapTxt) chap.textContent = chapTxt;
    // M14 : pas de HUD tant que la trame a une suite, la ville n'est qu'un décor de scène
    const cache = this.verrouRecit;
    if (this.hud && this.hud.hidden !== cache) this.hud.hidden = cache;
  }

  /**
   * Passe 240 : le repère d'objectif (Promenade libre seulement). Il se tait pendant un dialogue, une fenêtre (menu, deck,
   * journal), une cinématique, une rencontre forcée, un voyage, le rideau noir et hors de la ville (duel, Préparation) ; il se
   * coupe dans le menu. Le guidage n'est recalculé que si l'aventure, le directeur ou le quartier ont changé.
   */
  private majRepere(): void {
    const r = this.reperes;
    const t = this.town;
    if (!r || !t || !this.save) return;
    const actif = this.repereAffiche && !this.guide && this.ecran === 'ville' && !this.dialog && !this.modal && !this.cine && !this.force && !this.enVoyage
      && !this.rideau.enCours && !this.host?.hidden && !this.hud?.hidden && !document.querySelector('.ville-card');
    if (!actif) { r.montrer(null); return; }
    const ilot = t.ilotId();
    const vu = this.guidageVu;
    if (!vu || vu.etat !== this.save.etat || vu.directeur !== this.save.directeur || vu.ilot !== ilot) {
      this.guidageVu = { etat: this.save.etat, directeur: this.save.directeur, ilot, g: this.calculerGuidage(ilot) };
    }
    r.montrer(this.guidageVu?.g?.reperes ?? null);
    r.maj();
  }

  /** Le guidage du quartier courant : la cible de l'étape, ou le passage vers son quartier (`repereObjectif.ts`). */
  private calculerGuidage(ici: IlotId): Guidage | null {
    return guidage(this.etat, {
      ici, ilots: this.ilotsRecit, quaiRangs: this.quaiRangs, kai: this.mondeActif,
      posesDe: (id) => this.posesDe(id),
      zonesDe: (id) => (id === ici && this.town ? this.town.ilot.zones : ilotBase(id, this.quaiRangs, this.ouverts).ilot.zones),
      sortiesDe: (id) => ilotBase(id, this.quaiRangs, this.ouverts).exits,
      nomDe: (id) => nomIlot(id, this.quaiRangs, this.ouverts),
    });
  }

  /** Le cadre utile des repères : sous le cartouche (sa hauteur suit l'objectif), à distance des bords. */
  private margesRepere(): { haut: number; bas: number; gauche: number; droite: number } {
    const c = this.hud?.querySelector<HTMLElement>('.av-cartouche')?.getBoundingClientRect();
    const k = Math.min(1.5, Math.max(1, window.innerWidth / 1280));
    return { haut: Math.max(96, (c?.bottom ?? 0) + 28 * k), bas: 64 * k, gauche: 56 * k, droite: 56 * k };
  }

  /** Carton de lieu ; `court` (Récit guidé) : il ouvre la scène, qui l'attend (`tickMonde`). */
  private carton(lieu: string, moment: string, court = false): void {
    const card = h('div', { class: `ville-card fondu${court ? ' court' : ''}`, 'aria-hidden': 'true' }, h('b', null, lieu), h('span', null, moment));
    document.body.append(card);
    const duree = this.sansMouvement ? (court ? 700 : 1200) : (court ? 1300 : 3200);
    setTimeout(() => card.remove(), duree);
  }

  private voyager(to: IlotId, spawn: string, guide = false): void {
    if (this.rideau.enCours) return;
    const town = this.town!;
    town.setInputLocked(true);
    this.enVoyage = true;
    son().jouer('voyage');
    // M11 : une première visite (une sauvegarde d'avant les cinématiques n'en rejoue pas une déjà faite)
    const premiere = !this.etat.visites.includes(to);
    const swap = () => {
      const memeIlot = town.ilotId() === to;
      if (memeIlot) {
        // M14 : le Récit guidé peut rester dans le quartier
        this.rafraichir();
        const sp = town.ilot.spawns[spawn];
        if (sp) town.place(sp, sp.face);
      } else {
        this.decider(to);
        town.goTo(to, spawn);
        this.posesAffichees = this.cle(to);
        this.marquer();
      }
      this.villePrete = null;
      // M14 : la scène finie restait cadrée jusqu'au noir ; la suivante repart du joueur
      if (guide) { this.cadreGarde = false; town.cadrer(null, true); }
      if (this.sujetVoyage) this.enPlace(this.sujetVoyage);
      this.sujetVoyage = null;
      this.save!.ville = { ilot: to, pos: { ...town.walker().pos } };
      this.faire({ type: 'visite', lieu: to });
      town.setInputLocked(this.sansMarche);
      this.enVoyage = false;
      son().ambiance(ambianceIlot(to));
      this.vue.armee = false;
      this.pointDecision = { retourKai: false };
      // M11 : première arrivée dans ce quartier, sous le fondu (le premier plan est coupé avant qu'il se lève)
      const lieuJoue = premiere && this.arrivee(to);
      if (guide && !memeIlot && !lieuJoue) this.carton(capital(town.ilot.name), LIGNES_LIEU[to], true);
    };
    this.fondre(swap, guide ? FONDUS.fermer : FONDUS.voyage);
  }

  // ------------------------------------------------------------------ M11 : cinématiques runtime (docs/m11/07_CINEMATIQUES.md)

  /** Cinématiques jouées ? Permises par l'adresse (en QA, seulement avec `?cine=1`) et pas coupées dans le menu. */
  private get cineActives(): boolean { return cinePermise(location.search) && lireCine(stockageLocal()); }

  /** Joue une cinématique sur la ville (le monde attend pendant ce temps) ; résolu à la fin. */
  private async jouerCine(o: { bandes: boolean; garder?: boolean; carton?: { lieu: string; ligne: string } }, plans: Parameters<Cinema['jouer']>[0], avant?: Promise<void>): Promise<void> {
    const t = this.town;
    if (!t) return;
    this.cine?.passer();
    const lent = this.params.qa ? Number(new URLSearchParams(location.search).get('cineLent')) : NaN;
    // M14 : le dernier cadre reste à l'écran jusqu'au noir
    const garder = o.garder ?? this.verrouRecit;
    const c = new Cinema(t, { fige: this.params.freeze, reduit: this.params.reducedMotion, ...(Number.isFinite(lent) && lent > 0 ? { lent } : {}), ...o, garder, bandes: o.bandes ? this.bandesEcran() : null, fondu: this.fonduCinema() });
    this.cine = c;
    t.setInputLocked(true);
    try {
      // le quartier montré (feuilles et décor prêts) avant le premier plan ; une cinématique passée entre-temps ne joue rien
      if (avant) await avant;
      if (!c.passe && this.town === t) await c.jouer(plans);
    } finally {
      if (this.cine === c) this.cine = null;
      if (this.town === t) {
        // le dernier cadre est gardé pour le dialogue qui suit ; la ville cachée entre-temps : caméra rendue au joueur
        if (garder && this.ecran === 'ville' && !this.host?.hidden) this.cadreGarde = true;
        else if (garder) t.cadrer(null, true);
        if (!this.dialog && !this.modal && !this.force) t.setInputLocked(this.sansMarche);
      }
    }
  }

  /**
   * Première arrivée dans un quartier (une fois par aventure, mémoire `cinematiques`) : travelling le long du premier rang
   * jusqu'au joueur, carton du lieu. Faux si elle n'est pas jouée (déjà vue, coupée, ou en QA sans `?cine=1`).
   */
  private arrivee(id: IlotId): boolean {
    const t = this.town;
    const s = this.save;
    if (!t || !s || !this.cineActives || !arriveeAJouer(id, s.cinematiques)) return false;
    s.cinematiques = [...(s.cinematiques ?? []), `lieu-${id}`];
    this.persist();
    void this.jouerCine({ bandes: true, carton: { lieu: capital(t.ilot.name), ligne: LIGNES_LIEU[id] } }, (this.verrouRecit ? plansArriveeRecit : plansArrivee)(t.walker().pos, t.cameraParams()), t.ready());
    return true;
  }

  private bandesEcran(): Bandes {
    this.bandesCine ??= new Bandes(this.sansMouvement);
    return this.bandesCine;
  }

  /** Le rideau prêté à une cinématique : une coupe, ou « Passer », dans une image visible. */
  private fonduCinema(): FonduCinema {
    return {
      noir: () => this.rideau.noir,
      fermer: (ms) => new Promise<void>((res) => {
        this.plonge = true;
        if (this.rideau.enCours) setTimeout(res, ms); else this.rideau.fermer(res, ms);
      }),
      ouvrir: () => { this.plonge = false; this.rideau.ouvrir(FONDUS.coupeOuvrir); },
      relacher: () => { this.plonge = false; },
    };
  }

  /** Une scène du récit, une fois par aventure : vrai si elle est à jouer (cinématiques actives, pas encore vue) ; mémorisée. */
  private scene(id: CinematiqueId): boolean {
    const s = this.save;
    if (!s || !this.town || !this.cineActives || !aJouer(id, s.cinematiques)) return false;
    s.cinematiques = [...(s.cinematiques ?? []), id];
    this.persist();
    // M13 : une scène du récit prend la musique du récit (contrat 2, §3) ; un carton de chapitre a son jingle
    if (id !== 'rival' && id !== 'guetteur') { this.recit = true; this.recitVu = performance.now(); }
    if (id.startsWith('chapitre-')) son().musique.jingle('chapitre');
    return true;
  }

  /**
   * M13 : la musique de la ville, redite à chaque image (le chef ne fait rien si rien ne change) : la version du quartier
   * arrangée selon le chapitre (la ville qui grandit), le récit pendant une scène, le focus sous un dialogue ou un écran,
   * le combo du Fanal selon la distance du joueur à sa porte.
   */
  private majMusique(): void {
    if (this.ecran !== 'ville' || !this.town) return;
    const m = son().musique;
    const actif = !!this.cine || !!this.dialog;
    // M14 : en Récit guidé, tout est scène : une seule musique, sans changer de morceau à chaque quartier
    const scene = this.recit || this.verrouRecit;
    if (this.recit && actif) this.recitVu = performance.now();
    // une scène se termine quand ni cinématique ni dialogue ne l'a tenue depuis une seconde et demie (entre deux plans)
    if (this.recit && !actif && performance.now() - this.recitVu > 1500) this.recit = false;
    const ilot = this.town.ilotId();
    const maintenant = performance.now();
    if (!this.bouge || this.town.walker().moving || this.dialog || this.modal || this.cine) this.bouge = maintenant;
    const repos = maintenant - this.bouge > REPOS_VILLE_S * 1000;
    // Kaï qui surgit : son thème entre (la rythmique seule), et continue dans le duel qui suit sans recommencer
    const kai = this.force?.kind === 'rival';
    m.vouloir(kai ? { version: 'V-1', couches: { melodie: 0, tension: 0, cuivres: 0 } } : scene ? { version: 'I-3' } : consigneVille(ilot, numeroChapitre(chapitreDetaille(this.etat)), repos));
    m.focus((!!this.dialog && !scene && !this.sansFocus) || !!this.modal);
    // le combo du Fanal joue sur sa propre piste : jamais sous une scène ni sous un dialogue, deux morceaux s'y chevaucheraient
    const x = scene || this.dialog ? null : proximiteFanal(ilot, this.town.walker().pos);
    m.source('fanal', x === null ? null : 'I-2', x ?? 0);
  }

  /** Position d'un personnage de l'îlot courant (identifiant de personnalité), ou null. */
  private ou(apparence: string): Vec2 | null { return this.town?.npcAt(apparence) ?? null; }

  /**
   * À l'entrée en ville (pas à la reprise) : la scène en attente (chef vaincu, titre), puis le carton du chapitre s'il a
   * changé ; le monde attend pendant ce temps (un point de décision de Kaï se joue ensuite).
   */
  private async scenesEntree(): Promise<void> {
    const sc = this.sceneEntree;
    this.sceneEntree = null;
    if (sc) await sc();
    const t = this.town;
    const ch = this.save ? chapitreDetaille(this.etat) : null;
    if (!t || !ch || !estChapitreCarton(ch) || this.dialog || this.modal || this.force || !this.scene(`chapitre-${ch}`)) return;
    const c = CARTONS_CHAPITRE[ch];
    // M14 : en Récit guidé, le chapitre s'annonce sur le noir, comme au théâtre
    if (this.verrouRecit) {
      await new Promise<void>((res) => this.rideau.fermer(res));
      this.carton(c.titre, c.ligne);
      return;
    }
    await this.jouerCine({ bandes: true, carton: { lieu: c.titre, ligne: c.ligne } }, plansChapitre(t.walker().pos, t.cameraParams()), t.ready());
  }

  // ------------------------------------------------------------------ M11-A : rencontres en vue, rival en événements fixes

  /**
   * À chaque image de la ville : le point de décision du rival (s'il en attend un), puis la vue des guetteurs (front
   * montant). Rien pendant un dialogue, une fenêtre, un fondu ou une rencontre forcée (contrats 1 et 2).
   */
  private tickMonde(): void {
    const t = this.town;
    if (this.bandesGuide && !this.verrouRecit) { this.bandesGuide = false; this.bandesCine?.rendre(); }
    // M14 : la scène vide le plateau (le prologue garde sa foule, le titre aussi)
    if (this.save) t?.plateau(!this.verrouRecit ? null : this.etat.affiliation === null || this.etat.competitions.championnat.titre ? 'tous' : this.sujets);
    if (!this.verrouRecit && !this.enVoyage) this.leverSurVille();
    if (this.guide) {
      // M14 : ni rencontre forcée, ni Kaï au hasard : tout passe par les séquences ; la scène attend la fin de la transition
      this.pointDecision = null;
      this.vue.armee = false;
      if (this.apresTransition && this.ecran === 'ville' && !this.dialog && !this.modal && !this.force && !this.enVoyage && !this.cine && !document.querySelector('.ville-card')) {
        const scene = this.apresTransition;
        this.apresTransition = null;
        // le cadre de la cinématique d'arrivée n'est pas celui de la scène
        this.cadreGarde = false;
        scene();
      }
      // une fenêtre de leçon (hors de `dialog` et `modal`) est une scène aussi : sinon la carte passait dessous et le duel se perdait
      const enScene = !!(this.dialog || this.modal || this.force || this.cine || document.querySelector('.lecon-dialog'));
      // une cinématique d'arrivée se joue à l'image, pas sous le noir ; un carton tient le noir
      const enRoute = this.enVoyage || (!!this.apresTransition && !this.cine) || !!document.querySelector('.ville-card');
      if (enScene && !enRoute) this.leverSurVille();
      if (enScene || enRoute || this.rideau.enCours || this.ecran !== 'ville' || (!this.verrouRecit && !this.carteApresTitre)) { this.calme = 0; return; }
      // quelques images calmes (`entrerVille` tourne une fois avant d'ouvrir ses scènes), et le dernier cadre respire avant le noir
      if (++this.calme === 1) this.calmeDepuis = performance.now();
      const attente = this.rideau.noir || this.sansMouvement ? 0 : FONDUS.respiration;
      if (this.calme >= 3 && performance.now() - this.calmeDepuis >= attente) { this.calme = 0; this.finDeScene(); }
      return;
    }
    if (!this.mondeActif) { this.pointDecision = null; return; }
    if (this.ecran !== 'ville' || !t || !this.save || this.dialog || this.modal || this.force || this.enVoyage || this.cine) { this.vue.armee = false; return; }
    if (this.pointDecision) {
      const pd = this.pointDecision;
      this.pointDecision = null;
      const k = evenementRival(this.etat, t.ilotId(), this.quaiRangs, pd.retourKai);
      if (k) { void this.surgirRival(k); return; }
      this.vue.armee = false;
    }
    // temps figé : chacun regarde devant lui (images et parcours de QA déterministes)
    const ms = this.params.freeze ? 0 : performance.now();
    const gs = guetteursActifs(this.save.directeur, this.etat, this.posesDe(t.ilotId())).map((g) => ({ ...g, facing: regardDe(g.id, g.facing, ms) }));
    for (const g of gs) if (TOURNENT_LA_TETE.has(g.id)) t.tournerNpc(g.apparence, g.facing);
    const r = detecter(t.ilot, gs, t.walker().pos, this.vue.armee ? this.vue.dedans : new Set(gs.map((g) => g.id)));
    this.vue = { armee: true, dedans: r.dedans };
    if (r.repere) void this.repere(r.repere);
  }

  /**
   * Rencontres forcées actives ? Toujours dans le jeu ; en QA (`?qa=1`) seulement avec `?vue=1`, pour que les parcours
   * automatisés d'avant M11 restent déterministes (aucun duel imposé pendant qu'ils marchent).
   */
  private get mondeActif(): boolean { return !this.params.qa || new URLSearchParams(location.search).get('vue') === '1'; }

  /** Pause de la bulle « ! » ; en QA, `?vuePause=<ms>` la prolonge (captures de la bulle en rendu logiciel). */
  private pauseAlerte(ms: number): number {
    const q = this.params.qa ? Number(new URLSearchParams(location.search).get('vuePause')) : NaN;
    return Number.isFinite(q) && q > 0 ? q : ms;
  }

  private attendre(ms: number): Promise<void> {
    // une pause, pas une animation : gardée avec le mouvement réduit (la bulle « ! » reste lisible), pas en temps figé
    return this.params.freeze || ms <= 0 ? Promise.resolve() : new Promise((res) => setTimeout(res, ms));
  }

  /** Un guetteur repère le joueur : « ! », il vient, il défie (duel forcé ; contrat 1, §4). */
  private async repere(p: Pose): Promise<void> {
    const t = this.town!;
    this.force = { kind: 'vue', id: p.id, apparence: p.apparence };
    t.setInputLocked(true);
    this.alerte = p.apparence;
    this.marquer();
    son().jouer('repere');
    await this.attendre(this.pauseAlerte(450));
    if (this.town !== t || this.force?.id !== p.id) return;
    const joueur = { ...t.walker().pos };
    const to = pointApproche(t.ilot, p.at, joueur);
    t.place(joueur, regardVers(joueur, to));
    const marche = () => t.walkNpc(p.apparence, to, 1.6, regardVers(to, joueur));
    // M11 : plan court sur les deux personnages pendant qu'il vient (sans bandes) ; le dialogue s'ouvre sur ce cadre
    if (this.cineActives) await this.jouerCine({ bandes: false, garder: true }, plansGuetteur(to, joueur).map((pl) => ({ ...pl, action: marche, finir: () => { void t.walkNpc(p.apparence, to, 1000, regardVers(to, joueur)); } })));
    else await marche();
    if (this.town !== t || this.force?.id !== p.id) return;
    this.alerte = null;
    this.marquer();
    const r = rencontreDef(p.id)!;
    this.dire(capital(r.nom), this.ligneVue(p.id), [
      { label: tr('Relever le défi'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelFacultatif(p.id, this.etat, this.prochaineGraine(), this.save!.historique), true) },
    ], r.apparence, true);
  }

  /** Kaï surgit (événement fixe, contrat 2, §3) : il apparaît à 3,5 m, court au joueur, défie (ou, K6, tend la main). */
  private async surgirRival(k: EvenementRival): Promise<void> {
    const t = this.town!;
    const joueur = { ...t.walker().pos };
    const sp = t.ilot.spawns.arrivee!;
    const at = pointSurgissement(t.ilot, joueur) ?? { x: sp.x, z: sp.z };
    this.force = { kind: 'rival', id: k.id, apparence: 'braise' };
    this.rivalScene = { id: k.id, at, facing: regardVers(at, joueur) };
    this.rafraichir();
    t.place(joueur, regardVers(joueur, at));
    t.setInputLocked(true);
    this.alerte = 'braise';
    this.marquer();
    son().jouer('rival');
    const to = pointApproche(t.ilot, at, joueur);
    if (this.cineActives) {
      // M11 : la caméra se porte sur Kaï pendant la bulle « ! », puis prend les deux personnages pendant qu'il court
      const [point, duo] = plansRival(at, to, joueur, this.pauseAlerte(DUREES.rivalPoint));
      await this.jouerCine({ bandes: true, garder: true }, [point!, {
        ...duo!, action: () => t.walkNpc('braise', to, 3.2, regardVers(to, joueur)), finir: () => { void t.walkNpc('braise', to, 1000, regardVers(to, joueur)); },
      }]);
    } else {
      await this.attendre(this.pauseAlerte(500));
      if (this.town !== t || this.force?.id !== k.id) return;
      await t.walkNpc('braise', to, 3.2, regardVers(to, joueur));
    }
    if (this.town !== t || this.force?.id !== k.id) return;
    this.alerte = null;
    this.marquer();
    if (!k.duel) {
      this.dire(tr('Kaï, la Braise du quai'), this.ligneRival(k.id), [{ label: tr('Fermer'), key: 'dlg-close', primary: true, run: () => {
        this.faire({ type: 'rival', id: k.id, issue: 'scene' });
        this.force = null;
        this.rivalScene = null;
        this.fermerDialogue();
      } }], 'braise', true);
      return;
    }
    this.dire(tr('Kaï — {titre}', { titre: k.titre }), this.ligneRival(k.id), [
      { label: tr('Relever le défi'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelRival(k.id, this.etat, this.prochaineGraine()), true) },
    ], 'braise', true);
  }

  /**
   * M11-C : une réplique du catalogue (`repliques.ts`) pour ce locuteur et ce moment, selon les faits publics (chapitre,
   * voie, tempérament, duels joués contre lui) ; jamais deux fois de suite la même (mémoire `dialogues` de la sauvegarde).
   */
  replique(locuteur: string, moment: Moment, secours = '', evenement?: KId): string {
    const s = this.save!;
    const e = this.etat;
    const kai = locuteur === 'kai';
    // les compétitions sont notées `epreuve:<Famille>` dans l'historique ; leur locuteur, `epreuve-<Famille>`
    const rencontreId = locuteur.replace(/^(epreuve|joute)-/, '$1:');
    const histo = s.historique.filter((h) => (kai ? h.rencontre === 'rival-kai' || h.rencontre.startsWith('rival:') || h.rencontre === 'prologue' || h.rencontre === 'brasDroit-Cendre' : h.rencontre === rencontreId));
    const vus = s.directeur.vus?.[locuteur];
    const c: Contexte = {
      moment, chapitre: chapitreDetaille(e), voie: e.affiliation,
      temperament: temperamentDe(locuteur, e, s.historique) ?? (locuteur.startsWith('rumeur') || locuteur === 'heraut' ? null : temperamentParole(locuteur, e, s.historique)),
      joues: histo.filter((h) => h.issue !== 'abandon').length,
      victoires: histo.filter((h) => h.issue === 'victoire').length,
      defaites: histo.filter((h) => h.issue === 'defaite').length,
      dernier: vus?.issue ?? histo[histo.length - 1]?.issue ?? null,
      chefs: FAMILIES.filter((f) => e.familles[f] === 'chef').length,
      cheffe: !!e.affiliation && cheffe(e.affiliation),
      ...(this.town ? { ilot: this.town.ilotId() } : {}),
      ...(evenement ? { evenement } : {}),
    };
    const r = choisir(locuteur, c, s.dialogues ?? memoireVide(), s.profil.graine);
    if (!r) return secours;
    s.dialogues = r.memo;
    this.persist();
    return r.texte;
  }

  /** Réplique d'ouverture d'un duel forcé par un guetteur (catalogue, moment « vue »). */
  private ligneVue(id: string): string {
    return this.replique(id, 'vue', tr('« Hé, toi ! Nos regards se sont croisés : chez nous, ça veut dire une partie. »'));
  }

  /** Réplique d'un événement fixe du rival (catalogue, moment « rival »). */
  private ligneRival(id: KId): string {
    // lot de correction de clôture : chaque événement parle avec ses répliques, même rejoué dans un autre chapitre
    return this.replique('kai', 'rival', tr('« On se retrouve. Un duel ? »'), id);
  }

  /** QA : pose un PNJ facultatif dans l'îlot courant, à sa première place de cet îlot (parcours déterministe). */
  qaGuetteur(id: string): boolean {
    if (!this.params.qa || !this.town || !this.save) return false;
    const r = rencontreDef(id);
    const il = this.town.ilotId();
    const place = r ? r.lieux.findIndex((l) => l.ilot === il && (this.quaiRangs || !l.rangs)) : -1;
    if (!r || place < 0) return false;
    const d = structuredClone(this.save.directeur);
    d.actives[il] = [{ id, place }];
    d.partants = (d.partants ?? []).filter((x) => x !== id);
    this.save.directeur = d;
    this.persist();
    this.rafraichir();
    return true;
  }

  /** QA : état de la vue (guetteurs, ceux qui voient le joueur, rencontre forcée). */
  qaVue(): { guetteurs: Array<{ id: string; at: Vec2; facing: Facing }>; dedans: string[]; armee: boolean; force: AventureApp['force']; rival: string | null } {
    const t = this.town;
    const gs = t && this.save ? guetteursActifs(this.save.directeur, this.etat, this.posesDe(t.ilotId())) : [];
    return { guetteurs: gs.map((g) => ({ id: g.id, at: g.at, facing: g.facing })), dedans: [...this.vue.dedans], armee: this.vue.armee, force: this.force, rival: this.rivalScene?.id ?? null };
  }

  // ------------------------------------------------------------------ M14 : le Récit guidé (docs/m14/01_RECIT_GUIDE.md)

  private get guide(): boolean { return !!this.save && (this.parCarte || this.save.recit === 'guide'); }

  /** Quartiers ouverts dans cette ville (la ville d'aujourd'hui n'a ni Grande Cour ni quartiers ajoutés). */
  private get ilotsRecit(): IlotId[] {
    return ILOTS_RECIT.filter((id) => (this.quaiRangs || id !== 'cour') && (!QUARTIERS_AJOUTES.includes(id) || this.ouverts.has(id)));
  }

  private prochaineSuite(): ReturnType<typeof suiteRecit> {
    return suiteRecit(this.etat, { ilots: this.ilotsRecit, ici: this.town?.ilotId() ?? 'quai', quaiRangs: this.quaiRangs, dernier: this.save?.historique.at(-1)?.rencontre });
  }

  /** M19 : la trame finie, la carte reste l'écran du Récit guidé (la Promenade libre se choisit au menu). */
  private get carteApresTitre(): boolean { return this.parCarte && !!this.save && this.prochaineSuite() === null; }

  /** On ne marche ni pendant une scène, ni quand la carte mène. */
  private get sansMarche(): boolean { return this.verrouRecit || this.carteApresTitre; }

  /** La ville n'est qu'un décor tant que la trame a une suite ; après le titre, elle se parcourt de nouveau. */
  private get verrouRecit(): boolean { return this.guide && this.prochaineSuite() !== null; }

  /** Change d'écran sous le noir : le rideau se ferme, `puis` monte la suite, qui lèvera le rideau quand elle sera prête ; sans mouvement, d'un coup (le Récit guidé garde son noir). */
  private fondre(puis: () => void, ms?: number): void {
    if (this.sansMouvement && !this.verrouRecit) { puis(); return; }
    this.rideau.fermer(puis, ms);
  }

  /** Lève le noir sur la ville quand l'image est prête : quartier chargé, premier plan d'une cinématique posé. */
  private leverSurVille(): void {
    const t = this.town;
    if (!t || this.ecran !== 'ville' || !this.rideau.noir || this.plonge || (this.cine && this.cine.etape < 0)) return;
    if (this.villePrete === t) { this.rideau.ouvrir(this.guide ? FONDUS.ouvrir : FONDUS.voyageOuvrir); return; }
    if (this.attenteVille) return;
    this.attenteVille = true;
    // un quartier qui tarde ne laisse pas le joueur dans le noir
    void Promise.race([t.ready(), new Promise((res) => setTimeout(res, 3000))]).then(() => { this.attenteVille = false; this.villePrete = t; });
  }

  /** Une scène vient de finir : la suivante s'enchaîne, ou, avant un duel de la trame, la Préparation (contrat, §4). */
  private finDeScene(): void {
    const s = this.prochaineSuite();
    if (!s) { if (this.carteApresTitre) this.fondre(() => this.preparation()); return; }
    const cle = cleSuite(s);
    if (enchainement(s) === 'scene' && this.enchaine !== cle) { this.enchaine = cle; this.suite(); return; }
    this.fondre(() => this.preparation());
  }

  /** Quitte la Préparation : le noir, la ville remontée derrière lui, puis la scène. */
  private leverRideau(scene: () => void = () => this.suite()): void {
    if (this.rideau.enCours || this.modal || this.dialog) return;
    this.fondre(() => { void this.decisionQuai.then(() => { this.entrerVille(false, undefined, true); scene(); }); });
  }

  /** La suite, sortie du noir : Kaï s'il est dû, sinon l'étape de la trame, ou la personne choisie à la Préparation. */
  private suite(choisi?: string): void {
    if (!this.guide || !this.town || this.dialog || this.modal || this.force || this.cine || this.enVoyage || this.apresTransition) return;
    const s = this.prochaineSuite();
    if (!s) return;
    this.sujets = [];
    if ('rival' in s) { this.sujets = ['braise']; return this.transition(s.rival.ilot, 'arrivee', () => void this.surgirRival(s.rival.k)); }
    if (choisi) return this.rejoindre(choisi);
    this.etape(s.etape);
  }

  /** La Préparation, entre deux séquences (contrat, §4 bis) : ce qui attend, les joueurs de rue, le deck et les réglages, sans la ville. */
  private preparation(): void {
    const carte = this.carteCourante();
    if (carte) { this.montrerCarte(carte); return; }
    this.deLaCarte = null;
    this.cacherVille();
    this.ecran = 'preparation';
    this.d.app.hidden = true;
    document.querySelector('.ville-card')?.remove();
    son().ambiance(null);
    son().musique.vouloir({ version: 'I-3' });
    const s = this.save!;
    const e = this.etat;
    const joueurs = joueursDeRue(s.directeur, e, this.ilotsRecit, this.quaiRangs);
    const fam = e.affiliation;
    // le titre du chapitre en deux temps : « Chapitre II » en grand, « les trois voies » dessous
    const [chap, ...arc] = CHAPITRE[chapitreDetaille(e)].split(', ');
    const outil = (label: string, key: string, icone: string, run: () => void) => h('button', { class: 'ville-btn av-prepa-outil', type: 'button', 'data-key': key, onclick: run },
      h('span', { class: 'av-prepa-icone', 'aria-hidden': 'true', html: icone }), label);
    this.ecranShell('av-scr av-preparation',
      h('section', { class: `av-prepa${fam ? ` fam-${fam}` : ''}`, 'data-screen': 'av-prepa', 'data-key': 'av-prepa', 'aria-labelledby': 'av-prepa-t', style: `--fond: url("${FOND_PREPA[this.ilotDeLaSuite()]}")` },
        // fond d'ambiance : les façades éclairées du quartier où se joue la suite (images du jeu, assombries par CSS)
        h('div', { class: 'av-prepa-fond', 'aria-hidden': 'true' }),
        h('header', { class: 'av-prepa-tete' },
          h('div', { class: 'av-prepa-titres' },
            h('span', { class: 'av-prepa-sur' }, tr('Préparation')),
            h('h1', { id: 'av-prepa-t' }, chap!, arc.length ? h('span', { class: 'av-prepa-arc' }, capital(arc.join(', '))) : null)),
          h('div', { class: 'av-prepa-etat', 'data-key': 'av-prepa-etat' },
            fam
              ? h('span', { class: `av-chip fam-${fam}` }, h('span', { class: 'av-chip-embleme', 'aria-hidden': 'true', html: emblemSvg(fam, 18) }), tr('Voie {de}', { de: de(fam) }))
              : h('span', { class: 'av-chip' }, tr('Sans famille')),
            h('span', { class: 'av-chip' }, h('b', null, String(pvJoueur(e.combats))), ' ', tr('PV')))),
        h('div', { class: `av-prepa-grille${fam ? '' : ' seule'}` },
          this.aSuivre(),
          fam ? h('div', { class: 'av-prepa-rues' },
            h('div', { class: 'av-prepa-rues-tete' },
              h('h3', null, tr('Joueurs de rue')),
              joueurs.length ? h('span', { class: 'av-prepa-compte' }, joueurs.length > 1 ? tr('{length} vous attendent', { length: joueurs.length }) : tr('1 vous attend')) : null),
            joueurs.length
              ? h('div', { class: 'av-prepa-liste', 'data-key': 'av-prepa-joueurs' }, ...joueurs.map((j, i) => this.carteRue(j, i)))
              : h('p', { class: 'av-sous av-prepa-vide', 'data-key': 'av-prepa-vide' }, tr('Aucun joueur de rue ne vous attend pour ce chapitre.'))) : null),
        h('footer', { class: 'av-prepa-pied' },
          h('div', { class: 'ville-choices' },
            info(outil(tr('Deck'), 'av-prepa-deck', ICONE_PREPA.deck, () => this.collection()), tr('Votre deck : {deck}.', { deck: resumeDeck(e.deck) })),
            outil(tr('Journal'), 'av-prepa-journal', ICONE_PREPA.journal, () => this.journal()),
            outil(tr('Menu'), 'av-prepa-menu', ICONE_PREPA.menu, () => this.menu())))));
    this.rideau.ouvrir();
    if (this.deckAuRetour) { this.deckAuRetour = false; this.collection(); }
  }

  // ------------------------------------------------------------------ M19 : la carte (essai)

  /** La carte, quand elle doit remplacer la Préparation (contrat `docs/m19`) ; `voulu` : le quartier demandé. */
  private carteCourante(voulu?: IlotId): Carte | null {
    if (!this.parCarte || !this.save) return null;
    const s = this.save;
    const suite = suiteRecit(s.etat, { ilots: this.ilotsRecit, ici: this.zoneVue?.zone ?? 'quai', quaiRangs: this.quaiRangs, dernier: s.historique.at(-1)?.rencontre });
    const garder = voulu ? { zone: voulu, cle: '' } : this.zoneVue;
    const o = { etat: s.etat, suite, ilots: this.ilotsRecit, posesDe: (id: IlotId) => this.posesReelles(id), rue: joueursDeCarte(s.directeur, s.etat, this.ilotsRecit, this.quaiRangs, s.historique.at(-1)?.rencontre) };
    const c = carteDeLaVille({ ...o, garder });
    // un quartier demandé : on le garde, quel que soit l'objectif
    return voulu && c.zone !== voulu && this.ilotsRecit.includes(voulu) ? carteDeLaVille({ ...o, garder: { zone: voulu, cle: c.objectif.cle } }) : c;
  }

  private portraitDe(apparence: string, nom: string, titre: string): string {
    return portraitUrl(personnalite(apparence, { nom, titre }), this.params.artSeed);
  }

  private marquesVues(c: Carte): MarqueVue[] {
    return c.marques.map((m) => ({ ...m, portrait: m.apparence ? this.portraitDe(m.apparence, m.nom, '') : cardBackUrl(this.params.artSeed), feminin: (figureOuNull(m.id)?.gender ?? personalityById(m.apparence)?.gender) === 'f' }));
  }

  /** La carte : le Quai vu de face sous le noir, chacun à sa place, puis le noir se lève. */
  private montrerCarte(c: Carte): void {
    if (!this.quaiDecide) { void this.decisionQuai.then(() => this.montrerCarte(c)); return; }
    this.cacherVille();
    this.ecran = 'carte';
    this.d.app.hidden = true;
    this.d.arena()?.setPaused(true);
    document.querySelector('.ville-card')?.remove();
    this.deLaCarte = null;
    installerStylesCarte();
    if (this.town && this.look !== this.lookJoueur()) this.detruireVille();
    this.carte = { donnees: c, vue: null as unknown as EcranCarte, marques: this.marquesVues(c) };
    if (!this.town) {
      this.save!.ville = { ilot: c.zone, pos: null };
      try { this.creerVille(true); } catch (err) {
        console.warn('Ville indisponible', err);
        this.carte = null;
        this.titre();
        this.toast(tr('Le mode Aventure demande WebGL (la ville ne peut pas s’afficher sur ce poste).'));
        return;
      }
    }
    const t = this.town!;
    this.host!.hidden = false;
    if (this.bubble) this.bubble.el.hidden = true;
    t.setPaused(false);
    if (t.ilotId() !== c.zone) { t.goTo(c.zone, 'arrivee'); this.posesAffichees = this.cle(c.zone); } else this.rafraichir();
    t.setInputLocked(true);
    t.setMarkers({});
    this.majTresors();
    this.dessinerCarte(c);
    this.objectifVu = c.objectif.cle;
    window.addEventListener('resize', this.surTaille);
    const boucle = () => {
      this.raf = requestAnimationFrame(boucle);
      const ville = this.town;
      const ici = this.carte;
      if (!ville || !ici) return;
      ville.plateau(this.sujetCarte ? [this.sujetCarte] : ici.donnees.marques.map((m) => m.apparence));
      const y = ville.walkerH() + 0.3;
      ici.vue.ancrer((m) => { const p = ville.project({ x: m.at.x, y, z: m.at.z }); return p.devant === false ? null : p; });
    };
    boucle();
    son().ambiance(ambianceIlot(c.zone));
    son().musique.vouloir({ version: 'I-3' });
    // le noir se lève quand le quartier est prêt (ou après trois secondes)
    void Promise.race([t.ready(), new Promise((res) => setTimeout(res, 3000))]).then(() => {
      if (this.ecran !== 'carte' || this.carte?.donnees !== c) return;
      this.rideau.ouvrir();
      if (this.deckAuRetour) { this.deckAuRetour = false; this.collection(); return; }
      if (stockageLocal()?.getItem(CLE_AIDE_CARTE) !== '1') this.montrerAide();
    });
  }

  /** Un autre quartier, sous le noir ; `puis` : ce qu'on y ouvre (la fiche d'une personne de l'étape). */
  private allerA(zone: IlotId, puis?: () => void): void {
    if (this.rideau.enCours || this.modal || this.dialog) return;
    this.fondre(() => {
      const c = this.carteCourante(zone);
      if (!c) return;
      this.montrerCarte(c);
      puis?.();
    });
  }

  private dessinerCarte(c: Carte): void {
    const ici = this.carte!;
    const e = this.etat;
    this.zoneVue = { zone: c.zone, cle: c.objectif.cle };
    const portraits: Record<string, string> = {};
    for (const x of c.chemin ?? []) portraits[x.id] = this.portraitDe(x.apparence, x.nom, '');
    for (const x of c.objectif.cibles) portraits[x.id] = this.portraitDe(x.apparence, x.nom, '');
    const vue = ecranCarte({
      carte: c, marques: ici.marques, portraits, fonds: FOND_PREPA,
      nouveau: this.objectifVu !== null && this.objectifVu !== c.objectif.cle,
      debut: chapitre(e) === 'maison' && e.vaincues.length === 0,
      chapitre: chapitre(e) === 'maison' && e.affiliation ? tr('Chapitre I, votre maison : battre ses trois duellistes') : CHAPITRE[chapitreDetaille(e)],
    }, {
      choisir: (id) => this.ouvrirFiche(id),
      suite: () => this.leverRideau(),
      aller: (ilot) => this.allerA(ilot),
      cible: (id) => {
        const x = c.objectif.cibles.find((k) => k.id === id);
        if (!x) return;
        if (x.ilot === c.zone) this.ouvrirFiche(id); else this.allerA(x.ilot, () => this.ouvrirFiche(id));
      },
      deck: () => this.collection(),
      journal: () => this.journal(),
      menu: () => this.menu(),
      aide: () => this.montrerAide(),
    });
    ici.vue = vue;
    this.fiche = null;
    this.aideEl = null;
    this.placerHeros(c);
    this.town!.cadrer(this.cadreDeCarte(), true);
    this.ecranShell('scr-ville av-carte', vue.el);
  }

  /** Une fenêtre refermée sur la carte : le deck a pu changer, donc ce qui est ouvert. */
  private majCarte(): void {
    const ici = this.carte;
    if (!ici) return;
    const c = this.carteCourante(ici.donnees.zone);
    if (c && JSON.stringify(c) !== JSON.stringify(ici.donnees)) {
      this.carte = { donnees: c, vue: ici.vue, marques: this.marquesVues(c) };
      this.rafraichir();
      this.dessinerCarte(c);
      return;
    }
    (this.aideEl ?? this.fiche ?? ici.vue.el).querySelector<HTMLElement>('[data-key="carte-go"], [data-key="carte-compris"], [data-shell-primary]')?.focus({ preventScroll: true });
  }

  private quitterCarte(): void {
    if (!this.carte) return;
    this.carte = null;
    this.fiche = null;
    this.aideEl = null;
    this.sujetCarte = null;
    window.removeEventListener('resize', this.surTaille);
    cancelAnimationFrame(this.raf);
    this.d.shellHost.querySelector('.carte')?.remove();
    this.town?.plateau(null);
    this.town?.cadrer(null, true);
  }

  /** Vue d'ensemble du quartier ; plus loin quand la fenêtre est moins large que 16:9. `x` : l'écart au centre. */
  private cadreDeCarte(x = SCENES_CARTE[this.carte?.donnees.zone ?? 'quai'].centre): Cadrage {
    const r = window.innerWidth / Math.max(1, window.innerHeight);
    return { at: { x, z: -1 }, zoom: 1.08 * Math.max(1, 16 / 9 / r), tau: 0.45 };
  }

  /** Le protagoniste près de la personne de l'étape, tourné vers elle. */
  private placerHeros(c: Carte): void {
    const t = this.town!;
    const cible = c.marques.find((m) => m.cible);
    const centre = SCENES_CARTE[c.zone].centre;
    const essais = cible ? [{ x: cible.at.x + 1.7, z: 0.9 }, { x: cible.at.x - 1.7, z: 0.9 }] : [{ x: centre + 1.8, z: 1.4 }, { x: centre - 1.8, z: 1.4 }];
    const pos = essais.find((p) => !blocked(t.ilot, p));
    if (pos) t.place(pos, cible ? regardVers(pos, cible.at) : 'face');
  }

  /** Le duel que propose une personne de la carte ; null si elle n'en propose pas encore. */
  private prevuDeCarte(id: string, genre: MarqueVue['genre']): DuelPrevu | null {
    if (genre === 'verrou' || genre === 'revanches' || id === 'heraut' || id === 'kai-prologue' || id.startsWith('emissaire-')) return null;
    const e = this.etat;
    const graine = this.prochaineGraine();
    if (id.startsWith('collecte:')) {
      const p = pointCollecte(id.slice(9));
      const carte = p && gardienPresent(e, p) ? this.carteGardee(p.id) : null;
      return p && carte ? duelGardien(p.id, this.etat, graine, carte) : null;
    }
    const fig = figureOuNull(id);
    if (fig) return duelFigure(id, e, graine, statutDefi(e, fig).deja);
    const comp = id.match(/^(epreuve|joute)-(\w+)$/);
    if (comp) {
      const f = comp[2] as Family;
      if (comp[1] === 'joute') return duelJoute(f, e, graine, !!e.competitions.joutes[f]?.gagnee);
      return duelEpreuve(f, e.competitions.epreuves[f]?.etape ?? 0, e, graine, !!e.competitions.epreuves[f]?.gagnee);
    }
    return duelFacultatif(id, e, graine, this.save!.historique);
  }

  private vueParole(m: MarqueVue): VueFiche {
    const e = this.etat;
    const base: VueFiche = {
      marque: m, nom: capital(m.nom), titre: '', replique: '', cartes: [], choix: false, note: null, techniques: [], pv: 0, duel: null, adversaire: '', perdre: null,
      lancer: tr('Lui parler'), sansGain: true,
    };
    if (m.id.startsWith('emissaire-')) {
      const f = m.id.slice(10) as Family;
      return {
        ...base, titre: capital(emissaire(f).titre), replique: tr('« {offre} » {devise}', { offre: MAISONS[f].offre, devise: MAISONS[f].devise }), sansGain: false,
        offre: tr('Les quatre cartes de base {de}', { de: de(f) }), cartes: [1, 2, 3, 4].map((r) => cardEl(`${f}-${r}-basic`, { artSeed: this.params.artSeed, tag: 'div' })), lancer: tr('L’écouter'),
      };
    }
    if (m.id === 'kai-prologue') return { ...base, titre: capital(KAI_PROLOGUE.titre) };
    if (m.id === 'heraut') return { ...base, titre: tr('Il ouvre les duels du Championnat.') };
    const fig = figure(m.id);
    return { ...base, titre: capital(fig.titre), replique: e.affiliation ? tr('Il est encore temps de choisir la voie {de}.', { de: de(fig.famille) }) : '', lancer: e.affiliation ? tr('Lui parler') : null };
  }

  private vueFiche(m: MarqueVue): VueFiche {
    if (m.parler) return this.vueParole(m);
    if (m.point) return this.vueLueur(m);
    const s = this.save!;
    const e = this.etat;
    const prevu = this.prevuDeCarte(m.id, m.genre);
    const carte = (id: string) => cardEl(id, { artSeed: this.params.artSeed, tag: 'div' });
    const fig = figureOuNull(m.id);
    const comp = m.id.match(/^(epreuve|joute)-(\w+)$/);
    const f = comp?.[2] as Family | undefined;
    const enjeu = prevu ? enjeuFiche(s, prevu.rencontre, prevu.enjeu) : null;
    let cartes = !enjeu ? [] : 'choix' in enjeu ? enjeu.choix.map(carte) : [carte(enjeu.carte)];
    let note: string | null = null;
    let choix = !!enjeu && 'choix' in enjeu;
    // une Épreuve donne sa carte au bout des trois duels
    if (comp?.[1] === 'epreuve' && !enjeu && prevu && !e.competitions.epreuves[f!]?.gagnee) {
      cartes = variantesIdentite(`${f}-1`).map(carte);
      choix = true;
      note = tr('au bout des trois duels');
    }
    // un joueur de rue a un prénom : la fiche le donne, le médaillon dit qui c'est
    const nom = comp ? (comp[1] === 'epreuve' ? tr('Épreuve {de}', { de: de(f!) }) : tr('Joute {de}', { de: de(f!) })) : fig || !prevu ? capital(m.nom) : prevu.personnalite.name;
    const titre = fig ? capital(fig.titre) : capital(m.nom);
    const replique = fig ? REPLIQUES[m.id] ?? ''
      : comp?.[1] === 'epreuve' ? tr('« L’Épreuve du quartier : trois de nos membres, l’un après l’autre. Une défaite, et l’on recommence. »')
      : comp?.[1] === 'joute' ? tr('« La Joute de la maison se joue avec {contrainte}. »', { contrainte: CONTRAINTE_JOUTE[f!].texte })
      : this.paroleDe(m.id);
    const etape = comp?.[1] === 'epreuve' ? (e.competitions.epreuves[f!]?.etape ?? 0) + 1 : 0;
    return {
      marque: m, nom, titre, replique: m.genre === 'verrou' ? '' : replique, cartes, choix, note,
      techniques: prevu ? techniquesEnJeu(e, prevu.rencontre).map(nomTechnique) : [],
      pv: prevu ? pvEnJeu(s, prevu.rencontre, cartes.length > 0) : 0,
      duel: prevu ? [prevu.config.players.p1.hp, prevu.config.players.p2.hp] : null,
      adversaire: prevu ? prevu.personnalite.name : capital(m.nom),
      perdre: !prevu ? null : comp?.[1] === 'epreuve' ? tr('Si vous perdez : la série reprend au premier duel.')
        : !fig && !comp ? tr('Si vous perdez : rien n’est perdu ; cette personne reviendra au chapitre suivant.')
        : tr('Si vous perdez : rien n’est perdu, le défi reste ouvert.'),
      lancer: !prevu ? null : comp?.[1] === 'epreuve' ? tr('Commencer le duel {n} sur 3', { n: etape }) : comp ? tr('Jouter')
        : m.genre === 'battue' ? tr('Rejouer contre {nom}', { nom }) : tr('Défier {nom}', { nom }),
    };
  }

  /** M19 : la carte qu'un point gardé met en jeu, notée dès qu'on la montre : elle ne change plus d'une visite à l'autre. */
  private carteGardee(point: string): string | null {
    const v = recompensePoint(this.etat, point, this.save!.profil.graine);
    if (v && this.etat.collecte?.annonces?.[point] !== v) this.faire({ type: 'annonce', point, variante: v });
    return v;
  }

  /** M19 : la première carte gardée qu'on regarde dit ce que c'est, une seule fois (`?lecons=0` la coupe ; en QA, `?lecons=1`). */
  private leconGardee(): string | undefined {
    const st = stockageLocal();
    if (!leconsPermises(location.search) || st?.getItem(CLE_CARTES_GARDEES) === '1') return undefined;
    try { st?.setItem(CLE_CARTES_GARDEES, '1'); } catch { /* stockage refusé */ }
    return tr('Carte gardée : gagnez, elle est à vous ; perdez, elle vous attend. Aucun PV en jeu.');
  }

  /** La fiche d'une carte qui brille : qui la garde, et la carte en jeu, face visible. */
  private vueLueur(m: MarqueVue): VueFiche {
    const s = this.save!;
    const p = pointCollecte(m.point!)!;
    const prevu = this.prevuDeCarte(m.id, m.genre);
    // gardée : la carte en jeu, face visible. Gardien déjà battu (aventure d'avant) : dos de carte, à ramasser
    const jeu = prevu?.enjeu ?? null;
    const reste = variantesATrouver(s.etat).length > 0;
    return {
      marque: m, nom: prevu ? capital(m.nom) : tr('Une carte brille'), titre: capital(p.lieu), replique: prevu ? p.gardien.ligne : '',
      cartes: jeu ? [cardEl(jeu, { artSeed: this.params.artSeed, tag: 'div' })] : reste ? [backEl(this.params.artSeed)] : [], choix: false,
      note: jeu ? tr('elle est dans le deck adverse') : null, techniques: [],
      lueur: jeu ? undefined : reste ? tr('Une variante à découvrir') : tr('Toutes les variantes de vos familles sont déjà à vous.'),
      lecon: jeu ? this.leconGardee() : undefined,
      pv: 0,
      duel: prevu ? [prevu.config.players.p1.hp, prevu.config.players.p2.hp] : null,
      adversaire: prevu ? prevu.personnalite.name : '',
      perdre: prevu ? tr('Si vous perdez : rien n’est perdu, la carte reste gardée.') : null,
      lancer: prevu ? tr('Jouer pour la carte') : tr('Ramasser la carte'),
    };
  }

  /** Un médaillon de la carte, ou une carte rangée sous le médaillon commun (elle a sa fiche, comme seule). */
  private marqueDeCarte(id: string): MarqueVue | undefined {
    const liste = this.carte?.marques ?? [];
    const m = liste.find((x) => x.id === id);
    if (m) return m;
    for (const g of liste) {
      const x = g.genre === 'lueur' ? g.groupe?.find((y) => y.id === id) : undefined;
      if (x) return { ...g, ...x, point: id.slice(9), groupe: undefined, portrait: x.apparence ? this.portraitDe(x.apparence, x.nom, x.id) : cardBackUrl(this.params.artSeed), feminin: personalityById(x.apparence)?.gender === 'f' };
    }
    return undefined;
  }

  private ouvrirFiche(id: string): void {
    const ici = this.carte;
    const m = this.marqueDeCarte(id);
    if (!ici || !m || this.rideau.enCours || this.dialog || this.modal || this.aideEl) return;
    this.fiche?.remove();
    const el = m.groupe
      ? ficheGroupe(m, m.groupe.map((x) => ({
        id: x.id, nom: capital(x.nom), portrait: x.apparence ? this.portraitDe(x.apparence, x.nom, x.id) : cardBackUrl(this.params.artSeed),
        geste: m.genre === 'revanches' ? tr('Rejouer') : m.genre !== 'lueur' ? tr('Défier') : tr('Voir la carte'),
      })), { jouer: (x) => this.jouerDuGroupe(x), fermer: () => this.fermerFiche() })
      : ficheCarte(this.vueFiche(m), { lancer: () => this.lancerDeCarte(id), deck: () => this.collection(), fermer: () => this.fermerFiche() });
    this.fiche = el;
    ici.vue.el.append(el);
    ici.vue.choisir(ici.vue.bouton(id) ? id : ici.marques.find((x) => x.groupe?.some((y) => y.id === id))?.id ?? id);
    son().jouer('ui');
    // la personne choisie reste visible à côté de la fiche
    const p = this.town!.project({ x: m.at.x, y: 1, z: m.at.z });
    const libre = el.getBoundingClientRect().left;
    this.town!.cadrer(p.x > libre - 90 ? this.cadreDeCarte(m.at.x + 6) : this.cadreDeCarte(), this.sansMouvement);
    el.querySelector<HTMLElement>('[data-key="carte-go"], [data-key^="carte-rejouer-"], [data-key^="carte-defier-"], [data-key^="carte-prendre-"], [data-key="carte-fermer"]')?.focus({ preventScroll: true });
  }

  private fermerFiche(): void {
    const ici = this.carte;
    if (!ici || !this.fiche) return;
    const id = this.fiche.dataset.pour;
    this.fiche.remove();
    this.fiche = null;
    ici.vue.choisir(null);
    this.town?.cadrer(this.cadreDeCarte(), this.sansMouvement);
    (ici.vue.el.querySelector<HTMLElement>('[data-shell-primary]') ?? ici.vue.bouton(id ?? ''))?.focus({ preventScroll: true });
  }

  /** « Défier » : au premier duel contre une figure du récit, une courte scène ; sinon le duel. */
  private lancerDeCarte(id: string): void {
    const ici = this.carte;
    const m = this.marqueDeCarte(id);
    if (!ici || !m || this.rideau.enCours || this.dialog) return;
    // qui parle : sa scène habituelle, dans la ville (l'étape, ou le changement de voie)
    if (m.parler) return this.leverRideau(m.parler === 'etape' ? () => this.suite(id) : () => this.rejoindre(id));
    const prevu = this.prevuDeCarte(id, m.genre);
    // une carte que personne ne garde : on la ramasse
    if (!prevu && m.point) { this.fermerFiche(); this.ramasser(m.point); return; }
    if (!prevu) return;
    this.deLaCarte = { rencontre: prevu.rencontre, id };
    this.convoquerDeCarte(id, ici.donnees.zone);
    if (REPONSES[id] && !this.save!.historique.some((h) => h.rencontre === id)) this.sceneDeCarte(m, prevu);
    else this.preparer(prevu);
  }

  /** Un joueur de rue défié depuis la carte est posé, comme depuis la Préparation. */
  private convoquerDeCarte(id: string, zone: IlotId): void {
    const def = rencontreDef(id);
    if (def?.genre !== 'facultative') return;
    const place = def.lieux.findIndex((l) => l.ilot === zone && (this.quaiRangs || !l.rangs));
    const deja = this.save!.directeur.actives[zone]?.find((a) => a.id === id);
    this.save!.directeur = convoquer(this.save!.directeur, id, zone, deja?.place ?? Math.max(0, place));
    this.persist();
  }

  /** Un choix dans un groupe : revanche, entraînement, ou carte à prendre. */
  private jouerDuGroupe(id: string): void {
    const prevu = this.prevuDeCarte(id, 'battue');
    if (!this.carte || this.rideau.enCours || this.dialog) return;
    // une carte se montre avant le duel : sa ligne ouvre sa fiche
    if (id.startsWith('collecte:')) { this.fermerFiche(); this.ouvrirFiche(id); return; }
    if (!prevu) return;
    this.deLaCarte = { rencontre: prevu.rencontre, id };
    this.fermerFiche();
    this.convoquerDeCarte(id, this.carte.donnees.zone);
    this.preparer(prevu);
  }

  /** La scène : le protagoniste devant la personne, sa réplique, deux réponses (une couleur, sans effet), puis le duel. */
  private sceneDeCarte(m: MarqueVue, prevu: DuelPrevu): void {
    const ici = this.carte!;
    const t = this.town!;
    const fig = figure(m.id);
    this.fermerFiche();
    ici.vue.el.classList.add('en-scene');
    this.sujetCarte = m.apparence;
    const pos = [1.5, -1.5].map((dx) => ({ x: m.at.x + dx, z: m.at.z })).find((p) => !blocked(t.ilot, p)) ?? { x: m.at.x + 1.5, z: m.at.z };
    t.place(pos, regardVers(pos, m.at));
    t.tournerNpc(m.apparence, regardVers(m.at, pos));
    const jouer = () => { this.fermerDialogue(); this.preparer(prevu); };
    const [a, b] = REPONSES[m.id]!;
    this.dire(`${fig.nom}, ${fig.titre}`, REPLIQUES[m.id]!, [
      { label: a, key: 'dlg-reponse-1', primary: true, run: jouer },
      { label: b, key: 'dlg-reponse-2', run: jouer },
      { label: tr('Passer la scène'), key: 'dlg-passer', run: jouer },
    ], m.apparence, true, cadreDialogue(m.at, pos));
  }

  private montrerAide(): void {
    const ici = this.carte;
    if (!ici || this.aideEl) return;
    this.fermerFiche();
    this.aideEl = aideCarte(() => this.fermerAide());
    ici.vue.el.append(this.aideEl);
    this.aideEl.querySelector<HTMLElement>('[data-key="carte-compris"]')?.focus({ preventScroll: true });
  }

  private fermerAide(): void {
    this.aideEl?.remove();
    this.aideEl = null;
    try { stockageLocal()?.setItem(CLE_AIDE_CARTE, '1'); } catch { /* stockage refusé */ }
    this.carte?.vue.el.querySelector<HTMLElement>('[data-shell-primary]')?.focus({ preventScroll: true });
  }

  /** Les boutons du résultat : venu de la carte, on y revient ; après une défaite, rejouer ou changer son deck. */
  private suitesResultat(rencontre: string, issue: Issue): HTMLElement[] {
    const venu = this.deLaCarte?.rencontre === rencontre ? this.deLaCarte : null;
    const retour = (primaire: boolean) => bouton(venu || this.carteApresTitre ? tr('Retour à la carte') : this.verrouRecit ? tr('Continuer') : tr('Retour en ville'), () => this.fondre(() => this.apresResultat()), 'av-retour', primaire);
    if (!venu || issue === 'victoire') return [retour(true)];
    const genre: MarqueVue['genre'] = venu.id.startsWith('collecte:') ? 'lueur' : venu.id.startsWith('joute-') ? 'joute' : venu.id.startsWith('epreuve-') ? 'epreuve' : 'recit';
    return [
      bouton(tr('Rejouer'), () => { const p = this.prevuDeCarte(venu.id, genre); if (p) this.preparer(p); }, 'av-rejouer', true),
      bouton(tr('Changer mon deck'), () => { this.deckAuRetour = true; this.fondre(() => this.apresResultat()); }, 'av-changer-deck'),
      retour(false),
    ];
  }

  /** Le quartier où se joue la suite annoncée (fond de la Préparation) ; la Grande Cour à défaut. */
  private ilotDeLaSuite(): IlotId {
    const s = this.prochaineSuite();
    if (s && 'rival' in s) return s.rival.ilot;
    const etape = s && 'etape' in s ? s.etape : etapeRecit(this.etat);
    if (!etape) return 'quai';
    if (etape.kind === 'bannieres') return 'quai';
    if (etape.kind === 'championnat') return 'parvis';
    const id = etape.kind === 'personne' ? etape.id : etape.ids[0];
    return (id ? quartierDe(id, this.ilotsRecit, (x) => this.posesDe(x)) : null) ?? 'cour';
  }

  /**
   * Quitter la Préparation en douceur : la carte choisie s'éclaire pendant que le reste s'estompe et que le noir monte
   * (le rideau part aussitôt, comme avant). Rien ne reste marqué si le rideau ne part pas (une fenêtre ouverte, par exemple).
   */
  private partir(declencheur: EventTarget | null, run: () => void): void {
    const sec = this.d.shellHost.querySelector<HTMLElement>('.av-prepa');
    if (!sec || sec.classList.contains('av-prepa-depart')) return;
    const carte = declencheur instanceof Element ? declencheur.closest<HTMLElement>('.av-rue, .av-prepa-option, .av-prepa-suite') : null;
    sec.classList.add('av-prepa-depart');
    carte?.classList.add('choisi');
    run();
    if (this.ecran === 'preparation' && !this.rideau.enCours && !this.rideau.noir) {
      sec.classList.remove('av-prepa-depart');
      carte?.classList.remove('choisi');
    }
  }

  /** « À suivre » : l'étape de la trame (Kaï surgit à sa place, sans s'annoncer), un duel de Kaï à rejouer, ou le choix du joueur. */
  private aSuivre(): HTMLElement {
    const e = this.etat;
    const s = this.prochaineSuite();
    const rejouer = s && 'rival' in s && e.rival?.perdus?.includes(s.rival.k.id) ? s.rival.k : null;
    const etape = s && 'etape' in s ? s.etape : etapeRecit(e);
    const rideau = h('button', { class: 'ville-btn primary av-suite', type: 'button', 'data-key': 'av-prepa-suite', 'data-shell-primary': 'true', onclick: (ev: Event) => this.partir(ev.currentTarget, () => this.leverRideau()) },
      h('span', null, tr('Suite du récit')), h('span', { class: 'av-suite-fleche', 'aria-hidden': 'true' }, '▸'));
    const bloc = (...corps: Array<HTMLElement | null>) => h('div', { class: 'av-prepa-suite' }, h('h3', null, tr('À suivre')), ...corps);
    // bannières, Championnat : les quatre emblèmes en grand, sur leur halo
    const emblemes = (titre: string) => h('div', { class: 'av-prepa-carte av-prepa-lieu' },
      h('div', { class: 'av-emblems av-prepa-emblemes', 'aria-hidden': 'true', html: FAMILIES.map((f, i) => `<span class="fam-${f}" style="--i: ${i}">${emblemSvg(f, 64)}</span>`).join('') }),
      h('b', null, titre), h('p', { class: 'av-prepa-objectif' }, objectif(e, this.guide)));
    if (rejouer) {
      const prevu = duelRival(rejouer.id, e, 0);
      return bloc(this.carteSuite(prevu.personnalite, tr('{titre} · une revanche à prendre', { titre: rejouer.titre }), prevu.config.players.p2.hp), rideau);
    }
    if (!etape) return bloc(this.carteKai(), rideau);
    if (etape.kind === 'bannieres') return bloc(emblemes(tr('La Salle des Bannières')), rideau);
    if (etape.kind === 'championnat') return bloc(emblemes(tr('Le Championnat des Champions')), rideau);
    if (etape.kind === 'personne') return bloc(this.cartePersonne(etape.id), h('p', { class: 'av-prepa-objectif', 'data-key': 'av-prepa-objectif' }, objectif(e, this.guide)), rideau);
    // un choix entre deux personnes : deux cartes côte à côte, chacune son bouton
    return h('div', { class: 'av-prepa-suite av-prepa-choix', 'data-key': 'av-prepa-choix' }, h('h3', null, etape.titre), h('p', { class: 'av-prepa-consigne' }, etape.texte),
      h('div', { class: 'av-prepa-options' }, ...etape.ids.map((id, i) => h('div', { class: 'av-prepa-option' }, this.cartePersonne(id),
        h('button', { class: `ville-btn${i === 0 ? ' primary' : ''}`, type: 'button', 'data-key': `av-prepa-choix-${id}`, 'data-shell-primary': i === 0 ? 'true' : null, onclick: (ev: Event) => this.partir(ev.currentTarget, () => this.leverRideau(() => this.suite(id))) }, id.startsWith('emissaire-') ? tr('Écouter') : tr('Défier'))))));
  }

  private carteKai(): HTMLElement {
    return this.carteSuite(personnalite(KAI_PROLOGUE.apparence, { nom: KAI_PROLOGUE.nom, titre: KAI_PROLOGUE.titre }), tr('Il vous attend.'));
  }

  /** Le personnage qui attend : son portrait en grand, encadré à la couleur de sa famille, son emblème en médaillon. */
  private carteSuite(p: DuelPrevu['personnalite'], ligne: string, pv?: number): HTMLElement {
    const fam = p.family;
    return h('article', { class: `av-prepa-carte av-heros fam-${fam}` },
      h('div', { class: 'av-heros-cadre' },
        h('img', { class: 'ville-portrait', alt: '', src: portraitUrl(p, this.params.artSeed) }),
        fam ? h('span', { class: 'av-heros-embleme', 'aria-hidden': 'true', html: emblemSvg(fam, 22) }) : null),
      h('div', { class: 'av-heros-texte' }, h('b', null, p.name), h('span', null, ligne), pv ? h('span', { class: 'av-tag av-tag-pv' }, tr('{pv} PV', { pv })) : null));
  }

  /** Une personne de la trame : son portrait, son quartier, les PV du duel qu'elle propose. */
  private cartePersonne(id: string): HTMLElement {
    const e = this.etat;
    const em = id.startsWith('emissaire-') ? emissaire(id.slice(10) as Family) : null;
    const fig = em ?? figureOuNull(id);
    const prevu = em ? null : id === KAI_PROLOGUE.id ? duelPrologue(0, e) : fig ? duelFigure(id, e, 0, statutDefi(e, fig).deja) : null;
    const ilot = quartierDe(id, this.ilotsRecit, (x) => this.posesDe(x));
    const lieu = ilot ? capital(nomIlot(ilot, this.quaiRangs, this.ouverts)) : '';
    const titre = fig?.titre ?? KAI_PROLOGUE.titre;
    const p = prevu?.personnalite ?? personnalite(fig?.apparence ?? KAI_PROLOGUE.apparence, { nom: fig?.nom ?? KAI_PROLOGUE.nom, titre });
    return this.carteSuite(p, lieu ? `${titre} · ${lieu}` : titre, prevu?.config.players.p2.hp);
  }

  /** Une fenêtre refermée sur la Préparation : le deck a pu changer, le focus revient au bouton principal. */
  private rendrePreparation(): void {
    if (this.ecran === 'carte' && !this.dialog && !this.modal) { this.majCarte(); return; }
    if (this.ecran !== 'preparation' || this.dialog || this.modal) return;
    const hote = this.d.shellHost;
    const deck = hote.querySelector<HTMLElement>('[data-key="av-prepa-deck"]');
    if (deck) info(deck, tr('Votre deck : {deck}.', { deck: resumeDeck(this.etat.deck) }));
    hote.querySelector<HTMLElement>('[data-shell-primary]')?.focus({ preventScroll: true });
  }

  /** Un joueur de rue : carte verticale, portrait au cadre de sa famille, étiquettes, « Défier » sur toute la largeur. */
  private carteRue(j: JoueurRue, i = 0): HTMLElement {
    const s = this.save!;
    const e = this.etat;
    const prevu = duelFacultatif(j.id, e, 0, s.historique);
    const p = prevu.personnalite;
    const fam = p.family;
    const joues = s.historique.filter((x) => x.rencontre === j.id && x.issue !== 'abandon');
    const gagnes = joues.filter((x) => x.issue === 'victoire').length;
    const t = temperamentDe(j.id, e, s.historique);
    const defier = h('button', { class: 'ville-btn av-rue-defier', type: 'button', 'data-key': `av-defier-${j.id}`, onclick: (ev: Event) => this.partir(ev.currentTarget, () => this.defierRue(j)) }, tr('Défier'));
    return h('article', {
      class: `av-rue fam-${fam}`, 'data-key': `av-rue-${j.id}`, style: `--i: ${i}`,
      // toute la carte répond au clic, le bouton reste la cible du clavier et de la manette
      onclick: (ev: Event) => { if (!(ev.target instanceof Element && ev.target.closest('button'))) defier.click(); },
    },
    h('div', { class: 'av-rue-cadre' },
      h('img', { class: 'ville-portrait', alt: '', src: portraitUrl(p, this.params.artSeed) }),
      fam ? h('span', { class: 'av-rue-embleme', 'aria-hidden': 'true', html: emblemSvg(fam, 16) }) : null,
      h('span', { class: 'av-tag av-tag-pv av-rue-pv' }, tr('{hp} PV', { hp: prevu.config.players.p2.hp }))),
    h('div', { class: 'av-rue-texte' },
      h('b', null, p.name),
      h('span', { class: 'av-rue-lieu' }, capital(nomIlot(j.ilot, this.quaiRangs, this.ouverts))),
      h('div', { class: 'av-rue-tags' },
        t ? h('span', { class: 'av-tag' }, NOM_TEMPERAMENT[t]) : null,
        h('span', { class: `av-tag${joues.length ? ' av-tag-bilan' : ''}` }, joues.length ? tr('{gagnes} V · {perdus} D', { gagnes, perdus: joues.length - gagnes }) : tr('jamais affronté')))),
    defier);
  }

  /** Écran noir, le joueur devant le joueur de rue, sa scène s'ouvre : comme à pied, on peut encore refuser. */
  private defierRue(j: JoueurRue): void {
    this.save!.directeur = convoquer(this.save!.directeur, j.id, j.ilot, j.place);
    this.persist();
    this.leverRideau(() => this.rejoindre(j.id));
  }

  private transition(to: IlotId, spawn: string, scene: () => void): void {
    if (this.rideau.enCours) return;
    this.apresTransition = scene;
    this.voyager(to, spawn, true);
  }

  private etape(e: EtapeRecit): void {
    if (e.kind === 'personne') return this.rejoindre(e.id);
    if (e.kind === 'bannieres') return this.transition('quai', 'porte-salle', () => this.salleDesBannieres());
    if (e.kind === 'championnat') {
      if (quartierDe('heraut', this.ilotsRecit, (id) => this.posesDe(id))) return this.rejoindre('heraut');
      return this.transition('parvis', 'porte-arene', () => this.championnatDialog());
    }
    // un choix se fait à la Préparation (`suite` reçoit la personne choisie)
  }

  /** Écran noir, le joueur devant le personnage, et la scène s'ouvre. */
  private rejoindre(id: string): void {
    const ilot = quartierDe(id, this.ilotsRecit, (x) => this.posesDe(x));
    if (ilot) {
      const sujet = this.posesDe(ilot).find((p) => p.id === id)?.apparence ?? null;
      this.sujets = sujet ? [sujet] : [];
      this.sujetVoyage = sujet;
      return this.transition(ilot, `npc-${id}`, () => this.parler(id));
    }
    console.warn('Récit guidé : personnage introuvable', id);
    // garde-fou (parité testée) : plutôt la carte, ou la marche, qu'un joueur bloqué
    if (this.parCarte) { this.preparation(); return; }
    delete this.save!.recit;
    this.persist();
    this.town?.setInputLocked(false);
    this.rideau.ouvrir();
    this.toast(tr('Cette étape se joue à pied : retour à la Promenade libre.'));
  }

  /** Mise en scène : le joueur à côté du personnage, tous deux face à face, jamais de dos à la caméra. */
  private enPlace(apparence: string): void {
    const t = this.town;
    const at = this.ou(apparence);
    if (!t || !at) return;
    const cote = t.walker().pos.x >= at.x ? 1 : -1;
    const pos = [cote, -cote].map((c) => ({ x: at.x + c * 1.5, z: at.z })).find((p) => !blocked(t.ilot, p));
    if (pos) t.place(pos, regardVers(pos, at));
    t.tournerNpc(apparence, regardVers(at, pos ?? t.walker().pos));
  }

  /** Le menu change de mode, sans perte : ce n'est qu'un réglage de l'aventure. */
  private changerRecit(): void {
    const s = this.save!;
    if (this.guide) delete s.recit; else s.recit = 'guide';
    this.persist();
    this.fermerDialogue();
    // de la Préparation à la Promenade libre : la ville revient, là où le joueur l'a laissée
    if ((this.ecran === 'preparation' || this.ecran === 'carte') && !this.guide) { this.fondre(() => { void this.decisionQuai.then(() => this.entrerVille(false, undefined, true)); }); return; }
    this.menu();
  }

  // ------------------------------------------------------------------ interactions

  interagir(z: Zone): void {
    if (this.dialog || this.modal || this.force) return;
    if (z.kind === 'parler' && z.target) return this.parler(z.target);
    if (z.kind === 'sortie') {
      const exit = ilotBase(this.town!.ilotId(), this.quaiRangs, this.ouverts).exits[z.id];
      if (exit) return this.voyager(exit.to, exit.spawn);
    }
    if (z.kind === 'porte' && z.target === 'salle') return this.salleDesBannieres();
    if (z.kind === 'porte' && z.target === 'fanal') return this.dire(tr('Le Fanal'), [tr('La taverne du port, maison de la Ronce.'), this.etat.affiliation ? (this.quaiRangs ? tr('Gaspard et Maëlle y tiennent la maison ; Mère Aubépine veille plus haut, dans la ruelle des Lanternes.') : tr('Gaspard, Maëlle et Mère Aubépine y tiennent la maison.')) : tr('On dit que la Ronce y garde le feu du port.')].join(' '), [fermer(this)]);
    if (z.kind === 'porte' && z.target === 'arene') return this.championnatDialog();
    // M16 : un point de collecte (la carte qui scintille)
    if (z.kind === 'info' && z.target?.startsWith('collecte:')) return this.ramasser(z.target.slice(9));
    // Quai en rangs : les balises des passages ne sont que des repères (leur nom s'affiche en approchant)
    if (z.kind === 'info' && z.target?.startsWith('rang-')) return;
    const INFO: Record<string, string> = {
      fontaine: tr('La fontaine du Voile : les duellistes y jettent une carte usée avant un grand duel. Lior, l’émissaire du Voile, n’est jamais loin.'),
      'place-halle': tr('La place de la Halle : on y joue aux cartes entre deux livraisons. Quand la Cendre ouvre son Épreuve, c’est ici.'),
      'placette-puits': tr('La placette du Puits : on y tire l’eau et les défis. La Ronce y tient sa Joute.'),
      'cour-chapelle': tr('La cour de la Chapelle, le cœur du Quai. Bran, le Premier Feu, y attend les duellistes qui montent jusqu’à lui. Par la porte cochère, on monte vers la Grande Cour.'),
      // M10-E : les places du Parvis et des Ruelles en rangs, et la Grande Cour
      'place-paris': tr('La place des Paris : on y mise sur les duels de l’arène, et les rumeurs y vont plus vite que les cartes.'),
      'placette-tableau': tr('La placette du Tableau : les annonces du Tournoi y sont épinglées, les défis aussi.'),
      'cour-champions': tr('La cour des Champions, au pied de l’arène : les duellistes y attendent leur tour. Par la porte cochère, on monte vers la Grande Cour.'),
      'placette-olivier': tr('La placette de l’Olivier : un banc, un vieil arbre, et le calme des Ruelles entre deux lectures.'),
      'cour-guilde': tr('La cour de la Guilde des joueurs : on y joue toute la nuit sous les arcades. Par la porte cochère, on monte vers la Grande Cour.'),
      monument: tr('Le monument des Quatre Voies : quatre bras, quatre familles, une seule fontaine. On y donne rendez-vous avant les grands duels.'),
      estrade: tr('L’estrade des duels publics : la ville entière vient y voir les grands duels, et c’est ici que le Championnat proclame son vainqueur.'),
      tableau: tr('Le tableau des annonces : le Championnat des Champions s’ouvre aux duellistes qui ont vaincu les quatre chefs.'),
      belvedere: tr('Le Belvédère : la ville haute, au-delà de la balustrade. Toutes les ruelles finissent par monter jusqu’ici.'),
      // finalisation de la ville (passe 136) : les places de la Place du Fanal et de la Ville haute (aucune figure n'y est
      // déplacée : la Ronce reçoit toujours au Fanal, l'Astre au Parvis)
      'placette-filets': tr('La placette des Filets : on y raccommode les filets autour du puits, et on y joue aux cartes quand la marée est basse.'),
      'cour-ronce': tr('La cour de la Ronce, au cœur du Port, devant la vieille maison de la famille. On y parle bas et on y joue longtemps ; mais c’est au Fanal, sur le Quai, que la Ronce reçoit les duellistes.'),
      'jardin-spheres': tr('Le jardin des Sphères : une fontaine, des cadrans, et des joueurs qui calculent leur coup comme on calcule une éclipse.'),
      'parvis-observatoire': tr('Le parvis de l’Observatoire, au sommet de la ville : l’Astre y observe le ciel et y tient le registre des grands duels. Ses duellistes, eux, se mesurent au Parvis, devant l’arène.'),
    };
    this.dire(z.label, INFO[z.id] ?? tr('Rien de plus ici.'), [fermer(this)]);
  }

  parler(id: string): void {
    const foule = FOULE.find((f) => f.id === id);
    if (foule) return this.dire(capital(foule.nom), foule.ligne, [fermer(this)], foule.apparence);
    if (id === KAI_VAINCU) return this.dire('Kaï', this.etat.prologue === 'victoire' ? tr('« La prochaine fois, je ne te ferai pas de cadeau. Va voir les familles, elles t’attendent. »') : tr('« Pas mal, avec des cartes grises. Va voir les familles, elles t’attendent. »'), [fermer(this)], KAI_PROLOGUE.apparence);
    this.faire({ type: 'rencontre', personne: id });
    if (id === KAI_PROLOGUE.id) return this.kaiPrologue();
    if (id.startsWith('emissaire-')) return this.emissaireDialog(id.slice(10) as Family);
    if (/^(cadet|brasDroit|chef)-/.test(id)) return this.figureDialog(id);
    if (id.startsWith('epreuve-')) return this.epreuveDialog(id.slice(8) as Family);
    if (id.startsWith('joute-')) return this.jouteDialog(id.slice(6) as Family);
    if (id === 'heraut') return this.heraut();
    if (id.startsWith('gardien:')) return this.gardienDialog(id.slice(8));
    const r = rencontreDef(id);
    if (r?.genre === 'ambiance') return this.rumeur(id);
    if (r) return this.facultatif(id);
  }

  /** M16 (fiche C3) : le gardien d'un point de collecte : un duel pour la carte ; battu, il la laisse. */
  private gardienDialog(id: string): void {
    const p = pointCollecte(id);
    if (!p?.gardien || !pointActif(this.etat, p)) return;
    const g = p.gardien;
    if (!gardienPresent(this.etat, p)) return this.dire(capital(g.nom), tr('« Une partie est une partie. La carte est à toi : ramasse-la. »'), [fermer(this)], g.apparence);
    this.dire(capital(g.nom), tr('{ligne} (une carte en jeu, {lieu})', { ligne: g.ligne, lieu: p.lieu }), [
      { label: tr('Jouer pour la carte'), key: 'dlg-duel', primary: true, run: () => { const c = this.carteGardee(id); if (c) this.preparer(duelGardien(id, this.etat, this.prochaineGraine(), c)); } },
      { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ], g.apparence);
  }

  /** M16 (fiche C1 à C4) : ramasser la carte d'un point de collecte : le gardien d'abord, puis la carte révélée. */
  private ramasser(id: string): void {
    const p = pointCollecte(id);
    // à pied en Promenade libre, ou depuis la carte
    if (!p || !pointActif(this.etat, p) || (this.guide && !this.carte)) return;
    if (gardienPresent(this.etat, p)) return this.gardienDialog(id);
    const v = recompensePoint(this.etat, id, this.save!.profil.graine);
    const gains = this.faire({ type: 'collecte', point: id, ...(v ? { variante: v } : {}) });
    if (gains === null) return;
    this.decouverte(p.lieu, v, p.ilot);
    this.rafraichir();
  }

  /** M16 : la découverte d'une carte en ville : la lueur, la carte qui se retourne, son nom, le compte de la chasse. */
  private decouverte(lieu: string, defId: string | null, _ilot: IlotId): void {
    son().jouer(defId ? 'gain' : 'repere');
    const b = bilanCollecte(this.etat);
    const d = defId ? CATALOG[defId] : null;
    const equipee = !!defId && this.etat.deck.cartes.includes(defId);
    const panel = h('div', { class: `av-confirm av-decouverte${this.sansMouvement ? ' calme' : ''}`, 'data-key': 'av-decouverte' },
      h('p', { class: 'av-surtitre' }, tr('Trouvée en ville')),
      h('h2', null, d ? tr('Une carte dans la lueur') : tr('La lueur s’éteint')),
      d ? h('div', { class: 'av-decouverte-scene' }, h('div', { class: 'av-decouverte-halo', 'aria-hidden': 'true' }), h('div', { class: 'av-decouverte-carte' }, cardEl(defId!, { artSeed: this.params.artSeed, tag: 'div' }))) : null,
      d ? h('p', { class: 'av-decouverte-nom' }, h('b', null, d.name), h('small', null, `${d.effect ? EFFECTS[d.effect].name : tr('variante')} · ${de(d.family)}`)) : h('p', { class: 'av-transition' }, tr('Rien de neuf : toutes les variantes de vos familles sont déjà à vous. Les prochaines lueurs donneront des cartes des familles que vous rejoindrez.')),
      h('dl', { class: 'av-fiche' },
        h('dt', null, tr('Trouvée')), h('dd', null, capital(lieu)),
        h('dt', null, tr('La chasse')), h('dd', { 'data-key': 'av-decouverte-compte' }, h('b', null, `${b.trouves} / ${b.total}`), ' ', tr('cartes de la ville')),
        ...(d ? [h('dt', null, tr('Votre deck')), h('dd', null, equipee ? tr('Équipée à la place de sa carte de base.') : tr('À équiper dans l’éditeur de deck.'))] : [])),
      h('div', { class: 'ville-choices' }, h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-continuer', onclick: () => this.fermerModal() }, tr('Continuer'))));
    this.ouvrirModal(panel);
  }

  /** Les rumeurs de la ville (M10-E, ambiance) : une réplique qui suit l'aventure (faits publics), sans duel ; le passant repart. */
  private rumeur(id: string): void {
    const r = rencontreDef(id)!;
    // M11-C : les rumeurs viennent du catalogue (chapitre, îlot ; jamais deux fois de suite la même)
    // M16 (fiche C3) : en Promenade libre, une rumeur met d'abord sur la piste d'une carte qui scintille quelque part
    const piste = this.guide ? null : pisteAEntendre(this.etat);
    if (piste) this.faire({ type: 'piste', point: piste.id });
    const ligne = piste ? piste.piste : this.replique(id, 'rumeur', tr('« Ce soir, toute la ville joue aux cartes. »'));
    // le passant reste pendant qu'il parle (la ville se relit à la fermeture du dialogue), puis repart (passe 136 : il
    // disparaissait dès l'ouverture, `dire` relisant la ville avant d'ouvrir)
    this.dire(capital(r.nom), ligne, [fermer(this)], r.apparence);
    this.save!.directeur = conclure(this.save!.directeur, id, true);
    this.persist();
  }

  /**
   * Le héraut du Tournoi, dans la Grande Cour (M10-E) : à la première rencontre, l'ouverture du Championnat devant
   * l'estrade ; ensuite, il en mène les duels comme la porte de l'arène ; après le titre, il proclame.
   */
  private heraut(): void {
    const c = this.etat.competitions.championnat;
    if (manche(this.etat.competitions) === 'titre') return this.dire(tr('Le héraut du Tournoi'), this.replique('heraut', 'parole', tr('« Personne en ville ne joue mieux que vous. »')), [fermer(this)], 'pnj-commis-40');
    const ouverture = !Object.keys(c.poule).length && !c.dernier && !c.miroir && !c.finale.length;
    if (ouverture) {
      // M11 (cinématiques) : la première fois, plan large de la Grande Cour jusqu'au héraut ; le dialogue sur les deux
      const t = this.town;
      const hr = this.ou('pnj-commis-40');
      const j = t ? { ...t.walker().pos } : null;
      const ouvrir = () => this.dire(tr('Le Championnat des Champions'), tr('« Duellistes de la ville ! » Sur l’estrade, les quatre chefs lèvent leur bannière. « Quiconque a vaincu les quatre maisons peut prétendre au titre : quatre bannières, un miroir, une finale. » La foule de la Grande Cour se tourne vers vous.'), [
        { label: tr('S’inscrire'), key: 'dlg-next', primary: true, run: () => this.championnatDialog() },
        { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
      ], 'pnj-commis-40', false, hr && j ? cadreDialogue(hr, j) : null);
      if (t && j && this.scene('championnat')) {
        void this.jouerCine({ bandes: true, carton: { lieu: tr('Le Championnat des Champions'), ligne: tr('quatre bannières, un miroir, une finale') } }, plansTitre(hr, j, t.cameraParams())).then(ouvrir);
        return;
      }
      return ouvrir();
    }
    this.championnatDialog();
  }

  private kaiPrologue(): void {
    const p = personnalite(KAI_PROLOGUE.apparence, { nom: KAI_PROLOGUE.nom, titre: KAI_PROLOGUE.titre });
    const deja = this.etat.scenes.includes('P2');
    this.faire({ type: 'scene', id: 'P2' });
    // M11 (cinématiques) : la première fois, la caméra se porte sur Kaï aux braseros ; le dialogue s'ouvre sur les deux
    const t = this.town;
    const kai = this.ou(KAI_PROLOGUE.apparence) ?? KAI_PROLOGUE.at;
    const cadre = t ? cadreDialogue(kai, t.walker().pos) : null;
    const ouvrir = () => this.dire(`${p.name}, ${p.title}`, deja
      ? tr('Alors, tu te décides ? La foule commence à regarder.')
      : tr('Toi aussi, ils t’ont fermé la porte du tournoi ? Cartes grises, pas de famille… Alors jouons ici, sur le Quai. Qu’ils voient ce qu’ils ratent.'), [
      { label: tr('Relever le défi'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelPrologue(this.prochaineGraine(), this.etat)) },
      { label: tr('Pas maintenant'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ], KAI_PROLOGUE.apparence, false, cadre);
    if (!deja && this.scene('prologue-kai')) { void this.jouerCine({ bandes: true }, plansKaiPrologue(kai)).then(ouvrir); return; }
    ouvrir();
  }

  /** P5–P6 : l'émissaire présente sa famille ; Accepter (→ confirmation), Différer, Chercher une autre voie. */
  private emissaireDialog(f: Family, cadre?: CadreDialogue | null): void {
    const fig = emissaire(f);
    this.town?.cacherNpc(fig.apparence, false);
    const m = MAISONS[f];
    const premier = this.etat.premier === f && !this.etat.scenes.includes('P6');
    const autres = FAMILIES.filter((x) => x !== f).map((x) => `${emissaire(x).nom} ${de(x)}`).join(', ');
    const texte = premier
      ? (fig.gender === 'f'
        ? tr('{nom} fend la foule : « {offre} » Puis, plus bas : « Je ne suis pas la seule à avoir vu ton jeu. {autres} l’ont remarqué aussi. Le choix est à toi. »', { nom: fig.nom, offre: m.offre, autres })
        : tr('{nom} fend la foule : « {offre} » Puis, plus bas : « Je ne suis pas le seul à avoir vu ton jeu. {autres} l’ont remarqué aussi. Le choix est à toi. »', { nom: fig.nom, offre: m.offre, autres }))
      : tr('« {offre} » {devise}', { offre: m.offre, devise: m.devise });
    this.dire(`${fig.nom}, ${fig.titre}`, texte, [
      { label: tr('Accepter {la}…', { la: la(f) }), key: 'dlg-accepter', primary: true, run: () => this.confirmation(f) },
      { label: tr('Différer'), key: 'dlg-differer', refus: true, run: () => { this.faire({ type: 'scene', id: 'P6' }); this.dire(fig.nom, tr('« Prends ton temps. Tu me trouveras {lieuDe}. L’invitation tient. »', { lieuDe: lieuDe(f) }), [fermer(this)], fig.apparence); } },
      { label: tr('Chercher une autre voie'), key: 'dlg-chercher', run: () => { this.faire({ type: 'scene', id: 'P6' }); this.dire(tr('Les autres voies'), tr('« Va les voir, c’est ton droit. » {autres}. L’invitation {de} reste valable.', { autres: FAMILIES.filter((x) => x !== f).map((x) => tr('{nom} ({famille}) vous attend {lieuDe}', { nom: emissaire(x).nom, famille: x, lieuDe: lieuDe(x) })).join(' ; '), de: de(f) }), [fermer(this)], fig.apparence); } },
    ], fig.apparence, false, cadre);
  }

  /** Écran de confirmation (ADR 029 §3) : identité, philosophie, gains immédiats, suite, ce qui ne change pas. */
  private confirmation(f: Family, changement = false): void {
    this.fermerDialogue();
    const m = MAISONS[f];
    const [c, b, ch] = ROLES.map((r) => figureDe(f, r));
    const quittee = this.etat.affiliation;
    const panel = h('div', { class: `av-confirm fam-${f}`, 'data-key': 'av-confirmation' },
      h('div', { class: 'av-confirm-head' }, h('span', { class: `av-emb fam-${f}`, html: emblemSvg(f, 46) }), h('div', null, h('h2', null, tr('Rejoindre {la}', { la: la(f) })), h('p', { class: 'av-devise' }, `${m.nom} · ${m.devise}`, pastille(m.credo)))),
      h('h3', null, tr('Vous recevrez tout de suite'), pastille(tr('Les quatre cartes de base {de} (I à IV) : une carte grise de chaque Rang leur cède sa place dans votre deck.', { de: de(f) }))),
      h('div', { class: 'av-cards' }, ...[1, 2, 3, 4].map((r) => cardEl(`${f}-${r}-basic`, { artSeed: this.params.artSeed, tag: 'div' }))),
      techniqueAuChef(this.etat) ? ligneTechniqueChef(m.technique, ch!.nom) : ligneTechnique(m.technique),
      h('h3', null, tr('Ensuite')),
      h('ol', { class: 'av-etapes' },
        h('li', null, h('span', null, h('b', null, c!.nom), `, ${roleDe(c!)}`), h('span', null, techniquesEnJeu(this.etat, c!.id).length ? tr('une variante · {join}', { join: techniquesEnJeu(this.etat, c!.id).join(', ') }) : tr('une variante'))),
        h('li', null, h('span', null, h('b', null, b!.nom), `, ${roleDe(b!)}`), h('span', null, tr('une variante'))),
        h('li', null, h('span', null, h('b', null, ch!.nom), `, ${roleDe(ch!)}`), h('span', null, techniquesEnJeu(this.etat, ch!.id).length ? tr('sa Signature ∞ · {technique}', { technique: nomTechnique(m.technique) }) : tr('sa Signature ∞')))),
      changement && quittee ? h('p', { class: 'av-aide' }, tr('Changement de voie : les cartes déjà reçues restent à vous.'), pastille(tr('Vos adversaires ne comptent que les familles que vous avez rejointes ou dont vous avez engagé le défi : {la} ne comptera qu’à l’engagement de son défi.', { la: la(quittee) }))) : null,
      h('div', { class: 'ville-choices' },
        info(h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-confirmer', onclick: () => this.confirmer(f, changement) }, tr('Confirmer l’affiliation')), [
          cheffe(f)
            ? tr('Les autres familles restent ouvertes ; quand {leChef} {de} sera vaincue, vous pourrez engager leur défi à la Salle des Bannières.', { leChef: leChef(f), de: de(f) })
            : tr('Les autres familles restent ouvertes ; quand {leChef} {de} sera vaincu, vous pourrez engager leur défi à la Salle des Bannières.', { leChef: leChef(f), de: de(f) }),
          ...(changement && quittee ? [] : [tr('Jusqu’à votre premier défi de lieutenant, vous pourrez encore changer de voie.')]),
        ].join(' ')),
        h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-revenir', onclick: () => this.fermerModal() }, tr('Revenir'))));
    this.ouvrirModal(panel);
  }

  private confirmer(f: Family, changement: boolean): void {
    const gains = this.faire(changement ? { type: 'changer', famille: f } : { type: 'confirmer', famille: f });
    this.fermerModal();
    if (!gains) return;
    this.recompense(f === 'Voile' || f === 'Astre' ? tr('Bienvenue {aF}', { aF: aF(f) }) : tr('Bienvenue dans {leF}', { leF: leF(f) }), gains, () => {
      // Le duelliste porte désormais les couleurs de sa famille : la ville est reconstruite, sous le noir.
      this.memoriser();
      this.fondre(() => this.entrerDansLaVoie(f));
    });
  }

  private entrerDansLaVoie(f: Family): void {
    this.entrerVille(false);
    this.faire({ type: 'scene', id: 'P8' });
    const c = figureDe(f, 'cadet');
    // M11 (cinématiques) : le joueur dans ses nouvelles couleurs, gros plan puis recul, carton de la voie ; le cadet
    // parle ensuite, cadré avec le joueur s'il est là (M14 : en Récit guidé, c'est la scène de la séquence suivante)
    const ouvrir = () => {
      if (this.guide) return;
      const t = this.town;
      const at = this.ou(c.apparence);
      this.dire(`${c.nom}, ${c.titre}`, tr('« Te voilà des nôtres. Maintenant, montre-moi ce que valent tes nouvelles cartes : je mets en jeu {enjeu}. »', { enjeu: c.enjeu.kind === 'variante' ? auChoix(c.enjeu.defId) : '' }), [
        { label: tr('Défier {nom}', { nom: c.nom }), key: 'dlg-duel', primary: true, run: () => this.lancerFigure(c.id) },
        { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
      ], c.apparence, false, t && at ? cadreDialogue(at, t.walker().pos) : null);
    };
    const t = this.town;
    if (t && this.scene(`affiliation-${f}`)) {
      void this.jouerCine({ bandes: true, carton: { lieu: tr('Voie {de}', { de: de(f) }), ligne: MAISONS[f].devise.replace(/[«»]/g, '').trim() } }, plansAffiliation(t.walker().pos), t.ready()).then(ouvrir);
    } else ouvrir();
  }

  private figureDialog(id: string): void {
    const fig = figure(id);
    const e = this.etat;
    // Cadet d'une autre famille, encore en invitation : changer de voie, si c'est encore possible (P-N6).
    if (fig.role === 'cadet' && e.familles[fig.famille] === 'invite' && e.affiliation) {
      const ok = peutChanger(e) && peutConfirmer({ ...e, affiliation: null }, fig.famille).ok;
      const plusTard = aGain(e.registre, `signature:${e.affiliation}`)
        ? (cheffe(e.affiliation)
          ? tr('Ta cheffe est tombée : si tu veux nous défier, engage le défi de notre famille à la Salle des Bannières, sur le Quai.')
          : tr('Ton chef est tombé : si tu veux nous défier, engage le défi de notre famille à la Salle des Bannières, sur le Quai.'))
        : (cheffe(e.affiliation)
          ? tr('Ta voie est engagée ; viens nous défier quand ta cheffe sera tombée.')
          : tr('Ta voie est engagée ; viens nous défier quand ton chef sera tombé.'));
      return this.dire(`${fig.nom}, ${fig.titre}`, tr('« Tu as choisi {la}. {suite} »', { la: la(e.affiliation), suite: ok ? tr('Si ce n’était pas la bonne voie, il est encore temps.') : plusTard }), [
        ...(ok ? [{ label: tr('Rejoindre {la} à la place…', { la: la(fig.famille) }), key: 'dlg-changer', run: () => this.confirmation(fig.famille, true) }] : []),
        { label: tr('Au revoir'), key: 'dlg-close', primary: true, run: () => this.fermerDialogue() },
      ], fig.apparence);
    }
    const st = statutDefi(e, fig);
    // avenant 09 : la revanche contre un lieutenant met en jeu la variante suivante de la carte gagnée, tant qu'il en reste ;
    // le premier défi, la variante au choix (A, B ou C)
    const suivante = fig.enjeu.kind === 'variante' ? prochaineVariante(e.registre, CATALOG[fig.enjeu.defId]!.identity) : null;
    const enjeu = st.deja
      ? (suivante ? tr('Revanche : en jeu, {nomCarte}, une autre variante de la carte gagnée.', { nomCarte: nomCarte(suivante) }) : tr('Revanche, sans récompense : vos victoires sont déjà au registre.'))
      : techniquesEnJeu(e, fig.id).length
        ? tr('En jeu : {enjeu}, et la Technique {technique}.', { enjeu: fig.enjeu.kind === 'variante' ? auChoix(fig.enjeu.defId) : tr('la Signature ∞ {de}', { de: de(fig.famille) }), technique: techniquesEnJeu(e, fig.id).map(nomTechnique).join(` ${tr('ou')} `) })
        : tr('En jeu : {enjeu}.', { enjeu: fig.enjeu.kind === 'variante' ? auChoix(fig.enjeu.defId) : tr('la Signature ∞ {de}', { de: de(fig.famille) }) });
    if (!st.ouvert) return this.dire(`${fig.nom}, ${fig.titre}`, tr('« Pas encore. » {raison}', { raison: st.raison }), [fermer(this)], fig.apparence);
    // M11-C : au premier défi d'une figure d'une autre famille, elle a entendu parler de votre parcours
    const contexte = !st.deja && fig.famille !== e.affiliation ? this.replique(`defi-${fig.famille}`, 'defi') : '';
    this.dire(`${fig.nom}, ${fig.titre}`, [st.deja ? this.replique(fig.id, 'revanche', ligneFigure(fig, true)) : REPLIQUES[fig.id] ?? ligneFigure(fig, false), ...(contexte ? [contexte] : []), enjeu].join(' '), [
      { label: st.deja ? tr('Revanche — {nom}', { nom: fig.nom }) : tr('Défier — {nom}', { nom: fig.nom }), key: 'dlg-duel', primary: true, run: () => this.lancerFigure(fig.id) },
      { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ], fig.apparence);
  }

  private lancerFigure(id: string): void {
    const st = statutDefi(this.etat, figure(id));
    this.preparer(duelFigure(id, this.etat, this.prochaineGraine(), st.deja));
  }

  /** Épreuve du quartier (facultative) : trois duels en série ; variante I à la première série gagnée. */
  private epreuveDialog(f: Family): void {
    const e = this.etat;
    const st = statutEpreuve(e.competitions, e.registre, f);
    const r = rencontreDef(`epreuve-${f}`)!;
    const etape = e.competitions.epreuves[f]?.etape ?? 0;
    const gagnee = !!e.competitions.epreuves[f]?.gagnee;
    this.dire(capital(r.nom), [this.replique(`epreuve-${f}`, 'parole'), tr('« L’Épreuve du quartier : trois de nos membres, l’un après l’autre. Une défaite, et l’on recommence. »'), st.texte, gagnee ? '' : tr('Récompense : la variante de Rang I de votre choix (A, B ou C).')].join(' '), st.ouvert ? [
      { label: tr('Duel {n} sur 3', { n: etape + 1 }), key: 'dlg-duel', primary: true, run: () => this.preparer(duelEpreuve(f, etape, this.etat, this.prochaineGraine(), gagnee)) },
      { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ] : [fermer(this)], r.apparence);
  }

  /** Joute de la maison (facultative) : un duel sous contrainte de construction ; variante II à la première victoire. */
  private jouteDialog(f: Family): void {
    const e = this.etat;
    const st = statutJoute(e.competitions, e.vaincues, f, e.deck, e.registre);
    const r = rencontreDef(`joute-${f}`)!;
    const gagnee = !!e.competitions.joutes[f]?.gagnee;
    this.dire(capital(r.nom), [this.replique(`joute-${f}`, 'parole'), tr('« La Joute de la maison se joue avec {contrainte}. »', { contrainte: CONTRAINTE_JOUTE[f].texte }), st.texte, gagnee ? '' : tr('Récompense : la variante de Rang II de votre choix (A, B ou C).')].join(' '), st.ouvert ? [
      { label: gagnee ? tr('Rejouer la Joute') : tr('Jouter'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelJoute(f, this.etat, this.prochaineGraine(), gagnee)) },
      { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ] : [{ label: tr('Ouvrir le deck'), key: 'dlg-deck', run: () => { this.fermerDialogue(); this.collection(); } }, fermer(this)], r.apparence);
  }

  /** Porte de l'arène : le Championnat des Champions (M10-E en avance, PROGRESSION §4). */
  private championnatDialog(): void {
    const e = this.etat;
    if (!ouvertChampionnat(e.familles)) {
      const n = FAMILIES.filter((f) => e.familles[f] === 'chef').length;
      return this.dire(tr('L’arène'), tr('La grande scène des duels. Le Championnat des Champions s’ouvre aux duellistes qui ont vaincu les quatre chefs ({n}/4).', { n }), [fermer(this)]);
    }
    const c = e.competitions;
    const m = manche(c);
    const sig = e.deck.signature;
    if (m === 'titre') return this.dire(tr('Le Championnat des Champions'), tr('Personne en ville ne joue mieux que vous. La foule scande votre nom ; Kaï, le premier, vous salue.'), [fermer(this)]);
    if (m === 'poule') {
      const choix: Choix[] = FAMILIES.flatMap((f) => {
        const st = statutPoule(c, f, sig);
        return st.ouvert ? [{ label: `${figureDe(f, 'chef').nom} (${f})`, key: `dlg-poule-${f}`, run: () => this.preparer(duelChampionnat('poule', this.etat, this.prochaineGraine(), f)) }] : [];
      });
      const vaincus = Object.keys(c.championnat.poule).length;
      return this.dire(tr('Les Quatre Bannières'), [
        sig
          ? tr('Battez trois des quatre chefs, avec une Signature différente à chaque victoire, et qui change à chaque duel ({vaincus}/3). Signature équipée : {signature}.', { vaincus, signature: CATALOG[`sig-${sig}`]!.name })
          : tr('Battez trois des quatre chefs, avec une Signature différente à chaque victoire, et qui change à chaque duel ({vaincus}/3). Signature équipée : aucune.', { vaincus }),
        ...(choix.length ? [] : [tr('Aucun duel possible avec cette Signature : changez-la dans le deck.')]),
      ].join(' '), [...choix, { label: tr('Ouvrir le deck'), key: 'dlg-deck', run: () => { this.fermerDialogue(); this.collection(); } }, { label: tr('Plus tard'), key: 'dlg-close', primary: !choix.length, refus: !!choix.length, run: () => this.fermerDialogue() }]);
    }
    if (m === 'miroir') {
      // M10-E : le Miroir est construit sur vos deux familles les plus jouées (vos cinq derniers duels, données publiques)
      const prevu = (): DuelPrevu => duelChampionnat('miroir', this.etat, this.prochaineGraine(), undefined, this.save!.historique);
      const dom = famillesDominantes(this.save!.historique, e.affiliation);
      const kai = e.affiliation !== 'Cendre';
      const qui = kai ? 'Kaï' : figure(`brasDroit-${dom.find((f) => f !== 'Cendre') ?? 'Ronce'}`).nom;
      return this.dire(tr('Le Miroir'), [
        kai ? tr('« On a commencé ensemble, le soir du tournoi. On finit ensemble. » Kaï a gagné sa place en demi-finale.') : tr('{qui} a gagné sa place en demi-finale.', { qui }),
        tr('Son deck est construit sur vos deux familles les plus jouées : {familles}.', { familles: enumerer([la(dom[0]), la(dom[1])]) }),
      ].join(' '), [
        { label: tr('Affronter {qui}', { qui }), key: 'dlg-duel', primary: true, run: () => this.preparer(prevu()) },
        { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
      ], kai ? 'braise' : figure(`brasDroit-${dom.find((f) => f !== 'Cendre') ?? 'Ronce'}`).apparence);
    }
    const st = statutFinale(c, sig);
    this.dire(tr('La Finale'), [tr('{nom}, {titre}, vous attend. Deux manches gagnantes ; changez de Signature entre deux manches.', { nom: TENANTE.nom, titre: TENANTE.titre }), st.texte].join(' '), st.ouvert ? [
      { label: tr('Jouer la manche'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelChampionnat('finale', this.etat, this.prochaineGraine())) },
      { label: tr('Plus tard'), key: 'dlg-close', refus: true, run: () => this.fermerDialogue() },
    ] : [{ label: tr('Ouvrir le deck'), key: 'dlg-deck', run: () => { this.fermerDialogue(); this.collection(); } }, fermer(this)], TENANTE.apparence);
  }

  /** Ce que dit un joueur facultatif : Kaï selon l'arc du rival, les autres selon leur maison, leur tempérament et vos duels. */
  private paroleDe(id: string): string {
    // L'arc du rival (contrat narratif §4.1) : ses mots suivent le chapitre et les résultats publics de vos duels.
    const ch = chapitre(this.etat);
    const contreKai = this.save!.historique.filter((h) => h.rencontre === 'rival-kai' || h.rencontre.startsWith('rival:') || h.rencontre === 'prologue' || h.rencontre === 'brasDroit-Cendre');
    const gagnes = contreKai.filter((h) => h.issue === 'victoire').length;
    const ligneKai = ch === 'maison'
      ? (this.etat.affiliation
        ? tr('« Alors, tu as rejoint {la} ? Moi, la Cendre m’a pris. Une partie, pour voir qui a le plus appris ? »', { la: la(this.etat.affiliation) })
        : tr('« Alors, toujours sans famille ? Moi, la Cendre m’a pris. Une partie, pour voir qui a le plus appris ? »'))
      : ch === 'voies' ? tr('« Tu as fait tomber {chef}, à ce qu’on dit. Moi, je monte aussi. {suite} »', { chef: this.etat.affiliation && cheffe(this.etat.affiliation) ? tr('ta cheffe') : tr('ton chef'), suite: gagnes > contreKai.length / 2 ? tr('Tu mènes, mais pas pour longtemps.') : tr('Et je mène, ne l’oublie pas.') })
      : tr('« Le Championnat approche. On se retrouvera là-bas, j’en suis sûr. En attendant, une dernière pour la route ? »');
    if (id === 'rival-kai') return ligneKai;
    // M10-E : les membres des familles ont la réplique de leur maison
    const MAISON: Record<Family, string> = {
      Cendre: tr('« Ici, on joue vite et on frappe fort. Une partie, pour voir ce que vaut ta braise ? »'),
      Ronce: tr('« Une partie lente, comme on les aime à la Ronce ? Prends ton temps, la nuit est longue. »'),
      Voile: tr('« Je lis déjà ton jeu… Une partie pour me prouver le contraire ? »'),
      Astre: tr('« Les astres disaient qu’on jouerait ce soir. Une partie ? »'),
    };
    const membre = id.startsWith('membre-') ? MAISON[id.slice(7) as Family] : null;
    // finalisation de la ville (passe 136) : les duels de rue du Port et de la Ville haute
    const RUE: Record<string, string> = {
      'rue-port': tr('« Au Port, une partie se joue entre deux marées. Une main, pour voir si tu tiens ? »'),
      'rue-haute': tr('« Ici, on joue sous les étoiles, et on compte chaque carte. Une partie ? »'),
    };
    // M11-C : les joueurs de la rue et les membres parlent selon leur tempérament et vos duels passés (catalogue)
    return this.replique(id, 'parole', membre ?? RUE[id] ?? tr('« Une partie, pour passer le temps ? »'));
  }

  private facultatif(id: string): void {
    const r = rencontreDef(id)!;
    const contreKai = this.save!.historique.filter((h) => h.rencontre === 'rival-kai' || h.rencontre.startsWith('rival:') || h.rencontre === 'prologue' || h.rencontre === 'brasDroit-Cendre');
    const texte = id === 'rival-kai'
      ? tr('{ligneKai} (défi facultatif, sans récompense ; vos duels contre lui : {victoires} sur {total})', { ligneKai: this.paroleDe(id), victoires: tn(contreKai.filter((h) => h.issue === 'victoire').length, '{n} victoire', '{n} victoires'), total: contreKai.length })
      : tr('{ligne} (duel de rue, sans récompense)', { ligne: this.paroleDe(id) });
    this.dire(capital(r.nom), texte, [
      { label: tr('Accepter'), key: 'dlg-duel', primary: true, run: () => this.preparer(duelFacultatif(id, this.etat, this.prochaineGraine(), this.save!.historique)) },
      { label: tr('Refuser'), key: 'dlg-close', refus: true, run: () => { this.save!.directeur = conclure(this.save!.directeur, id, false); this.persist(); this.fermerDialogue(); } },
    ], r.apparence);
  }

  /**
   * Salle des Bannières (la salle de jeu de cartes) : l'engagement OFFICIEL du défi d'une autre famille (ADR 031 §4,
   * M10-D). Les quatre bannières, chacune avec son état (famille d'accueil, défi à engager, engagé, chef vaincu, ou
   * fermé avec sa raison) ; seul ce lieu engage un défi.
   */
  private salleDesBannieres(): void {
    const e = this.etat;
    if (!e.affiliation) return this.dire(tr('La Salle des Bannières'), tr('« Le tournoi est réservé aux duellistes des familles. Revenez quand vous appartiendrez à une Voie. » La porte reste close.'), [fermer(this)]);
    this.fermerDialogue();
    const cartes = bannieres(e).map((b) => info(h('div', { class: `av-banniere fam-${b.famille} etat-${b.etat}`, 'data-key': `av-banniere-${b.famille}`, 'data-etat': b.etat },
      h('span', { class: `av-emb fam-${b.famille}`, html: emblemSvg(b.famille, 40) }),
      h('b', null, capital(la(b.famille))),
      h('span', { class: 'av-banniere-etat' }, b.etat === 'conquise' ? chefVaincu(b.famille) : ETAT_BANNIERE[b.etat]),
      b.etat === 'fermee' ? h('small', null, b.texte) : null,
      b.etat === 'engageable' ? h('button', { class: 'ville-btn primary', type: 'button', 'data-key': `dlg-engager-${b.famille}`, onclick: () => this.confirmationEngagement(b.famille) }, tr('Engager le défi…')) : null), b.etat === 'fermee' ? null : b.texte));
    this.ouvrirModal(h('div', { class: 'av-confirm av-large', 'data-key': 'av-bannieres' },
      h('h2', null, tr('La Salle des Bannières'), pastille(tr('Le maître de table montre les quatre bannières. « Ici, on engage officiellement le défi d’une famille. Entrer dans son quartier, parler à ses membres ou battre l’un d’eux dans la rue n’engage rien : c’est ici, et nulle part ailleurs. »'))),
      h('div', { class: 'av-bannieres' }, ...cartes),
      h('div', { class: 'ville-choices' }, h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-bannieres-fermer', onclick: () => this.fermerModal() }, tr('Fermer')))));
  }

  /**
   * Écran de confirmation de l'engagement (M10-D, comme celui de l'affiliation, ADR 029 §3) : ce qui est remis, ou déjà
   * possédé (affiliation quittée : rien n'est remis une seconde fois), ce que devient le deck, la suite, ce qui ne change
   * pas. L'aperçu est calculé par la machine de l'aventure (`apercuEngagement`).
   */
  private confirmationEngagement(f: Family): void {
    const e = this.etat;
    const ap = apercuEngagement(e, f);
    if (!ap.ok) { this.toast(ap.raison); return; }
    const m = MAISONS[f];
    const [c, b, ch] = ROLES.map((r) => figureDe(f, r));
    const gb = e.registre.find((g) => g.key === `basics:${f}`);
    const enjeu = (x: typeof c) => (x!.enjeu.kind === 'variante' ? tr('une variante au choix') : techniquesEnJeu(e, x!.id).length ? tr('sa Signature ∞ · {technique}', { technique: nomTechnique(m.technique) }) : tr('sa Signature ∞'));
    const enjeuDetail = (x: typeof c) => (x!.enjeu.kind === 'variante' ? auChoix(x!.enjeu.defId) : tr('la Signature ∞ {de}', { de: de(f) }));
    const remis = ap.basicsDeja
      ? [
        tr('Les quatre cartes de base {de} sont déjà à vous ({origine}) : rien n’est remis une seconde fois.', { de: de(f), origine: gb ? minuscule(origineGain(gb)) : tr('registre') }),
        ...(ap.techniqueDeja ? [tr('La Technique {technique} est déjà apprise.', { technique: nomTechnique(m.technique) })] : []),
      ].join(' ')
      : ap.techniqueDeja
        ? tr('Les quatre cartes de base {de} (I à IV) ; la Technique {technique} est déjà apprise.', { de: de(f), technique: nomTechnique(m.technique) })
        : tr('Les quatre cartes de base {de} (I à IV).', { de: de(f) });
    const deck = ap.basicsDeja
      ? tn(ap.neutres[0], 'Votre deck ne change pas ({n} carte grise).', 'Votre deck ne change pas ({n} cartes grises).')
      : tr('Une carte grise de chaque Rang cède sa place à la Basic du même Rang : {avant} → {apres} cartes grises.', { avant: ap.neutres[0], apres: ap.neutres[1] });
    this.ouvrirModal(h('div', { class: `av-confirm fam-${f}`, 'data-key': 'av-engagement' },
      h('div', { class: 'av-confirm-head' }, h('span', { class: `av-emb fam-${f}`, html: emblemSvg(f, 46) }), h('div', null, h('h2', null, tr('Engager le défi {de}', { de: de(f) })), h('p', { class: 'av-devise' }, `${m.nom} · ${m.devise}`, pastille(m.credo)))),
      ap.basicsDeja ? h('h3', null, tr('Déjà à vous')) : h('h3', { 'data-key': 'av-engagement-basics' }, tr('Vous recevrez tout de suite'), pastille(remis)),
      h('div', { class: `av-cards${ap.basicsDeja ? ' av-deja' : ''}` }, ...[1, 2, 3, 4].map((r) => cardEl(`${f}-${r}-basic`, { artSeed: this.params.artSeed, tag: 'div' }))),
      ap.basicsDeja ? h('p', { 'data-key': 'av-engagement-basics' }, remis) : null,
      !ap.basicsDeja && !ap.techniqueDeja ? (techniqueAuChef(e) ? ligneTechniqueChef(m.technique, ch!.nom) : ligneTechnique(m.technique)) : null,
      h('h3', null, tr('Votre deck')),
      h('p', { class: 'av-transition', 'data-key': 'av-engagement-deck' }, deck, ap.standard ? h('b', { class: 'av-standard' }, ` ${STANDARD}`) : null),
      h('h3', null, tr('Ensuite'), pastille(m.siege
        ? tr('Leur maison : {nom} ; ses figures reçoivent les défis {ou}. Dans le quartier, l’Épreuve (une variante de {epreuve} au choix) ; après le bras droit, la Joute de la maison (une variante de {joute} au choix).', { nom: m.nom, ou: OU_ILOT[m.ilot], epreuve: CATALOG[varianteDe(f, 1)]!.name, joute: CATALOG[varianteDe(f, 2)]!.name })
        : tr('Leur maison : {nom}, {ou}. Dans le quartier, l’Épreuve (une variante de {epreuve} au choix) ; après le bras droit, la Joute de la maison (une variante de {joute} au choix).', { nom: m.nom, ou: OU_ILOT[m.ilot], epreuve: CATALOG[varianteDe(f, 1)]!.name, joute: CATALOG[varianteDe(f, 2)]!.name }))),
      h('ol', { class: 'av-etapes' },
        ...[c, b, ch].map((x) => info(h('li', null, h('span', null, h('b', null, x!.nom), `, ${x!.titre}`), h('span', null, enjeu(x))), capital(enjeuDetail(x))))),
      h('div', { class: 'ville-choices' },
        info(h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-engager-confirmer', onclick: () => this.engager(f) }, tr('Engager le défi')), tr('Votre famille reste {la}. Les autres défis restent ouverts, dans l’ordre que vous voulez ; une défaite ne ferme rien.', { la: la(e.affiliation!) })),
        h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-engager-revenir', onclick: () => this.salleDesBannieres() }, tr('Revenir')))));
  }

  private engager(f: Family): void {
    const ap = apercuEngagement(this.etat, f);
    this.fermerModal();
    const gains = this.faire({ type: 'engager', famille: f });
    if (!gains) return;
    const notes = [
      ...(ap.basicsDeja ? [tr('Les cartes de base {de} étaient déjà à vous : rien n’est remis une seconde fois (registre des gains).', { de: de(f) })] : []),
      standardLegal(this.etat.deck, collectionDe(this.etat.registre)) ? tr('Votre deck : {format}', { format: STANDARD }) : tr('Votre deck : {deck}.', { deck: resumeDeck(this.etat.deck) }),
    ];
    this.recompense(tr('Défi {de} engagé', { de: de(f) }), gains, () => this.fondre(() => this.entrerVille(false)), notes);
  }

  // ------------------------------------------------------------------ duel

  private prochaineGraine(): number {
    const s = this.save!;
    if (this.params.qa && new URLSearchParams(location.search).has('seed')) return this.params.seed;
    return duelSeed(s.profil.graine, s.compteur);
  }

  /** Préparation (dialogue) : adversaire, lieu, enjeu, PV, rien de plus (retour du test, passe 208 : « le minimum ») ; puis le duel. */
  private preparer(prevu: DuelPrevu, forcee = false): void {
    if (prevu.rencontre === 'prologue' && this.offrirEntrainement(prevu)) return;
    this.fermerDialogue();
    // M14 : la Préparation a déjà tout dit, et la scène l'enjeu : pas de fenêtre de plus devant le duel ; M19 : la fiche de la carte de même
    if (this.verrouRecit || (this.carte && this.deLaCarte)) { this.lancer(prevu); return; }
    // avenant 09 : une variante au choix (trois cartes) à la première victoire, la suivante qui manque en revanche
    const ev = enjeuVariante(this.etat, prevu.rencontre);
    const carte = (id: string) => cardEl(id, { artSeed: this.params.artSeed, tag: 'div' });
    const enjeuEl = () => ev && 'choix' in ev ? h('div', { class: 'av-enjeu' }, h('span', null, h('b', null, tr('Une variante au choix')), h('small', null, tr('à la première victoire'))), ...ev.choix.map(carte))
      : ev ? h('div', { class: 'av-enjeu' }, h('span', null, h('b', null, nomCarte(ev.suivante)), h('small', null, tr('en revanche'))), carte(ev.suivante))
      : prevu.enjeu?.startsWith('sig-') && CATALOG[prevu.enjeu] ? h('div', { class: 'av-enjeu' }, h('span', null, h('b', null, CATALOG[prevu.enjeu]!.name), h('small', null, tr('à la première victoire'))), carte(prevu.enjeu))
      : h('span', { class: 'av-rien' }, tr('Aucune récompense en jeu.'));
    const p1 = prevu.config.players.p1.hp;
    const p2 = prevu.config.players.p2.hp;
    const panel = h('div', { class: 'av-confirm av-prep', 'data-key': 'av-preparation' },
      h('div', { class: 'av-confirm-head' }, h('img', { class: 'ville-portrait', alt: '', src: portraitUrl(prevu.personnalite, this.params.artSeed) }), h('div', null, h('h2', null, prevu.titre), h('p', { class: 'av-devise' }, LIEU[prevu.venue]))),
      h('dl', { class: 'av-fiche' },
        h('dt', null, tr('En jeu')), h('dd', null, prevu.rencontre.startsWith('gardien:') && prevu.enjeu ? h('div', { class: 'av-enjeu' }, h('span', null, h('b', null, nomCarte(prevu.enjeu)), h('small', null, tr('si vous gagnez'))), carte(prevu.enjeu)) : enjeuEl()),
        ...(techniquesEnJeu(this.etat, prevu.rencontre).length ? [h('dt', null, tr('Technique')), h('dd', { 'data-key': 'av-tech-en-jeu' }, ...techniquesEnJeu(this.etat, prevu.rencontre).map((tq) => info(h('b', null, nomTechnique(tq)), TECHNIQUES[tq].text)), h('small', null, ' ', tr('à la première victoire')))] : []),
        h('dt', null, tr('Points de vie')), h('dd', { 'data-key': 'av-pv-duel' }, tr('Vous'), ' ', h('b', null, String(p1)), ' · ', prevu.personnalite.name, ' ', h('b', null, String(p2)))),
      h('div', { class: 'ville-choices' },
        h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-duel-go', onclick: () => this.lancer(prevu) }, tr('Commencer le duel')),
        forcee ? null : h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-duel-back', onclick: () => this.fermerModal() }, tr('Plus tard'))),
      forcee ? h('p', { class: 'av-aide', 'data-key': 'av-duel-force' }, tr('Ce duel ne se refuse pas.'), pastille(tr('Vous pourrez l’abandonner depuis le menu du duel, sans rien perdre.'))) : null);
    this.ouvrirModal(panel, forcee);
  }

  private lancer(prevu: DuelPrevu, resume?: DuelAventure): void {
    this.fondre(() => this.monterDuel(prevu, resume));
  }

  /** Le duel monté sous le noir ; le rideau se lève une fois le plateau peint. */
  private monterDuel(prevu: DuelPrevu, resume?: DuelAventure): void {
    const s = this.save!;
    let duel = resume;
    if (!duel) {
      const o = ouvrirDuel(s, prevu, new Date().toISOString());
      if (o.refus) this.toast(o.refus);
      duel = o.duel;
      this.persist();
    }
    // M11-A : la rencontre forcée devient un duel (le personnage reprendra sa place au retour)
    this.force = null;
    this.rivalScene = null;
    this.alerte = null;
    this.cacherVille();
    this.ecran = 'duel';
    this.d.shellHost.hidden = true;
    this.d.shellHost.className = 'shell';
    this.d.shellHost.replaceChildren();
    const arena = this.d.ensureArena(prevu.personnalite, prevu.venue);
    arena?.setStaging('duel');
    arena?.setPaused(false);
    this.d.app.hidden = false;
    const id = duel.id;
    const session = new DuelSession({
      app: this.d.app, arena, config: duel.config, params: { ...this.params, ...(this.save?.profil.apparence ? { apparence: this.save.profil.apparence } : {}) }, scenario: null, personality: prevu.personnalite, product: { menu: true }, resume: duel.commands,
      onTool: (t) => {
        if (t === 'menu') { void this.menuDuel(); return true; }
        if (t === 'help') { this.aideDuel(); return true; }
        // M12 : un conseil lu (« Compris ») est mémorisé dans la sauvegarde de l'aventure
        if (t.startsWith('tip:') && this.save) { this.save.conseils = conseilLu(this.save.conseils, t.slice(4)); this.persist(); this.live?.session.render(); return true; }
        // M17 (B3) : « Revoir en leçon » : proposée au prochain moment calme
        if (t.startsWith('lecon:')) { const id = t.slice(6); if (estLeconId(id)) ecrireLecons(stockageLecons(), leconARevoir(lireLecons(stockageLecons()), id)); return true; }
        return false;
      },
      tip: (c) => (this.save && conseilsPermis(location.search) && lireConseils(stockageLocal()) ? duelTip(c, [...(this.save.conseils ?? []), ...conseilsEteints(lireLecons(stockageLecons()).faites)]) : null),
      onCommand: (c) => this.pointDeSauvegarde(id, c),
      onEnded: (c) => this.finDuel(c, false),
      // M13 : le rôle musical de la rencontre (Kaï, Championnat, Finale, Maison, duel ordinaire)
      musique: roleDuelAventure(prevu.rencontre, prevu.personnalite.id),
      lieu: prevu.venue,
      finale: this.finale,
    });
    this.live = { session, duel, prevu };
    this.pointDeSauvegarde(id, session.controller);
    // M20 : au premier duel, les effets du coup final se préparent sous le noir
    const pret = this.finale && this.rideau.noir ? prechaufferFinale(this.params.artSeed) : null;
    if (this.sansMouvement) { if (pret) void pret.then(() => this.rideau.ouvrir()); else this.rideau.ouvrir(); return; }
    void (pret ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => this.rideau.ouvrir())));
  }

  private pointDeSauvegarde(id: string, c: Controller): void {
    const d = this.save?.duel;
    if (!d || d.id !== id) return;
    d.commands = structuredClone(c.match.commands);
    d.hash = c.match.hash();
    d.turn = c.match.state.turn;
    this.persist();
  }

  private reprendreDuel(d: DuelAventure): void {
    const check = verifierDuel(d);
    const prevu = this.prevuDe(d);
    if (!check.ok || !prevu) {
      void this.repriseImpossible(d, check.ok ? tr('Rencontre inconnue.') : check.reason, prevu);
      return;
    }
    this.lancer(prevu, d);
  }

  /**
   * Duel qui ne peut pas être repris exactement (règles d'une autre version, données altérées) : comme le jeu standard
   * (fiche de la RC, T1), le recommencer depuis le début (même rencontre, même configuration), le retirer sans qu'il
   * compte, ou plus tard. Une rencontre inconnue ne peut qu’être retirée.
   */
  private async repriseImpossible(d: DuelAventure, raison: string, prevu: DuelPrevu | null): Promise<void> {
    const r = prevu
      ? await confirmDialog({ title: tr('Reprise exacte impossible'), text: tr('{raison} Vous pouvez recommencer ce duel depuis le début (même adversaire, même configuration) ou le retirer sans qu’il soit compté.', { raison }), confirm: tr('Recommencer depuis le début'), alt: { label: tr('Retirer ce duel'), key: 'drop' }, cancel: tr('Plus tard') })
      : 'drop';
    const s = this.save;
    if (!s || s.duel?.id !== d.id) return;
    if (r === 'confirm' && prevu) {
      s.duel = { ...d, commands: [], hash: '', turn: 0, rules: REGLES_DUEL, catalog: CATALOG_AVENTURE };
      this.persist();
      this.lancer(prevu, s.duel);
    } else if (r === 'drop') {
      s.duel = null;
      this.persist();
      this.toast(prevu ? tr('Duel en cours retiré (non compté).') : tr('Reprise exacte impossible : {raison} Duel en cours retiré (non compté).', { raison }));
      this.fondre(() => this.entrerVille(false));
    }
  }

  private prevuDe(d: DuelAventure): DuelPrevu | null {
    const [k, a, b] = d.rencontre.split(':');
    const e = this.etat;
    const base = d.rencontre === 'prologue' ? duelPrologue(d.seed)
      : figureOuNull(d.rencontre) ? duelFigure(d.rencontre, e, d.seed, e.vaincues.includes(d.rencontre))
      : k === 'epreuve' ? duelEpreuve(a as Family, e.competitions.epreuves[a as Family]?.etape ?? 0, e, d.seed, !!e.competitions.epreuves[a as Family]?.gagnee)
      : k === 'joute' ? duelJoute(a as Family, e, d.seed, !!e.competitions.joutes[a as Family]?.gagnee)
      : k === 'champ' ? duelChampionnat(a as 'poule' | 'miroir' | 'finale', e, d.seed, b as Family | undefined)
      : k === 'rival' && a && isKId(a) ? duelRival(a, e, d.seed)
      : rencontreDef(d.rencontre) ? duelFacultatif(d.rencontre, e, d.seed, this.save!.historique) : null;
    return base ? { ...base, config: d.config } : null;
  }

  /** « ? » pendant un duel : les règles, sans quitter la table (passe 259 : le bouton n'ouvrait rien dans l'aventure). */
  private aideDuel(): void {
    const live = this.live;
    if (!live || document.querySelector('.av-pause')) return;
    live.session.suspended = true;
    this.ouvrirAide({ standard: false, equipees: live.duel.config.players.p1.techniques }, tr('Reprendre le duel'), () => { live.session.suspended = false; });
  }

  /** La fenêtre « Aide et règles », pendant un duel ou depuis le menu de la ville (`shell/help.ts`). */
  private ouvrirAide(o: OptionsAide, retourTexte: string, puis: () => void): void {
    const fermer = () => { overlay.remove(); document.removeEventListener('keydown', onKey, true); puis(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); fermer(); } };
    const retour = h('button', { class: 'btn', type: 'button', 'data-key': 'aide-retour', onclick: fermer }, retourTexte);
    const overlay = h('div', { class: 'overlay sh-confirm av-pause', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Aide et règles') },
      h('div', { class: 'dialog sh-dialog av-aide-duel' }, h('div', { class: 'av-aide-tete' }, h('h2', null, tr('Aide et règles')), retour), contenuAide(o)));
    document.addEventListener('keydown', onKey, true);
    document.body.append(overlay);
    retour.focus({ preventScroll: true });
  }

  /** Menu de pause du duel (Échap ou bouton Menu) : reprendre, sauvegarder et quitter, abandonner (confirmé). */
  private async menuDuel(): Promise<void> {
    const live = this.live;
    if (!live || document.querySelector('.av-pause')) return;
    live.session.suspended = true;
    const choix = await new Promise<string>((resolve) => {
      const close = (v: string) => { overlay.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close('resume'); } };
      const b = (label: string, key: string, v: string, cls: string[] = []) => h('button', { class: `btn ${cls.join(' ')}`, type: 'button', 'data-key': key, onclick: () => close(v) }, label);
      const overlay = h('div', { class: 'overlay sh-confirm av-pause', role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'dialog sh-dialog' },
          h('h2', null, tr('Duel en pause')),
          h('p', null, tr('Contre {name}. Le duel est sauvegardé à chaque action : en le quittant, vous le reprendrez exactement où il en est.', { name: live.prevu.personnalite.name })),
          h('div', { class: 'btn-row' }, b(tr('Abandonner…'), 'menu-abandon', 'abandon', ['ghost', 'danger']), b(tr('Sauvegarder et quitter'), 'menu-quit', 'quit', ['ghost']), b(this.params.tour === 'assiste' ? tr('Tour : assisté') : tr('Tour : classique'), 'menu-tour', 'tour', ['ghost']), b(tr('Reprendre le duel'), 'menu-resume', 'resume'))));
      document.addEventListener('keydown', onKey, true);
      document.body.append(overlay);
      overlay.querySelector<HTMLElement>('[data-key="menu-resume"]')?.focus();
    });
    live.session.suspended = false;
    if (choix === 'tour') { this.basculerTour(); live.session.render(); return this.menuDuel(); }
    if (choix === 'quit') return this.quitterDuel();
    if (choix === 'abandon') {
      const a = await confirmDialog({ title: tr('Abandonner le duel ?'), text: tr('Compté comme un abandon : rien n’est perdu, le défi reste ouvert.'), confirm: tr('Abandonner'), danger: true });
      if (a === 'confirm' && this.live === live) this.finDuel(live.session.controller, true);
    }
  }

  /** Passe 243 : le réglage de la qualité graphique de la ville, tel qu'il se lit dans le menu. */
  private etatQualite(): string {
    const q = this.town?.qualite();
    // ville pas encore construite (Préparation du Récit guidé) : le réglage seul, son niveau n'existe pas encore
    if (!q) return qualiteAutoPermise(location.search, lireQualite(stockageLocal())) ? tr('automatique') : tr('toujours complète');
    if (!q.auto) return tr('toujours complète');
    const niveau = q.niveau === 'full' ? tr('complète') : q.niveau === 'nobloom' ? tr('réduite') : tr('minimale');
    return q.logiciel ? tr('automatique, {niveau} (pas de carte graphique utilisée)', { niveau }) : tr('automatique, {niveau}', { niveau });
  }

  /** Passe 243 : repli automatique de la qualité (par défaut) ou rendu toujours complet. */
  private basculerQualite(): void {
    const t = this.town;
    const auto = !(t ? t.qualite().auto : qualiteAutoPermise(location.search, lireQualite(stockageLocal())));
    ecrireQualite(stockageLocal(), auto ? 'auto' : 'fixe');
    t?.setQualiteAuto(auto);
  }

  /** M18 (P1) : bascule le tour du duel (assisté ↔ classique), mémorisé dans ce navigateur ; l'adresse l'emporte. */
  private basculerTour(): void {
    if (tourDeLAdresse(location.search)) return;
    this.params.tour = this.params.tour === 'assiste' ? 'classique' : 'assiste';
    ecrireTour(this.params.tour);
  }

  private quitterDuel(): void {
    const live = this.live;
    if (!live) return;
    this.live = null;
    live.session.suspended = true;
    this.persist();
    this.fondre(() => {
      live.session.dispose();
      this.d.app.hidden = true;
      this.toast(tr('Duel sauvegardé : « Continuer l’aventure » le reprendra.'));
      this.titre();
    });
  }

  /** Fin de duel : faits publics → machine de l'aventure → registre ; une seule écriture ; puis le résultat. */
  finDuel(c: Controller, abandon: boolean, forcee?: Issue): void {
    const live = this.live;
    if (!live || !this.save) return;
    this.live = null;
    live.session.suspended = true;
    const v = viewFor(c.match.state, 'p1');
    const issue: Issue = forcee ?? (abandon ? 'abandon' : v.winner === 'me' ? 'victoire' : 'defaite');
    const conclure = (variante?: string) => {
      if (!this.save) return;
      const fin = conclureDuel(this.save, live.duel, c.match.events, issue, v.turn, new Date().toISOString(), variante);
      if (fin.refus) this.toast(fin.refus);
      this.persist();
      this.dernierResultat = { prevu: live.prevu, issue, gains: fin.gains, turns: v.turn, faits: fin.faits, pv: fin.pv, choisie: variante !== undefined };
    };
    // le plateau reste à l'écran : le dernier coup respire, puis le noir, et l'écran suivant se monte derrière lui (tout est déjà écrit)
    const sortir = (ecran: () => void) => {
      const aller = () => this.fondre(() => { live.session.dispose(); this.d.app.hidden = true; ecran(); });
      // M20 : le coup final a déjà tenu son image
      if (abandon || this.sansMouvement) aller(); else setTimeout(aller, live.session.enFinale ? TEMPS_FINALE.avantNoir : FONDUS.finDuel);
    };
    // Avenant 09 : la première victoire qui donne une variante la laisse choisir (A, B ou C). En QA, sans `?choix=1`, la
    // variante A est prise d'office (parcours d'avant l'avenant inchangés).
    const choix = issue === 'victoire' ? choixVariante(this.save.etat, live.duel.rencontre) : null;
    if (!choix || (this.params.qa && new URLSearchParams(location.search).get('choix') !== '1')) {
      conclure(choix?.[0]);
      sortir(() => this.resultat());
      return;
    }
    // passe 259 : le résultat vient sous le noir, lui aussi (coupe nette avant) ; un second clic pendant le fondu ne compte pas
    let prise = false;
    sortir(() => this.choisirVariante(live.prevu, choix, (id) => {
      if (prise) return;
      prise = true;
      conclure(id);
      this.fondre(() => this.resultat());
    }));
  }

  /** Avenant 09 : écran du choix de la variante, après une victoire qui en donne une ; rien n'est écrit avant le choix. */
  private choisirVariante(prevu: DuelPrevu, ids: readonly string[], ok: (v: string) => void): void {
    this.ecran = 'choix';
    this.d.arena()?.setStaging('portrait');
    this.d.arena()?.setPaused(false);
    son().jouer('gain');
    const ident = CATALOG[ids[0]!]!;
    const decor = this.finale ? decorResultat(true, this.sansMouvement) : null;
    const carteDuChoix = (id: string) => (this.finale
      ? h('div', { class: 'av-choix-vol' }, h('div', null, h('div', { class: 'rev-face dos', 'aria-hidden': 'true' }, backEl(this.params.artSeed)), h('div', { class: 'rev-face devant' }, carteEnGrand(id, this.params.artSeed))))
      : cardEl(id, { artSeed: this.params.artSeed, tag: 'div' }));
    this.ecranShell('scr-result av-scr', ...(decor ? [decor.el] : []),
      h('section', { class: `av-titre av-resultat av-ecran-choix${this.finale ? ' av-finale av-serre issue-victoire' : ''}`, 'data-screen': 'av-choix' },
        decouperTitre(prevu.titre).genre ? h('p', { class: 'av-surtitre' }, decouperTitre(prevu.titre).genre!) : null,
        this.finale ? motResultat(tr('Victoire')) : h('h1', { class: 'av-h1' }, tr('Victoire')),
        h('p', { class: 'av-trait' }, h('span', null, tr('contre'), ' ', h('b', null, decouperTitre(prevu.titre).adversaire))),
        h('div', { class: 'av-bilan-panneau' },
          h('h3', { class: 'av-choix-consigne' }, tr('Choisissez votre {name}', { name: ident.name }), pastille(ids.length > 2 ? tr('La variante choisie entre au registre et remplace la carte de base dans votre deck. Les deux autres se gagnent ensuite, en revanche ou au titre du Championnat.') : tr('La variante choisie entre au registre et remplace la carte de base dans votre deck. L’autre se gagne ensuite, en revanche ou au titre du Championnat.'))),
        h('div', { class: 'av-choix-cartes' }, ...ids.map((id, i) => {
          const d = CATALOG[id]!;
          return h('div', { class: 'av-choix-carte', 'data-key': `av-choix-carte-${id}`, style: `--k:${i}` },
            carteDuChoix(id),
            h('b', null, h('span', { class: 'av-choix-lettre' }, 'ABC'[variantesIdentite(d.identity).indexOf(id)] ?? ''), d.effect ? EFFECTS[d.effect].name : d.name),
            h('small', null, d.effect ? EFFECT_SUMMARY[d.effect] : ''),
            bouton(tr('Prendre cette carte'), () => ok(id), `av-choix-${id}`, i === 0));
        })))));
    this.quitterFin = decor ? () => decor.arreter() : null;
    this.rideau.ouvrir();
  }

  private resultat(): void {
    const r = this.dernierResultat!;
    this.ecran = 'resultat';
    // M13 : après le jingle de fin, l'écran de résultat joue le lounge
    son().musique.vouloir({ version: 'I-2' });
    // M20 : les cartes gagnées à montrer en grand (pas celle que le joueur vient de choisir, ni un paquet de cartes)
    const revelees = this.finale && !r.choisie ? aReveler(r.gains) : [];
    // M11-E : une carte gagnée s'entend (après le son de fin du duel) ; révélée, au moment où elle se retourne
    if (r.gains.length && !revelees.length) setTimeout(() => son().jouer('gain'), 900);
    this.d.arena()?.setStaging('portrait');
    this.d.arena()?.setPaused(false);
    const titre = ISSUE[r.issue];
    const prologue = r.prevu.rencontre === 'prologue';
    const note = noteResultat(r.prevu.rencontre, r.issue, r.gains, !!r.choisie, this.save?.etat.competitions);
    // retour du test (2026-11-04) : « trop en vrac, pas assez mis en structure » : l'issue, l'adversaire, puis un bilan en
    // cases titrées (entraînement, ce que la foule a vu), les cartes gagnées avec leur nom, la note du moment à part
    const t = decouperTitre(r.prevu.titre);
    const pvMonte = r.pv[1] > r.pv[0];
    const stat = (n: number, legende: string) => h('div', { class: 'av-stat' }, h('b', null, String(n)), h('span', null, legende));
    const cartes = r.gains.flatMap((g) => gainLegendes(g, this.params.artSeed));
    const decor = this.finale && r.issue !== 'abandon' ? decorResultat(r.issue === 'victoire', this.sansMouvement) : null;
    const pvApres = h('b', null, String(r.pv[1]));
    const section = h('section', { class: `av-titre av-resultat av-accroche issue-${r.issue}${this.finale ? ` av-finale${prologue || cartes.length > 4 ? ' av-serre' : ''}${r.choisie ? ' av-deja' : ''}` : ''}${revelees.length ? ' en-attente' : ''}`, 'data-screen': 'av-resultat' },
        t.genre ? h('p', { class: 'av-surtitre' }, t.genre) : null,
        this.finale ? motResultat(titre) : h('h1', { class: 'av-h1' }, titre),
        h('p', { class: 'av-trait' }, h('span', null, tr('contre'), ' ', h('b', null, t.adversaire), t.detail ? ` · ${t.detail}` : '', ` · ${tn(r.turns, '{n} tour', '{n} tours')}`)),
        h('div', { class: 'av-bilan-panneau' },
          h('div', { class: 'av-bilan-cases' },
            h('div', { class: 'av-bilan-case' },
              h('h3', null, tr('Entraînement'), pastille(r.prevu.rencontre.startsWith('gardien:') ? tr('Ce duel met une carte en jeu, pas de PV.') : pvMonte ? tr('+{PV_PAR_COMBAT} PV pour une victoire qui apporte quelque chose : première contre cet adversaire, duel du récit ou carte gagnée.', { PV_PAR_COMBAT }) : r.issue === 'victoire' ? tr('Vos PV ne montent pas : vous aviez déjà vaincu cet adversaire, et ce duel n’apporte aucune carte.') : tr('Seule une victoire fait monter vos PV ; vous ne perdez rien.'))),
              h('p', { class: 'av-pv', 'data-key': 'av-pv' }, ...(pvMonte
                ? [h('span', { class: 'av-pv-avant' }, String(r.pv[0])), h('span', { class: 'av-fleche', 'aria-label': tr('passent à') }, '→'), pvApres, h('small', null, ' ', tr('PV'))]
                : [h('b', null, String(r.pv[0])), h('small', null, ' ', tr('PV'))])),),
            prologue ? h('div', { class: 'av-bilan-case', 'data-key': 'av-faits' },
              h('h3', null, tr('Ce que la foule a vu')),
              h('div', { class: 'av-stats' },
                stat(r.faits.assautsGagnes, tn(r.faits.assautsGagnes, 'Clash gagné en Assaut', 'Clashes gagnés en Assaut')),
                stat(r.faits.gardesGagnees, tn(r.faits.gardesGagnees, 'Clash gagné en Garde', 'Clashes gagnés en Garde')),
                stat(r.faits.interferencesReussies, tn(r.faits.interferencesReussies, 'Interférence réussie', 'Interférences réussies')))) : null),
          h('div', { class: 'av-bilan-gains' },
            h('h3', null, r.gains.length ? tr('Entre au registre') : tr('Récompense')),
            cartes.length ? h('div', { class: `av-gains${cartes.length > 8 ? ' nombreuses' : cartes.length <= 2 ? ' peu' : ''}` }, ...cartes) : h('p', { class: 'av-bilan-rien' }, tr('Aucune carte cette fois.'))),
          h('p', { class: 'av-bilan-note' }, note)),
        h('div', { class: 'av-items' }, ...this.suitesResultat(r.prevu.rencontre, r.issue)));
    this.ecranShell('scr-result av-scr', ...(decor ? [decor.el] : []), section);
    const monter = (attente: number) => { if (pvMonte && this.finale && !this.sansMouvement) compter(pvApres, r.pv[0], r.pv[1], attente); };
    if (revelees.length) this.reveler(revelees, section, decor, () => monter(500));
    else {
      this.quitterFin = decor ? () => decor.arreter() : null;
      monter(r.choisie ? 700 : 1900);
    }
    this.rideau.ouvrir();
  }

  /** M20 : la carte gagnée montrée en grand, puis rangée dans sa case ; le bilan attend qu'elle soit rangée. */
  private reveler(cartes: ReturnType<typeof aReveler>, section: HTMLElement, decor: ReturnType<typeof decorResultat> | null, bilan: () => void): void {
    const attente = [...section.querySelectorAll<HTMLElement>('.av-bilan-panneau, .av-items')];
    for (const el of attente) el.inert = true;
    const derniere = cartes.at(-1)!;
    const image = section.querySelector<HTMLElement>(derniere.genre === 'carte' ? `.av-gains [data-def="${derniere.id}"]` : '.av-gains .av-tech');
    const caseGain = image?.closest<HTMLElement>('.av-gain') ?? null;
    caseGain?.classList.add('vient');
    const rev = new Revelation({
      hote: this.d.shellHost, cartes, artSeed: this.params.artSeed, sansMouvement: this.sansMouvement,
      cible: () => image,
      onRetourne: () => son().jouer('gain'),
      onRange: () => { section.classList.remove('en-attente', 'derriere'); section.classList.add('range'); bilan(); },
      onFini: () => {
        for (const el of attente) el.inert = false;
        caseGain?.classList.remove('vient');
        caseGain?.classList.add('posee');
        section.querySelector<HTMLElement>('[data-shell-primary]')?.focus({ preventScroll: true });
      },
    });
    // le mot « Victoire » d'abord, le temps de le lire
    const m = window.setTimeout(() => { rev.lancer(); section.classList.add('derriere'); }, this.sansMouvement ? 0 : TEMPS_FINALE.avantCarte);
    this.quitterFin = () => { window.clearTimeout(m); rev.arreter(); decor?.arreter(); };
  }

  private apresResultat(): void {
    if (this.proposerLecons(() => this.apresResultat())) return;
    const r = this.dernierResultat!;
    const rencontre = r.prevu.rencontre;
    this.d.arena()?.setPaused(true);
    if (rencontre === 'prologue') {
      this.save!.ville = { ilot: 'quai', pos: { x: 12.4, z: 1.3 } };
      this.persist();
      this.entrerVille(false);
      // ville déjà montée (sans rechargement pendant le duel) : le joueur revient aussi devant la foule
      this.town?.place({ x: 12.4, z: 1.3 }, 'droite');
      this.scenesFoule();
      return;
    }
    if (rencontre.startsWith('champ:')) {
      // M10-E : on revient devant le héraut si l'on venait de la Grande Cour, sinon à la porte de l'arène
      const cour = this.town?.ilotId() === 'cour';
      const titre = rencontre === 'champ:finale' && this.etat.competitions.championnat.titre && r.issue === 'victoire';
      const proclamer = (cadre?: CadreDialogue | null) => this.dire(tr('Le Championnat des Champions'), cour
        ? tr('La Grande Cour déborde jusqu’au Belvédère. Sur l’estrade, les quatre chefs lèvent leur bannière, et le héraut proclame : « Le titre de la ville vous revient : personne ne joue mieux ! » Kaï vous tend la main : « Personne en ville ne joue mieux que toi. Je le savais depuis le premier soir. »')
        : [tr('La foule envahit le Parvis. Les quatre chefs se lèvent ; Kaï vous tend la main : « Personne en ville ne joue mieux que toi. Je le savais depuis le premier soir. »'), ...(this.quaiRangs ? [tr('Le héraut vous attend dans la Grande Cour pour la proclamation.')] : [])].join(' '), [fermer(this)], undefined, false, cadre);
      // M11 (cinématiques) : le titre, plan large de la place jusqu'au héraut et au joueur, puis la proclamation sur eux
      if (titre && this.cineActives && aJouer('titre', this.save!.cinematiques)) {
        this.sceneEntree = async () => {
          const t = this.town;
          if (!t || !this.scene('titre')) { son().jouer('titre'); proclamer(); return; }
          son().jouer('titre');
          const hr = cour ? this.ou('pnj-commis-40') : null;
          const j = { ...t.walker().pos };
          await this.jouerCine({ bandes: true, carton: { lieu: tr('Le titre de la ville'), ligne: tr('personne ne joue mieux') } }, plansTitre(hr, j, t.cameraParams()), t.ready());
          proclamer(hr ? cadreDialogue(hr, j) : cadreDialogue(j));
        };
        this.entrerVille(false, cour ? 'npc-heraut' : 'porte-arene');
        return;
      }
      this.entrerVille(false, cour ? 'npc-heraut' : 'porte-arene');
      if (titre) { son().jouer('titre'); proclamer(); }
      return;
    }
    const comp = rencontre.match(/^(epreuve|joute):(\w+)$/);
    // M11-A : pas de second duel de Kaï au retour d'un duel contre lui ; devant le personnage seulement s'il est encore là
    this.retourKai = rencontre.startsWith('rival:') || rencontre === 'brasDroit-Cendre' || rencontre === 'rival-kai';
    const cible = comp ? `${comp[1]}-${comp[2]}` : rencontre;
    const ici = this.town?.ilotId();
    // M11 (cinématiques) : un chef vaincu, sa Signature gagnée : il s'incline, carton de la Signature
    const fig = figureOuNull(rencontre);
    if (fig?.role === 'chef' && r.issue === 'victoire' && r.gains.some((g) => g.kind === 'signature')) this.sceneEntree = () => this.sceneChef(fig);
    this.entrerVille(false, ici && this.posesDe(ici).some((p) => p.id === cible) ? `npc-${cible}` : undefined);
  }

  /** P4 et P5 : la foule, Kaï, puis le premier émissaire s'avance (les quatre ont invité). */
  private scenesFoule(): void {
    const e = this.etat;
    const victoire = e.prologue === 'victoire';
    // M11 (cinématiques) : la foule cadrée avec le joueur, Kaï s'il est là, puis l'émissaire qui fend la foule
    const t = this.town;
    const j = t ? { ...t.walker().pos } : null;
    const foule = FOULE.map((f) => this.ou(f.apparence) ?? f.at);
    const cadreFoule = j ? cadreGroupe([...foule, j]) : null;
    const kai = this.ou('braise');
    // l'émissaire n'entre en scène qu'en fendant la foule
    if (e.premier && !e.scenes.includes('P6')) t?.cacherNpc(emissaire(e.premier).apparence, true);
    this.dire(tr('La foule'), victoire ? tr('« Des cartes grises ont battu la Braise du quai ! Des cartes de rien ! »') : tr('« Avec des cartes grises, tenir tête à Kaï jusqu’au bout… Des cartes de rien ! »'), [{
      label: tr('Suivant'), key: 'dlg-next', primary: true, run: () => this.dire('Kaï', victoire ? tr('« La prochaine fois, je ne te ferai pas de cadeau. »') : tr('« Pas mal. Avec des cartes grises. »'), [{
        label: tr('Suivant'), key: 'dlg-next', primary: true, run: () => { void this.emissaireFendLaFoule(e.premier ?? 'Astre', foule); },
      }], KAI_PROLOGUE.apparence, false, j && kai ? cadreDialogue(kai, j) : cadreFoule),
    }], undefined, false, cadreFoule);
  }

  /** P5 : le premier émissaire fend la foule jusqu'au joueur (une fois, en cinématique), puis présente sa famille. */
  private async emissaireFendLaFoule(f: Family, foule: readonly Vec2[]): Promise<void> {
    const t = this.town;
    const em = emissaire(f);
    const at = this.ou(em.apparence);
    if (!t || !at || !this.scene('prologue-foule')) { t?.cacherNpc(em.apparence, false); this.emissaireDialog(f, t && at ? cadreDialogue(at, t.walker().pos) : null); return; }
    this.fermerDialogue();
    const j = { ...t.walker().pos };
    const depart = { x: Math.min(t.ilot.bounds.x1 - 1, at.x + 4.5), z: at.z };
    const [groupe, duo] = plansEmissaire(foule, at, j);
    // encore caché : il gagne le bord de la rue, et n'apparaît qu'à la coupe
    await t.walkNpc(em.apparence, depart, 1000, 'gauche');
    await this.jouerCine({ bandes: true, garder: true }, [
      // coupe sur la foule : l'émissaire part du bord de la rue, hors du cadre d'avant
      { ...groupe!, mouvement: 'coupe', action: async () => { t.cacherNpc(em.apparence, false); void t.walkNpc(KAI_PROLOGUE.apparence, KAI_ECART, 1.2, regardVers(KAI_ECART, j)); } },
      { ...duo!, action: () => t.walkNpc(em.apparence, at, 1.5, regardVers(at, j)), finir: () => { void t.walkNpc(em.apparence, at, 1000, regardVers(at, j)); } },
    ]);
    if (this.town !== t) return;
    this.emissaireDialog(f, cadreDialogue(at, j));
  }

  /** Un chef vaincu (Signature gagnée, une fois par famille) : il s'incline ; carton de la Signature. */
  private async sceneChef(fig: ReturnType<typeof figure>): Promise<void> {
    const t = this.town;
    if (!t || !this.scene(`chef-${fig.famille}`)) return;
    const chef = this.ou(fig.apparence);
    const j = { ...t.walker().pos };
    await this.jouerCine({ bandes: true, carton: { lieu: tr('{nom} s’incline', { nom: fig.nom }), ligne: tr('Signature {de} gagnée', { de: de(fig.famille) }) } }, chef ? plansChef(chef, j) : plansAffiliation(j), t.ready());
  }

  // ------------------------------------------------------------------ fenêtres

  dire(titre: string, texte: string, tous: Choix[], apparence?: string, forcee = false, cadre?: CadreDialogue | null, panneau = false): void {
    const choix = this.verrouRecit ? tous.filter((c) => !c.refus) : tous;
    // une réplique qui en suit une autre : le cadre reste en place, seul le texte change
    const prec = this.dialog;
    const enchaine = !this.sansMouvement && !!prec && prec.classList.contains('av-panneau') === panneau;
    const memeVoix = enchaine && prec.querySelector('.ville-dialog-body > b')?.textContent === titre;
    if (enchaine) prec.remove();
    this.fermerDialogue();
    this.town?.setInputLocked(true);
    cadre ??= this.cadreScene(apparence, panneau);
    // M11 : dialogue de scène, cadré (la caméra glisse sur le ou les personnages ; bandes gardées si la scène les tient)
    if (cadre && this.town && this.cineActives) {
      const town = this.town;
      const plan: Cadrage = {
        at: cadre.at, ...(cadre.zoom !== undefined ? { zoom: cadre.zoom } : {}), ...(cadre.hauteur !== undefined ? { hauteur: cadre.hauteur } : {}),
        ...(cadre.sujets ? { sujets: cadre.sujets } : {}), ...(cadre.serre !== undefined ? { serre: cadre.serre } : {}), tau: 0.65,
      };
      // M14 : la scène s'ouvre sur un lent travelling avant, sorti du noir
      if (this.verrouRecit && this.rideau.noir && cadre.sujets && !this.sansMouvement) {
        town.cadrer({ ...plan, serre: (cadre.serre ?? 1) * SERRE_OUVERTURE }, true);
        setTimeout(() => { if (this.town === town && this.cadreGarde) town.cadrer({ ...plan, tau: TAU_OUVERTURE }); }, 80);
      } else town.cadrer(plan, this.sansMouvement || this.rideau.noir);
      this.cadreGarde = true;
      if (cadre.bandes && !this.sceneBandes) { this.bandesEcran().prendre(); this.sceneBandes = true; }
    }
    if (!cadre?.bandes && this.sceneBandes) { this.sceneBandes = false; this.bandesEcran().rendre(); }
    const box = h('div', { class: `ville-dialog${panneau ? ' av-panneau' : ''}${enchaine ? ' enchaine' : ''}${memeVoix ? ' meme-voix' : ''}`, role: 'dialog', 'aria-label': titre });
    if (apparence) {
      const p = personnalite(apparence, { nom: titre, titre: '' });
      box.append(h('img', { class: 'ville-portrait', alt: '', src: portraitUrl(p, this.params.artSeed) }));
    }
    const row = h('div', { class: 'ville-choices' }, ...choix.map((c) => info(h('button', { class: `ville-btn${c.primary ? ' primary' : ''}`, type: 'button', 'data-key': c.key, onclick: () => c.run() }, ...(panneau ? ligneMenu(c.label) : [c.label])), c.info)));
    box.append(h('div', { class: 'ville-dialog-body' }, h('b', null, titre), texte ? h('p', null, texte) : null, row));
    // M14 : une scène du Récit guidé ne se quitte pas à Échap, sauf si elle a un bouton pour se fermer
    const tenue = this.dialogueTenu = forcee || (this.verrouRecit && !choix.some((c) => c.key === 'dlg-close'));
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (!tenue) this.fermerDialogue(); } });
    document.body.append(box);
    this.dialog = box;
    (row.querySelector<HTMLButtonElement>('.primary') ?? row.querySelector('button'))?.focus({ preventScroll: true });
  }

  /** M14 : en Récit guidé, un dialogue sans cadre écrit est cadré comme une scène, sur son personnage et le joueur. */
  private cadreScene(apparence: string | undefined, panneau: boolean): CadreDialogue | null {
    const t = this.town;
    if (!t || panneau || this.cadreGarde || this.ecran !== 'ville' || this.host?.hidden || !this.verrouRecit) return null;
    const j = t.walker().pos;
    const at = apparence ? this.ou(apparence) : null;
    return at ? cadreDialogue(at, j) : cadreDialogue(j);
  }

  fermerDialogue(): void {
    const d = this.dialog;
    const ouvert = !!d;
    this.sansFocus = false;
    if (d?.isConnected) effacer(d, 'ville-dialog', 'ville-dialog-sortie', this.sansMouvement || this.rideau.noir);
    this.dialog = null;
    // M11 : la caméra laissée sur un cadre (cinématique, dialogue de scène) revient au joueur quand son dialogue se ferme,
    // une tâche plus tard : une réplique qui enchaîne garde la scène (caméra et bandes) sans retour entre les deux
    if (ouvert && this.cadreGarde) {
      this.cadreGarde = false;
      setTimeout(() => {
        if (this.cadreGarde) return;
        if (this.sceneBandes) { this.sceneBandes = false; this.bandesCine?.rendre(); }
        // une cinématique qui vient de commencer tient la caméra ; le Récit guidé garde le dernier cadre jusqu'au noir
        if (!this.cine && !this.verrouRecit) Cinema.rendre(this.town, this.sansMouvement);
      }, 0);
    }
    if (!this.modal) this.town?.setInputLocked(this.sansMarche);
    this.rafraichir();
    this.rendrePreparation();
  }

  private ouvrirModal(panel: HTMLElement, forcee = false): void {
    this.fermerModal();
    this.town?.setInputLocked(true);
    document.querySelector('.ville-card')?.remove(); // un carton de lieu ne passe pas devant une fenêtre
    // M14 : en Récit guidé, une fenêtre ne découvre pas la ville au repos
    const surNoir = this.ecran === 'ville' && this.verrouRecit;
    // sur le noir, son fond prend le relais ; sur une scène, il monte en fondu
    const direct = surNoir && this.rideau.noir;
    if (direct) this.rideau.retirer();
    const m = h('div', { class: `av-modal${surNoir ? ' noire' : ''}${direct ? ' direct' : ''}`, role: 'dialog', 'aria-modal': 'true' }, panel);
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (!forcee) this.fermerModal(); } });
    document.body.append(m);
    ajusterFenetre(panel);
    this.modal = m;
    m.querySelector<HTMLElement>('.primary, button')?.focus({ preventScroll: true });
  }

  fermerModal(): void {
    const m = this.modal;
    if (m) effacer(m, 'av-modal', 'av-modal-sortie', this.sansMouvement || this.rideau.noir);
    this.modal = null;
    if (!this.dialog) this.town?.setInputLocked(this.sansMarche);
    if (m && !this.dialog && this.ecran === 'ville' && this.verrouRecit) this.rideau.poser();
    this.rendrePreparation();
  }

  private recompense(titre: string, gains: Gain[], suite: () => void, notes: string[] = []): void {
    if (gains.length) son().jouer('gain');
    const panel = h('div', { class: 'av-confirm av-recompense', 'data-key': 'av-recompense' },
      h('h2', null, titre),
      gains.length ? h('h3', null, tr('Entre au registre'), pastille(tr('Inscrit une seule fois : un rechargement ou une reprise ne le duplique pas.'))) : null,
      gains.length ? h('div', { class: 'av-gains' }, ...gains.flatMap((g) => gainLegendes(g, this.params.artSeed))) : null,
      ...notes.map((n, i) => h('p', { class: 'av-transition', 'data-key': `av-recompense-note-${i}` }, n)),
      h('div', { class: 'ville-choices' }, h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-continuer', onclick: () => { this.fermerModal(); if (!this.proposerLecons(suite)) suite(); } }, tr('Continuer'))));
    this.ouvrirModal(panel);
  }

  // -------------------------------------------------------------------------
  // M17 — apprendre le duel (contrat `docs/m17/01_TUTORIEL_DU_DUEL.md`)

  /** A4 : avant le duel du prologue, le maître de table propose une partie d'entraînement (une fois) ; refusable. */
  private offrirEntrainement(prevu: DuelPrevu): boolean {
    const e = lireLecons(stockageLecons());
    if (!leconsPermises(location.search) || e.proposees.includes('clash') || LECONS_BASE.every((id) => e.faites.includes(id))) return false;
    ecrireLecons(stockageLecons(), marquerProposee(e, [...LECONS_BASE]));
    this.fermerDialogue();
    this.dire(PARTENAIRE, tr('Avant de jouer devant la foule, une partie d’entraînement à ma table ? Une minute par leçon, pour apprendre le duel en jouant. Kaï peut attendre.'), [
      { label: tr('Volontiers'), key: 'dlg-lecons', primary: true, run: () => { this.fermerDialogue(); void this.entrainement(prevu); } },
      { label: tr('Je connais le duel'), key: 'dlg-lecons-non', run: () => { ecrireLecons(stockageLecons(), marquerDemande(lireLecons(stockageLecons()))); this.preparer(prevu); } },
    ]);
    return true;
  }

  /** La question du profil (si besoin), puis les leçons qu'il propose ; ensuite, le duel du prologue. */
  private async entrainement(prevu: DuelPrevu): Promise<void> {
    const p = lireLecons(stockageLecons()).profil ?? await demanderProfil();
    const ids = p ? leconsAProposer(p) : [];
    if (!ids.length) { this.preparer(prevu); return; }
    this.lancerLecons(ids, () => { if (!this.verrouRecit) this.entrerVille(false, undefined, true); this.preparer(prevu); });
  }

  /** B1 : les leçons des éléments que le joueur possède désormais (hors Techniques de départ), ou à revoir (B3). */
  private leconsNouvelles(): LeconId[] {
    const reg = this.etat.registre;
    const c = collectionDe(reg);
    const depart = new Set(reg.filter((g) => g.kind === 'technique' && g.source === 'P0').map((g) => g.items[0]));
    return aProposer(lireLecons(stockageLecons()), leconsDebloquees({ familles: c.basics.length > 0, variantes: c.variantes, techniques: c.techniques.filter((t) => !depart.has(t)), signature: c.signatures.length > 0 }));
  }

  /** B1 : propose les leçons nouvelles ; `puis` ensuite (après la séance, ou tout de suite). Vrai si une proposition s'est ouverte. */
  private proposerLecons(puis: () => void): boolean {
    if (!this.save || this.seance || !leconsPermises(location.search)) return false;
    const ids = this.leconsNouvelles();
    if (!ids.length) return false;
    void offrirLecons(ids).then((oui) => (oui ? this.lancerLecons(ids, puis) : puis()));
    return true;
  }

  /** Une séance de leçons sous le noir ; à sa fin, `apres`, ou retour à l'écran d'où l'on venait. */
  private lancerLecons(ids: LeconId[], apres?: () => void): void {
    if (this.seance || !ids.length) { apres?.(); return; }
    const retour = this.ecran;
    this.fondre(() => {
      this.cacherVille();
      this.ecran = 'lecon';
      this.d.shellHost.hidden = true;
      this.d.shellHost.className = 'shell';
      this.d.shellHost.replaceChildren();
      this.seance = ouvrirSeance({
        app: this.d.app, params: this.params, ensureArena: (p, v) => this.d.ensureArena(p, v),
        fin: (_faites, lever) => {
          this.seance = null;
          this.rideau.poser();
          lever();
          this.d.app.hidden = true;
          if (apres) apres();
          else if (retour === 'preparation' || retour === 'carte') this.preparation();
          else this.entrerVille(false, undefined, true);
        },
      }, ids);
      this.rideau.ouvrir();
    });
  }

  /** L’aide du menu pour la marche, qui ne vit plus qu'en QA ; sur la carte, `ouvrirAide` (passe 259). */
  private aideAventure(): string {
    const commun = tr('Deck : seize cartes, quatre par Rang, une Signature au plus, une ou deux Techniques ; la Collection dit comment gagner chaque carte. Vos PV montent de 3 à chaque victoire qui apporte quelque chose : la première contre chaque adversaire, les duels du récit, une carte gagnée ; une défaite ne fait rien perdre, le défi reste ouvert. Après votre chef, engagez les autres familles à la Salle des Bannières ; les quatre chefs vaincus ouvrent le Championnat des Champions. L’aventure est sauvegardée à chaque étape, un duel à chaque action (menu du duel : sauvegarder et quitter). Les duels se jouent comme dans le jeu standard (aide du duel : bouton « ? ») ; des conseils, un à la fois, expliquent chaque phase et chaque signal des cartes la première fois qu’il paraît (« Conseils du duel », dans ce menu). Le maître de table donne des leçons jouables d’une minute : les bases du duel avant le prologue, puis chaque nouvel élément quand vous l’obtenez ; « Leçons », dans ce menu, les rejoue toutes. Le son se règle dans ce menu (« Son »). Les grands moments de votre histoire se jouent en cinématique (première arrivée dans un quartier, Kaï qui surgit, votre affiliation, un chef vaincu, un nouveau chapitre, le Championnat) : Échap, Espace, Entrée ou « Passer » pour la passer ; « Cinématiques », dans ce menu, les coupe.');
    return [
      tr('Marcher : ZQSD, WASD, flèches ou clic au sol (Maj : pas lent). Parler, entrer, sortir : E, Entrée ou Espace, ou clic sur la bulle. Échap : menu. En Promenade libre, des cartes scintillent en ville, une ou deux par chapitre : ramassez-les ; certaines sont gardées par un joueur de rue, et les passants « ? » mettent sur la piste (Journal : « Les cartes de la ville »). Une seule Technique au départ : l’autre Technique de la rue se gagne contre un premier cadet, celle de chaque famille contre son chef. À la manette (Xbox, PlayStation…) : stick gauche ou croix pour marcher et pour passer d’un bouton à l’autre, A (Croix) pour parler et valider, B (Rond) pour revenir, Start (Options) pour le menu ; une cinématique se passe avec B ou Start. Repères : « ! » un défi ou une scène, « ? » quelqu’un à écouter. Les joueurs de cartes de la ville regardent devant eux : entrer dans leur regard, c’est accepter leur défi (une bulle « ! » s’allume, ils viennent à vous) ; passez derrière eux ou à l’abri d’un étal pour les éviter. Kaï surgit à certains moments de votre histoire ; l’objectif du moment s’affiche en haut, le Journal suit vos quêtes.'),
      ...(reperePermis(location.search) ? [tr('En Promenade libre, un losange d’or montre où se joue la prochaine étape du récit, ou le passage qui y mène ; « Repère d’objectif », dans ce menu, le masque.')] : []),
      commun,
      tr('« Récit », dans ce menu, passe de la Promenade libre, où l’on parcourt la ville, au Récit guidé, un film en séquences : les scènes s’enchaînent, et la Préparation, avant chaque duel, réunit le deck, le journal et les joueurs de rue ; on en change quand on veut, sans rien perdre.'),
    ].join(' ');
  }

  private menu(): void {
    if (this.seance) return;
    // passe 259 : l'aide, les leçons ou une confirmation ouverte par-dessus se ferme elle-même ; la ville, qui voit Échap avant elle, rouvrait le menu
    if (document.querySelector('.overlay')) return;
    // M11 : Échap passe une cinématique
    if (this.cine) { this.cine.passerDoux(); return; }
    // M11-A : une rencontre forcée ne s'esquive pas par le menu (on peut abandonner le duel, sans perte)
    if (this.force) return;
    if (this.modal) { this.fermerModal(); return; }
    if (this.dialog) { if (!this.dialogueTenu) this.fermerDialogue(); return; }
    if (this.aideEl) { this.fermerAide(); return; }
    if (this.fiche) { this.fermerFiche(); return; }
    this.dire(tr('Menu'), '', [
      { label: tr('Reprendre'), key: 'dlg-close', primary: true, run: () => this.fermerDialogue() },
      { label: tr('Deck et collection'), key: 'menu-deck', run: () => { this.fermerDialogue(); this.collection(); } },
      { label: tr('Journal des quêtes'), key: 'menu-journal', run: () => { this.fermerDialogue(); this.journal(); } },
      { label: tr('Leçons'), key: 'menu-lecons', run: () => { this.fermerDialogue(); bibliotheque((ids) => this.lancerLecons(ids)); } },
      ...(this.parCarte ? [] : [{ label: tr('Récit : {mode}', { mode: NOM_RECIT[this.guide ? 'guide' : 'libre'].toLowerCase() }), key: 'menu-recit', run: () => this.changerRecit() }]),
      // passe 240 : le repère d'objectif de la Promenade libre (en QA, seulement avec `?repere=1` : le menu reste identique)
      ...(this.parCarte || (this.params.qa && !reperePermis(location.search)) ? [] : [{ label: tr('Repère d’objectif : {etat}', { etat: !reperePermis(location.search) ? tr('coupé par l’adresse') : lireRepere(stockageLocal()) ? tr('affiché') : tr('masqué') }), key: 'menu-repere', run: () => { if (reperePermis(location.search)) { ecrireRepere(stockageLocal(), !lireRepere(stockageLocal())); this.repereAffiche = lireRepere(stockageLocal()); } this.fermerDialogue(); this.menu(); } }]),
      { label: tr('Apparence'), key: 'menu-apparence', run: () => { this.fermerDialogue(); void this.reglageApparence(); } },
      { label: tr('Son : {etat}', { etat: son().reglages().coupe ? tr('coupé') : `${Math.round(son().reglages().volume * 100)} %` }), key: 'menu-son', run: () => this.reglageSon() },
      { label: tr('Mouvement réduit : {etat}', { etat: new URLSearchParams(location.search).has('reducedMotion') ? tr('imposé par l’adresse') : this.params.reducedMotion ? tr('oui') : tr('non') }), key: 'menu-mouvement', run: () => { if (!new URLSearchParams(location.search).has('reducedMotion')) { this.params.reducedMotion = !this.params.reducedMotion; ecrireMouvementReduit(stockageLocal(), this.params.reducedMotion); this.bandesCine?.replier(true); this.bandesCine = null; this.appliquerMouvement(); } this.fermerDialogue(); this.menu(); } },
      { label: tr('Cinématiques : {etat}', { etat: !cinePermise(location.search) ? tr('coupées par l’adresse') : lireCine(stockageLocal()) ? tr('oui') : tr('non') }), key: 'menu-cine', run: () => { ecrireCine(stockageLocal(), !lireCine(stockageLocal())); this.fermerDialogue(); this.menu(); } },
      { label: tr('Conseils du duel : {etat}', { etat: !conseilsPermis(location.search) ? tr('coupés par l’adresse') : lireConseils(stockageLocal()) ? tr('affichés') : tr('masqués') }), key: 'menu-conseils', run: () => this.reglageConseils() },
      // M18 (P1) : « Tour assisté » (par défaut) ou « Tour classique » (l'affichage d'avant), mémorisé dans ce navigateur
      { label: tr('Tour du duel : {etat}', { etat: tourDeLAdresse(location.search) ? tr('imposé par l’adresse') : this.params.tour === 'assiste' ? tr('assisté') : tr('classique') }), key: 'menu-tour', run: () => { this.basculerTour(); this.fermerDialogue(); this.menu(); } },
      ...(!this.params.qa || new URLSearchParams(location.search).has('qualite') ? [{ label: tr('Qualité graphique : {etat}', { etat: this.etatQualite() }), key: 'menu-qualite', run: () => { this.basculerQualite(); this.fermerDialogue(); this.menu(); } }] : []),
      ...(selecteurVisible() ? [{ label: `${TITRE_REGLAGE} : ${NOM_LANGUE[langue()]} (→ ${NOM_LANGUE[langue() === 'fr' ? 'en' : 'fr']})`, key: 'menu-langue', run: () => void this.changerLangue(langue() === 'fr' ? 'en' : 'fr') }] : []),
      { label: tr('Aide'), key: 'menu-help', run: () => { if (this.parCarte) { this.fermerDialogue(); this.ouvrirAide({ standard: false, ville: true, equipees: this.etat.deck.techniques }, tr('Fermer'), () => this.carte?.vue.el.querySelector<HTMLElement>('[data-key="carte-menu"]')?.focus({ preventScroll: true })); } else this.dire(tr('Aide de l’aventure'), this.aideAventure(), [fermer(this)]); } },
      { label: tr('Écran titre'), key: 'menu-home', run: () => { this.fermerDialogue(); this.fondre(() => this.titre()); } },
    ], undefined, false, null, true);
  }

  /** Passe 241 : change de langue ; l'aventure est enregistrée, le rideau se ferme, la page se recharge (ADR 051). */
  private async changerLangue(l: Langue): Promise<void> {
    if (l === langue()) return;
    const d = this.save?.duel;
    if (!(await confirmerAvecDuel(!!d, duelEntame('standard')))) return;
    // le duel sauvegardé recommence depuis le début dans la nouvelle langue (son empreinte dépend de la langue)
    if (d && this.save?.duel === d) this.save.duel = { ...d, commands: [], hash: '', turn: 0 };
    const fait = await appliquerLangue(l, { avant: () => { const ok = this.persist(); if (ok) recommencerDuel('standard'); return ok; }, fermer: () => new Promise<void>((res) => this.rideau.fermer(res)), sansFondu: this.params.reducedMotion });
    if (!fait && d && this.save) this.save.duel = d;
  }

  /** Passe 165 : l'apparence du protagoniste (silhouette, coupe, visage, peau, cheveux, yeux), modifiable à tout moment ; sauvegardée. */
  private async reglageApparence(): Promise<void> {
    const s = this.save;
    if (!s) return;
    const dispo = await apparencesDisponibles(this.params.qa, new URLSearchParams(location.search).get('sprites'));
    let apparence: Apparence = s.profil.apparence ?? { ...APPARENCE_DEFAUT.a };
    this.ouvrirModal(h('div', { class: 'av-confirm', 'data-key': 'av-apparence-menu' },
      h('h2', null, tr('Apparence')),
      editeurApparence({ valeur: apparence, tenue: this.etat.affiliation ?? 'gris', dispo, change: (a) => { apparence = a; } }),
      h('div', { class: 'ville-choices' },
        h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-apparence-ok', onclick: () => {
          if (estOrigine(apparence)) delete s.profil.apparence;
          else s.profil.apparence = apparence;
          this.persist();
          this.fermerModal();
          // la ville se remonte sur le nouveau personnage (même îlot, même place, sans nouveau tirage)
          if (this.ecran === 'ville') this.fondre(() => this.entrerVille(false, undefined, true));
          if (this.ecran === 'carte') this.fondre(() => this.preparation());
        } }, tr('Valider')),
        h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-apparence-annuler', onclick: () => this.fermerModal() }, tr('Annuler')))));
  }

  /** M12 : conseils du duel (un à la fois, « Compris ») : les afficher ou les masquer, réafficher ceux déjà lus. */
  private reglageConseils(): void {
    const s = this.save;
    const lus = s?.conseils?.length ?? 0;
    const actifs = lireConseils(stockageLocal());
    this.dire(tr('Conseils du duel'), [
      tr('Un conseil à la fois, au-dessus des commandes du duel, la première fois qu’une situation se présente : les phases du tour, puis les signaux des cartes (RÉVÉLER, ARMÉ, la pastille de déclenchement, les temps forts, les regards privés). « Compris » le range. Conseils lus : {lus}.', { lus }),
      ...(conseilsPermis(location.search) ? [] : [tr('Ils sont coupés par l’adresse de la page.')]),
    ].join(' '), [
      { label: actifs ? tr('Masquer les conseils') : tr('Afficher les conseils'), key: 'conseils-bascule', primary: true, run: () => { ecrireConseils(stockageLocal(), !actifs); this.reglageConseils(); } },
      ...(s && lus ? [{ label: tr('Tout réafficher'), key: 'conseils-reset', run: () => { s.conseils = []; this.persist(); this.reglageConseils(); } }] : []),
      { label: tr('Fermer'), key: 'dlg-close', run: () => this.fermerDialogue() },
    ]);
  }

  /** M11-E : réglage du son (coupure, volume), mémorisé dans ce navigateur ; même réglage que les Options du jeu standard. */
  private reglageSon(): void {
    const r = son().reglages();
    const musique = r.musique ? `${Math.round(r.musique * 100)} %` : tr('coupée');
    const volume = Math.round(r.volume * 100);
    this.dire(tr('Son'), [
      r.coupe
        ? tr('Effets, ambiances et musique, synthétisés par le jeu. Volume : {volume} % (coupé) ; musique : {musique}.', { volume, musique })
        : tr('Effets, ambiances et musique, synthétisés par le jeu. Volume : {volume} % ; musique : {musique}.', { volume, musique }),
      ...(son().permis ? [] : [tr('Le son est désactivé par l’adresse de la page.')]),
    ].join(' '), [
      { label: r.coupe ? tr('Activer le son') : tr('Couper le son'), key: 'son-coupe', primary: true, run: () => { son().regler({ coupe: !r.coupe }); this.reglageSon(); } },
      { label: tr('Volume −'), key: 'son-moins', run: () => { son().regler({ volume: r.volume - 0.1 }); this.reglageSon(); } },
      { label: tr('Volume +'), key: 'son-plus', run: () => { son().regler({ volume: r.volume + 0.1 }); this.reglageSon(); } },
      { label: tr('Musique −'), key: 'musique-moins', run: () => { son().regler({ musique: r.musique - 0.1 }); this.reglageSon(); } },
      { label: tr('Musique +'), key: 'musique-plus', run: () => { son().regler({ musique: r.musique + 0.1 }); this.reglageSon(); } },
      { label: tr('Fermer'), key: 'dlg-close', run: () => this.fermerDialogue() },
    ]);
    // M13 : on règle la musique en l'écoutant telle quelle (pas d'effacement sous ce dialogue)
    this.sansFocus = true;
  }

  /**
   * Écran Deck et collection de l'aventure (M10-C) : l'éditeur du deck (R-AV, case par case : 16 cartes, quatre par
   * Rang, une identité au plus une fois, une Signature au plus, deux Techniques), la collection (chaque carte possédée
   * avec l'origine de son gain, ou à gagner avec la manière de l'obtenir) et le registre des gains.
   */
  collection(onglet: 'deck' | 'collection' | 'registre' = 'deck'): void {
    const s = this.save!;
    const col = collectionDe(s.etat.registre);
    const art = this.params.artSeed;
    let draft: DeckAv = structuredClone(s.etat.deck);
    let caseSel: number | null = null;
    const body = h('div', { class: 'av-deck' });
    const carte = (defId: string) => (isNeutre(defId) ? neutreEl(defId) : cardEl(defId, { artSeed: art, tag: 'div' }));
    const version = (defId: string) => (isNeutre(defId) ? tr('Neutre') : CATALOG[defId]!.rarity === 'Basic' ? tr('Basic') : EFFECTS[CATALOG[defId]!.effect!].name);
    const modifie = () => JSON.stringify(draft) !== JSON.stringify(s.etat.deck);
    const onglets = () => h('div', { class: 'av-onglets', role: 'tablist' }, ...([['deck', tr('Deck')], ['collection', tr('Collection')], ['registre', tr('Registre des gains')]] as const).map(([k, l]) =>
      h('button', { class: `ville-btn${onglet === k ? ' primary' : ''}`, type: 'button', role: 'tab', 'aria-selected': onglet === k ? 'true' : 'false', 'data-key': `av-onglet-${k}`, onclick: () => { onglet = k; caseSel = null; render(); } }, l)));

    const vueDeck = (): HTMLElement[] => {
      const issues = validerDeckAv(draft, col);
      // À gauche, les quatre Rangs (2 × 2) ; à droite, la case choisie et ce qui peut y entrer, la Signature, les
      // Techniques, l'état du deck et les boutons : tout tient dans l'écran à 1280 × 720.
      const rangs = h('div', { class: 'av-rangs' }, ...RANGS.map((r) => h('div', { class: 'av-rang' },
        h('span', { class: 'av-rang-nom' }, tr('Rang {ROMAIN}', { ROMAIN: ROMAIN[r] })),
        h('div', { class: 'av-rang-cases' }, ...draft.cartes.map((c, i) => [c, i] as const).filter(([c]) => rangDe(c) === r).map(([c, i]) => h('button', {
          class: `av-case${caseSel === i ? ' sel' : ''}`, type: 'button', 'data-key': `av-case-${i}`, 'aria-pressed': caseSel === i ? 'true' : 'false',
          'aria-label': isNeutre(c) ? tr('Case {n} : neutre — changer', { n: i + 1 }) : tr('Case {n} : {carte} — changer', { n: i + 1, carte: nomCarte(c) }), onclick: () => { caseSel = caseSel === i ? null : i; render(); },
        }, carte(c), h('small', null, version(c))))))));
      const sel = caseSel;
      const choix = sel === null ? [] : choixPourCase(draft, col, sel);
      const panneau = sel === null
        ? h('p', { class: 'av-aide' }, tr('Choisissez une case pour la changer.'), pastille(tr('Peut y entrer : une neutre, ou la Basic ou une variante possédée d’une identité qui n’est pas déjà dans le deck.')))
        : h('div', { class: 'av-choix', 'data-key': 'av-choix' },
          h('p', null, choix.length > 1 ? tr('Rang {rang} : mettre dans cette case', { rang: ROMAIN[rangDe(draft.cartes[sel]!)] }) : tr('Aucune autre carte possédée pour cette case (une identité ne se joue qu’une fois).')),
          ...choix.map((c) => h('button', {
            class: `av-case${c === draft.cartes[sel] ? ' actuelle' : ''}`, type: 'button', 'data-key': `av-choix-${c}`,
            onclick: () => { draft = remplacerCase(draft, col, sel, c); caseSel = null; render(); },
          }, carte(c), h('small', null, c === draft.cartes[sel] ? tr('{version} (en place)', { version: version(c) }) : version(c)))));
      const sigs = h('div', { class: 'ville-choices' }, ...[null, ...col.signatures].map((f) => h('button', { class: `ville-btn${draft.signature === f ? ' primary' : ''}`, type: 'button', 'data-key': `av-sig-${f ?? 'aucune'}`, onclick: () => { draft = equiperSignature(draft, f); render(); } }, f ? CATALOG[`sig-${f}`]!.name : tr('Aucune'))));
      const techs = h('div', { class: 'ville-choices' }, ...col.techniques.map((t: TechniqueId) => h('button', { class: `ville-btn${draft.techniques.includes(t) ? ' primary' : ''}`, type: 'button', 'data-key': `av-tech-${t}`, 'data-info': TECHNIQUES[t].text, onclick: () => { draft = basculerTechnique(draft, col, t); render(); } }, nomTechnique(t))));
      const cote = h('div', { class: 'av-deck-cote' },
        panneau,
        h('h3', null, col.signatures.length ? tn(col.signatures.length, 'Signature ({n} possédée, une seule équipée)', 'Signature ({n} possédées, une seule équipée)') : tr('Signature (aucune : battez un chef)')),
        h('div', { class: 'av-sig-ligne' }, draft.signature ? h('div', { class: 'av-cards' }, cardEl(`sig-${draft.signature}`, { artSeed: art, tag: 'div' })) : null, sigs),
        h('h3', null, tr('Techniques ({length} sur 2)', { length: draft.techniques.length })), techs,
        issues.length ? h('ul', { class: 'av-issues', 'data-key': 'av-issues' }, ...issues.map((i) => h('li', null, i.text))) : h('p', { class: 'av-ok', 'data-key': 'av-deck-ok' }, modifie() ? tr('Deck valide (seize cartes, quatre par Rang) — modifications non enregistrées.') : tr('Deck valide (seize cartes, quatre par Rang).')),
        !issues.length && standardLegal(draft, col) ? h('p', { class: 'av-standard', 'data-key': 'av-deck-standard' }, STANDARD) : null,
        h('div', { class: 'ville-choices' },
          h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-deck-save', disabled: issues.length ? true : null, onclick: () => { s.etat = { ...s.etat, deck: draft }; this.persist(); this.fermerModal(); this.toast(tr('Deck enregistré.')); } }, tr('Enregistrer et fermer')),
          h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-deck-reset', disabled: modifie() ? null : true, onclick: () => { draft = structuredClone(s.etat.deck); caseSel = null; render(); } }, tr('Annuler les changements'))));
      return [h('p', { class: 'av-resume' }, `${resumeDeck(draft)}.`), h('div', { class: 'av-deck-grille' }, rangs, cote)];
    };

    const vueCollectionEl = (): HTMLElement[] => {
      const v = vueCollection(s.etat);
      // passe 209 : comment gagner la carte (ou d'où elle vient) se lit au survol
      const entree = (x: EntreeCollection, titre: string) => info(h('div', { class: `av-col-entree${x.possedee ? '' : ' verrou'}`, 'data-key': `av-col-${x.id}`, 'data-possedee': x.possedee ? 'true' : 'false' },
        h('span', { class: 'av-col-titre' }, `${x.possedee ? '' : '🔒 '}${titre}`), cardEl(x.id, { artSeed: art, tag: 'div' }),
        x.dansDeck ? h('span', { class: 'av-badge' }, tr('dans le deck')) : null), x.texte);
      return [
        h('p', null, tr('Cartes familiales et Signatures :'), ' ', h('b', null, String(v.compte.possedees)), ' ', tr('sur {total}', { total: v.compte.total }), pastille(tr('Rien n’est caché : survolez une carte pour savoir comment la gagner.'))),
        h('h3', null, tr('Neutres (la populace)')),
        h('div', { class: 'av-cards' }, ...v.neutres.map((n) => h('div', { class: 'av-col-entree' }, neutreEl(n.id, `×${n.possedees}`), h('span', { class: 'av-col-texte' }, tr('{dansDeck} dans le deck', { dansDeck: n.dansDeck }))))),
        ...v.familles.map((f) => h('section', { class: `av-col-fam fam-${f.famille}`, 'data-key': `av-col-fam-${f.famille}` },
          h('h3', null, h('span', { class: `av-emb fam-${f.famille}`, html: emblemSvg(f.famille) }), ` ${capital(leF(f.famille))} — ${f.etat === 'chef' ? chefVaincu(f.famille) : ETAT_FAMILLE[f.etat]}`),
          // avenant 09 : une ligne par Rang (Basic, variantes A, B et C), la Signature à part
          h('div', { class: 'av-col-cartes' },
            ...RANGS.flatMap((r, i) => [entree(f.basics[i]!, tr('Basic {ROMAIN}', { ROMAIN: ROMAIN[r] })), ...f.variantes.slice(3 * i, 3 * i + 3).map((x) => entree(x, `${ROMAIN[r]} ${x.lettre ?? ''}`.trim()))]),
            entree(f.signature, tr('Signature'))))),
        h('h3', null, tr('Techniques')),
        h('ul', { class: 'av-col-techs' }, ...v.techniques.map((t) => h('li', { class: t.possedee ? 'faite' : '', 'data-info': TECHNIQUES[t.id as TechniqueId].text }, `${t.possedee ? '✓' : '🔒'} ${nomTechnique(t.id)} — ${t.texte}${t.dansDeck ? ` ${tr('(équipée)')}` : ''}`))),
      ];
    };

    const vueRegistre = (): HTMLElement[] => [
      h('p', null, tn(s.etat.registre.length, '{n} gain inscrit', '{n} gains inscrits'), pastille(tr('Chaque gain est inscrit une fois, avec son origine : une reprise n’en ajoute jamais ; une revanche gagnée ne donne qu’une variante pas encore possédée.'))),
      h('ol', { class: 'av-registre', 'data-key': 'av-registre' }, ...s.etat.registre.map((g) => h('li', null, `${nomGain(g)} — ${origineGain(g)}`))),
    ];

    const render = () => {
      body.replaceChildren(
        h('div', { class: 'av-ecran-tete' }, h('h2', null, tr('Deck et collection')),
          h('button', { class: 'ville-btn', type: 'button', 'data-key': 'av-deck-close', onclick: () => { if (modifie()) this.toast(tr('Modifications du deck abandonnées.')); this.fermerModal(); } }, tr('Fermer'))),
        onglets(),
        ...(onglet === 'deck' ? vueDeck() : onglet === 'collection' ? vueCollectionEl() : vueRegistre()));
    };
    render();
    this.ouvrirModal(h('div', { class: 'av-confirm av-ecran', 'data-key': 'av-collection' }, body));
  }

  journal(): void {
    const q = quetes(this.etat);
    this.ouvrirModal(h('div', { class: 'av-confirm av-large', 'data-key': 'av-journal-panel' },
      h('h2', null, tr('Journal des quêtes')),
      h('div', { class: 'av-journal-grille' },
        h('div', null, ...[...q].sort((a, b) => Number(a.etapes.every((s) => s.faite)) - Number(b.etapes.every((s) => s.faite))).map((x) => {
          // les quêtes finies se replient ; la prochaine étape d'une quête ouverte ressort
          const faites = x.etapes.filter((s) => s.faite).length;
          const finie = faites === x.etapes.length;
          const courante = x.etapes.findIndex((s) => !s.faite);
          return h('details', { class: `av-quete${finie ? ' finie' : ''}`, open: finie ? null : true },
            h('summary', null, h('span', null, `${finie ? '✓ ' : ''}${x.titre}`), h('span', { class: 'av-compte' }, tr('{faites} sur {length}', { faites, length: x.etapes.length }))),
            h('ul', null, ...x.etapes.map((s, i) => h('li', { class: s.faite ? 'faite' : i === courante ? 'courante' : '' }, `${s.faite ? '✓ ' : i === courante ? '◆ ' : '· '}${s.texte}`))));
        })),
        h('div', null,
          h('h3', null, tr('Les familles')),
          h('ul', { class: 'av-familles', 'data-key': 'av-familles' }, ...FAMILIES.map((f) => h('li', { class: `fam-${f}` }, h('span', { html: emblemSvg(f, 16) }), `${capital(leF(f))}, ${this.etat.familles[f] === 'chef' ? chefVaincu(f) : ETAT_FAMILLE[this.etat.familles[f]]}`))),
          h('h3', null, tr('Derniers duels')),
          this.save!.historique.length
        ? h('ol', { class: 'av-registre', 'data-key': 'av-historique' }, ...[...this.save!.historique].reverse().slice(0, 20).map((d) => h('li', null, `${titreRencontre(d.rencontre)} · ${ISSUE[d.issue]} · ${tn(d.turns, '{n} tour', '{n} tours')}`)))
        : h('p', null, tr('Aucun duel joué.')))),
      h('div', { class: 'ville-choices' }, h('button', { class: 'ville-btn primary', type: 'button', 'data-key': 'av-journal-close', onclick: () => this.fermerModal() }, tr('Fermer')))));
  }

  toast(text: string): void {
    const t = h('div', { class: 'ville-toast', role: 'status' }, text);
    document.body.append(t);
    setTimeout(() => t.remove(), 3200);
  }

  // ------------------------------------------------------------------ crochets de QA (`?qa=1` seulement)

  /** QA : place le joueur devant un personnage posé (point d'apparition `npc-<id>`). */
  qaDevant(id: string): boolean {
    const sp = this.town?.ilot.spawns[`npc-${id}`];
    if (!sp || !this.town) return false;
    this.town.place(sp, sp.face);
    return true;
  }

  /**
   * QA : rejoue une suite de FAITS par la machine d'états (mêmes règles que le jeu : refus compris), puis remonte la
   * ville ; pour atteindre un chapitre avancé sans jouer chaque duel (jamais sans `?qa=1`). Renvoie les refus.
   */
  qaFaits(evs: Evenement[]): string[] {
    if (!this.params.qa || !this.save) return [tr('QA seulement')];
    const refus: string[] = [];
    for (const ev of evs) {
      const r = appliquer(this.save.etat, ev, new Date().toISOString());
      if (r.refus) refus.push(r.refus); else this.save.etat = r.etat;
    }
    this.persist();
    if (this.ecran === 'ville') this.entrerVille(false);
    if (this.ecran === 'preparation' || this.ecran === 'carte') this.preparation();
    return refus;
  }

  /** QA (cinématiques) : apparence de l'émissaire d'une famille. */
  qaApparenceEmissaire(f: Family): string | null { return this.params.qa ? emissaire(f).apparence : null; }

  /**
   * QA (cinématiques) : le Championnat mené jusqu'au titre par les faits du jeu (poule, Miroir, finale, mêmes règles),
   * puis le retour de la finale gagnée par le code du jeu (proclamation). Vrai si le titre est acquis.
   */
  qaTitre(): boolean {
    if (!this.params.qa || !this.save) return false;
    const evs: Evenement[] = [
      ...(['Cendre', 'Ronce', 'Voile'] as const).map((f): Evenement => ({ type: 'championnat', manche: 'poule', chef: f, signature: f, issue: 'victoire' })),
      { type: 'championnat', manche: 'miroir', signature: 'Astre', issue: 'victoire' },
      { type: 'championnat', manche: 'finale', signature: 'Cendre', issue: 'victoire' },
      { type: 'championnat', manche: 'finale', signature: 'Ronce', issue: 'victoire' },
    ];
    for (const ev of evs) {
      const r = appliquer(this.save.etat, ev, new Date().toISOString());
      if (r.refus) return false;
      this.save.etat = r.etat;
    }
    this.persist();
    this.dernierResultat = { prevu: { rencontre: 'champ:finale', titre: tr('La Finale') } as unknown as DuelPrevu, issue: 'victoire', gains: [], turns: 1, faits: { assautsGagnes: 0, gardesGagnees: 0, interferencesReussies: 0 }, pv: [0, 0] };
    this.apresResultat();
    return this.etat.competitions.championnat.titre;
  }

  /** QA : termine le duel en cours avec une issue imposée (parcours automatisés ; jamais sans `?qa=1`). */
  qaTerminer(issue: Issue): void {
    if (!this.params.qa || !this.live) return;
    this.finDuel(this.live.session.controller, issue === 'abandon', issue);
  }
}

const LIEU: Record<VenueId, string> = { salle: tr('la salle de jeu de cartes'), rue: tr('la rue, le Quai la nuit'), bar: tr('le Fanal'), arene: tr('l’arène') } as Record<VenueId, string>;

const lieuDe = (f: Family) => (f === 'Cendre' ? tr('à la Maison du Chantier, à l’ouest du Quai') : f === 'Ronce' ? tr('devant le Fanal, sur le Quai') : f === 'Voile' ? tr('dans les Ruelles, près de la fontaine') : tr('sur le Parvis de l’arène'));
const nomCarte = (defId: string) => (CATALOG[defId] ? cardTitle(CATALOG[defId]!) : defId);
/** Avenant 09 : « une variante au choix de Cendre III (Ferveur, Surenchère, Brûlure) ». */
const auChoix = (defId: string) => tr('une variante au choix de {carte} ({variantes})', { carte: CATALOG[defId]!.name, variantes: variantesIdentite(CATALOG[defId]!.identity).map((v) => EFFECTS[CATALOG[v]!.effect!].name).join(', ') });
/** Le deck au format standard (avenant M10-A, AV-04 ; A-6). */
const STANDARD = tr('Format standard : 17 cartes, sans carte grise ; le validateur du mode Duel l’accepte tel quel.');
/** État d'une bannière, lu par le joueur (Salle des Bannières). */
const ETAT_BANNIERE: Record<EtatBanniere, string> = { accueil: tr('votre famille'), engageable: tr('défi à engager'), engagee: tr('défi engagé'), conquise: tr('chef vaincu'), fermee: tr('pas encore') };
/**
 * Lot de correction de clôture (audit) : la note du résultat, une par type de rencontre (la trame, les figures, l'Épreuve,
 * la Joute, Kaï, la rue, les gardiens, le Championnat). Une première victoire qui donne une variante la donne « au choix » ;
 * une Épreuve ou une Joute rejouée, « la variante suivante ».
 */
export function noteResultat(rencontre: string, issue: Issue, gains: readonly Gain[], choisie: boolean, comp?: AventureEtat['competitions']): string {
  const v = issue === 'victoire';
  const variante = gains.some((g) => g.kind === 'variante');
  if (rencontre === 'prologue') return tr('Quelle que soit l’issue, la foule a tout vu.');
  if (rencontre.startsWith('champ:')) return v ? (gains.length ? tr('Le titre est à vous : les variantes qui vous manquaient encore entrent au registre.') : tr('Le Championnat avance : aucune carte avant le titre.')) : tr('Rien n’est perdu : la manche peut se rejouer.');
  if (rencontre.startsWith('epreuve:')) {
    if (!v) return tr('La série repart du début.');
    if (variante) return choisie ? tr('Épreuve remportée : la variante de votre choix entre au registre.') : tr('Épreuve rejouée : la variante suivante entre au registre.');
    const f = rencontre.slice(8) as Family;
    return comp?.epreuves[f]?.gagnee && !comp.epreuves[f]?.etape ? tr('Épreuve remportée : ses trois variantes sont déjà à vous.') : tr('Duel gagné : la série continue.');
  }
  if (rencontre.startsWith('joute:')) {
    if (!v) return tr('Rien n’est perdu : la Joute peut se rejouer.');
    if (variante) return choisie ? tr('Joute remportée : la variante de votre choix entre au registre.') : tr('Joute rejouée : la variante suivante entre au registre.');
    return tr('Joute remportée : ses trois variantes sont déjà à vous.');
  }
  if (rencontre.startsWith('rival:') || rencontre === 'rival-kai') return v ? tr('Kaï encaisse : rien à gagner au registre, mais il ne l’oubliera pas.') : tr('Kaï reviendra : tant que vous ne l’avez pas battu, il reste sur votre chemin.');
  if (rencontre.startsWith('gardien:')) return v ? tr('La carte en jeu est à vous.') : tr('La carte reste gardée : revenez la disputer.');
  if (figureOuNull(rencontre)) {
    if (!v) return tr('Rien n’est perdu : le défi reste ouvert.');
    if (gains.length) return variante && choisie ? tr('Votre victoire entre au registre : la variante de votre choix.') : variante ? tr('Revanche : la variante suivante entre au registre.') : tr('Votre victoire entre au registre.');
    return tr('Revanche : rien de nouveau au registre (aucune duplication ; tout ce que ce défi donne est déjà à vous).');
  }
  // duels de rue, membres des familles : des parties sans enjeu
  return v ? tr('Partie gagnée : la ville en parle (aucune carte en jeu).') : tr('Partie perdue : rien n’est perdu, la ville en reparle.');
}

const OU_ILOT: Record<IlotId, string> = { quai: tr('sur le Quai'), ruelles: tr('dans les Ruelles (sortie ouest du Quai)'), parvis: tr('sur le Parvis de l’arène (sortie est du Quai)'), cour: tr('dans la Grande Cour, au cœur de la ville'), port: tr('sur la Place du Fanal (au bout ouest de la cour de la Chapelle)'), haute: tr('dans la Ville haute (au bout ouest du Belvédère)') };
/** État d'une famille, lu par le joueur (écran Collection). */
/** Chapitre de la trame en clair (écran titre) ; épicène. */
const CHAPITRE: Record<ReturnType<typeof chapitreDetaille>, string> = { prologue: tr('Prologue'), I: tr('Chapitre I, la maison'), II: tr('Chapitre II, les trois voies'), III: tr('Chapitre III, les trois voies'), IV: tr('Chapitre IV, les trois voies'), V: tr('Chapitre V, le Championnat'), titre: tr('Titre remporté') };
const ISSUE: Record<Issue, string> = { victoire: tr('Victoire'), defaite: tr('Défaite'), abandon: tr('Abandon') };
/**
 * Fond de la Préparation (retour du responsable du 2026-11-14) : les façades éclairées du quartier où se joue la suite,
 * images du jeu déjà approuvées (`public/decors/`), assombries et floutées par CSS seulement.
 */
const FOND_PREPA: Record<IlotId, string> = {
  quai: 'decors/quai-facades.png', parvis: 'decors/villes-parvis-arene.png', ruelles: 'decors/villes-ruelles-guilde.png',
  cour: 'decors/villes-cour-facades.png', port: 'decors/quartiers-port-fanal.png', haute: 'decors/quartiers-haute-observatoire.png',
};
/** Icônes des outils de la Préparation (traits, couleur du texte). */
const ICONE_PREPA = {
  deck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3.5" y="5.5" width="11" height="15" rx="1.6" transform="rotate(-8 9 13)"/><rect x="9.5" y="3.5" width="11" height="15" rx="1.6" transform="rotate(6 15 11)"/></svg>',
  journal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M4.5 5.5c2.6-1.3 5.2-1.3 7.5.3 2.3-1.6 4.9-1.6 7.5-.3v13c-2.6-1.3-5.2-1.3-7.5.3-2.3-1.6-4.9-1.6-7.5-.3z"/><path d="M12 5.8v13"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
} as const;
/** Nom lisible d'une rencontre de l'historique (identifiant de `DuelAventure.rencontre`). */
function titreRencontre(id: string): string {
  const [k, a, b] = id.split(':');
  if (id === 'prologue') return tr('Duel public contre {nom}', { nom: KAI_PROLOGUE.nom });
  const fig = figureOuNull(id);
  if (fig) return `${fig.nom}, ${fig.titre}`;
  if (k === 'epreuve') return tr('Épreuve du quartier {deF}', { deF: deF(a as Family) });
  if (k === 'joute') return tr('Joute de la maison {deF}', { deF: deF(a as Family) });
  if (k === 'rival' && a && isKId(a)) return tr('Kaï — {titre}', { titre: evenementDef(a).titre });
  if (k === 'gardien') { const p = pointCollecte(a ?? ''); return p?.gardien ? tr('{capital}, pour une carte {lieu}', { capital: capital(p.gardien.nom), lieu: p.lieu }) : tr('Une carte gardée'); }
  if (k === 'champ') return a === 'poule' ? tr('Championnat, poule : {nom}', { nom: figureDe(b as Family, 'chef').nom }) : a === 'miroir' ? tr('Championnat, le Miroir') : tr('Championnat, la Finale');
  const r = rencontreDef(id);
  return r ? capital(r.nom) : id;
}
const ETAT_FAMILLE: Record<EtatFamille, string> = { inconnue: tr('pas encore rencontrée'), remarque: tr('a remarqué votre jeu'), invite: tr('vous invite'), affilie: tr('votre famille'), defiee: tr('défi officiel engagé'), chef: tr('chef vaincu') };
/** Ce qu'un gain a remis : « Cartes de base de la Cendre », le nom d'une variante ou d'une Signature, « Technique Lecture ». */
function nomGain(g: Gain): string {
  if (g.kind === 'neutres') return tr('Seize cartes neutres');
  if (g.kind === 'basics') return tr('Cartes de base {deF}', { deF: deF(g.family!) });
  if (g.kind === 'technique') return tr('Technique {v}', { v: g.items[0] ? nomTechnique(g.items[0] as TechniqueId) : '' });
  return nomCarte(g.items[0]!);
}

function ligneFigure({ role, famille }: { role: 'cadet' | 'brasDroit' | 'chef'; famille: Family }, revanche: boolean): string {
  if (revanche) return tr('« Encore ? Soit. Je joue chaque partie comme la première. »');
  return role === 'cadet' ? tr('« Voyons si tu tiens la distance. »') : role === 'brasDroit' ? tr('« Avant {leChef}, il y a moi. »', { leChef: leChef(famille) }) : tr('« Tout ce chemin jusqu’à moi. Montre-moi pourquoi. »');
}

function fermer(a: AventureApp): Choix {
  return { label: tr('Fermer'), key: 'dlg-close', primary: true, run: () => a.fermerDialogue() };
}

/** Une entrée du menu : son libellé, et sa valeur au bout (« Son : 70 % ») ; le texte complet reste celui de l'entrée. */
function ligneMenu(label: string): Array<string | HTMLElement> {
  // le séparateur est « : » précédé d'une espace en français (« Son : 70 % »), collé au libellé dans d'autres langues
  const i = label.indexOf(': ');
  if (i < 0) return [label];
  const sep = i > 0 && label[i - 1] === ' ' ? ' : ' : ': ';
  return [h('span', null, label.slice(0, i - (sep === ' : ' ? 1 : 0)), h('span', { class: 'av-menu-sep' }, sep)), h('span', { class: 'av-menu-val' }, label.slice(i + 2))];
}

function bouton(label: string, run: () => void, key: string, primary = false, sous?: string): HTMLElement {
  return h('button', { class: `av-btn${primary ? ' primary' : ''}`, type: 'button', 'data-key': key, 'data-shell-primary': primary ? 'true' : null, onclick: run }, h('b', null, label), sous ? h('small', null, sous) : null);
}

/** Carte neutre (ADR 030) : blanche/grise, Rang lisible, sans emblème ni effet ; dessinée en DOM (hors moteur). */
function neutreEl(defId: string, note?: string): HTMLElement {
  const r = rangNeutre(defId);
  const n = NEUTRES[r];
  return h('div', { class: 'card av-neutre', 'aria-label': tr('{name}, Puissance {power}, sans famille ni effet', { name: n.name, power: n.power }), 'data-def': defId },
    h('span', { class: 'av-n-rank' }, ROMAIN[r]),
    h('span', { class: 'av-n-name' }, tr('Neutre')),
    h('span', { class: 'av-n-pow' }, `P${n.power}`),
    note ? h('span', { class: 'av-n-note' }, note) : null);
}

/** « 12 neutres + 4 Voile (1 variante), sans Signature ». */
function resumeDeck(d: DeckAv): string {
  const n = d.cartes.filter(isNeutre).length;
  const parFam = FAMILIES.map((f) => [f, d.cartes.filter((c) => CATALOG[c]?.family === f)] as const).filter(([, cs]) => cs.length);
  const fam = parFam.map(([f, cs]) => { const v = cs.filter((c) => CATALOG[c]!.rarity !== 'Basic').length; return `${cs.length} ${f}${v ? ` (${tn(v, '{n} variante', '{n} variantes')})` : ''}`; });
  return `${[n ? tn(n, '{n} neutre', '{n} neutres') : '', ...fam].filter(Boolean).join(' + ')}, ${d.signature ? tr('Signature {nom}', { nom: CATALOG[`sig-${d.signature}`]!.name }) : tr('sans Signature')}`;
}

/** M16 : ce que dit chaque Technique de la rue, en une ligne (nouvelle aventure). */
const ACCROCHE_TECH: Partial<Record<TechniqueId, string>> = { Sondage: tr('Voir une carte de la main adverse.'), Recentrage: tr('Changer une carte de sa main.') };

/** M16 : la Technique d'une famille, à gagner face à son chef. */
function ligneTechniqueChef(tq: TechniqueId, chef: string): HTMLElement {
  return h('div', { class: 'av-tech-ligne' }, h('small', null, tr('Technique')), h('b', null, nomTechnique(tq)), h('span', { class: 'av-tech-quand' }, tr('face à {chef}', { chef })), pastille(tr('{text} Elle s’apprend en battant {chef}.', { text: TECHNIQUES[tq].text, chef })));
}

/** Une Technique reçue : son nom en évidence, ce qu'elle fait dessous. */
function ligneTechnique(t: TechniqueId): HTMLElement {
  return h('div', { class: 'av-tech-ligne' }, h('small', null, tr('Technique')), h('b', null, nomTechnique(t)), pastille(TECHNIQUES[t].text));
}

/** Titre d'une rencontre « Genre — détail — adversaire » : le genre en surtitre, l'adversaire en évidence, le détail entre les deux. */
function decouperTitre(titre: string): { genre: string | null; adversaire: string; detail: string | null } {
  const p = titre.split(' — ');
  if (p.length < 2) return { genre: null, adversaire: titre, detail: null };
  return { genre: p[0]!, adversaire: p[p.length - 1]!, detail: p.length > 2 ? p.slice(1, -1).join(' · ') : null };
}

/** Chaque gain avec sa légende : nom de la carte, puis sa variante ou sa nature (Basic, Signature, Technique). */
function gainLegendes(g: Gain, artSeed: number): HTMLElement[] {
  const fig = (el: HTMLElement | HTMLElement[], nom: string, nature: string, cls = '') => h('figure', { class: `av-gain ${cls}` }, ...(Array.isArray(el) ? el : [el]), h('figcaption', null, h('b', null, nom), h('small', null, nature)));
  if (g.kind === 'technique') return [fig(gainEls(g, artSeed)[0]!, nomTechnique(g.items[0] as TechniqueId), tr('Technique'))];
  if (g.kind === 'neutres') return [fig(h('div', { class: 'av-gain-pile' }, ...gainEls(g, artSeed)), tr('Seize cartes grises'), tr('quatre par Rang'), 'av-gain-large')];
  return g.items.map((id) => {
    const d = CATALOG[id]!;
    return fig(cardEl(id, { artSeed, tag: 'div' }), d.name, d.signature ? tr('Signature ∞') : d.effect ? EFFECTS[d.effect].name : tr('Basic'));
  });
}

function gainEls(g: Gain, artSeed: number): HTMLElement[] {
  if (g.kind === 'technique') return [h('div', { class: 'av-tech', title: TECHNIQUES[g.items[0] as TechniqueId].text }, h('i', { 'aria-hidden': 'true', html: techniqueSeal(g.items[0] as TechniqueId, 34) }), h('b', null, tr('Technique')), h('span', null, nomTechnique(g.items[0] as TechniqueId)))];
  if (g.kind === 'neutres') return [1, 2, 3, 4].map((r) => neutreEl(`neutre-${r}`, '×4'));
  return g.items.map((d) => cardEl(d, { artSeed, tag: 'div' }));
}
