/** Rendu DOM d’une carte : illustration procédurale + typographie de règle (Rang ≠ Puissance). */
import { cardDef, cardTitle, EFFECTS, rankLabel, type CardDef } from '../game/catalog/cards';
import { EFFECT_SUMMARY, TRIGGER_LABEL } from '../game/catalog/cardText';
import { cardArtUrl, cardArtVersion, cardBackUrl } from '../art/cardArt';
import { emblemSvg } from '../art/emblems';
import { cls, h } from './dom';
import { triggerIcon, type TriggerIcon } from './effectIcons';
import { tr } from '../i18n';

export type CardVisualState = 'charging' | 'hidden' | 'active' | 'draft' | 'masked' | null;

/** État décrit en entier (nom accessible, aide). */
const STATE_TEXT: Record<Exclude<CardVisualState, null>, string> = {
  charging: tr('CHARGEMENT · INUTILISABLE'),
  hidden: tr('RÉSERVE CACHÉE · INACTIVE'),
  active: tr('ACTIVE · PRÊTE'),
  draft: tr('NON VERROUILLÉE'),
  masked: tr('ACTIVE · MASQUÉE'),
};
/** M07 : un seul mot sur la carte, lisible d’un coup d’œil ; le même pour les deux camps. */
export const STATE_WORD: Record<Exclude<CardVisualState, null>, string> = {
  charging: tr('CHARGEMENT'),
  hidden: tr('RÉSERVE'),
  active: tr('ACTIVE'),
  draft: tr('À VERROUILLER'),
  masked: tr('MASQUÉE'),
};

/** M12 : moment de déclenchement d'une carte à effet (pastille, inspecteur, mises en avant) ; null pour une Basic. */
export function triggerOf(def: CardDef): TriggerIcon | null {
  if (!def.effect) return null;
  return def.signature ? 'signature' : EFFECTS[def.effect].trigger;
}

export function cardAria(def: CardDef, state: CardVisualState = null): string {
  const parts = [cardTitle(def), def.family ? tr('famille {family}', { family: def.family }) : tr('neutre, sans famille'), def.signature ? tr('Signature, priorité infinie') : tr('Rang {rank}', { rank: def.rank ?? 0 }), tr('Puissance {power}', { power: def.power }), tr('rareté {rarity}', { rarity: def.rarity })];
  if (def.effect) parts.push(tr('effet {name} ({trigger}) : {resume}. {texte}', { name: EFFECTS[def.effect].name, trigger: TRIGGER_LABEL[EFFECTS[def.effect].trigger].toLowerCase(), resume: EFFECT_SUMMARY[def.effect], texte: EFFECTS[def.effect].text }));
  if (state) parts.push(tr('état {STATE_TEXT}', { STATE_TEXT: STATE_TEXT[state] }));
  return parts.join(', ');
}

export interface CardOpts {
  artSeed: number;
  classes?: Array<string | false | null | undefined>;
  state?: CardVisualState;
  /** Mot affiché sur la carte : absent ou null = mot de l’état ; `false` = aucun bandeau. */
  banner?: string | null | false;
  tag?: 'button' | 'div';
  attrs?: Record<string, unknown>;
}

/**
 * Face d’une carte (illustration, cadre, rang, emblème, plaque) : ne dépend que de la carte et de la
 * graine d’art. Construite une fois, puis clonée (passe 13 : chaque rendu du plateau reconstruit ses
 * cartes ; un clone natif coûte moins que dix éléments et un SVG à analyser).
 */
const FACES = new Map<string, DocumentFragment>();
/** Taille du nom selon sa longueur (M12 : les noms longs des Signatures entiers, plus petits). */
const nameSize = (name: string): string | null => (name.length > 15 ? 'xlong' : name.length > 11 ? 'long' : null);

function cardFace(def: CardDef, artSeed: number): Node {
  const v2 = cardArtVersion() === 'v2';
  const key = `${v2 ? 'v2' : 'v1'}|${artSeed}|${def.defId}`;
  let face = FACES.get(key);
  if (!face && v2) {
    // M12 (contrat 1, §2) : pastille de déclenchement sous l'emblème, gemme de rareté, nom entier, effet nommé
    const trig = triggerOf(def);
    face = document.createDocumentFragment();
    face.append(
      h('img', { class: 'art', src: cardArtUrl(def.defId, artSeed), alt: '', draggable: 'false' }),
      h('span', { class: 'frame' }),
      h('span', { class: 'rank', 'aria-hidden': 'true' }, rankLabel(def)),
      h('span', { class: 'fam', html: def.family ? emblemSvg(def.family, 24) : '' }),
    );
    if (trig) face.append(h('span', { class: cls('trig', `trig-${trig}`), title: TRIGGER_LABEL[trig], html: triggerIcon(trig) }));
    face.append(
      h('span', { class: 'plate' },
        def.rarity !== 'Basic' ? h('span', { class: 'gem', 'aria-hidden': 'true' }) : null,
        h('span', { class: cls('name', nameSize(def.name)) }, def.name),
        h('span', { class: cls('variant', def.effect && EFFECTS[def.effect].name.length > 14 && 'long') }, def.effect ? EFFECTS[def.effect].name : def.family ? tr('Basic') : tr('Sans famille')),
        h('span', { class: 'stats' }, h('span', { class: 'r', title: tr('Rang : priorité du Clash') }, `R ${def.rank ?? '∞'}`), h('span', { class: 'p', title: tr('Puissance : dégâts / absorption') }, `P ${def.power}`)),
      ),
    );
    FACES.set(key, face);
  }
  if (!face) {
    face = document.createDocumentFragment();
    face.append(
      h('img', { class: 'art', src: cardArtUrl(def.defId, artSeed), alt: '', draggable: 'false' }),
      h('span', { class: 'frame' }),
      h('span', { class: 'rank', 'aria-hidden': 'true' }, rankLabel(def)),
      // carte neutre (avenant M10-A, AV-01) : aucun emblème
      h('span', { class: 'fam', html: def.family ? emblemSvg(def.family, 24) : '' }),
      h('span', { class: 'plate' },
        h('span', { class: 'name' }, def.signature ? def.name : def.name),
        h('span', { class: 'variant' }, def.signature ? tr('Signature · {nom}', { nom: def.effect ? EFFECTS[def.effect].name : '' }) : def.effect ? EFFECTS[def.effect].name : def.family ? tr('Basic') : tr('Sans famille')),
        h('span', { class: 'stats' }, h('span', { class: 'r', title: tr('Rang : priorité du Clash') }, `R ${def.rank ?? '∞'}`), h('span', { class: 'p', title: tr('Puissance : dégâts / absorption') }, `P ${def.power}`)),
      ),
    );
    FACES.set(key, face);
  }
  return face.cloneNode(true);
}

export function cardEl(defId: string, o: CardOpts): HTMLElement {
  const def = cardDef(defId);
  const state = o.state ?? null;
  const word = o.banner === false ? null : (o.banner ?? (state ? STATE_WORD[state] : null));
  const tag = o.tag ?? 'button';
  const el = h(tag as 'button', {
    class: cls('card', `fam-${def.family ?? 'neutre'}`, `rar-${def.rarity}`, state && `st-${state}`, ...(o.classes ?? [])),
    'aria-label': cardAria(def, state),
    type: tag === 'button' ? 'button' : null,
    'data-def': defId,
    ...(o.attrs ?? {}),
  },
  cardFace(def, o.artSeed),
  word ? h('span', { class: 'state-banner' }, word) : null,
  );
  return el;
}

/** Verso commun : aucune information d’identité (ni defId, ni instance) dans le DOM. */
export function backEl(artSeed: number, o: { state?: 'charging' | 'hidden' | 'masked' | null; banner?: string | null; classes?: string[]; label?: string } = {}): HTMLElement {
  const st = o.state ?? null;
  const banner = o.banner ?? (st ? STATE_WORD[st] : null);
  return h('div', { class: cls('card', 'back', st && `st-${st}`, ...(o.classes ?? [])), 'aria-label': o.label ?? tr('Carte face cachée') },
    h('img', { class: 'art', src: cardBackUrl(artSeed), alt: '', draggable: 'false' }),
    h('span', { class: 'frame' }),
    banner ? h('span', { class: 'state-banner' }, banner) : null,
  );
}
