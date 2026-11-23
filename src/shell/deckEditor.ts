/**
 * Éditeur de deck (M04) et collection (consultation) — 16 identités × (Basic | variante A, B ou C possédée),
 * 1 Signature, 2 Techniques ; validation en direct par `validateDeck` (catalogue canonique).
 * Rien n’est enregistré tant que le deck n’est pas légal ; un deck illégal ne lance aucun duel.
 */
import { CATALOG, EFFECTS, FAMILIES, FAMILY_THEME, cardDef, rankLabel, SIGNATURES, type Family } from '../game/catalog/cards';
import { nomTechnique, TECHNIQUE_IDS } from '../game/catalog/techniques';
import { emblemSvg } from '../art/emblems';
import { cardEl } from '../presentation/cardView';
import { deckDefs, deckSummary, equippedFor, setVersion, toggleTechnique, validateDeck, variantsOf } from '../product/deck';
import { unlockHint } from './unlockText';
import type { Shell } from './shell';
import { techGrid } from './screens';
import { btn, chip, cls, h, screen } from './ui';
import { iconSvg } from './icons';
import { tr } from '../i18n';

const RANKS = [1, 2, 3, 4] as const;

/** Carte inspectée dans l’éditeur / la collection (état local d’affichage). */
let inspected: string | null = null;
let familyFilter: Family | 'all' = 'all';
/** Carte qui vient d’être choisie : animée une fois au rendu suivant (M07 L4). */
let picked: string | null = null;

export function renderDeck(sh: Shell, collectionMode = false): HTMLElement {
  const el = collectionMode ? renderCollection(sh) : renderEditor(sh);
  picked = null;
  return el;
}

function renderEditor(sh: Shell): HTMLElement {
  const save = sh.save!;
  const draft = sh.deckDraft ?? (sh.deckDraft = structuredClone(save.deck));
  const owned = sh.collection();
  const issues = validateDeck(draft, owned);
  const dirty = JSON.stringify(draft) !== JSON.stringify(save.deck);
  const sum = deckSummary(draft);
  const set = (next: typeof draft) => { sh.deckDraft = next; sh.render(); };
  const grid = h('div', { class: 'sh-deck-grid', role: 'grid', 'aria-label': tr('16 identités ordinaires : famille × Rang') },
    FAMILIES.map((f) => h('div', { class: cls('sh-fam-col', `fam-${f}`), role: 'rowgroup' },
      h('h3', { class: 'sh-fam-head' }, h('span', { class: 'fam-icon', html: emblemSvg(f, 16) }), f, h('small', null, FAMILY_THEME[f])),
      RANKS.map((r) => {
        const identity = `${f}-${r}`;
        const cur = equippedFor(draft, identity);
        // M07 L4 : les versions sont des cartes côte à côte ; on choisit en cliquant la carte (radio). Avenant 09 : Basic et
        // trois variantes (A, B, C) ; la clé de la variante A reste `ver-<identité>-variant` (outils de QA d'avant).
        const basic = `${identity}-basic`;
        const pick = (id: string, v: string | null) => { inspected = id; picked = id; set(setVersion(draft, identity, v)); };
        const verBtn = (variant: string, i: number) => {
          const has = owned.variants.includes(variant);
          const vd = cardDef(variant);
          return h('button', {
            class: cls('sh-ver', cur === variant && 'on', !has && 'locked', picked === variant && 'just'), type: 'button', role: 'radio', 'aria-checked': String(cur === variant), 'data-key': `ver-${identity}-variant${i ? `-${'abc'[i]}` : ''}`,
            disabled: has ? null : true, 'aria-label': has
              ? tr('{nom}, variante {lettre}', { nom: `${vd.name} — ${EFFECTS[vd.effect!].name}`, lettre: 'ABC'[i]! })
              : tr('{nom}, variante {lettre} (verrouillée)', { nom: `${vd.name} — ${EFFECTS[vd.effect!].name}`, lettre: 'ABC'[i]! }),
            title: has ? `${EFFECTS[vd.effect!].name} (${vd.rarity}) : ${EFFECTS[vd.effect!].text}` : unlockHint(variant),
            onclick: () => pick(variant, variant),
          }, cardEl(variant, { artSeed: sh.params.artSeed, tag: 'div', classes: ['sh-mini'] }), h('span', { class: 'sh-ver-lettre', 'aria-hidden': 'true' }, 'ABC'[i]!), has ? null : h('span', { class: 'sh-lock-badge', html: iconSvg('lock', 16) }));
        };
        return h('div', { class: 'sh-ident', role: 'row', 'data-identity': identity },
          h('div', { class: 'sh-ident-opts', role: 'radiogroup', 'aria-label': tr('Version de {f} {rankLabel}', { f, rankLabel: rankLabel(cardDef(basic)) }) },
            h('button', { class: cls('sh-ver', cur === basic && 'on', picked === basic && 'just'), type: 'button', role: 'radio', 'aria-checked': String(cur === basic), 'data-key': `ver-${identity}-basic`, 'aria-label': tr('{name} Basic', { name: cardDef(basic).name }), title: tr('Basic'), onclick: () => pick(basic, null) },
              cardEl(basic, { artSeed: sh.params.artSeed, tag: 'div', classes: ['sh-mini'] })),
            ...variantsOf(identity).map(verBtn)),
          h('button', { class: 'sh-ident-card', type: 'button', 'data-key': `inspect-${identity}`, 'aria-label': tr('Inspecter {name}', { name: cardDef(cur).name }), title: tr('Inspecter'), onclick: () => { inspected = cur; sh.render(); }, html: iconSvg('help', 16) }));
      }))));
  return screen('deck', tr('Votre deck'), [chip(issues.length ? tr('{problemes} problème(s)', { problemes: issues.length }) : tr('Deck légal'), issues.length ? 'bad' : 'ok'), dirty ? chip(tr('modifications non enregistrées'), 'gold') : null],
    h('div', { class: 'sh-deck-layout' },
      h('div', { class: 'sh-deck-main' },
        h('section', { 'aria-label': tr('Signature') },
          h('h2', null, tr('Signature ∞ (Primaire uniquement)')),
          h('div', { class: 'sh-sig-row', role: 'radiogroup', 'aria-label': tr('Signature') }, FAMILIES.map((f) => {
            const has = owned.signatures.includes(f);
            return h('button', { class: cls('sh-sig', draft.signature === f && 'on', !has && 'locked', picked === `sig-${f}` && 'just'), type: 'button', role: 'radio', 'aria-checked': String(draft.signature === f), 'data-key': `deck-sig-${f}`, disabled: has ? null : true, title: tr('{name} · Puissance {power}', { name: SIGNATURES[f].name, power: SIGNATURES[f].power }), onclick: () => { inspected = `sig-${f}`; picked = `sig-${f}`; set({ ...draft, signature: f }); } },
              cardEl(`sig-${f}`, { artSeed: sh.params.artSeed, tag: 'div', classes: ['sh-mini'] }));
          }))),
        h('section', { 'aria-label': tr('Identités ordinaires') }, h('h2', null, tr('Identités ordinaires — {variantes} variante(s), {basics} Basic', { variantes: sum.variants, basics: 16 - sum.variants })), grid),
        h('section', { 'aria-label': tr('Techniques') },
          h('h2', null, tr('Techniques équipées ({nombre}/2)', { nombre: draft.techniques.length })),
          techGrid(owned.techniques, draft.techniques, (t) => set(toggleTechnique(draft, t)), 'deck-tech', TECHNIQUE_IDS, (t) => unlockHint(t)))),
      h('aside', { class: 'sh-deck-side' },
        inspectPanel(sh, inspected ?? `sig-${draft.signature}`),
        h('div', { class: 'sh-deck-status', role: 'status' },
          h('h2', null, tr('État du deck')),
          h('p', null, tr('{cartes} cartes · 16 identités uniques · Signature {famille} · {techniques}', { cartes: deckDefs(draft).length, famille: draft.signature, techniques: draft.techniques.map(nomTechnique).join(' + ') || tr('aucune Technique') })),
          issues.length ? h('ul', { class: 'sh-issues' }, issues.map((i) => h('li', null, i.text))) : h('p', { class: 'ok' }, tr('Légal : prêt pour le duel.')),
          h('p', { class: 'sh-note' }, tr('Une variante remplace la version Basic de son identité : jamais une carte de plus, jamais un bonus de Puissance.'))))),
    h('div', { class: 'sh-actions' },
      btn(tr('Retour'), () => void sh.leaveConsult(), { ghost: true, key: 'deck-back' }),
      btn(tr('Annuler les modifications'), () => set(structuredClone(save.deck)), { ghost: true, key: 'deck-reset', disabled: !dirty }),
      btn(tr('Enregistrer le deck'), () => {
        if (validateDeck(draft, owned).length) { sh.toast(tr('Deck illégal : corrigez les problèmes listés.'), 'error'); return; }
        save.deck = structuredClone(draft);
        if (sh.persist()) sh.toast(tr('Deck enregistré.'), 'ok');
        sh.render();
      }, { key: 'deck-save', primary: true, disabled: !dirty || issues.length > 0 })));
}

function inspectPanel(sh: Shell, defId: string): HTMLElement {
  const d = CATALOG[defId] ?? cardDef('sig-Cendre');
  const eff = d.effect ? EFFECTS[d.effect] : null;
  return h('section', { class: 'sh-inspect', 'aria-label': tr('Inspection de carte'), 'aria-live': 'polite' },
    cardEl(d.defId, { artSeed: sh.params.artSeed, tag: 'div', classes: ['sh-big'] }),
    h('div', null,
      h('h3', null, d.signature ? d.name : `${d.name}${eff ? ` — ${eff.name}` : ''}`),
      h('p', { class: 'sh-rp' }, h('span', { class: 'r' }, tr('Rang {rankLabel}', { rankLabel: rankLabel(d) })), tr(' = priorité du Clash · '), h('span', { class: 'p' }, tr('Puissance {power}', { power: d.power })), tr(' = dégâts et absorption')),
      h('p', null, `${d.family} · ${d.rarity}`),
      eff ? h('p', null, h('b', null, `${eff.role}. `), eff.text) : h('p', null, tr('Basic : aucun effet individuel ; Rang et Puissance de référence (3 / 6 / 9 / 12).'))));
}

/** Collection : les 68 définitions du catalogue (avenant 09 : trois variantes par identité) et les 6 Techniques. */
function renderCollection(sh: Shell): HTMLElement {
  const owned = sh.collection();
  const deck = sh.save?.deck;
  const inDeck = new Set(deck ? deckDefs(deck) : []);
  const fams = familyFilter === 'all' ? FAMILIES : [familyFilter];
  const ownedCount = owned.variants.length + 16 + owned.signatures.length;
  let k = 0;
  const filters = h('div', { class: 'sh-filters', role: 'radiogroup', 'aria-label': tr('Filtrer par famille') },
    (['all', ...FAMILIES] as const).map((f) => h('button', { class: cls('sh-filter', familyFilter === f && 'on'), type: 'button', role: 'radio', 'aria-checked': String(familyFilter === f), 'data-key': `filter-${f}`, onclick: () => { familyFilter = f; sh.render(); } }, f === 'all' ? tr('Toutes') : f)));
  const total = Object.values(CATALOG).filter((d) => d.family !== null).length;
  return screen('collection', tr('Collection'), [tr('{cartes} cartes équipables sur {total} · {techniques} Techniques sur 6. ', { cartes: ownedCount, total, techniques: owned.techniques.length }), sh.save?.options.fullCollection ? chip(tr('mode démo : collection complète'), 'proto') : chip(tr('déblocages de prototype'), 'proto')],
    h('div', { class: 'sh-deck-layout' },
      h('div', { class: 'sh-deck-main' },
        filters,
        fams.map((f) => {
          const ids = [...RANKS.flatMap((r) => [`${f}-${r}-basic`, ...variantsOf(`${f}-${r}`)]), `sig-${f}`];
          const hasId = (id: string) => { const d = cardDef(id); return d.rarity === 'Basic' || (d.signature ? owned.signatures.includes(f) : owned.variants.includes(id)); };
          const n = ids.filter(hasId).length;
          return h('section', { class: cls('sh-coll-fam', `fam-${f}`), 'aria-label': tr('Famille {f}', { f }) },
          h('h2', null, h('span', { class: 'fam-icon', html: emblemSvg(f, 16) }), ` ${f} `, h('span', { class: 'sh-count', 'aria-label': tr('{n} cartes possédées sur {total}', { n, total: ids.length }) }, h('span', { class: 'bar', style: `--k:${(n / ids.length).toFixed(3)}`, 'aria-hidden': 'true' }), h('span', { 'aria-hidden': 'true' }, `${n}/${ids.length}`)), h('small', null, FAMILY_THEME[f])),
          h('div', { class: 'sh-coll-row' },
            ids.map((id) => {
              const d = cardDef(id);
              const has = hasId(id);
              const nom = `${d.name}${d.effect ? ` — ${EFFECTS[d.effect].name}` : ''}`;
              const enDeck = inDeck.has(id);
              const etiquette = has
                ? (enDeck ? tr('{nom}, dans votre deck', { nom }) : nom)
                : (enDeck ? tr('{nom} (non possédée : {indice}), dans votre deck', { nom, indice: unlockHint(id) }) : tr('{nom} (non possédée : {indice})', { nom, indice: unlockHint(id) }));
              // M07 L4 : l’état se lit à l’image (coche verte = dans le deck, silhouette + cadenas = à débloquer).
              return h('button', { class: cls('sh-coll-card', 'sh-in', !has && 'locked', inDeck.has(id) && 'in-deck'), style: `--i:${k++}`, type: 'button', 'data-key': `coll-${id}`, title: inDeck.has(id) ? tr('Dans le deck') : has ? tr('Possédée') : unlockHint(id), 'aria-label': etiquette, onclick: () => { inspected = id; sh.render(); } },
                cardEl(id, { artSeed: sh.params.artSeed, tag: 'div', classes: ['sh-mini'] }),
                inDeck.has(id) ? h('span', { class: 'sh-badge ok', html: iconSvg('check', 14) }) : null,
                has ? null : h('span', { class: 'sh-lock-badge', html: iconSvg('lock', 20) }));
            })));
        }),
        h('section', { 'aria-label': tr('Techniques') }, h('h2', null, tr('Techniques')), techGrid(owned.techniques, deck?.techniques ?? [], () => {}, 'coll-tech', TECHNIQUE_IDS, (t) => unlockHint(t)))),
      h('aside', { class: 'sh-deck-side' }, inspectPanel(sh, inspected ?? 'sig-Cendre'))),
    h('div', { class: 'sh-actions' },
      btn(tr('Retour'), () => void sh.leaveConsult(), { ghost: true, key: 'coll-back' }),
      sh.save ? btn(tr('Modifier le deck'), () => sh.go({ type: 'open', screen: 'deck' }), { key: 'coll-deck', primary: true }) : null));
}
