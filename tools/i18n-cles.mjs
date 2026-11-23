// Lecture statique des clés de traduction de src/ (passe 241, ADR 051) : tous les premiers arguments de tr(...) et les deux
// formes de tn(...). Partagé par l'outil de travail (tools/i18n-extraire.mjs) et par le test (test/i18n.test.ts).
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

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
  return '';
};

const litteral = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);

/** Un indice de contexte pour la personne qui traduit : propriété ou appel englobant. */
function contexte(node) {
  const bouts = [];
  for (let p = node.parent; p && bouts.length < 2; p = p.parent) {
    if (ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name)) bouts.push(p.name.getText().replace(/^['"]|['"]$/g, ''));
    else if (ts.isCallExpression(p)) {
      const n = nomAppel(p) || (ts.isPropertyAccessExpression(p.expression) ? p.expression.name.text : '');
      if (n && !['tr', 'tn', 'h', 'push', 'map', 'filter', 'concat'].includes(n)) {
        const a0 = litteral(p.arguments[0]);
        bouts.push(a0 && a0.length < 40 ? `${n}(${a0})` : n);
      }
    } else if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) bouts.push(p.name.text);
    else if (ts.isFunctionDeclaration(p) && p.name) bouts.push(`${p.name.text}()`);
  }
  return bouts.join(' < ');
}

/**
 * @param {string} racine dossier du projet
 * @returns {{ cles: Map<string, {fichier:string, ligne:number, ctx:string, plur:boolean}[]>, dynamiques: {fichier:string, ligne:number, texte:string}[] }}
 */
export function extraireCles(racine = process.cwd()) {
  const cles = new Map();
  const dynamiques = [];
  const ajoute = (cle, fichier, ligne, ctx, plur) => {
    const a = cles.get(cle) ?? [];
    a.push({ fichier, ligne, ctx, plur });
    cles.set(cle, a);
  };
  for (const f of listerTs(path.join(racine, 'src'))) {
    const rel = path.relative(racine, f).split(path.sep).join('/');
    if (rel.startsWith('src/i18n/en/')) continue;
    const src = fs.readFileSync(f, 'utf8');
    if (!/\b(tr|tn)\(/.test(src)) continue;
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.ES2022, true);
    const visite = (node) => {
      if (ts.isCallExpression(node)) {
        const n = nomAppel(node);
        const ligne = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        if (n === 'tr') {
          const k = litteral(node.arguments[0]);
          if (k === null) { if (rel !== 'src/i18n/index.ts') dynamiques.push({ fichier: rel, ligne, texte: node.getText().slice(0, 120) }); }
          else ajoute(k, rel, ligne, contexte(node), false);
        } else if (n === 'tn') {
          for (const i of [1, 2]) {
            const k = litteral(node.arguments[i]);
            if (k === null) dynamiques.push({ fichier: rel, ligne, texte: node.getText().slice(0, 120) });
            else ajoute(k, rel, ligne, contexte(node), true);
          }
        }
      }
      ts.forEachChild(node, visite);
    };
    visite(sf);
  }
  return { cles, dynamiques };
}

/** Les trous `{nom}` d'un texte, triés. */
export const trous = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
