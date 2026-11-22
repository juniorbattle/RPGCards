/**
 * Langue du jeu (passe 241, ADR 051) : français par défaut, anglais en option.
 *
 * Principe : le texte français est la source et la clé. `tr('Nouvelle aventure')` rend la chaîne telle quelle en
 * français (le jeu reste identique par construction) et son équivalent du dictionnaire en anglais. Un gabarit nomme ses
 * trous : `tr('{n} cartes grises', { n })`. Les pluriels passent par `tn`. Une clé absente du dictionnaire anglais rend
 * le français et se note dans `manquants()` (outil de QA) ; le test `test/i18n.test.ts` interdit qu'il en reste.
 *
 * La langue ne change pas en cours de page : le choix (`lqv.langue`, surchargé par `?lang=fr|en`) se lit une fois au
 * chargement, le dictionnaire anglais n'est chargé que si on le demande (import dynamique, attendu en tête de module),
 * et le menu recharge la page sous le rideau noir. Aucun accès à la sauvegarde : la langue n'y est jamais écrite.
 */

export type Langue = 'fr' | 'en';
export const LANGUES: readonly Langue[] = ['fr', 'en'];
export const LANGUE_DEFAUT: Langue = 'fr';
export const CLE_LANGUE = 'lqv.langue';

/** Valeurs d'un gabarit : `{nom}` est remplacé par `String(valeur)`. */
export type Vars = Readonly<Record<string, string | number>>;
/** Dictionnaire : texte français (clé) vers sa version dans la langue. */
export type Dico = Readonly<Record<string, string>>;

export const estLangue = (x: unknown): x is Langue => x === 'fr' || x === 'en';

/** `?lang=fr|en` : la langue imposée par l'adresse, sinon `null`. */
export function langueDeLAdresse(search: string): Langue | null {
  const v = new URLSearchParams(search).get('lang');
  return estLangue(v) ? v : null;
}

/** La langue mémorisée dans ce navigateur (`lqv.langue`), sinon `null` ; jamais d'exception. */
export function langueMemorisee(): Langue | null {
  try {
    const v = globalThis.localStorage?.getItem(CLE_LANGUE);
    return estLangue(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * La langue d'une adresse : `?lang=` d'abord ; puis la mémoire du navigateur, sauf en QA (`?qa=1`), où seule l'adresse compte
 * (les parcours de QA restent identiques d'une machine à l'autre) ; sinon le français.
 */
export function langueInitiale(search: string | null = adresse()): Langue {
  if (search === null) return LANGUE_DEFAUT;
  const imposee = langueDeLAdresse(search);
  if (imposee) return imposee;
  if (new URLSearchParams(search).has('qa')) return LANGUE_DEFAUT;
  return langueMemorisee() ?? LANGUE_DEFAUT;
}

function adresse(): string | null {
  try {
    const l = (globalThis as { location?: { search?: string } }).location;
    return typeof l?.search === 'string' ? l.search : null;
  } catch {
    return null;
  }
}

let courante: Langue = LANGUE_DEFAUT;
let dicoEn: Dico = {};
const absents = new Set<string>();

/** Charge le dictionnaire d'une langue (l'anglais est un import dynamique) et la rend courante. */
export async function chargerLangue(l: Langue): Promise<void> {
  if (l === 'en') dicoEn = (await import('./en/index')).DICO_EN;
  courante = l;
  absents.clear();
  try {
    if (typeof document !== 'undefined') document.documentElement.lang = l;
  } catch {
    /* pas de document */
  }
}

// Le dictionnaire se charge avant l'exécution des modules qui l'importent (attente de tête de module).
await chargerLangue(langueInitiale());

export const langue = (): Langue => courante;
export const enAnglais = (): boolean => courante === 'en';
/** Le code de langue des formats de dates et de nombres. */
export const locale = (): string => (courante === 'en' ? 'en-US' : 'fr-FR');

function remplir(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Le texte dans la langue courante (`t` est un nom trop courant en variable locale : il masquerait la fonction). En français, la chaîne source, telle quelle (avec ses trous remplis). */
export function tr(fr: string, vars?: Vars): string {
  if (courante === 'fr') return vars ? remplir(fr, vars) : fr;
  const en = dicoEn[fr];
  if (en === undefined) {
    absents.add(fr);
    return remplir(fr, vars);
  }
  return remplir(en, vars);
}

/**
 * Un nombre et son nom accordé : `tn(n, '{n} carte', '{n} cartes')`. Le français met le singulier à 0 et à 1 (`|n| < 2`),
 * l'anglais seulement à 1. `{n}` est rempli d'office. Les deux formes sont des clés du dictionnaire.
 */
export function tn(n: number, un: string, plusieurs: string, vars?: Vars): string {
  const singulier = courante === 'en' ? n === 1 : Math.abs(n) < 2;
  return tr(singulier ? un : plusieurs, { n, ...vars });
}

/** « a, b et c » / « a, b, and c ». */
export function enumerer(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? '';
  const fin = tr('et');
  return courante === 'en'
    ? items.length === 2 ? `${items[0]} ${fin} ${items[1]}` : `${items.slice(0, -1).join(', ')}, ${fin} ${items[items.length - 1]}`
    : `${items.slice(0, -1).join(', ')} ${fin} ${items[items.length - 1]}`;
}

/** Les clés demandées à `tr` que le dictionnaire de la langue courante n'a pas (QA et tests). */
export const manquants = (): string[] => [...absents];

/** Test seulement : impose une langue et son dictionnaire sans passer par l'adresse. */
export async function langueDeTest(l: Langue): Promise<void> {
  await chargerLangue(l);
}

/**
 * Change la langue du jeu : la mémorise, retire `?lang=` de l'adresse (il l'emporterait au rechargement) et rend l'adresse
 * à ouvrir. L'appelant ferme le rideau noir puis recharge (`location.replace(adresse)`).
 */
export function memoriserLangue(l: Langue): string {
  try {
    globalThis.localStorage?.setItem(CLE_LANGUE, l);
  } catch {
    /* stockage indisponible : le choix vaudra pour cette page seulement, par l'adresse */
  }
  const loc = (globalThis as { location?: { href: string } }).location;
  if (!loc) return '';
  const u = new URL(loc.href);
  u.searchParams.delete('lang');
  // en QA la mémoire est ignorée (`langueInitiale`) ; sans stockage, elle ne tient pas : l'adresse porte alors le choix
  if (u.searchParams.has('qa') || langueMemorisee() !== l) u.searchParams.set('lang', l);
  return u.toString();
}
