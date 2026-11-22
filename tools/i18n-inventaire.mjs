// Inventaire des textes français visibles dans src/ (passe 241, traduction anglaise).
// Lit chaque .ts avec l'API du compilateur TypeScript, extrait les chaînes
// (littérales et gabarits), garde celles qui ressemblent à du texte français
// destiné à l'écran, et chiffre par dossier et par fichier.
// Usage : node tools/i18n-inventaire.mjs [--json] [--fichier src/aventure/app.ts] [--liste]
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

const racine = process.cwd();
const args = process.argv.slice(2);
const json = args.includes('--json');
const liste = args.includes('--liste');
const seuls = args.includes('--seuls');
const iFichier = args.indexOf('--fichier');
const filtre = iFichier >= 0 ? args[iFichier + 1] : null;

const MOTS = new Set(('le la les de des du un une et ou à au aux pour vous votre vos avec dans sur est sont pas que qui ce cette ces il elle ils elles ' +
  'on nous en par plus se sa son ses leur leurs ne y si mais où donc car comme tout tous toute toutes fois être avoir fait ' +
  'cartes carte tour duel jeu joueur deck coup point points pv dégâts rang famille voie aventure ' +
  'choisir choisis choisissez jouer joue engager valider annuler fermer retour suite continuer').split(' '));

function listerTs(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listerTs(p));
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

const ACCENTS = /[àâäçéèêëîïôöùûüÿœæÀÂÇÉÈÊËÎÏÔÙÛÜŒ’«»…—–]/;
function ressembleFrancais(s) {
  const t = s.trim();
  if (t.length < 2) return false;
  if (!/[A-Za-zÀ-ÿ]{2}/.test(t)) return false;
  if (/^(https?:|\/|\.\/|#[0-9a-f]{3,8}$|[a-z0-9_.-]+\.(png|ogg|json|ts|js|css|webm|mp3)$)/i.test(t)) return false;
  if (/^[a-z][a-zA-Z0-9_-]*$/.test(t) && !ACCENTS.test(t)) return false; // identifiants
  if (/^[a-z]+(-[a-z0-9]+)+$/.test(t)) return false; // classes, ids
  if (/[{};]\s*[a-z-]+\s*:|:\s*[^ ]+;/.test(t) && /[{};]/.test(t)) return false; // css
  if (/^(0x|rgba?\(|hsl|translate|scale|calc|var\()/.test(t)) return false;
  if (ACCENTS.test(t)) return true;
  const mots = t.toLowerCase().split(/[^a-zàâçéèêëîïôùûüÿœ']+/).filter(Boolean);
  if (mots.length >= 2 && mots.some((m) => MOTS.has(m))) return true;
  if (mots.length >= 3) return true;
  return false;
}

function dansType(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isLiteralTypeNode(p) || ts.isTypeNode(p)) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  }
  return false;
}
function estCle(node) {
  const p = node.parent;
  return (ts.isPropertyAssignment(p) && p.name === node) || (ts.isElementAccessExpression(p) && p.argumentExpression === node)
    || (ts.isCaseClause(p) && p.expression === node)
    || (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind));
}
function contexteLog(node) {
  // console.*, sélecteurs, erreurs : pas visibles du joueur
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isCallExpression(p)) {
      const e = p.expression.getText();
      if (/^console\./.test(e) || /^(querySelector|querySelectorAll|getElementById|matches|closest|setAttribute|getAttribute|classList\.\w+|addEventListener|removeEventListener|dispatchEvent|URLSearchParams|params\.get|has|get|set|delete|startsWith|endsWith|includes|indexOf|localStorage\.\w+|sessionStorage\.\w+|import)$/.test(e)) return true;
    }
    if (ts.isNewExpression(p) && /^(Error|RangeError|TypeError|CustomEvent|Event|URL|RegExp)$/.test(p.expression.getText())) return true;
    if (ts.isThrowStatement(p)) return true;
    if (ts.isStatement(p) && !ts.isExpressionStatement(p) && !ts.isVariableStatement(p) && !ts.isReturnStatement(p)) break;
  }
  return false;
}

const fichiers = listerTs(path.join(racine, 'src')).filter((f) => !filtre || f.split(path.sep).join('/').endsWith(filtre));
const parFichier = {};
const toutes = [];
const listeSeuls = [];
for (const f of fichiers) {
  const src = fs.readFileSync(f, 'utf8');
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.ES2022, true);
  const rel = path.relative(racine, f).split(path.sep).join('/');
  const rec = { chaines: 0, mots: 0, caracteres: 0, courts: 0 };
  const vu = (node, texte) => {
    if (dansType(node) || estCle(node) || contexteLog(node)) return;
    if (!ressembleFrancais(texte)) {
      if (/^[A-ZÀ-Ý][a-zà-ÿ'’-]{3,}$/.test(texte.trim())) { rec.courts++; const p = node.parent; const ctx = ts.isPropertyAssignment(p) ? 'prop:' + p.name.getText() : ts.isCallExpression(p) ? 'arg:' + p.expression.getText().slice(0, 30) : ts.SyntaxKind[p.kind]; const { line } = sf.getLineAndCharacterOfPosition(node.getStart()); listeSeuls.push({ f: rel, l: line + 1, t: texte, ctx }); }
      return;
    }
    rec.chaines++;
    rec.caracteres += texte.length;
    rec.mots += texte.split(/\s+/).filter(Boolean).length;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    toutes.push({ f: rel, l: line + 1, t: texte });
  };
  const visite = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) vu(node, node.text);
    else if (ts.isTemplateExpression(node)) {
      let t = node.head.text;
      for (const s of node.templateSpans) t += '${}' + s.literal.text;
      vu(node, t);
      node.templateSpans.forEach((s) => visite(s.expression));
      return;
    }
    ts.forEachChild(node, visite);
  };
  visite(sf);
  parFichier[rel] = rec;
}

const parDossier = {};
for (const [f, r] of Object.entries(parFichier)) {
  const d = f.split('/').slice(0, 2).join('/');
  const o = (parDossier[d] ??= { fichiers: 0, chaines: 0, mots: 0, caracteres: 0, courts: 0 });
  o.fichiers++; o.chaines += r.chaines; o.mots += r.mots; o.caracteres += r.caracteres; o.courts += r.courts;
}
const total = Object.values(parDossier).reduce((a, o) => ({ chaines: a.chaines + o.chaines, mots: a.mots + o.mots, caracteres: a.caracteres + o.caracteres, courts: a.courts + o.courts }), { chaines: 0, mots: 0, caracteres: 0, courts: 0 });

if (seuls) {
  const g = {};
  for (const x of listeSeuls) (g[x.ctx] ??= []).push(x);
  for (const [c, a] of Object.entries(g).sort((a, b) => b[1].length - a[1].length)) console.log(String(a.length).padStart(4), c, '::', [...new Set(a.map((x) => x.t))].slice(0, 12).join(' | '));
} else if (json) {
  console.log(JSON.stringify({ parDossier, parFichier, total, textes: liste ? toutes : undefined }, null, 1));
} else if (liste) {
  for (const t of toutes) console.log(`${t.f}:${t.l}\t${t.t.replace(/\n/g, '\\n')}`);
} else {
  console.log('Par dossier (chaînes françaises probables ; mots ; caractères ; mots seuls capitalisés) :');
  for (const [d, o] of Object.entries(parDossier).sort((a, b) => b[1].mots - a[1].mots)) {
    console.log(`${d.padEnd(18)} ${String(o.chaines).padStart(6)} ch  ${String(o.mots).padStart(7)} mots  ${String(o.caracteres).padStart(8)} car  ${String(o.courts).padStart(5)} seuls`);
  }
  console.log(`${'TOTAL'.padEnd(18)} ${String(total.chaines).padStart(6)} ch  ${String(total.mots).padStart(7)} mots  ${String(total.caracteres).padStart(8)} car  ${String(total.courts).padStart(5)} seuls`);
  console.log('\nFichiers les plus chargés :');
  for (const [f, r] of Object.entries(parFichier).sort((a, b) => b[1].mots - a[1].mots).slice(0, 45)) {
    console.log(`${f.padEnd(44)} ${String(r.chaines).padStart(5)} ch ${String(r.mots).padStart(7)} mots`);
  }
}
