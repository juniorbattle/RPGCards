/**
 * Langue du jeu (passe 241, ADR 051) : le mécanisme, puis la complétude du dictionnaire anglais : chaque clé de `src/` y est,
 * aucune clé orpheline, mêmes trous des deux côtés, aucun mot français resté dans l'anglais, vocabulaire des règles constant.
 */
import { describe, expect, it, vi } from 'vitest';
import { DICO_EN } from '../src/i18n/en/index';
import { LANGUES, chargerLangue, enAnglais, langue, langueDeLAdresse, langueInitiale, manquants, tn, tr } from '../src/i18n/index';
import { extraireCles, trous } from '../tools/i18n-cles.mjs';

const { cles, dynamiques } = extraireCles(process.cwd());

describe('mécanisme de langue', () => {
  it('le français rend la chaîne source et remplit les trous', async () => {
    await chargerLangue('fr');
    expect(langue()).toBe('fr');
    expect(tr('Nouvelle aventure')).toBe('Nouvelle aventure');
    expect(tr('{n} cartes grises', { n: 16 })).toBe('16 cartes grises');
    expect(tr('Bonjour {nom}', {})).toBe('Bonjour {nom}'); // un trou sans valeur reste visible
  });

  it('pluriels : français à 0 et 1 au singulier, anglais à 1 seulement', async () => {
    await chargerLangue('fr');
    expect([0, 1, 2].map((n) => tn(n, '{n} carte', '{n} cartes'))).toEqual(['0 carte', '1 carte', '2 cartes']);
    await chargerLangue('en');
    expect([0, 1, 2].map((n) => tn(n, '{n} carte', '{n} cartes'))).toEqual(['0 cartes', '1 carte', '2 cartes']); // clés absentes : le français
    expect(enAnglais()).toBe(true);
    await chargerLangue('fr');
  });

  it('une clé absente de l’anglais rend le français et se note', async () => {
    await chargerLangue('en');
    expect(tr('Phrase que personne n’a traduite')).toBe('Phrase que personne n’a traduite');
    expect(manquants()).toContain('Phrase que personne n’a traduite');
    await chargerLangue('fr');
    expect(manquants()).toEqual([]);
  });

  it('?lang= impose la langue ; la mémoire du navigateur compte hors QA seulement', () => {
    expect(LANGUES).toEqual(['fr', 'en']);
    expect(langueDeLAdresse('?lang=en')).toBe('en');
    expect(langueDeLAdresse('?lang=de')).toBeNull();
    expect(langueDeLAdresse('')).toBeNull();
    expect(langueInitiale('?lang=en')).toBe('en');
    expect(langueInitiale('?qa=1')).toBe('fr');
    expect(langueInitiale('?qa=1&lang=en')).toBe('en');
    expect(langueInitiale('')).toBe('fr'); // aucune mémoire ici (pas de navigateur) : le français
    expect(langueInitiale(null)).toBe('fr');
  });
});

describe('dictionnaire anglais', () => {
  const clesSource = [...cles.keys()];

  it('toutes les clés sont des littéraux (lisibles par l’outil)', () => {
    expect(dynamiques).toEqual([]);
  });

  it('chaque clé du code existe en anglais', () => {
    const absentes = clesSource.filter((k) => DICO_EN[k] === undefined);
    expect(absentes.slice(0, 30), `${absentes.length} clé(s) sans traduction`).toEqual([]);
  });

  it('aucune clé orpheline dans le dictionnaire anglais', () => {
    const connues = new Set(clesSource);
    const orphelines = Object.keys(DICO_EN).filter((k) => !connues.has(k));
    expect(orphelines.slice(0, 30), `${orphelines.length} clé(s) orpheline(s)`).toEqual([]);
  });

  it('aucune traduction vide', () => {
    const vides = Object.entries(DICO_EN).filter(([, v]) => typeof v !== 'string' || !v.trim() || /undefined|\[object/.test(v));
    expect(vides.map(([k]) => k).slice(0, 20)).toEqual([]);
  });

  it('mêmes trous des deux côtés', () => {
    const faux = Object.entries(DICO_EN).filter(([k, v]) => trous(k).join() !== trous(v).join());
    expect(faux.slice(0, 20).map(([k, v]) => `${k}  →  ${v}`)).toEqual([]);
  });

  // aucun mot français ne reste dans l'anglais (hors noms propres)
  // (\b ne reconnaît pas les lettres accentuées : les bornes sont des lookarounds sur \p{L})
  const NOMS = /(?<!\p{L})(Kaï|Maëlle|Sélène|Aubépine|Mère|Cendre|Voile|Ronce|Astre|Orin|Halvard|Ysolde|Théo|Gaël|Joël|Adèle|Céleste|Émile|Félix|Léon|Inès|Salomé|Zoé|Les Quatre Voies)(?!\p{L})/gu;
  const MOTS_FR = new Set(['le', 'la', 'les', 'des', 'du', 'est', 'pour', 'vous', 'votre', 'vos', 'avec', 'dans', 'sur', 'une', 'qui', 'que', 'pas', 'cette', 'ces', 'son', 'sa', 'ses', 'au', 'aux', 'nous', 'elle', 'ton', 'ta', 'tes', 'toi', 'tu']);
  it('aucun mot ni accent français dans l’anglais', () => {
    const suspects: string[] = [];
    for (const [k, v] of Object.entries(DICO_EN)) {
      const s = v.replace(NOMS, ' ').replace(/\{\w+\}/g, ' ');
      const mots = s.toLowerCase().split(/[^a-zàâäçéèêëîïôöùûüÿœæ’']+/).filter(Boolean);
      if (/[àâäçéèêëîïôöùûüÿœæ]/i.test(s) || mots.some((m) => MOTS_FR.has(m))) suspects.push(`${k}  →  ${v}`);
    }
    expect(suspects.slice(0, 20), `${suspects.length} traduction(s) avec du français`).toEqual([]);
  });

  // le vocabulaire des règles est constant (docs/i18n/GLOSSAIRE.md)
  const TERMES: Array<[RegExp, RegExp, string]> = [
    [/\bAssauts?\b/, /assault/i, 'Assaut → Assault'],
    [/\bPrimaires?\b/, /primar/i, 'Primaire → Primary'],
    [/\bSecondaires?\b/, /secondar/i, 'Secondaire → Secondary'],
    [/\bRangs?\b/, /\brank/i, 'Rang → Rank'],
    [/\bPuissance\b/, /\bpower\b/i, 'Puissance → Power'],
    [/\bInterfér/, /interfer/i, 'Interférer → Interfere'],
    [/\bAmplifi/, /amplif/i, 'Amplifier → Amplify'],
    [/\bRepouss/, /\brepe[lt]|\brepuls/i, 'Repousser → Repel'],
    [/\bPV\b/, /\bHP\b/, 'PV → HP'],
    [/\bInsight\b/, /\bInsight\b/, 'Insight → Insight'],
    [/\bTechniques?\b/, /\bTechniques?\b/, 'Technique → Technique'],
    [/\bSignatures?\b/, /\bSignatures?\b/, 'Signature → Signature'],
    [/\bClash(es)?\b/, /\bClash/, 'Clash → Clash'],
  ];
  // les noms de lieux et de personnages se disent partout de la même façon (scènes, journal, HUD, repère d'objectif, quêtes)
  const L = (s: string) => new RegExp(`(?<!\\p{L})${s}(?!\\p{L})`, 'iu');
  const NOMS_COHERENTS: Array<[RegExp, RegExp, string]> = [
    [L('Quai'), /\bquay\b/i, 'Quai → Quay'],
    [L('Parvis'), /forecourt/i, 'Parvis → Forecourt'],
    [L('Ruelles?'), /\balleys?\b/i, 'Ruelles → Alleys'],
    [L('Grande Cour'), /great court/i, 'Grande Cour → Great Court'],
    [L('Salle des Bannières'), /hall of banners/i, 'Salle des Bannières → Hall of Banners'],
    [L('Ville haute'), /upper town/i, 'Ville haute → Upper Town'],
    [L('Observatoire'), /observatory/i, 'Observatoire → Observatory'],
    [L('Place du Fanal'), /fanal square/i, 'Place du Fanal → Fanal Square'],
    [L('Belvédère'), /belvedere/i, 'Belvédère → Belvedere'],
    [L('Championnat'), /championship/i, 'Championnat → Championship'],
    [L('Kaï'), /kaï/i, 'Kaï → Kaï'],
    [L('Maëlle'), /maëlle/i, 'Maëlle → Maëlle'],
    [L('Sélène'), /sélène/i, 'Sélène → Sélène'],
    [L('Halvard'), /halvard/i, 'Halvard → Halvard'],
    [L('Orin'), /\borin\b/i, 'Orin → Orin'],
    [L('Aubépine'), /aubépine/i, 'Aubépine → Aubépine'],
  ];
  it('les noms de lieux et de personnages sont les mêmes dans toutes les scènes', () => {
    const ecarts: string[] = [];
    for (const [k, v] of Object.entries(DICO_EN)) for (const [fr, en, nom] of NOMS_COHERENTS) if (fr.test(k) && !en.test(v)) ecarts.push(`[${nom}] ${k.slice(0, 120)}  →  ${v.slice(0, 120)}`);
    expect(ecarts.slice(0, 25), `${ecarts.length} écart(s) de noms`).toEqual([]);
  });

  it('le vocabulaire des règles est le même partout', () => {
    const ecarts: string[] = [];
    for (const [k, v] of Object.entries(DICO_EN)) for (const [fr, en, nom] of TERMES) if (fr.test(k) && !en.test(v)) ecarts.push(`[${nom}] ${k}  →  ${v}`);
    expect(ecarts.slice(0, 25), `${ecarts.length} écart(s) de vocabulaire`).toEqual([]);
  });

  it('pas de traduction identique au français sauf mot propre ou signe', () => {
    // les mots identiques dans les deux langues (termes des règles, noms propres) ne comptent pas
    const MOTS_COMMUNS = new Set(['insight', 'signature', 'technique', 'techniques', 'duel', 'clash']);
    const identiques = Object.entries(DICO_EN).filter(([k, v]) => {
      if (k !== v) return false;
      const mots = k.replace(NOMS, ' ').replace(/\{\w+\}/g, ' ').toLowerCase().split(/[^\p{L}]+/u).filter((m) => m.length >= 3 && !MOTS_COMMUNS.has(m));
      return mots.length > 0 && k.split(/\s+/).length > 2;
    });
    expect(identiques.slice(0, 20).map(([k]) => k)).toEqual([]);
  });
});

describe('la langue n’entre pas dans la logique du jeu', () => {
  // Un duel d'IA contre IA entier, même graine, joué en français puis en anglais : mêmes décisions, mêmes dégâts, même issue.
  // La langue du jeu est fixée une fois par chargement de page, avant l'évaluation des modules du moteur : chaque partie
  // repart donc de modules neufs (comme un rechargement), sans quoi les listes de noms calculées à l'import resteraient françaises.
  const jouer = async (lg: 'fr' | 'en', seed: number) => {
    vi.resetModules();
    const i18n = await import('../src/i18n/index');
    await i18n.chargerLangue(lg);
    const { autoplay } = await import('../src/game/match');
    const { config } = await import('./helpers');
    const m = autoplay(config({ seed, sig1: 'Cendre', sig2: 'Astre', v1: 'none', v2: 'all' }), 120);
    return {
      commandes: JSON.stringify(m.commands),
      genres: m.events.map((e) => `${e.kind}/${e.vis}`).join(','),
      vainqueur: m.state.winner,
      tour: m.state.turn,
      pv: [m.state.players.p1.hp, m.state.players.p2.hp],
      textes: m.events.map((e) => JSON.stringify(e)).join('|'),
      manquants: i18n.manquants(),
    };
  };

  it('mêmes commandes, mêmes événements, même issue en français et en anglais (5 graines)', async () => {
    for (const seed of [1, 7, 42, 99, 2026]) {
      const fr = await jouer('fr', seed);
      const en = await jouer('en', seed);
      expect(en.commandes, `commandes, graine ${seed}`).toBe(fr.commandes);
      expect(en.genres, `événements, graine ${seed}`).toBe(fr.genres);
      expect(en.vainqueur, `vainqueur, graine ${seed}`).toBe(fr.vainqueur);
      expect(en.tour, `tour, graine ${seed}`).toBe(fr.tour);
      expect(en.pv, `PV, graine ${seed}`).toEqual(fr.pv);
      expect(en.textes, `le texte du journal change bien de langue, graine ${seed}`).not.toBe(fr.textes);
    }
  });

  it('le journal anglais ne contient plus de phrase française du moteur', async () => {
    const en = await jouer('en', 42);
    expect(en.manquants).toEqual([]);
    expect(en.textes).not.toMatch(/dégâts|Rang \d|Assaut|Garde|Puissance/);
  });
});
