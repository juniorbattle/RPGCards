/**
 * Changer de langue depuis un menu (passe 241, ADR 051). La langue ne change pas en cours de page : le choix est mémorisé,
 * un rideau noir se ferme (jamais de coupe sèche, instructions du responsable §6 bis), puis la page se recharge à la même
 * adresse, sans `?lang=` (il l'emporterait). La langue n'est jamais écrite dans une sauvegarde.
 */
import { type Langue, langue, memoriserLangue, tr } from './index';
import { confirmDialog } from '../shell/ui';

/** Les noms de langue s'écrivent dans leur propre langue, jamais traduits : on les retrouve d'où qu'on vienne. */
export const NOM_LANGUE: Record<Langue, string> = { fr: 'Français', en: 'English' };
/** Le titre du réglage, dans les deux langues à la fois : on le retrouve même égaré dans la mauvaise. */
export const TITRE_REGLAGE = 'Langue · Language';

/**
 * Le réglage s'affiche dans les menus. En QA (`?qa=1`) il reste coupé sans `?lang=` explicite, pour garder les écrans et les
 * parcours d'avant au pixel près.
 */
export function selecteurVisible(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  const p = new URLSearchParams(search);
  return !p.has('qa') || p.has('lang');
}

/** Un rideau noir qui se ferme en fondu ; tout de suite avec « Mouvement réduit » (réglage du jeu, jamais celui du système). */
function fermerRideau(sansFondu: boolean): Promise<void> {
  const v = document.createElement('div');
  v.setAttribute('data-key', 'rideau-langue');
  v.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#06070c;opacity:0;pointer-events:all;transition:opacity 420ms ease-in-out';
  document.body.append(v);
  if (sansFondu) { v.style.transition = 'none'; v.style.opacity = '1'; return Promise.resolve(); }
  void v.offsetWidth;
  v.style.opacity = '1';
  return new Promise((res) => setTimeout(res, 460));
}

let enCours = false;

/**
 * Passe à la langue `l` : `avant` sert à enregistrer l'état (l'aventure se sauvegarde) ; `fermer` remplace le rideau générique
 * (l'aventure a le sien). `avant` rend `false` si l'enregistrement a échoué. Rend `false` si la langue n'a pas changé.
 */
export async function appliquerLangue(l: Langue, opts: { avant?: () => boolean | void; fermer?: () => Promise<void> | void; sansFondu?: boolean } = {}): Promise<boolean> {
  if (enCours || l === langue()) return false;
  enCours = true;
  let enregistre = true;
  try { enregistre = opts.avant?.() !== false; } catch { enregistre = false; }
  // le rechargement perdrait ce qui n'est pas enregistré : on ne recharge que si le joueur l'accepte
  if (!enregistre) {
    const r = await confirmDialog({ title: tr('Partie non enregistrée'), text: tr('Votre partie n’a pas pu être enregistrée dans ce navigateur. Changer de langue recharge le jeu : ce qui n’est pas enregistré serait perdu.'), confirm: tr('Changer quand même'), cancel: tr('Garder ma partie'), danger: true });
    if (r !== 'confirm') { enCours = false; return false; }
  }
  const url = memoriserLangue(l);
  const sans = opts.sansFondu ?? document.documentElement.classList.contains('reduced');
  await (opts.fermer ? opts.fermer() : fermerRideau(sans));
  if (url) location.replace(url); else location.reload();
  return true;
}

/** Une adresse de ce même jeu (autre mode) qui garde `?lang=` quand la page l'a : en QA, la mémoire du navigateur est ignorée. */
export function adresseDuJeu(requete: string): string {
  const l = new URLSearchParams(location.search).get('lang');
  return `${location.pathname}?${requete}${l === 'fr' || l === 'en' ? `&lang=${l}` : ''}`;
}

/**
 * Un duel sauvegardé se reprend dans la langue où il a été commencé (son empreinte en dépend) : changer de langue le
 * recommence donc depuis le début (même adversaire, même configuration). On le dit et on demande, au lieu de griser le
 * réglage sans un mot. Rend `true` s'il faut changer.
 */
export async function confirmerAvecDuel(duelIci: boolean, duelAilleurs = false): Promise<boolean> {
  if (!duelIci && !duelAilleurs) return true;
  const r = await confirmDialog({
    title: tr('Changer de langue ?'),
    text: duelAilleurs ? tr('Un duel est sauvegardé (aventure ou jeu standard). Changer de langue recommence vos duels en cours depuis le début (même adversaire, même configuration) ; rien d’autre n’est perdu.') : tr('Un duel est en cours. Changer de langue le recommence depuis le début (même adversaire, même configuration) ; rien d’autre n’est perdu.'),
    confirm: tr('Changer de langue'),
    cancel: tr('Annuler'),
  });
  return r === 'confirm';
}

/** Les deux sauvegardes qui peuvent contenir un duel en cours : leur clé et leur champ. */
const DUELS = { aventure: ['lqv.aventure', 'duel'], standard: ['lqv.save', 'activeDuel'] } as const;
export type ModeDeJeu = keyof typeof DUELS;
type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
const stockage = (): Stockage | null => { try { return window.localStorage; } catch { return null; } };

function duelDe(mode: ModeDeJeu, st: Stockage | null): { save: Record<string, unknown>; duel: Record<string, unknown> } | null {
  try {
    const save = JSON.parse(st?.getItem(DUELS[mode][0]) ?? 'null') as Record<string, unknown> | null;
    const duel = save?.[DUELS[mode][1]] as Record<string, unknown> | null | undefined;
    return save && duel && Array.isArray(duel.commands) && duel.commands.length ? { save, duel } : null;
  } catch {
    return null;
  }
}

/** L'autre mode de jeu a un duel sauvegardé déjà entamé : lui aussi dépend de la langue. */
export const duelEntame = (mode: ModeDeJeu, st: Stockage | null = stockage()): boolean => duelDe(mode, st) !== null;

/** Remet à son début le duel sauvegardé de l'autre mode (même adversaire, même configuration) ; le reste ne change pas. */
export function recommencerDuel(mode: ModeDeJeu, st: Stockage | null = stockage()): void {
  const d = duelDe(mode, st);
  if (!d) return;
  try {
    st!.setItem(DUELS[mode][0], JSON.stringify({ ...d.save, [DUELS[mode][1]]: { ...d.duel, commands: [], hash: '', turn: 0 } }));
  } catch {
    /* stockage plein : à la reprise, le jeu propose de recommencer ce duel */
  }
}
