/**
 * M10-B — quêtes DÉRIVÉES des faits (PROGRESSION_ET_RECOMPENSES §6) : aucune quête n'est un état stocké ; l'objectif
 * courant et le journal se recalculent depuis l'état de l'aventure. Pas de quête « échouée » (ADR 029). Pur.
 */
import { CATALOG, cardTitle, FAMILIES } from '../game/catalog/cards';
import { CONTRAINTE_JOUTE, manche, ouvertChampionnat, varianteDe } from './competitions';
import { chapitre, statutDefi, type AventureEtat } from './aventure';
import { cheffe, chefVaincu, deF, emissaire, figureDe, KAI_PROLOGUE, MAISONS, ROLES } from './modele';
import { aGain } from './registre';
import { EVENEMENTS_RIVAL } from './rival';
import { collecteDe } from './aventure';
import { POINTS_COLLECTE } from './collecteDonnees';
import { bilanCollecte, pointActif, variantesATrouver } from './collecte';
import { tn, tr } from '../i18n';

export interface Quete {
  id: string;
  titre: string;
  type: 'principale' | 'famille' | 'facultative' | 'rival';
  etapes: Array<{ texte: string; faite: boolean }>;
}

/**
 * Objectif affiché (première étape non faite de la quête principale ouverte). `guide` (fiche M14, G5) : en Récit guidé,
 * le joueur ne marche pas : l'objectif dit ce qui vient, jamais où aller.
 */
export function objectif(e: AventureEtat, guide = false): string {
  if (!e.scenes.includes('P2')) return guide ? tr('Le Quai bruisse du tournoi : {nom} vous attend près des braseros.', { nom: KAI_PROLOGUE.nom }) : tr('Le Quai bruisse du tournoi. Approchez-vous des braseros, à l’est : {nom} y attend.', { nom: KAI_PROLOGUE.nom });
  if (e.prologue === null) return guide ? tr('{nom} vous lance un défi : relevez-le.', { nom: KAI_PROLOGUE.nom }) : tr('{nom} vous lance un défi. Retournez le voir pour le relever.', { nom: KAI_PROLOGUE.nom });
  if (e.affiliation === null) {
    const p = e.premier ? emissaire(e.premier) : null;
    if (p && !e.scenes.includes('P6')) return tr('{nom}, {deF}, veut vous parler.', { nom: p.nom, deF: deF(p.famille) });
    return guide ? tr('Les quatre familles vous invitent : écoutez leurs émissaires et choisissez votre voie.') : tr('Les quatre familles vous invitent. Rendez visite à leurs émissaires et choisissez votre voie.');
  }
  const f = e.affiliation;
  const ch = chapitre(e);
  if (ch === 'maison') {
    for (const r of ROLES) {
      const fig = figureDe(f, r);
      if (!e.vaincues.includes(fig.id)) return tr('Défiez {nom}, {titre} ({nom2}).', { nom: fig.nom, titre: fig.titre, nom2: MAISONS[f].nom });
    }
  }
  if (ch === 'voies') {
    const ouvertes = FAMILIES.filter((x) => e.familles[x] === 'defiee');
    for (const x of ouvertes) for (const r of ROLES) {
      const fig = figureDe(x, r);
      if (!e.vaincues.includes(fig.id) && statutDefi(e, fig).ouvert) return tr('Défiez {nom}, {titre}.', { nom: fig.nom, titre: fig.titre });
    }
    const conquises = FAMILIES.filter((x) => x !== f && e.familles[x] === 'chef').length;
    const salle = guide ? tr('à la Salle des Bannières') : conquises ? tr('à la Salle des Bannières (salle de jeu de cartes, sur le Quai)') : tr('à la Salle des Bannières (salle de jeu de cartes)');
    return conquises
      ? tn(conquises, '{n} voie sur 3 conquise : engagez le défi d’une autre famille {salle}.', '{n} voies sur 3 conquises : engagez le défi d’une autre famille {salle}.', { salle })
      : cheffe(e.affiliation!) ? tr('Votre cheffe est vaincue : engagez le défi d’une autre famille {salle}.', { salle }) : tr('Votre chef est vaincu : engagez le défi d’une autre famille {salle}.', { salle });
  }
  if (ch === 'championnat') {
    const m = manche(e.competitions);
    const poule = Object.keys(e.competitions.championnat.poule).length;
    if (m === 'poule') return guide ? tr('Championnat — les Quatre Bannières : battez trois chefs ; la Signature change à chaque duel ({poule}/3).', { poule }) : tr('Championnat (le héraut, dans la Grande Cour, ou la porte de l’arène) — les Quatre Bannières : battez trois chefs ; la Signature change à chaque duel ({poule}/3).', { poule });
    if (m === 'miroir') return tr('Championnat — le Miroir : un deck construit sur vos familles les plus jouées vous attend.');
    return tr('Championnat — la Finale : deux manches gagnantes contre la Tenante du titre, en changeant de Signature entre deux manches ; elle a annoncé son plan.');
  }
  if (ch === 'champion') return tr('Personne en ville ne joue mieux que vous. Revanches, Épreuves et Joutes restent ouvertes.');
  return '';
}

/** Journal des quêtes (menu). */
export function quetes(e: AventureEtat): Quete[] {
  const out: Quete[] = [{
    id: 'prologue', titre: tr('Prologue — Les cartes grises du Quai'), type: 'principale', etapes: [
      { texte: tr('Parler à {nom}', { nom: KAI_PROLOGUE.nom }), faite: e.scenes.includes('P2') },
      { texte: tr('Le duel public'), faite: e.prologue !== null },
      { texte: tr('Écouter les émissaires'), faite: e.scenes.includes('P5') },
      { texte: tr('Choisir sa voie (confirmer une affiliation)'), faite: e.affiliation !== null },
    ],
  }];
  const f = e.affiliation;
  if (f) out.push({ id: `maison:${f}`, titre: tr('La maison — {nom}', { nom: MAISONS[f].nom }), type: 'principale', etapes: ROLES.map((r) => { const fig = figureDe(f, r); return { texte: tr('Battre {nom}, {titre}', { nom: fig.nom, titre: fig.titre }), faite: e.vaincues.includes(fig.id) }; }) });
  // Les trois voies (PROGRESSION §6.2) : ouvertes quand le chef de la famille d'accueil est vaincu, dans l'ordre choisi.
  if (f && aGain(e.registre, `signature:${f}`)) {
    out.push({ id: 'voies', titre: tr('Les trois voies'), type: 'principale', etapes: FAMILIES.filter((x) => x !== f).map((x) => ({
      texte: e.familles[x] === 'chef' ? tr('La voie {deF} : {chef}', { deF: deF(x), chef: chefVaincu(x) }) : e.familles[x] === 'defiee' ? tr('La voie {deF} : défi engagé', { deF: deF(x) }) : tr('La voie {deF} : défi à engager à la Salle des Bannières', { deF: deF(x) }),
      faite: e.familles[x] === 'chef',
    })) });
  }
  for (const x of FAMILIES) {
    if (x === f || (e.familles[x] !== 'defiee' && e.familles[x] !== 'chef')) continue;
    // l'engagement se lit dans l'état de la famille (les Basics peuvent venir d'une affiliation quittée)
    out.push({ id: `voie:${x}`, titre: tr('La voie {deF}', { deF: deF(x) }), type: 'famille', etapes: [{ texte: tr('Défi officiel engagé'), faite: true }, ...ROLES.map((r) => { const fig = figureDe(x, r); return { texte: tr('Battre {nom}', { nom: fig.nom }), faite: e.vaincues.includes(fig.id) }; })] });
  }
  if (ouvertChampionnat(e.familles)) {
    const c = e.competitions.championnat;
    out.push({ id: 'championnat', titre: tr('Le Championnat des Champions'), type: 'principale', etapes: [
      { texte: tr('Les Quatre Bannières ({poule}/3 chefs, la Signature change à chaque duel)', { poule: Object.keys(c.poule).length }), faite: Object.keys(c.poule).length >= 3 },
      { texte: tr('Le Miroir (vos familles les plus jouées)'), faite: c.miroir },
      { texte: tr('La Finale ({gagnees}/2 manches)', { gagnees: c.finale.filter((m) => m.gagnee).length }), faite: c.titre },
    ] });
  }
  // M11-A : Kaï en événements fixes (contrat 2) : une étape par moment écrit, faite à l'issue du duel (gagné ou perdu)
  if (f) {
    out.push({ id: 'rival', titre: tr('Kaï, la Braise du quai'), type: 'rival', etapes: EVENEMENTS_RIVAL.filter((k) => k.duel).map((k) => ({ texte: k.chapitre === 'V' ? tr('Le Championnat : {titre}', { titre: k.titre }) : tr('Chapitre {chapitre} : {titre}', { chapitre: k.chapitre, titre: k.titre }), faite: !!e.rival?.faits[k.id] })) });
  }
  // M10-E : l'ombre de Kaï (PROGRESSION §6.2) : gardée pour une aventure d'avant M11 qui en a relevé (sinon remplacée)
  if (f && e.ombres?.length) {
    const faits = e.ombres ?? [];
    out.push({ id: 'ombre', titre: tr('L’ombre de Kaï'), type: 'rival', etapes: (['I', 'II', 'III', 'IV', 'V'] as const).map((ch) => ({ texte: tr('Chapitre {ch} : relever le défi de Kaï (facultatif)', { ch }), faite: faits.includes(ch) })) });
  }
  // M16 : la chasse aux cartes de la ville (Promenade libre) : les points allumés, ceux trouvés, les pistes entendues
  if (f) {
    const c = collecteDe(e);
    // sans variante à gagner, les lueurs sont éteintes : le Journal ne tient que les cartes gagnées
    const reste = variantesATrouver(e).length > 0;
    const vus = POINTS_COLLECTE.filter((p) => c.trouves.includes(p.id) || (reste && pointActif(e, p)));
    if (vus.length) {
      out.push({ id: 'collecte', titre: tr('Les cartes de la ville ({trouves}/{total})', { trouves: bilanCollecte(e).trouves, total: POINTS_COLLECTE.length }), type: 'facultative', etapes: vus.map((p) => ({
        texte: c.trouves.includes(p.id) ? tr('Trouvée {lieu} ({quartier})', { lieu: p.lieu, quartier: nomIlotCourt[p.ilot] ?? p.ilot })
          : c.pistes.includes(p.id) ? tr('Une piste : {piste}', { piste: p.piste.replace(/^(« |“)|(»|”)$/g, '').trim() })
          : tr('Une carte gardée ({quartier}) : une lueur, et quelqu’un devant', { quartier: nomIlotCourt[p.ilot] ?? p.ilot }),
        faite: c.trouves.includes(p.id),
      })).concat(e.competitions.championnat.titre && vus.length < POINTS_COLLECTE.length ? [{ texte: tr('Les autres cartes sont venues avec le titre du Championnat'), faite: true }] : []) });
    }
  }
  for (const x of FAMILIES) {
    if (!aGain(e.registre, `basics:${x}`)) continue;
    out.push({ id: `competitions:${x}`, titre: tr('Compétitions {deF} (facultatives)', { deF: deF(x) }), type: 'facultative', etapes: [
      { texte: tr('Épreuve du quartier (trois duels) : une variante de {carte} au choix', { carte: CATALOG[varianteDe(x, 1)]!.name }), faite: !!e.competitions.epreuves[x]?.gagnee },
      { texte: tr('Joute de la maison ({texte}) : une variante de {carte} au choix', { texte: CONTRAINTE_JOUTE[x].texte, carte: CATALOG[varianteDe(x, 2)]!.name }), faite: !!e.competitions.joutes[x]?.gagnee },
    ] });
  }
  return out;
}

const nomV = (d: string) => (CATALOG[d] ? cardTitle(CATALOG[d]!) : d);

/** Noms courts des quartiers (Journal de la chasse). */
const nomIlotCourt: Record<string, string> = { quai: tr('le Quai'), parvis: tr('le Parvis'), ruelles: tr('les Ruelles'), cour: tr('la Grande Cour'), port: tr('la Place du Fanal'), haute: tr('la Ville haute') };
