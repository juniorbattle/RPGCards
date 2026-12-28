/**
 * Aide intégrée. Passe 259 (retour du responsable : « trop bordéliques […] de longs paragraphes que nous pourrions mieux
 * structurer ») : cinq pages courtes, une idée par ligne, le mot à retenir en grand. Fidèle au règlement V3.0 et à ses avenants
 * (V3.2 affinité au Rang, V3.3 Garde dominée, V3.4) ; aucune règle nouvelle. Commune au Duel standard et au « ? » de l'aventure.
 */
import type { Shell } from './shell';
import { nomTechnique, TECHNIQUE_IDS, TECHNIQUES, type TechniqueId } from '../game/catalog/techniques';
import { techniqueSeal, triggerIcon, type TriggerIcon } from '../presentation/effectIcons';
import { btn, h, screen } from './ui';
import { tr } from '../i18n';

export interface OptionsAide {
  /** Le Duel standard : son deck, et où trouver les leçons. */
  standard: boolean;
  /** Les Techniques du joueur dans ce duel : signalées sur leur page. */
  equipees?: readonly TechniqueId[];
  /** Depuis la carte de la ville : deux pages de plus, d'abord (la ville, puis ce qui fait progresser). */
  ville?: boolean;
}

type Mode = 'assault' | 'guard';
const mode = (m: Mode): HTMLElement => h('span', { class: `aide-mode ${m}` }, m === 'assault' ? tr('ASSAUT') : tr('GARDE'));
const note = (titre: string, texte: string): HTMLElement => h('p', { class: 'aide-note' }, h('b', null, titre), h('span', null, texte));
const notes = (...n: Array<[string, string]>): HTMLElement => h('div', { class: 'aide-notes' }, n.map(([a, b]) => note(a, b)));

function essentiel(o: OptionsAide): HTMLElement[] {
  const etapes: Array<[string, string]> = [
    [tr('Début'), tr('Votre main remonte à quatre cartes.')],
    [tr('Préparation'), tr('Révélez vos Secondaires prêtes.')],
    [tr('Engagement'), tr('Posez une Primaire, en Assaut ou en Garde.')],
    [tr('Révélation'), tr('Les deux Primaires se retournent.')],
    [tr('Choix tactiques'), tr('Dites ce que fait chaque Secondaire active.')],
    [tr('Clash'), tr('Le Rang décide, les dégâts tombent.')],
  ];
  return [
    h('p', { class: 'aide-but' }, tr('Faites tomber les points de vie du rival à 0.')),
    h('div', { class: 'aide-mesures' },
      h('div', { class: 'aide-mesure' }, h('i', { 'aria-hidden': 'true' }, 'R'), h('b', null, tr('Le Rang dit qui gagne')), h('span', null, tr('Le plus haut l’emporte.'))),
      h('div', { class: 'aide-mesure' }, h('i', { 'aria-hidden': 'true' }, 'P'), h('b', null, tr('La Puissance dit combien')), h('span', null, tr('Ce sont les dégâts de la carte qui gagne.')))),
    h('h3', null, tr('Un tour')),
    h('ol', { class: 'aide-etapes' }, etapes.map(([nom, texte]) => h('li', null, h('b', null, nom), h('span', null, texte)))),
    notes(
      ...(o.standard ? [[tr('Votre deck'), tr('Seize cartes, une Signature ∞ et deux Techniques.')] as [string, string]] : []),
      [tr('Le rival'), tr('Il voit ce que vous verriez à sa place, rien de plus.')],
      [tr('Les leçons'), o.standard ? tr('« Apprendre », à l’accueil : une minute par règle.') : o.ville ? tr('« Leçons », dans le menu : une minute par règle.') : tr('Sur la carte de la ville : Menu, puis Leçons.')]),
  ];
}

function quiGagne(): HTMLElement[] {
  const ligne = (a: Mode, verbe: string, b: Mode, resultat: string, detail: string, exemple?: string) => h('li', null,
    h('span', { class: 'aide-face' }, mode(a), h('em', null, verbe), mode(b)), h('span', { class: 'aide-issue' }, h('b', null, resultat), h('span', null, detail), exemple ? h('em', null, exemple) : null));
  return [
    h('p', { class: 'aide-but' }, tr('Le plus haut Rang gagne. À égalité, la Garde tient.')),
    h('ul', { class: 'aide-issues' },
      ligne('assault', tr('bat'), 'assault', tr('Toute la Puissance'), tr('L’autre carte ne frappe pas. À égalité, les deux frappent.')),
      ligne('assault', tr('bat'), 'guard', tr('La Garde amortit'), tr('Elle retire la moitié de sa Puissance, arrondie au-dessus. Au moins 1 dégât passe.'), tr('9 contre 6 : 9 − 3 = 6 dégâts')),
      ligne('guard', tr('arrête'), 'assault', tr('Aucun dégât, +1 Insight'), tr('Et vous pouvez renvoyer en main une Secondaire cachée du rival.')),
      ligne('guard', tr('face à'), 'guard', tr('Rien ne se passe'), tr('Aucune des deux ne frappe.'))),
    notes(
      [tr('Signature ∞'), tr('Elle bat toute Primaire ordinaire, mais on la voit venir : qui a déjà engagé peut changer une fois.')],
      [tr('Double K.-O.'), tr('Le duel continue, à 1 PV chacun.')]),
  ];
}

function secondaires(): HTMLElement[] {
  const etats: Array<[string, string]> = [
    [tr('En charge'), tr('Posée ce tour : elle attend.')],
    [tr('Réserve cachée'), tr('Prête, et invisible pour le rival.')],
    [tr('Active'), tr('Révélée : elle peut agir.')],
  ];
  const actions: Array<[TriggerIcon | null, string, string]> = [
    ['use-rank', tr('Amplifier le Rang'), tr('Son Rang s’ajoute au vôtre.')],
    ['use-damage', tr('Amplifier les dégâts'), tr('Votre Puissance est multipliée par son Rang. En Assaut seulement.')],
    ['use-interfere', tr('Interférer'), tr('Annule une Secondaire active du rival, de Rang égal ou inférieur.')],
    [null, tr('Conserver'), tr('Elle ne fait rien et reste active.')],
  ];
  return [
    h('p', { class: 'aide-but' }, tr('Deux cartes de soutien, posées face cachée.')),
    h('ol', { class: 'aide-etats' }, etats.map(([nom, texte]) => h('li', null, h('b', null, nom), h('span', null, texte)))),
    h('h3', null, tr('Une fois active, elle peut')),
    h('ul', { class: 'aide-actions' }, actions.map(([icone, nom, texte]) => h('li', null,
      h('i', icone ? { 'aria-hidden': 'true', html: triggerIcon(icone, 26) } : { 'aria-hidden': 'true' }, icone ? null : '–'), h('b', null, nom), h('span', null, texte)))),
    notes(
      [tr('Même famille'), tr('+1 si elle partage la famille de votre Primaire.')],
      [tr('Un seul usage'), tr('Une Secondaire qui agit part à la défausse, même annulée.')]),
  ];
}

const QUAND: Record<TechniqueId, string> = {
  Sondage: tr('Début du tour'), Recentrage: tr('Début du tour'), Dissipation: tr('Avant l’engagement'),
  Lecture: tr('Après l’engagement'), Ancrage: tr('Choix tactiques'), Rupture: tr('Choix tactiques, en Garde'),
};
const EFFET: Record<TechniqueId, string> = {
  Sondage: tr('Voir en secret une carte de la main du rival.'), Recentrage: tr('Glisser une carte sous votre pioche et en piocher une.'),
  Dissipation: tr('Lever un camouflage jusqu’à la fin du tour.'), Lecture: tr('Voir le mode du rival, puis changer le vôtre.'),
  Ancrage: tr('Annulée, votre Secondaire reste active sur sa case.'), Rupture: tr('Si votre Garde gagne, une Secondaire active du rival retourne en main.'),
};

function techniques(o: OptionsAide): HTMLElement[] {
  const cout = (n: number) => h('span', { class: 'aide-cout', role: 'img', 'aria-label': tr('{cost} Insight', { cost: n }) }, '◆'.repeat(n));
  return [
    h('p', { class: 'aide-but' }, tr('L’Insight paie vos Techniques : une seule par tour.')),
    h('ul', { class: 'aide-techs' }, TECHNIQUE_IDS.map((id) => {
      const mienne = o.equipees?.includes(id) ?? false;
      return h('li', { class: mienne ? 'mienne' : null },
        h('i', { 'aria-hidden': 'true', html: techniqueSeal(id, 30) }), h('b', null, nomTechnique(id), cout(TECHNIQUES[id].cost)),
        h('small', null, QUAND[id], mienne ? h('em', null, tr('dans votre jeu')) : null), h('span', null, EFFET[id]));
    })),
    notes(
      [tr('Votre réserve'), tr('De 0 à 2 Insight. Vous commencez avec 1.')],
      [tr('En gagner'), tr('+1 si votre Garde arrête un Assaut ou si votre Interférence réussit. Une fois par tour.')]),
  ];
}

function touches(): HTMLElement[] {
  const t = (caps: string[], texte: string) => h('li', null, h('span', { class: 'aide-caps' }, caps.map((c) => h('kbd', null, c))), h('span', null, texte));
  return [
    h('p', { class: 'aide-but' }, tr('À la souris : glissez une carte sur sa case, ou cliquez la carte puis la case.')),
    h('div', { class: 'aide-touches' },
      h('div', null, h('h3', null, tr('Clavier')), h('ul', null,
        t(['1', '2', '3', '4'], tr('Prendre une carte')), t(['A'], tr('Assaut')), t(['G'], tr('Garde')), t([tr('Entrée')], tr('Poser, valider')), t(['Tab'], tr('Se déplacer')),
        t(['N'], tr('Le bouton doré')), t([tr('Espace')], tr('Faire avancer la scène')), t(['V'], tr('Changer la vue')), t([tr('Échap')], tr('Annuler')))),
      h('div', null, h('h3', null, tr('Manette')), h('ul', null,
        t([tr('Croix'), tr('Stick')], tr('Se déplacer')), t(['A'], tr('Choisir, poser')), t(['B'], tr('Annuler')), t(['Y'], tr('Le bouton doré')), t(['X'], tr('Changer la vue')), t(['Start'], tr('Menu'))))),
  ];
}

function laVille(): HTMLElement[] {
  // les couleurs des médaillons (aventure/carteStyles.ts)
  const couleurs: Array<[string, string, string]> = [
    ['#f2c75c', tr('Or'), tr('Le récit avance.')], ['#c59bf2', tr('Violet'), tr('Une épreuve, une carte à gagner.')], ['#6fe3d2', tr('Turquoise'), tr('Une carte gardée, à disputer.')],
    ['#8fc7ef', tr('Bleu'), tr('Un duel d’entraînement.')], ['#8fd19a', tr('Vert'), tr('Une revanche.')], ['#9aa0b0', tr('Gris'), tr('Pour plus tard.')],
  ];
  const reperes: Array<[string, string]> = [
    [tr('En haut à gauche'), tr('Ce que vous avez à faire maintenant.')], [tr('« ★ Objectif »'), tr('Le quartier où la suite vous attend.')], [tr('En bas'), tr('Les quartiers : choisissez-en un pour y aller.')],
  ];
  return [
    h('p', { class: 'aide-but' }, tr('Choisissez une personne : sa fiche dit ce qu’elle propose.')),
    h('h3', null, tr('La couleur du médaillon')),
    h('ul', { class: 'aide-couleurs' }, couleurs.map(([c, nom, texte]) => h('li', { style: `--c: ${c}` }, h('i', { 'aria-hidden': 'true' }), h('b', null, nom), h('span', null, texte)))),
    h('h3', null, tr('Où regarder')),
    h('ul', { class: 'aide-tuiles' }, reperes.map(([nom, texte]) => h('li', null, h('b', null, nom), h('span', null, texte)))),
    notes([tr('Des cartes brillent en ville'), tr('Une ou deux par chapitre. Certaines sont gardées : gagnez le duel.')]),
  ];
}

function progresser(): HTMLElement[] {
  const chemin: Array<[string, string]> = [
    [tr('Votre famille'), tr('Trois duels : cadet, bras droit, chef.')], [tr('Les trois autres'), tr('Engagez leur défi à la Salle des Bannières.')], [tr('Le Championnat'), tr('Il s’ouvre quand les quatre chefs sont vaincus.')],
  ];
  const gains: Array<[string, string]> = [
    [tr('Des cartes'), tr('La Collection dit comment gagner chacune.')], [tr('Des points de vie'), tr('+3 à la première victoire contre un adversaire. Une carte gardée n’en donne pas.')],
    [tr('Des Techniques'), tr('Une contre votre premier cadet, puis une par chef vaincu.')],
  ];
  return [
    h('p', { class: 'aide-but' }, tr('Une défaite ne fait rien perdre : le défi reste ouvert.')),
    h('h3', null, tr('Votre chemin')),
    h('ol', { class: 'aide-etapes' }, chemin.map(([nom, texte]) => h('li', null, h('b', null, nom), h('span', null, texte)))),
    h('h3', null, tr('Ce que vous gagnez')),
    h('ul', { class: 'aide-tuiles' }, gains.map(([nom, texte]) => h('li', null, h('b', null, nom), h('span', null, texte)))),
    notes(
      [tr('Votre deck'), tr('Seize cartes, quatre par Rang, et une Signature au plus.')],
      [tr('Sauvegarde'), tr('Elle se fait seule, même au milieu d’un duel.')],
      [tr('Dans le menu'), tr('Les leçons, le son, les conseils et les cinématiques.')]),
  ];
}

/** L'aide complète : des onglets, une page à la fois ; le cadre garde la taille de la plus grande page. */
export function contenuAide(o: OptionsAide): HTMLElement {
  const pages: Array<[string, string, HTMLElement[]]> = [
    ...(o.ville ? [['ville', tr('La ville'), laVille()], ['progres', tr('Progresser'), progresser()]] as Array<[string, string, HTMLElement[]]> : []),
    ['essentiel', o.ville ? tr('Un duel') : tr('L’essentiel'), essentiel(o)], ['clash', tr('Qui gagne ?'), quiGagne()], ['secondaires', tr('Les Secondaires'), secondaires()],
    ['techniques', tr('Insight et Techniques'), techniques(o)], ['touches', tr('Les touches'), touches()],
  ];
  const montrer = (n: number, focus = false): void => {
    onglets.forEach((b, i) => { b.setAttribute('aria-selected', String(i === n)); b.tabIndex = i === n ? 0 : -1; });
    vues.forEach((v, i) => v.classList.toggle('cachee', i !== n));
    if (focus) onglets[n]!.focus();
  };
  const onglets = pages.map(([id, nom], i) => h('button', {
    class: 'aide-onglet', type: 'button', role: 'tab', id: `aide-o-${id}`, 'aria-controls': `aide-p-${id}`, 'data-key': `aide-${id}`, onclick: () => montrer(i),
    onkeydown: (e: Event) => {
      const pas = (e as KeyboardEvent).key === 'ArrowRight' ? 1 : (e as KeyboardEvent).key === 'ArrowLeft' ? -1 : 0;
      if (pas) { e.preventDefault(); montrer((i + pas + pages.length) % pages.length, true); }
    },
  }, nom));
  const vues = pages.map(([id, , corps]) => h('div', { class: 'aide-page', role: 'tabpanel', id: `aide-p-${id}`, 'aria-labelledby': `aide-o-${id}` }, corps));
  montrer(0);
  return h('div', { class: 'aide' }, h('div', { class: 'aide-onglets', role: 'tablist', 'aria-label': tr('Aide et règles') }, onglets), h('div', { class: 'aide-pages' }, vues));
}

export function renderHelp(sh: Shell, inDuel: boolean): HTMLElement {
  return screen('help', tr('Aide et règles'), null,
    contenuAide({ standard: true }),
    h('div', { class: 'sh-actions' }, inDuel
      ? btn(tr('Retour au menu du duel'), () => sh.setOverlay('menu'), { key: 'help-back', primary: true })
      : btn(tr('Retour'), () => void sh.leaveConsult(), { key: 'help-back', primary: true })));
}
