/**
 * Bulle du rival (M03, preview validée) : libellé d’humeur accordé + réplique courte.
 * Module PUR. Entrée = l’Expression déjà produite par l’ExpressionDirector (faits PUBLICS
 * uniquement) + la personnalité. Aucune réplique n’affirme connaître une information secrète :
 * c’est de la couleur, pas un indice (aucun système de tells, mission M02/M03).
 */
import { hashString, makeRng } from '../game/engine/rng';
import type { Expression } from './expression';
import { parseNpcId } from './npcs';
import type { Mood, RivalPersonality, SignatureRivalId } from './personalities';
import { tr } from '../i18n';

const LABEL: Record<Mood, [string, string]> = {
  neutral: ['Calme', 'Calme'],
  focused: [tr('Concentré'), tr('Concentrée')],
  confident: [tr('Sûr de lui'), tr('Sûre d’elle')],
  smug: ['Narquois', 'Narquoise'],
  pleased: ['Satisfait', 'Satisfaite'],
  triumphant: ['Triomphant', 'Triomphante'],
  surprised: ['Surpris', 'Surprise'],
  pained: [tr('Touché'), tr('Touchée')],
  annoyed: [tr('Contrarié'), tr('Contrariée')],
  angry: ['Furieux', 'Furieuse'],
  relieved: [tr('Soulagé'), tr('Soulagée')],
  defeated: ['Abattu', 'Abattue'],
  thinking: ['Pensif', 'Pensive'],
  shocked: [tr('Sidéré'), tr('Sidérée')],
};

type Voice = SignatureRivalId;

const LINES: Record<Voice, Record<Mood, string[]>> = {
  braise: {
    neutral: ['Alors, on joue ?', tr('J’attends.')],
    focused: [tr('À moi de jouer.'), tr('Regarde bien.')],
    confident: [tr('Tu vas sentir la chaleur.'), 'Facile.'],
    smug: [tr('C’est tout ?'), tr('Hmpf. Voyons.')],
    pleased: [tr('Ça me plaît.'), tr('Joli coup pour moi.')],
    triumphant: [tr('Ha ! Brûlé !'), tr('Trop chaud pour toi.')],
    surprised: ['Quoi ?!', tr('Pas mal…')],
    pained: [tr('Tch… ça pique.'), tr('Aïe !')],
    annoyed: [tr('Grr…'), tr('Tu m’énerves.')],
    angry: ['Tu vas me le payer !', 'Assez !'],
    relieved: [tr('Ouf, ça tient.'), tr('Raté !')],
    defeated: [tr('…Bien joué.'), tr('Je reviendrai.')],
    thinking: [tr('Hmm…'), tr('Voyons voir…')],
    shocked: ['Impossible !', 'Les deux ?!'],
  },
  ronce: {
    neutral: [tr('Prenez votre temps.'), tr('Je vous écoute.')],
    focused: [tr('Voyons comment vous allez répondre.'), tr('Chaque appui compte.')],
    confident: [tr('Ma défense est prête.'), tr('Je suis sereine.')],
    smug: [tr('Patience…'), tr('Vous l’aviez vu venir ?')],
    pleased: [tr('La ronce tient bon.'), 'Bien.'],
    triumphant: [tr('La forêt l’emporte.'), tr('Vous avez bien lutté.')],
    surprised: [tr('Je ne m’attendais pas à ça !'), 'Oh !'],
    pained: [tr('Vous frappez fort.'), tr('Mmh…')],
    annoyed: ['Dommage.', tr('Vous m’avez eue.')],
    angry: [tr('Cela suffit.'), tr('Vous allez trop loin.')],
    relieved: [tr('Ma Garde a tenu.'), tr('Rien ne passe.')],
    defeated: [tr('Je m’incline.'), tr('Belle partie.')],
    thinking: [tr('Laissez-moi réfléchir…'), tr('Hmm…')],
    shocked: ['Tous les deux ?!', tr('Incroyable…')],
  },
  voile: {
    neutral: ['Montrez-moi.', tr('Je vous observe…')],
    focused: [tr('Intéressant…'), tr('Le voile se lève.')],
    confident: [tr('Tout se dévoile, tôt ou tard.'), tr('Sereine, comme toujours.')],
    smug: ['Charmant.', 'Vraiment ?'],
    pleased: ['Exactement.', 'Joli.'],
    triumphant: [tr('Le voile retombe sur vous.'), 'Rideau.'],
    surprised: [tr('Oh… inattendu.'), 'Tiens donc !'],
    pained: [tr('Touchée…'), 'Hmpf.'],
    annoyed: [tr('Fâcheux.'), tr('Vous m’agacez.')],
    angry: ['Assez de ce jeu !', tr('Vous allez le regretter.')],
    relieved: [tr('Rien ne m’atteint.'), tr('Ouf…')],
    defeated: [tr('Bien joué… cette fois.'), tr('Le voile se déchire.')],
    thinking: [tr('Voyons…'), tr('Laissez-moi lire la table…')],
    shocked: ['Les deux ?!', 'Quelle audace !'],
  },
  astre: {
    neutral: [tr('Les astres tournent.'), tr('Rien ne presse.')],
    focused: [tr('Tout revient à sa place.'), tr('Je calcule.')],
    confident: [tr('Le cycle est de mon côté.'), tr('Chaque carte revient.')],
    smug: [tr('Prévisible.'), tr('Comme prévu.')],
    pleased: [tr('Bonne orbite.'), tr('Voilà.')],
    triumphant: [tr('La boucle est bouclée.'), tr('Les astres ont parlé.')],
    surprised: [tr('Une étoile filante…'), 'Tiens !'],
    pained: [tr('Hm. Bien visé.'), tr('Ça dévie ma course.')],
    annoyed: ['Contretemps.', tr('Mauvaise conjonction.')],
    angry: [tr('Assez d’éclipses !'), tr('Vous déréglez tout.')],
    relieved: [tr('Rien de perdu.'), tr('Le ciel est clair.')],
    defeated: [tr('Une nuit sans étoiles.'), tr('Vous avez lu le ciel mieux que moi.')],
    thinking: [tr('Laissez-moi tracer la route…'), tr('Hmm…')],
    shocked: ['Collision !', 'Tous les deux ?!'],
  },
};

/**
 * M08 C3 — répliques des duellistes PNJ de la ville : génériques, sans personnage, en deux registres (le docker et la
 * joueuse tutoient, la marchande et le commis vouvoient). Comme celles des rivaux, de la couleur, jamais un indice.
 */
const NPC_LINES: Record<'tu' | 'vous', Record<Mood, string[]>> = {
  tu: {
    neutral: [tr('Allez, à toi.'), 'On joue ?'],
    focused: [tr('Attention…'), tr('Voyons ça.')],
    confident: [tr('Je le sens bien.'), tr('Pas de souci.')],
    smug: [tr('Pas mal, mais bon…'), tr('Hé hé.')],
    pleased: [tr('Bien joué, moi.'), tr('Ça passe !')],
    triumphant: [tr('Gagné !'), tr('Ha ! À moi la partie.')],
    surprised: ['Hein ?!', tr('Ah, d’accord…')],
    pained: [tr('Aïe.'), tr('Ouille…')],
    annoyed: ['Zut.', tr('Raté…')],
    angry: [tr('Tu m’agaces !'), tr('Ça suffit !')],
    relieved: ['Ouf.', tr('De justesse.')],
    defeated: [tr('Bien joué, toi.'), tr('Une autre fois.')],
    thinking: [tr('Hmm…'), tr('Laisse-moi voir…')],
    shocked: ['Les deux ?!', tr('Sérieux ?!')],
  },
  vous: {
    neutral: [tr('Je vous en prie.'), tr('À vous.')],
    focused: [tr('Attention…'), tr('Voyons cela.')],
    confident: [tr('Je me sens bien.'), tr('Tout va bien.')],
    smug: [tr('Pas mal…'), tr('Tiens donc.')],
    pleased: [tr('Très bien.'), 'Parfait.'],
    triumphant: [tr('J’ai gagné !'), tr('Ça alors, gagné !')],
    surprised: ['Oh !', tr('Ah, je ne l’avais pas vu.')],
    pained: [tr('Aïe.'), tr('Oh là…')],
    annoyed: ['Dommage.', tr('Zut…')],
    angry: [tr('Ce n’est pas juste !'), 'Assez !'],
    relieved: ['Ouf.', tr('Ça tient.')],
    defeated: [tr('Bien joué.'), tr('Vous êtes trop fort pour moi.')],
    thinking: [tr('Hmm…'), tr('Laissez-moi réfléchir…')],
    shocked: ['Les deux ?!', tr('Ça alors !')],
  },
};

/** Registre d’un duelliste PNJ (null pour un rival signature). */
function npcRegister(id: string): 'tu' | 'vous' | null {
  const n = parseNpcId(id);
  return n ? (n.template === 'docker' || n.template === 'joueuse' ? 'tu' : 'vous') : null;
}

/** Répliques dédiées à des faits publics précis (la cause vient de l’ExpressionDirector). */
const CAUSES: Array<{ re: RegExp; line: Partial<Record<Voice, string>> & { all: string } }> = [
  { re: /perd au Rang mais absorbe/, line: { all: tr('Ma Garde absorbe tout.'), braise: tr('Ha ! Ça n’a pas traversé !') } },
  { re: /votre Garde absorbe/, line: { all: tr('Votre Garde est solide…'), braise: tr('Ton bouclier tient… pour l’instant.') } },
  { re: /impacts simultanés/, line: { all: tr('Touchés tous les deux !') } },
  { re: /deux Gardes/, line: { all: tr('Deux Gardes… personne ne bouge.') } },
  { re: /double K\.-O\./, line: { all: 'Prolongation ! Tout se joue maintenant.' } },
  { re: /Signature adverse/, line: { all: 'Votre Signature ?!', braise: 'Ta Signature ?!' } },
  { re: /révèle sa Signature/, line: { all: tr('Voici ma Signature.') } },
  { re: /engage une carte/, line: { all: tr('À vous de jouer.'), braise: tr('À toi.') } },
  { re: /sa Garde tient/, line: { all: tr('Ma Garde tient.'), braise: 'Rien ne passe !' } },
  { re: /votre Garde le bloque/, line: { all: tr('Votre Garde m’arrête…'), braise: tr('Ton bouclier ! Grr…') } },
];

export function moodLabel(e: Pick<Expression, 'mood'>, p: Pick<RivalPersonality, 'gender'>): string {
  const pair = LABEL[e.mood] ?? [e.mood, e.mood];
  return p.gender === 'f' ? pair[1] : pair[0];
}

/** Réplique déterministe (même expression publique + même graine → même réplique). */
export function rivalLine(e: Expression, p: Pick<RivalPersonality, 'id'>, seed: number): string {
  const reg = npcRegister(p.id);
  for (const c of CAUSES) {
    // Un PNJ qui tutoie reprend la réplique tutoyée de Kaï quand elle existe.
    if (c.re.test(e.cause)) return (reg ? (reg === 'tu' ? c.line.braise : undefined) : c.line[p.id as Voice]) ?? c.line.all;
  }
  const options = (reg ? NPC_LINES[reg][e.mood] : LINES[p.id as Voice]?.[e.mood]) ?? ['…'];
  const r = makeRng(hashString(`line|${seed}|${p.id}|${e.mood}|${e.cause}`));
  return options[Math.floor(r() * options.length) % options.length]!;
}
