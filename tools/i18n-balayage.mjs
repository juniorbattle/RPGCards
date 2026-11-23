// Balayage des écrans dans les deux langues (passe 241, ADR 051, demande du responsable : « s'assurer que les dialogues soient bien
// implémentés et cohérents »). Parcourt le Duel standard et l'aventure (titre, nouvelle aventure, prologue, ville, dialogues, menus,
// journal, deck, Préparation, résultat), lit tout ce que le joueur lit (`tools/i18n-scan.mjs`) et signale :
//   - en anglais : tout texte qui a l'air français (accent, mot courant) et tout texte identique au français (non traduit ?) ;
//   - dans les deux langues : les débordements (texte coupé, panneau hors fenêtre) ;
//   - la console du navigateur (erreurs) et les clés demandées au dictionnaire anglais mais absentes (`manquants`).
// Usage : npm run build && node tools/i18n-balayage.mjs [--langues fr,en] [--vp 1280x720] [--dossier screenshots/qa/retours-2026-11-22]
//          [--identique <dist d'avant>]
//   --identique : le français d'un build d'avant (dist) et du build courant, mêmes parcours, écrans comparés au caractère près
//                 (le DOM de chaque écran, sans les canevas) ; en QA le réglage de langue est coupé, donc les deux sont égaux.
// Environnement : CHROMIUM_PATH, LQV_GPU=1, LQV_PREVIEW_PORT.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, startPreview, watchConsole } from './browser.mjs';
import { playTurn, newStats } from './duel-driver.mjs';
import { identiques, lireEcran, ressembleFrancais } from './i18n-scan.mjs';

const args = process.argv.slice(2);
const val = (nom, def) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : def; };
const LANGUES = val('--langues', 'fr,en').split(',');
const VP = val('--vp', process.env.LQV_VP ?? '1280x720').split('x').map(Number);
const DOSSIER = val('--dossier', 'screenshots/qa/retours-2026-11-22');
const AVANT = val('--identique', null);
const SORTIE = `artifacts/qa/retours-2026-11-22`;
mkdirSync(SORTIE, { recursive: true });

const port = Number(process.env.LQV_PREVIEW_PORT) || 4419;
const server = await startPreview(port, process.env.LQV_DIST || 'dist');
const serveurAvant = AVANT ? await startPreview(port + 1, AVANT) : null;
const browser = await launch();

/** Un parcours dans une langue sur un serveur : renvoie les écrans (textes, débordements, DOM). */
async function parcourir(base, lang, { captures, stable }) {
  const ecrans = [];
  const issues = [];
  const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  watchConsole(p, issues);
  let n = 0;
  // `lang` nul : aucune langue demandée, comme un joueur en QA par défaut (le réglage de langue reste alors coupé)
  const q = `qa=1&aiDelay=0&profileSeed=31${lang ? `&lang=${lang}` : ''}${stable ? '&reducedMotion=1' : ''}`;
  const calme = async () => {
    await p.waitForFunction(() => !document.querySelector('.ville-fade.in, .sortie, .shell-fantome'), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(stable ? 500 : 1400);
  };
  const ecran = async (nom) => {
    await calme();
    const lu = await p.evaluate(lireEcran);
    const dom = await p.evaluate(() => {
      const c = document.body.cloneNode(true);
      for (const x of c.querySelectorAll('canvas, script, style')) x.remove();
      return c.innerHTML.replace(/\s+/g, ' ');
    });
    const manquants = await p.evaluate(async () => { try { const m = await import('/src/i18n/index.ts').catch(() => null); return m ? m.manquants() : []; } catch { return []; } }).catch(() => []);
    ecrans.push({ nom, ...lu, dom, manquants });
    if (captures) { try { await p.screenshot({ path: `${captures}/${String(++n).padStart(2, '0')}-${nom}.png` }); } catch { /* écran fermé */ } }
  };
  const etape = async (nom, fn) => { try { await fn(); await ecran(nom); } catch (e) { ecrans.push({ nom, erreur: String(e.message ?? e).slice(0, 200), textes: [], deborde: [] }); console.log(`  ! ${lang} ${nom} : ${String(e.message ?? e).slice(0, 120)}`); } };
  const av = (fn, arg) => p.evaluate(fn, arg);
  const pret = () => p.waitForFunction(() => { const t = window.__lqvAventure?.town; return !!t && t.stats().frames > 1 && !document.querySelector('.ville-host').hidden; }, null, { timeout: 120000 });
  const fermer = () => av(() => { const a = window.__lqvAventure; a.fermerModal(); a.fermerDialogue(); });

  // ───────────── Duel standard
  await p.goto(`${base}/?standard=1&${q}&tour=assiste`, { timeout: 90000 });
  await etape('standard-accueil-neuf', () => p.waitForSelector('[data-screen="home"]'));
  await etape('standard-aide', async () => { await av(() => window.__lqvShell.go({ type: 'open', screen: 'help' })); await p.waitForSelector('[data-screen="help"]'); });
  await etape('standard-options', async () => { await av(() => window.__lqvShell.go({ type: 'open', screen: 'options' })); await p.waitForSelector('[data-screen="options"]'); });
  await p.goto(`${base}/?standard=1&${q}&tour=assiste`, { timeout: 90000 });
  await p.waitForSelector('[data-key="home-new"]');
  await etape('standard-nouvelle-partie', async () => { await p.click('[data-key="home-new"]'); await p.waitForSelector('[data-key="new-name"]'); });
  await p.fill('[data-key="new-name"]', 'Lou');
  await p.click('[data-key="new-sig-Cendre"]');
  await etape('standard-nouvelle-partie-choix', async () => {});
  await p.click('[data-key="new-create"]');
  await etape('standard-rencontres', async () => { await p.waitForSelector('[data-key="enc-libre-braise"]'); });
  await p.click('[data-key="enc-libre-braise"]');
  await etape('standard-preparation', async () => { await p.waitForSelector('[data-key="prep-start"]'); });
  await p.click('[data-key="prep-start"]');
  await etape('duel-debut', async () => { await p.waitForSelector('main.board'); await p.waitForFunction(() => !!window.__lqv?.controller?.view?.awaitingMe, null, { timeout: 120000 }); });
  const stats = newStats();
  await etape('duel-un-geste', async () => { await playTurn(p, { name: 'once', useLecture: false, mode: 'click', maxDecisions: 1 }, stats); });
  await etape('duel-menu', async () => { await av(() => window.__lqvShell.setOverlay('menu')); await p.waitForTimeout(400); });
  await etape('duel-options', async () => { await av(() => window.__lqvShell.setOverlay('options')); await p.waitForTimeout(400); });
  await av(() => window.__lqvShell.setOverlay(null)).catch(() => {});
  for (let t = 0; t < 90; t++) { const o = await playTurn(p, { name: 'fin', useLecture: false, mode: 'click' }, stats).catch(() => 'stuck'); if (o === 'ended' || o === 'stuck') break; }
  await etape('duel-resultat', async () => { await p.waitForSelector('[data-screen="result"], [data-key="end-new"], [data-key="result-home"]', { timeout: 60000 }).catch(() => {}); });
  for (const s of ['home', 'deck', 'collection', 'encounters']) {
    await etape(`standard-${s}`, async () => { await av((x) => window.__lqvShell.go({ type: 'open', screen: x }), s); await p.waitForTimeout(500); });
  }

  // ───────────── Aventure
  await p.goto(`${base}/?aventure=1&${q}`, { timeout: 90000 });
  await etape('aventure-titre-neuf', () => p.waitForSelector('[data-key="av-new"]'));
  await etape('aventure-nouvelle', async () => { await p.click('[data-key="av-new"]'); await p.waitForSelector('[data-key="av-suite"]'); await p.waitForTimeout(600); });
  await p.fill('[data-key="av-name"]', 'Lou');
  await etape('aventure-recit', async () => { await p.click('[data-key="av-suite"]'); await p.waitForSelector('[data-key="av-start"]', { state: 'visible' }); await p.waitForTimeout(400); });
  await p.click('[data-key="av-start"]');
  await pret();
  await p.waitForFunction(() => !document.querySelector('.ville-card'), null, { timeout: 20000 }).catch(() => {});
  await etape('ville-libre', async () => {});
  const kai = await av(() => window.__lqvAventure.posesDe('quai').find((x) => /gris|kai/i.test(x.id) || /Kaï/.test(x.nom))?.id);
  await etape('ville-bulle', async () => { await av((id) => window.__lqvAventure.qaDevant(id), kai); await p.waitForTimeout(500); });
  await etape('dialogue', async () => { await av((id) => window.__lqvAventure.parler(id), kai); await p.waitForSelector('.ville-dialog'); });
  await etape('preparation-duel', async () => { await p.click('.ville-dialog [data-key="dlg-duel"]'); await p.waitForSelector('[data-key="av-duel-go"]'); });
  await p.click('[data-key="av-duel-go"]');
  await p.waitForFunction(() => !!window.__lqv?.controller?.view?.awaitingMe, null, { timeout: 120000 });
  await etape('aventure-duel', async () => { await p.waitForTimeout(800); });
  await av(() => window.__lqvAventure.qaTerminer('victoire'));
  await etape('resultat', () => p.waitForSelector('[data-screen="av-resultat"]'));
  await p.click('[data-key="av-retour"]');
  await pret();
  await etape('dialogue-foule', async () => { await p.waitForSelector('.ville-dialog', { timeout: 15000 }); await p.waitForTimeout(300); });
  await fermer();
  await etape('dialogue-trois-choix', async () => { await av(() => window.__lqvAventure.emissaireDialog('Astre')); await p.waitForSelector('.ville-dialog'); });
  await etape('confirmation-affiliation', async () => { await p.click('.ville-dialog [data-key="dlg-accepter"]'); await p.waitForSelector('.av-modal'); });
  await fermer();
  await etape('menu', async () => { await p.click('[data-key="av-menu"]'); await p.waitForSelector('[data-key="menu-recit"]'); });
  await fermer();
  await av(() => {
    const a = window.__lqvAventure;
    const c = (r) => [{ type: 'lancerDefi', figure: `${r}-Astre` }, { type: 'duelStructurant', figure: `${r}-Astre`, issue: 'victoire', duel: `bal-${r}` }, { type: 'combat', issue: 'victoire' }];
    return a.qaFaits([{ type: 'scene', id: 'P6' }, { type: 'confirmer', famille: 'Astre' }, ...c('cadet'), ...c('brasDroit'), ...c('chef')]);
  });
  await etape('ville-chapitre-II', async () => { await p.waitForTimeout(500); });
  await etape('journal', async () => { await p.click('[data-key="av-journal"]'); await p.waitForSelector('.av-modal'); });
  await fermer();
  await etape('deck-aventure', async () => { await p.click('[data-key="av-deck"]'); await p.waitForSelector('.av-modal'); });
  await etape('collection-aventure', async () => { await (await p.$$('.av-onglets button'))[1].click(); });
  await etape('registre-aventure', async () => { await (await p.$$('.av-onglets button'))[2].click(); });
  await fermer();
  await etape('salle-des-bannieres', async () => { await av(() => window.__lqvAventure.salleDesBannieres()); await p.waitForSelector('.av-modal'); });
  await etape('confirmation-engagement', async () => { await p.click('.av-banniere.etat-engageable button'); await p.waitForTimeout(300); });
  await fermer();
  await etape('preparation-recit-guide', async () => { await av(() => { window.__lqvAventure.save.recit = 'guide'; }); await p.waitForSelector('[data-key="av-prepa"]'); });
  await etape('titre-reprise', async () => { await av(() => window.__lqvAventure.titre()); await p.waitForSelector('[data-key="av-continue"]'); });
  await ctx.close();
  return { ecrans, issues: issues.map((i) => String(i.text ?? i).slice(0, 200)) };
}

const resultats = {};
try {
  for (const lang of LANGUES) {
    const captures = `${DOSSIER}/balayage-${lang}-${VP[0]}`;
    mkdirSync(captures, { recursive: true });
    console.log(`── ${lang} ${VP.join('×')}`);
    resultats[lang] = await parcourir(server.base, lang, { captures, stable: false });
  }
  let identique = null;
  let consoleIdentique = null;
  if (AVANT) {
    console.log('── identité du français contre le build d’avant');
    const a = await parcourir(serveurAvant.base, null, { stable: true });
    const b = await parcourir(server.base, null, { stable: true });
    consoleIdentique = { avant: [...new Set(a.issues)], apres: [...new Set(b.issues)] };
    identique = b.ecrans.map((e, i) => {
      const o = a.ecrans[i];
      if (!o || o.nom !== e.nom) return { nom: e.nom, egal: false, raison: 'parcours différent' };
      const egal = o.dom === e.dom;
      let raison = '';
      if (!egal) { let k = 0; while (k < o.dom.length && o.dom[k] === e.dom[k]) k++; raison = `avant …${o.dom.slice(Math.max(0, k - 40), k + 80)}  /  après …${e.dom.slice(Math.max(0, k - 40), k + 80)}`; }
      return { nom: e.nom, egal, raison };
    });
  }

  // ───────────── rapport
  const rapport = { vp: VP, langues: {}, identique, consoleIdentique };
  let nProblemes = 0;
  for (const lang of LANGUES) {
    const r = resultats[lang];
    const fr = lang === 'en' ? resultats.fr : null;
    const noms = new Set();
    const nouveauxConsole = (r.issues ?? []).filter((m) => !(consoleIdentique?.avant ?? []).includes(m));
    const items = { francais: [], identiques: [], debordements: [], debordementsEnPlus: [], erreurs: [], console: nouveauxConsole, manquants: [] };
    const sigFr = new Set((resultats.fr?.ecrans ?? []).flatMap((x) => (x.deborde ?? []).map((d) => `${x.nom}|${d.genre}|${d.ou}`)));
    for (const e of r.ecrans) {
      if (e.erreur) { items.erreurs.push(`${e.nom} : ${e.erreur}`); continue; }
      for (const d of e.deborde) {
        const ligne = `${e.nom} : ${d.genre} — ${d.ou} « ${d.texte} »`;
        items.debordements.push(ligne);
        if (lang === 'en' && !sigFr.has(`${e.nom}|${d.genre}|${d.ou}`)) items.debordementsEnPlus.push(ligne);
      }
      if (lang === 'en') {
        for (const t of e.textes) { const why = ressembleFrancais(t.t); if (why) items.francais.push(`${e.nom} : « ${t.t.slice(0, 110)} » (${why}) — ${t.ou} ${t.genre}`); }
        const efr = fr?.ecrans.find((x) => x.nom === e.nom);
        if (efr && !efr.erreur) for (const t of identiques(e.textes, efr.textes)) { const k = `${e.nom}|${t.t}`; if (!noms.has(k)) { noms.add(k); items.identiques.push(`${e.nom} : « ${t.t.slice(0, 110)} » — ${t.ou} ${t.genre}`); } }
        for (const m of e.manquants ?? []) items.manquants.push(`${e.nom} : ${m}`);
      }
    }
    rapport.langues[lang] = items;
    nProblemes += items.francais.length + (lang === 'en' ? items.debordementsEnPlus.length : 0) + items.erreurs.length + items.console.length;
    console.log(`\n=== ${lang} : ${r.ecrans.length} écrans ; ${items.francais.length} texte(s) d’allure française, ${items.identiques.length} identique(s) au français à relire, ${items.debordements.length} débordement(s), ${items.erreurs.length} étape(s) en échec, ${items.console.length} message(s) console`);
    for (const k of ['francais', lang === 'en' ? 'debordementsEnPlus' : 'debordements', 'erreurs', 'console']) for (const l of [...new Set(items[k])].slice(0, 60)) console.log(`  [${k}] ${l}`);
    for (const l of items.identiques.slice(0, 80)) console.log(`  [identique] ${l}`);
  }
  if (identique) {
    const faux = identique.filter((x) => !x.egal);
    console.log(`\n=== identité du français : ${identique.length - faux.length}/${identique.length} écrans identiques`);
    for (const f of faux) console.log(`  [différent] ${f.nom} : ${f.raison.slice(0, 260)}`);
    nProblemes += faux.length;
  }
  writeFileSync(`${SORTIE}/balayage-${VP[0]}.json`, JSON.stringify(rapport, null, 1));
  console.log(`\nrapport : ${SORTIE}/balayage-${VP[0]}.json — ${nProblemes ? nProblemes + ' point(s) à voir' : 'rien à signaler'}`);
  process.exitCode = nProblemes ? 1 : 0;
} finally {
  await browser.close();
  server.stop();
  serveurAvant?.stop();
}
