// Outil de travail de la traduction anglaise (passe 241, ADR 051).
//   node tools/i18n-extraire.mjs                      : volume par zone et état du dictionnaire anglais
//   node tools/i18n-extraire.mjs --manquants          : les clés sans traduction (par zone)
//   node tools/i18n-extraire.mjs --lots <dossier> [--taille 320] [--seulement zone,zone] [--tout]
//       écrit des lots de travail : <dossier>/lot-NN.fr.txt (« indice<TAB>français<TAB>contexte ») et lots.json ;
//       par défaut seulement les clés pas encore traduites (--tout : toutes)
//   node tools/i18n-extraire.mjs --fusion <dossier>   : lit <dossier>/lot-NN.en.txt (« indice<TAB>anglais ») et complète les
//       dictionnaires src/i18n/en/<zone>.json
//   node tools/i18n-extraire.mjs --relecture          : écrit docs/i18n/en-relecture.tsv (français, anglais, fichier)
import fs from 'node:fs';
import path from 'node:path';
import { extraireCles } from './i18n-cles.mjs';

const racine = process.cwd();
const args = process.argv.slice(2);
const val = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
const dicoDir = path.join(racine, 'src', 'i18n', 'en');

/** La zone d'un fichier : un dictionnaire par zone. */
export function zoneDe(fichier) {
  if (fichier === 'src/aventure/app.ts') return 'aventure-ecrans';
  if (/^src\/aventure\/(repliques|rival|temperaments|modele|cinematiques|rencontres|directeur|collecteDonnees|quetes|competitions|paliers)\.ts$/.test(fichier)) return 'recit';
  if (fichier.startsWith('src/aventure/')) return 'aventure';
  if (fichier.startsWith('src/ville/')) return 'ville';
  if (fichier.startsWith('src/lecons/')) return 'lecons';
  if (fichier.startsWith('src/game/catalog/')) return 'cartes';
  if (fichier.startsWith('src/game/') || fichier.startsWith('src/app/') || fichier.startsWith('src/product/')) return 'regles';
  if (fichier.startsWith('src/presentation/') || fichier.startsWith('src/scene/')) return 'duel';
  return 'interface';
}

function lireDico(zone) {
  const f = path.join(dicoDir, `${zone}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
}
function ecrireDico(zone, d) {
  fs.writeFileSync(path.join(dicoDir, `${zone}.json`), JSON.stringify(d, null, 1) + '\n');
}
function tousLesDicos() {
  const out = {};
  for (const f of fs.existsSync(dicoDir) ? fs.readdirSync(dicoDir) : []) if (f.endsWith('.json')) Object.assign(out, JSON.parse(fs.readFileSync(path.join(dicoDir, f), 'utf8')));
  return out;
}

const { cles, dynamiques } = extraireCles(racine);
// ordre : zone, fichier, ligne de la première occurrence
const liste = [...cles.entries()].map(([k, sites]) => {
  const s = sites.slice().sort((a, b) => a.fichier.localeCompare(b.fichier) || a.ligne - b.ligne)[0];
  return { cle: k, zone: zoneDe(s.fichier), fichier: s.fichier, ligne: s.ligne, ctx: s.ctx, sites };
}).sort((a, b) => a.zone.localeCompare(b.zone) || a.fichier.localeCompare(b.fichier) || a.ligne - b.ligne);
const en = tousLesDicos();
const mots = (s) => s.split(/\s+/).filter(Boolean).length;

if (dynamiques.length) {
  console.log(`ATTENTION : ${dynamiques.length} appel(s) tr/tn avec une clé non littérale :`);
  for (const d of dynamiques.slice(0, 40)) console.log(`  ${d.fichier}:${d.ligne}  ${d.texte}`);
}

if (args.includes('--lots')) {
  const dossier = val('--lots');
  const taille = Number(val('--taille') ?? 320);
  const seulement = (val('--seulement') ?? '').split(',').filter(Boolean);
  const tout = args.includes('--tout');
  fs.mkdirSync(dossier, { recursive: true });
  const lots = [];
  for (const zone of [...new Set(liste.map((x) => x.zone))]) {
    if (seulement.length && !seulement.includes(zone)) continue;
    const items = liste.filter((x) => x.zone === zone && (tout || en[x.cle] === undefined));
    const n = Math.ceil(items.length / taille);
    for (let i = 0; i < n; i++) {
      // des lots d'égale taille dans la zone
      const part = items.slice(Math.floor((i * items.length) / n), Math.floor(((i + 1) * items.length) / n));
      lots.push({ id: `${zone}-${String(i + 1).padStart(2, '0')}`, zone, cles: part.map((x) => x.cle) });
      fs.writeFileSync(path.join(dossier, `lot-${zone}-${String(i + 1).padStart(2, '0')}.fr.txt`),
        part.map((x, j) => `${j}\t${x.cle.replace(/\t/g, ' ').replace(/\n/g, '\\n')}\t${x.fichier.replace('src/', '')}:${x.ligne}${x.ctx ? ' · ' + x.ctx : ''}`).join('\n') + '\n');
    }
  }
  fs.writeFileSync(path.join(dossier, 'lots.json'), JSON.stringify({ lots }, null, 1));
  console.log(`${lots.length} lots écrits dans ${dossier} : ${lots.map((l) => `${l.id} (${l.cles.length})`).join(', ')}`);
} else if (args.includes('--fusion')) {
  const dossier = val('--fusion');
  const { lots } = JSON.parse(fs.readFileSync(path.join(dossier, 'lots.json'), 'utf8'));
  const parZone = {};
  let n = 0, ignores = 0;
  for (const lot of lots) {
    const f = path.join(dossier, `lot-${lot.id}.en.txt`);
    if (!fs.existsSync(f)) { console.log(`absent : ${path.basename(f)}`); continue; }
    for (const ligne of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      if (!ligne.trim()) continue;
      const t = ligne.indexOf('\t');
      const i = Number(ligne.slice(0, t));
      const cle = lot.cles[i];
      const texte = ligne.slice(t + 1).replace(/\\n/g, '\n');
      if (!Number.isInteger(i) || cle === undefined || !texte.trim()) { ignores++; console.log(`ignoré (${lot.id}) : ${ligne.slice(0, 80)}`); continue; }
      (parZone[lot.zone] ??= lireDico(lot.zone))[cle] = texte;
      n++;
    }
  }
  for (const [zone, d] of Object.entries(parZone)) ecrireDico(zone, d);
  console.log(`${n} traductions fusionnées dans ${Object.keys(parZone).join(', ')} (${ignores} lignes ignorées)`);
} else if (args.includes('--relecture')) {
  const lignes = ['français\tanglais\tfichier'];
  for (const x of liste) lignes.push(`${x.cle.replace(/[\t\n]/g, ' ')}\t${(en[x.cle] ?? '').replace(/[\t\n]/g, ' ')}\t${x.fichier}:${x.ligne}`);
  fs.mkdirSync(path.join(racine, 'docs', 'i18n'), { recursive: true });
  fs.writeFileSync(path.join(racine, 'docs', 'i18n', 'en-relecture.tsv'), lignes.join('\n') + '\n');
  console.log(`docs/i18n/en-relecture.tsv : ${liste.length} lignes`);
} else if (args.includes('--manquants')) {
  const m = liste.filter((x) => en[x.cle] === undefined);
  for (const x of m) console.log(`${x.zone}\t${x.fichier}:${x.ligne}\t${x.cle.slice(0, 120)}`);
  console.log(`${m.length} clé(s) sans traduction sur ${liste.length}`);
} else {
  const zones = {};
  for (const x of liste) {
    const z = (zones[x.zone] ??= { cles: 0, mots: 0, traduites: 0 });
    z.cles++; z.mots += mots(x.cle); if (en[x.cle] !== undefined) z.traduites++;
  }
  let c = 0, m = 0, t = 0;
  for (const [zone, z] of Object.entries(zones)) { console.log(`${zone.padEnd(18)} ${String(z.cles).padStart(5)} clés ${String(z.mots).padStart(7)} mots  ${String(z.traduites).padStart(5)} traduites`); c += z.cles; m += z.mots; t += z.traduites; }
  console.log(`${'TOTAL'.padEnd(18)} ${String(c).padStart(5)} clés ${String(m).padStart(7)} mots  ${String(t).padStart(5)} traduites`);
  console.log(`dont avec un trou : ${liste.filter((x) => /\{\w+\}/.test(x.cle)).length} ; avec saut de ligne ou tabulation : ${liste.filter((x) => /[\n\t]/.test(x.cle)).length}`);
}
