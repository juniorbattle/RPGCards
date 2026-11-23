/**
 * Contrôle d’un duel sauvegardé avant sa reprise (M05) : versions du catalogue et des règles, puis
 * rejeu des commandes sur le moteur pur et comparaison du hash (état + journal complet). Pur.
 */
import { CATALOG_VERSION, replay } from '../game/replay/replay';
import { RULES_LABEL } from '../game/model/types';
import type { ActiveDuel } from './save';
import { tr } from '../i18n';

/** Étiquette des règles (seule source : `RULES_LABEL`, `model/types.ts`). */
export const RULES = RULES_LABEL;

export function verifyActiveCore(a: ActiveDuel): { ok: true } | { ok: false; reason: string } {
  if (a.catalog !== CATALOG_VERSION) return { ok: false, reason: tr('Catalogue différent ({catalog}).', { catalog: a.catalog }) };
  if (a.rules !== RULES) return { ok: false, reason: tr('Règles différentes ({rules}).', { rules: a.rules }) };
  if (!a.commands.length) return { ok: true };
  try {
    const r = replay({ format: 'lqv-replay/1', rules: RULES, catalog: a.catalog, config: a.config, commands: a.commands });
    return r.hash === a.hash ? { ok: true } : { ok: false, reason: tr('Le rejeu du duel ne retrouve pas l’état sauvegardé (données modifiées ?).') };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? tr('Le rejeu du duel a échoué ({erreur}).', { erreur: err.message }) : tr('Le rejeu du duel a échoué (erreur).') };
  }
}
