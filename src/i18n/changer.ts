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
 * (l'aventure a le sien). Rien ne se passe si c'est déjà la langue courante.
 */
export async function appliquerLangue(l: Langue, opts: { avant?: () => void; fermer?: () => Promise<void> | void; sansFondu?: boolean } = {}): Promise<void> {
  if (enCours || l === langue()) return;
  enCours = true;
  try { opts.avant?.(); } catch { /* la sauvegarde a ses propres garde-fous */ }
  const url = memoriserLangue(l);
  const sans = opts.sansFondu ?? document.documentElement.classList.contains('reduced');
  await (opts.fermer ? opts.fermer() : fermerRideau(sans));
  if (url) location.replace(url); else location.reload();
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
export async function confirmerAvecDuel(duelSauvegarde: boolean): Promise<boolean> {
  if (!duelSauvegarde) return true;
  const r = await confirmDialog({
    title: tr('Changer de langue ?'),
    text: tr('Un duel est en cours. Changer de langue le recommence depuis le début (même adversaire, même configuration) ; rien d’autre n’est perdu.'),
    confirm: tr('Changer de langue'),
    cancel: tr('Annuler'),
  });
  return r === 'confirm';
}
