// Lit le relevé de textes d'un parcours joué avec `LQV_LANG=en` (voir `tools/langue-qa.mjs`) et signale ceux qui ont l'air français
// (un accent hors noms propres, ou un mot français courant). Sortie : le nombre de textes vus, puis les suspects, un par ligne.
// Usage : node tools/i18n-textes.mjs <fichier.json> [<autre.json> …]
import { readFileSync } from 'node:fs';
import { ressembleFrancais } from './i18n-scan.mjs';

let total = 0;
let suspects = 0;
for (const f of process.argv.slice(2)) {
  const lignes = JSON.parse(readFileSync(f, 'utf8'));
  const vus = lignes.map((l) => { const i = l.indexOf('\t'); return { genre: l.slice(0, i), t: l.slice(i + 1) }; });
  console.log(`${f} : ${vus.length} texte(s) vu(s)`);
  total += vus.length;
  for (const x of vus) {
    const why = ressembleFrancais(x.t);
    if (why) { suspects++; console.log(`  [${why}] ${x.genre} « ${x.t.slice(0, 160)} »`); }
  }
}
console.log(`\n${total} texte(s), ${suspects} d'allure française`);
process.exitCode = suspects ? 1 : 0;
