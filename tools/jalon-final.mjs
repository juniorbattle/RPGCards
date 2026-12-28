// QA finale (fiche de clôture, F2) : tout le jeu, sur les cartes graphiques voulues, avec les réglages d'un joueur en plus de `?qa=1`.
// Remplace `jalon-2026-10.sh` et les campagnes d'avant. Une étape rouge est rejouée une fois, seule, à la fin : le bilan dit laquelle a eu
// besoin d'un second essai (charge de la machine) et laquelle reste rouge. Les fichiers suivis que les outils réécrivent sont copiés dans la
// sortie, puis remis comme avant. Rien n'est lancé si `artifacts/` ou `screenshots/` ont déjà des changements non commités.
// Usage : npm run build && CHROMIUM_PATH=<Chrome> node tools/jalon-final.mjs [sortie, défaut artifacts/qa/jalon-final]
//   LQV_PARTIES=base,standard,aventure,joueur,langue,couts,pixel   (défaut : toutes ; pixel exige LQV_REF=<dist de référence>)
//   LQV_GPUS=780m,rtx   LQV_TAILLES=1280x720,1920x1080   LQV_VOIES=1 (parcours en parallèle ; les coûts restent toujours seuls)
//   LQV_SEULEMENT=<morceau de nom>   LQV_LISTE=1 (affiche les étapes et vérifie que chaque outil existe, sans rien lancer)
import { spawn, execSync } from 'node:child_process';
import { copyFileSync, createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const env = (k, d) => (process.env[k] ?? d).split(',').map((x) => x.trim()).filter(Boolean);
const SORTIE = process.argv[2] ?? 'artifacts/qa/jalon-final';
const TMP = 'artifacts/qa/tmp/jalon-final';
const PARTIES = env('LQV_PARTIES', 'base,standard,aventure,joueur,langue,couts,pixel');
const GPUS = env('LQV_GPUS', '780m,rtx');
const TAILLES = env('LQV_TAILLES', '1280x720,1920x1080');
const VOIES = Math.max(1, Number(process.env.LQV_VOIES ?? 1));
const DELAI_MS = Number(process.env.LQV_DELAI_MIN ?? 25) * 60000;

const etapes = [];
/** `seul` : jamais en parallèle (mesure) ; `args` reçoit le dossier de captures et le rapport quand l'outil les prend. */
const ajoute = (partie, nom, args, o = {}) => { if (PARTIES.includes(partie)) etapes.push({ partie, nom: `${partie}/${nom}`, args, env: o.env ?? {}, seul: !!o.seul }); };
const outil = (partie, nom, fichier, o = {}) => ajoute(partie, nom, [`tools/${fichier}`, ...(o.sortie === false ? (o.args ?? []) : [`${TMP}/${nom}`, `${SORTIE}/${partie}/${nom}.json`])], o);

// un arbre de travail git prend ses modules dans le dossier principal : on suit la résolution de Node
const module_ = (m, f) => join(dirname(createRequire(import.meta.url).resolve(`${m}/package.json`)), f);
ajoute('base', 'typage', [module_('typescript', 'bin/tsc'), '--noEmit']);
ajoute('base', 'tests', [module_('vitest', 'vitest.mjs'), 'run']);
ajoute('base', 'simulation', [module_('tsx', 'dist/cli.mjs'), 'tools/perf-engine.ts', '200']);
for (const gpu of GPUS) {
  const g = gpu === 'rtx' ? { LQV_CHROME_ARGS: '--force_high_performance_gpu' } : {};
  const q = { ...g, LQV_QA_NAV_TIMEOUT: '90000', LQV_QA_TIMEOUT: '60000' };
  const rap = (n) => `${SORTIE}/standard/${n}-${gpu}.json`;
  outil('standard', `qa-browser-${gpu}`, 'qa-browser.mjs', { sortie: false, env: { ...q, LQV_QA_OUT: rap('qa-browser') } });
  outil('standard', `qa-product-${gpu}`, 'qa-product.mjs', { sortie: false, env: { ...q, LQV_QA_OUT: rap('qa-product') } });
  for (const lieu of ['salle', 'bar', 'arene']) outil('standard', `qa-rc-${lieu}-${gpu}`, 'qa-rc.mjs', { sortie: false, env: { ...q, ...(lieu === 'salle' ? {} : { LQV_QA_QUERY: `venue=${lieu}` }) } });
  outil('standard', `qa-techniques-${gpu}`, 'qa-techniques.mjs', { sortie: false, env: q });
  outil('standard', `secrets-${gpu}`, 'v33-audits-negatifs.mjs', { sortie: false, args: [rap('secrets')], env: q });
  for (const vp of TAILLES) {
    const w = vp.split('x')[0];
    const e = { ...g, LQV_VP: vp };
    const s = `${gpu}-${w}`;
    outil('standard', `annonce-${s}`, 'v33-annonce.mjs', { env: e });
    outil('standard', `revision-${s}`, 'v33-revision.mjs', { env: e });
    for (const [n, f] of [['aventure', 'm10-aventure'], ['maison', 'm10c-parcours'], ['voies', 'm10d-voies'], ['vivante', 'm10e-ville'], ['championnat', 'm10-championnat'], ['vue', 'm11-vue'], ['cinematiques', 'm11-cinematiques'], ['recit-guide', 'm14-recit-guide'], ['preparation', 'm14-preparation'], ['chasse', 'm16-chasse'], ['repere', 'repere-objectif']]) outil('aventure', `${n}-${s}`, `${f}.mjs`, { env: e });
    outil('joueur', `nouveau-joueur-${s}`, 'm12-nouveau-joueur.mjs', { env: e });
    // M19 : le jeu du joueur, la carte (les autres parcours de l'aventure gardent l'ancien parcours à pied de la QA)
    outil('joueur', `carte-recit-${s}`, 'm19-carte-recit.mjs', { env: e });
    outil('joueur', `lecons-${s}`, 'm17-lecons.mjs', { env: e });
    outil('joueur', `tour-${s}`, 'm18-tour.mjs', { env: e });
    outil('joueur', `manette-${s}`, 'manette.mjs', { env: e });
    outil('joueur', `clavier-${s}`, 'clavier-ecrans.mjs', { sortie: false, env: e });
    outil('joueur', `tailles-${s}`, 'tailles-fenetres.mjs', { env: e });
    outil('joueur', `fluidite-${s}`, 'm14-fluidite.mjs', { env: { ...e, LQV_SYSTEME_REDUIT: '1' } });
    outil('langue', `balayage-${s}`, 'i18n-balayage.mjs', { sortie: false, args: ['--vp', vp, '--dossier', `${TMP}/balayage-${s}`], env: g });
    outil('couts', `ville-${s}`, 'm10f-perf-ville.mjs', { sortie: false, args: [`${SORTIE}/couts/ville-${s}.json`], env: e, seul: true });
  }
  outil('joueur', `carte-quai-${gpu}`, 'm19-carte-quai.mjs', { env: g });
  outil('joueur', `carte-joueur-${gpu}`, 'm19-carte-joueur.mjs', { env: g });
  outil('joueur', `finale-${gpu}`, 'm20-finale.mjs', { env: { ...g, LQV_FILM: '0' } });
  outil('joueur', `finale-standard-${gpu}`, 'm20-finale.mjs', { env: { ...g, LQV_FILM: '0', LQV_CIBLE: 'standard' } });
  outil('aventure', `prologue-au-titre-${gpu}`, 'm10d-voies.mjs', { env: { ...g, LQV_VOIES_TITRE: '1' } });
  outil('joueur', `activations-${gpu}`, 'm12-activations.mjs', { sortie: false, env: g });
  outil('joueur', `musique-${gpu}`, 'm14-musique-double.mjs', { sortie: false, args: ['2'], env: g });
  outil('langue', `duel-sauvegarde-${gpu}`, 'langue-duel-sauvegarde.mjs', { sortie: false, env: g });
  outil('langue', `deux-modes-${gpu}`, 'langue-deux-modes.mjs', { sortie: false, env: g });
  outil('couts', `duel-${gpu}`, 'perf-play.mjs', { sortie: false, env: { ...g, LQV_PERF_PLAY_OUT: `${SORTIE}/couts/duel-${gpu}.json` }, seul: true });
  outil('couts', `qualite-ville-${gpu}`, 'qualite-ville.mjs', { sortie: false, env: { ...g, LQV_VP: '1920x1080' }, seul: true });
  outil('couts', `duree-${gpu}`, 'perf-demarrage.mjs', { sortie: false, env: { ...g, LQV_VP: '1920x1080', LQV_PERF_DEPART: '1', LQV_PERF_SEC: '600', LQV_PERF_PAS: '30', LQV_PERF_QUERY: '&son=1' }, seul: true });
  if (process.env.LQV_REF) outil('pixel', `duel-${gpu}`, 'l5-identique.mjs', { sortie: false, args: [`${SORTIE}/pixel/duel-${gpu}.json`], env: { ...g, LQV_BEFORE: process.env.LQV_REF, LQV_BEFORE_SHA: process.env.LQV_REF_SHA ?? 'ref' }, seul: true });
}
if (PARTIES.includes('pixel') && !process.env.LQV_REF) console.log('partie « pixel » sautée : LQV_REF absent');
const seulement = process.env.LQV_SEULEMENT;
const liste = seulement ? etapes.filter((e) => e.nom.includes(seulement)) : etapes;

const absents = [...new Set(liste.map((e) => e.args[0]))].filter((f) => !existsSync(f));
if (absents.length) { console.log(`outils absents : ${absents.join(', ')}`); process.exit(2); }
if (process.env.LQV_LISTE === '1') { for (const e of liste) console.log(`${e.seul ? 'seule   ' : '        '} ${e.nom}`); console.log(`${liste.length} étapes, tous les outils existent`); process.exit(0); }

const sales = () => execSync('git status --porcelain -- artifacts screenshots', { encoding: 'utf8' }).split('\n').filter((l) => /^ M/.test(l)).map((l) => l.slice(3).replace(/^"|"$/g, ''));
if (sales().length) { console.log(`changements non commités dans artifacts/ ou screenshots/ : les ranger d'abord\n${sales().join('\n')}`); process.exit(2); }
if (!existsSync('dist/index.html')) { console.log('dist/ absent : npm run build'); process.exit(2); }
for (const p of PARTIES) mkdirSync(join(SORTIE, p), { recursive: true });
mkdirSync(TMP, { recursive: true });

const lance = (e, voie, essai) => new Promise((fin) => {
  const t0 = Date.now();
  const journal = createWriteStream(`${SORTIE}/${e.nom}${essai > 1 ? '-essai2' : ''}.log`);
  const p = spawn(process.execPath, e.args, { env: { ...process.env, LQV_GPU: '1', LQV_PREVIEW_PORT: String(4600 + voie * 20), ...e.env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let derniere = '';
  const suivre = (d) => { journal.write(d); const l = String(d).trim().split('\n').pop(); if (l) derniere = l.trim(); };
  p.stdout.on('data', suivre); p.stderr.on('data', suivre);
  const garde = setTimeout(() => { derniere = `délai dépassé (port ${4600 + voie * 20} peut-être encore pris)`; p.kill(); }, DELAI_MS);
  p.on('close', (code) => { clearTimeout(garde); journal.end(); const s = Math.round((Date.now() - t0) / 1000); console.log(`${code === 0 ? 'vert ' : 'ROUGE'} ${e.nom} (${s} s) ${derniere.slice(0, 140)}`); fin({ code, s, derniere: derniere.slice(0, 200) }); });
});
const bilan = new Map();
const file = liste.filter((e) => !e.seul);
await Promise.all(Array.from({ length: VOIES }, async (_, v) => { for (let e; (e = file.shift());) bilan.set(e, [await lance(e, v, 1)]); }));
for (const e of liste.filter((x) => x.seul)) bilan.set(e, [await lance(e, 0, 1)]);
for (const [e, r] of bilan) if (r[0].code !== 0) { console.log(`second essai, seule : ${e.nom}`); r.push(await lance(e, 0, 2)); }

const touches = sales();
for (const f of touches) { const d = join(TMP, 'fichiers-reecrits', f); mkdirSync(dirname(d), { recursive: true }); copyFileSync(f, d); }
if (touches.length) execSync(`git checkout -- ${touches.map((f) => `"${f}"`).join(' ')}`);
const etat = (r) => (r[0].code === 0 ? 'vert' : r[1]?.code === 0 ? 'vert au second essai' : 'ROUGE');
const rouges = [...bilan].filter(([, r]) => etat(r) === 'ROUGE');
const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
writeFileSync(`${SORTIE}/synthese.md`, `# QA finale — ${new Date().toISOString().slice(0, 10)}, commit ${commit}\n\n${bilan.size} étapes : ${[...bilan].filter(([, r]) => etat(r) === 'vert').length} vertes, ${[...bilan].filter(([, r]) => etat(r) === 'vert au second essai').length} vertes au second essai, ${rouges.length} rouges. Cartes : ${GPUS.join(', ')} ; tailles : ${TAILLES.join(', ')} ; voies : ${VOIES}.\n\n| Étape | Résultat | Durée | Dernière ligne |\n|---|---|---|---|\n${liste.map((e) => { const r = bilan.get(e); const d = r.at(-1); return `| ${e.nom} | ${etat(r)} | ${d.s} s | ${d.derniere.replace(/\|/g, '/')} |`; }).join('\n')}\n`);
console.log(`\n${rouges.length ? `${rouges.length} étape(s) rouge(s)` : 'tout est vert'} ; synthèse : ${SORTIE}/synthese.md`);
process.exit(rouges.length ? 1 : 0);
