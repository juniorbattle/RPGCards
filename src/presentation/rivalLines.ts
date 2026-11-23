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
  neutral: [tr('Calme'), tr('Calme')],
  focused: [tr('Concentré'), tr('Concentrée')],
  confident: [tr('Sûr de lui'), tr('Sûre d’elle')],
  smug: [tr('Narquois'), tr('Narquoise')],
  pleased: [tr('Satisfait'), tr('Satisfaite')],
  triumphant: [tr('Triomphant'), tr('Triomphante')],
  surprised: [tr('Surpris'), tr('Surprise')],
  pained: [tr('Touché'), tr('Touchée')],
  annoyed: [tr('Contrarié'), tr('Contrariée')],
  angry: [tr('Furieux'), tr('Furieuse')],
  relieved: [tr('Soulagé'), tr('Soulagée')],
  defeated: [tr('Abattu'), tr('Abattue')],
  thinking: [tr('Pensif'), tr('Pensive')],
  shocked: [tr('Sidéré'), tr('Sidérée')],
};

type Voice = SignatureRivalId;

const LINES: Record<Voice, Record<Mood, string[]>> = {
  braise: {
    neutral: [tr('Alors, on joue ?'), tr('J’attends.')],
    focused: [tr('À moi de jouer.'), tr('Regarde bien.')],
    confident: [tr('Tu vas sentir la chaleur.'), tr('Facile.')],
    smug: [tr('C’est tout ?'), tr('Hmpf. Voyons.')],
    pleased: [tr('Ça me plaît.'), tr('Joli coup pour moi.')],
    triumphant: [tr('Ha ! Brûlé !'), tr('Trop chaud pour toi.')],
    surprised: [tr('Quoi ?!'), tr('Pas mal…')],
    pained: [tr('Tch… ça pique.'), tr('Aïe !')],
    annoyed: [tr('Grr…'), tr('Tu m’énerves.')],
    angry: [tr('Tu vas me le payer !'), tr('Assez !')],
    relieved: [tr('Ouf, ça tient.'), tr('Raté !')],
    defeated: [tr('…Bien joué.'), tr('Je reviendrai.')],
    thinking: [tr('Hmm…'), tr('Voyons voir…')],
    shocked: [tr('Impossible !'), tr('Les deux ?!')],
  },
  ronce: {
    neutral: [tr('Prenez votre temps.'), tr('Je vous écoute.')],
    focused: [tr('Voyons comment vous allez répondre.'), tr('Chaque appui compte.')],
    confident: [tr('Ma défense est prête.'), tr('Je suis sereine.')],
    smug: [tr('Patience…'), tr('Vous l’aviez vu venir ?')],
    pleased: [tr('La ronce tient bon.'), tr('Bien.')],
    triumphant: [tr('La forêt l’emporte.'), tr('Vous avez bien lutté.')],
    surprised: [tr('Je ne m’attendais pas à ça !'), tr('Oh !')],
    pained: [tr('Vous frappez fort.'), tr('Mmh…')],
    annoyed: [tr('Dommage.'), tr('Vous m’avez eue.')],
    angry: [tr('Cela suffit.'), tr('Vous allez trop loin.')],
    relieved: [tr('Ma Garde a tenu.'), tr('Rien ne passe.')],
    defeated: [tr('Je m’incline.'), tr('Belle partie.')],
    thinking: [tr('Laissez-moi réfléchir…'), tr('Hmm…')],
    shocked: [tr('Tous les deux ?!'), tr('Incroyable…')],
  },
  voile: {
    neutral: [tr('Montrez-moi.'), tr('Je vous observe…')],
    focused: [tr('Intéressant…'), tr('Le voile se lève.')],
    confident: [tr('Tout se dévoile, tôt ou tard.'), tr('Sereine, comme toujours.')],
    smug: [tr('Charmant.'), tr('Vraiment ?')],
    pleased: [tr('Exactement.'), tr('Joli.')],
    triumphant: [tr('Le voile retombe sur vous.'), tr('Rideau.')],
    surprised: [tr('Oh… inattendu.'), tr('Tiens donc !')],
    pained: [tr('Touchée…'), tr('Hmpf.')],
    annoyed: [tr('Fâcheux.'), tr('Vous m’agacez.')],
    angry: [tr('Assez de ce jeu !'), tr('Vous allez le regretter.')],
    relieved: [tr('Rien ne m’atteint.'), tr('Ouf…')],
    defeated: [tr('Bien joué… cette fois.'), tr('Le voile se déchire.')],
    thinking: [tr('Voyons…'), tr('Laissez-moi lire la table…')],
    shocked: [tr('Les deux ?!'), tr('Quelle audace !')],
  },
  astre: {
    neutral: [tr('Les astres tournent.'), tr('Rien ne presse.')],
    focused: [tr('Tout revient à sa place.'), tr('Je calcule.')],
    confident: [tr('Le cycle est de mon côté.'), tr('Chaque carte revient.')],
    smug: [tr('Prévisible.'), tr('Comme prévu.')],
    pleased: [tr('Bonne orbite.'), tr('Voilà.')],
    triumphant: [tr('La boucle est bouclée.'), tr('Les astres ont parlé.')],
    surprised: [tr('Une étoile filante…'), tr('Tiens !')],
    pained: [tr('Hm. Bien visé.'), tr('Ça dévie ma course.')],
    annoyed: [tr('Contretemps.'), tr('Mauvaise conjonction.')],
    angry: [tr('Assez d’éclipses !'), tr('Vous déréglez tout.')],
    relieved: [tr('Rien de perdu.'), tr('Le ciel est clair.')],
    defeated: [tr('Une nuit sans étoiles.'), tr('Vous avez lu le ciel mieux que moi.')],
    thinking: [tr('Laissez-moi tracer la route…'), tr('Hmm…')],
    shocked: [tr('Collision !'), tr('Tous les deux ?!')],
  },
};

/**
 * M08 C3 — répliques des duellistes PNJ de la ville : génériques, sans personnage, en deux registres (le docker et la
 * joueuse tutoient, la marchande et le commis vouvoient). Comme celles des rivaux, de la couleur, jamais un indice.
 */
const NPC_LINES: Record<'tu' | 'vous', Record<Mood, string[]>> = {
  tu: {
    neutral: [tr('Allez, à toi.'), tr('On joue ?')],
    focused: [tr('Attention…'), tr('Voyons ça.')],
    confident: [tr('Je le sens bien.'), tr('Pas de souci.')],
    smug: [tr('Pas mal, mais bon…'), tr('Hé hé.')],
    pleased: [tr('Bien joué, moi.'), tr('Ça passe !')],
    triumphant: [tr('Gagné !'), tr('Ha ! À moi la partie.')],
    surprised: [tr('Hein ?!'), tr('Ah, d’accord…')],
    pained: [tr('Aïe.'), tr('Ouille…')],
    annoyed: [tr('Zut.'), tr('Raté…')],
    angry: [tr('Tu m’agaces !'), tr('Ça suffit !')],
    relieved: [tr('Ouf.'), tr('De justesse.')],
    defeated: [tr('Bien joué, toi.'), tr('Une autre fois.')],
    thinking: [tr('Hmm…'), tr('Laisse-moi voir…')],
    shocked: [tr('Les deux ?!'), tr('Sérieux ?!')],
  },
  vous: {
    neutral: [tr('Je vous en prie.'), tr('À vous.')],
    focused: [tr('Attention…'), tr('Voyons cela.')],
    confident: [tr('Je me sens bien.'), tr('Tout va bien.')],
    smug: [tr('Pas mal…'), tr('Tiens donc.')],
    pleased: [tr('Très bien.'), tr('Parfait.')],
    triumphant: [tr('J’ai gagné !'), tr('Ça alors, gagné !')],
    surprised: [tr('Oh !'), tr('Ah, je ne l’avais pas vu.')],
    pained: [tr('Aïe.'), tr('Oh là…')],
    annoyed: [tr('Dommage.'), tr('Zut…')],
    angry: [tr('Ce n’est pas juste !'), tr('Assez !')],
    relieved: [tr('Ouf.'), tr('Ça tient.')],
    defeated: [tr('Bien joué.'), tr('Vous êtes trop fort pour moi.')],
    thinking: [tr('Hmm…'), tr('Laissez-moi réfléchir…')],
    shocked: [tr('Les deux ?!'), tr('Ça alors !')],
  },
};

/** Registre d’un duelliste PNJ (null pour un rival signature). */
function npcRegister(id: string): 'tu' | 'vous' | null {
  const n = parseNpcId(id);
  return n ? (n.template === 'docker' || n.template === 'joueuse' ? 'tu' : 'vous') : null;
}

/**
 * Répliques dédiées à des faits publics précis. La cause vient de l’ExpressionDirector, qui la rend par `tr` : on la
 * reconnaît à sa traduction exacte (les mêmes clés que dans `expression.ts`), jamais à un motif écrit en français.
 */
const CAUSES: Array<{ cause: string; line: Partial<Record<Voice, string>> & { all: string } }> = [
  { cause: tr('perd au Rang mais absorbe tout'), line: { all: tr('Ma Garde absorbe tout.'), braise: tr('Ha ! Ça n’a pas traversé !') } },
  { cause: tr('domine au Rang, mais votre Garde absorbe'), line: { all: tr('Votre Garde est solide…'), braise: tr('Ton bouclier tient… pour l’instant.') } },
  { cause: tr('impacts simultanés'), line: { all: tr('Touchés tous les deux !') } },
  { cause: tr('deux Gardes'), line: { all: tr('Deux Gardes… personne ne bouge.') } },
  { cause: tr('double K.-O.'), line: { all: tr('Prolongation ! Tout se joue maintenant.') } },
  { cause: tr('Signature adverse révélée'), line: { all: tr('Votre Signature ?!'), braise: tr('Ta Signature ?!') } },
  { cause: tr('révèle sa Signature'), line: { all: tr('Voici ma Signature.') } },
  { cause: tr('engage une carte'), line: { all: tr('À vous de jouer.'), braise: tr('À toi.') } },
  { cause: tr('sa Garde tient'), line: { all: tr('Ma Garde tient.'), braise: tr('Rien ne passe !') } },
  { cause: tr('votre Garde le bloque'), line: { all: tr('Votre Garde m’arrête…'), braise: tr('Ton bouclier ! Grr…') } },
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
    if (c.cause === e.cause) return (reg ? (reg === 'tu' ? c.line.braise : undefined) : c.line[p.id as Voice]) ?? c.line.all;
  }
  const options = (reg ? NPC_LINES[reg][e.mood] : LINES[p.id as Voice]?.[e.mood]) ?? ['…'];
  const r = makeRng(hashString(`line|${seed}|${p.id}|${e.mood}|${e.cause}`));
  return options[Math.floor(r() * options.length) % options.length]!;
}
