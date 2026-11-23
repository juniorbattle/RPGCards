// Enveloppe les textes français visibles de src/ dans tr('...') (passe 241, ADR 051).
// Outil de migration, relancable : ignore ce qui est déjà dans tr() / tn(). Modification de texte à la position des
// nœuds (le formatage du fichier ne bouge pas). Ce qui n'est pas sûr (gabarits à fragments conjugués ou accordés,
// ternaires, HTML mêlé de texte) n'est pas touché : il est listé pour être réécrit à la main.
//
// Usage : node tools/i18n-envelopper.mjs [--ecrire] [--fichier src/aventure/app.ts | --dossier src/shell]
//          [--exclure a,b] [--manuels] [--aides] [--detail] [--montrer]
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

const racine = process.cwd();
const args = process.argv.slice(2);
const ecrire = args.includes('--ecrire');
const montrerManuels = args.includes('--manuels');
const montrerAides = args.includes('--aides');
const detail = args.includes('--detail');
const erreursRegle = args.includes('--erreurs-regle'); // enveloppe aussi `new RuleError('…')` : le message s'affiche au joueur
const montrer = args.includes('--montrer');
const val = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
const fichierF = val('--fichier');
const dossierF = val('--dossier');
const exclure = (val('--exclure') ?? '').split(',').filter(Boolean);

const MOTS = new Set(('le la les de des du un une et ou à au aux pour vous votre vos avec dans sur est sont pas que qui ce cette ces il elle ils elles ' +
  'on nous en par plus se sa son ses leur leurs ne y si mais où donc car comme tout tous toute toutes fois être avoir fait ' +
  'cartes carte tour duel jeu joueur deck coup point points pv dégâts rang famille voie aventure ' +
  'choisir choisis choisissez jouer joue engager valider annuler fermer retour suite continuer').split(' '));
const ACCENTS = /[àâäçéèêëîïôöùûüÿœæÀÂÇÉÈÊËÎÏÔÙÛÜŒ’«»…—–]/;

const JETON_ALPHA = /^[A-Za-zÀ-ÿ'’.,;:!?«»()—–×%+/&-]*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.,;:!?«»()—–×%+/&-]*$|^\d+[.,]?\d*$|^\{\}$|^[—–·•→←↑↓×+−=≥≤<>/%…:;?!.,«»()&-]+$/;
const JETON_ID = /^[a-z0-9]+([-_][a-z0-9]+)+$/;
function ressembleFrancais(s) {
  const t = s.trim();
  if (t.length < 2) return false;
  if (!/[A-Za-zÀ-ÿ]{2}/.test(t)) return false;
  if (/^(https?:|\/|\.\/|#[0-9a-f]{3,8}$|[a-z0-9_.-]+\.(png|ogg|json|ts|js|css|webm|mp3)$)/i.test(t)) return false;
  if (/[{};]\s*[a-z-]+\s*:|:\s*[^ ]+;/.test(t) && /[{};]/.test(t)) return false; // css
  if (/^(0x|rgba?\(|hsl|translate|scale|calc|var\()/.test(t)) return false;
  if (/<(svg|path|g|circle|rect|line|polygon|defs)\b/.test(t)) return false; // dessins
  if (/\b(uniform|varying|gl_FragColor|precision (high|medium|low)p)\b/.test(t)) return false; // GLSL
  if (NOMS_PROPRES.has(t)) return false;
  const jetons = t.split(/\s+/);
  if (jetons.some((j) => /^[a-z]+\(/.test(j))) return false; // appels CSS : rotate(...), translate(...)
  const accent = ACCENTS.test(t);
  if (jetons.some((j) => JETON_ID.test(j) || /[\[\]=#|]/.test(j)) && !accent) return false; // classes, sélecteurs, identifiants
  if (/^[a-z][a-zA-Z0-9_-]*$/.test(t) && !accent) return false; // identifiant isolé
  if (accent) return !/^[\[\]a-z0-9_.|#=:-]+$/.test(t);
  const mots = t.toLowerCase().split(/[^a-zàâçéèêëîïôùûüÿœ']+/).filter(Boolean);
  if (mots.some((m) => MOTS.has(m)) && jetons.every((j) => JETON_ALPHA.test(j))) return true;
  if (jetons.some((j) => /^-[a-z]/i.test(j))) return false; // morceaux d'identifiants : « -basic »
  if (jetons.length >= 2 && /^[A-ZÀ-Ý]/.test(t) && jetons.every((j) => JETON_ALPHA.test(j))) return true; // pas « ghost danger »
  return false;
}

// Gabarits courts (« Rang ${n} », « Puissance ${p} ») : un mot français et des trous.
const MOTS_CODE = new Set(['px', 'deg', 'rem', 'em', 'ms', 'vh', 'vw', 'url', 'rgba', 'rgb', 'hsl', 'calc', 'var', 'translate', 'scale', 'rotate', 'span', 'div', 'class', 'href', 'data', 'src', 'width', 'height', 'fill', 'stroke', 'path', 'svg', 'fam', 'key', 'screen', 'btn', 'opt', 'scr', 'sh', 'av', 'lqv', 'rgba', 'pnj', 'null', 'undefined', 'true', 'false', 'none', 'auto', 'inherit', 'solid', 'block', 'flex', 'grid', 'top', 'left', 'right', 'bottom']);
function gabaritCourt(parts) {
  const statique = parts.join(' ');
  if (/<[a-z/]/i.test(statique)) return false;
  const jetons = statique.split(/\s+/).filter(Boolean);
  if (jetons.some((j) => /^[-_.#\[]|[-_.=\[\]]$|^[a-z]+\(/.test(j) || JETON_ID.test(j) || /[=#|]/.test(j))) return false;
  return jetons.some((j) => /^[A-Za-zÀ-ÿ]{3,}$/.test(j) && !MOTS_CODE.has(j.toLowerCase()) && !NOMS_PROPRES.has(j));
}

// Mots seuls (« Fermer », « Valider ») : seulement dans les endroits où l'on affiche du texte.
const PROPS_AFFICHEES = new Set(['label', 'title', 'titre', 'texte', 'text', 'aria-label', 'placeholder', 'alt', 'desc', 'description', 'message', 'confirm', 'cancel', 'libelle', 'sub', 'sous', 'hint', 'aide', 'tip', 'info', 'name', 'nom']);
const APPELS_AFFICHES = new Set(['btn', 'bouton', 'chip', 'homeItem', 'toast', 'screen', 'ligne', 'info', 'bigStat', 'tag', 'badge', 'askBtn']);
const NOMS_PROPRES = new Set(['Kaï', 'Maëlle', 'Sélène', 'Orin', 'Halvard', 'Ysolde', 'Tessa', 'Bran', 'Gaspard', 'Lior', 'Ilse', 'Mira', 'Cendre', 'Voile', 'Ronce', 'Astre', 'Mère Aubépine']);

function listerTs(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listerTs(p));
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

const nomAppel = (call) => {
  const e = call.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return e.getText();
};

function dansType(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isLiteralTypeNode(p) || ts.isTypeNode(p)) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  }
  return false;
}
function estCle(node) {
  const p = node.parent;
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isCaseClause(p) && p.expression === node) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind)) return true;
  if (ts.isComputedPropertyName(p)) return true;
  return false;
}
const APPELS_TECHNIQUES = /^(querySelector|querySelectorAll|getElementById|matches|closest|setAttribute|getAttribute|removeAttribute|hasAttribute|add|remove|toggle|contains|replace|addEventListener|removeEventListener|dispatchEvent|URLSearchParams|has|get|set|delete|startsWith|endsWith|includes|indexOf|lastIndexOf|getItem|setItem|removeItem|import|split|test|match|padStart|padEnd|localeCompare|find|findIndex|some|every|filter|key|include|warn|error|debug|assert|expect|describe|it|toBe|toEqual|toContain|resolve|reject|fetch|open|createElement|createElementNS|getContext|stringify|parse|Symbol|Error|RangeError|TypeError)$/;
function dansAppelTechnique(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isCallExpression(p)) {
      const txt = p.expression.getText();
      if (/^(console|JSON)\./.test(txt)) return true;
      if (APPELS_TECHNIQUES.test(nomAppel(p))) return true;
    }
    if (erreursRegle && ts.isNewExpression(p) && p.expression.getText() === 'RuleError') return false;
    if (ts.isNewExpression(p) && /^(Error|RangeError|TypeError|CustomEvent|Event|URL|RegExp|Map|Set)$/.test(p.expression.getText())) return true;
    if (ts.isThrowStatement(p)) return true;
    if (ts.isStatement(p) && !ts.isExpressionStatement(p) && !ts.isVariableStatement(p) && !ts.isReturnStatement(p)) break;
    if (ts.isArrowFunction(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p)) break;
  }
  return false;
}
function dejaDansT(node) {
  const p = node.parent;
  return ts.isCallExpression(p) && ['tr', 'tn'].includes(nomAppel(p)) && p.arguments.includes(node);
}
const dansTemplateEtiquete = (node) => ts.isTaggedTemplateExpression(node.parent);

function nomVar(expr, pris) {
  let base = 'v';
  const e = ts.isParenthesizedExpression(expr) ? expr.expression : expr;
  if (ts.isIdentifier(e)) base = e.text;
  else if (ts.isPropertyAccessExpression(e)) base = e.name.text;
  else if (ts.isElementAccessExpression(e)) base = ts.isIdentifier(e.expression) ? e.expression.text : 'v';
  else if (ts.isCallExpression(e)) base = nomAppel(e);
  else if (ts.isBinaryExpression(e)) base = 'n';
  base = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W/g, '') || 'v';
  if (/^\d/.test(base)) base = 'v' + base;
  let nom = base; let i = 2;
  while (pris.has(nom)) nom = base + i++;
  pris.add(nom);
  return nom;
}

const OPS_ARITH = new Set([ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.PercentToken]);
function expressionSure(e) {
  if (ts.isParenthesizedExpression(e)) return expressionSure(e.expression);
  if (ts.isNonNullExpression(e)) return expressionSure(e.expression);
  if (ts.isAsExpression(e)) return expressionSure(e.expression);
  if (ts.isIdentifier(e) || ts.isNumericLiteral(e) || e.kind === ts.SyntaxKind.ThisKeyword) return true;
  if (ts.isPropertyAccessExpression(e)) return expressionSure(e.expression);
  if (ts.isElementAccessExpression(e)) return expressionSure(e.expression) && (ts.isNumericLiteral(e.argumentExpression) || ts.isIdentifier(e.argumentExpression) || ts.isStringLiteral(e.argumentExpression));
  if (ts.isPrefixUnaryExpression(e)) return expressionSure(e.operand);
  if (ts.isBinaryExpression(e)) return (OPS_ARITH.has(e.operatorToken.kind) && expressionSure(e.left) && expressionSure(e.right))
    || (e.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isNumericLiteral(e.right) && expressionSure(e.left));
  if (ts.isCallExpression(e)) {
    if (!(ts.isIdentifier(e.expression) || (ts.isPropertyAccessExpression(e.expression) && expressionSure(e.expression.expression)))) return false;
    return e.arguments.every((a) => ts.isNumericLiteral(a) || ts.isStringLiteral(a) || expressionSure(a));
  }
  return false;
}

const AIDES = new Map(); // aides de gabarit rencontrées (noms d'appels)
const bilan = { fichiers: 0, enveloppes: 0, gabarits: 0, manuels: [], seuls: 0 };

function traiter(chemin) {
  const src = fs.readFileSync(chemin, 'utf8');
  const sf = ts.createSourceFile(chemin, src, ts.ScriptTarget.ES2022, true);
  const rel = path.relative(racine, chemin).split(path.sep).join('/');
  const edits = [];
  const posLigne = (node) => sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;

  const candidat = (node) => !(dejaDansT(node) || dansType(node) || estCle(node) || dansAppelTechnique(node) || dansTemplateEtiquete(node));

  const visite = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const texte = node.text;
      let enveloppe = false;
      if (ressembleFrancais(texte) && candidat(node)) enveloppe = true;
      else if (/^[A-ZÀ-Ý][a-zà-ÿ]+$/.test(texte) && !NOMS_PROPRES.has(texte) && candidat(node)) {
        // le parent « utile » : on remonte les ternaires, parenthèses et « ?? » / « || »
        let fils = node;
        let p = node.parent;
        while (p && (ts.isParenthesizedExpression(p) || (ts.isConditionalExpression(p) && p.condition !== fils) || (ts.isBinaryExpression(p) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(p.operatorToken.kind)))) { fils = p; p = p.parent; }
        const ctx = ts.isPropertyAssignment(p) ? p.name.getText().replace(/^['"]|['"]$/g, '') : ts.isCallExpression(p) ? nomAppel(p) : '';
        if (ts.isPropertyAssignment(p) && PROPS_AFFICHEES.has(ctx)) enveloppe = true;
        else if (ts.isCallExpression(p) && (APPELS_AFFICHES.has(ctx) || (ctx === 'h' && p.arguments.indexOf(fils) >= 2))) enveloppe = true;
        if (enveloppe) bilan.seuls++;
      }
      if (enveloppe) {
        edits.push({ start: node.getStart(), end: node.getEnd(), texte: `tr(${node.getText()})` });
        bilan.enveloppes++;
        if (montrer) console.log(`${rel}:${posLigne(node)}\t${texte.replace(/\n/g, '\\n').slice(0, 160)}`);
      }
      return;
    }
    if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)];
      const cle = parts.join('${}');
      if ((ressembleFrancais(parts.join(' ')) || gabaritCourt(parts)) && candidat(node)) {
        const sure = node.templateSpans.every((s) => expressionSure(s.expression));
        const htmlMele = /<[a-z/][^>]*>/i.test(parts.join('')) && /[A-Za-zÀ-ÿ]{3,}/.test(parts.join('').replace(/<[^>]*>/g, ''));
        if (sure && !htmlMele) {
          const pris = new Set();
          const noms = node.templateSpans.map((s) => nomVar(s.expression, pris));
          let k = parts[0];
          node.templateSpans.forEach((s, i) => { k += `{${noms[i]}}` + parts[i + 1]; });
          const echappe = k.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/[\u00a0\u202f\u2009\u200b]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
          const vars = node.templateSpans.map((s, i) => { const tx = s.expression.getText(); return tx === noms[i] ? noms[i] : `${noms[i]}: ${tx}`; }).join(', ');
          edits.push({ start: node.getStart(), end: node.getEnd(), texte: `tr('${echappe}', { ${vars} })` });
          bilan.gabarits++;
          if (montrer) console.log(`${rel}:${posLigne(node)}\t${k.replace(/\n/g, '\\n').slice(0, 160)}`);
          node.templateSpans.forEach((s) => { const e = s.expression; if (ts.isCallExpression(e)) AIDES.set(nomAppel(e), (AIDES.get(nomAppel(e)) ?? 0) + 1); });
          return;
        }
        bilan.manuels.push({ f: rel, l: posLigne(node), t: cle, raison: htmlMele ? 'html' : 'fragments' });
      }
    }
    ts.forEachChild(node, visite);
  };
  ts.forEachChild(sf, visite);

  if (!edits.length) return;
  const aDejaImport = sf.statements.some((s) => ts.isImportDeclaration(s) && /\/i18n(\/index)?['"]$/.test(s.moduleSpecifier.getText()));
  let relImport = path.relative(path.dirname(chemin), path.join(racine, 'src', 'i18n')).split(path.sep).join('/');
  if (!relImport.startsWith('.')) relImport = './' + relImport;
  let nouveau = src;
  edits.sort((a, b) => b.start - a.start);
  for (const e of edits) nouveau = nouveau.slice(0, e.start) + e.texte + nouveau.slice(e.end);
  if (!aDejaImport) {
    const imports = sf.statements.filter(ts.isImportDeclaration);
    const ligne = `import { tr } from '${relImport}';`;
    if (imports.length) {
      const fin = imports[imports.length - 1].getEnd();
      nouveau = nouveau.slice(0, fin) + '\n' + ligne + nouveau.slice(fin);
    } else {
      const debut = sf.statements[0].getStart();
      nouveau = nouveau.slice(0, debut) + ligne + '\n' + nouveau.slice(debut);
    }
  }
  bilan.fichiers++;
  if (detail) console.log(`  ${String(edits.length).padStart(4)}  ${rel}`);
  if (ecrire) fs.writeFileSync(chemin, nouveau);
}

const tous = listerTs(path.join(racine, 'src'))
  .filter((f) => { const r = path.relative(racine, f).split(path.sep).join('/'); return !r.startsWith('src/i18n/') && !exclure.some((x) => r.includes(x)); })
  .filter((f) => { const r = path.relative(racine, f).split(path.sep).join('/'); return (!fichierF || r === fichierF) && (!dossierF || r.startsWith(dossierF.replace(/\/?$/, '/'))); });
for (const f of tous) traiter(f);

console.log(`${ecrire ? 'ÉCRIT' : 'À blanc'} : ${bilan.fichiers} fichiers touchés, ${bilan.enveloppes} chaînes enveloppées (dont ${bilan.seuls} mots seuls), ${bilan.gabarits} gabarits convertis, ${bilan.manuels.length} gabarits à reprendre à la main.`);
if (montrerManuels) for (const m of bilan.manuels) console.log(`${m.f}:${m.l}\t[${m.raison}]\t${m.t.replace(/\n/g, '\\n').slice(0, 230)}`);
if (montrerAides) console.log([...AIDES.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}(${v})`).join(' '));
