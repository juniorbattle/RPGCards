# Brief — convertir les phrases bâties par morceaux (traduction anglaise, passe 241)

Projet : « Les Quatre Voies » (RPG de cartes, TypeScript, Vite, Three.js), entièrement en français aujourd'hui. On y ajoute
une traduction anglaise. Principe (voir `src/i18n/index.ts`) : **le texte français est la clé**. `tr('Nouvelle aventure')` rend le
français tel quel et, en anglais, l'équivalent du dictionnaire. Les trous d'un gabarit sont nommés : `tr('{n} cartes grises', { n })`.
Pluriels : `tn(n, '{n} carte', '{n} cartes')`. Un outil (`tools/i18n-envelopper.mjs`) a déjà enveloppé 2 600 textes et 420 gabarits.
**Reste ton travail : les phrases que l'outil n'a pas osé convertir parce qu'elles sont bâties par morceaux.**

## Ce que tu fais

Pour chaque fichier qui t'est confié :

1. Liste ses sites restants : `node tools/i18n-envelopper.mjs --fichier <chemin> --manuels` (les gabarits à fragments, un par ligne).
   Cherche aussi à la main, dans le même fichier : les pluriels (`'s'`, `> 1 ? 's' : ''`, `(s)`), les accords de genre (`e`, `·e`),
   les verbes choisis selon qui agit (`verb(...)`, `vous` / `le rival`), les concaténations `a + (cond ? ' phrase' : '')`,
   les `.join(' et ')`, les phrases dont un morceau est une variable qui contient un mot (`${leFragment}`).
   `node tools/i18n-inventaire.mjs --liste --fichier <chemin>` montre toutes les chaînes d'allure française du fichier :
   toute ligne sans `tr(` mérite un regard (texte visible oublié, ou identifiant à laisser).
2. Réécris chaque phrase pour que **chaque phrase complète soit une clé** `tr(...)` / `tn(...)`, une clé par variante :
   - Avant : `` `${verb(pid, 'piochez N carte(s)', 'pioche N carte(s)')}.` ``
     Après : `me(pid) ? tr('Vous piochez {count} carte(s).', { count }) : tr('Le rival pioche {count} carte(s).', { count })`
   - Pluriel : `` `${n} carte${n > 1 ? 's' : ''}` `` → `tn(n, '{n} carte', '{n} cartes')`. `tn` met le singulier à 0 et à 1 en
     français (`|n| < 2`), à 1 seulement en anglais. Si le code d'origine mettait **le pluriel à 0** (`n === 1 ? … : …`,
     `n !== 1`), garde cette condition à l'identique avec deux `tr` : `n === 1 ? tr('{n} carte', { n }) : tr('{n} cartes', { n })`.
   - Genre ou accord (`la cheffe` / `le chef`, `vaincue`) : deux phrases entières, ou une fonction d'aide dont les sorties sont
     elles-mêmes des `tr` (voir `leF`, `deF`, `aF`, `leChef`, `chefVaincu` dans `src/aventure/modele.ts`).
   - Phrase suivie d'un complément facultatif : `` `A.${cond ? ' B.' : ''}` `` → calcule la liste des phrases présentes
     (chacune une clé) puis `.join(' ')`, en gardant exactement les mêmes espaces qu'avant.
   - Liste « a, b et c » : `enumerer([...])` de `src/i18n` (français : « a, b et c ») ; vérifie qu'elle rend ce que le code
     d'origine rendait, sinon laisse le code d'origine et signale-le.
3. **Le français doit rester identique, au caractère près** (espaces insécables, apostrophes, ponctuation). C'est la garantie
   principale. Les tests qui touchent ton fichier le vérifient en partie ; relis chaque réécriture avec l'ancien texte.
4. Les clés doivent être des **littéraux** : jamais de gabarit, de concaténation ni de variable en premier argument (un outil
   les lit statiquement). Pour choisir un nom parmi un ensemble fermé (identifiant vers libellé), fais une table de littéraux :
   `{ a: tr('Libellé A'), b: tr('Libellé B') }[id]`.
5. Nomme les trous de façon parlante (`{nom}`, `{famille}`, `{pv}`, `{tour}`), pas `{v}` ni `{x}`. Une valeur de trou peut être :
   un nombre, un nom propre, un nom de carte (déjà enveloppé à sa source), ou la sortie d'une aide qui enveloppe elle-même
   (`la(f)` = « la Cendre » / « de la Cendre » : ces articles sont des morceaux de phrase français ; laisse-les comme valeurs de
   trou si leur sortie est enveloppée à sa source, et signale-moi ceux qui ne le sont pas).

## Ce que tu ne fais pas

- Tu **ne traduis rien** : pas de dictionnaire, pas d'anglais (la traduction vient après, quand les clés sont stables).
- Tu n'enveloppes pas : les noms propres (Kaï, Maëlle, Sélène, Orin, Halvard, Ysolde, Tessa, Bran, Gaspard, Lior, Ilse, Mira,
  Mère Aubépine) ni les quatre familles (Cendre, Voile, Ronce, Astre) seuls ; le CSS, les identifiants, les attributs `data-*`,
  les sélecteurs, les clés de sauvegarde, les messages de console, les `throw`, les chaînes de débogage ou de QA (`?qa=1`).
- **Identité** : une chaîne qui sert aussi de clé, de comparaison (`=== 'Lierre'`), de `includes(...)` ou de sélecteur ne doit
  pas être enveloppée. Si un même texte sert à l'affichage et à l'identité, sépare les deux (l'identité reste la chaîne
  française brute) et **signale-le**.
- Tu ne changes aucune règle, aucun calcul, aucun ordre d'événements. Tu ne touches pas aux fichiers qui ne sont pas les tiens
  (d'autres agents travaillent en parallèle sur les autres fichiers du même dossier de travail).
- Pas de commit, pas de git : c'est moi qui commite.

## Vérifier

- `npx tsc --noEmit` : **ne regarde que les erreurs de tes fichiers** (les autres changent en même temps).
- Les tests qui couvrent ton fichier : `npx vitest run test/<nom>.test.ts` (cherche avec `grep -l` quels tests importent ton
  fichier). N'exécute pas toute la suite (je le fais à la fin).
- Relis ton diff : `git diff -- <fichier>` (ignore les avertissements CRLF).

## Pièges de l'environnement

- Les fichiers sont en CRLF : utilise l'outil Edit (il gère), pas de `node -e` avec `\n` en dur.
- Pas d'anti-slash dans les scripts passés au Bash par heredoc (ils sont mangés) : écris un fichier avec l'outil Write si besoin.
- Un `t` est souvent une variable locale : la fonction s'appelle **`tr`** (déjà importée de `src/i18n` ; l'import est ajouté
  par l'outil quand il enveloppe ; ajoute-le toi-même dans un fichier qui n'en a pas : `import { tr, tn } from '../i18n';` avec
  le bon chemin relatif).

## Rapport attendu (court)

Pour chaque fichier : nombre de sites réécrits ; ce que tu as laissé volontairement (avec la raison) ; les risques d'identité
trouvés ; les aides de morceaux de phrase dont la sortie n'est pas enveloppée à sa source ; les tests lancés et leur résultat.
